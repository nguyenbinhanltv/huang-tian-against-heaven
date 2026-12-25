import * as THREE from 'three';
import type { Target } from './combat';
import type { Foe } from './enemies';
import { PAL } from './fx';
import type { Game } from './Game';
import { Lent } from './lent';
import { ui } from './store';
import { PILLAR, STEPS } from './tuning';
import { Rng, hyp } from './util';
import type { Decal } from './vfx/decals';

/** One that has been called and has yet to fall. */
interface Call { by: Foe; at: THREE.Vector3; t: number; dmg: number; mark: Decal; lit: boolean; dust: number; /** Seconds later than a single one, in a row. */ late?: number; /** The other callers of the row, if it is the last of one. */ row?: Foe[]; /** All who called it: their own light does nothing to them. */ kin?: Foe[] }
/** One that was turned aside and is on its way back to whoever called it. */
interface Way { at: THREE.Vector3; to: Foe; goal: THREE.Vector3; t: number; dmg: number; burnt: number; beam: Decal; glare: Decal; had: Set<Target>; row: Foe[] }
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), TAU = Math.PI * 2;

/** [ref c3yhmKDMYcw 74.4 to 75.4 s] A column of light out of the sky, called down by a talisman envoy: gold dust turns about him, a tall glint stands on him, then it falls where the hero stood. It asks nobody whose side he is on. A heavy blow on the envoy puts it out; turned aside, it runs back over the ground to him. */
export class Pillars {
  list: Call[] = []; way: Way | null = null; /** How many fell and how many were turned back since the page was opened. */ fallen = 0; turned = 0; /** How many rows were called. */ rows = 0; private nextRow = 0; /** Since when they have been waiting for each other, or -1. */ private since = -1;
  private next = 0; private told = false; private dice = new Rng(41);
  /** What stays with him of one he turned aside. */ readonly lent: Lent; constructor(private g: Game) { this.lent = new Lent(g); }
  seed(n: number) { this.dice.seed((n ^ 0x5c1e) >>> 0); this.told = false; }
  /** Seconds until an envoy who has just come, or has just called one, may call the next. */
  rest(fresh = false) { return fresh ? this.dice.range(0.6, 2.4) : PILLAR.rest + this.dice.range(0, 3); }
  /** May somebody `d` metres from the hero call one now? One at a time, and none in the first wave, which teaches the bolts. */
  may(d: number) { return d > PILLAR.from && d < PILLAR.far && !this.list.length && !this.way && this.g.time >= this.next && ui.get().wave !== 'vanguard'; }
  call(by: Foe, dmg: number) {
    const g = this.g, p = g.player, at = p.pos.clone().addScaledVector(p.vel, PILLAR.lead).setY(0); g.confine(at, 0.3); this.next = g.time + PILLAR.gap;
    this.list.push({ by, at, t: 0, dmg, mark: g.fx.decals.add('warn', at.x, at.z, PILLAR.r / 0.95, PAL.goldSoft, PILLAR.tell, { hold: true, alpha: 0.9 }), lit: false, dust: 0 }); g.sound.play('gild', 1, at); if (!this.told) { this.told = true; g.hud.line((W) => W.lines.pillar, 4); }
  }
  /** Everybody who could call one at this moment, if they are enough for a row: whoever asks, and the nearest to him. */
  choir(by: Foe): Foe[] | null {
    const g = this.g, p = g.player.pos; if (g.time < this.nextRow || g.drill.on) return null; const L = g.foes.filter((f): f is Foe => f.kind === 'caster' && f.alive && f.st === 'stalk' && f.stunT <= 0 && !(f as Foe).temper && hyp(f.pos.x - p.x, f.pos.z - p.z) < PILLAR.far + 2).sort((a, b) => (a === by ? -1 : b === by ? 1 : a.pos.distanceTo(by.pos) - b.pos.distanceTo(by.pos))).slice(0, STEPS.count); return L.length === STEPS.count ? L : null;
  }
  /** The envoys near enough for a row, whether or not their hands are free. */
  private crowd() { const p = this.g.player.pos; return this.g.foes.filter((f): f is Foe => f.kind === 'caster' && f.alive && !(f as Foe).temper && hyp(f.pos.x - p.x, f.pos.z - p.z) < PILLAR.far + 2); }
  /** Enough of them stand there and no row has been called for a while: then the row comes first, whenever each of them last called a light of his own. */
  get due() { return this.g.time >= this.nextRow && !this.g.drill.on && this.crowd().length >= STEPS.count; }
  /** Whether whoever is about to cast should hold it, because a row could be called as soon as somebody else has his hands free. The first who could call one asks (`may`); from then on the others keep still too, for a while. */
  awaits(may: boolean): boolean {
    const g = this.g, T = STEPS; if (g.time < this.nextRow || g.drill.on || this.list.length || this.way) { this.since = -1; return false; } if (this.since < 0 && !may) return false;
    const L = this.crowd(); if (L.length < T.count || (may && L.filter((f) => f.st === 'stalk' && f.stunT <= 0).length >= T.count)) { this.since = -1; return false; }
    if (this.since < 0) this.since = g.time; if (g.time - this.since < T.wait) return true; this.since = -1; this.nextRow = g.time + PILLAR.gap; return false; // it takes him too long: each for himself, for now
  }
  /** Three together: a row that walks up to the hero from their side. The first of them calls the last, which falls where he was. */
  row(by: Foe[], dmg: number) {
    const g = this.g, p = g.player, T = STEPS, end = A.copy(p.pos).addScaledVector(p.vel, PILLAR.lead).setY(0).clone(), way = end.clone().sub(by[0]!.pos).setY(0).normalize(); g.confine(end, 0.3); this.nextRow = g.time + T.rest; this.next = g.time + PILLAR.gap + T.beat * (by.length - 1); this.rows++;
    by.forEach((f, i) => { const back = i, late = (by.length - 1 - i) * T.beat, at = end.clone().addScaledVector(way, -T.apart * back); this.list.push({ by: f, at, t: 0, dmg: dmg * T.dmg, late, mark: g.fx.decals.add('warn', at.x, at.z, PILLAR.r / 0.95, PAL.goldSoft, PILLAR.tell + late, { hold: true, alpha: 0.9 }), lit: false, dust: 0, row: i ? undefined : by.slice(1), kin: by }); });
    g.sound.play('gild', 1, end); g.hud.toast((W) => W.hud.row, '#ffd58a');
  }
  /** He was struck down, or struck hard, before it fell. */
  drop(by: Foe) { for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i]!.by === by) this.rub(this.list.splice(i, 1)[0]!.mark); }
  private rub(d: Decal) { d.alive = d.hold = false; }
  /** Time until the first that would reach `p`, and its middle. */
  threat(p: THREE.Vector3) { let time = 99, bolt: { x: number; z: number } | null = null; for (const c of this.list) if (hyp(c.at.x - p.x, c.at.z - p.z) < PILLAR.r + 0.5 && PILLAR.tell + (c.late ?? 0) - c.t < time) { time = PILLAR.tell + (c.late ?? 0) - c.t; bolt = c.at; } return { time, bolt }; }
  update(dt: number) {
    if (dt <= 0) return; const fx = this.g.fx; this.lent.update(dt);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i]; if (!c) continue; /* the last to fall may have ended the run */ const tell = PILLAR.tell + (c.late ?? 0), q = Math.min(1, (c.t += dt) / tell); c.mark.t = Math.min(c.t, tell);
      for (c.dust += dt * 110; c.dust >= 1; c.dust--) { // three arms of dust wind up round him, and some comes down where the light will
        const a = c.t * 10 + Math.floor(this.dice.range(0, 3)) * (TAU / 3), r = 1.3 - 0.75 * q; fx.parts.emit({ n: 1, at: A.set(c.by.pos.x + Math.cos(a) * r, 0.2 + 1.9 * q * this.dice.next(), c.by.pos.z + Math.sin(a) * r), spread: 0.05, dir: B.set(-Math.sin(a), 0.4, Math.cos(a)), cone: 0.15, speed: [1.6, 3.4], size: [0.03, 0.065], life: [0.25, 0.55], color: PAL.flare, color2: PAL.gold, shape: 'spark', stretch: 2.6, drag: 1.4 });
        if (this.dice.next() < 0.4) { const w = this.dice.range(0, TAU), l = PILLAR.r * Math.sqrt(this.dice.next()); fx.parts.emit({ n: 1, at: A.set(c.at.x + Math.cos(w) * l, 3.2, c.at.z + Math.sin(w) * l), dir: DOWN, cone: 0.02, speed: [4, 7], size: [0.025, 0.05], life: [0.3, 0.55], color: PAL.flare, color2: PAL.goldSoft, shape: 'spark', stretch: 3.4, drag: 0.4 }); }
      }
      if (!c.lit && c.t >= tell - PILLAR.glint) { c.lit = true; fx.streaks.glint(A.copy(c.by.pos).setY(c.by.height * 0.9), 2.7, PAL.glint, PILLAR.glint + 0.12); }
      if (c.t >= tell) { this.list.splice(i, 1); this.rub(c.mark); this.land(c); }
    }
    if (this.way) this.go(this.way, dt);
  }
  private land(c: Call) {
    const g = this.g, p = g.player, near = (t: { pos: THREE.Vector3 }) => hyp(t.pos.x - c.at.x, t.pos.z - c.at.z); this.fallen++; const light = g.fx.pillar(c.at, PILLAR.disc, PILLAR.wide, PILLAR.high); g.sound.play('pillar', 1, c.at); g.shock(c.at, 1.1); g.rig.shake(near(p) < 6 ? 0.45 : 0.2);
    const met = near(p) < PILLAR.r + 0.2 ? p.hurt(c.dmg, c.by.pos.clone(), true) : 'none'; if (met === 'hit') g.fx.pearl.clear(); /* a grey ball on so much white; in the film he stands in it as a dark shape */ if (met === 'parry') { for (const q of light) q.t = Math.max(q.t, 0.1); /* what is left of it goes out at once */ this.turn(c); }
    for (const t of g.targets()) if (t !== c.by && !c.kin?.includes(t as Foe) && near(t) < PILLAR.r + t.radius) t.takeHit({ dmg: c.dmg * PILLAR.foes, dir: t.pos.clone().sub(c.at).setY(0).normalize(), kind: 'spell', el: 'talisman', heavy: true, quiet: true, blaze: 0.3, knock: 4 });
  }
  /** The light bends over and goes home. */
  private turn(c: Call) {
    const g = this.g, at = g.player.pos.clone().setY(0), D = g.fx.decals; this.turned++; this.lent.keep(); g.hud.toast((W) => W.hud.turned, '#ffd58a'); g.sound.play('turned');
    const beam = D.add('beam', at.x, at.z, PILLAR.near, PAL.gold, 0.6, { hold: true, sz: PILLAR.high, rot: 0, y: 0 }), glare = D.add('glare', at.x, at.z, PILLAR.near * 1.5, PAL.gold, 0.45, { hold: true, alpha: 0.9 }); beam.t = glare.t = 0.05; if (this.way) for (const q of [this.way.beam, this.way.glare]) this.rub(q); this.way = { at, to: c.by, goal: c.by.pos.clone().setY(0), t: 0, dmg: c.dmg, burnt: 0, beam, glare, had: new Set(), row: c.row ?? [] };
  }
  private go(w: Way, dt: number) {
    const g = this.g, fx = g.fx; w.t += dt; if (w.to.alive) w.goal.copy(w.to.pos).setY(0); const dir = A.copy(w.goal).sub(w.at), d = dir.length(), step = Math.min(d, PILLAR.speed * dt); dir.divideScalar(d || 1); w.at.addScaledVector(dir, step); for (const q of [w.beam, w.glare]) { q.x = w.at.x; q.z = w.at.z; }
    if ((w.burnt += step) > 0.7) { w.burnt = 0; if (fx.wet) fx.onRipple(w.at.x, w.at.z, 1.2); else fx.decals.add('scorch', w.at.x, w.at.z, 0.8, PAL.gold, 2.6); }
    fx.parts.emit({ n: 3, at: B.copy(w.at).setY(0.15), spread: 0.3, dir: C.set(-0.6 * dir.x, 1, -0.6 * dir.z), cone: 0.6, speed: [2, 8], size: [0.03, 0.07], life: [0.2, 0.5], color: PAL.flare, color2: PAL.gold, shape: 'spark', stretch: 3, drag: 2.5, grav: 9 });
    for (const t of g.targets()) if (t !== w.to && !w.had.has(t) && hyp(t.pos.x - w.at.x, t.pos.z - w.at.z) < PILLAR.near + t.radius) { w.had.add(t); t.takeHit({ dmg: w.dmg * PILLAR.way * g.mods.counter, dir: dir.clone(), kind: 'counter', heavy: true, knock: 5, ang: 1.4 }); }
    if (d - step > 0.25 && w.t < 3) return; this.way = null; for (const q of [w.beam, w.glare]) q.hold = false; // it stands still, and draws in to a hair
    fx.streaks.star(B.copy(w.at).setY(1.1), 2.2, PAL.glint, 0.3); fx.light(B.setY(0.4), PAL.paleGold, 120, 0.3); g.shock(w.at, 0.9); g.rig.shake(0.3); g.sound.play('heavy', 1, w.at); if (w.to.alive) { w.to.stunT = Math.max(w.to.stunT, PILLAR.stun); w.to.takeHit({ dmg: w.dmg * PILLAR.back * g.mods.counter, dir: dir.clone(), kind: 'counter', heavy: true, knock: 7, posture: 1, fells: true, ang: 1.5 }); }
    let from = w.goal.clone().setY(1.2), t = 0; for (const f of w.row) if (f.alive) { t += STEPS.leap; g.spells.after(t, () => { if (!f.alive) return; const to = f.pos.clone().setY(1.2); fx.bolts.strike(from, to, PAL.gold, { width: 0.2, life: 0.3, amp: 0.3, branch: 2 }); from = to; fx.streaks.star(to, 1.8, PAL.glint, 0.26); f.stunT = Math.max(f.stunT, PILLAR.stun); f.takeHit({ dmg: w.dmg * PILLAR.back * g.mods.counter, dir: dir.clone(), kind: 'counter', heavy: true, knock: 5, posture: 1, fells: true, ang: 1.5 }); }); }
  }
  clear() { for (const c of this.list) this.rub(c.mark); this.list.length = 0; if (this.way) { this.rub(this.way.beam); this.rub(this.way.glare); this.way = null; } this.next = this.nextRow = 0; this.since = -1; this.lent.clear(); }
}
