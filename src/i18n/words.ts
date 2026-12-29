import type { DeedId } from '../game/deeds';
import type { RoadId } from '../game/roads';
import type { Edict } from '../game/edicts';
import type { ArtId, Feat, Major, Point, SayKey, VesselId } from '../game/arts';
import type { Voice } from '../game/audio';
import type { PlaceId, WaveId } from '../game/director';
import type { PartId, Slot, Stat } from '../game/forge';
import type { Bind } from '../game/keys';
import type { FormId } from '../game/lesson';
import type { ItemId, RingId } from '../game/loot';
import type { HerbId } from '../game/world/herbs';
import type { LineId, ReplyId } from '../game/parley';
import type { Element, EnemyKind, Fusion, RealmId, Stage, WeaponId } from '../game/tuning';
import type { CardId, Mods } from '../game/upgrades';

/** Signs that are one or two characters in Chinese. The other languages draw them instead: see `.glyph` in styles.css. */
export type Glyph = Element | RealmId | 'attack' | 'dash' | 'parry' | 'release' | 'collect' | 'talk' | 'break' | 'sense' | 'steal' | 'art';
/** A heading and what is written smaller under it. */
export type Two = readonly [string, string];

/**
 * Everything the game says, in one language. `vi.ts`, `zh.ts` and `en.ts` each fill it in completely: a sentence missing from one of them does not compile.
 * The game itself keeps ids and numbers only and asks for the words when it shows them, so the language can change at any moment. Nothing outside this folder is written in a language the player reads.
 */
