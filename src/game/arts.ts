import { ui } from './store';
import { Rng, clamp } from './util';
import { applyCard, baseMods, cardOf, change, type Card, type Mods, type Row } from './upgrades';

/** [ref 209 to 218 s] The meridian tree: what the hero keeps between lives. Four vessels grow round the dark channel of a well; techniques written on bamboo slips hang off them. This file holds the tree's shape and rules, `well.ts` draws it. */
export interface Knot { id: string; x: number; y: number; major: boolean; /** Index into ARTS, or -1 on a vessel. */ art: number; /** Which of the four vessels it hangs on. */ arm: number; zh: string; en: string; text: string; cost: number; mods: Partial<Mods>; root: boolean; links: string[] }
/** A line between two knots: a living vein, or a thin wire behind a slip. `w` is half its width at each end. */
export interface Link { a: string; b: string; kind: 'vein' | 'wire'; w: [number, number]; bend: number }
export interface Art { zh: string; en: string; x: number; y: number; /** +1 when the vessel lies to the right of the slip. */ side: 1 | -1; gate: string }

const pct = (v: number) => `${+(v * 100).toFixed(1)}%`;
/** What a small knot says it does. */
const SAY: Partial<Record<keyof Mods, (v: number) => string>> = {
  melee: (v) => `Blade attacks deal ${pct(v)} more damage.`, spell: (v) => `Spells deal ${pct(v)} more damage.`, haste: (v) => `Attacks swing ${pct(v)} faster.`, mend: (v) => `Everything that heals you heals ${pct(v)} more.`, guard: (v) => `Take ${pct(v)} less damage.`, leech: (v) => `Each foe your blade strikes restores ${v} life.`, counter: (v) => `Counter bursts deal ${pct(v)} more damage.`,
  charge: (v) => `Each hit charges ${pct(v)} more of a chain slot.`, qi: (v) => `Absorb ${pct(v)} more qi from fallen foes.`, move: (v) => `Move ${pct(v)} faster.`, parryWindow: (v) => `The parry window lasts ${Math.round(v * 1000)} ms longer.`, resist: (v) => `Tribulation bolts deal ${pct(v)} less damage.`, well: (v) => `Chain slots fill by ${v} each second.`, flame: (v) => `Flame bursts reach ${pct(v)} wider.`, burn: (v) => `Fire burns ${pct(v)} longer.`, sweep: (v) => `Cuts made by dashing deal ${pct(v)} more damage.`,
};
interface Vessel { zh: string; en: string; from: number; span: number; trunk: number; points: string; stats: Partial<Mods>[]; majors: [zh: string, en: string, text: string, mods: Partial<Mods>][] }
/** The knots on a vessel are its real points, in order. */
const VESSELS: Vessel[] = [
  { zh: '任脉', en: 'Conception vessel', from: 154, span: -110, trunk: 13, points: '会阴 Huiyin,曲骨 Qugu,中极 Zhongji,关元 Guanyuan,石门 Shimen,气海 Qihai,阴交 Yinjiao,神阙 Shenque,水分 Shuifen,下脘 Xiawan,建里 Jianli,中脘 Zhongwan,上脘 Shangwan,巨阙 Juque,鸠尾 Jiuwei,中庭 Zhongting,膻中 Danzhong,玉堂 Yutang,紫宫 Zigong,华盖 Huagai,璇玑 Xuanji,天突 Tiantu',
    stats: [{ mend: 0.03 }, { guard: 0.005 }, { leech: 0.3 }, { qi: 0.03 }], majors: [['归元', 'Return to the Source', 'Everything that heals you heals 10% more.', { mend: 0.1 }], ['夺气引', 'Stolen Breath', 'A dash that slips a blow fills a whole chain slot.', { evade: 0.66 }], ['长生', 'Long Life', 'Each foe your blade strikes restores 1 life.', { leech: 1 }], ['不坏', 'Unbroken', 'Take 3% less damage.', { guard: 0.03 }]] },
  { zh: '督脉', en: 'Governing vessel', from: 21, span: -97, trunk: 13, points: '长强 Changqiang,腰俞 Yaoshu,命门 Mingmen,悬枢 Xuanshu,脊中 Jizhong,中枢 Zhongshu,筋缩 Jinsuo,至阳 Zhiyang,灵台 Lingtai,神道 Shendao,身柱 Shenzhu,陶道 Taodao,大椎 Dazhui,哑门 Yamen,风府 Fengfu,脑户 Naohu,强间 Qiangjian,后顶 Houding,百会 Baihui,前顶 Qianding',
    stats: [{ melee: 0.015 }, { haste: 0.01 }, { counter: 0.04 }, { melee: 0.015 }], majors: [['开锋', 'First Edge', 'Blade attacks deal 5% more damage.', { melee: 0.05 }], ['连环', 'Linked Rings', 'Attacks swing 4% faster.', { haste: 0.04 }], ['借势', 'Borrowed Force', 'Counter bursts deal 20% more damage.', { counter: 0.2 }], ['破军', 'Breaker of Hosts', 'Blade attacks deal 6% more damage.', { melee: 0.06 }]] },
  { zh: '冲脉', en: 'Penetrating vessel', from: -87, span: -53, trunk: 7, points: '横骨 Henggu,大赫 Dahe,气穴 Qixue,四满 Siman,中注 Zhongzhu,肓俞 Huangshu,商曲 Shangqu,石关 Shiguan,阴都 Yindu,通谷 Tonggu,幽门 Youmen', stats: [{ spell: 0.015 }, { charge: 0.02 }, { qi: 0.03 }], majors: [['灵潮', 'Spirit Tide', 'Spells deal 5% more damage.', { spell: 0.05 }], ['周流', 'Endless Flow', 'Each hit charges 6% more of a chain slot.', { charge: 0.06 }]] },
  { zh: '阳跷', en: 'Yang motility vessel', from: -148, span: -50, trunk: 7, points: '申脉 Shenmai,仆参 Pucan,跗阳 Fuyang,居髎 Juliao,臑俞 Naoshu,肩髃 Jianyu,巨骨 Jugu,天髎 Tianliao,地仓 Dicang,承泣 Chengqi,睛明 Jingming,风池 Fengchi', stats: [{ move: 0.01 }, { parryWindow: 0.004 }, { resist: 0.02 }], majors: [['轻身', 'Light Body', 'Move 4% faster.', { move: 0.04 }], ['明目', 'Clear Eyes', 'The parry window lasts 15 ms longer.', { parryWindow: 0.015 }]] },
];
/** Names are the trailer's; where it does not show what a technique does, the effect is this game's own. `at` counts knots along the vessel. */
interface Tech { zh: string; en: string; arm: number; at: number; out: boolean; shape: keyof typeof SHAPES; gate: [zh: string, en: string, text: string, mods: Partial<Mods>]; small: Partial<Mods>; end: [zh: string, en: string, text: string, mods: Partial<Mods>]; lift?: number }
const SHAPES: Record<'fork' | 'step' | 'hook' | 'line', readonly (readonly [col: number, row: number, from: number])[]> = { // column, row, the knot it grows from (-1: the slip)
  fork: [[0, 0, -1], [1, 0, 0], [2, 1, 1], [2, -1, 1], [3, -1, 3]], step: [[0, 0, -1], [1, 0, 0], [2, -1, 1], [3, -1, 2]], hook: [[0, 0, -1], [1, 1, 0], [1, -1, 0], [2, 1, 1]], line: [[0, 0, -1], [1, 0, 0], [2, 1, 1], [3, 1, 2], [4, 0, 3]],
};
const TECHS: Tech[] = [
  { zh: '草木真鉴', en: 'True Mirror of Herbs', arm: 0, at: 1, out: true, shape: 'fork', gate: ['识百草', 'Know Every Herb', 'Everything that heals you heals 20% more.', { mend: 0.2 }], small: { mend: 0.05 }, end: ['化髓灰', 'Marrow Ash', 'The last bamboo slip you took in one life is still yours at the start of the next.', { keep: 1 }] },
  { zh: '青冥引', en: 'Call of the Azure Dark', arm: 0, at: 3, out: false, shape: 'step', gate: ['借天威', 'Heaven’s Own Weight', 'Tribulation bolts deal 12% less damage.', { resist: 0.12 }], small: { resist: 0.03 }, end: ['引雷入窍', 'Thunder Through the Gate', 'Tribulation bolts you parry strike your foes.', { echo: 1 }] },
  { zh: '力道', en: 'Way of Force', arm: 0, at: 3, out: true, shape: 'hook', gate: ['千钧', 'A Thousand Weights', 'Blade attacks deal 8% more damage.', { melee: 0.08 }], small: { melee: 0.02 }, end: ['举重若轻', 'Lift It Like Nothing', 'Heavy weapons slow you half as much.', { load: -0.5 }], lift: 1.3 },
  { zh: '太虚步', en: 'Step of the Great Void', arm: 0, at: 5, out: false, shape: 'step', gate: ['御风', 'Ride the Wind', 'Move 6% faster.', { move: 0.06 }], small: { move: 0.01 }, end: ['一步一虚空', 'One Step, One Void', 'Gain another dash charge.', { dash: 1 }] },
  { zh: '皇极经', en: 'Canon of the Sovereign', arm: 0, at: 10, out: false, shape: 'hook', gate: ['金身', 'Gilded Skin', 'Take 5% less damage.', { guard: 0.05 }], small: { guard: 0.01 }, end: ['帝座', 'The Emperor’s Seat', 'Gain one more life segment.', { hp: 1 }] },
  { zh: '时间法则', en: 'Law of Time', arm: 0, at: 11, out: true, shape: 'line', gate: ['流光', 'Flowing Light', 'Attacks swing 6% faster.', { haste: 0.06 }], small: { haste: 0.01 }, end: ['刹那', 'The Instant', 'A dash that slips a blow slows the world for a moment.', { linger: 1 }], lift: -1.8 },
  { zh: '空间法则', en: 'Law of Space', arm: 1, at: 1, out: false, shape: 'hook', gate: ['裂空', 'Torn Sky', 'Dashing cuts every foe you pass through.', { sweep: 1 }], small: { sweep: 0.12 }, end: ['苍穹', 'The Blue Vault', 'Cuts made by dashing deal 80% more damage and throw foes back.', { sweep: 0.8 }] },
  { zh: '倒悬天河诀', en: 'The Inverted River', arm: 1, at: 4, out: true, shape: 'step', gate: ['悬河', 'Hanging River', 'Chain slots fill by 0.05 each second.', { well: 0.05 }], small: { well: 0.01 }, end: ['逆道', 'Against the Way', 'The less life you have left, the harder your blade strikes: up to 50%.', { wrath: 0.5 }] },
  { zh: '炼神术', en: 'Refining the Spirit', arm: 1, at: 7, out: true, shape: 'fork', gate: ['凝神', 'Gathered Mind', 'Spells deal 8% more damage.', { spell: 0.08 }], small: { spell: 0.02 }, end: ['神满', 'Brimming Spirit', 'Every fight begins with all your chain slots full.', { prime: 1 }] },
  { zh: '上清化形录', en: 'Shangqing Record of Forms', arm: 2, at: 1, out: false, shape: 'hook', gate: ['敕符', 'Written Command', 'Talisman nodes throw one more seal.', { talismans: 1 }], small: { flame: 0.04 }, end: ['三昧火', 'True Fire', 'Flame bursts reach 20% wider and burn half as long again.', { flame: 0.2, burn: 0.5 }] },
  { zh: '斩星河', en: 'Sever the River of Stars', arm: 2, at: 3, out: true, shape: 'step', gate: ['落星', 'Falling Star', 'Thunder nodes strike one more foe.', { thunder: 1 }], small: { spell: 0.02 }, end: ['断河', 'The Cut River', 'Spells deal 15% more damage.', { spell: 0.15 }], lift: 2.4 },
  { zh: '明河共影术', en: 'Shared Shadow of the Bright River', arm: 2, at: 6, out: true, shape: 'line', gate: ['分影', 'Parted Shadow', 'Blade nodes loose two more spirit swords.', { blades: 2 }], small: { spell: 0.015 }, end: ['共影', 'Shared Shadow', 'Each foe you slay sends two spirit swords after another.', { hunt: 2 }] },
  { zh: '忘机篇', en: 'Chapter of the Artless Heart', arm: 3, at: 1, out: false, shape: 'hook', gate: ['忘机', 'No Contrivance', 'The parry window lasts 30 ms longer.', { parryWindow: 0.03 }], small: { counter: 0.05 }, end: ['还照', 'Light Returned', 'Counter bursts deal 40% more damage, and each parry restores 8 life.', { counter: 0.4, parryHeal: 8 }] },
  { zh: '无极真解', en: 'Exposition of the Limitless', arm: 3, at: 3, out: true, shape: 'step', gate: ['周天', 'Full Circulation', 'Each hit charges 8% more of a chain slot.', { charge: 0.08 }], small: { charge: 0.02 }, end: ['无极', 'Limitless', 'Each foe your blade strikes restores 1.5 life.', { leech: 1.5 }] },
  { zh: '三生道诀', en: 'Art of Three Lives', arm: 3, at: 5, out: true, shape: 'fork', gate: ['一生', 'The First Life', 'Everything that heals you heals 15% more.', { mend: 0.15 }], small: { guard: 0.01 }, end: ['三生', 'Three Lives', 'Once each run, a blow that would kill you leaves you with a third of your life instead.', { revive: 1 }] },
];

