import { RECIPES, read } from './book';
import type { Words } from '../i18n';
import { DEEDS, type DeedId } from './deeds';
import { ui } from './store';
import type { Element } from './tuning';
import { Rng, clamp, hyp } from './util';
import { applyCard, baseMods, cardOf, change, dec, type Card, type Mods, type Row } from './upgrades';

/** [ref 209 to 218 s] The meridian tree: what the hero keeps between lives. Four vessels grow round the dark channel of a well; techniques written on bamboo slips hang off them. This file holds the tree's shape and rules, `well.ts` draws it. */
export interface Knot { id: string; x: number; y: number; major: boolean; /** Index into ARTS, or -1 on a vessel. */ art: number; /** Which of the four vessels it hangs on. */ arm: number; name: Name; /** Set when what it does takes a sentence of its own. */ feat?: Feat; cost: number; mods: Partial<Mods>; root: boolean; links: string[] }
/** A line between two knots: a living vein, or a thin wire behind a slip. `w` is half its width at each end. */
export interface Link { a: string; b: string; kind: 'vein' | 'wire'; w: [number, number]; bend: number }
export interface Art { id: ArtId; x: number; y: number; /** +1 when the vessel lies to the right of the slip. */ side: 1 | -1; gate: string }

export type VesselId = 'ren' | 'du' | 'chong' | 'qiao';
export type Major = 'source' | 'breath' | 'long' | 'unbroken' | 'edge' | 'rings' | 'force' | 'hosts' | 'tide' | 'flow' | 'light' | 'eyes';
export type ArtId = 'herbs' | 'azure' | 'force' | 'void' | 'canon' | 'time' | 'space' | 'river' | 'spirit' | 'forms' | 'stars' | 'shadow' | 'artless' | 'limitless' | 'lives';
export type Feat = 'breath' | 'keep' | 'echo' | 'load' | 'dash' | 'hp' | 'linger' | 'sweep' | 'gale' | 'wrath' | 'prime' | 'seal' | 'fire' | 'bolt' | 'blades' | 'hunt' | 'mirror' | 'revive' | 'snare';
/** What a knot is called after; the dictionaries put it into words. */
type Name = { point: Point; vessel: VesselId } | { major: Major } | { art: ArtId; at: 'gate' | 'end' | 1 | 2 | 3 | 4 };
const pct = (v: number) => `${dec(v * 100)}%`, raw = (v: number) => dec(v, 2);
/** Numbers a knot can move with a plain sentence, and how they are written in it. */
const SAY = { melee: pct, spell: pct, haste: pct, mend: pct, guard: pct, leech: raw, counter: pct, charge: pct, qi: pct, move: pct, parryWindow: (v: number, W: Words) => W.ms(Math.round(v * 1000)), resist: pct, well: raw, flame: pct, burn: pct, sweep: pct } satisfies Partial<Record<keyof Mods, (v: number, W: Words) => string>>;
export type SayKey = keyof typeof SAY;
/** The points of the four vessels, in their real order. */
const POINTS = {
  ren: ['huiyin', 'qugu', 'zhongji', 'guanyuan', 'shimen', 'qihai', 'yinjiao', 'shenque', 'shuifen', 'xiawan', 'jianli', 'zhongwan', 'shangwan', 'juque', 'jiuwei', 'zhongting', 'danzhong', 'yutang', 'zigong', 'huagai', 'xuanji', 'tiantu'],
  du: ['changqiang', 'yaoshu', 'mingmen', 'xuanshu', 'jizhong', 'zhongshu', 'jinsuo', 'zhiyang', 'lingtai', 'shendao', 'shenzhu', 'taodao', 'dazhui', 'yamen', 'fengfu', 'naohu', 'qiangjian', 'houding', 'baihui', 'qianding'],
  chong: ['henggu', 'dahe', 'qixue', 'siman', 'zhongzhu', 'huangshu', 'shangqu', 'shiguan', 'yindu', 'tonggu', 'youmen'],
  qiao: ['shenmai', 'pucan', 'fuyang', 'juliao', 'naoshu', 'jianyu', 'jugu', 'tianliao', 'dicang', 'chengqi', 'jingming', 'fengchi'],
} as const;
export type Point = (typeof POINTS)[VesselId][number];
type Gift<I> = readonly [id: I, mods: Partial<Mods>, feat?: Feat];
interface Vessel { id: VesselId; from: number; span: number; trunk: number; stats: Partial<Mods>[]; majors: Gift<Major>[] }
const VESSELS: Vessel[] = [
  { id: 'ren', from: 154, span: -110, trunk: 13, stats: [{ mend: 0.03 }, { guard: 0.005 }, { leech: 0.3 }, { qi: 0.03 }], majors: [['source', { mend: 0.1 }], ['breath', { evade: 0.66 }, 'breath'], ['long', { leech: 1 }], ['unbroken', { guard: 0.03 }]] },
  { id: 'du', from: 21, span: -97, trunk: 13, stats: [{ melee: 0.015 }, { haste: 0.01 }, { counter: 0.04 }, { melee: 0.015 }], majors: [['edge', { melee: 0.05 }], ['rings', { haste: 0.04 }], ['force', { counter: 0.2 }], ['hosts', { melee: 0.06 }]] },
  { id: 'chong', from: -87, span: -53, trunk: 7, stats: [{ spell: 0.015 }, { charge: 0.02 }, { qi: 0.03 }], majors: [['tide', { spell: 0.05 }], ['flow', { charge: 0.06 }]] },
  { id: 'qiao', from: -148, span: -50, trunk: 7, stats: [{ move: 0.01 }, { parryWindow: 0.004 }, { resist: 0.02 }], majors: [['light', { move: 0.04 }], ['eyes', { parryWindow: 0.015 }]] },
];
/** Names are the trailer's; where it does not show what a technique does, the effect is this game's own. `at` counts knots along the vessel. */
interface Tech { id: ArtId; arm: number; at: number; out: boolean; shape: keyof typeof SHAPES; gate: readonly [mods: Partial<Mods>, feat?: Feat]; small: Partial<Mods>; end: readonly [mods: Partial<Mods>, feat?: Feat]; lift?: number }
const SHAPES: Record<'fork' | 'step' | 'hook' | 'line', readonly (readonly [col: number, row: number, from: number])[]> = { // column, row, the knot it grows from (-1: the slip)
  fork: [[0, 0, -1], [1, 0, 0], [2, 1, 1], [2, -1, 1], [3, -1, 3]], step: [[0, 0, -1], [1, 0, 0], [2, -1, 1], [3, -1, 2]], hook: [[0, 0, -1], [1, 1, 0], [1, -1, 0], [2, 1, 1]], line: [[0, 0, -1], [1, 0, 0], [2, 1, 1], [3, 1, 2], [4, 0, 3]],
};
const TECHS: Tech[] = [
  { id: 'herbs', arm: 0, at: 1, out: true, shape: 'fork', gate: [{ mend: 0.2 }], small: { mend: 0.05 }, end: [{ keep: 1 }, 'keep'] },
  { id: 'azure', arm: 0, at: 3, out: false, shape: 'step', gate: [{ resist: 0.12 }], small: { resist: 0.03 }, end: [{ echo: 1 }, 'echo'] },
  { id: 'force', arm: 0, at: 3, out: true, shape: 'hook', gate: [{ melee: 0.08 }], small: { melee: 0.02 }, end: [{ load: -0.5 }, 'load'], lift: 1.3 },
  { id: 'void', arm: 0, at: 5, out: false, shape: 'step', gate: [{ move: 0.06 }], small: { move: 0.01 }, end: [{ dash: 1 }, 'dash'] },
  { id: 'canon', arm: 0, at: 10, out: false, shape: 'hook', gate: [{ guard: 0.05 }], small: { guard: 0.01 }, end: [{ hp: 1 }, 'hp'] },
  { id: 'time', arm: 0, at: 11, out: true, shape: 'line', gate: [{ haste: 0.06 }], small: { haste: 0.01 }, end: [{ linger: 1 }, 'linger'], lift: -1.8 },
  { id: 'space', arm: 1, at: 1, out: false, shape: 'hook', gate: [{ sweep: 1 }, 'sweep'], small: { sweep: 0.12 }, end: [{ sweep: 0.8 }, 'gale'] },
  { id: 'river', arm: 1, at: 4, out: true, shape: 'step', gate: [{ well: 0.05 }], small: { well: 0.01 }, end: [{ wrath: 0.5 }, 'wrath'] },
  { id: 'spirit', arm: 1, at: 7, out: true, shape: 'fork', gate: [{ spell: 0.08 }], small: { spell: 0.02 }, end: [{ prime: 1 }, 'prime'] },
  { id: 'forms', arm: 2, at: 1, out: false, shape: 'hook', gate: [{ talismans: 1 }, 'seal'], small: { flame: 0.04 }, end: [{ flame: 0.2, burn: 0.5 }, 'fire'] },
  { id: 'stars', arm: 2, at: 3, out: true, shape: 'step', gate: [{ thunder: 1 }, 'bolt'], small: { spell: 0.02 }, end: [{ snare: 1, spell: 0.05 }, 'snare'], lift: 2.4 },
  { id: 'shadow', arm: 2, at: 6, out: true, shape: 'line', gate: [{ blades: 2 }, 'blades'], small: { spell: 0.015 }, end: [{ hunt: 2 }, 'hunt'] },
  { id: 'artless', arm: 3, at: 1, out: false, shape: 'hook', gate: [{ parryWindow: 0.03 }], small: { counter: 0.05 }, end: [{ counter: 0.4, parryHeal: 8 }, 'mirror'] },
  { id: 'limitless', arm: 3, at: 3, out: true, shape: 'step', gate: [{ charge: 0.08 }], small: { charge: 0.02 }, end: [{ leech: 1.5 }] },
  { id: 'lives', arm: 3, at: 5, out: true, shape: 'fork', gate: [{ mend: 0.15 }], small: { guard: 0.01 }, end: [{ revive: 1 }, 'revive'] },
];

