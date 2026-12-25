import * as THREE from 'three';
import type { Outcome } from './combat';
import { share } from './comfort';
import type { Foe } from './enemies';
import type { Game } from './Game';
import { PAL } from './fx';
import { BLOOD, DRILL, LANCE } from './tuning';
import { Rng, clamp, hyp, wrapAngle } from './util';
import type { Decal } from './vfx/decals';

const A = new THREE.Vector3(), B = new THREE.Vector3();
/** One soldier in the line: where he stands round the hero, when his blow lands, and whether it has begun and is over. */
interface Man { f: Foe; x: number; z: number; at: number; begun: boolean; over: boolean; mark: Decal | null }
/** The envoys' beat: who they are, when their bolts arrive, and how far it has come. */
interface Salvo { by: Foe[]; at: number; begun: boolean; sent: boolean; over: boolean; marks: Decal[] }

/** The soldiers fall in: one group of every wave as it arrives, and whoever is left when a fight drags on. Two or three spearmen run to their places round the hero while a drum counts them in, then thrust one after another on the beat, then the talisman envoys behind them let go all at once, and a captain, if there is one, comes last. Everybody else holds still meanwhile. Whoever answers every beat breaks the line; a spell takes a man out of it, or his death; a blade alone does not. */
export class Drill {
  /** The envoys behind them, all of whose bolts come on one beat, after the last spear. */ private salvo: Salvo | null = null; /** How many times they have let go together. */ salvos = 0;
  men: Man[] = []; /** Blows turned aside so far, and how many there were to be. */ answered = 0; size = 0; /** Lines drawn up and broken since the page was opened. */ held = 0; broken = 0;
  private t = 0; private cd = 0; private armed = false; /** How long it has been waiting for enough of them to have their hands free. */ private wait = 0; private told = false; private beats = 0; private beat: number = DRILL.beat; private rnd = new Rng(5);
  constructor(private g: Game) {}
  get on() { return this.men.length > 0 || !!this.salvo; }
  /** A line stands, or is about to: nobody else begins a blow. */
  get hush() { return this.on || this.wait > 0; }
  seed(n: number) { this.rnd.seed((n ^ 0xd811) >>> 0); this.told = false; }
  /** A wave begins: the first line forms a little later. `cycle` quickens the beat. */
  arm(cycle: number) { this.clear(); this.armed = true; this.cd = DRILL.first; this.beat = Math.max(DRILL.fastest, DRILL.beat - (cycle - 1) * DRILL.quicker); }
  /** The men now on their way fall in as soon as they stand. */
  soon() { this.cd = DRILL.soon; this.wait = 0.001; }
  clear() { this.end(); this.armed = false; this.wait = 0; }
  /** They have lost heart: no line now, and none for a while. */
  daunt() { if (this.on || this.wait > 0) { this.end(); this.wait = 0; } this.cd = Math.max(this.cd, DRILL.every[0]); }
  private end() { for (const m of this.men) { this.rub(m); if (m.f.st === 'rank') m.f.dismiss(); } this.men = []; this.wipe(); this.salvo = null; }
  private wipe() { for (const d of this.salvo?.marks ?? []) d.alive = d.hold = false; if (this.salvo) this.salvo.marks = []; }
  private rub(m: Man) { if (m.mark) { m.mark.alive = m.mark.hold = false; m.mark = null; } }

