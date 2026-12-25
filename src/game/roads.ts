/** [ours] Where the way forks, from the second climb on: a hard road and an easy one, and what waits on each. Before the last wave: three companies and a fuller ring, or thinner ranks, a drink at a spring and a poorer ring. Before the ledge: a captain with an edict and the ring he guards, or herbs by the wayside. */
export type RoadId = 'banner' | 'mist' | 'bones' | 'spring';
export const FORKS: readonly (readonly [hard: RoadId, easy: RoadId])[] = [['banner', 'mist'], ['bones', 'spring']];
/** What the easy ones give back: a share of his whole life, and whether the chain fills as well. */
export const REST: Partial<Record<RoadId, { life: number; charge: boolean }>> = { mist: { life: 0.35, charge: false }, spring: { life: 0.5, charge: true } };
export const hard = (r: RoadId) => r === 'banner' || r === 'bones';
