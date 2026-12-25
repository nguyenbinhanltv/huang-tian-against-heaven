import * as THREE from 'three';
import type { Target } from './combat';
import type { Game } from './Game';
import { PAL } from './fx';
import type { Foe } from './enemies';
import { recipe, written } from './book';
import { ui } from './store';
import { CHAIN_CADENCE, CLOSE, ELEMENTS, FUSIONS, SCAR, SNARE, type Element, type Fusion } from './tuning';
import { hyp, rng, TAU } from './util';

const V = new THREE.Vector3();
/** Is the `i`th node the third of a kind in a row? */
export const thirdOf = (chain: readonly Element[], i: number) => i > 1 && chain[i] === chain[i - 1] && chain[i] === chain[i - 2] && chain[i] !== chain[i - 3];
/** What the third of a kind becomes. */
const PURE: Partial<Record<Element, Fusion>> = { blade: 'river', thunder: 'wheel', flame: 'serpent' };
interface Zone { x: number; z: number; r: number; t: number; tick: number; dmg: number }
/** Resolves a woven chain node by node; each ordered pair may fuse into a stronger second node. */
export class Spells {
  private queue: { el: Element; prev: Element | null; i: number; /** Borrowed light comes down with it. */ lent: boolean; /** The third of a kind in a row. */ third: boolean }[] = []; private wait = 0; private zones: Zone[] = []; private later: { t: number; f: () => void }[] = []; private power = 1; private aim = new THREE.Vector3();
  constructor(private g: Game) {}
  get busy() { return this.queue.length > 0; }
  after(t: number, f: () => void) { this.later.push({ t, f }); }
  release(chain: Element[], aim: THREE.Vector3) {
    const g = this.g, lent = chain[chain.length - 1] === 'talisman' && g.pillars.lent.spend(); this.queue = chain.map((el, i) => ({ el, prev: i ? chain[i - 1]! : null, i, lent: lent && i === chain.length - 1, third: thirdOf(chain, i) })); this.wait = 0.1; this.aim.copy(aim); this.power = (1 + 0.12 * (chain.length - 1)) * g.mods.spell; const p = g.player.pos;
    g.fx.decals.add('rune', p.x, p.z, 2.1 + chain.length * 0.35, chain.includes('talisman') ? PAL.goldSoft : PAL.violetSoft, 0.7 + chain.length * CHAIN_CADENCE); g.stats.chains++; g.sound.play('cast');
    if (g.mods.snare && chain.length >= SNARE.least) this.after(chain.length * CHAIN_CADENCE + 0.15, () => g.ward.snare(this.focus()));
    this.closes = recipe(chain); if (this.closes) { const way = chain[2]!, key = written(chain); this.after(2 * CHAIN_CADENCE + 0.1 + CLOSE.wait, () => this.close(way)); if (g.inFight && g.arts.write(key)) ui.note((W) => [W.book.closes[way].name, W.book.wrote], ELEMENTS[way].color); }
    if (new Set(chain).size === 4) g.did.weave++, g.formation.due++, this.after(chain.length * CHAIN_CADENCE, () => this.finisher(chain[chain.length - 1]!));
  }
  /** The chain in hand is one of three seals, and its last closes it. */ private closes = false;
  /** [ours] What the last of three seals does to all of it. */
  private close(way: Element) {
    const g = this.g, k = this.power, c = this.focus(), near = g.targets().filter((t) => !t.thing && hyp(t.pos.x - c.x, t.pos.z - c.z) < CLOSE.r + t.radius);
    if (way === 'talisman') { const C = CLOSE.talisman; g.fx.decals.add('rune', c.x, c.z, CLOSE.r, PAL.goldSoft, C.root); g.sound.play('ward'); for (const t of near) { t.markT = 6; if (t.elite) t.stunT = Math.max(t.stunT, C.elite); else (t as Partial<Foe>).bind?.(C.root); g.fx.streaks.column(V.copy(t.pos).setY(0), 2.4, 0.16, PAL.goldSoft, 0.5); } }
    else if (way === 'blade') { const C = CLOSE.blade, p = g.player.pos, first = this.goal(), rest = this.pick(8).filter((t) => t !== first), ts = rest.length ? rest : first ? [first] : []; g.sound.play('blade'); for (let i = 0; i < C.count; i++) { const a = (i / C.count) * TAU + 0.4, from = c.clone().add(V.set(Math.cos(a) * 0.9, 2.6, Math.sin(a) * 0.9)); g.shots.fire({ kind: 'blade', from, dir: from.clone().sub(p).setY(0.6).normalize(), target: ts[i % Math.max(1, ts.length)] ?? null, speed: 30, turn: 12, dmg: C.dmg * k, delay: 0.05 + i * 0.05 }); } }
    else if (way === 'thunder') { const C = CLOSE.thunder, had = new Set<Target>(), first = this.goal(); if (!first) return; had.add(first); const leap = (from: Target, i: number) => { if (i >= C.leaps) return; const a = from.pos.clone().setY(1.2); let to: Target | null = null, d = C.far; for (const t of g.targets()) { if (had.has(t) || t.thing || t.unseen) continue; const q = hyp(t.pos.x - a.x, t.pos.z - a.z); if (q < d) { d = q; to = t; } } if (!to) return; const t = to, b = t.pos.clone().setY(1.2); had.add(t); g.fx.bolts.strike(a, b, PAL.bolt, { width: 0.1, life: 0.24, amp: 0.5, branch: 1 }); g.fx.streaks.glow(b, 0.9, PAL.blueSoft, 0.2); if (!i) g.sound.play('bolt'); t.takeHit({ dmg: C.dmg * k * C.fade ** i, dir: b.clone().sub(a).setY(0).normalize(), kind: 'spell', el: 'thunder', knock: 1.5 }); this.after(C.every, () => leap(t, i + 1)); }; leap(first, 0); }
    else { const C = CLOSE.flame, r = 2.6 * g.mods.flame; this.zones.push({ x: c.x, z: c.z, r, t: C.secs, tick: 0, dmg: C.dmg * k }); g.fx.decals.add('rune', c.x, c.z, r, PAL.ember, C.secs, { alpha: 0.8 }); g.sound.play('fire'); }
  }
  private goal(): Target | null { return this.g.nearest(this.aim, 9) ?? this.g.nearest(this.g.player.pos, 14); }
  private focus(): THREE.Vector3 { return (this.goal()?.pos ?? this.aim).clone(); }
  private pick(n: number, r = 15): Target[] { const p = this.g.player.pos; return this.g.targets().filter((t) => !t.unseen && t.pos.distanceTo(p) < r).sort((a, b) => (b.markT > 0 ? 1 : 0) - (a.markT > 0 ? 1 : 0) || a.pos.distanceTo(this.aim) - b.pos.distanceTo(this.aim)).slice(0, n); }
  bolt(p: THREE.Vector3, dmg: number, r: number, el: Element = 'thunder') { const g = this.g; g.fx.strike(p, r, false); g.sound.play('bolt'); g.rig.shake(0.18); for (const t of g.targets()) if (hyp(t.pos.x - p.x, t.pos.z - p.z) < r + t.radius) t.takeHit({ dmg, dir: V.copy(t.pos).sub(p).setY(0).normalize().clone(), kind: 'spell', el, knock: 2, heavy: true, ang: 1.35 }); }
  /** [PV 50 and 62 s] The Thunder-scarred Scabbard: where somebody's stance breaks, lightning comes down on him. */
  scar(p: THREE.Vector3) { const g = this.g; if (!g.mods.scar) return; const q = p.clone().setY(0); this.after(SCAR.wait, () => { this.bolt(q, SCAR.dmg * g.mods.spell * g.mods.scar, SCAR.r); }); }
  flame(p: THREE.Vector3, dmg: number, r: number, doom = false) { const g = this.g; if (doom) g.fx.doom(p, r * 1.15); else g.fx.burst(p, r); g.sound.play('fire'); g.rig.shake(0.3); g.shock(p, 0.8); g.chips.quarry(p, r); for (const t of g.targets()) if (hyp(t.pos.x - p.x, t.pos.z - p.z) < r + t.radius) { t.burnT = 2.5 * g.mods.burn; t.takeHit({ dmg, dir: V.copy(t.pos).sub(p).setY(0).normalize().clone(), kind: 'spell', el: 'flame', knock: 5, heavy: true, ang: rng.range(-0.6, 0.6) }); } }
  /** [ref] Ring of spirit swords falling around the target. */
  rain(c: THREE.Vector3, n: number, r: number, dmg: number, end?: () => void) {
    const g = this.g; g.fx.decals.add('rune', c.x, c.z, r * 1.1, PAL.violetSoft, 1.1); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, q = i % 3 === 2 ? r * rng.range(0.1, 0.6) : r; g.shots.fire({ kind: 'blade', from: new THREE.Vector3(c.x + Math.cos(a) * q, rng.range(8, 11), c.z + Math.sin(a) * q), dir: new THREE.Vector3(0, -1, 0), speed: 34, dmg, delay: 0.12 + i * 0.03, fall: true, life: 1, hit: (_t, s) => { if (rng.next() < 0.5) g.fx.decals.add('shock', s.p.x, s.p.z, 0.9, PAL.violetSoft, 0.35); } }); } if (end) this.after(0.45 + n * 0.03, end);
  }
  /** The rusted gourd: a felled foe looses a flying sword at whoever stands nearest. */
  hunt(p: THREE.Vector3, n: number) { const g = this.g, t = g.nearest(p, 14); if (!t) return; const d = t.pos.clone().sub(p).setY(0).normalize().setY(0.25); for (let i = 0; i < n; i++) g.shots.fire({ kind: 'blade', from: p.clone().setY(1.7 + i * 0.3), dir: d, target: t, speed: 31, turn: 10, dmg: 55 * g.mods.spell, delay: 0.22 + i * 0.06 }); }
  /** All four elements in one chain: the sword formation. */
  private finisher(way: Element) { if (!this.g.formation.due) return; /* he has gone to another place */ this.g.formation.due--; this.g.post.kick(0.4, 0.4); this.g.formation.call(way, this.focus(), this.power); }
  private cast(el: Element, prev: Element | null, third = false) {
    const g = this.g, m = g.mods, p = g.player, k = this.power, own = third ? PURE[el] : undefined, fuse = own ?? (prev ? FUSIONS[`${prev}>${el}`] : undefined), info = ELEMENTS[el]; const shut = this.closes && !this.queue.length; g.hud.toast((W) => { const n = fuse ? W.fusions[fuse] : W.elements[el]; return shut ? [n, W.book.closes[el].name] : n; }, info.color); if (fuse) { g.rig.kick(0.05); g.post.kick(0.22, 0.25); }
    const hand = p.h.socket('talisman_L', new THREE.Vector3());
    if (el === 'talisman') { const ts = this.pick(m.talismans); for (let i = 0; i < m.talismans; i++) { const t = ts[i % Math.max(1, ts.length)] ?? null, d = p.forward(V.clone()).applyAxisAngle(THREE.Object3D.DEFAULT_UP, (i - (m.talismans - 1) / 2) * 0.5); g.shots.fire({ kind: 'talisman', from: hand, dir: d, target: t, speed: 21, turn: 7, dmg: 20 * k, delay: i * 0.04, hit: (x) => { if (x) { x.markT = 6; x.stunT = Math.max(x.stunT, x.elite ? 0.25 : 0.7); g.fx.decals.add('rune', x.pos.x, x.pos.z, 1.25, PAL.goldSoft, 1.6); } } }); } }
    if (own === 'river') g.river.call(this.focus(), k); else if (el === 'blade') {
      const n = m.blades, ts = this.pick(4), f = p.forward(new THREE.Vector3()), side = new THREE.Vector3(f.z, 0, -f.x); g.sound.play('blade');
      for (let i = 0; i < n; i++) { const a = (i / Math.max(1, n - 1) - 0.5) * 2.6, from = p.pos.clone().addScaledVector(side, Math.sin(a) * 1.35).addScaledVector(f, -0.5); from.y = 1.5 + Math.cos(a) * 0.95; const t = ts[i % Math.max(1, ts.length)] ?? null;
        g.shots.fire({ kind: 'blade', from, dir: f.clone().setY(0.15), target: t, speed: 31, turn: 10, dmg: (prev === 'talisman' ? 27 : 17) * k, delay: 0.12 + i * 0.035, pierce: prev === 'talisman' ? 2 : 0, hit: (x, s) => { if (!x) return; if (prev === 'thunder' && rng.next() < 0.6) { g.fx.bolts.strike(s.p.clone().add(new THREE.Vector3(rng.range(-2, 2), 5, rng.range(-2, 2))), s.p, PAL.violet, { width: 0.16, life: 0.22, branch: 1 }); x.takeHit({ dmg: 12 * k, dir: s.v, kind: 'spell', el: 'thunder', quiet: true }); } if (prev === 'flame') { x.burnT = 2.5 * m.burn; g.fx.parts.emit({ n: 10, at: s.p, speed: [2, 6], size: [0.2, 0.45], life: [0.2, 0.4], color: PAL.ember, color2: PAL.emberDeep, shape: 'petal', stretch: 1.4, drag: 5 }); } } }); }
    }
    if (own === 'wheel') g.wheel.call(this.focus(), k); else if (el === 'thunder') { const n = m.thunder + (prev === 'blade' ? 2 : 0) + (prev === 'talisman' ? g.targets().filter((t) => t.markT > 0).length : 0), ts = this.pick(n), c = this.focus(); for (let i = 0; i < Math.max(1, Math.min(n, 8)); i++) { const t = ts[i % Math.max(1, ts.length)]; this.after(i * 0.07, () => { const q = t?.alive ? t.pos.clone() : c.clone().add(new THREE.Vector3(rng.range(-2, 2), 0, rng.range(-2, 2))); this.bolt(q, (t && t.markT > 0 ? 78 : 50) * k, prev === 'flame' ? 2.8 : 1.7); }); } }
    if (own === 'serpent') g.serpent.call(this.focus(), k); else if (el === 'flame') { const c = this.focus(), r = 3.3 * m.flame; if (prev === 'blade') this.rain(c, 12, r, 14 * k, () => this.flame(c, 70 * k, r)); else if (prev === 'thunder') { g.fx.decals.add('warn', c.x, c.z, r, PAL.ember, 0.42); this.after(0.42, () => { this.flame(c, 95 * k, r * 1.2, true); /* [ref 136.3 s] */ }); } else { this.flame(c, 60 * k, r); if (prev === 'talisman') { this.zones.push({ x: c.x, z: c.z, r, t: 4, tick: 0, dmg: 14 * k }); g.fx.decals.add('rune', c.x, c.z, r, PAL.ember, 4, { alpha: 0.8 }); } } }
  }
  update(dt: number) {
    if (this.queue.length && (this.wait -= dt) <= 0) { const n = this.queue.shift()!; this.cast(n.el, n.prev, n.third); if (n.lent) this.g.pillars.lent.call(this.goal(), this.aim, this.power); this.wait = CHAIN_CADENCE; }
    for (let i = this.later.length - 1; i >= 0; i--) { const l = this.later[i]!; if ((l.t -= dt) <= 0) { this.later.splice(i, 1); l.f(); } }
    for (let i = this.zones.length - 1; i >= 0; i--) { const z = this.zones[i]!; z.t -= dt; z.tick -= dt; if (z.t <= 0) { this.zones.splice(i, 1); continue; } this.g.fx.parts.emit({ n: 1, at: V.set(z.x, 0.1, z.z), spread: z.r * 0.7, speed: [0.2, 0.8], up: 2, size: [0.2, 0.5], life: [0.3, 0.7], color: PAL.ember, color2: PAL.emberDeep, shape: 'petal', stretch: 1 }); if (z.tick <= 0) { z.tick = 0.4; for (const t of this.g.targets()) if (hyp(t.pos.x - z.x, t.pos.z - z.z) < z.r) t.takeHit({ dmg: z.dmg, dir: new THREE.Vector3(0, 0, 1), kind: 'spell', el: 'flame', quiet: true }); } }
  }
  clear() { this.closes = false; this.queue = []; this.zones = []; this.later = []; }
}
