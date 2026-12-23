import { useEffect, useMemo, useRef, useState } from 'react';
import { Bot } from './game/bot';
import { Game } from './game/Game';
import { HudBridge } from './game/hud';
import { SCENES, type SceneName } from './game/scenes';
import { ui, useUi } from './game/store';
import { Hud } from './ui/Hud';
import { Overlays } from './ui/Overlays';
import { RefInspector } from './ui/RefInspector';

declare global { interface Window { __HT__?: { game: Game; ui: typeof ui; lastDispose: unknown; ready: boolean } } }
const q = new URLSearchParams(location.search);

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null), hud = useMemo(() => new HudBridge(), []), [game, setGame] = useState<Game | null>(null), { phase, freelook } = useUi();
  useEffect(() => {
    const c = canvas.current!; let off: (() => void) | undefined; const bot = q.get('bot') === '1', g = new Game(c, hud, { quality: q.get('q') === 'low' ? 'low' : 'high', bot, debug: q.get('debug') === '1', keep: !bot && !q.get('scene') });
    window.__HT__ = { game: g, ui, lastDispose: window.__HT__?.lastDispose ?? null, ready: false };
    const boot = setTimeout(() => {
      g.init().then(async () => {
        if (window.__HT__?.game !== g) return; setGame(g); g.speed = Math.min(8, Number(q.get('speed')) || 1); if (bot) { off = Bot.autopick(g); g.startRun(Number(q.get('seed')) || 7); }
        const s = q.get('scene') as SceneName | null; if (s && SCENES.includes(s)) { await g.late; if (window.__HT__?.game !== g) return; g.manual = true; g.step(g.scene_(s)); }
        window.__HT__.ready = true;
      }).catch((e: unknown) => { console.error(e); ui.set({ phase: 'error', error: e instanceof Error ? e.message : String(e) }); });
    }, 0); // StrictMode mounts twice; the first pass is cancelled before it touches the GPU.
    return () => { clearTimeout(boot); off?.(); const left = g.dispose(); if (window.__HT__) window.__HT__.lastDispose = left; setGame(null); };
  }, [hud]);
  const inspector = q.get('ref') === '1';
  return (
    <div className={`app phase-${phase}${inspector ? ' with-ref' : ''}${freelook ? ' freelook' : ''}`}>
      <div className="stage"><canvas ref={canvas} aria-label="Game view" /><Hud hud={hud} />{game && <Overlays game={game} />}{!game && <Overlays game={null} />}</div>
      {inspector && game && <RefInspector game={game} />}
    </div>
  );
}
