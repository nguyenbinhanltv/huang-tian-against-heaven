import * as THREE from 'three';
import { SHARDS } from './arts';
import { Foe } from './enemies';
import { PAL } from './fx';
import type { Game } from './Game';
import { ui, type Say } from './store';
import { LESSON as L, TENTH as T, type SoldierKind } from './tuning';
import { clamp, rng, type Disposer } from './util';
import { Lanterns } from './world/lanterns';
import type { Shared } from './world/surface';

/** The nine forms, in the order they are taught. */
export const FORMS = ['flow', 'slip', 'parry', 'clash', 'trade', 'finish', 'weave', 'light', 'spirit'] as const;
export type FormId = (typeof FORMS)[number];
/** The place of the tenth, which no list names before the nine are sealed, and who comes for it. */
export const LAST = FORMS.length; const BANDS: readonly (readonly (readonly [kind: SoldierKind, turn: number, far: number])[])[] = [[['spear', 0, 6], ['spear', -1.1, 5.4], ['spear', 1.1, 5.4]], [['caster', 0.4, 8.5], ['spear', -1.2, 5.4], ['spear', 1.4, 5.4]], [['captain', 0, 6], ['caster', -0.7, 8.5], ['spear', 1.3, 5.4]]];
/** How somebody behaves who is only there to be practised on. `calm`: he strikes at nobody. `keen`: one plain blow after another. `sky`: he does nothing but call light down. '' is a foe like any other. */
export type Temper = '' | 'calm' | 'keen' | 'sky';
/** How often a form has to come off, who stands there for it and how he behaves, and where the game counts it. */
interface Form { need: number; who: readonly SoldierKind[]; temper: Temper; count(g: Game): number }
const HOW: Record<FormId, Form> = {
  flow: { need: 2, who: ['spear'], temper: 'calm', count: (g) => g.did.flow },
  slip: { need: 2, who: ['spear'], temper: 'keen', count: (g) => g.lesson.passed },
  parry: { need: 3, who: ['spear'], temper: 'keen', count: (g) => g.stats.parries },
  clash: { need: 2, who: ['spear'], temper: 'keen', count: (g) => g.stats.clashes },
  trade: { need: 2, who: ['spear'], temper: 'calm', count: (g) => g.did.trade },
  finish: { need: 1, who: ['captain'], temper: '', count: (g) => g.finish.cuts },
  weave: { need: 1, who: ['spear', 'spear'], temper: 'calm', count: (g) => g.did.weave },
  light: { need: 1, who: ['caster'], temper: 'sky', count: (g) => g.pillars.lent.used },
  spirit: { need: 1, who: ['spear'], temper: 'calm', count: (g) => g.did.steal },
};
const KEY = 'against-heaven.forms', A = new THREE.Vector3();

/** Read the last exchange in the third form. A raised guard by itself says nothing:
 * the same attack has to land. Read buffered input without consuming it, even
 * while the player is staggered and cannot start another parry. */
class ParryTiming {
  cue: 'early' | 'late' | '' = '';
  private guarded = false;
  private held = false;
  private landed = -Infinity;
  constructor(private hits: number) {}

  update(g: Game, turned: boolean) {
    const p = g.player, down = g.input.peek('parry');
    if (this.hits !== g.deeds.hits) {
      this.hits = g.deeds.hits;
      this.landed = g.time;
      this.cue = this.guarded && p.parryT <= 0 ? 'early' : '';
    }
    if (turned) this.landed = -Infinity;
    const since = g.time - this.landed;
    if (since > 1.8) this.cue = '';
    else if (since < 0.3 && down && !this.held && !this.cue) this.cue = 'late';
    this.held = down;
    const winding = g.foes.some((m) => m instanceof Foe && m.temper === 'keen' && m.committed);
    if (!winding || p.state === 'dash') this.guarded = false;
    else if (p.state === 'parry' && p.parryT > 0) this.guarded = true;
  }
}

