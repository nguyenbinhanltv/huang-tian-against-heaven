import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { PICTURES } from './pictures';
import type { Game } from '../game/Game';
import type { Glyph as Sign } from '../i18n';
import { ui, useUi, useWords } from '../game/store';
import { ELEMENTS } from '../game/tuning';
import { hard, type RoadId } from '../game/roads';
import { gains, type Card, type CardId } from '../game/upgrades';
import { Glyph, STAR } from './Glyph';
import { Tip } from './Keys';
import { Trove } from './Loot';

const PLAIN = '#b9b6ea', GRACE = 420, css = (v: Record<string, string | number>) => v as CSSProperties;
/** What stands on the scroll beside a slip that belongs to no element, where a name cannot lend its first character. */
const SIGN: Partial<Record<CardId, Sign>> = { edge: 'attack', haste: 'attack', leech: 'attack', step: 'dash', mirror: 'parry', return: 'parry', sutra: 'release', flow: 'release', body: 'core', gather: 'core' };
/** [ref] inheritance, 188.5 to 190.3 s: a book of bamboo slips unrolls to the left of an ink panel. Four slips to a choice, read right to left. */
export function Inherit({ game }: { game: Game }) {
  const { phase, cards: offered, stones, lang } = useUi(), W = useWords(), T = W.draft, open = phase === 'draft' && offered.length > 0, [shown, setShown] = useState<Card[]>([]), [at, setAt] = useState(0), born = useRef(0), peek = useRef(false);
  const cards = open ? offered : shown, facts = useMemo(() => cards.map((c) => ({ rows: gains(c.id, game.mods), held: ui.get().taken.filter((t) => t.id === c.id).length })), [cards, lang]);
  useEffect(() => { if (open) { setShown(offered); setAt(0); born.current = performance.now(); } }, [open, offered]);
  // The number keys, the mouse and Enter are busy in a fight, so the first moments ignore them.
  const take = (i: number) => { const c = cards[i]; if (open && c && performance.now() - born.current > GRACE) game.pickCard(c); };
  const cost = game.redrawCost, again = () => { if (open && performance.now() - born.current > GRACE) game.redraw(); };
  useEffect(() => {
    if (!open) return; const f = (e: KeyboardEvent) => {
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code), d = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code];
      if (i >= 0) take(i); else if (d) setAt((v) => (v + d + cards.length) % cards.length); else if (e.code === 'Enter') take(at); else if (e.code === 'KeyR' && !e.repeat) again(); else return; e.preventDefault();
    }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  });
  const c = cards[Math.min(at, cards.length - 1)]; if (!c) return null;
  const { rows, held } = facts[cards.indexOf(c)]!, el = c.el ? ELEMENTS[c.el] : null, n = cards.length, { name, text } = W.cards[c.id];
  return (
    <section className={'draft' + (open ? '' : ' out')} role="dialog" aria-label={T.title} onAnimationEnd={(e) => { if (!open && e.animationName === 'unveil') setShown([]); }}>
      <h2>{T.title}</h2>
      <div className="book">
        {cards.map((k, s) => { const own = W.cards[k.id], text = [own.name, ...own.verse]; return (
          <button key={k.id} className={s === at ? 'lit' : ''} aria-label={W.aloud(String(s + 1), own.name, own.text)} onPointerDown={(e) => { peek.current = e.pointerType !== 'mouse' && s !== at; }} onPointerEnter={() => setAt(s)} onFocus={() => setAt(s)} onClick={() => { if (peek.current) peek.current = false; else take(s); }}>
            {[0, 1, 2, 3].map((j) => <i key={j} className={`slip s${j}`} style={css({ '--i': (n - 1 - s) * 4 + j, '--v': (s * 3 + j * 2 + s) % 4 })}>{j < 3 && <b>{text[j]}</b>}{j === 0 && <Tip k={String(s + 1)} />}</i>)}
          </button>); })}
      </div>
      <button className="redraw" disabled={stones < cost} onClick={again}><Tip k="R" n={3} />{T.redraw}<Trove cell={0} />{cost}<small>{T.carry(stones)}</small></button>
      <article className="ink" style={css({ '--c': el?.color ?? PLAIN })} aria-live="polite">
        <div className="relic"><img src={PICTURES.scroll} alt="" /><span>{W.signs && !c.el ? name[0] : <Glyph g={c.el ?? SIGN[c.id] ?? 'release'} />}</span></div>
        <h3>{name}</h3><p className="src">{T.seal && <i>{T.seal}</i>}{held ? T.held(held, c.max) : c.max > 1 ? T.stacks(c.max) : T.once}</p>
        <p>{text}</p><ul>{rows.map(([k, a, b]) => <li key={k}><span>{k}</span><em>{a} → <strong>{b}</strong></em></li>)}</ul>
        <small className="how">{T.how(n)}</small><small className="tap">{T.tap}</small>
      </article>
    </section>);
}
/** [ours] Two slips for two roads, on the same book as an inheritance: what waits down each, and what it brings. */
export function Roads({ game }: { game: Game }) {
  const { phase, roads } = useUi(), W = useWords(), T = W.roads, open = phase === 'draft' && roads.length > 0, [shown, setShown] = useState<readonly RoadId[]>([]), [at, setAt] = useState(0), born = useRef(0), peek = useRef(false), list = open ? roads : shown;
  useEffect(() => { if (open) { setShown(roads); setAt(0); born.current = performance.now(); } }, [open, roads]);
  const take = (i: number) => { const r = list[i]; if (open && r && performance.now() - born.current > GRACE) game.takeRoad(r); };
  useEffect(() => {
    if (!open) return; const f = (e: KeyboardEvent) => { const i = ['Digit1', 'Digit2'].indexOf(e.code), d = /^(Arrow(Left|Right)|Key[AD])$/.test(e.code); if (i >= 0) take(i); else if (d) setAt((v) => (v + 1) % list.length); else if (e.code === 'Enter') take(at); else return; e.preventDefault(); };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  });
  const r = list[Math.min(at, list.length - 1)]; if (!r) return null; const { name, risk, gift } = T[r], n = list.length;
  return (
    <section className={'draft fork' + (open ? '' : ' out')} role="dialog" aria-label={T.title} onAnimationEnd={(e) => { if (!open && e.animationName === 'unveil') setShown([]); }}>
      <h2>{T.title}</h2>
      <div className="book">{list.map((k, s) => { const own = T[k], text = [own.name, ...own.verse]; return (
        <button key={k} className={s === at ? 'lit' : ''} aria-label={W.aloud(String(s + 1), own.name, `${own.risk} ${own.gift}`)} onPointerDown={(e) => { peek.current = e.pointerType !== 'mouse' && s !== at; }} onPointerEnter={() => setAt(s)} onFocus={() => setAt(s)} onClick={() => { if (peek.current) peek.current = false; else take(s); }}>
          {[0, 1, 2, 3].map((j) => <i key={j} className={`slip s${j}`} style={css({ '--i': (n - 1 - s) * 4 + j, '--v': (s * 3 + j * 2 + s) % 4 })}>{j < 3 && <b>{text[j]}</b>}{j === 0 && <Tip k={String(s + 1)} />}</i>)}
        </button>); })}</div>
      <article className="ink" style={css({ '--c': hard(r) ? '#ff8a6a' : '#9fe0c4' })} aria-live="polite">
        <div className="relic"><img src={PICTURES.scroll} alt="" /><span>{W.signs ? name[0] : <Glyph g={hard(r) ? 'attack' : 'collect'} />}</span></div>
        <h3>{name}</h3><p className="src">{hard(r) ? T.hard : T.easy}</p><p>{risk}</p><p className="gift">{gift}</p>
        <small className="how">{T.how}</small><small className="tap">{W.draft.tap}</small>
      </article>
    </section>);
}
/** Ragged edge for the blue ink; shared by the panel and the notes, so it stays mounted. */
export const Flame = () => <svg width="0" height="0" aria-hidden><filter id="ht-flame" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".022 .034" numOctaves="3" seed="4" /><feDisplacementMap in="SourceGraphic" scale="110" xChannelSelector="R" yChannelSelector="G" /></filter><filter id="ht-torn" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".035 .02" numOctaves="4" seed="9" /><feDisplacementMap in="SourceGraphic" scale="34" xChannelSelector="R" yChannelSelector="G" /><feGaussianBlur stdDeviation="1.1" /></filter></svg>;
/** [ref] Gains stack up the right edge, each arriving in a puff of blue ink. The CSS animation ends the note, so there are no timers to clean up. */
export function Notes() {
  const { notes } = useUi(), W = useWords();
  return <ul className="notes" aria-live="polite">{notes.map((n) => { const s = n.say(W), [name, more] = typeof s === 'string' ? [s] : s; return <li key={n.id} style={css({ '--c': n.color, '--wait': `${n.wait}s` })} onAnimationEnd={(e) => { if (e.animationName === 'note') ui.dropNote(n.id); }}><div><small>{W.hud.gained}</small><span>{name}</span>{more && <em>{more}</em>}</div>{n.cell === undefined ? <i>{W.signs ? name[0] : STAR}</i> : <i className="pic"><Trove cell={n.cell} /></i>}</li>; })}</ul>;
}
