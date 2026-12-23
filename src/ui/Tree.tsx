import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { Game } from '../game/Game';
import { TREE, knot } from '../game/arts';
import { useUi } from '../game/store';

const STAR = <svg className="star" viewBox="0 0 20 20" aria-hidden><path d="M10 0 L12 8 L20 10 L12 12 L10 20 L8 12 L0 10 L8 8 Z" /></svg>;
const CRYSTAL = <svg className="crystal" viewBox="0 0 24 32" aria-hidden><path d="M7 5 L14 0 L20 7 L23 17 L17 29 L10 32 L3 24 L1 13 Z" /><path className="f1" d="M14 0 L12 11 L3 24 L1 13 L7 5 Z" /><path className="f2" d="M12 11 L20 7 L23 17 L17 29 L14 20 Z" /><path className="f3" d="M12 11 L14 20 L10 32 L3 24 Z" /></svg>;
const MOUSE = <svg className="mouse" viewBox="0 0 20 28" aria-hidden><rect x="1.5" y="1.5" width="17" height="25" rx="8.5" /><path d="M10 1.5 V11 H1.5 V10 A8.5 8.5 0 0 1 10 1.5 Z" /></svg>;
const FINGER = <svg className="mouse" viewBox="0 0 20 28" aria-hidden><circle cx="9" cy="8" r="6.5" /><path d="M7 8 Q7 5.5 9 5.5 T11 8 V14 L15.5 15.5 Q17.5 16.5 17 19 L15.5 27 H8 L3.5 19.5 Q3 17.5 5 17.8 L7 19.5 Z" /></svg>;
/** Four arcs round the knot in hand. */
const ARCS = <svg viewBox="-70 -70 140 140" aria-hidden>{[0, 90, 180, 270].map((a) => <path key={a} transform={`rotate(${a})`} d="M 42.4 -42.4 A 60 60 0 0 1 42.4 42.4" pathLength={1} />)}</svg>;