/** [ours] Practice by moonlight. The game says each of its rules once, in the middle of a fight; here there is time for them. On the platform, at night, one form after another is named and explained, and somebody stands there to try it on who means no harm. Each that comes off gets a red seal and lights one of nine lanterns. The tenth is not taught: a last lantern comes to him of itself, and with it nine who mean it, three at a time. It burns as high as his life stands above a half, and once he has beaten them by its light he sets out with some of it in hand. */
export class Lesson {
  on = false; /** Which form is being taught, and how often it has come off since. */ at = 0; done = 0; /** Those with a seal. */ sealed = new Set<FormId>(); /** The tenth has its own, in gold. */ gold = false; /** Its lantern is to go along on the next climb, and how often it has come all the way. */ along = false; up = 0; readonly lamps: Lanterns;
  private timing: ParryTiming | null = null;
  get cue() { return this.timing?.cue ?? ''; }
  /** Blows he has dashed past. */ passed = 0; /** The one he is dashing past, and his life as he set off. */ private past: Foe | null = null; private whole = 0;
  /** Who of those that came for the tenth still stands, how many threes have come, and how often its lantern has gone out since it is here. */ private band: Foe[] = []; private came = 0; lost = 0; /** Until that lantern comes. */ private due = 0;
  private from = 0; /** Until the next form is named. */ private wait = 0; /** Until somebody comes to be practised on. */ private empty = 0; /** Seconds since the last lantern was lit, or -1. */ private after = -1; /** What there is for all nine has been given, and the tenth may be spoken of. */ given = false;
  constructor(private g: Game, shared: Shared, res: Disposer, /** Off for staged scenes and the autopilot. */ private keep: boolean) { this.lamps = new Lanterns(shared, res); if (keep) this.load(); this.show(); }
  private load() { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { sealed?: unknown; given?: unknown; gold?: unknown; along?: unknown; up?: unknown } | null; if (s && Array.isArray(s.sealed)) this.sealed = new Set(FORMS.filter((f) => (s.sealed as unknown[]).includes(f))); this.given = s?.given === true; this.gold = s?.gold === true; this.along = this.gold && s?.along === true; this.up = clamp(Math.floor(Number(s?.up) || 0), 0, 999); } catch { /* nothing kept, or something else: the seals start afresh */ } }
  private save() { if (this.keep) try { localStorage.setItem(KEY, JSON.stringify({ sealed: [...this.sealed], given: this.given, gold: this.gold, along: this.along, up: this.up })); } catch { /* private windows may refuse; the seals then last until the page closes */ } }
  /** Whoever has the gold seal is asked on the first screen and on the last whether the lantern comes along. */
  private show() { ui.set({ lamp: this.gold ? { on: this.along, up: this.up } : null }); }
  take(on: boolean) { if (!this.gold) return; this.along = on; this.save(); this.show(); this.g.sound.play(on ? 'home' : 'quench'); }
  /** It still burns at the very top. */
  carried() { this.up++; this.save(); this.show(); }
  get id(): FormId | 'whole' { return FORMS[this.at] ?? 'whole'; }
  private get how(): Form { return HOW[FORMS[this.at] ?? 'flow']; }
  /** The tenth: nobody holds back. */ get last() { return this.at === LAST; }
  get need() { return this.last ? LAST : this.how.need; }
  /** What is left of a blow. */ get hurt() { return this.last ? 1 : L.hurt; }
  /** This form has just been sealed. */ get won() { return this.wait > 0; }
  /** The last of them is, and the lanterns are on their way. */ get over() { return this.after >= 0; }
  private tell() { ui.set({ lesson: this.on ? { at: this.at, sealed: [...this.sealed], over: this.after >= L.rise, last: this.gold ? 'gold' : this.given ? 'open' : '' } : null }); }

  /** Out onto the platform. It goes on with the first form that has no seal yet. If the tenth has one too, the lanterns are dark again and it starts over. */
  begin() { if (this.gold && this.sealed.size === LAST) this.sealed.clear(); this.on = true; this.after = -1; this.g.sky.moon = 1; this.view(false); this.lamps.stand((i) => this.sealed.has(FORMS[i]!)); if (this.sealed.size < LAST) this.go(FORMS.findIndex((f) => !this.sealed.has(f))); else if (this.given) this.dare(1.6); else this.nine(); }
  /** The player has picked one from the list. Once all ten are done he starts over with it; as long as the tenth waits he keeps his nine. */
  pick(i: number) { if (this.over) { this.after = -1; if (this.gold && i !== LAST) this.sealed.clear(); this.lamps.stand((k) => this.sealed.has(FORMS[k]!)); this.view(false); } if (i === LAST) this.dare(0.4); else this.go(i); this.g.resume(); }
  /** Teach this one now. Whoever is of no use for it bows and leaves. */
  private go(i: number) {
    const g = this.g; this.at = i; this.timing = this.id === 'parry' ? new ParryTiming(g.deeds.hits) : null; this.done = this.wait = 0; this.past = null; this.empty = L.again * 0.5; g.maxTokens = 1; this.lamps.call(false); const f = this.how, left = [...f.who]; this.from = f.count(g); g.pillars.clear(); g.shots.clear();
    for (const m of g.foes) { if (!(m instanceof Foe) || !m.alive) continue; const k = left.indexOf(m.kind); if (k < 0) m.depart(); else { left.splice(k, 1); m.rehearse(f.temper); m.heed(); } } this.tell();
  }
  update(dt: number) {
    const g = this.g, p = g.player, f = this.how; this.lamps.update(dt, g.fx, p.pos); if (!this.on || dt <= 0) return; p.gauge = 0; if (this.last && !this.over) { this.trial(dt); return; }
    if (p.state !== 'dead') p.hp = Math.min(p.maxHp, p.hp + p.maxHp * L.mend * dt); p.addCharge(L.qi * dt); // nobody breaks through here, and nobody goes short
    for (const m of g.foes) if (m instanceof Foe && m.alive && m.temper) m.hp = Math.min(m.max, m.hp + m.max * L.whole * dt);
    if (this.over) { this.finale(dt); return; } if (this.wait > 0) { if ((this.wait -= dt) <= 0) this.next(); return; }
    this.people(f, dt); this.pass(); const n = Math.min(f.need, f.count(g) - this.from); this.timing?.update(g, n > this.done); if (n > this.done) { this.done = n; if (n < f.need) g.sound.play('ui'); else this.seal(); }
  }
  /** Seen from here it does not matter whether the blow goes through him or falls behind him: he was in its way as he set off, and comes out of it whole. */
  private pass() {
    const p = this.g.player, m = this.past; if (m) { if (m.committed) return; if (p.hp >= this.whole) this.passed++; this.past = null; return; }
    if (p.state === 'dash') for (const f of this.g.foes) if (f instanceof Foe && f.threat(p.pos) < 0.42) { this.past = f; this.whole = p.hp; return; }
  }
  /** Somebody of each kind it takes, between the hero and the middle of the platform. */
  private people(f: Form, dt: number) {
    const g = this.g, left = [...f.who]; for (const m of g.foes) if (m.alive) { const k = left.indexOf(m.kind as SoldierKind); if (k >= 0) left.splice(k, 1); } const kind = left[0]; if (!kind) { this.empty = L.again; return; } if ((this.empty -= dt) > 0) return;
    if (kind === 'captain' && !g.lands.open.has('dell')) { g.lands.rush = true; return; } /* he is still on his way */ const p = g.player.pos, a = Math.atan2(-p.x, -p.z - 2) + rng.range(-0.5, 0.5), r = kind === 'caster' ? 7 : 4.6, m = g.spawn(kind, p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, 1); m.rehearse(f.temper); if (kind === 'captain') m.hp = m.max * L.worn; this.empty = 0.35;
  }
  private seal() {
    this.g.pillars.clear(); this.sealed.add(FORMS[this.at]!); this.save(); this.lamps.light(this.at); this.star(this.at); this.wait = L.rest; this.tell();
  }
  /** Now the tenth, `pause` seconds from here. Whoever is still about bows and leaves. */
  private dare(pause: number) { const g = this.g; this.at = LAST; this.timing = null; this.done = this.wait = this.lost = this.came = 0; this.past = null; this.band.length = 0; this.due = pause; this.lamps.call(false); g.pillars.clear(); g.shots.clear(); g.maxTokens = T.tokens; this.bow(); this.tell(); }
  private bow() { for (const m of this.g.foes) if (m instanceof Foe && m.alive) m.depart(); }
  private trial(dt: number) {
    const g = this.g, p = g.player; if (this.wait > 0) { if ((this.wait -= dt) <= 0) this.rise((W) => W.forms.last.won); return; } if (this.lost >= T.tries) { if ((this.empty -= dt) <= 0) this.rise((W) => W.forms.last.leave); return; }
    if (this.due > 0) { if ((this.due -= dt) <= 0) { this.lamps.call(true); this.empty = T.breath; g.hud.line((W) => W.forms.last.hail, 4.5); g.sound.play('home'); } p.addCharge(L.qi * dt); return; }
    if (!this.came) {
      if (p.state !== 'dead') p.hp = Math.min(p.maxHp, p.hp + p.maxHp * T.mend * dt); p.addCharge(L.qi * dt); if ((this.empty -= dt) > 0) { if (this.empty < T.breath) this.lamps.burn(1); return; } if (!g.lands.open.has('dell')) { g.lands.rush = true; return; } /* the captain is still on his way */
      p.hp = p.maxHp; this.done = 0;
    }
    const left = (p.hp / p.maxHp - T.half) / (1 - T.half); if (left <= 0) { this.out(); return; } this.lamps.burn(left);
    for (let i = this.band.length - 1; i >= 0; i--) if (!this.band[i]!.alive) { this.band.splice(i, 1); this.lamps.flare(this.done++); g.sound.play('ui'); } if (this.done === LAST) { this.crown(); return; }
    if (this.band.length <= T.few && this.came < BANDS.length) { const a = Math.atan2(-p.pos.x, -p.pos.z - 2); for (const [k, turn, far] of BANDS[this.came++]!) this.band.push(g.spawn(k, p.pos.x + Math.sin(a + turn) * far, p.pos.z + Math.cos(a + turn) * far, T.force)); }
  }
  /** Below half: the flame goes out, and nobody strikes a man in the dark. */
  private out() { const g = this.g; this.lost++; this.band.length = this.came = 0; this.empty = T.again; this.lamps.burn(0); this.lamps.spot(LAST, A).setY(0.5); g.fx.parts.emit({ n: 18, at: A, spread: 0.2, up: 0.8, speed: [0.3, 1.2], size: [0.12, 0.3], life: [0.6, 1.5], color: PAL.smoke, shape: 'smoke', grow: 1.6, drag: 1.2 }); g.pillars.clear(); g.shots.clear(); this.bow(); g.hud.line((W) => W.forms.last.out, 4); g.sound.play('quench'); }
  private crown() { const g = this.g; this.gold = true; this.save(); this.show(); this.band.length = 0; g.pillars.clear(); g.shots.clear(); this.lamps.burn(1); this.star(LAST); this.wait = L.rest; this.tell(); }
  private star(i: number) { const g = this.g; this.lamps.spot(i, A).setY(i === LAST ? T.high : 0.6); g.fx.streaks.star(A, i === LAST ? 2.6 : 1.6, PAL.gold, 0.4); g.fx.parts.emit({ n: i === LAST ? 60 : 26, at: A, spread: 0.25, up: 1.2, speed: [0.6, i === LAST ? 4 : 2.6], size: [0.03, 0.08], life: [0.5, 1.3], color: PAL.flare, color2: PAL.gold, shape: 'spark', stretch: 2, drag: 1.4 }); g.sound.play('thud'); g.sound.play('home'); }
  private next() {
    for (let i = 1; i < FORMS.length; i++) { const k = (this.at + i) % FORMS.length; if (!this.sealed.has(FORMS[k]!)) { this.go(k); return; } }
    this.nine();
  }
  /** They all have their seal. What there is for that is given once, also to somebody who left before he could be given it. */
  private nine() { const g = this.g; if (!this.given) { this.given = true; this.save(); g.arts.gain(SHARDS.forms); } g.hud.line((W) => W.forms.all, T.pause - 0.4); g.sound.play('spun'); this.dare(T.pause); }
  private rise(say: Say) { const g = this.g; this.after = 0; this.bow(); g.hud.line(say, 6); g.sound.play('spun'); this.lamps.loose(); this.view(true); }
  /** All ten rise together. Then the list is laid out, and with it the way up. */
  private finale(dt: number) { const was = this.after; this.after += dt; if (was < L.rise && this.after >= L.rise) { this.tell(); this.g.pause(); } else if (this.after > L.rise + 0.5) this.begin(); /* he stays, so it starts over */ }
  /** Down behind the hero for as long as they climb, and back. */
  private view(up: boolean) { this.g.rig.setShot(up ? 'lanterns' : 'field', up ? 1.1 : 1.9); this.g.letterTo = up ? 0.115 : 0; }
  end() { if (!this.on) return; this.on = false; this.timing = null; this.after = -1; this.lamps.strike(); this.g.sky.moon = 0; this.tell(); }
}