const RING = 21.7, CELL = 0.955, D2R = Math.PI / 180;
/** Lay the whole tree out. The same seed every time, so a knot's id and place never move. */
function grow() {
  const r = new Rng(31), knots: Knot[] = [], links: Link[] = [], arts: Art[] = [], by = new Map<string, Knot>(), clear = (x: number, y: number, d: number) => knots.every((k) => hyp(k.x - x, k.y - y) > d);
  const put = (k: Omit<Knot, 'links' | 'cost' | 'root'> & { cost?: number; root?: boolean }) => { const n: Knot = { cost: 1, root: false, ...k, links: [] }; knots.push(n); by.set(n.id, n); return n; };
  const tie = (a: Knot, b: Knot, kind: Link['kind'], w0: number, w1: number, bend = 0) => { a.links.push(b.id); b.links.push(a.id); links.push({ a: a.id, b: b.id, kind, w: [w0, w1], bend }); };
  const trunks = VESSELS.map((v, arm) => {
    const names: readonly Point[] = POINTS[v.id], line: Knot[] = [], phase = r.range(0, 6); let nth = 0, small = 0, major = 0;
    const point = (x: number, y: number) => { const p = names[nth]!, mods = v.stats[small++ % v.stats.length]!; return put({ id: `${arm}.${nth++}`, x, y, major: false, art: -1, arm, name: { point: p, vessel: v.id }, mods }); };
    for (let i = 0; i < v.trunk; i++) {
      const t = i / (v.trunk - 1), a = (v.from + v.span * (t + (i && i < v.trunk - 1 ? r.range(-0.018, 0.018) : 0))) * D2R, R = RING + 0.95 * Math.sin(t * v.trunk * 0.9 + phase) + r.range(-0.3, 0.3), x = Math.cos(a) * R, y = Math.sin(a) * R, w = (k: number) => 0.185 * (1 - 0.62 * k);
      // Every fourth knot is one of the vessel's great ones; the first of them is where it starts.
      const big = i % 4 === 0 ? v.majors[major] : undefined; let k: Knot;
      if (big) { major++; k = put({ id: `${arm}.m${major}`, x, y, major: true, art: -1, arm, name: { major: big[0] }, mods: big[1], feat: big[2], root: !i }); } else { k = point(x, y); k.root = !i; }
      if (i) tie(line[i - 1]!, k, 'vein', w((i - 1) / v.trunk), w(t)); line.push(k);
    }
    return { v, line, point, left: () => names.length - nth };
  });
  // Techniques: a gate knot on a side branch, the slip beyond it, and a small circuit behind the slip.
  TECHS.forEach((t, art) => {
    const base = trunks[t.arm]!.line[t.at]!, a = Math.atan2(base.y, base.x) + (t.arm === 0 ? 0.05 : -0.04), R = hyp(base.x, base.y), s = t.out ? 1 : -1, R1 = R + s * 2.5, gx = Math.cos(a) * R1, gy = Math.sin(a) * R1, side = ((gx < 0) === t.out ? 1 : -1) as 1 | -1;
    const gate = put({ id: `${art}g`, x: gx, y: gy, major: true, art, arm: t.arm, name: { art: t.id, at: 'gate' }, mods: t.gate[0], feat: t.gate[1] }); tie(base, gate, 'vein', 0.11, 0.05);
    const x = gx - side * 1.95, y = gy + (gy > 0 === t.out ? 0.9 : -0.9) + (t.lift ?? 0); arts.push({ id: t.id, x, y, side, gate: gate.id });
    const made: Knot[] = [], shape = SHAPES[t.shape]; shape.forEach(([c, row, from], i) => {
      const last = i === shape.length - 1, n = put({ id: `${art}c${i}`, x: x - side * (1.25 + c * CELL), y: y + row * CELL, major: last, art, arm: t.arm, cost: last ? 2 : 1, name: { art: t.id, at: last ? 'end' : ((i + 1) as 1 | 2 | 3 | 4) }, mods: last ? t.end[0] : t.small, feat: last ? t.end[1] : undefined });
      if (from < 0) { gate.links.push(n.id); n.links.push(gate.id); } else tie(made[from]!, n, 'wire', 0.02, 0.02, row !== shape[from]![1] ? 1 : 0); made.push(n);
    });
  });
  // What is left of each vessel's points hangs off the trunk on twigs of one or two.
  for (const { line, point, left } of trunks) for (let tries = 0; left() > 0 && tries < 4000; tries++) {
    const base = line[1 + Math.floor(r.next() * (line.length - 1))]!, a = Math.atan2(base.y, base.x), s = r.sign(), out = a + (s > 0 ? 0 : Math.PI) - r.range(0.35, 1.1) * s, l = r.range(1.5, 2.1), x = base.x + Math.cos(out) * l, y = base.y + Math.sin(out) * l, off = (px: number, py: number) => arts.every((q) => Math.abs(px - q.x) > 1.25 || Math.abs(py - q.y) > 5.1) && Math.abs(hyp(px, py) - RING) < 3.4;
    if (!clear(x, y, 1.35) || !off(x, y)) continue; const k = point(x, y); tie(base, k, 'vein', 0.10, 0.05);
    if (left() > 0 && r.next() < 0.6) { const b = out + r.range(-0.7, 0.7), m = r.range(1.3, 1.8), x2 = x + Math.cos(b) * m, y2 = y + Math.sin(b) * m; if (clear(x2, y2, 1.3) && off(x2, y2)) tie(k, point(x2, y2), 'vein', 0.055, 0.03); }
  }
  return { knots, links, arts, by, trunks: trunks.map((t) => t.line) };
}
export const TREE = grow();
export const ARTS = TREE.arts;
export const knot = (id: string) => TREE.by.get(id);
/** A knot in words: its name, and what it does. */
export function told(k: Knot, W: Words): { name: string; text: string } {
  const n = k.name, a = 'art' in n ? W.arts[n.art] : null, key = Object.keys(k.mods)[0] as SayKey;
  return { name: 'point' in n ? W.knot.point(W.vessels[n.vessel], W.points[n.point]) : 'major' in n ? W.knot.major(W.majors[n.major]) : typeof n.at === 'number' ? W.knot.part(a!.name, n.at) : W.knot.art(a!.name, a![n.at]), text: k.feat ? W.feats[k.feat] : W.say[key](SAY[key](k.mods[key]!, W)) };
}
/** Shards given for a breakthrough, for the duel, and to somebody who has never opened a knot. */
export const SHARDS = { rite: 2, duel: 4, gift: 3, /** Once, for all nine forms of the practice ground. */ forms: 3, /** For a lantern that still burns when the duel is won. */ lamp: 3, /** Once, for each of the twelve deeds. */ deed: 1 } as const;

