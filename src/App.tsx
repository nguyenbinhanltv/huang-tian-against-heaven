import { useEffect, useMemo, useRef, useState } from 'react';
import { Bot } from './game/bot';
import { automatic, quality } from './game/device';
import { Game } from './game/Game';
import { HudBridge } from './game/hud';
import type { Lens } from './game/lens';
import { SCENES, type SceneName } from './game/scenes';
import { ui, useUi, useWords } from './game/store';
import { TouchPad } from './game/touch';
import { Hud } from './ui/Hud';
import { Overlays } from './ui/Overlays';
import { RefInspector } from './ui/RefInspector';
import { Touch, Turn } from './ui/Touch';

declare global { interface Window { __HT__?: { game: Game; ui: typeof ui; lastDispose: unknown; /** Only with `?lens=1`. */ lens?: Lens; /** Every land stands and nothing more is on its way. The menu is up before that. */ ready: boolean } } }
const q = new URLSearchParams(location.search);

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), hud = useMemo(() => new HudBridge(), []), [game, setGame] = useState<Game | null>(null), { phase, freelook, touch, pad } = useUi(), { view } = useWords();
  useEffect(() => {
    const c = canvas.current!; let off: (() => void) | undefined, lens: Lens | undefined; const bot = q.get('bot') === '1', g = new Game(c, hud, { quality: quality(), auto: automatic(), bot, debug: q.get('debug') === '1', proof: import.meta.env.DEV || q.size > 0 /* players come without anything behind the address, whoever is looking for mistakes does not */, keep: !bot && !q.get('scene') });
    const pad = new TouchPad(g.input, stage.current!, { on: () => ui.get().touch, set: (on) => ui.set({ touch: on }) }), wake = () => { if (g.sound.awake && !document.hidden) g.sound.unlock(); }; window.addEventListener('pointerup', wake);
    window.__HT__ = { game: g, ui, lastDispose: window.__HT__?.lastDispose ?? null, ready: false };
    const boot = setTimeout(() => {
      g.init().then(async () => {
        if (window.__HT__?.game !== g) return; setGame(g); g.speed = Math.min(8, Number(q.get('speed')) || 1); await g.late; if (window.__HT__?.game !== g) return; if (bot) { off = Bot.autopick(g); g.startRun(Number(q.get('seed')) || 7); }
        if (q.get('lens') === '1') { const { Lens } = await import('./game/lens'); if (window.__HT__?.game !== g) return; window.__HT__.lens = lens = new Lens(g, stage.current!); }
        const s = q.get('scene') as SceneName | null; if (s && SCENES.includes(s)) { g.manual = true; g.step(g.scene_(s)); }
        window.__HT__.ready = true;
      }).catch((e: unknown) => { console.error(e); ui.set({ phase: 'error', error: e instanceof Error ? e.message : String(e) }); });
    }, 0); // StrictMode mounts twice; the first pass is cancelled before it touches the GPU.
    return () => { clearTimeout(boot); off?.(); pad.dispose(); window.removeEventListener('pointerup', wake); lens?.dispose(); const left = g.dispose(); if (window.__HT__) window.__HT__.lastDispose = left; setGame(null); };
  }, [hud]);
  const inspector = q.get('ref') === '1';
  return (
    <div className={`app phase-${phase}${inspector ? ' with-ref' : ''}${freelook ? ' freelook' : ''}${touch ? ' touch' : ''}${pad ? ' joy' : ''}`}>
      <div className="stage" ref={stage}><canvas ref={canvas} aria-label={view} /><Hud hud={hud} />{touch && <Touch hud={hud} />}{game && <Overlays game={game} />}{!game && <Overlays game={null} />}<Turn /></div>
      {inspector && game && <RefInspector game={game} />}
    </div>
  );
}
