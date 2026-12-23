import { useEffect, useState } from 'react';
import type { Game } from '../game/Game';
import { SHOT_SCENE } from '../game/scenes';

interface Frame { source: string; id: string; timecode: string; beat: string; camera: string | null; lighting: string | null; src: string }
type Mode = 'side' | 'blend' | 'wipe';
/** ?ref=1: compare trailer keyframes with the matching staged scene. Frames are served by the dev server only and never ship. */
export function RefInspector({ game }: { game: Game }) {
  const [frames, setFrames] = useState<Frame[] | null>(null), [i, setI] = useState(1), [mode, setMode] = useState<Mode>('side'), [mix, setMix] = useState(50), [live, setLive] = useState(false);
  useEffect(() => { fetch('/refs/huang-tian/index.json').then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : [])).then((f: Frame[]) => setFrames(f)).catch(() => setFrames([])); }, []);
  const f = frames?.[i];
  useEffect(() => { if (!f) return; const s = SHOT_SCENE[f.id]; if (s) { game.manual = true; setLive(false); game.step(game.scene_(s)); } }, [f, game]);
  useEffect(() => { document.documentElement.dataset.ref = mode; const t = setTimeout(() => { game.resize(); if (game.manual) game.render(); }, 30); return () => { clearTimeout(t); delete document.documentElement.dataset.ref; }; }, [mode, game]);
  if (!frames) return <aside className="ref"><p>Loading reference frames…</p></aside>;
  if (!frames.length || !f) return <aside className="ref"><p>No reference frames found. Run <code>pnpm refs:ingest &lt;path-to-mp4&gt;</code>, then open this page from <code>pnpm dev</code>.</p></aside>;
  const over = mode === 'blend' ? { opacity: mix / 100 } : mode === 'wipe' ? { clipPath: `inset(0 ${100 - mix}% 0 0)` } : undefined;
  return (
    <>
      <figure className="refimg" style={over}><img src={f.src} alt={`Trailer frame at ${f.timecode}: ${f.beat}`} /></figure>
      <aside className="ref">
        <div className="refbar"><strong>{f.timecode}</strong><span>{f.beat}</span><small>{[f.camera, f.lighting].filter(Boolean).join('. ')}</small>
          <div className="seg" role="group" aria-label="Comparison mode">{(['side', 'blend', 'wipe'] as const).map((m) => <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>{{ side: 'Side by side', blend: 'Blend', wipe: 'Wipe' }[m]}</button>)}</div>
          {mode !== 'side' && <input type="range" min={0} max={100} value={mix} aria-label="Reference amount" onChange={(e) => setMix(+e.target.value)} />}
          <button onClick={() => { game.manual = live; setLive(!live); }}>{live ? 'Freeze' : 'Play'}</button></div>
        <div className="strip">{frames.map((x, k) => <button key={x.source + x.id} aria-pressed={k === i} onClick={() => setI(k)} title={x.id}><img src={x.src} alt="" loading="lazy" /><span>{x.timecode.slice(0, 5)}</span></button>)}</div>
      </aside>
    </>
  );
}
