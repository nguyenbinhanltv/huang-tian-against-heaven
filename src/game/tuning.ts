/** Numbers marked [ref] were measured from the gameplay trailer; see docs/reference-manifest.json. */
export const FOV = 32;
export const CAMERA = {
  field: { dist: 13.4, pitch: 48, lift: 0.9, lead: 0.35 }, // [ref] player about 17% of frame height, resting near 60% down
  elite: { dist: 12.0, pitch: 41, lift: 0.9, lead: 0.6 },
  dell: { dist: 13.6, pitch: 38, lift: 0.7, lead: 0.4 }, // [ref 179 to 184 s] the seal reads as an ellipse 0.65 as tall as it is wide
  ledge: { dist: 13.8, pitch: 44, lift: 0.9, lead: 0.5 }, // [ref 130.9 s] the ring at the hero's feet is 0.72 as tall as it is wide
  wall: { dist: 15.4, pitch: 53, lift: 0.8, lead: 0.3 }, // [PV 32 s] raised to show the place, though not as far as there: nobody fights five from so high up
  marsh: { dist: 13.9, pitch: 38, lift: 0.9, lead: 0.5 }, // [ref 72.9 s]
  court: { dist: 15.1, pitch: 37.5, lift: 0.72, lead: 0 }, // [ref 205.6 s] the ring at the hero's feet is 0.63 as tall as it is wide
  tribulation: { dist: 20.5, pitch: 28.5, lift: 0.7, lead: 4.8 }, // [ref] far crags, the rim and the cloud sea all in frame
  rite: { dist: 16.3, pitch: 34, lift: 0.5, lead: 0 }, // [ref 186 s] breakthrough between the petrified stumps
  riteWide: { dist: 21.5, pitch: 34, lift: 1.7, lead: 0 }, // [ref 188.3 s] the slow pull back
  boss: { dist: 20.6, pitch: 47, lift: 0.8, lead: 0.4 }, // [ref] player about 11% of frame height
  tidal: { dist: 55, pitch: 17.5, lift: 1.4, lead: 16 }, // [ref 113 s] hero 6% of frame height at 66% down, horizon right under the top edge
  omen: { dist: 17, pitch: 6, lift: 3.4, lead: 14 }, // looks up at the heavenly host before a tribulation
  still: { dist: 23, pitch: 50, lift: 0.8, lead: 0.2 }, // [ours] the third act: room for the shadows all round the hero
  reveal: { dist: 11.5, pitch: -9.5, lift: 2.75, lead: 0 }, // [ref] water-level, tilted up; boss about 35% of frame height under the pagoda
  lanterns: { dist: 11.5, pitch: -5.5, lift: 2.1, lead: 5 }, // [ours] low behind the hero, as nine lanterns climb past the moon
  aloft: { dist: 6.03, pitch: -16, lift: 2.263, lead: 0, fov: 44 }, // [ref 219 to 224 s] from the floor of the pavilion, up past the hero's back to the planet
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
export interface Attack { clip: string; speed: number; k: number; reach: number; arc: number; lunge: number; roll: number; heavy?: boolean; big?: boolean; blast?: number; /** The sweep of the combo, which may leave a rim of light in the air (CREST). */ crest?: true; /** What it leaves on the ground: 0.3 a single thin arc of ink, 1 three of them side by side, 2 what the great blade tears up. */ mark?: number; /** How much more it shakes a stance than its weight does. */ posture?: number }
export interface Weapon {
  idle: string; run: string; pace: number; trail: string; tint: string; armor: boolean;
  /** Shown on the weapon table and used as they stand: length in cm, `guard` turns away a share of each blow, `flow` scales the chain charge won per hit. */
  stat: { dmg: number; length: number; weight: number; guard: number; flow: number; crit: number; critDmg: number };
  attacks: readonly Attack[];
  /** [ours] What a dash turns into, and what answers a turned blow. Neither is part of the chain. */
  rush: Attack; riposte: Attack;
}
/** [ours] `from`: this far into a dash a cut may grow out of it. `turn`: whoever stands this far to either side of the way is still the one it is meant for. `window`: how long after a timed parry the next blow is a riposte. */
export const FLOW = { from: 0.1, turn: 0.6, window: 0.5, far: 6, stop: 0.09 };
/** Damage of a plain hit is `BLOW * stat.dmg * k`. */
export const BLOW = 16.25, GUARD_SHARE = 400;
/** [ref 122 to 130 s] The hero trades weapons in the middle of a fight. The first cut after a trade lands harder. */
export const SWAP = { draw: 0.14, window: 0.8, bonus: 1.35, cooldown: 0.28 };
export const ARMS: readonly WeaponId[] = ['jian', 'cleaver', 'thorn'];
export const WEAPONS: Record<WeaponId, Weapon> = { // [ref 163 to 166 s] the same seven numbers, in the same order, as the trailer's weapon table
  jian: {
    idle: 'idle', run: 'run', pace: 1, trail: '#8d84ff', tint: '#7f6bff', armor: false,
    stat: { dmg: 1.6, length: 131, weight: 96, guard: 20, flow: 1, crit: 0.1, critDmg: 1.5 },
    attacks: [
      { clip: 'atk1', speed: 1.3, k: 1, reach: 2.7, arc: 2.2, lunge: 5.5, roll: 0.35, mark: 0.3 }, { clip: 'atk2', speed: 1.3, k: 1.08, reach: 2.7, arc: 2.2, lunge: 5.0, roll: -0.5, mark: 1, crest: true },
      { clip: 'atk3', speed: 1.35, k: 1.46, reach: 2.9, arc: 1.7, lunge: 6.5, roll: 1.25, big: true }, { clip: 'atk4', speed: 1.25, k: 2.23, reach: 3.7, arc: 1.2, lunge: 11, roll: 0.15, heavy: true, big: true },
    ],
    rush: { clip: 'atk4', speed: 1.45, k: 2.2, reach: 3.7, arc: 1.2, lunge: 11, roll: 0.15, big: true }, riposte: { clip: 'atk3', speed: 1.5, k: 2.9, reach: 3.1, arc: 1.7, lunge: 9, roll: 1.25, heavy: true, big: true, posture: 0.35 },
  },
  cleaver: {
    idle: 'h_idle', run: 'h_run', pace: 0.88, trail: '#ffa23c', tint: '#ffb04e', armor: true,
    stat: { dmg: 2.8, length: 241, weight: 304, guard: 77, flow: 0.8, crit: 0, critDmg: 1.35 },
    attacks: [
      { clip: 'h_atk1', speed: 1.25, k: 1.05, reach: 3.5, arc: 3.0, lunge: 4.5, roll: 0.2, big: true, mark: 2 }, { clip: 'h_atk2', speed: 1.2, k: 1.15, reach: 3.5, arc: 6.3, lunge: 3.5, roll: -0.15, big: true, mark: 2, crest: true },
      { clip: 'h_atk3', speed: 1.3, k: 2.5, reach: 3.9, arc: 1.0, lunge: 6, roll: 1.4, heavy: true, big: true, blast: 2.3 },
    ],
    rush: { clip: 'h_atk1', speed: 1.4, k: 1.4, reach: 3.6, arc: 3.0, lunge: 8, roll: 0.2, big: true, mark: 2 }, riposte: { clip: 'h_atk3', speed: 1.5, k: 3.2, reach: 3.9, arc: 1.0, lunge: 8, roll: 1.4, heavy: true, big: true, blast: 2.3, posture: 0.35 },
  },
  thorn: {
    idle: 'p_idle', run: 'p_run', pace: 1.04, trail: '#ff4438', tint: '#ff5a48', armor: false,
    stat: { dmg: 1.25, length: 258, weight: 175, guard: -22, flow: 0.78, crit: 0.34, critDmg: 2.2 },
    attacks: [
      { clip: 'p_atk1', speed: 1.3, k: 1, reach: 3.8, arc: 0.75, lunge: 4.5, roll: 0.1 }, { clip: 'p_atk2', speed: 1.35, k: 1.05, reach: 3.8, arc: 0.75, lunge: 4.5, roll: -0.12 },
      { clip: 'p_atk3', speed: 1.3, k: 1.2, reach: 3.5, arc: 2.8, lunge: 3.5, roll: 0.3, big: true, mark: 1, crest: true }, { clip: 'p_atk4', speed: 1.25, k: 2.3, reach: 4.6, arc: 0.8, lunge: 13, roll: 0.05, heavy: true, big: true },
    ],
    rush: { clip: 'p_atk4', speed: 1.4, k: 1.75, reach: 4.6, arc: 0.8, lunge: 13, roll: 0.05, big: true }, riposte: { clip: 'p_atk3', speed: 1.5, k: 2.9, reach: 3.8, arc: 2.0, lunge: 11, roll: 0.3, heavy: true, big: true, posture: 0.35 },
  },
};

export type Element = 'talisman' | 'blade' | 'thunder' | 'flame';
export const ELEMENTS: Record<Element, { color: string; key: string }> = {
  talisman: { color: '#e9bd62', key: '1' },
  blade: { color: '#aab4ff', key: '2' },
  thunder: { color: '#9a6cff', key: '3' },
  flame: { color: '#ff7a35', key: '4' },
};
export const KINDS = Object.keys(ELEMENTS) as Element[];
/** Ordered pairs inside a chain fuse into a stronger second node. */
export type Fusion = 'writ' | 'edge' | 'ash' | 'conductor' | 'rain' | 'swords' | 'star' | 'burning' | 'wildfire' | /** Three swords in a row, three thunders, three flames. */ 'river' | 'wheel' | 'serpent';
export const FUSIONS: Partial<Record<`${Element}>${Element}`, Fusion>> = {
  'talisman>thunder': 'writ', 'talisman>blade': 'edge', 'talisman>flame': 'ash', 'blade>thunder': 'conductor', 'blade>flame': 'rain',
  'thunder>blade': 'swords', 'thunder>flame': 'star', 'flame>blade': 'burning', 'flame>thunder': 'wildfire',
};
export const CHAIN_CADENCE = 0.24;
/** The sword formation a chain of all four elements calls up. [ref X-ExsgwHKQ8 72.9 to 75.8 s] Swords stand point up round the foes, from `inner` to `outer` metres off, open towards the hero over `gate` radians. They are up after `rise`, gold runs through them for `hold`, and then each is `fly` seconds on its way; both bars in the film run empty over 1.1 s. How it closes is ours: the node woven last decides, see `Formation`. */
export const FORMATION = {
  count: 300, inner: 2.8, outer: 6, gate: 1.5, rise: 0.7, hold: 0.6, fly: 0.43, reach: 4.2, /** The swords go after a captain or a boss who was inside, this far from the middle; he can walk 13 m before the last of them lands. */ chase: 14, spin: 3.4, end: 90,
  /** How far the view draws back as they go, as a share of its distance; less where walls or water's edge stand near. The film goes to 1.84 times. */
  back: { field: 0.82, peak: 0.35, altar: 0, dell: 0.2, wall: 0.3, marsh: 0.82, ledge: 0.45, court: 0.4, boss: 0.25, pavilion: 0 } satisfies Record<Stage, number>,
  ways: { blade: { beats: 10, every: 0.12, dmg: 16 }, thunder: { beats: 7, every: 0.17, dmg: 22 }, flame: { beats: 5, every: 0.22, dmg: 26 }, talisman: { beats: 3, every: 0.42, dmg: 52 } } satisfies Record<Element, { beats: number; every: number; dmg: number }>,
};

/** [ours] What a formation leaves behind: `count` swords, `ring` metres from its middle, for `secs`. They come down within `spread` and are `fall` in the air; the guard of one stands `sunk` metres high. The last cut of a weapon's chain takes the nearest `per` of those within `gather` metres, one every `every`: `lift` to come out and turn, then `speed` to whoever is meant or the nearest within `reach`. One is worth `dmg` plain cuts. */
export const REMNANT = { count: 12, per: 4, ring: [1.3, 4.6], secs: 24, fade: 0.7, spread: 0.35, fall: 0.2, size: 1.15, sunk: 0.6, gather: 9, every: 0.05, lift: 0.18, speed: 26, reach: 11, dmg: 0.9 };

export const REALMS = [ // [ref] HP segments 3/4/5 and chain pips 2/3/4 grow with the realm
  { id: 'foundation', segments: 3, pips: 2, gauge: 100, bolts: 14 },
  { id: 'core', segments: 4, pips: 3, gauge: 120, bolts: 20 },
  { id: 'soul', segments: 5, pips: 4, gauge: 220, bolts: 26 },
  { id: 'spirit', segments: 6, pips: 5, gauge: Infinity, bolts: 30 },
] as const;
export type RealmId = (typeof REALMS)[number]['id'];
export const SEGMENT_HP = 100;

export const TRIBULATION = { rate: 2.6, telegraph: 0.85, heavyTelegraph: 1.15, radius: 1.7, heavyRadius: 2.9, dmg: 42, heavyDmg: 70 }; // [ref] 25 to 17 strikes in 3 s
/** [ref X-ExsgwHKQ8 190.6 to 193.8 s] The storm works itself up. At 19 of 25 the counter gets a red line under it, and red strikes fall among the blue ones from then on; the clouds race (`race` seconds of drift in each second, at the start and at the end); every strike opens a dome of pale light, `dome` metres from its middle to its rim.
 * [ours] `leap`: what lands runs on to the nearest foe, and from him to the next, `keep` of its force each time. `held`: a strike turned aside stays in the weapon for `secs`, and the next blow that lands lets it go. */
/** Rain on stone: how much wetter than the storm is far gone, how fast it soaks in, seconds until it is dry again. */
export const WET = { soak: 1.25, rate: 0.55, dry: 20 };
/** Water in the hollows of the summit: how many, how wide, how far apart, the wetness at which they begin and at which they are full, how near a strike has to land (in its own radii beyond the edge), what of it whoever stands there gets, and how long that holds a soldier. */
export const POOL = { count: 4, r: [1.5, 2.3], apart: 1.6, from: 0.22, full: 0.7, touch: 0.45, rim: 0.12, dmg: 1.1, hero: 0.7, bind: 0.8 };
export const STORM = { red: 0.76, every: 4, race: [5, 16], rain: 1.2, wind: 0.6, dome: 1.95, gap: 0.075, leap: { reach: 5.5, most: 3, keep: 0.6, dmg: 0.6 }, held: { secs: 6, reach: 6.5, most: 4, keep: 0.75, dmg: 64, bind: 0.7 } };

/** How often a frame is drawn. On screens faster than 60 a second a machine that is late with more than `slack` of `trial` frames draws at every second or third refresh, never less than `least` times a second; phones and tablets do from the start. The refresh is the shortest gap among `look` of them, but for `sure` that may be the clock's mistake. Where nothing moves the picture is drawn once every `rest` ms, after `settle` ms in which the camera comes to rest. */
export const STEADY = { least: 58, look: 40, sure: 2, trial: 150, slack: 0.1, settle: 1500, rest: 125 };
/** [ours] Soldiers who see a finishing cut kill, from up to `reach` metres away, let go of whatever they were about to do. They give ground for `back` seconds, at `speed` and no further than `far` from the hero, and do not dare to strike for `time`. */
export const AWE = { reach: 9, time: 2.2, back: 1.1, speed: 2.9, far: 6.4 };
/** [ours] What comes of it when nobody goes after them meanwhile. The nearest envoy calls a banner down, `way` of the way from him to the hero, `tall` metres high and `wide` to strike at; it takes `fall` seconds to arrive. Within `r` metres of it heaven's people take `shelter` less of every blow, and time runs `haste` times as fast between two of theirs. It stands until it has been struck `blows` times, no more than once in `again` seconds, and gives `charge` back. */
export const RALLY = { way: 0.5, tall: 3.1, wide: 0.35, fall: 0.22, r: 4.4, shelter: 1 / 3, haste: 1.6, blows: 2, again: 0.16, charge: 1 };

/** [ours] The finishing cut. A captain or the old man goes down on his knee for `daze` seconds the first time he is struck with less than `low` of his life left. Whoever is down, within `reach` metres, is finished by the next blow: the hero draws back for `draw` seconds, is `past` metres beyond him within `pass`, and `hang` later the cut opens; `rest` more and he is himself again. Everybody else lives at `still` of their pace meanwhile, the frame goes `dark` (0 to 1) and `near`er by that share. It takes `k` plain blows' worth, or a share of his life (`man` for a captain, `old` for the old man, `beast`, `lord` for the sword lord), whichever is more, and gives back `charge`. */
export const FINISH = { low: 0.35, daze: 1.9, reach: 3.3, draw: 0.24, past: 2.1, pass: 0.07, hang: 0.3, rest: 0.2, still: 0.1, dark: 0.8, near: 0.3, shades: 5, k: 6, man: 0.4, old: 0.14, beast: 0.08, lord: 0.06, charge: 1, stop: 0.07 };

/** [ours] The sword of light that draws heaven's strikes. It costs `cost` charges, stands `far` metres in front of the hero, `size` tall and `sunk` into the ground, and draws `takes` strikes that were meant for him. From it the current runs further than from bare ground. Then it bursts, `r` metres wide, and nobody can plant another for `rest` seconds. */
export const ROD = { cost: 1, takes: 3, far: 2.6, fall: 0.2, size: 2.6, sunk: 0.35, rest: 4, dmg: 0.9, leap: { reach: 8, most: 5, keep: 0.8 }, burst: { r: 4.2, dmg: 90, knock: 8, wait: 0.35 } };

/** [ours] What the last of three seals does to the whole chain, `wait` seconds after it was let go, to whoever stands within `r` metres of where it struck. The talisman roots soldiers for `root` seconds (an elite for `elite`); the blade sends `count` more swords; the thunder leaps on up to `leaps` times, at most `far` metres and each time to `fade` of what it was; the flame goes on burning for `secs`. All of it for as much as the chain is worth. */
export const CLOSE = { wait: 0.2, r: 3.4, talisman: { root: 1.5, elite: 0.3 }, blade: { count: 4, dmg: 15 }, thunder: { leaps: 4, far: 7, dmg: 34, fade: 0.85, every: 0.09 }, flame: { secs: 3, dmg: 7 } };
/** [ours] The road of ink between two lands: he is on it for `least` seconds, or `soon` if he will not wait, and goes `pace` units of the sheet a second. The sheet is `wide` units across and repeats after `lap`; he stands at `at` of its width, and the brush runs ahead of him from `from` to `to` hundredths, `quick` as it begins. It is gone `off` seconds after he has arrived. */
export const TREK = { least: 1.9, soon: 0.75, pace: 150, wide: 1600, lap: 1600, at: 0.4, from: 26, to: 97, quick: 1.5, off: 0.35 };
/** [ours] Whoever has beaten `after` captains or elders knows the beat of their blows by heart. So from then on every `nth` one is held back at the top of its swing for `hold` seconds, `at` seconds before it would have landed. It costs nobody a sign: a cold light runs up the blade for as long as it is held, and the glint that comes before every blow comes after that, as long before the edge as ever. */
export const FEINT = { after: 2, nth: 3, hold: 0.46, at: 0.36, creep: 0.06 };
/** [ours] Afterimages of a chain of blows: none behind the first, one behind the second, and never more than the times in `at`, which are shares of the way to the blow (the last ones count). Each is gone after `life` seconds, `k` as bright as the light of the weapon. */
export const ECHO = { at: [0.3, 0.58, 0.86], life: 0.26, k: 0.7, /** In sight at once. */ most: 4 };
/** [PV 50 s] What the Thunder-scarred Scabbard brings down on somebody whose stance has just broken: a bolt after `wait` seconds, `r` metres wide. */
export const SCAR = { wait: 0.16, dmg: 90, r: 2.2 };
/** [ours] Splinters of old stone that hold light. A pillar gives one when a great blade or a blast hits it, no more than once in `rest` seconds; it lands `thrown` metres off after `air` and lies there for `secs`, at most `most` of them at a time. A flash of at least `flash` within `hears` metres comes back out of it `wait` seconds later, `reach` metres far and `wide` to each side, worth `dmg` plain cuts, along the hero's aim or at somebody no more than `leans` radians beside it. */
export const CHIP = { most: 5, rest: 4, thrown: [1, 2], air: 0.42, secs: 30, fade: 0.8, flash: 40, hears: 3, wait: 0.06, reach: 9, wide: 0.4, leans: 0.35, dmg: 2.4 };

export const HIT = { streak: 0.2, flare: 0.28 }; // [ref]
/** A foe stopped for longer than the blow takes: after so many seconds he reels, unless fewer than `least` are left. `man`, `elite` and `lord`: how much of a blow runs through them; a common soldier is thrown back by it as well. */
export const REEL = { after: 0.15, least: 0.35, man: 0.6, elite: 0.8, lord: 0.65, /** How much of his height is left on his feet and on his knee. */ stoop: 0.86, knee: 0.64 };
/** [Ours] A foe thrown hard enough, with something to stop him not far behind, flies on until it does: a pillar, a trunk, a rock, or another foe. A push of `least` metres a second makes a throw (an elite feels `lord` of it, and only when the blow breaks his poise); whoever dies of a blow is thrown by any push at all. `far` metres are looked ahead; what stands `aim` metres to the side, and `turn` more for every metre on the way, still counts, and he is steered to it. He flies at `speed`, `time` seconds at most, is hurt by `dmg` and stays down for `stun`; whoever he flies into takes `pass` of that, reels for `sway` and is thrown on with `push`, but not more than `most` in a row. */
export const THROW = { least: 4.5, lord: 0.8, far: 4.6, aim: 0.45, turn: 0.45, speed: 10, time: 0.55, dmg: 34, stun: 1.6, pass: 0.7, sway: 0.9, push: 5, most: 2 };
/** [Ours] Where the ground ends in the air, on the summit, the ledge and the cloud court, a throw goes over it: `far` metres are looked ahead, straight on and a little to each side (`fan`, radians). He sails on at `on` metres a second, first up by `lift` and then down (`drop`), and is gone after `time`. An elite with more than `low` of his life left gets a hand on the edge: he hangs `deep` metres below it, on his elbows, for `grip` seconds, needs `heave` to climb up again, `pay`s for it and kneels for `stun`. A heavy blow sends him down once he has less.
 *  The beast cannot stop when it rolls: with the brink no more than `run` metres on, it goes over, clings to it for `cling` seconds, sunk by `sag`, and is as open as with its footing lost. Below `weak` of its life one heavy blow then ends it. */
export const ABYSS = { far: 5, fan: [0, 0.22, -0.22, 0.44, -0.44], on: 5.5, lift: 2.6, drop: 15, time: 1.35, low: 1 / 3, grip: 1.5, deep: 0.94, heave: 0.8, pay: 34, stun: 0.9, run: 4.4, cling: 3.2, sag: 0.35, weak: 0.25 };
/** [ref X-ExsgwHKQ8 126.4 to 128.6 s] A blow lights the meadow from inside. Measured at the middle of such a patch: the grass stands at 81 71 67, jumps to 216 192 165 as the blow lands, and then, 0.07 s apart, 201 160 120, 175 123 84, 130 94 75, 87 72 67: it holds, then goes out at once, redder the further it has died.
 A flash of `full` lights it whole; it carries `near` to `far` metres, weaker the higher over the ground it was struck (`high` metres and nothing arrives). It is out after `die` seconds, however long the lamp above it burns. `fresh` and `spent`: green and blue beside the red of a warm light, as it is struck and as it goes out. */
export const HEARTH = { count: 3, full: 90, most: 1.25, near: 2.3, far: 4.4, high: 3.2, die: 0.26, fresh: [0.43, 0.095], spent: [0.2, 0.01], gain: 1.15 } as const;
/** What a blow does to the hero. [ref UeINBNgiOGY 34.0 and 57.45 s, c3yhmKDMYcw 41.0 and 70.6 s] A narrow red frame round the picture stands for `hold` and then lets go; unless the blow was the last, a pearl of hard qi closes round the body, and the blade stays crimson a little longer than the pearl lasts. */
export const WOUND = { hold: 0.12, pearl: 0.42, radius: 0.68, blade: 0.55 };
/** Life hangs by a thread. [ref c3yhmKDMYcw 75.2 to 81 s] A blow that should have killed pulls red threads tight between the body and the sky; the hero is on his feet again after `rise`, the bar stands empty and the frame beats red every `beat` seconds, the first time `first` after the blow. The rest is ours: `spin` parries make a thread (slipping through a blow counts half), one blow spends it, and he has `time` seconds to win back `safe` of his life. `leech` of what his blows take is his, but it comes back no faster than `rate` of his life a second, so that he has to stand it for a while however hard he hits; a parry or a kill counts at once. From `hurry` on the heart beats faster, down to `last`. */
export const BRINK = { spin: 3, time: 8, rise: 0.75, guard: 1.3, first: 1.1, beat: 1.95, hurry: 5, last: 0.7, safe: 0.25, leech: 0.25, rate: 0.065, kill: 0.15, parry: 0.08, red: 0.38 };
/** Two blades meet. [ref UeINBNgiOGY 32.07 to 32.7 s; the PV c3yhmKDMYcw names it on its title card] A blow struck as a foe's blade lands is met by it: everything stands still for `hold` under a flat streak of light, then, `then` seconds on, the hero's cut goes through and he is not hurt. The rest is ours. The two may land up to `early` seconds apart, whichever comes first (`late` holds for a blade that comes from beyond his own reach): 0.14 s in all where a parry has 0.22. It earns `charge` on top of what the cut itself earns, so less than a parry, and no thread of life. A soldier reels for `reel` seconds, an elite rocks back for `sway` and is soon there again while the hero slides; met `breaks` times, each within `chain` seconds of the last, his stance is broken for `broken` seconds. A heavier weapon does all of it harder. */
export const CLASH = { early: 0.07, late: 0.05, hold: 0.17, then: 0.04, reel: 0.9, sway: 0.45, again: 0.25, push: 7, slide: 3.2, guard: 0.25, charge: 0.25, chain: 5, breaks: 3, broken: 1.6, posture: 0.35, dmg: 46 };
export const TELL = { lead: 0.3, glint: 0.15 }; // [ref UeINBNgiOGY] the blade glints this long before it lands
/** [ours] Marks for blows from outside the picture: `most` at once, no two closer than `apart` hundredths of the frame. One is empty `full` seconds before the blow lands and full when it does, whatever the blow. Whoever is marked has to be `back` in the picture before his mark goes out; below `low` the bars at the bottom hide him. It follows him round at the rate `turn`. An orb the hero has been told of has to pass him `wide` metres further off than it touches before its mark goes out: whoever steps in and out of its way would see it blink. */
export const MARKS = { most: 4, full: 1.1, back: 0.94, low: 0.94, apart: 6, turn: 18, wide: 1 };
/** [ours] The light round the edge of whoever the next cut will find is `gain` times brighter still, if more than one stands within `crowd` metres. It comes at the rate `on` and goes at the rate `off`. */
export const REACH = { gain: 3, crowd: 9, on: 16, off: 9 };

/** [ref c3yhmKDMYcw 25.3 to 28.2 s] What a foe's wide cut leaves in the ground, in seconds after it: gold until `hot`, black by `cold`, ink under ash until `fade`, nothing from `gone` on. */
export const GOUGE = { hot: 0.45, cold: 0.9, fade: 2.8, gone: 3.15 };
/** [ref UeINBNgiOGY 25 to 26.8 s] The hero's own are ink from the start. `hot` is how long the two red lines in them last. */
export const STROKE = { hot: 0.25, fade: 1.6, gone: 1.8 };
/** [ref 129.0 to 130.0 s] The great blade tears the ground up instead: a rope of scorched fibres that is gone by `rope`, pale dust along the way it went until `dust`, and here and there a splinter still red until `gone`. */
export const TORN = { rope: 0.4, dust: 0.75, gone: 1.15 };
/** [ref c3yhmKDMYcw 28.1 to 29.6 s] The cracks round a slam; `radius` in metres. */
export const WEB = { hot: 0.45, cold: 0.55, gone: 1.5, radius: 1.45 };
/** [ref UeINBNgiOGY 2.9 to 5.9 s] The molten groove of a captain's sweep. It is drawn in `cut`, spans `arc`, and after `wait` goes off in `bursts`, one `every` so often, each announced by a spark. The glow lasts `glow`, the last `die` of it going out. `radius` is that of the ring of links, which lies there for `ring`; the flames stand `high`. */
export const GROOVE = { cut: 0.3, arc: 1.75, wait: 1.5, bursts: 6, every: 0.12, spark: 0.1, glow: 2.4, die: 0.2, radius: 0.83, ring: 0.36, high: 3.1, dmg: 0.6 };

export const BLOOD = { gather: 0.6, flow: 0.3, thrust: 1.6, near: 2.6, far: 10, cooldown: 7.5, dmg: 1.2 }; // [ref 77.4 to 78.7 s] needles close in 0.6 s, contact 1.3 s after they appear

/** [ref c3yhmKDMYcw 36.9 to 38.8 s] A spearman's long thrust, from `near` to `far` metres: a star on him `tell` seconds before it, then light `reach` metres out along the spear, `wide` to either side. He aims until `lock` seconds before it, and stays in his lunge for `rest`, open to anybody who stepped aside. Ours: a spearman need not wait for his turn to do it, but there are `gap` seconds between any two. */
export const LANCE = { near: 3.3, far: 7, tell: 0.57, lock: 0.22, reach: 7.2, wide: 0.55, dmg: 1.35, rest: 1.3, cooldown: 7, gap: 4 };

/** The soldiers' drill (ours). At most `men` spearmen within `from` metres take their places in an arc `radius` metres from the hero, `apart` radians from one another, a captain `back` metres off; the first thrust lands `ready` seconds after the call, the others one `beat` apart, down to the `fastest`, `quicker` with every cycle. A drum counts in, one stroke every `count` seconds: a beat and the moment a parry stops the clock. Their lanes light up `show` seconds ahead. A thrust in the line does `dmg` of a common long one. Answer them all and they stand stunned for `stun`, open for `open`, each hurt by `hurt`, and the hero has `charge` more. Before it forms nobody begins another blow, for `patience` seconds at most. One group of every wave falls in `soon` after it is called; a wave that lasts sees a line after `first`, and another `every` so many seconds. */
export const DRILL = { men: 3, from: 13, radius: 4.7, apart: 1.25, back: 6.2, run: 6.6, ready: 2.2, beat: 0.62, quicker: 0.05, fastest: 0.5, count: 0.8, patience: 3, show: 1.35, dmg: 0.7, stun: 2.4, open: 4, hurt: 40, charge: 1, soon: 1.3, first: 11, every: [11, 15] as const, still: 0.07, /** The envoys' part in it, one beat after the last spear: up to `most` of them within `from` metres let go together, their bolts are `fly` seconds on the way, each worth `dmg` of one thrown alone. They have missed him `late` seconds after the beat. The line is held back for them, `join` seconds at most, while they are still on their way in. */ salvo: { most: 3, from: 14, fly: 0.42, dmg: 0.6, late: 0.25, wide: 0.24, join: 1.5 } };

export const ENEMY = {
  spear: { model: 'soldier', weapon: 'spear', scale: 1.0, hp: 110, speed: 3.1, dmg: 42, qi: 12, reach: 2.9, posture: 1 },
  caster: { model: 'soldier', weapon: 'jian', scale: 0.98, hp: 80, speed: 2.6, dmg: 34, qi: 12, reach: 11, posture: 1 },
  bearer: { model: 'soldier', weapon: 'spear', scale: 1.07, hp: 190, speed: 2.5, dmg: 46, qi: 20, reach: 2.9, posture: 1 }, // [ours] the one with the shield
  captain: { model: 'captain', weapon: 'glaive', scale: 1.16, hp: 680, speed: 3.4, dmg: 62, qi: 46, reach: 3.5, posture: 2 },
  elder: { model: 'elder', weapon: 'branch', scale: 1.05, hp: 3900, speed: 3.3, dmg: 56, qi: 60, reach: 2.9, posture: 2 }, // [ref 205 to 208.6 s] the old man in white, once provoked
} as const;
/** [ref c3yhmKDMYcw 74.4 to 75.4 s] The light an envoy calls down: gold dust turns about him `tell` seconds before it falls, a tall glint stands on him for the last `glint` of them, and `hair` seconds after it was at its widest (`wide` of the disc's breadth) the column is a hair. Ours: it falls where the hero stood when it was called, or would have been `lead` seconds on, and takes whoever is within `r` metres; to soldiers it does `foes` times its force. A heavy blow on the envoy puts it out. Turned aside, it runs back over the ground at `speed`, does `back` times its force to whoever called it, who is down for `stun`, and `way` to those it passes within `near` metres. An envoy calls one from `from` to `far` metres off and then rests, for `rest` seconds and a little more; there are `gap` between any two. */
export const PILLAR = { tell: 0.75, glint: 0.62, hair: 0.13, r: 1.9, disc: 2.4, wide: 0.665, high: 18, lead: 0.12, dmg: 1.35, foes: 1.5, from: 3, far: 12, rest: 8, gap: 5, speed: 17, back: 2.6, way: 1.2, near: 0.9, stun: 1.6 };
/** [ours] `count` envoys who are free to call at the same time call together: their columns stand `apart` metres from each other in a row, the first on the envoys' side, the last where the hero was, and fall `beat` seconds one after the other, each with `dmg` of the force of a single one. There is no other row for `rest` seconds. If there are enough of them but one has his hands full, the others wait for him, `wait` seconds at most. The last one, turned aside, runs home along the row and leaps from there to the other callers, `leap` seconds each. */
export const STEPS = { count: 3, beat: 0.4, apart: 3.1, dmg: 0.8, rest: 14, wait: 1.8, leap: 0.12 };
/** [ours] Some of a light turned aside stays with the hero for `keep` seconds, more and more faintly for the last `fade` of them. A chain that ends in a talisman calls it down: `tell` seconds after that node it strikes with `dmg` times the force of the chain, as wide as the envoy's, and its ring roots soldiers for `hold` seconds, `grip` at a time. */
export const LENT = { keep: 14, fade: 3, tell: 0.42, dmg: 120, hold: 3.4, grip: 0.4 };
/** Practice by moonlight (ours). A blow takes `hurt` of what it would and never leaves less than `floor` of the hero's life; `mend` of it comes back every second, and `qi` spell charges. Whoever stands there to be practised on gets `whole` of his life back a second. `rest`: from one seal to the next form; `again`: until somebody takes the place of one who left. The captain comes with `worn` of his life. Nine lanterns hang `ring` metres from the middle in an arc `arc` radians wide, and `rise` seconds after the last is lit they are out of sight. */
export const LESSON = { realm: 2, hurt: 0.35, floor: 0.25, mend: 0.08, qi: 0.6, whole: 0.3, rest: 2.4, again: 1.1, worn: 0.62, ring: 6.2, arc: 3.0, rise: 8 };

/** The tenth form (ours), which is not taught. Its lantern burns for as long as the hero keeps more than `half` of his life. It comes `pause` seconds after the ninth seal, and `breath` later the first three do, `force` times as hardy as on the way up; the next three are there as soon as only `few` of them still stand. If it goes out they bow and are back after `again`; until then `mend` of his life returns every second. After `tries` of that the lanterns do not wait any longer. It hangs at his shoulder, `side` and `back` of him and `high` above the ground while nothing has touched him. */
export const TENTH = { half: 0.5, force: 2, tokens: 3, few: 1, pause: 4.8, breath: 2.4, again: 4.2, tries: 3, mend: 0.35, side: -1.15, back: -0.55, high: 2.15 };

/** The same lantern taken along on a climb: once out it hangs there cold for so many seconds. */
export const VOW = { cold: 3.2, size: 1.05, high: 1.8, pool: 0.45 };

/** The old man's leaves hang in the air behind him, turn to follow the hero, then come one after another. */
export const VOLLEY = { count: 5, every: 0.13, speed: 17, dmg: 0.55, near: 3.4, far: 12, cooldown: 4.6 };
/** Woken, or back on his feet, he slides away over the stones to make room for the leaves. */
export const SLIP = { time: 0.36, speed: 15, cooldown: 3.6 };
export type SoldierKind = keyof typeof ENEMY;
/** The art of each weapon, for `cost` charges: the clip it is struck with and how fast, and its blow in units of a plain one. Jian: how fast the wave goes and how far, half its width and how it bows. Cleaver: how far the blow reaches, from how far it drags, how near it leaves them and how fast it hauls. Thorn: its flight, the blow on the way home, half the width it takes going and coming, how long it stays out and how far he may leave it. */
export const CRAFT = {
  cost: 1,
  jian: { clip: 'atk2', pace: 0.62, k: 3.8, posture: 0.16, speed: 17, far: 11, wide: 1.5, bow: 2.6 },
  cleaver: { clip: 'h_atk2', pace: 1, k: 2.1, posture: 0.3, r: 4.2, pull: 6.4, near: 1.5, haul: 11 },
  thorn: { clip: 'p_atk4', pace: 1.25, speed: 27, k: 2.2, back: 2.8, posture: 0.14, far: 9.5, wide: 0.55, sweep: 1.1, home: 30, stay: 7, leash: 24 },
} as const;
/** Heaven's edicts. Warded: how wide his circle is, what it keeps off, how long it stays out. Molten: how far beyond the first groove the second lies, how wide it is, and the arc a thrust leaves. Thunder: how far ahead of the hero it aims, its width, when it comes, its share of his blow. Twofold: when the first likeness comes, when the next, and how far round the hero. Command: how far his word reaches, and how many may strike out of turn. */
export const EDICT = { warded: { r: 3.3, less: 0.5, out: 5 }, molten: { out: 2, wide: 0.8, thrust: 1.1 }, thunder: { lead: 0.3, /** Whoever has just been thrown back comes to rest much sooner. */ flung: 0.11, r: 1.5, wait: 0.75, dmg: 0.6 }, twofold: { first: 1.6, again: 8, turn: 1.5 }, command: { r: 7, more: 2 } };
/** [ours] The shieldbearer. A blade that comes within `half` radians of where he looks does `through` of what it would, and does not stop him. Pounding opens him: each weapon does so much of it with a light and with a heavy blow, `brace` in all is too much, and `ease` seconds without any wash it off. So does a blow in the side or the back (`turned` seconds), and at once whatever is no blade, or a blow of his own turned aside (`open`). He turns about at `turn` where the others have 7. With the shield itself he strikes from `bash.from` metres on: while it is drawn back beside him, from `bash.bare` of the way on, nothing covers him. */
export const BEARER = { half: 1.15, through: 0.15, brace: 2, ease: 5, open: 2.8, turned: 1.2, turn: 2.1, at: [0.05, 1.04, 0.44] as const, ram: { jian: [0, 0.5], cleaver: [0.5, 1], thorn: [0, 0.5] } as Record<WeaponId, readonly [number, number]>, bash: { from: 2.2, reach: 2.05, arc: 1.7, dmg: 0.85, bare: 0.35, push: 11 } };
export type EnemyKind = SoldierKind | 'beast';

/** [ref 134.4 to 136.5 s] The scaled beast: `length` nose to rump, `sweep` the tails' crescent with the wind-up before it, `burst` the fan of thorns it dies in. Its bar is cut in `segments`. */
export const BEAST = {
  scale: 0.74, hp: 4600, dmg: 62, qi: 90, speed: 2.7, radius: 0.95, height: 1.45, length: 3.1, segments: 12, posture: 3.4, stagger: 3.2, open: 1.45, flinch: 190, burst: 4.1,
  sweep: { wind: 0.6, reach: 5.45, inner: 2.45, arc: 4.71, hold: 0.3, tear: 0.3 }, slam: { reach: 2.9, arc: 1.9 }, roll: { wind: 0.62, speed: 14.5, time: 0.95, width: 1.05, steer: 0.55 },
  /** [ours] Once it has lost a third of its life, and once more at two thirds, it springs `far` metres away from the hero, `high` off the ground, and comes rolling from there: so nobody who stays close misses its charge. */ spring: { at: [0.67, 0.34], far: 7.6, time: 0.62, high: 0.75, /** For so long after it has landed one heavy blow still brings it down, as in the air. */ grace: 0.3 },
};

export const BOSS = { hp: 5600, dmg: 58, scale: 1.24, speed: 4.4, posture: 4, stagger: 3.6, /** [ref 99.5 to 109.5 s] Seconds he stays open once his stance is broken: the white ring under his bar runs out in exactly this time. */ open: 10, phase2: 0.55, phase3: 0.33 };
/** [ours] The third act. Chengying is the sword of which only the shadow is ever seen (Liezi, "The Questions of Tang"). He is gone in `fade` seconds, the sea lies down, and three shadows walk round the hero on an oval `wide` by `deep`, a little `up` the picture so that all of them stay in it, `turn` radians a second. Only the true one stirs the water, every `stir` seconds.
 *  After a wait one of them comes on for `glide` seconds. A false one runs through the hero and does nothing. The true one stops `stand` short of him; his blade glints `lead` before it lands, as ever, and he is seen for the last `show` seconds and `rest` seconds after. Then he is gone again and his shadow parts in three.
 *  `cuts` of his own, `feints` between them, never two feints in a row, the last always his. Turn every cut aside, or strike the true shadow while he is hidden, and his stance is broken. */
export const SHADE = { fade: 0.95, wide: 7.6, deep: 4.3, up: 1.4, turn: 0.55, stir: 0.42, wait: [1.25, 1.9] as const, soon: [0.3, 0.6] as const, cuts: 3, feints: 2, glide: 0.72, stand: 2.9, past: 6, lead: 0.32, show: 0.24, reach: 4.6, rest: 0.4, gone: 0.26, dmg: 0.95 };
/** [ref 105.05 to 105.4 s] `lead` from the fan of light to contact; the step in between crosses any distance. `stand` is where he stops short of the hero. */
export const SEVER = { lead: 0.35, wind: 0.62, step: 0.19, stand: 3.6, reach: 5.2, dmg: 0.95, rest: 0.42 };
/** [ref 107.05 to 107.4 s] Sparks gather on him, then the sea stands up round the hero. */
export const SPIRES = { wind: 1.0, radius: 6.5, count: 14, height: 6.4, dmg: 1.05, rest: 0.95 };

/** [ref 111.6 to 116.1 s] The great cut: he rises while the sea heaps up, red lightning runs into the blade, he holds it, the light breaks and the sea opens along a line through the hero.
 *  `lane` is the half width that hurts; the line is fixed when the light breaks. `far`, `high`, `side` place him against the hero. */
export const TIDE = { rise: 2.45, gather: 0.95, hold: 0.8, flash: 0.24, after: 1.3, cuts: 2, again: 0.3, lane: 1.9, dmg: 1.35, far: 15, high: 9.6, side: 12.5 };

/** [ref X-ExsgwHKQ8 144 s] The river of swords. The film shows it standing in the picture from its upper left corner to the middle of its lower edge; how long it takes is ours. It comes down in `gather` seconds, goes round over `arc` radians in `sweep`, its upper end up to `trail` radians behind, and falls to splinters in `fade`. It washes along whoever stands within `reach` metres (a push of 19 carries a soldier two and a half metres, a captain not one); `back`: how far the view draws back. */
export const RIVER = { gather: 0.42, sweep: 0.62, fade: 0.5, arc: 2.5, trail: 0.5, reach: 11, dmg: 105, knock: 19, back: 0.3 };

/** [ref X-ExsgwHKQ8 141 s] The wheel of thunder. The film shows it 1.11 of the picture's height wide, its hole 0.64. Ours: it opens in `open` seconds, strikes `beats` times, one every `every`, and then once more (`end`), and blows away in `fade`. Whoever is within `grip` of its radius goes round at `spin` metres a second and in at `pull`, to `heart` metres from the middle; an elite feels `lord` of it. */
export const WHEEL = { radius: 5.2, open: 0.4, beats: 5, every: 0.28, fade: 0.5, grip: 1.15, spin: 4.2, pull: 2.6, heart: 1.1, lord: 0.35, dmg: 24, end: 70 };
/** [ref X-ExsgwHKQ8 147 s] The serpent of fire. The film shows it 0.486 of the picture's height long, leaning 19 degrees, as two strands with a gap between them and a red thread beside it. Ours: `speed` in metres a second, `turn` in radians a second when it sets out for somebody, `long` metres of it to be seen, `weave` metres to either side. It bites `bites` times at most and nobody more often than `same`; the first bite takes `dmg`, others `again`, and it flies on for `past` seconds before it turns on the same one; whoever stands within `first` metres of the aim, and then within `reach` of the last bite, is tied next. */
export const SERPENT = { speed: 19, turn: 9, long: 9, weave: 0.22, bites: 7, same: 3, dmg: 74, again: 34, burn: 2.5, knock: 2.5, past: 0.2, first: 12, reach: 9, life: 3.6, fade: 0.5 };

/** [ref X-ExsgwHKQ8 70 s] The rim of light a sweeping cut leaves in the air: a flat ring `radius` metres wide whose middle lies `ahead` of the hero, open at his back (`span`, radians). It opens with the blade in `open` seconds and hangs for `hang` more; then it tears. Ours: it takes a full set of charges, and while it hangs whatever flies within `deep` of it, below `tall`, falls out of the air. */
export const CREST = { radius: 1.84, span: 4.4, ahead: 0.5, high: 0.95, open: 0.1, hang: 0.5, tear: 0.4, deep: 0.3, tall: 2.3 };

/** [ref X-ExsgwHKQ8 174 to 178 s] The hole in the air that leads to the hidden valley: it opens `far` metres from the hero, `high` over the ground, and lets through whoever comes within `near` metres. The air swims as far as `wide` heights of the frame round it. The curtain has `fans` fans of bamboo leaves, shuts in `shut` seconds and parts in `part`. The rest is ours: after `tell` seconds a line speaks of it, and after `come` seconds it comes to the hero. */
export const GROVE = { far: 6.4, high: 1.25, near: 1.1, wide: 0.21, tell: 0.7, come: 14, shut: 1.15, part: 1.1, fans: 48 };

/** [ref 51.2 to 58.4 and 199.6 to 205 s] The spirit leaves the body. Seconds, metres and metres a second.
 *  `dark` until the light is gone, `leave` until the spirit obeys, `back` until it is home. `tether` is how far it can go, `high` how high it flies, `hover` how high the body hangs. `read` unrolls a plate, `take` gathers, `reach` steals.
 *  In a fight the world runs at `pace` for no longer than `hold`, and `cooldown` follows. Whoever was robbed stays `open` for blows worth `openK`. */
export const SENSE = { dark: 0.28, leave: 0.34, back: 0.32, speed: 9.5, burst: 16, burstTime: 0.2, burstWait: 0.55, high: 1.15, hover: 0.55, tether: 17, ring: 2.15, fan: 2.3, read: 2.3, take: 0.85, reach: 1.3, pace: 0.35, hold: 3.5, cooldown: 6, open: 6, openK: 1.25, vein: 2.6, flow: 0.45 };

/** [ref X-ExsgwHKQ8 52.9 to 55.5 s] A formation the host lays over the ground: a diagram `radius` metres round, drawn in sunset light that only the spirit sees plainly (`hint` is what is left of it for the body), and an eye that six blows put out, at the second grade. The rest is ours. Whoever fights for the host inside it keeps `shelter` of every blow from reaching him. The spirit finds the eye by looking at it from `find` metres for `stare` seconds; from then on a blade can. Two blows count as one when they come closer together than `again`. Half broken, the eye slips away to another place in `slip` seconds. When it goes out, all inside reel for `stun` seconds, stand `open`, and the hero's chain takes `charge` back out of it. Then the ground is his: in `turn` seconds the diagram turns blue from the eye outwards and stays for `ours`. The host moves at `slow` of its pace in there (`heavy` for an elite), and every chain he lets go inside gives `back` a charge. */
export const WARD = { radius: 6, blows: [4, 6, 8], rise: 1.6, hint: 0.26, shelter: 0.3, find: 2.4, stare: 0.3, again: 0.1, spell: 0.28, slip: 0.6, high: 1.15, size: 0.42, apart: 3.4, stun: 2.2, open: 5, dmg: 60, charge: 2, qi: 5, souls: 8, fall: 1.1, ours: 8, turn: 0.7, slow: 0.55, heavy: 0.75, back: 1 };
/** [ours] The false shadow a dash leaves behind once the duel has been won: it stands for `secs`, or until a blow or a bolt that passes within `r` metres has met it, and there is no other for `rest` seconds. Whoever struck it stands open for `open` seconds and reels for `daze` (a captain half of that); the hero gets `charge`. */
export const DECOY = { secs: 2.2, rest: 6, r: 0.75, open: 2.4, daze: 0.7, charge: 0.5 };
/** [ours] The formation the hero lays himself, once he has the art for it: where a chain of at least `least` seals ends, once in every fight, `r` metres wide and for `secs`. On it holds whatever holds on one he took from the host. */
export const SNARE = { least: 3, r: 3.6, secs: 7 };

/** [ref X-ExsgwHKQ8 126 to 130 s] A dragon of pale stone lies in the meadow's ground. Here it is coiled round the platform, `mid` metres from the middle and swaying (`sway`: how many times, from where, how far), `half` as wide on either side.
 *  [ours] It sleeps, and light wakes it: a flash of at least `flash` struck within `near` metres of its body, whoever struck it, lights that one of its `lengths` for `stay` seconds. Once all are lit the light runs from tail to head in `run` seconds, and everyone of the host is thrown down as it passes him; the hero gets all his charges and `heal` of his life. Then it sleeps for `rest` seconds. */
export const COIL = { mid: 11.1, sway: [[3, 0.6, 0.38], [7, 1.9, 0.22]] as const, half: 1.1, lengths: 6, flash: 24, near: 2.6, stay: 60, run: 1.7, rest: 25, dmg: 50, stun: 2.6, open: 4, knock: 6, heal: 0.25 };

export type Stage = 'field' | 'dell' | 'wall' | 'marsh' | 'ledge' | 'court' | 'peak' | 'altar' | 'boss' | 'pavilion';
/** After the last blow: seconds until the frame is dark, until his line comes, until a key or a tap may end it (whoever is still striking out does not mean to), and until the last screen comes by itself. */
export const ALOFT = { dark: 0.9, line: 1.3, said: 5.2, hold: 2.4, rest: 7.5 } as const;
export const ARENA = { radius: 23.5, peakRadius: 13, dellRadius: 14.5, ledgeRadius: 12.5, courtRadius: 11.5, wallRadius: 13, marshRadius: 15, altarRadius: 2.6, pavilionRadius: 0.6, bossRadius: 30 };
export const stageRadius = (s: Stage) => (s === 'boss' ? ARENA.bossRadius : s === 'peak' ? ARENA.peakRadius : s === 'dell' ? ARENA.dellRadius : s === 'ledge' ? ARENA.ledgeRadius : s === 'court' ? ARENA.courtRadius : s === 'wall' ? ARENA.wallRadius : s === 'marsh' ? ARENA.marshRadius : s === 'altar' ? ARENA.altarRadius : s === 'pavilion' ? ARENA.pavilionRadius : ARENA.radius);
