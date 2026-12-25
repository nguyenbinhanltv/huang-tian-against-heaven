import * as THREE from 'three';
import type { Words } from '../i18n';
import { PARTS, SLOTS, part, type Part, type PartId } from './forge';
import type { Game } from './Game';
import { PAL } from './fx';
import { words } from './store';
import type { Stage } from './tuning';
import { change, type Mods, type Row } from './upgrades';
import { hyp, rng } from './util';

/** [ref 168.9 to 174.5 s] Grey, blue, purple and orange scrollwork under an item names its grade. */
export const TIERS = [{ color: '#a3a6b6' }, { color: '#5f80ff' }, { color: '#a95cff' }, { color: '#ff8b32' }] as const;
export type ItemId = 'vase' | 'block' | 'dais' | 'gourd' | 'wood' | 'jade' | 'bell' | 'glass' | 'sheath' | 'ginseng' | 'sprig';
export type RingId = 'jade' | 'bamboo' | 'blossom';
/** `cell` is the picture's place in trove.webp, counted along its rows of five. */
export interface Item { /** A part for the forge. */ part?: true; id: string; tier: 0 | 1 | 2 | 3; cell: number; /** A purse, holding this many. */ stones?: number }
export interface Haul { ring: RingId; tier: 0 | 1 | 2 | 3; cell: number; stones: number; items: (Item | null)[] }
type Def = Item & { id: ItemId; mod?: (m: Mods) => void; use?: (g: Game) => void; rows?: (g: Game) => Row[] };

const life = (g: Game) => Math.min(g.player.maxHp, g.player.hp + g.player.maxHp * 0.25 * g.mods.mend), sap = (g: Game) => (Number.isFinite(g.player.gaugeMax) ? Math.min(g.player.gaugeMax, g.player.gauge + g.player.gaugeMax * 0.35) : g.player.gauge);
/** Kept for the rest of the run; each is found once. */
const TREASURES: Def[] = [
  { id: 'vase', tier: 3, cell: 2, mod: (m) => { m.mend += 0.5; } },
  { id: 'block', tier: 2, cell: 6, mod: (m) => { m.load -= 0.35; } },
  { id: 'dais', tier: 1, cell: 7, mod: (m) => { m.well += 0.12; } },
  { id: 'gourd', tier: 2, cell: 5, mod: (m) => { m.hunt += 1; } },
  { id: 'wood', tier: 2, cell: 11, mod: (m) => { m.thunder += 1; m.resist += 0.15; } },
  { id: 'jade', tier: 2, cell: 8, mod: (m) => { m.spell += 0.18; } },
  { id: 'bell', tier: 1, cell: 9, mod: (m) => { m.parryWindow += 0.05; } },
  { id: 'glass', tier: 1, cell: 10, mod: (m) => { m.guard += 0.1; } },
  { id: 'sheath', tier: 2, cell: 15, mod: (m) => { m.scar += 1; } }, // [PV 50 s] the item card says exactly this
];
/** Spent the moment they are taken. */
const REMEDIES: Def[] = [
  { id: 'ginseng', tier: 0, cell: 4, use: (g) => { g.player.hp = life(g); }, rows: (g) => [[words().stats.life, String(Math.round(g.player.hp)), String(Math.round(life(g)))]] },
  { id: 'sprig', tier: 1, cell: 3, use: (g) => { const p = g.player; p.addCharge(p.slots); p.gauge = sap(g); }, rows: (g) => { const p = g.player, k = p.gaugeMax; return [[words().stats.slots, String(Math.floor(p.charge)), String(p.slots - p.woven.length)], ...(Number.isFinite(k) ? [[words().stats.gauge, `${Math.round((p.gauge / k) * 100)}%`, `${Math.round((sap(g) / k) * 100)}%`] as Row] : [])]; } },
];
/** [ref 168.9 to 174.5 s] Weapon parts lie in the rings among everything else, shown by the emblem of the place they fit. */
const blank = (p: Part): Item => ({ part: true, id: p.id, tier: p.tier, cell: EMBLEM + SLOTS.indexOf(p.slot) });
/** Pictures from here on come from the sheet of emblems. */
export const EMBLEM = 20;
const purse = (n: number): Item => ({ id: `purse${n}`, tier: n < 500 ? 0 : 2, cell: n < 500 ? 0 : 1, stones: n });
const RINGS = [{ ring: 'jade', tier: 0, cell: 13 }, { ring: 'bamboo', tier: 1, cell: 12 }, { ring: 'blossom', tier: 3, cell: 14 }] as const;
/** What a find is called, what it does, and what is told of it. */
export const tale = (it: Item, W: Words): { name: string; text: string; lore: string } => (it.part ? { ...W.parts[it.id as PartId], lore: W.fits[part(it.id)!.of ?? 'any'] } : it.stones ? { name: W.purse.names[it.stones < 500 ? 0 : 1], text: W.purse.text(it.stones), lore: W.purse.lore } : W.items[it.id as ItemId]);
const DEFS = new Map<string, Def>([...TREASURES, ...REMEDIES].map((d) => [d.id, d])), plain = ({ mod: _m, use: _u, rows: _r, ...it }: Def): Item => it;

