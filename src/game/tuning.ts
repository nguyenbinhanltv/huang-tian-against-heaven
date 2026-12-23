/** Numbers marked [ref] were measured from the gameplay trailer; see docs/reference-manifest.json. */
export const FOV = 32;
export const CAMERA = {
  field: { dist: 13.4, pitch: 48, lift: 0.9, lead: 0.35 }, // [ref] player about 17% of frame height, resting near 60% down
  elite: { dist: 12.0, pitch: 41, lift: 0.9, lead: 0.6 },
  tribulation: { dist: 20.5, pitch: 28.5, lift: 0.7, lead: 4.8 }, // [ref] far crags, the rim and the cloud sea all in frame
  rite: { dist: 16.3, pitch: 34, lift: 0.5, lead: 0 }, // [ref 186 s] breakthrough between the petrified stumps
  riteWide: { dist: 21.5, pitch: 34, lift: 1.7, lead: 0 }, // [ref 188.3 s] the slow pull back
  boss: { dist: 20.6, pitch: 47, lift: 0.8, lead: 0.4 }, // [ref] player about 11% of frame height
  tidal: { dist: 55, pitch: 17.5, lift: 1.4, lead: 16 }, // [ref 113 s] hero 6% of frame height at 66% down, horizon right under the top edge
  omen: { dist: 17, pitch: 6, lift: 3.4, lead: 14 }, // looks up at the heavenly host before a tribulation
  reveal: { dist: 11.5, pitch: -9.5, lift: 2.75, lead: 0 }, // [ref] water-level, tilted up; boss about 35% of frame height under the pagoda
  menu: { dist: 7.2, pitch: 7, lift: 1.7, lead: 3 },
} as const;
export type Shot = keyof typeof CAMERA;

export const PLAYER = {
  speed: 6.6, accel: 16, radius: 0.42,
  dash: { speed: 24, time: 0.2, iframes: 0.27, cooldown: 0.42, ghosts: 6 },
  parry: { window: 0.22, recover: 0.46, hitstop: 0.13, slowmo: 0.24, smear: 0.35 }, // [ref] smear about 0.35 s; poses hold 0.13 s
  attacks: [
    { clip: 'atk1', speed: 1.3, dmg: 26, reach: 2.7, arc: 2.2, lunge: 5.5, roll: 0.35, heavy: false },
    { clip: 'atk2', speed: 1.3, dmg: 28, reach: 2.7, arc: 2.2, lunge: 5.0, roll: -0.5, heavy: false },
    { clip: 'atk3', speed: 1.35, dmg: 38, reach: 2.9, arc: 1.7, lunge: 6.5, roll: 1.25, heavy: false },
    { clip: 'atk4', speed: 1.25, dmg: 58, reach: 3.7, arc: 1.2, lunge: 11, roll: 0.15, heavy: true },
  ],
} as const;

export type Element = 'talisman' | 'blade' | 'thunder' | 'flame';
export const ELEMENTS: Record<Element, { glyph: string; name: string; color: string; key: string }> = {
  talisman: { glyph: '符', name: 'Talisman', color: '#e9bd62', key: '1' },
  blade: { glyph: '剑', name: 'Blade', color: '#aab4ff', key: '2' },
  thunder: { glyph: '雷', name: 'Thunder', color: '#9a6cff', key: '3' },
  flame: { glyph: '炎', name: 'Flame', color: '#ff7a35', key: '4' },
};
/** Ordered pairs inside a chain fuse into a stronger second node. */
export const FUSIONS: Partial<Record<`${Element}>${Element}`, { name: string; glyph: string }>> = {
  'talisman>thunder': { name: "Heaven's Writ", glyph: '天敕' },
  'talisman>blade': { name: 'Sealed Edge', glyph: '封刃' },
  'talisman>flame': { name: 'Ash Seal', glyph: '烬印' },
  'blade>thunder': { name: 'Storm Conductor', glyph: '引雷' },
  'blade>flame': { name: 'Forge Rain', glyph: '锻雨' },
  'thunder>blade': { name: 'Thunder Swords', glyph: '雷剑' },
  'thunder>flame': { name: 'Falling Star', glyph: '坠星' },
  'flame>blade': { name: 'Burning Swords', glyph: '焚剑' },
  'flame>thunder': { name: 'Wildfire Storm', glyph: '雷火' },
};
export const CHAIN_CADENCE = 0.24;

