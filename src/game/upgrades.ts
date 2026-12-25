import { words } from './store';
import type { Rng } from './util';
import { PLAYER, type Element } from './tuning';

export const baseMods = () => ({ melee: 1, spell: 1, haste: 1, dash: 1, dashBolt: 0, parryWindow: 0, parryHeal: 0, counter: 1, leech: 0, charge: 0.5, blades: 6, thunder: 2, flame: 1, talismans: 3, qi: 1, hp: 0, move: 1, resist: 0, echo: 0, burn: 1, mend: 1, hunt: 0, load: 1, well: 0, guard: 0, evade: 0, linger: 0, sweep: 0, wrath: 0, prime: 0, revive: 0, keep: 0, snare: 0, scar: 0 });
export type Mods = ReturnType<typeof baseMods>;
/** What it is called and what it says it does stand in the dictionaries, under its id. */
export interface Card { id: CardId; tier: 1 | 2 | 3; el?: Element; max: number }
const C = <const I extends string>(id: I, tier: 1 | 2 | 3, apply: (m: Mods) => void, el?: Element, max = 2) => ({ id, tier, el, max, apply });
const POOL = [
  C('edge', 1, (m) => { m.melee += 0.25; }, undefined, 3),
  C('haste', 1, (m) => { m.haste += 0.14; }),
  C('sutra', 1, (m) => { m.spell += 0.25; }, undefined, 3),
  C('body', 1, (m) => { m.hp += 1; }),
  C('step', 2, (m) => { m.dash += 1; }, undefined, 1),
  C('wake', 2, (m) => { m.dashBolt += 1; }, 'thunder', 1),
  C('mirror', 1, (m) => { m.parryWindow += 0.09; }),
  C('return', 2, (m) => { m.counter += 1; m.parryHeal += 22; }, undefined, 1),
  C('leech', 2, (m) => { m.leech += 2.5; }),
  C('flow', 1, (m) => { m.charge += 0.25; }),
  C('swords', 2, (m) => { m.blades += 4; }, 'blade'),
  C('writ', 1, (m) => { m.talismans += 2; }, 'talisman'),
  C('storm', 2, (m) => { m.thunder += 2; }, 'thunder'),
  C('pyre', 2, (m) => { m.flame += 0.3; m.burn += 1; }, 'flame'),
  C('gather', 1, (m) => { m.qi += 0.4; }),
  C('defy', 3, (m) => { m.resist += 0.35; m.echo += 1; }, 'thunder', 1),
];
export type CardId = (typeof POOL)[number]['id'];
export const cardOf = (id: string): Card | undefined => { const c = POOL.find((x) => x.id === id); if (!c) return undefined; const { apply: _a, ...card } = c; return card; };
/** What a dash that cuts deals, before other bonuses. */
export const SWEEP = 22;
export const applyCard = (id: string, m: Mods) => POOL.find((c) => c.id === id)?.apply(m);
/** Written with the decimal mark of the language in use. */
export const dec = (v: number, digits = 1) => String(+v.toFixed(digits)).replace('.', words().point);
const pct = (v: number) => `${Math.round(v * 100)}%`, num = (v: number) => dec(v), yes = (v: number) => (v ? words().yes : words().no);
/** How each number is shown before and after a change. */
const SHOW: Record<keyof Mods, (v: number) => string> = {
  melee: pct, spell: pct, haste: pct, dash: num, dashBolt: num, parryWindow: (v) => words().ms(Math.round((PLAYER.parry.window + v) * 1000)), parryHeal: num, counter: pct, leech: num, charge: pct, blades: num, thunder: num, flame: pct, talismans: num, qi: pct, hp: (v) => `+${v}`, move: pct, resist: (v) => pct(1 - v), echo: num, burn: pct,
  mend: pct, hunt: num, load: pct, well: (v) => dec(v, 2), guard: (v) => pct(1 - v), evade: (v) => pct(0.34 + v), linger: yes, sweep: (v) => String(Math.round(v * SWEEP)), wrath: (v) => `+${pct(v)}`, prime: yes, revive: num, keep: num, snare: yes, scar: yes,
};
export type Row = [label: string, before: string, after: string];
/** What a card or a treasure would change right now. */
export const gains = (id: string, m: Mods) => change(m, (n) => applyCard(id, n));
export function change(m: Mods, apply: (m: Mods) => void): Row[] {
  const next = { ...m }; apply(next); return (Object.keys(SHOW) as (keyof Mods)[]).filter((k) => next[k] !== m[k]).map((k) => [words().stats[k], SHOW[k](m[k]), SHOW[k](next[k])]);
}
/** `not` names the slips just turned down, so a redraw shows new ones for as long as there are enough. */
export function draft(r: Rng, taken: Card[], not: Card[] = [], n = 3): Card[] {
  const open = POOL.filter((c) => taken.filter((t) => t.id === c.id).length < c.max), other = open.filter((c) => !not.some((x) => x.id === c.id)), left = other.length >= n ? other : open, out: Card[] = [];
  while (out.length < n && left.length) { const w = left.map((c) => [0, 6, 4, 2][c.tier]!); let k = r.next() * w.reduce((a, b) => a + b, 0), i = 0; while ((k -= w[i]!) > 0 && i < left.length - 1) i++; const { apply: _a, ...card } = left.splice(i, 1)[0]!; out.push(card); }
  return out;
}
