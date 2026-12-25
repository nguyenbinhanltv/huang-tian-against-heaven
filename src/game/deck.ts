import { STEPS, type EnemyKind } from './tuning';
import { Rng } from './util';

/** What each of them is worth when a wave is dealt. */
export const WORTH = { spear: 1, caster: 1.5, bearer: 2, captain: 3.5 } as const;
type Dealt = keyof typeof WORTH;
/** `far`: the climb from which on it may be dealt. */
interface Hand { who: readonly Dealt[]; far?: number }
const NAME = { s: 'spear', c: 'caster', b: 'bearer', k: 'captain' } as const, H = (s: string, far?: number): Hand => ({ who: [...s].map((c) => NAME[c as keyof typeof NAME]), far });
/** Every company the host may send. Six is the most: one of the group before may still stand, and the grass makes way for seven. */
export const HANDS: readonly Hand[] = ['sss', 'ssc', 'ssss', 'scc', 'sssc', 'ccc', 'sscc', 'ssssc', 'sssss', 'sccc', 'ssscc', 'ssssss', 'sssscc', 'bss', 'bsc', 'bsss', 'bbs', 'bssc', 'bscc', 'bbss', 'bssss', 'kss', 'ksc', 'kbs', 'kbc', 'kbss', 'kbsc', 'kcc', 'ksss', 'kssc', 'kscc', 'kssss', 'ksssc', 'bccc', 'sssccc', 'bsccc'].map((s) => H(s)).concat([H('ksscc', 3), H('kk', 3), H('kks', 3), H('kkss', 4), H('kkc', 4)]);
export const worth = (who: readonly EnemyKind[]) => who.reduce((a, k) => a + (WORTH[k as Dealt] ?? 0), 0);
const count = (who: readonly EnemyKind[], k: EnemyKind) => who.filter((x) => x === k).length;
/** How much more than on the first climb a group may be worth, and how much less than that it may be. */
export const DECK = { more: 0.8, most: 3.2, under: 1.3, over: 0.25, /** So many companies it does not send again at once. */ recall: 4, /** After so many without a shieldbearer the next brings one. */ shields: 5, /** And after so many without three envoys, who can call a row of lights. */ choirs: 3 };

/** [ours] What the host sends. The first climb is always the same, so that it can be learnt; from the second on every group is dealt: as strong as its place in the climb asks for, and none of the last few companies again. It has dice of its own. */
export class Deck {
  private rnd = new Rng(9); /** The last few it sent. */ private sent: string[] = []; private bare = 0; private mute = 0;
  seed(n: number) { this.rnd.seed((n ^ 0x3dec) >>> 0); this.sent.length = this.bare = this.mute = 0; }
  /** `line`: which group falls in for the drill, and so needs spears. A group that had a captain keeps one. */
  deal(groups: readonly EnemyKind[][], line: number, cycle: number): EnemyKind[][] {
    if (cycle < 2) return groups.map((g) => [...g]);
    return groups.map((g, i) => {
      const to = worth(g) + Math.min(DECK.most, (cycle - 1) * DECK.more), led = g.includes('captain'), fit = HANDS.filter((h) => (h.far ?? 2) <= cycle && h.who.includes('captain') === led && (i !== line || count(h.who, 'spear') >= 2) && !this.sent.includes(h.who.join())), near = fit.filter((h) => { const w = worth(h.who); return w >= to - DECK.under && w <= to + DECK.over; });
      const choir = (h: Hand) => count(h.who, 'caster') >= STEPS.count; let due = near; for (const [now, is] of [[this.mute >= DECK.choirs, choir], [this.bare >= DECK.shields, (h: Hand) => h.who.includes('bearer')]] as const) { const some = now ? due.filter(is) : []; if (some.length) due = some; } const from = due.length ? due : [fit.reduce((a, h) => (Math.abs(worth(h.who) - to) < Math.abs(worth(a.who) - to) ? h : a))], h = from[Math.floor(this.rnd.next() * from.length)]!; this.bare = h.who.includes('bearer') ? 0 : this.bare + 1; this.mute = choir(h) ? 0 : this.mute + 1; this.sent.push(h.who.join()); if (this.sent.length > DECK.recall) this.sent.shift(); return [...h.who];
    });
  }
}