  /** Who can fall in now: spearmen with nothing in hand, the nearest first. */
  private free() { const p = this.g.player.pos; return this.g.foes.filter((f): f is Foe => f.kind === 'spear' && f.alive && f.st === 'stalk' && f.stunT <= 0 && f.pos.distanceTo(p) < DRILL.from).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p)).slice(0, DRILL.men); }
  /** The envoys who can join them. */
  private choir() { const p = this.g.player.pos, S = DRILL.salvo; return this.g.foes.filter((f): f is Foe => f.kind === 'caster' && (f as Foe).free && f.pos.distanceTo(p) < S.from).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p)).slice(0, S.most); }
  /** Draw up a line of these men, with these envoys behind them and this captain to close it. */
  call(men: Foe[], captain: Foe | null = null, envoys: Foe[] = []) {
    const g = this.g, p = g.player.pos, n = men.length; this.end(); if (n < 2) return false; const from = (f: Foe) => wrapAngle(Math.atan2(f.pos.x - p.x, f.pos.z - p.z) - Math.PI), by = men.map((f) => ({ f, a: from(f) })).sort((q, w) => q.a - w.a), way = (k: number, mid: number) => Math.PI + mid + (k - (n - 1) / 2) * DRILL.apart; let best = Infinity, mid = 0;
    // They stand in an arc up the picture, where the lens can see them all, turned to where there is room and to where they come from, and with nobody right under the words at the top.
    for (let i = -6; i <= 6; i++) { let cost = Math.abs(Math.abs(i) - (n + (captain && n === 2 ? 1 : 0) === 3 ? 3 : 0)) * 0.05; for (let k = 0; k < n; k++) { const a = way(k, i * 0.12), x = p.x + Math.sin(a) * DRILL.radius, z = p.z + Math.cos(a) * DRILL.radius; if (hyp(x, z) > g.edge - 0.7 || !g.open(x, z)) cost += 9; cost += 0.1 * Math.abs(wrapAngle(by[k]!.a - a + Math.PI)); } if (cost < best) { best = cost; mid = i * 0.12; } }
    const back = this.rnd.next() < 0.5, gap = this.beat + (DRILL.count - DRILL.beat) * (1 - share('slow')) /* a parry stops the clock for so long; where it does not, they wait instead, and the drum is still right */, place = (f: Foe, a: number, r: number, beat: number): Man => ({ f, x: Math.sin(a) * r, z: Math.cos(a) * r, at: DRILL.ready + beat * gap, begun: false, over: false, mark: null }); this.men = by.map(({ f }, k) => place(f, way(k, mid), DRILL.radius, back ? n - 1 - k : k)); if (back) this.men.reverse(); if (captain) this.men.push(place(captain, Math.PI + mid + (n === 2 ? 0 : (from(captain) < mid ? -0.5 : 0.5) * DRILL.apart), DRILL.back, n + (envoys.length ? 1 : 0))); if (envoys.length) this.salvo = { by: envoys, at: DRILL.ready + n * gap, begun: false, sent: false, over: false, marks: [] };
    for (const m of this.men) m.f.fallIn(); this.t = this.beats = this.answered = 0; this.size = this.men.length + (this.salvo ? 1 : 0); this.held++; g.sound.play('ranks'); if (!this.told) { this.told = true; g.hud.line((W) => W.lines.drill, 4); } return true;
  }
  has(f: Foe) { const S = this.salvo; return this.men.some((m) => m.f === f && m.begun && !m.over) || (!!S && S.begun && !S.over && S.by.includes(f)); }
  /** A blow of the line has been struck, and this is what became of it. */
  landed(f: Foe, got: Outcome) { const m = this.men.find((q) => q.f === f && q.begun && !q.over); if (m) this.done(m, got === 'parry' || got === 'clash'); }
  private done(m: Man, well: boolean) {
    m.over = true; this.rub(m); if (well) this.count(); this.ended();
  }
  private count() { const g = this.g; this.answered++; g.sound.play('answer', this.answered); A.copy(g.player.pos).setY(2.35); g.fx.streaks.star(A, 0.5 + this.answered * 0.16, PAL.goldSoft, 0.4); }
  private ended() { if (this.men.every((q) => q.over) && (!this.salvo || this.salvo.over)) this.close(); }
  /** The envoys have let go. */
  sent() { const s = this.salvo; if (s && !s.sent) { s.sent = true; this.salvos++; } }
  /** The first of their bolts has reached him, and this is what became of it. */
  met(got: Outcome) { this.answer(got === 'parry' || got === 'clash'); }
  private answer(well: boolean) { const s = this.salvo; if (!s || s.over) return; s.over = true; this.wipe(); if (well) this.count(); this.ended(); }
  private close() {
    const all = [...this.men.map((q) => q.f), ...(this.salvo?.by ?? [])], won = this.size > 1 && this.answered === this.size; this.men = []; this.salvo = null; this.cd = this.rnd.range(DRILL.every[0], DRILL.every[1]); if (won) this.g.deeds.did('drill'); if (won) this.g.spells.after(0.1, () => this.shatter(all));
  }
  /** Every beat was answered: the line comes apart. */
  private shatter(all: Foe[]) {
    const g = this.g, p = g.player, c = p.pos; this.broken++; g.hud.toast((W) => W.hud.line, '#ffd58a'); g.sound.play('break'); g.shock(c, 1.5); g.fx.decals.add('shock', c.x, c.z, DRILL.radius * 1.5, PAL.goldSoft, 0.7); g.fx.streaks.column(A.set(c.x, 0, c.z), 5, 0.7, PAL.goldSoft, 0.5); g.post.kick(0.4, 0.4); g.rig.shake(0.4); g.slow(0.35, 0.35); p.addCharge(DRILL.charge);
    for (const f of all) { if (!f.alive) continue; f.openT = Math.max(f.openT, DRILL.open); f.takeHit({ dmg: DRILL.hurt * g.mods.counter, dir: B.copy(f.pos).sub(c).setY(0).normalize().clone(), kind: 'counter', heavy: true, fells: true, knock: 3, posture: 1, ang: 0.2, tint: PAL.goldSoft, quiet: true }); if (f.alive) f.stunT = Math.max(f.stunT, f.elite ? DRILL.stun * 0.7 : DRILL.stun); }
  }

  update(dt: number) {
    if (dt <= 0) return; const g = this.g, p = g.player, D = DRILL, fit = p.state !== 'dead' && p.state !== 'rite' && p.state !== 'take' && !g.director.inTrial;
    if (!this.on) { if (!this.armed || !g.inFight || !fit || g.sense.on) { this.wait = 0; return; } if ((this.cd -= dt) > 0) return; if (g.foes.filter((f) => f.alive && f.kind === 'spear').length < 2) { this.wait = 0; return; } this.wait += dt; const men = this.free(); if (this.wait > D.patience) { this.wait = 0; this.cd = 3; } if (men.length < Math.min(D.men, this.wait > 1 ? 2 : g.foes.filter((f) => f.alive && f.kind === 'spear').length) || g.foes.some((f) => f.elite && f.committed) || (this.wait < D.salvo.join && g.foes.some((f) => f.kind === 'caster' && f.alive && f.st === 'enter'))) return; this.wait = 0; const captain = g.foes.find((f): f is Foe => f.kind === 'captain' && f.alive && f.st === 'stalk' && f.stunT <= 0) ?? null; this.call(men, captain, this.choir()); return; }
    if (!fit) { this.end(); this.cd = D.every[0]; return; } this.t += dt;
    // the count: as many drum beats as fit before the first thrust, as far apart as the thrusts are when each is parried
    const c = Math.ceil((D.ready - this.t) / D.count); if (c !== this.beats) { this.beats = c; if (c > 0 && c < D.ready / D.count) { g.sound.play('drum'); for (const m of this.men) if (!m.begun) g.fx.decals.add('shock', m.f.pos.x, m.f.pos.z, 0.95, PAL.goldSoft, 0.3, { alpha: 0.7 }); } }
    let turn = true; for (const m of this.men) {
      const f = m.f, left = m.at - this.t; if (m.over) continue; if (!m.begun && f.st !== 'rank') { this.drop(m); if (!this.on) return; continue; } if (m.begun && (!f.alive || (f.st !== 'wind' && f.st !== 'gather' && f.st !== 'flow'))) { this.done(m, true); if (!this.on) return; continue; } // struck down in the middle of his blow
      f.station.set(p.pos.x + m.x, 0, p.pos.z + m.z); const lead = f.elite ? BLOOD.gather + BLOOD.flow + f.h.hitTime('e_thrust', BLOOD.thrust) : LANCE.tell; if (!m.begun && left <= lead) { m.begun = true; if (f.elite) f.bloodArt(); else f.lance(); }
      if (f.elite || left > D.show) continue; m.mark ??= g.fx.decals.add('lane', 0, 0, LANCE.wide, PAL.goldSoft, 1, { hold: true, sz: LANCE.reach / 2, alpha: 0 }); const k = m.mark, a = m.begun ? f.aimed : f.yaw; k.x = f.pos.x + (Math.sin(a) * LANCE.reach) / 2; k.z = f.pos.z + (Math.cos(a) * LANCE.reach) / 2; k.rot = a; k.t = clamp(1 - left / D.show, 0, 0.999); k.alpha = clamp((D.show - left) * 5, 0, 1) * (turn ? 0.95 : 0.4); turn = false;
    }
    this.chorus();
  }
  /** The envoys wait for their beat with thin lanes of light before them, and cast together. */
  private chorus() {
    const s = this.salvo, g = this.g, p = g.player.pos, D = DRILL, S = D.salvo; if (!s || s.over) return; const left = s.at - this.t;
    const go = !s.begun && left <= S.fly + s.by[0]!.h.hitTime('e_cast'); if (!s.sent) { s.by = s.by.filter((f) => (s.begun ? f.alive && f.joins : go ? f.free : f.alive && f.stunT <= 0)); if (!s.by.length) { if (s.begun) { this.answer(true); return; } this.wipe(); this.salvo = null; this.size--; if (this.men.every((q) => q.over)) this.close(); return; } } // struck down before their turn they are no part of it; in the middle of it, that is an answer
    if (go) { s.begun = true; for (const f of s.by) f.join(); g.sound.play('gleam'); } if (left < -S.late) { this.answer(false); return; }
    if (left > D.show) return; for (const [i, f] of s.by.entries()) { const m = (s.marks[i] ??= g.fx.decals.add('lane', 0, 0, S.wide, PAL.redSoft, 1, { hold: true, sz: 1, alpha: 0 })), x = p.x - f.pos.x, z = p.z - f.pos.z; m.x = (p.x + f.pos.x) / 2; m.z = (p.z + f.pos.z) / 2; m.sz = hyp(x, z) / 2; m.rot = Math.atan2(x, z); m.t = clamp(1 - left / D.show, 0, 0.999); m.alpha = f.alive ? clamp((D.show - left) * 5) * 0.8 : 0; } for (let i = s.by.length; i < s.marks.length; i++) s.marks[i]!.alpha = 0;
  }
  /** Somebody was struck on the way to his place, or before his turn. Two still make a line, one does not. */
  private drop(m: Man) { this.rub(m); this.men = this.men.filter((q) => q !== m); this.size--; if (this.men.length < 2 && !this.men.some((q) => q.begun) && !this.answered) { this.end(); this.cd = DRILL.every[0]; } else this.ended(); }
}