const RING = 21.7, CELL = 0.955, D2R = Math.PI / 180;
/** Lay the whole tree out. The same seed every time, so a knot's id and place never move. */
function grow() {
  const r = new Rng(31), knots: Knot[] = [], links: Link[] = [], arts: Art[] = [], by = new Map<string, Knot>(), clear = (x: number, y: number, d: number) => knots.every((k) => Math.hypot(k.x - x, k.y - y) > d);
  const put = (k: Omit<Knot, 'links' | 'cost' | 'root'> & { cost?: number; root?: boolean }) => { const n: Knot = { cost: 1, root: false, ...k, links: [] }; knots.push(n); by.set(n.id, n); return n; };
  const tie = (a: Knot, b: Knot, kind: Link['kind'], w0: number, w1: number, bend = 0) => { a.links.push(b.id); b.links.push(a.id); links.push({ a: a.id, b: b.id, kind, w: [w0, w1], bend }); };
  const trunks = VESSELS.map((v, arm) => {
    const names = v.points.split(',').map((s) => s.split(' ') as [string, string]), line: Knot[] = [], phase = r.range(0, 6); let nth = 0, small = 0, major = 0;
    const point = (x: number, y: number) => { const [zh, en] = names[nth]!, mods = v.stats[small++ % v.stats.length]!, key = Object.keys(mods)[0] as keyof Mods; return put({ id: `${arm}.${nth++}`, x, y, major: false, art: -1, arm, zh: `${v.zh}·${zh}`, en: `${en}, ${v.en}`, text: SAY[key]!(mods[key]!), mods }); };
    for (let i = 0; i < v.trunk; i++) {
      const t = i / (v.trunk - 1), a = (v.from + v.span * (t + (i && i < v.trunk - 1 ? r.range(-0.018, 0.018) : 0))) * D2R, R = RING + 0.95 * Math.sin(t * v.trunk * 0.9 + phase) + r.range(-0.3, 0.3), x = Math.cos(a) * R, y = Math.sin(a) * R, w = (k: number) => 0.185 * (1 - 0.62 * k);
      // Every fourth knot is one of the vessel's great ones; the first of them is where it starts.
      const big = i % 4 === 0 ? v.majors[major] : undefined; let k: Knot;
      if (big) { major++; k = put({ id: `${arm}.m${major}`, x, y, major: true, art: -1, arm, zh: `黄河道·${big[0]}`, en: big[1], text: big[2], mods: big[3], root: !i }); } else { k = point(x, y); k.root = !i; }
      if (i) tie(line[i - 1]!, k, 'vein', w((i - 1) / v.trunk), w(t)); line.push(k);
    }
    return { v, line, point, left: () => names.length - nth };
  });
  // Techniques: a gate knot on a side branch, the slip beyond it, and a small circuit behind the slip.
  TECHS.forEach((t, art) => {
    const base = trunks[t.arm]!.line[t.at]!, a = Math.atan2(base.y, base.x) + (t.arm === 0 ? 0.05 : -0.04), R = Math.hypot(base.x, base.y), s = t.out ? 1 : -1, R1 = R + s * 2.5, gx = Math.cos(a) * R1, gy = Math.sin(a) * R1, side = ((gx < 0) === t.out ? 1 : -1) as 1 | -1;
    const label = (e: Tech['gate']) => ({ zh: `${t.zh}·${e[0]}`, en: `${t.en}: ${e[1]}`, text: e[2], mods: e[3] }), gate = put({ id: `${art}g`, x: gx, y: gy, major: true, art, arm: t.arm, ...label(t.gate) }); tie(base, gate, 'vein', 0.11, 0.05);
    const x = gx - side * 1.95, y = gy + (gy > 0 === t.out ? 0.9 : -0.9) + (t.lift ?? 0); arts.push({ zh: t.zh, en: t.en, x, y, side, gate: gate.id });
    const made: Knot[] = [], shape = SHAPES[t.shape], key = Object.keys(t.small)[0] as keyof Mods; shape.forEach(([c, row, from], i) => {
      const last = i === shape.length - 1, n = put({ id: `${art}c${i}`, x: x - side * (1.25 + c * CELL), y: y + row * CELL, major: last, art, arm: t.arm, cost: last ? 2 : 1, ...(last ? label(t.end) : { zh: `${t.zh}·${'一二三四'[i]}`, en: `${t.en}, part ${i + 1}`, text: SAY[key]!(t.small[key]!), mods: t.small }) });
      if (from < 0) { gate.links.push(n.id); n.links.push(gate.id); } else tie(made[from]!, n, 'wire', 0.02, 0.02, row !== shape[from]![1] ? 1 : 0); made.push(n);
    });
  });
  // What is left of each vessel's points hangs off the trunk on twigs of one or two.
  for (const { line, point, left } of trunks) for (let tries = 0; left() > 0 && tries < 4000; tries++) {
    const base = line[1 + Math.floor(r.next() * (line.length - 1))]!, a = Math.atan2(base.y, base.x), s = r.sign(), out = a + (s > 0 ? 0 : Math.PI) - r.range(0.35, 1.1) * s, l = r.range(1.5, 2.1), x = base.x + Math.cos(out) * l, y = base.y + Math.sin(out) * l, off = (px: number, py: number) => arts.every((q) => Math.abs(px - q.x) > 1.25 || Math.abs(py - q.y) > 5.1) && Math.abs(Math.hypot(px, py) - RING) < 3.4;
    if (!clear(x, y, 1.35) || !off(x, y)) continue; const k = point(x, y); tie(base, k, 'vein', 0.10, 0.05);
    if (left() > 0 && r.next() < 0.6) { const b = out + r.range(-0.7, 0.7), m = r.range(1.3, 1.8), x2 = x + Math.cos(b) * m, y2 = y + Math.sin(b) * m; if (clear(x2, y2, 1.3) && off(x2, y2)) tie(k, point(x2, y2), 'vein', 0.055, 0.03); }
  }
  return { knots, links, arts, by, trunks: trunks.map((t) => t.line) };
}
export const TREE = grow();
export const ARTS = TREE.arts;
export const knot = (id: string) => TREE.by.get(id);
/** Shards given for a breakthrough, for the duel, and to somebody who has never opened a knot. */
export const SHARDS = { rite: 2, duel: 4, gift: 3 } as const;

