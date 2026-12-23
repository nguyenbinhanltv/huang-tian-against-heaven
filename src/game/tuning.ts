/** Numbers marked [ref] were measured from the gameplay trailer; see docs/reference-manifest.json. */
export const FOV = 32;
export const CAMERA = {
  field: { dist: 13.4, pitch: 48, lift: 0.9, lead: 0.35 }, // [ref] player about 17% of frame height, resting near 60% down
  elite: { dist: 12.0, pitch: 41, lift: 0.9, lead: 0.6 },
  dell: { dist: 13.6, pitch: 38, lift: 0.7, lead: 0.4 }, // [ref 179 to 184 s] the seal reads as an ellipse 0.65 as tall as it is wide
  ledge: { dist: 13.8, pitch: 44, lift: 0.9, lead: 0.5 }, // [ref 130.9 s] the ring at the hero's feet is 0.72 as tall as it is wide
  court: { dist: 15.1, pitch: 37.5, lift: 0.72, lead: 0 }, // [ref 205.6 s] the ring at the hero's feet is 0.63 as tall as it is wide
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
} as const;

export type WeaponId = 'jian' | 'cleaver' | 'thorn';
/** `k` scales the weapon's own damage. `blast` also hurts everything near the point of impact. */
export interface Attack { clip: string; speed: number; k: number; reach: number; arc: number; lunge: number; roll: number; heavy?: boolean; big?: boolean; blast?: number }
export interface Weapon {
  zh: string; en: string; text: string; moves: string; idle: string; run: string; pace: number; trail: string; tint: string; armor: boolean;
  /** Shown on the weapon table and used as they stand: length in cm, `guard` turns away a share of each blow, `flow` scales the chain charge won per hit. */
  stat: { dmg: number; length: number; weight: number; guard: number; flow: number; crit: number; critDmg: number };
  attacks: readonly Attack[];
}
/** Damage of a plain hit is `BLOW * stat.dmg * k`. */
export const BLOW = 16.25, GUARD_SHARE = 400;
/** [ref 122 to 130 s] The hero trades weapons in the middle of a fight. The first cut after a trade lands harder. */
export const SWAP = { draw: 0.14, window: 0.8, bonus: 1.35, cooldown: 0.28 };
export const ARMS: readonly WeaponId[] = ['jian', 'cleaver', 'thorn'];
export const WEAPONS: Record<WeaponId, Weapon> = { // [ref 163 to 166 s] the same seven numbers, in the same order, as the trailer's weapon table
  jian: {
    zh: '玄铁剑', en: 'Black Iron Sword', text: 'Quick and even. It fills spell chains faster than anything else you carry.', moves: 'Two cuts, an overhead, a piercing thrust', idle: 'idle', run: 'run', pace: 1, trail: '#8d84ff', tint: '#7f6bff', armor: false,
    stat: { dmg: 1.6, length: 131, weight: 96, guard: 20, flow: 1, crit: 0.1, critDmg: 1.5 },
    attacks: [
      { clip: 'atk1', speed: 1.3, k: 1, reach: 2.7, arc: 2.2, lunge: 5.5, roll: 0.35 }, { clip: 'atk2', speed: 1.3, k: 1.08, reach: 2.7, arc: 2.2, lunge: 5.0, roll: -0.5 },
      { clip: 'atk3', speed: 1.35, k: 1.46, reach: 2.9, arc: 1.7, lunge: 6.5, roll: 1.25, big: true }, { clip: 'atk4', speed: 1.25, k: 2.23, reach: 3.7, arc: 1.2, lunge: 11, roll: 0.15, heavy: true, big: true },
    ],
  },
  cleaver: {
    zh: '焚骨巨刃', en: 'Bonefire Great Blade', text: 'Longer than you are tall. Nothing can interrupt a swing once it starts, and the slam shakes even a boss.', moves: 'A sweep, a full turn, a slam that splits the ground', idle: 'h_idle', run: 'h_run', pace: 0.88, trail: '#ffa23c', tint: '#ffb04e', armor: true,
    stat: { dmg: 2.8, length: 241, weight: 304, guard: 77, flow: 0.8, crit: 0, critDmg: 1.35 },
    attacks: [
      { clip: 'h_atk1', speed: 1.25, k: 1.05, reach: 3.5, arc: 3.0, lunge: 4.5, roll: 0.2, big: true }, { clip: 'h_atk2', speed: 1.2, k: 1.15, reach: 3.5, arc: 6.3, lunge: 3.5, roll: -0.15, big: true },
      { clip: 'h_atk3', speed: 1.3, k: 2.5, reach: 3.9, arc: 1.0, lunge: 6, roll: 1.4, heavy: true, big: true, blast: 2.3 },
    ],
  },
  thorn: {
    zh: '血藤枪', en: 'Bloodvine Spear', text: 'Keeps foes at arm’s length and finds the gaps in their armour. It offers no shelter.', moves: 'Two thrusts, a wide sweep, a leap behind the point', idle: 'p_idle', run: 'p_run', pace: 1.04, trail: '#ff4438', tint: '#ff5a48', armor: false,
    stat: { dmg: 1.25, length: 258, weight: 175, guard: -22, flow: 0.78, crit: 0.34, critDmg: 2.2 },
    attacks: [
      { clip: 'p_atk1', speed: 1.3, k: 1, reach: 3.8, arc: 0.75, lunge: 4.5, roll: 0.1 }, { clip: 'p_atk2', speed: 1.35, k: 1.05, reach: 3.8, arc: 0.75, lunge: 4.5, roll: -0.12 },
      { clip: 'p_atk3', speed: 1.3, k: 1.2, reach: 3.5, arc: 2.8, lunge: 3.5, roll: 0.3, big: true }, { clip: 'p_atk4', speed: 1.25, k: 2.3, reach: 4.6, arc: 0.8, lunge: 13, roll: 0.05, heavy: true, big: true },
    ],
  },
};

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
  elder: { model: 'elder', weapon: 'branch', scale: 1.05, hp: 3900, speed: 3.3, dmg: 56, qi: 60, reach: 2.9, posture: 2 }, // [ref 205 to 208.6 s] the old man in white, once provoked
} as const;
/** The old man's leaves hang in the air behind him, turn to follow the hero, then come one after another. */
export const VOLLEY = { count: 5, every: 0.13, speed: 17, dmg: 0.55, near: 3.4, far: 12, cooldown: 4.6 };
/** Woken, or back on his feet, he slides away over the stones to make room for the leaves. */
export const SLIP = { time: 0.36, speed: 15, cooldown: 3.6 };
export type SoldierKind = keyof typeof ENEMY;
export type EnemyKind = SoldierKind | 'beast';

