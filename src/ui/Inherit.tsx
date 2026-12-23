import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { PICTURES } from './pictures';
import type { Game } from '../game/Game';
import { ui, useUi } from '../game/store';
import { ELEMENTS } from '../game/tuning';
import { gains, type Card } from '../game/upgrades';
import { Trove } from './Loot';

const PLAIN = '#b9b6ea', GRACE = 420, css = (v: Record<string, string | number>) => v as CSSProperties;
/** [ref] inheritance, 188.5 to 190.3 s: a book of bamboo slips unrolls to the left of an ink panel. Four slips to a choice, read right to left. */
export function Inherit({ game }: { game: Game }) {
  const { phase, cards: offered, stones } = useUi(), open = phase === 'draft', [shown, setShown] = useState<Card[]>([]), [at, setAt] = useState(0), born = useRef(0), peek = useRef(false);
  const cards = open ? offered : shown, facts = useMemo(() => cards.map((c) => ({ rows: gains(c.id, game.mods), held: ui.get().taken.filter((t) => t.id === c.id).length })), [cards]);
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
  const { rows, held } = facts[cards.indexOf(c)]!, el = c.el ? ELEMENTS[c.el] : null, n = cards.length;
  return (
    <section className={'draft' + (open ? '' : ' out')} role="dialog" aria-label="Choose one inheritance" onAnimationEnd={(e) => { if (!open && e.animationName === 'unveil') setShown([]); }}>
      <h2><span lang="zh">择一而承</span>Choose one inheritance</h2>
      <div className="book">
        {cards.map((k, s) => { const text = [k.zh, ...k.verse.split(' ')]; return (
          <button key={k.id} className={s === at ? 'lit' : ''} aria-label={`${s + 1}. ${k.en}. ${k.text}`} onPointerDown={(e) => { peek.current = e.pointerType !== 'mouse' && s !== at; }} onPointerEnter={() => setAt(s)} onFocus={() => setAt(s)} onClick={() => { if (peek.current) peek.current = false; else take(s); }}>
            {[0, 1, 2, 3].map((j) => <i key={j} className={`slip s${j}`} style={css({ '--i': (n - 1 - s) * 4 + j, '--v': (s * 3 + j * 2 + s) % 4 })}>{j < 3 ? <b lang="zh">{text[j]}</b> : <b>{k.en}</b>}{j === 0 && <kbd>{s + 1}</kbd>}</i>)}
          </button>); })}
      </div>
      <button className="redraw" disabled={stones < cost} onClick={again}><kbd>R</kbd>Draw other slips<Trove cell={0} />{cost}<small>You carry {stones}</small></button>
      <article className="ink" style={css({ '--c': el?.color ?? PLAIN })} aria-live="polite">
        <div className="relic"><img src={PICTURES.scroll} alt="" /><span lang="zh">{el?.glyph ?? c.zh[0]}</span></div>
        <h3><span lang="zh">{c.zh}</span>{c.en}</h3><p className="src"><i lang="zh">承</i>{held ? `Held ${held} of ${c.max}` : c.max > 1 ? `Stacks ${c.max} times` : 'Taken once'}</p>
        <p>{c.text}</p><ul>{rows.map(([k, a, b]) => <li key={k}><span>{k}</span><em>{a} → <strong>{b}</strong></em></li>)}</ul>
        <small className="how">Click a slip, or press 1 to {n}</small><small className="tap">Tap the slip again to take it</small>
      </article>
    </section>);
}
/** Ragged edge for the blue ink; shared by the panel and the notes, so it stays mounted. */
export const Flame = () => <svg width="0" height="0" aria-hidden><filter id="ht-flame" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".022 .034" numOctaves="3" seed="4" /><feDisplacementMap in="SourceGraphic" scale="110" xChannelSelector="R" yChannelSelector="G" /></filter><filter id="ht-torn" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".035 .02" numOctaves="4" seed="9" /><feDisplacementMap in="SourceGraphic" scale="34" xChannelSelector="R" yChannelSelector="G" /><feGaussianBlur stdDeviation="1.1" /></filter></svg>;
/** [ref] Gains stack up the right edge, each arriving in a puff of blue ink. The CSS animation ends the note, so there are no timers to clean up. */
export function Notes() {
  const { notes } = useUi();
  return <ul className="notes" aria-live="polite">{notes.map((n) => <li key={n.id} style={css({ '--c': n.color, '--wait': `${n.wait}s` })} onAnimationEnd={(e) => { if (e.animationName === 'note') ui.dropNote(n.id); }}><div><small>Gained</small><span lang="zh">{n.zh}</span><em>{n.en}</em></div>{n.cell === undefined ? <i lang="zh">{n.zh[0]}</i> : <i className="pic"><Trove cell={n.cell} /></i>}</li>)}</ul>;
}