/** What a ring of this grade holds: loose stones, a purse, a remedy, and one treasure (two in the best rings, and `more` if somebody has earned them). */
export function fill(grade: 0 | 1 | 2, owned: readonly Item[], parts: readonly string[], only?: readonly string[], more = 0): Haul {
  const left = TREASURES.filter((d) => !owned.some((o) => o.id === d.id)), items: Item[] = [], near = (n: number) => Math.round(n * rng.range(0.8, 1.25));
  if (only) for (const id of only) { const p = part(id); items.push(p ? blank(p) : plain(DEFS.get(id)!)); }
  else { for (let i = 0; i < (grade === 2 ? 2 : 1) + more; i++) { if (!left.length) { items.push(purse(near(700))); continue; } let k = rng.next() * left.reduce((a, d) => a + (grade === 2 ? d.tier + 1 : 4 - d.tier), 0), n = 0; while ((k -= grade === 2 ? left[n]!.tier + 1 : 4 - left[n]!.tier) > 0 && n < left.length - 1) n++; items.push(plain(left.splice(n, 1)[0]!)); }
    const loose = PARTS.filter((p) => !parts.includes(p.id)); if (loose.length) { const w = loose.map((p) => [[4, 2], [4, 3], [2, 4], [1, 4]][p.tier]![grade === 2 ? 1 : 0]!); let k = rng.next() * w.reduce((a, b) => a + b, 0), n = 0; while ((k -= w[n]!) > 0 && n < w.length - 1) n++; items.push(blank(loose[n]!)); }
    items.push(plain(REMEDIES[rng.next() < 0.6 ? 0 : 1]!)); items.push(purse(near(grade === 2 ? 620 : 160))); }
  return { ...RINGS[grade], stones: near([240, 460, 980][grade]!), items };
}
/** Before and after, for the card beside the ring. */
export function effects(id: string, g: Game): Row[] { if (part(id)) return g.forge.rows(id); const d = DEFS.get(id); return d?.mod ? change(g.mods, d.mod) : (d?.rows?.(g) ?? []); }
export function grant(it: Item, g: Game) { if (it.part) { g.forge.own(it.id); return false; } const d = DEFS.get(it.id); if (it.stones) g.stones += it.stones; d?.mod?.(g.mods); d?.use?.(g); return !!d?.mod; }

