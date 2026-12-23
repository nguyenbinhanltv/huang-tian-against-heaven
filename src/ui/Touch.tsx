import { memo, useEffect, useState, type CSSProperties } from 'react';
import type { Game } from '../game/Game';
import { automatic, canFill, fill, pick, picked, quality, type Quality } from '../game/device';
import type { HudBridge } from '../game/hud';
import { ELEMENTS, type Element } from '../game/tuning';
import { ui, useUi } from '../game/store';
import { Hilts } from './Hud';

const at = (x: number, y: number, s: number, more: Record<string, string | number> = {}) => ({ '--x': x, '--y': y, '--s': s, ...more }) as CSSProperties;
/** Where the four spells and the trade fan out round the blade, in steps of the pad from its middle. */
const FAN = [172, 151, 130, 109, 88].map((a) => [78 - 164 * Math.cos((a * Math.PI) / 180), 72 + 164 * Math.sin((a * Math.PI) / 180)] as const);
/** The buttons under the right thumb, measured from the bottom right corner, and the stick under the left one. Mounted once like the rest of the HUD: `touch.ts` reads the fingers and HudBridge writes what changes. */
export const Touch = memo(function Touch({ hud }: { hud: HudBridge }) {
  const b = hud.bind;
  return (
    <div className="pad" ref={b('pad')}>
      <div className="stick" aria-hidden><i /></div>
      <button className="act" ref={b('act')} data-act="break" tabIndex={-1} style={at(290, 178, 58)}><b ref={b('actg')} lang="zh" /><small ref={b('actn')} /></button>
      <button data-act="attack" tabIndex={-1} className="main" aria-label="Attack" style={at(78, 72, 88)}><b lang="zh">斩</b><small>Attack</small></button>
      <button data-act="dash" tabIndex={-1} aria-label="Dash" style={at(174, 66, 60)}><b lang="zh">闪</b><small>Dash</small></button>
      <button data-act="parry" tabIndex={-1} aria-label="Parry" style={at(144, 142, 60)}><b lang="zh">格</b><small>Parry</small></button>
      <button data-act="release" tabIndex={-1} className="free" aria-label="Release the chain" style={at(66, 168, 60)}><b lang="zh">释</b><small>Release</small></button>
      {(Object.entries(ELEMENTS) as [Element, (typeof ELEMENTS)[Element]][]).map(([k, e], i) => <button key={k} data-act={'n' + (i + 1)} tabIndex={-1} className="node" aria-label={`Weave ${e.name}`} style={at(...FAN[i]!, 46, { '--c': e.color })}><b lang="zh">{e.glyph}</b></button>)}
      <button data-act="swap" tabIndex={-1} className="trades" ref={b('trade')} data-arm="jian" aria-label="Trade weapons" style={at(...FAN[4]!, 50)}><Hilts /></button>
      <button data-act="pause" tabIndex={-1} className="halt" aria-label="Pause"><svg viewBox="0 0 24 24" aria-hidden><path d="M9 6 V18 M15 6 V18" /></svg></button>
    </div>);
});
/** Phones and tablets are played lying down. The fight waits while the screen stands up. */
export function Turn() {
  const { touch } = useUi();
  useEffect(() => { const m = matchMedia('(orientation: portrait)'), f = () => { const s = ui.get(); if (m.matches && s.touch && s.phase === 'run') ui.set({ phase: 'paused' }); }; f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return touch ? <div className="turn" role="alert"><svg viewBox="0 0 64 64" aria-hidden><rect x="21" y="8" width="22" height="40" rx="3" /><path d="M10 40 A26 26 0 0 0 30 58 M30 58 L24 52 M30 58 L23 61" /></svg><p lang="zh">横屏逆天</p><small>Turn the screen on its side to play</small></div> : null;
}
const LEVELS: [Quality | null, string][] = [[null, 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']];
/** How the picture is drawn, and on a touch screen the switches that have no key there. */
export function Settings({ game }: { game: Game }) {
  const { level, muted, touch } = useUi(), [mine, setMine] = useState<Quality | null>(() => (automatic() ? null : (picked() ?? quality()))), [full, setFull] = useState(!!document.fullscreenElement), [chosen, setChosen] = useState(false);
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  const set = (q: Quality | null) => { pick(q); setMine(q); setChosen(true); game.grade(q ?? quality(), !q); };
  return (
    <div className="settings"><div role="group" aria-label="Graphics"><span>Graphics</span>{LEVELS.map(([q, name]) => <button key={name} aria-pressed={mine === q} onClick={() => set(q)}>{name}{q === null && mine === null ? ` (${level})` : ''}</button>)}</div>
      {touch && <div role="group" aria-label="Sound and screen"><button aria-pressed={!muted} onClick={() => game.mute()}>Sound {muted ? 'off' : 'on'}</button>{canFill() && <button aria-pressed={full} onClick={() => void fill()}>Full screen</button>}</div>}
      {chosen && <small>The grass follows the next time the game loads.</small>}</div>);
}
