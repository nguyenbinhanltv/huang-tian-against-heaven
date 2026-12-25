import type * as THREE from 'three';
import type { Kit, Smith } from './assets';
import type { Game } from './Game';
import { ui, words } from './store';
import { ARMS, GUARD_SHARE, WEAPONS, type Weapon, type WeaponId } from './tuning';
import { dec } from './upgrades';
import { clamp } from './util';

/** [ref 162 to 168 s] A weapon is a blade, a guard, a grip and a pommel, with a core and an intent set into it. */
export type Slot = 'blade' | 'guard' | 'grip' | 'pommel' | 'core' | 'intent';
export const SLOTS: readonly Slot[] = ['blade', 'guard', 'grip', 'pommel', 'core', 'intent'];
export type Stat = Weapon['stat'];
/** What a part does beyond its numbers; the player asks for these by name. */
export type Knack = 'reap' | 'rim' | 'far' | 'tide' | 'bare' | 'tithe' | 'dodge' | 'echo' | 'cast' | 'heft' | 'bolt' | 'sear' | 'defy' | 'still';
export interface Part { id: PartId; slot: Slot; tier: 0 | 1 | 2 | 3; stat: Partial<Stat>; /** Blades belong to one weapon. */ of?: WeaponId; knack?: Knack }
export type Loadout = Record<Slot, string>;
export interface ForgeView { smith: Smith; fit: Record<WeaponId, Loadout>; owned: readonly string[]; names: Record<WeaponId, string> }

/** Length in cm that a weapon's collar and haft add to its blade, whoever made them. */
const FRAME: Record<WeaponId, { guard: number; grip: number }> = { jian: { guard: 3, grip: 29 }, cleaver: { guard: 14, grip: 57 }, thorn: { guard: 8, grip: 188 } };
const P = <const I extends string>(id: I, slot: Slot, tier: Part['tier'], stat: Part['stat'], knack?: Knack, of?: WeaponId) => ({ id, slot, tier, stat, knack, of });
/** Names, grades, numbers and effects of the finds follow the cards in the trailer; the cores and intents, which it never opens, are this game's own. */
const MADE = [
  P('iron_blade', 'blade', 0, { dmg: 1.6, length: 99, weight: 32 }, undefined, 'jian'),
  P('moat_blade', 'blade', 3, { dmg: 1.9, length: 139, weight: 46 }, 'reap', 'jian'),
  P('bone_blade', 'blade', 1, { dmg: 2.8, length: 170, weight: 150 }, undefined, 'cleaver'),
  P('warden_blade', 'blade', 0, { dmg: 2.6, length: 58, weight: 54 }, 'rim', 'cleaver'),
  P('leaf_blade', 'blade', 3, { dmg: 2.1, length: 216, weight: 46 }, 'tide', 'cleaver'),
  P('vine_blade', 'blade', 1, { dmg: 1.25, length: 62, weight: 45 }, undefined, 'thorn'),
  P('rust_blade', 'blade', 1, { dmg: 0.8, length: 117, weight: 32 }, 'far', 'thorn'),
  P('iron_guard', 'guard', 0, { guard: 20, weight: 20 }),
  P('bone_guard', 'guard', 1, { guard: 77, weight: 62 }),
  P('vine_guard', 'guard', 1, { guard: -22, weight: 30 }),
  P('lands_guard', 'guard', 3, { guard: 17, weight: 36 }, 'bare'),
  P('king_guard', 'guard', 3, { guard: 60, weight: 50 }, 'tithe'),
  P('shade_guard', 'guard', 3, { guard: 77, weight: 40 }, 'dodge'),
  P('iron_grip', 'grip', 0, { flow: 1, weight: 22 }),
  P('bone_grip', 'grip', 1, { flow: 0.8, weight: 50 }),
  P('vine_grip', 'grip', 1, { flow: 0.78, weight: 64 }),
  P('shade_grip', 'grip', 3, { flow: 1.85, weight: 42 }, 'echo'),
  P('iron_pommel', 'pommel', 0, { crit: 0.1, critDmg: 1.5, weight: 22 }),
  P('bone_pommel', 'pommel', 1, { crit: 0, critDmg: 1.35, weight: 42 }),
  P('vine_pommel', 'pommel', 1, { crit: 0.34, critDmg: 2.2, weight: 36 }),
  P('shade_pommel', 'pommel', 3, { crit: 0, critDmg: 1.35, weight: 34 }, 'cast'),
  P('kalpa_pommel', 'pommel', 2, { crit: 0.14, critDmg: 1.35, weight: 34 }, 'heft'),
  P('bolt_core', 'core', 2, {}, 'bolt'),
  P('sear_core', 'core', 1, {}, 'sear'),
  P('defy_intent', 'intent', 2, {}, 'defy'),
  P('still_intent', 'intent', 1, {}, 'still'),
];
export type PartId = (typeof MADE)[number]['id'];
export const PARTS: readonly Part[] = MADE;
const BY = new Map<string, Part>(PARTS.map((p) => [p.id, p]));
export const part = (id: string) => BY.get(id);
const stock = (k: string): Loadout => ({ blade: k + '_blade', guard: k + '_guard', grip: k + '_grip', pommel: k + '_pommel', core: '', intent: '' });
const STOCK: Record<WeaponId, Loadout> = { jian: stock('iron'), cleaver: stock('bone'), thorn: stock('vine') };
const REAP = 0.01, BARE = 0.02;

