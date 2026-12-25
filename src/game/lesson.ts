import * as THREE from 'three';
import { SHARDS } from './arts';
import { Foe } from './enemies';
import { PAL } from './fx';
import type { Game } from './Game';
import { ui } from './store';
import { LESSON as L, type SoldierKind } from './tuning';
import { rng, type Disposer } from './util';
import { Lanterns } from './world/lanterns';
import type { Shared } from './world/surface';

/** The nine forms, in the order they are taught. */
export const FORMS = ['flow', 'slip', 'parry', 'clash', 'trade', 'finish', 'weave', 'light', 'spirit'] as const;
export type FormId = (typeof FORMS)[number];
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

/** [ours] Practice by moonlight. The game says each of its rules once, in the middle of a fight; here there is time for them. On the platform, at night, one form after another is named and explained, and somebody stands there to try it on who means no harm. Each that comes off gets a red seal and lights one of nine lanterns. */
export class Lesson {
  on = false; /** Which form is being taught, and how often it has come off since. */ at = 0; done = 0; /** Those with a seal. */ sealed = new Set<FormId>(); readonly lamps: Lanterns;
  /** Blows he has dashed past. */ passed = 0; /** The one he is dashing past, and his life as he set off. */ private past: Foe | null = null; private whole = 0;
  private from = 0; /** Until the next form is named. */ private wait = 0; /** Until somebody comes to be practised on. */ private empty = 0; /** Seconds since the last lantern was lit, or -1. */ private after = -1; /** What there is for all nine has been given. */ private given = false;
  constructor(private g: Game, shared: Shared, res: Disposer, /** Off for staged scenes and the autopilot. */ private keep: boolean) { this.lamps = new Lanterns(shared, res); if (keep) this.load(); }
  private load() { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { sealed?: unknown; given?: unknown } | null; if (s && Array.isArray(s.sealed)) this.sealed = new Set(FORMS.filter((f) => (s.sealed as unknown[]).includes(f))); this.given = s?.given === true; } catch { /* nothing kept, or something else: the seals start afresh */ } }
  private save() { if (this.keep) try { localStorage.setItem(KEY, JSON.stringify({ sealed: [...this.sealed], given: this.given })); } catch { /* private windows may refuse; the seals then last until the page closes */ } }
  get id(): FormId { return FORMS[this.at]!; }
  get need() { return HOW[this.id].need; }
  /** This form has just been sealed. */ get won() { return this.wait > 0; }
  /** All nine are, and the lanterns are on their way. */ get over() { return this.after >= 0; }
  private tell() { ui.set({ lesson: this.on ? { at: this.at, sealed: [...this.sealed], over: this.after >= L.rise } : null }); }

  /** Out onto the platform. It goes on with the first form that has no seal yet; if all have one, the lanterns are dark again and it starts over. */
  begin() { if (this.sealed.size === FORMS.length) this.sealed.clear(); this.on = true; this.after = -1; this.g.maxTokens = 1; this.g.sky.moon = 1; this.view(false); this.lamps.stand((i) => this.sealed.has(FORMS[i]!)); this.go(FORMS.findIndex((f) => !this.sealed.has(f))); }
  /** The player has picked one from the list. */
  pick(i: number) { if (this.over) { this.after = -1; this.sealed.clear(); this.lamps.stand(() => false); this.view(false); } this.go(i); this.g.resume(); }
  /** Teach this one now. Whoever is of no use for it bows and leaves. */
  private go(i: number) {
    const g = this.g; this.at = i; this.done = this.wait = 0; this.past = null; this.empty = L.again * 0.5; const f = HOW[this.id], left = [...f.who]; this.from = f.count(g); g.pillars.clear(); g.shots.clear();
    for (const m of g.foes) { if (!(m instanceof Foe) || !m.alive) continue; const k = left.indexOf(m.kind); if (k < 0) m.depart(); else { left.splice(k, 1); m.temper = f.temper; m.heed(); } } this.tell();
  }
  update(dt: number) {
    const g = this.g, p = g.player; this.lamps.update(dt, g.fx, p.pos); if (!this.on || dt <= 0) return; const f = HOW[this.id];
    p.gauge = 0; if (p.state !== 'dead') p.hp = Math.min(p.maxHp, p.hp + p.maxHp * L.mend * dt); p.addCharge(L.qi * dt); // nobody breaks through here, and nobody goes short
    for (const m of g.foes) if (m instanceof Foe && m.alive && m.temper) m.hp = Math.min(m.max, m.hp + m.max * L.whole * dt);
    if (this.over) { this.finale(dt); return; } if (this.wait > 0) { if ((this.wait -= dt) <= 0) this.next(); return; }
    this.people(f, dt); this.pass(); const n = Math.min(f.need, f.count(g) - this.from); if (n > this.done) { this.done = n; if (n < f.need) g.sound.play('ui'); else this.seal(); }
  }
  /** Seen from here it does not matter whether the blow goes through him or falls behind him: he was in its way as he set off, and comes out of it whole. */
  private pass() {
    const p = this.g.player, m = this.past; if (m) { if (m.committed) return; if (p.hp >= this.whole) this.passed++; this.past = null; return; }
    if (p.state === 'dash') for (const f of this.g.foes) if (f instanceof Foe && f.threat(p.pos) < 0.42) { this.past = f; this.whole = p.hp; return; }
  }
  /** Somebody of each kind it takes, between the hero and the middle of the platform. */
  private people(f: Form, dt: number) {
    const g = this.g, left = [...f.who]; for (const m of g.foes) if (m.alive) { const k = left.indexOf(m.kind as SoldierKind); if (k >= 0) left.splice(k, 1); } const kind = left[0]; if (!kind) { this.empty = L.again; return; } if ((this.empty -= dt) > 0) return;
    if (kind === 'captain' && !g.lands.open.has('dell')) { g.lands.rush = true; return; } /* he is still on his way */ const p = g.player.pos, a = Math.atan2(-p.x, -p.z - 2) + rng.range(-0.5, 0.5), r = kind === 'caster' ? 7 : 4.6, m = g.spawn(kind, p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, 1); m.temper = f.temper; if (kind === 'captain') m.hp = m.max * L.worn; this.empty = 0.35;
  }
  private seal() {
    const g = this.g; g.pillars.clear(); this.sealed.add(this.id); this.save(); this.lamps.light(this.at); this.lamps.spot(this.at, A).setY(0.6); g.fx.streaks.star(A, 1.6, PAL.gold, 0.4); g.fx.parts.emit({ n: 26, at: A, spread: 0.25, up: 1.2, speed: [0.6, 2.6], size: [0.03, 0.08], life: [0.5, 1.3], color: PAL.flare, color2: PAL.gold, shape: 'spark', stretch: 2, drag: 1.4 }); g.sound.play('thud'); g.sound.play('home'); this.wait = L.rest; this.tell();
  }
  private next() {
    for (let i = 1; i < FORMS.length; i++) { const k = (this.at + i) % FORMS.length; if (!this.sealed.has(FORMS[k]!)) { this.go(k); return; } }
    const g = this.g; this.after = 0; for (const m of g.foes) if (m instanceof Foe && m.alive) m.depart(); g.hud.line((W) => W.forms.all, 6); g.sound.play('spun'); this.lamps.loose(); this.view(true); if (!this.given) { this.given = true; this.save(); g.arts.gain(SHARDS.forms); }
  }
  /** All nine rise together. Then the list is laid out, and with it the way up. */
  private finale(dt: number) { const was = this.after; this.after += dt; if (was < L.rise && this.after >= L.rise) { this.tell(); this.g.pause(); } else if (this.after > L.rise + 0.5) this.begin(); /* he stays, so it starts over */ }
  /** Down behind the hero for as long as they climb, and back. */
  private view(up: boolean) { this.g.rig.setShot(up ? 'lanterns' : 'field', up ? 1.1 : 1.9); this.g.letterTo = up ? 0.115 : 0; }
  end() { if (!this.on) return; this.on = false; this.after = -1; this.lamps.strike(); this.g.sky.moon = 0; this.tell(); }
}
