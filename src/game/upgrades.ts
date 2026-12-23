import type { Rng } from './util';
import type { Element } from './tuning';

export const baseMods = () => ({ melee: 1, spell: 1, haste: 1, dash: 1, dashBolt: 0, parryWindow: 0, parryHeal: 0, counter: 1, leech: 0, charge: 0.5, blades: 6, thunder: 2, flame: 1, talismans: 3, qi: 1, hp: 0, move: 1, resist: 0, echo: 0, burn: 1 });
export type Mods = ReturnType<typeof baseMods>;
export interface Card { id: string; zh: string; en: string; text: string; tier: 1 | 2 | 3; el?: Element; max: number }
const C = (id: string, zh: string, en: string, text: string, tier: 1 | 2 | 3, apply: (m: Mods) => void, el?: Element, max = 2) => ({ id, zh, en, text, tier, el, max, apply });
const POOL = [
  C('edge', '砺锋', 'Whetted Edge', 'Blade attacks deal 25% more damage.', 1, (m) => { m.melee += 0.25; }, undefined, 3),
  C('haste', '疾风', 'Gale Hand', 'Attacks swing 14% faster.', 1, (m) => { m.haste += 0.14; }),
  C('sutra', '心经', 'Heart Sutra', 'Spells deal 25% more damage.', 1, (m) => { m.spell += 0.25; }, undefined, 3),
  C('body', '金身', 'Gilded Body', 'Gain one more life segment and heal fully.', 1, (m) => { m.hp += 1; }),
  C('step', '踏虚', 'Void Step', 'Gain another dash charge.', 2, (m) => { m.dash += 1; }, undefined, 1),
  C('wake', '雷痕', 'Thunder Wake', 'Dashing calls a bolt onto the spot you left.', 2, (m) => { m.dashBolt += 1; }, 'thunder', 1),
  C('mirror', '明镜', 'Clear Mirror', 'The parry window lasts 40% longer.', 1, (m) => { m.parryWindow += 0.09; }),
  C('return', '还施', 'Returned Blow', 'Counter bursts deal double damage and heal you.', 2, (m) => { m.counter += 1; m.parryHeal += 22; }, undefined, 1),
  C('leech', '噬魂', 'Soul Eater', 'Blade hits restore a little life.', 2, (m) => { m.leech += 2.5; }),
  C('flow', '周天', 'Full Circulation', 'Hits charge chain slots 50% faster.', 1, (m) => { m.charge += 0.25; }),
  C('swords', '万剑', 'Myriad Swords', 'Blade nodes loose four more spirit swords.', 2, (m) => { m.blades += 4; }, 'blade'),
  C('writ', '敕令', 'Imperial Writ', 'Talisman nodes throw two more seals.', 1, (m) => { m.talismans += 2; }, 'talisman'),
  C('storm', '引劫', 'Borrowed Storm', 'Thunder nodes strike two more foes.', 2, (m) => { m.thunder += 2; }, 'thunder'),
  C('pyre', '业火', 'Karmic Pyre', 'Flame bursts reach 30% wider and burn twice as long.', 2, (m) => { m.flame += 0.3; m.burn += 1; }, 'flame'),
  C('gather', '聚灵', 'Spirit Gathering', 'Absorb 40% more qi from fallen foes.', 1, (m) => { m.qi += 0.4; }),
  C('defy', '逆天', 'Defy Heaven', 'Take 35% less damage from tribulation bolts. Parried bolts strike your foes.', 3, (m) => { m.resist += 0.35; m.echo += 1; }, 'thunder', 1),
];
export const applyCard = (id: string, m: Mods) => POOL.find((c) => c.id === id)?.apply(m);
export function draft(r: Rng, taken: Card[], n = 3): Card[] {
  const left = POOL.filter((c) => taken.filter((t) => t.id === c.id).length < c.max), out: Card[] = [];
  while (out.length < n && left.length) { const w = left.map((c) => [0, 6, 4, 2][c.tier]!); let k = r.next() * w.reduce((a, b) => a + b, 0), i = 0; while ((k -= w[i]!) > 0 && i < left.length - 1) i++; const { apply: _a, ...card } = left.splice(i, 1)[0]!; out.push(card); }
  return out;
}