/** [ref 134.4 to 136.5 s] The scaled beast: `length` nose to rump, `sweep` the tails' crescent with the wind-up before it, `burst` the fan of thorns it dies in. Its bar is cut in `segments`. */
export const BEAST = {
  scale: 0.74, hp: 4600, dmg: 62, qi: 90, speed: 2.7, radius: 0.95, height: 1.45, length: 3.1, segments: 12, posture: 3.4, stagger: 3.2, open: 1.45, flinch: 190, burst: 4.1,
  sweep: { wind: 0.6, reach: 5.45, inner: 2.45, arc: 4.71, hold: 0.3, tear: 0.3 }, slam: { reach: 2.9, arc: 1.9 }, roll: { wind: 0.62, speed: 14.5, time: 0.95, width: 1.05, steer: 0.55 },
};

export const BOSS = { hp: 5600, dmg: 58, scale: 1.24, speed: 4.4, posture: 4, stagger: 3.6, phase2: 0.55 };
/** [ref 105.05 to 105.4 s] `lead` from the fan of light to contact; the step in between crosses any distance. `stand` is where he stops short of the hero. */
export const SEVER = { lead: 0.35, wind: 0.62, step: 0.19, stand: 3.6, reach: 5.2, dmg: 0.95, rest: 0.42 };
/** [ref 107.05 to 107.4 s] Sparks gather on him, then the sea stands up round the hero. */
export const SPIRES = { wind: 1.0, radius: 6.5, count: 14, height: 6.4, dmg: 1.05, rest: 0.95 };

/** [ref 111.6 to 116.1 s] The great cut: he rises while the sea heaps up, red lightning runs into the blade, he holds it, the light breaks and the sea opens along a line through the hero.
 *  `lane` is the half width that hurts; the line is fixed when the light breaks. `far`, `high`, `side` place him against the hero. */
export const TIDE = { rise: 2.45, gather: 0.95, hold: 0.8, flash: 0.24, after: 1.3, cuts: 2, again: 0.3, lane: 1.9, dmg: 1.35, far: 15, high: 9.6, side: 12.5 };

export type Stage = 'field' | 'dell' | 'ledge' | 'court' | 'peak' | 'altar' | 'boss';
export const ARENA = { radius: 23.5, peakRadius: 13, dellRadius: 14.5, ledgeRadius: 12.5, courtRadius: 11.5, altarRadius: 2.6, bossRadius: 30 };
export const stageRadius = (s: Stage) => (s === 'boss' ? ARENA.bossRadius : s === 'peak' ? ARENA.peakRadius : s === 'dell' ? ARENA.dellRadius : s === 'ledge' ? ARENA.ledgeRadius : s === 'court' ? ARENA.courtRadius : s === 'altar' ? ARENA.altarRadius : ARENA.radius);
