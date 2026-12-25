import * as THREE from 'three';
import type { Foe } from './enemies';
import { PAL } from './fx';
import type { Game } from './Game';
import { EDICT, ENEMY, GROOVE } from './tuning';
import { Rng, col, hyp, rng } from './util';
import type { Decal } from './vfx/decals';

export type Edict = 'warded' | 'molten' | 'thunder' | 'twofold' | 'command';
export const EDICTS: readonly Edict[] = ['warded', 'molten', 'thunder', 'twofold', 'command'];
const A = new THREE.Vector3(), B = new THREE.Vector3(), GLOW = col('#ff9a72', 0.9), PETAL = col('#e08a72', 0.55);

/** [ours] From the second climb on heaven gives every captain one of five edicts to carry. Each bends one rule of the fight, is named over his bar, and has one plain answer. Whoever fells its bearer takes a better ring. */
export class Edicts {
  /** How many bearers have fallen in this wave. */ fell = 0; private dice = new Rng(61); /** Those that have not come yet in this climb. */ private bag: Edict[] = []; private told = new Set<Edict>();
  /** What goes with a bearer: the circle on the ground, how long it stays out, the false one, how long until there is another. */
  private with = new Map<Foe, { seal: Decal | null; out: number; false: Foe | null; next: number; beat: number; /** Blows the hero had taken when he came. */ hits: number }>();
  constructor(private g: Game) {}
  seed(n: number) { this.dice.seed((n ^ 0xed1c7) >>> 0); this.bag.length = 0; }
  /** Give him one: the one asked for, or whichever has not come for longest. `not`: what would not fit here. */
  give(f: Foe, e?: Edict, not: readonly Edict[] = []) {
    if (!e) { const left = () => this.bag.filter((q) => !not.includes(q) && ![...this.with.keys()].some((o) => o.edict === q)); if (!left().length) this.bag = [...EDICTS]; const L = left(); e = L[Math.floor(this.dice.next() * L.length)]!; this.bag.splice(this.bag.indexOf(e), 1); }
    f.edict = e; this.with.set(f, { seal: null, out: 0, false: null, next: EDICT.twofold.first, beat: 0.6, hits: this.g.deeds.hits }); const g = this.g, k = e; if (!this.told.has(k)) { this.told.add(k); g.spells.after(0.9, () => { if (f.alive && f.edict === k) g.hud.line((W) => [W.edicts.of(W.edicts[k][0]), W.edicts[k][1]], 5.5); }); } return e;
  }
  /** What of a blow reaches somebody who stands there: less inside a bearer's circle. */
  cover(f: { pos: THREE.Vector3 }) {
    for (const [o, w] of this.with) if (o.edict === 'warded' && o.alive && w.seal && hyp(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < EDICT.warded.r) { this.g.fx.streaks.petals(A.set(f.pos.x, 1.05, f.pos.z), 1.15, GLOW, 0.34); return 1 - EDICT.warded.less; } return 1;
  }
  /** Whether a captain near by lets him strike out of turn. */
  leads(f: Foe) { if (f.elite) return false; let n = 0; for (const o of this.g.foes) if ((o as Foe).loosed) n++; if (n >= EDICT.command.more) return false; for (const o of this.with.keys()) if (o.edict === 'command' && o.alive && o.st !== 'stun' && hyp(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < EDICT.command.r) return true; return false; }
  /** A blow of his is about to land. `arc`: the way a sweep went, or 0 for a thrust. */
  blow(f: Foe, yaw: number, arc: number, dmg: number) {
    if (f.hollow) return; const g = this.g, p = g.player, far = ENEMY[f.kind].reach;
    if (f.edict === 'molten') { const M = EDICT.molten; if (arc) g.rifts.lay(f, yaw, far + M.out, GROOVE.arc * arc * M.wide, dmg * GROOVE.dmg); else g.rifts.lay(f, yaw, far - 0.3, M.thrust, dmg * GROOVE.dmg); }
    if (f.edict === 'thunder') { const T = EDICT.thunder, lead = p.state === 'hurt' ? T.flung : T.lead; g.tribulation.call(p.pos.x + p.vel.x * lead, p.pos.z + p.vel.z * lead, T.r, T.wait, dmg * T.dmg, 'bolt'); g.fx.crackle(f.h.base, f.h.tip); }
  }
  /** Somebody has struck the one who is not there. */
  burst(f: Foe) {
    const g = this.g; f.vanish(); A.copy(f.pos).setY(1.2); g.fx.parts.emit({ n: 26, at: A, spread: 0.45, speed: [0.6, 3.6], up: 0.7, size: [0.06, 0.15], life: [0.5, 1.2], color: PAL.emberDeep, color2: PETAL, shape: 'petal', drag: 2 }); g.fx.streaks.glow(A, 1.7, PAL.redSoft, 0.25); g.sound.play('snap', 1, f.pos);
    for (const w of this.with.values()) if (w.false === f) { w.false = null; w.next = EDICT.twofold.again; }
  }
  /** Its bearer is dead. */
  fall(f: Foe) { const w = this.with.get(f); if (!w || f.hollow) return; if (w.false?.alive) this.burst(w.false); this.douse(w); this.with.delete(f); this.fell++; if (w.hits === this.g.deeds.hits) this.g.deeds.did('edict'); this.g.fx.streaks.column(A.copy(f.pos).setY(0), 8, 0.5, PAL.goldSoft, 0.7); }
  private douse(w: { seal: Decal | null }) { if (w.seal) { w.seal.alive = w.seal.hold = false; w.seal = null; } }
  update(dt: number) {
    if (!this.with.size || dt <= 0) return; const g = this.g;
    for (const [f, w] of this.with) {
      if (f.st === 'gone' || !f.edict) { this.douse(w); if (w.false?.alive) this.burst(w.false); this.with.delete(f); continue; } if (!f.alive || f.st === 'enter') continue; w.beat -= dt;
      if (f.edict === 'warded') {
        const W = EDICT.warded; if (f.st === 'stun') { if (w.seal) { this.douse(w); g.fx.decals.add('burst', f.pos.x, f.pos.z, W.r, PETAL, 0.6); g.sound.play('unweave', 0.5, f.pos); } w.out = W.out; } else if ((w.out -= dt) <= 0 && !w.seal) { w.seal = g.fx.decals.add('rune', f.pos.x, f.pos.z, W.r, GLOW, 1, { hold: true, alpha: 0, spin: 0.16 }); w.seal.t = 0.5; }
        if (w.seal) { w.seal.x = f.pos.x; w.seal.z = f.pos.z; w.seal.alpha = Math.min(0.85, w.seal.alpha + dt * 1.6); }
      } else if (f.edict === 'twofold') {
        if (w.false && !w.false.alive) w.false = null; if (!w.false && (w.next -= dt) <= 0) { const p = g.player.pos; B.copy(f.pos).sub(p).setY(0); const a = (this.dice.next() < 0.5 ? 1 : -1) * EDICT.twofold.turn, c = Math.cos(a), s = Math.sin(a), l = Math.max(3.2, B.length()) / (B.length() || 1), q = g.spawn('captain', p.x + (B.x * c + B.z * s) * l, p.z + (B.z * c - B.x * s) * l, 1); q.mirror(f); w.false = q; w.next = EDICT.twofold.again; }
        if (w.false) { w.false.hp = f.hp; w.false.stunT = 0; }
        if (w.false && w.beat <= 0) { w.beat = 0.14; const q = w.false; if (q.st !== 'enter') g.fx.parts.emit({ n: 1, at: A.copy(q.pos).setY(1), spread: 0.45, speed: [0.1, 0.5], up: 0.8, size: [0.05, 0.11], life: [0.6, 1.2], color: PAL.emberDeep, color2: PETAL, shape: 'petal' }); }
      } else if (w.beat <= 0 && f.st !== 'stun') {
        if (f.edict === 'command') { w.beat = 1.7; g.fx.decals.add('shock', f.pos.x, f.pos.z, EDICT.command.r, PAL.goldSoft, 1.3, { alpha: 0.42 }); }
        else if (f.edict === 'thunder') { w.beat = rng.range(0.25, 0.7); g.fx.crackle(f.h.base, f.h.tip); }
        else { w.beat = 0.09; g.fx.cinder(A.copy(f.h.tip).setY(Math.max(0.15, f.h.tip.y))); }
      }
    }
  }
  /** Before a wave begins. */
  begin() { this.fell = 0; }
  clear() { for (const w of this.with.values()) this.douse(w); this.with.clear(); this.fell = 0; }
}