const KEY = 'against-heaven.meridians';
interface Saved { /** Since the deeds; what was kept before has none. */ deeds?: string[]; /** Captains and elders beaten; not there before the first. */ rivals?: number; /** Chains of three he has let go, and the one he carries as his own. */ book?: string[]; own?: string; open: string[]; shards: number; presets: (string[] | null)[]; last: string }
export interface ArtsView { deeds: readonly DeedId[]; book: readonly string[]; own: string; open: readonly string[]; shards: number; presets: readonly (readonly string[] | null)[] }

/** Which knots are open, what is left to spend, and the browser's copy of both. */
export class Arts {
  readonly tree = TREE; open = new Set<string>(); /** What he has done at least once. */ readonly deeds = new Set<DeedId>(); shards: number = SHARDS.gift; /** Captains and elders he has beaten, in all his climbs. */ rivals = 0; /** The chains written down in the Book of Seals, and his own among them. */ readonly book = new Set<string>(); own = ''; /** His own, seal by seal: with nothing woven it is let go as one. */ mine: readonly Element[] | null = null; presets: (string[] | null)[] = [null, null, null]; private last = ''; private given = new Set<string>(); /** Off for staged scenes and the autopilot, which must neither read nor change what the player has. */ keep: boolean;
  constructor(keep: boolean) { this.keep = keep; if (keep) this.load(); this.tell(); }
  private load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null; if (!s) return; const known = (a: unknown) => (Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string' && TREE.by.has(x)) : []);
      this.open = new Set(known(s.open)); this.shards = clamp(Math.floor(Number(s.shards) || 0), 0, 9999); this.presets = [0, 1, 2].map((i) => { const p = s.presets?.[i]; return p ? known(p) : null; }); this.last = typeof s.last === 'string' ? s.last : ''; this.rivals = clamp(Math.floor(Number(s.rivals) || 0), 0, 9999); if (Array.isArray(s.book)) for (const k of s.book) if (RECIPES.has(k)) this.book.add(k); this.own = typeof s.own === 'string' && this.book.has(s.own) ? s.own : ''; this.mine = this.own ? read(this.own) : null; for (const d of DEEDS) if (Array.isArray(s.deeds) && s.deeds.includes(d)) this.deeds.add(d);
    } catch { /* storage may be blocked or hold something else: start afresh */ }
  }
  private save() { if (this.keep) try { localStorage.setItem(KEY, JSON.stringify({ open: [...this.open], shards: this.shards, presets: this.presets, last: this.last, deeds: [...this.deeds], ...(this.rivals && { rivals: this.rivals }), ...(this.book.size && { book: [...this.book] }), ...(this.own && { own: this.own }) } satisfies Saved)); } catch { /* private windows may refuse; the tree then lasts until the page closes */ } }
  private tell() { ui.set({ arts: { open: [...this.open], shards: this.shards, presets: [...this.presets], deeds: [...this.deeds], book: [...this.book], own: this.own } }); }
  private done() { this.save(); this.tell(); }
  /** Next to something open, or the head of a vessel. */
  reach(k: Knot) { return k.root || k.links.some((l) => this.open.has(l)); }
  can(k: Knot) { return !this.open.has(k.id) && this.reach(k) && this.shards >= k.cost; }
  unlock(id: string) { const k = knot(id); if (!k || !this.can(k)) return false; this.open.add(id); this.shards -= k.cost; this.done(); return true; }
  gain(n: number) { this.shards += n; ui.note((W) => W.notes.shards(n), '#b9c4ff'); this.done(); }
  /** A chain of three, let go for the first time. */
  write(key: string) { if (this.book.has(key)) return false; this.book.add(key); this.done(); return true; }
  /** Take a chain out of the book as his own. Nothing, and he has none. */
  carry(key: string) { this.own = this.book.has(key) ? key : ''; this.mine = this.own ? read(this.own) : null; this.done(); }
  /** One more captain or elder has fallen to him. */
  beat() { this.rivals++; this.save(); }
  /** A deed done for the first time gives a shard. */
  earn(d: DeedId) { if (this.deeds.has(d)) return false; this.deeds.add(d); this.gain(SHARDS.deed); return true; }
  private spent(ids: Iterable<string>) { let n = 0; for (const id of ids) n += knot(id)?.cost ?? 0; return n; }
  /** Every shard comes back. */
  reset() { this.shards += this.spent(this.open); this.open.clear(); this.done(); }
  store(i: number) { this.presets[i] = [...this.open]; this.done(); }
  /** Swap what is open for a stored set, if the shards cover it. */
  recall(i: number) { const p = this.presets[i]; if (!p) return false; const all = this.shards + this.spent(this.open), need = this.spent(p); if (need > all) return false; this.open = new Set(p); this.shards = all - need; this.done(); return true; }
  /** For staged scenes: hold exactly this. */
  stage(open: string[], shards: number) { this.keep = false; this.open = new Set(open); this.shards = shards; this.tell(); }
  /** The numbers a new run starts from. */
  begin(m: Mods): Card | null { this.given.clear(); this.join(m); const c = m.keep ? cardOf(this.last) : undefined; if (!c) return null; applyCard(c.id, m); return c; }
  /** Add whatever was opened since the run began. */
  join(m: Mods) { for (const id of this.open) if (!this.given.has(id)) { this.given.add(id); lend(m, knot(id)!.mods); } }
  took(card: string) { this.last = card; this.save(); }
  /** Every number the open knots change, for the list of active effects. */
  rows(): Row[] { return change(baseMods(), (m) => { for (const id of this.open) lend(m, knot(id)!.mods); }); }
}
const lend = (m: Mods, by: Partial<Mods>) => { for (const k of Object.keys(by) as (keyof Mods)[]) m[k] += by[k]!; };
