import { useEffect, useRef, useState } from 'react';
import type { Game } from '../game/Game';
import { LINES } from '../game/parley';
import { useUi, useWords } from '../game/store';
import { Tip } from './Keys';

const STAMP = 340;
/** Feathered edge of the ink the words stand in, as drawn by a loaded brush. */
const BLOT = 'polygon(.6% 9%, 3% 2%, 9% 5%, 20% 0, 34% 4%, 52% 1%, 68% 4%, 83% 0, 93% 4%, 98% 1%, 100% 12%, 98.4% 30%, 99.6% 48%, 98.2% 66%, 99.8% 86%, 96% 97%, 86% 95%, 71% 100%, 55% 96%, 38% 99%, 22% 95%, 11% 99%, 3% 96%, .2% 84%, 1.8% 64%, 0 47%, 1.6% 28%)';

/** [ref 207.4 s] Red ink marbled through the bar of a hostile answer: contour lines of smooth noise. */
const MARBLE = <svg className="marble" aria-hidden><filter id="marble" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".011 .034" numOctaves={2} seed={8} /><feColorMatrix values="0 0 0 0 .80  0 0 0 0 .23  0 0 0 0 .19  1.5 0 0 0 -.25" /><feComponentTransfer><feFuncA type="table" tableValues=".25 .9 .2 1 .15 1 .2 .95 .1 1 .2 .9 .15 1 .2 .9 .2 1 .15 .9 .2 1 .3" /></feComponentTransfer></filter><rect width="100%" height="100%" filter="url(#marble)" /></svg>;

export function Parley({ game }: { game: Game }) {
  const { phase, talk } = useUi(), { parley: T } = useWords(), on = phase === 'talk' && !!talk, line = on ? LINES[talk] : null, all = on ? T.lines[talk] : '', [ready, setReady] = useState(''), [at, setAt] = useState(0), [struck, setStruck] = useState(-1), ink = useRef<HTMLSpanElement>(null), rest = useRef<HTMLElement>(null), hurry = useRef(false), told = useRef(''), done = ready === talk && on, n = line?.replies?.length ?? 0;
  // The words are written straight into the page; React hears of it once, when the last one is down.
  useEffect(() => {
    if (!all) { setReady(''); told.current = ''; return; } let raf = 0; const t0 = performance.now(), again = (hurry.current = told.current === talk); /* the same line in another language is not spoken twice */ if (!again) { setAt(0); setStruck(-1); } let shown = -1;
    const show = (k: number) => { if (k === shown || !ink.current || !rest.current) return; shown = k; ink.current.textContent = all.slice(0, k); rest.current.textContent = all.slice(k); }; show(again ? all.length : 0); // what is still to come already takes its room, so nothing moves while it is written
    const f = (t: number) => { const k = hurry.current ? all.length : Math.min(all.length, Math.max(0, Math.floor(((t - t0 - 160) / 1000) * T.pace))); show(k); if (k < all.length) raf = requestAnimationFrame(f); else setReady((told.current = talk)); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [talk, all, T.pace]);
  const next = () => { if (!done) hurry.current = true; else if (!n) game.parley.answer(-1); }, say = (i: number) => { if (!done || struck >= 0 || i >= n) return; setAt(i); setStruck(i); game.sound.play(line!.replies![i]!.bite ? 'draw' : 'ui'); };
  useEffect(() => { if (struck < 0) return; const t = setTimeout(() => game.parley.answer(struck), STAMP); return () => clearTimeout(t); }, [struck, game]);
  useEffect(() => {
    if (!on) return; const f = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; const c = e.code, go = c === 'ArrowDown' || c === 'KeyS' ? 1 : c === 'ArrowUp' || c === 'KeyW' ? -1 : 0, pick = c === 'Digit1' ? 0 : c === 'Digit2' ? 1 : -1;
      if (go) { if (done && n && struck < 0) setAt((at + go + n) % n); } else if (pick >= 0) say(pick); else if (c === 'KeyF' || c === 'Enter' || c === 'Space' || c === 'KeyE') { if (done && n) say(at); else next(); } else if (c === 'KeyX' || c === 'Escape') game.parley.leave(); else return; e.preventDefault(); e.stopImmediatePropagation();
    }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true);
  });
  if (!line) return null;
  return (
    <section className={'talk' + (line.grave || line.end ? ' grave' : '')} role="dialog" aria-label={T.host} onClick={next}>
      <div className="speech" key={talk}><i className="blot" style={{ clipPath: BLOT }} /><h2>{T.host}</h2><q aria-hidden>“</q><q aria-hidden>”</q><p aria-hidden><span ref={ink} /><s ref={rest} /></p><span className="unseen">{all}</span>
        <button className="off" aria-label={T.leave} onClick={(e) => { e.stopPropagation(); game.parley.leave(); }}><Tip k="X" n={1} /></button>{!n && <span className={'more' + (done ? ' on' : '')} aria-hidden><i /><i /><i /><b /></span>}</div>
      {n > 0 && <div className={'replies' + (done ? ' on' : '')}>{line.replies!.map((r, i) => done
        ? <button key={i} className={(i === at ? 'at ' : '') + (r.bite ? 'bite ' : '') + (struck === i ? 'struck' : struck >= 0 ? 'lost' : '')} style={{ animationDelay: `${i * 0.07}s` }} onPointerEnter={() => { if (struck < 0) setAt(i); }} onClick={(e) => { e.stopPropagation(); say(i); }}><i className="stroke">{r.bite && MARBLE}</i><q aria-hidden>“</q><span>{T.replies[r.id]}</span><q aria-hidden>”</q><Tip k="F" n={0} /></button>
        : <span key={i} className="dots" aria-hidden><i /><i /><i /></span>)}</div>}
    </section>);
}
