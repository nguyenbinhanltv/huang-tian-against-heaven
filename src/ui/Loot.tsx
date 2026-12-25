import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Game } from '../game/Game';
import { EMBLEM, TIERS, effects, tale, type Haul, type Item } from '../game/loot';
import { useUi, useWords } from '../game/store';
import { Tip } from './Keys';

const GRACE = 380, css = (v: Record<string, string | number>) => v as CSSProperties;
/** One picture out of trove.webp. */
export const Trove = ({ cell }: { cell: number }) => cell >= EMBLEM ? <i className="trove slot" style={css({ '--x': cell - EMBLEM })} /> : <i className="trove" style={css({ '--x': cell % 5, '--y': Math.floor(cell / 5) })} />;
/** Bands of key-pattern spirals carved round the slot. */
const spiral = (r: number, n: number, s: number, turn: number) => Array.from({ length: n }, (_, i) => <path key={i} transform={`rotate(${(i / n) * 360 + turn}) translate(0 ${-r}) scale(${i % 2 ? -s : s} ${s})`} d="M-5 5 V-5 H5 V3 H-2 V-2 H2 V.6 M-5 5 H7" />);
const CARVED = <svg className="carved" viewBox="-100 -100 200 200" aria-hidden><circle r="58" /><circle r="62" /><circle r="83" /><circle r="93" />{spiral(72.5, 26, 1.02, 0)}{spiral(88, 52, 0.36, 3)}</svg>;