/** [ref 209 to 218 s] The meridian tree. The well itself is drawn by the game; this is what is written over it, and the hands that move it. */
export function Tree({ game }: { game: Game }) {
  const { phase, arts, mark, touch } = useUi(), hands = useRef(new Map<number, { x: number; y: number }>()), open = phase === 'tree', box = useRef<HTMLElement>(null), grip = useRef<{ x: number; y: number; far: boolean } | null>(null), [panel, setPanel] = useState<'' | 'sets' | 'effects'>(''), [sure, setSure] = useState(false), well = game.well;
  useEffect(() => { if (open) { box.current?.focus(); setPanel(''); setSure(false); } }, [open]);
  useLayoutEffect(() => { if (open && mark) well.place(); }, [open, mark, well]);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 3500); return () => clearTimeout(t); }, [sure]);
  const reset = () => { if (!arts.open.length) return; if (!sure) { setSure(true); return; } setSure(false); game.arts.reset(); well.light(); game.sound.play('quench'); }, flip = (p: 'sets' | 'effects') => { setPanel(panel === p ? '' : p); game.sound.play('ui'); };
  const keep = (i: number) => { game.arts.store(i); game.sound.play('forge'); }, use = (i: number) => { if (game.arts.recall(i)) { well.light(); game.sound.play('soul'); } };
  useEffect(() => {
    if (!open) return; const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return; const on = e.target instanceof HTMLButtonElement, d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[e.code];
      if (d) well.step(...d); else if ((e.code === 'Enter' || e.code === 'Space') && !on) { if (!e.repeat) well.hold(true); } else if (e.repeat) return; else if (e.code === 'KeyQ') flip('sets'); else if (e.code === 'KeyW') reset(); else if (e.code === 'KeyE') flip('effects'); else if (e.code === 'Equal' || e.code === 'NumpadAdd') well.zoom(0.8); else if (e.code === 'Minus' || e.code === 'NumpadSubtract') well.zoom(1.25); else if (e.code === 'Escape' && panel) setPanel(''); else return;
      e.preventDefault(); e.stopImmediatePropagation();
    }, up = (e: KeyboardEvent) => { if (e.code === 'Enter' || e.code === 'Space') well.hold(false); };
    window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true); return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); };
  });
  useEffect(() => { if (!open) hands.current.clear(); }, [open]);
  /** Two fingers pull the view closer or push it away, and carry it with them. */
  const pinch = (id: number, x: number, y: number) => { const two = hands.current, p = two.get(id); if (!p) return; const q = [...two].find(([n]) => n !== id)![1], was = Math.hypot(p.x - q.x, p.y - q.y), now = Math.hypot(x - q.x, y - q.y); if (was > 8 && now > 8) well.zoom(was / now); well.drag((x - p.x) / 2, (y - p.y) / 2); two.set(id, { x, y }); };
  const letGo = (e: PointerEvent) => { hands.current.delete(e.pointerId); grip.current = null; well.hold(false); };
  if (!open) return null;
  const at = (e: PointerEvent) => { const r = box.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; }, k = knot(mark), got = !!k && arts.open.includes(k.id), near = !!k && game.arts.reach(k), can = !!k && game.arts.can(k), rows = panel === 'effects' ? game.arts.rows() : [];
  return (
    <section ref={box} className="tree" role="dialog" aria-label="Meridian tree" tabIndex={-1}
      onPointerDown={(e) => { if (e.button || (e.target as Element).closest('.side, .sheet')) return; const [x, y] = at(e); e.currentTarget.setPointerCapture(e.pointerId); hands.current.set(e.pointerId, { x, y }); if (hands.current.size > 1) { grip.current = null; well.hold(false); return; } grip.current = { x, y, far: false }; if (well.point(x, y)) well.hold(true); }}
      onPointerMove={(e) => { const [x, y] = at(e), g = grip.current, two = hands.current; if (two.size > 1) { pinch(e.pointerId, x, y); return; } if (!g) { if (e.pointerType !== 'mouse') return; if (!(e.target as Element).closest('.side, .sheet')) well.point(x, y); return; } if (!g.far && Math.hypot(x - g.x, y - g.y) < (e.pointerType === 'mouse' ? 7 : 12)) return; g.far = true; well.hold(false); well.drag(x - g.x, y - g.y); g.x = x; g.y = y; }}
      onPointerUp={letGo} onPointerCancel={letGo} onWheel={(e) => { if (!(e.target as Element).closest('.sheet')) well.zoom(Math.exp(e.deltaY * 0.0011)); }} onContextMenu={(e) => e.preventDefault()}>
      <div ref={(e) => { well.panes.ring = e; }} className={'arcs' + (k ? ' on' : '') + (got ? ' got' : can ? ' can' : '')}><div key={mark}>{ARCS}</div></div>
      <div ref={(e) => { well.panes.card = e; }} className={'lore' + (k ? ' on' : '') + (got ? ' got' : '') + (k?.major ? ' major' : '')} aria-live="polite">{k && <div key={k.id} className="told">
        <h3>{STAR}<span lang="zh">{k.zh}</span><small>{k.en}</small></h3><p>{k.text}</p>
        {!got && <div className={'price' + (can ? '' : ' shut')}><i />{touch ? FINGER : MOUSE}<span lang="zh">解锁条件</span><small>{can ? 'Hold to open' : near ? 'Too few shards' : 'Open a neighbour first'}</small>{CRYSTAL}<b>X{k.cost}</b></div>}
      </div>}</div>
      <div className="side">
        <p className="purse" aria-label={`${arts.shards} insight shards`}>{CRYSTAL}{STAR}<b key={arts.shards}>{arts.shards}</b></p>
        <button aria-expanded={panel === 'sets'} onClick={() => flip('sets')}><kbd>Q</kbd><span lang="zh">保存为预设</span><small>Presets</small></button>
        <button disabled={!arts.open.length} onClick={reset}><kbd>W</kbd><span lang="zh">重置所有功法</span><small className={sure ? 'warn' : ''}>{sure ? (touch ? 'Tap again: every shard comes back' : 'Press again: every shard comes back') : 'Reset every technique'}</small></button>
        <button aria-expanded={panel === 'effects'} onClick={() => flip('effects')}><kbd>E</kbd><span lang="zh">已生效的效果</span><small>Active effects</small></button>
        <button className="out" onClick={() => game.closeTree()}><kbd>Esc</kbd><span lang="zh">退出</span><small>Leave</small></button>
      </div>
      {panel === 'effects' && <aside className="sheet"><h3><span lang="zh">已生效的效果</span>{arts.open.length} of {TREE.knots.length} knots open</h3>{rows.length ? <dl>{rows.map(([n, a, b]) => <div key={n}><dt>{n}</dt><dd><s>{a}</s>{b}</dd></div>)}</dl> : <p>Nothing yet. Pick the bright knot at the head of a vessel and hold to open it.</p>}</aside>}
      {panel === 'sets' && <aside className="sheet"><h3><span lang="zh">预设</span>Keep what is open now, or go back to a kept set</h3><ul>{arts.presets.map((p, i) => <li key={i} style={{ '--i': i } as CSSProperties}><span>{p ? `${p.length} knots` : 'Empty'}</span><button onClick={() => keep(i)} disabled={!arts.open.length}>Keep here</button><button onClick={() => use(i)} disabled={!p}>Use</button></li>)}</ul></aside>}
    </section>);
}
