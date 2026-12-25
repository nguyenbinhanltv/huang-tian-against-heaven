import { useState, type CSSProperties } from 'react';
import type { Game } from '../game/Game';
import { RECIPES, SEALS, read, written } from '../game/book';
import { named } from '../game/keys';
import { useUi, useWords } from '../game/store';
import { ELEMENTS, FUSIONS, type Element } from '../game/tuning';
import { Glyph } from './Glyph';

/** Where the middle of row `i` of `n` lies, in hundredths. */
const row = (i: number, n: number) => ((i + 0.5) / n) * 100;
/** [ours] The Book of Seals: a tree of all the chains of three, one branch at a time. A seal glows if a chain he has already let go runs through it; the leaf says what its last seal does, and one of them he may carry as his own. */
export function Book({ game }: { game: Game }) {
  const { arts, touch } = useUi(), W = useWords(), B = W.book, known = new Set(arts.book), [way, setWay] = useState<Element[]>(() => read(arts.own || arts.book[0] || 'talisman>blade>thunder')), key = written(way), got = known.has(key), mine = arts.own === key;
  const cols = [0, 1, 2].map((i) => SEALS.filter((e) => !i || e !== way[i - 1])), name = (a: Element, b: Element) => { const f = FUSIONS[`${a}>${b}`]; return f ? W.fusions[f] : ''; };
  /** Another seal here may forbid the one after it. */
  const pick = (i: number, e: Element) => { const w = [...way]; w[i] = e; for (let k = i + 1; k < 3; k++) if (w[k] === w[k - 1]) w[k] = SEALS.find((s) => s !== w[k - 1] && (k === 2 || s !== w[k + 1]))!; setWay(w); game.sound.play('ui'); };
  return (
    <aside className="sheet sealbook"><h3>{B.title}<small>{B.found(arts.book.length, RECIPES.size)}</small></h3><p>{B.lead}</p>
      <div className="sktwigs"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>{[0, 1].map((i) => cols[i + 1]!.map((e, n) => { const y = row(cols[i]!.indexOf(way[i]!), cols[i]!.length), z = row(n, 3), x = i ? 55.5 : 13.5, to = x + 31; return <path key={i + e} className={e === way[i + 1] ? 'on' : ''} d={`M${x} ${y}C${x + 15} ${y} ${to - 15} ${z} ${to} ${z}`} />; }))}</svg>
        {cols.map((c, i) => <div key={i}>{c.map((e) => { const to = written([...way.slice(0, i), e]), lit = arts.book.some((k) => k === to || k.startsWith(to + '>')); return <button key={e} className={(e === way[i] ? 'on' : '') + (lit ? ' lit' : '')} aria-pressed={e === way[i]} aria-label={W.elements[e]} style={{ '--c': ELEMENTS[e].color } as CSSProperties} onClick={() => pick(i, e)}><Glyph g={e} /></button>; })}</div>)}
      </div>
      <div className={'skleaf' + (got ? ' got' : '')} aria-live="polite"><h4>{[name(way[0]!, way[1]!), name(way[1]!, way[2]!)].filter(Boolean).join(' · ') || way.map((e) => W.elements[e]).join(' · ')}</h4>{got ? <p><b>{B.closes[way[2]!].name}</b> {B.closes[way[2]!].text}</p> : <p>{B.unknown}</p>}
        <button disabled={!got} aria-pressed={mine} onClick={() => { game.arts.carry(mine ? '' : key); game.sound.play(mine ? 'ui' : 'forge'); }}>{mine ? B.carried : B.carry}</button>{mine && <p className="skhow">{touch ? B.howTouch : named(B.how, W)}</p>}</div>
    </aside>);
}