export const REALMS = [ // [ref] HP segments 3/4/5 and chain pips 2/3/4 grow with the realm
  { name: '筑基', full: '筑基境', en: 'Foundation', segments: 3, pips: 2, gauge: 100, bolts: 14 },
  { name: '金丹', full: '金丹境', en: 'Golden Core', segments: 4, pips: 3, gauge: 120, bolts: 20 },
  { name: '元婴', full: '元婴境', en: 'Nascent Soul', segments: 5, pips: 4, gauge: 220, bolts: 26 },
  { name: '化神', full: '化神境', en: 'Spirit Severing', segments: 6, pips: 5, gauge: Infinity, bolts: 30 },
] as const;
export const SEGMENT_HP = 100;

export const TRIBULATION = { rate: 2.6, telegraph: 0.85, heavyTelegraph: 1.15, radius: 1.7, heavyRadius: 2.9, dmg: 42, heavyDmg: 70 }; // [ref] 25 to 17 strikes in 3 s

export const HIT = { streak: 0.2, flare: 0.28 }; // [ref]
export const TELL = { lead: 0.3, glint: 0.15 }; // [ref UeINBNgiOGY] the blade glints this long before it lands

export const BLOOD = { gather: 0.6, flow: 0.3, thrust: 1.6, near: 2.6, far: 10, cooldown: 7.5, dmg: 1.2 }; // [ref 77.4 to 78.7 s] needles close in 0.6 s, contact 1.3 s after they appear

export const ENEMY = {
  spear: { model: 'soldier', weapon: 'spear', scale: 1.0, hp: 110, speed: 3.1, dmg: 42, qi: 12, reach: 2.9, posture: 1 },
  caster: { model: 'soldier', weapon: 'jian', scale: 0.98, hp: 80, speed: 2.6, dmg: 34, qi: 12, reach: 11, posture: 1 },
  captain: { model: 'captain', weapon: 'glaive', scale: 1.16, hp: 680, speed: 3.4, dmg: 62, qi: 46, reach: 3.5, posture: 2 },
} as const;
export type EnemyKind = keyof typeof ENEMY;

export const BOSS = { hp: 5600, dmg: 58, scale: 1.24, speed: 4.4, posture: 4, stagger: 3.6, phase2: 0.55 };
/** [ref 105.05 to 105.4 s] `lead` from the fan of light to contact; the step in between crosses any distance. `stand` is where he stops short of the hero. */
export const SEVER = { lead: 0.35, wind: 0.62, step: 0.19, stand: 3.6, reach: 5.2, dmg: 0.95, rest: 0.42 };
/** [ref 107.05 to 107.4 s] Sparks gather on him, then the sea stands up round the hero. */
export const SPIRES = { wind: 1.0, radius: 6.5, count: 14, height: 6.4, dmg: 1.05, rest: 0.95 };

/** [ref 111.6 to 116.1 s] The great cut: he rises while the sea heaps up, red lightning runs into the blade, he holds it, the light breaks and the sea opens along a line through the hero.
 *  `lane` is the half width that hurts; the line is fixed when the light breaks. `far`, `high`, `side` place him against the hero. */
export const TIDE = { rise: 2.45, gather: 0.95, hold: 0.8, flash: 0.24, after: 1.3, cuts: 2, again: 0.3, lane: 1.9, dmg: 1.35, far: 15, high: 9.6, side: 12.5 };

export type Stage = 'field' | 'peak' | 'altar' | 'boss';
export const ARENA = { radius: 23.5, peakRadius: 13, altarRadius: 2.6, bossRadius: 30 };
export const stageRadius = (s: Stage) => (s === 'boss' ? ARENA.bossRadius : s === 'peak' ? ARENA.peakRadius : s === 'altar' ? ARENA.altarRadius : ARENA.radius);
