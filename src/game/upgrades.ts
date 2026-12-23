import type { Rng } from './util';
import { PLAYER, type Element } from './tuning';

export const baseMods = () => ({ melee: 1, spell: 1, haste: 1, dash: 1, dashBolt: 0, parryWindow: 0, parryHeal: 0, counter: 1, leech: 0, charge: 0.5, blades: 6, thunder: 2, flame: 1, talismans: 3, qi: 1, hp: 0, move: 1, resist: 0, echo: 0, burn: 1, mend: 1, hunt: 0, load: 1, well: 0, guard: 0, evade: 0, linger: 0, sweep: 0, wrath: 0, prime: 0, revive: 0, keep: 0 });
export type Mods = ReturnType<typeof baseMods>;
export interface Card { id: string; zh: string; en: string; verse: string; text: string; tier: 1 | 2 | 3; el?: Element; max: number }
const C = (id: string, zh: string, en: string, verse: string, text: string, tier: 1 | 2 | 3, apply: (m: Mods) => void, el?: Element, max = 2) => ({ id, zh, en, verse, text, tier, el, max, apply });
const POOL = [
  C('edge', '砺锋', 'Whetted Edge', '石上磨霜刃 人前试雪锋', 'Blade attacks deal 25% more damage.', 1, (m) => { m.melee += 0.25; }, undefined, 3),
  C('haste', '疾风', 'Gale Hand', '袖底长风起 剑过影方来', 'Attacks swing 14% faster.', 1, (m) => { m.haste += 0.14; }),
  C('sutra', '心经', 'Heart Sutra', '心定千法生 一念可焚山', 'Spells deal 25% more damage.', 1, (m) => { m.spell += 0.25; }, undefined, 3),
  C('body', '金身', 'Gilded Body', '血肉铸金石 天雷不可摧', 'Gain one more life segment and heal fully.', 1, (m) => { m.hp += 1; }),
  C('step', '踏虚', 'Void Step', '踏虚如平地 一步隔山河', 'Gain another dash charge.', 2, (m) => { m.dash += 1; }, undefined, 1),
  C('wake', '雷痕', 'Thunder Wake', '去处留残影 残影化惊雷', 'Dashing calls a bolt onto the spot you left.', 2, (m) => { m.dashBolt += 1; }, 'thunder', 1),
  C('mirror', '明镜', 'Clear Mirror', '明镜照来剑 一瞬看分明', 'The parry window lasts 40% longer.', 1, (m) => { m.parryWindow += 0.09; }),
  C('return', '还施', 'Returned Blow', '来者不须拒 借力还其身', 'Counter bursts deal double damage and heal you.', 2, (m) => { m.counter += 1; m.parryHeal += 22; }, undefined, 1),
  C('leech', '噬魂', 'Soul Eater', '刃饮仇人血 魂归执剑人', 'Blade hits restore a little life.', 2, (m) => { m.leech += 2.5; }),
  C('flow', '周天', 'Full Circulation', '周天行不息 灵台月自盈', 'Hits charge chain slots 50% faster.', 1, (m) => { m.charge += 0.25; }),
  C('swords', '万剑', 'Myriad Swords', '匣中藏万剑 一啸满长空', 'Blade nodes loose four more spirit swords.', 2, (m) => { m.blades += 4; }, 'blade'),
  C('writ', '敕令', 'Imperial Writ', '朱砂书敕令 鬼神不敢违', 'Talisman nodes throw two more seals.', 1, (m) => { m.talismans += 2; }, 'talisman'),
  C('storm', '引劫', 'Borrowed Storm', '借得天公怒 来诛天上兵', 'Thunder nodes strike two more foes.', 2, (m) => { m.thunder += 2; }, 'thunder'),
  C('pyre', '业火', 'Karmic Pyre', '业火随心起 十里尽成灰', 'Flame bursts reach 30% wider and burn twice as long.', 2, (m) => { m.flame += 0.3; m.burn += 1; }, 'flame'),
  C('gather', '聚灵', 'Spirit Gathering', '百川归一海 万灵聚我身', 'Absorb 40% more qi from fallen foes.', 1, (m) => { m.qi += 0.4; }),
  C('defy', '逆天', 'Defy Heaven', '天要我身死 我偏逆天行', 'Take 35% less damage from tribulation bolts. Parried bolts strike your foes.', 3, (m) => { m.resist += 0.35; m.echo += 1; }, 'thunder', 1),
];
export const cardOf = (id: string): Card | undefined => { const c = POOL.find((x) => x.id === id); if (!c) return undefined; const { apply: _a, ...card } = c; return card; };
/** What a dash that cuts deals, before other bonuses. */
export const SWEEP = 22;
export const applyCard = (id: string, m: Mods) => POOL.find((c) => c.id === id)?.apply(m);
const pct = (v: number) => `${Math.round(v * 100)}%`, num = (v: number) => String(+v.toFixed(1));
const yes = (v: number) => (v ? 'Yes' : 'No');
const STAT: Record<keyof Mods, [string, (v: number) => string]> = {
  melee: ['Blade damage', pct], spell: ['Spell damage', pct], haste: ['Swing speed', pct], dash: ['Dash charges', num], dashBolt: ['Bolts per dash', num], parryWindow: ['Parry window', (v) => `${Math.round((PLAYER.parry.window + v) * 1000)} ms`], parryHeal: ['Life per parry', num], counter: ['Counter damage', pct],
  leech: ['Life per hit', num], charge: ['Charge per hit', pct], blades: ['Spirit swords', num], thunder: ['Foes struck', num], flame: ['Burst reach', pct], talismans: ['Seals thrown', num], qi: ['Qi absorbed', pct], hp: ['Bonus life', (v) => `+${v}`], move: ['Move speed', pct], resist: ['Bolt damage taken', (v) => pct(1 - v)], echo: ['Bolts turned back', num], burn: ['Burn time', pct],
  mend: ['Healing', pct], hunt: ['Swords per kill', num], load: ['Weapon weight', pct], well: ['Slots filled each second', (v) => v.toFixed(2)], guard: ['Damage taken', (v) => pct(1 - v)],
  evade: ['Slot filled by a slipped blow', (v) => pct(0.34 + v)], linger: ['Slipped blows slow the world', yes], sweep: ['Damage dashed through', (v) => String(Math.round(v * SWEEP))], wrath: ['Blade damage near death', (v) => `+${pct(v)}`], prime: ['Fights begin fully charged', yes], revive: ['Second lives', num], keep: ['Slips kept between lives', num],
};
export type Row = [label: string, before: string, after: string];
/** What a card or a treasure would change right now. */
export const gains = (id: string, m: Mods) => change(m, (n) => applyCard(id, n));
export function change(m: Mods, apply: (m: Mods) => void): Row[] {
  const next = { ...m }; apply(next); return (Object.keys(STAT) as (keyof Mods)[]).filter((k) => next[k] !== m[k]).map((k) => [STAT[k][0], STAT[k][1](m[k]), STAT[k][1](next[k])]);
}
/** `not` names the slips just turned down, so a redraw shows new ones for as long as there are enough. */
export function draft(r: Rng, taken: Card[], not: Card[] = [], n = 3): Card[] {
  const open = POOL.filter((c) => taken.filter((t) => t.id === c.id).length < c.max), other = open.filter((c) => !not.some((x) => x.id === c.id)), left = other.length >= n ? other : open, out: Card[] = [];
  while (out.length < n && left.length) { const w = left.map((c) => [0, 6, 4, 2][c.tier]!); let k = r.next() * w.reduce((a, b) => a + b, 0), i = 0; while ((k -= w[i]!) > 0 && i < left.length - 1) i++; const { apply: _a, ...card } = left.splice(i, 1)[0]!; out.push(card); }
  return out;
}