/** A weapon as it is fitted now. */
export interface Fitted extends Weapon { knacks: ReadonlySet<Knack>; /** Metres its blade adds to every blow, compared with the one it came with. */ far: number; /** Swing speed from the change in weight. */ swing: number; /** How far off the hero likes to stand while striking. */ stand: number }
const of = (l: Loadout) => SLOTS.flatMap((s) => { const p = BY.get(l[s]); return p ? [p] : []; });
/** What one part brings to one weapon: the collar and the haft are as long as that weapon needs them. */
export const lends = (p: Part, id: WeaponId): Partial<Stat> => (p.slot === 'guard' || p.slot === 'grip' ? { ...p.stat, length: FRAME[id][p.slot] } : p.stat);

/** The parts the hero owns and how the three weapons are put together. Nothing here changes per frame. */
export class Forge {
  owned: string[] = []; fit!: Record<WeaponId, Loadout>; names!: Record<WeaponId, string>; arms!: Record<WeaponId, Fitted>; private grown = 0;
  constructor(private g: Game) { this.reset(); }
  reset() { this.owned = ARMS.flatMap((w) => Object.values(STOCK[w]).filter(Boolean)); this.fit = { jian: { ...STOCK.jian }, cleaver: { ...STOCK.cleaver }, thorn: { ...STOCK.thorn } }; this.names = { jian: '', cleaver: '', thorn: '' }; this.grown = 0; this.refresh(); this.publish(); }
  /** Numbers of a weapon as fitted, or as it would be with `l`. */
  stat(id: WeaponId, l: Loadout = this.fit[id]): Stat {
    const s: Stat = { dmg: 0, length: 0, weight: 0, guard: 0, flow: 0, crit: 0, critDmg: 0 }, ps = of(l), has = (k: Knack) => ps.some((p) => p.knack === k); for (const p of ps) { const add = lends(p, id); for (const k of Object.keys(add) as (keyof Stat)[]) s[k] += add[k]!; }
    if (has('reap')) s.dmg += this.grown; if (has('heft')) s.critDmg += s.weight / 200; if (has('bare')) { s.dmg += Math.max(0, s.guard + this.g.mods.guard * GUARD_SHARE) * BARE; s.guard = 0; } // it takes what the heart mirror gives, too
    for (const k of Object.keys(s) as (keyof Stat)[]) s[k] = +s[k].toFixed(3); return s;
  }
  refresh() {
    const make = (id: WeaponId): Fitted => { const w = WEAPONS[id], stat = this.stat(id), knacks = new Set(of(this.fit[id]).flatMap((p) => (p.knack ? [p.knack] : []))); return { ...w, stat, knacks, far: (stat.length - w.stat.length) * 0.007, swing: 1 + clamp((w.stat.weight - stat.weight) / 700, -0.16, 0.16), stand: knacks.has('far') ? 2.7 : knacks.has('rim') ? 1.7 : 1 }; };
    this.arms = { jian: make('jian'), cleaver: make('cleaver'), thorn: make('thorn') };
  }
  has(id: string) { return this.owned.includes(id); }
  own(id: string) { if (this.has(id)) return; this.owned = [...this.owned, id]; this.publish(); }
  /** Parts that could go into a place, in the order they were found. An empty core or intent is a choice as well. */
  choices(id: WeaponId, slot: Slot): string[] { const out = this.owned.filter((k) => { const p = BY.get(k)!; return p.slot === slot && (!p.of || p.of === id); }); return slot === 'core' || slot === 'intent' ? ['', ...out] : out; }
  set(id: WeaponId, slot: Slot, k: string) { if (this.fit[id][slot] === k || !this.choices(id, slot).includes(k)) return false; this.fit = { ...this.fit, [id]: { ...this.fit[id], [slot]: k } }; this.refresh(); this.g.player.refit(id); this.publish(); return true; }
  name(id: WeaponId, s: string) { this.names = { ...this.names, [id]: s.trim().slice(0, 16) }; this.publish(); }
  /** A soldier of heaven has fallen to the weapon in hand. */
  felled() { if (this.arms[this.g.player.arm].knacks.has('reap')) { this.grown += REAP; this.refresh(); } }
  /** Before and after, for the card beside a ring that holds this part. */
  rows(k: string): [string, string, string][] {
    const p = BY.get(k); if (!p) return []; const id = p.of ?? this.g.player.arm, a = this.stat(id), b = this.stat(id, { ...this.fit[id], [p.slot]: k }); return FACTS.filter(([f]) => a[f] !== b[f]).map(([f, show]) => [words().facts[f], show(a[f]), show(b[f])]);
  }
  private publish() { ui.set({ forge: { smith: this.g.kit.smith, fit: this.fit, owned: this.owned, names: this.names } }); }
  /** The models of the treasures have come. Whoever was quicker than the line has held a plain weapon so far. */
  arrived() { for (const w of ARMS) if (SLOTS.some((s) => this.fit[w][s] !== STOCK[w][s])) this.g.player.refit(w); }
  /** Where each part hangs on a weapon, for the model in the hero's hand. */
  mounts(id: WeaponId) { return hang(this.g.kit, id, this.fit[id]); }
}
/** The parts of a weapon as models with their heights along the shaft; without a loadout, the ones it was made with. Those also stand in for a treasure whose model is still on its way. */
export function hang(kit: Kit, id: WeaponId, l: Loadout = STOCK[id]): { src: THREE.Object3D; y: number; k: number }[] {
  const m = kit.smith.mounts[id]!, own = STOCK[id], at = (n: string, plain: string, y: number, k: number) => { const src = kit.arm(n) ?? kit.arm(plain); if (!src) throw new Error('weapon part missing: ' + n); return { src, y, k }; }; return [at(l.blade, own.blade, m.collar, 1), at(l.guard, own.guard, m.collar, m.k), at(`${l.grip}_${id}`, `${own.grip}_${id}`, 0, 1), at(l.pommel, own.pommel, m.butt, m.k)];
}
const pct = (v: number) => `${Math.round(v * 100)}%`;
/** [ref 163 s] The trailer's seven numbers, in its order. */
export const FACTS: readonly [keyof Stat, (v: number) => string][] = [['dmg', (v) => dec(v, 2)], ['length', (v) => String(Math.round(v))], ['weight', (v) => String(Math.round(v))], ['guard', (v) => String(Math.round(v))], ['flow', pct], ['crit', pct], ['critDmg', pct]];