const KEY = 'against-heaven.meridians';
interface Saved { open: string[]; shards: number; presets: (string[] | null)[]; last: string }
export interface ArtsView { open: readonly string[]; shards: number; presets: readonly (readonly string[] | null)[] }

/** Which knots are open, what is left to spend, and the browser's copy of both. */
export class Arts {
  readonly tree = TREE; open = new Set<string>(); shards: number = SHARDS.gift; presets: (string[] | null)[] = [null, null, null]; private last = ''; private given = new Set<string>(); /** Off for staged scenes and the autopilot, which must neither read nor change what the player has. */ keep: boolean;
  constructor(keep: boolean) { this.keep = keep; if (keep) this.load(); this.tell(); }
  private load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null; if (!s) return; const known = (a: unknown) => (Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string' && TREE.by.has(x)) : []);
      this.open = new Set(known(s.open)); this.shards = clamp(Math.floor(Number(s.shards) || 0), 0, 9999); this.presets = [0, 1, 2].map((i) => { const p = s.presets?.[i]; return p ? known(p) : null; }); this.last = typeof s.last === 'string' ? s.last : '';
    } catch { /* storage may be blocked or hold something else: start afresh */ }
  }
  private save() { if (this.keep) try { localStorage.setItem(KEY, JSON.stringify({ open: [...this.open], shards: this.shards, presets: this.presets, last: this.last } satisfies Saved)); } catch { /* private windows may refuse; the tree then lasts until the page closes */ } }
  private tell() { ui.set({ arts: { open: [...this.open], shards: this.shards, presets: [...this.presets] } }); }
  private done() { this.save(); this.tell(); }
  /** Next to something open, or the head of a vessel. */
  reach(k: Knot) { return k.root || k.links.some((l) => this.open.has(l)); }
  can(k: Knot) { return !this.open.has(k.id) && this.reach(k) && this.shards >= k.cost; }
  unlock(id: string) { const k = knot(id); if (!k || !this.can(k)) return false; this.open.add(id); this.shards -= k.cost; this.done(); return true; }
  gain(n: number) { this.shards += n; ui.note('悟性', `${n} insight shards for the meridian tree`, '#b9c4ff'); this.done(); }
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