const A = new THREE.Vector3(), REACH = 2.3;
/** A storage ring left on the ground by the last of a wave: a blue point under a sliver of light. It borrows the shared effect pools, so there is nothing of its own to dispose. */
export class Cache {
  on = false; pos = new THREE.Vector3(); haul: Haul | null = null; private stage: Stage = 'field'; private t = 0; private beat = 0; private seen = false; private linger = 0; private lift = -1; private wish = 0; private gilt = false;
  constructor(private g: Game) {}
  /** `gilt`: it lies there in the light of a lantern. */
  drop(at: THREE.Vector3, haul: Haul, gilt = false) { this.gilt = gilt; this.on = true; this.seen = false; this.lift = -1; this.wish = 0; this.t = this.beat = 0; this.haul = haul; this.stage = this.g.stage; this.pos.copy(at).setY(0); this.g.confine(this.pos, 1); this.g.fx.streaks.star(A.copy(this.pos).setY(0.3), gilt ? 2.1 : 1.6, gilt ? PAL.gold : PAL.blueSoft, 0.5); this.g.sound.play('soul'); }
  clear() { this.on = false; this.haul = null; this.lift = -1; this.wish = 0; }
  /** The next step of the run waits while this is true: until the ring is emptied, or left behind once opened. */
  get waiting() { return this.on; }
  get here() { return this.on && this.stage === this.g.stage; }
  /** Out of reach once the storm has been called: the ring waits for the hero to come back down. */
  get near() { return this.here && !this.g.director.inTrial && this.lift < 0 && this.t > 0.35 && hyp(this.pos.x - this.g.player.pos.x, this.pos.z - this.g.player.pos.z) < REACH; }
  /** [ref 169.2 s] Down on one knee; the ring's light arcs up into the hand, and the screen opens. */
  private take() { this.wish = 0; this.g.player.reach(this.pos, () => { this.lift = 0; this.g.sound.play('draw'); this.g.fx.streaks.star(A.copy(this.pos).setY(0.25), 0.55, PAL.blueSoft, 0.22); }); }
  /** Asked for in the middle of a cut or a dash, it waits until he has seen that through. */
  collect() { this.wish = 0.6; }
  /** Closing the screen with things still inside leaves the ring there for a few seconds. */
  shut() { this.lift = -1; if (!this.haul || (!this.haul.stones && this.haul.items.every((i) => !i))) this.clear(); else { this.seen = true; this.linger = 6; } }
  update(dt: number) {
    if (!this.here || dt <= 0) return; const g = this.g, p = g.player; this.t += dt; this.beat -= dt; if (this.wish > 0) { this.wish -= dt; if (this.near && p.state === 'free') this.take(); } if (this.seen && this.lift < 0 && p.state !== 'take' && (this.linger -= dt) <= 0) { g.fx.streaks.glow(A.copy(this.pos).setY(0.3), 0.9, PAL.blueSoft, 0.4); this.clear(); return; }
    if (!this.seen && this.t > 7) { const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = hyp(dx, dz); if (d > 1.8) { const k = Math.min(d - 1.8, 4.5 * dt) / d; this.pos.x += dx * k; this.pos.z += dz * k; } } // nobody has to hunt for it: it comes over by itself
    A.copy(this.pos).setY(0.22); const s = g.fx.streaks;
    if (this.lift >= 0) { this.lift += dt / 0.34; const k = Math.min(1, this.lift), h = p.h.socket('aura_core', new THREE.Vector3()); A.lerp(h, k * k); A.y += Math.sin(k * Math.PI) * 0.9; g.fx.parts.emit({ n: 3, at: A, spread: 0.05, speed: [0, 0.4], size: [0.07, 0.13], life: [0.16, 0.34], color: PAL.blueSoft, color2: PAL.violet, shape: 'dot' }); s.glow(A, 0.3, PAL.blueSoft, 0.1); if (k >= 1) { this.lift = -1; g.openLoot(); } return; }
    if (this.beat <= 0) { this.beat = 0.09; const k = 0.85 + 0.15 * Math.sin(this.t * 3.1); s.glow(A, 0.46 * k, this.gilt ? PAL.gold : PAL.blue, 0.26); s.glow(A, 0.17, PAL.white, 0.24); s.column(A.setY(0.3), this.gilt ? 1.5 : 0.95, this.gilt ? 0.05 : 0.032, PAL.goldSoft, 0.3); A.setY(0.42); s.column(A, 0.6, 0.022, PAL.white, 0.3); if (rng.next() < 0.4) g.fx.parts.emit({ n: 1, at: A.setY(0.2), spread: 0.2, speed: [0, 0.2], up: 0.8, size: [0.02, 0.045], life: [0.6, 1.2], color: PAL.blueSoft, color2: PAL.violet, shape: 'dot' }); }
  }
}