function Count({ n }: { n: number }) {
  const at = useRef<HTMLElement>(null);
  useEffect(() => { let raf = 0; const t0 = performance.now(), f = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0 - 260) / 620)); if (at.current) at.current.textContent = String(Math.round(n * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(f); }; f(t0); raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf); }, [n]);
  return <b ref={at} aria-label={String(n)} />;
}
function Card({ it, rows, gone, late, end }: { it: Item; rows: ReturnType<typeof effects>; gone?: boolean; late?: boolean; end?: () => void }) {
  const W = useWords(), { name, text, lore } = tale(it, W);
  return (
    <article className={'find' + (gone ? ' burnt' : late ? ' late' : '')} style={css({ '--c': TIERS[it.tier].color })} aria-hidden={gone} onAnimationEnd={(e) => { if (gone && e.target === e.currentTarget) end?.(); }}>
      <div className="orb"><Trove cell={it.cell} /></div><h3>{name}</h3><p className="grade">{W.tiers[it.tier]}</p><i className="scroll" />
      <p>{text}</p>{rows.length > 0 && <ul>{rows.map(([k, a, b]) => <li key={k}><span>{k}</span><em>{a} → <strong>{b}</strong></em></li>)}</ul>}<p className="lore">{lore}</p>
    </article>);
}
const left = (h: Haul) => [...(h.stones ? [-1] : []), ...h.items.flatMap((x, i) => (x ? [i] : []))];
/** [ref] storage-ring, 170.2 to 174.4 s: a black column pours down the middle of the frame with the ring at its head, loose stones in a carved slot and the rest in rows of three; the chosen thing is told of on a torn panel beside it. */
export function Loot({ game }: { game: Game }) {
  const { phase, haul, stones } = useUi(), W = useWords(), T = W.loot, open = phase === 'loot', [shown, setShown] = useState<Haul | null>(null), [at, setAt] = useState(0), [ash, setAsh] = useState<Item | null>(null), born = useRef(0), peek = useRef(false), box = useRef<HTMLElement>(null);
  const h = open ? haul : shown, rest = h ? left(h) : [], now = rest.includes(at) ? at : (rest.find((i) => i > at) ?? rest[rest.length - 1] ?? 0), it = h && now >= 0 ? h.items[now] : null;
  useEffect(() => { if (open) { born.current = performance.now(); setAsh(null); setAt(haul?.items.findIndex(Boolean) ?? 0); box.current?.focus(); } }, [open]);
  useEffect(() => { if (open) setShown(haul); }, [open, haul]);
  // An emptied ring closes itself once the last of it has burned away.
  const bare = open && rest.length === 0; useEffect(() => { if (!bare) return; const t = setTimeout(() => game.closeLoot(), 620); return () => clearTimeout(t); }, [bare, game]);
  const ready = () => open && performance.now() - born.current > GRACE, take = (i: number) => { if (!ready()) return; setAt(i); setAsh(i >= 0 ? (haul?.items[i] ?? null) : null); game.takeLoot(i); }, all = () => { if (!ready()) return; setAsh(it ?? null); game.takeAll(); };
  const go = (d: number) => { const k = rest.indexOf(now); if (Math.abs(d) === 1) setAt(rest[(k + d + rest.length) % rest.length] ?? now); else { const to = now < 0 ? (d > 0 ? 1 : now) : now + d; setAt(rest.includes(to) ? to : to < 0 && rest[0] === -1 ? -1 : (rest.filter((i) => (d > 0 ? i > now : i < now)).sort((a, b) => Math.abs(a - to) - Math.abs(b - to))[0] ?? now)); } };
  useEffect(() => {
    if (!open) return; const f = (e: KeyboardEvent) => {
      if (e.repeat) return; const d = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, ArrowUp: -3, KeyW: -3, ArrowDown: 3, KeyS: 3 }[e.code];
      if (d) go(d); else if (e.code === 'KeyF' || (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement))) take(now); else if (e.code === 'KeyR') all(); else if (e.code === 'KeyX') { if (ready()) game.closeLoot(); } else return; e.preventDefault();
    }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  });
  if (!h) return null; const ring = W.rings[h.ring], spot = (i: number) => ({ onPointerDown: (e: React.PointerEvent) => { peek.current = e.pointerType !== 'mouse' && i !== now; }, onPointerEnter: () => setAt(i), onFocus: () => setAt(i), onClick: () => { if (peek.current) { peek.current = false; setAt(i); } else take(i); } });
  return (
    <section ref={box} className={'loot' + (open ? '' : ' out')} role="dialog" aria-label={T.title(ring)} tabIndex={-1} onAnimationEnd={(e) => { if (!open && e.animationName === 'unveil') setShown(null); }}>
      <div className="shaft" />
      <header><i className="beam" /><Trove cell={h.cell} /><h2>{ring}<em>{T.ring(W.tiers[h.tier])}</em></h2></header>
      <div className="well">{CARVED}<button className={now === -1 && rest.length ? 'lit' : ''} disabled={!h.stones} aria-label={T.loose(h.stones)} {...spot(-1)}>{h.stones > 0 && <Trove cell={0} />}<i className="comet" /></button></div>
      <p className="tally">{h.stones > 0 && <><Count n={h.stones} /><small>{T.stones}</small></>}</p>
      <div className="cells">{h.items.map((x, i) => x ? <button key={i + x.id} className={i === now ? 'lit' : ''} style={css({ '--c': TIERS[x.tier].color, '--i': i })} aria-label={W.aloud(tale(x, W).name, tale(x, W).text)} {...spot(i)}><Trove cell={x.cell} /><i className="scroll" /><i className="comet" /></button> : <span key={i} />)}</div>
      {it && <Card key={it.id} it={it} rows={open ? effects(it.id, game) : []} late={!!ash} />}{ash && <Card key={'ash' + ash.id} it={ash} rows={[]} gone end={() => setAsh(null)} />}
      <div className="acts"><button onClick={() => take(now)}><Tip k="F" n={0} /><span>{T.take}</span></button><button onClick={all}><Tip k="R" n={3} /><span>{T.all}</span></button><button onClick={() => { if (ready()) game.closeLoot(); }}><Tip k="X" n={1} /><span>{T.leave}</span></button><p>{T.carry(stones)}</p></div>
    </section>);
}
