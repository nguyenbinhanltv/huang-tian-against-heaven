import { useEffect, useRef, useState } from 'react';
import type { Game } from '../game/Game';
import { HOST, LINES } from '../game/parley';
import { useUi } from '../game/store';

/** [ref 205.2 to 208.2 s] Four to five characters every tenth of a second. */
export const PACE = 45, STAMP = 340;
/** Feathered edge of the ink the words stand in, as drawn by a loaded brush. */
const BLOT = 'polygon(.6% 9%, 3% 2%, 9% 5%, 20% 0, 34% 4%, 52% 1%, 68% 4%, 83% 0, 93% 4%, 98% 1%, 100% 12%, 98.4% 30%, 99.6% 48%, 98.2% 66%, 99.8% 86%, 96% 97%, 86% 95%, 71% 100%, 55% 96%, 38% 99%, 22% 95%, 11% 99%, 3% 96%, .2% 84%, 1.8% 64%, 0 47%, 1.6% 28%)';

/** [ref 207.4 s] Red ink marbled through the bar of a hostile answer: contour lines of smooth noise. */
const MARBLE = <svg className="marble" aria-hidden><filter id="marble" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".011 .034" numOctaves={2} seed={8} /><feColorMatrix values="0 0 0 0 .80  0 0 0 0 .23  0 0 0 0 .19  1.5 0 0 0 -.25" /><feComponentTransfer><feFuncA type="table" tableValues=".25 .9 .2 1 .15 1 .2 .95 .1 1 .2 .9 .15 1 .2 .9 .2 1 .15 .9 .2 1 .3" /></feComponentTransfer></filter><rect width="100%" height="100%" filter="url(#marble)" /></svg>;

export function Parley({ game }: { game: Game }) {
  const { phase, talk } = useUi(), on = phase === 'talk' && !!talk, line = on ? LINES[talk]! : null, [ready, setReady] = useState(''), [at, setAt] = useState(0), [struck, setStruck] = useState(-1), words = useRef<HTMLParagraphElement>(null), hurry = useRef(false), done = ready === talk && on, n = line?.replies?.length ?? 0;
  // The words are written straight into the page; React hears of it once, when the last one is down.
  useEffect(() => {
    if (!line) { setReady(''); return; } const all = line.zh; let raf = 0; const t0 = performance.now(); hurry.current = false; setAt(0); setStruck(-1); if (words.current) words.current.textContent = '';
    const f = (t: number) => { const k = hurry.current ? all.length : Math.min(all.length, Math.max(0, Math.floor(((t - t0 - 160) / 1000) * PACE))); if (words.current && words.current.textContent!.length !== k) words.current.textContent = all.slice(0, k); if (k < all.length) raf = requestAnimationFrame(f); else setReady(talk); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [talk, line]);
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
    <section className={'talk' + (line.grave || line.end ? ' grave' : '')} role="dialog" aria-label={HOST.en} onClick={next}>
      <div className="speech" key={talk}><i className="blot" style={{ clipPath: BLOT }} /><h2><span lang="zh">{HOST.zh}</span>{HOST.en}</h2><q aria-hidden>“</q><q aria-hidden>”</q><p ref={words} lang="zh" aria-hidden /><small className={done ? 'on' : ''}>{line.en}</small>
        <button className="off" aria-label="Walk away" onClick={(e) => { e.stopPropagation(); game.parley.leave(); }}><kbd>X</kbd></button>{!n && <span className={'more' + (done ? ' on' : '')} aria-hidden><i /><i /><i /><b /></span>}</div>
      {n > 0 && <div className={'replies' + (done ? ' on' : '')}>{line.replies!.map((r, i) => done
        ? <button key={i} className={(i === at ? 'at ' : '') + (r.bite ? 'bite ' : '') + (struck === i ? 'struck' : struck >= 0 ? 'lost' : '')} style={{ animationDelay: `${i * 0.07}s` }} onPointerEnter={() => { if (struck < 0) setAt(i); }} onClick={(e) => { e.stopPropagation(); say(i); }}><i className="stroke">{r.bite && MARBLE}</i><q aria-hidden>“</q><span lang="zh">{r.zh}</span><small>{r.en}</small><q aria-hidden>”</q><kbd>F</kbd></button>
        : <span key={i} className="dots" aria-hidden><i /><i /><i /></span>)}</div>}
    </section>);
}