export interface Words {
  /** For the page's `lang`. */
  code: string;
  title: string;
  about: string;
  /** Decimal mark. */
  point: '.' | ',';
  /** One character can stand for a word: names are stamped with their first, and written from top to bottom. */
  signs: boolean;
  glyph: Partial<Record<Glyph, string>>;
  view: string;
  load: { loading: (percent: number) => string; lost: string; failed: string; advice: string };
  menu: { pitch: string; begin: string; sit: string; /** To the practice ground. */ practise: string; spare: (shards: number) => string };
  /** What to press, and what it does. */
  /** The list of keys. `names` is what each of them does; `click` says to press the mouse, or the gamepad's button if there is one. */
  bind: { title: string; open: string; show: string; how: string; press: (name: string) => string; taken: string; fixed: string; done: string; reset: string; change: (name: string, key: string) => string; names: Record<Bind, string>; space: string; stick: string; cross: string; small: string; click: (parry: boolean, pad: string) => string };
  /** `{sense}` in a sentence stands for the key the sense is on: see `named` in keys.ts. */
  keys: Record<'move' | 'cut' | 'parry' | 'dash' | 'swap' | 'art' | 'weave' | 'release' | 'act' | 'sense' | 'other', Two>;
  touches: Record<'stick' | 'cut' | 'parry' | 'dash' | 'weave' | 'release' | 'swap' | 'art' | 'sense', Two>;
  settings: { language: string; graphics: string; /** With the level it came to, once it is the one in use. */ auto: (level?: string) => string; level: Record<'high' | 'medium' | 'low', string>; screen: string; sound: string; full: string; grass: string; /** How much of a blow the picture passes on. */ feel: string; force: Record<'shake' | 'flash' | 'slow', string>; amount: Record<'full' | 'low' | 'off', string>; volume: string; /** What can be made quieter by itself. */ voice: Record<Voice, string> };
  pause: { title: string; resume: string; forge: string; leave: string };
  end: { won: Two; lost: string; reached: (realm: string) => string; kills: string; parries: string; clashes: string; chains: string; time: string; higher: (cycle: number) => string; fresh: string; again: string; menu: string };
  /** What a captain carries from the second climb on: what stands over his bar, and what to do about it. */
  edicts: Record<Edict, Two> & { of: (name: string) => string };
  hud: {
    boss: string; collect: string; talk: string; rise: string; /** With the key that does it. */ riseKey: string;
    omen: string; /** Before and after the number of bolts to come. */ bolts: Two; /** Under them, once red strikes fall too. */ red: string;
    gained: string; attained: (realm: string) => string;
    broken: string; /** Three envoys call a row of lights. */ row: string; /** The beast was struck in the middle of a spring. */ chased: string; /** The true shadow was struck, or every cut out of the dark turned aside. */ caught: string; /** Somebody thrown over the edge got a hand on it. */ verge: string; /** Every beat of a drill was answered. */ line: string; /** The thread bore him. */ held: string; wave: string; borrowed: string; /** A sword in the ground draws the thunder. */ rod: string; /** An envoy has raised a banner. */ rally: string; /** The last blow of an exchange. */ finish: string; /** Light from the sky runs back to whoever called it. */ turned: string; /** What stayed of it comes down on somebody else. */ lent: string; /** The rim of light his sweep left has stopped something in flight. */ crest: string;
  };
  /** The buttons under the thumbs. A label may be empty where the sign says it. */
  pad: { attack: string; dash: string; parry: string; release: string; labels: boolean; weave: (element: string) => string; swap: string; /** Short: it stands under the sign. */ sense: string; /** The same. */ art: string; pause: string; turn: string };
  elements: Record<Element, string>;
  fusions: Record<Fusion, string>;
  /** The sword formation of a chain with all four elements, by the node woven last. */
  formations: Record<Element, string>;
  realms: Record<RealmId, string>;
  waves: Record<WaveId, string>;
  places: Record<PlaceId, Two>;
  lines: Record<'storm' | /** Bamboo leaves blow out of the empty air. */ 'ripple' | 'seal' | /** Over the wall the sand comes to rest. */ 'clearing' | 'beast' | 'demon' | 'why' | /** What he says in the pavilion, once all of it is over. */ 'aloft' | /** Said in the dark while the next land is still being fetched. */ 'road' | /** A strike turned aside sits in the weapon. */ 'held', string> & Record<'tide' | 'shade' | 'life' | 'brink' | 'part' | 'partTouch' | 'sense' | 'senseTouch' | /** An envoy raises a banner after a finishing cut. */ 'rally' | /** The first splinter out of a pillar. */ 'chip' | /** A captain holds a blow back for the first time. */ 'feint' | /** The beast has got away with a spring for the first time. */ 'chase' | /** The first blow a formation softens. */ 'ward' | 'wardTouch' | /** The formation has changed sides. */ 'wardOurs' | /** The first of the dragon's lengths shines. */ 'coil' | 'drill' | /** Somebody hides behind a shield. */ 'shield' | 'pool' | /** How to plant the sword that draws the thunder. */ 'rod' | 'rodTouch' | /** A foe is down, and the next blow may end it. */ 'finish' | /** An envoy calls light down from the sky. */ 'pillar' | /** Some of it stayed with the hero, and how to use it. */ 'lent' | 'lentTouch', Two>;
  /** The practice ground. */
  forms: { title: string; timing: { early: string; late: string }; /** What each is counted as, in the list and on the card. */ nth: (n: number) => string; count: (n: number, of: number) => string; /** Said as it begins, and once all nine are sealed. */ hail: Two; all: Two; /** What each is called and how it is done, with keys and by touch. */ list: Record<FormId, { name: string; keys: string; touch: string }>; /** The tenth: its name, what it asks, and what it is good for afterwards. Said as its lantern comes, as it goes out, after the last try, and once it has not gone out. */ last: { name: string; how: string; gift: string; hail: Two; out: Two; leave: Two; won: Two } };
  notes: { seal: Two; /** Enough blows turned aside to spin a whole one. */ thread: string; /** Of the tenth form, as he sets out. */ lamp: string; life: (from: number, to: number) => string; slots: (from: number, to: number) => string; shards: (n: number) => string; stones: (n: number) => string; kept: string };
  /** [ours] The lantern of the tenth form, taken along on a climb. */
  vow: { take: string; how: string; /** How often it has come all the way. */ up: (n: number) => string; /** As he sets out. */ go: string; out: Two; /** A better ring by its light. */ ring: string; /** On the last screen: what it is, and what became of it. */ name: string; lit: string; where: Record<Stage, string> };
  /** What the spirit reads once it is out of the body. */
  sense: {
    /** Two short lines: what is told of it, then what it gives. At most 8 characters each in Chinese, where they are written downwards. */
    herbs: Record<HerbId, { name: string; text: Two }>;
    grade: (tier: string) => string; got: string; marked: string; /** [ref 175 s] The hole in the air that leads to the valley. */ rift: string;
    /** How strongly the qi of a herb stirs, from the lowest grade to the highest, and once it is gone. */
    stir: string; stirs: readonly [string, string, string, string]; spent: string;
    foes: Record<EnemyKind, string>; /** Instead of a realm, for one who does not let it be read. */ veiled: string; steal: string; /** Asked for again too soon. */ rest: string;
  };
  /** What hangs over the eye of a formation. */
  /** What the duel leaves him: a dash parts him from his shadow. */
  decoy: { name: string; how: string };
  ward: { grade: (n: number) => string; name: string; /** How many blows put the eye out. */ rule: (blows: number) => string; broken: string; /** The hero has laid one himself. */ own: string };
  /** The dragon in the meadow's ground. */
  coil: { wakes: string };
  /** Things worth having done once: their names, and how. `done` stands under one that has just come off. */
  deeds: { done: string; /** One of them, in the little window over its bead. */ tell: (name: string, how: string) => string; count: (n: number, of: number) => string; next: string; all: string; list: Record<DeedId, { name: string; how: string }> };
  /** Where the way forks: the name and two lines for the slips (at most 28 letters each), what waits there and what it brings. */
  roads: Record<RoadId, { name: string; verse: Two; risk: string; gift: string }> & { title: string; hard: string; easy: string; how: string };
  draft: { title: string; /** Stamped in red before how often a slip may be taken. */ seal: string; held: (n: number, of: number) => string; stacks: (n: number) => string; once: string; redraw: string; carry: (stones: number) => string; how: (n: number) => string; tap: string };
  cards: Record<CardId, { name: string; /** Two lines, one to a slip: at most 28 letters each. */ verse: Two; text: string }>;
  /** What each number is called where a card or a treasure shows it before and after. */
  stats: Record<keyof Mods, string> & Record<'life' | 'slots' | 'gauge', string>;
  yes: string;
  no: string;
  /** Several things read out one after another, as a label for ears only. */
  aloud: (...parts: string[]) => string;
  ms: (n: number) => string;
  tiers: readonly [string, string, string, string];
  loot: { title: (ring: string) => string; ring: (tier: string) => string; stones: string; loose: (n: number) => string; take: string; all: string; leave: string; carry: (stones: number) => string };
  rings: Record<RingId, string>;
  items: Record<ItemId, { name: string; text: string; lore: string }>;
  purse: { names: Two; text: (stones: number) => string; lore: string };
  weapons: Record<WeaponId, { name: string; moves: string; /** What only this one can do. */ art: string }>;
  slots: Record<Slot, string>;
  /** Which weapon a part is made for. */
  fits: Record<WeaponId | 'any', string>;
  parts: Record<PartId, { name: string; text: string }>;
  facts: Record<keyof Stat, string>;
  forge: {
    title: string; heading: string; numbers: string; effect: string; grade: (tier: string) => string; nothing: string; vacant: string; vacantYet: string; law: (percent: number) => string;
    done: string; doneName: string; every: (n: number) => string; close: string; leave: string; tray: (slot: string, weapon: string) => string; fit: (part: string) => string; reforged: (weapon: string) => string;
    name: string; give: string; none: string;
  };
  tree: {
    title: string; /** Stands before the cost, where one short word can. */ price: string; hold: string; poor: string; far: string; shards: (n: number) => string; sets: string; reset: string; sure: string; sureTouch: string; effects: string; leave: string;
    open: (n: number, of: number) => string; nothing: string; keep: string; knots: (n: number) => string; empty: string; store: string; use: string;
  };
  /** The Book of Seals. */
  book: { title: string; lead: string; found: (n: number, of: number) => string; unknown: string; carry: string; carried: string; how: string; howTouch: string; /** Under the name of a chain that was new. */ wrote: string; /** What the last of three seals does. */ closes: Record<Element, { name: string; text: string }> };
  vessels: Record<VesselId, string>;
  points: Record<Point, string>;
  majors: Record<Major, string>;
  arts: Record<ArtId, { name: string; gate: string; end: string }>;
  /** How a knot is named from what it belongs to. */
  knot: { point: (vessel: string, point: string) => string; major: (name: string) => string; art: (art: string, name: string) => string; part: (art: string, n: number) => string };
  /** What a knot does, when it only moves one number. */
  say: Record<SayKey, (v: string) => string>;
  /** What the others do. */
  feats: Record<Feat, string>;
  parley: { host: string; leave: string; /** Letters a second. */ pace: number; lines: Record<LineId, string>; replies: Record<ReplyId, string> };
}
