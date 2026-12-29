import { memo, useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
import { loudness, VOICES, type Voice } from '../game/audio';
import type { Game } from '../game/Game';
import { comfort, ease, FORCES, most } from '../game/comfort';
import { automatic, canFill, fill, phone, pick, picked, quality, type Quality } from '../game/device';
import type { HudBridge } from '../game/hud';
import { ELEMENTS, KINDS } from '../game/tuning';
import { ui, useUi, useWords } from '../game/store';
import { LANGS, WORDS } from '../i18n';
import { Glyph } from './Glyph';
import { Hilts } from './Hud';

const at = (x: number, y: number, s: number, more: Record<string, string | number> = {}) => ({ '--x': x, '--y': y, '--s': s, ...more }) as CSSProperties;
/** Where the four spells and the trade fan out round the blade, in steps of the pad from its middle. */
const FAN = [172, 151, 130, 109, 88].map((a) => [78 - 164 * Math.cos((a * Math.PI) / 180), 72 + 164 * Math.sin((a * Math.PI) / 180)] as const);
/** The buttons under the right thumb, measured from the bottom right corner, and the stick under the left one. Mounted once like the rest of the HUD: `touch.ts` reads the fingers and HudBridge writes what changes. */
export const Touch = memo(function Touch({ hud }: { hud: HudBridge }) {
  useLayoutEffect(() => hud.measurePad(), [hud]);
  const b = hud.bind, W = useWords(), T = W.pad, name = (s: string) => T.labels && <small>{s}</small>;
  return (
    <div className="pad" ref={b('pad')}>
      <div className="stick" aria-hidden><i /></div>
      <button className="act" ref={b('act')} data-act="break" tabIndex={-1} style={at(290, 178, 58)}><b className="glyph" ref={b('actg')} /><small ref={b('actn')} /></button>
      <button data-act="attack" tabIndex={-1} className="main" aria-label={T.attack} style={at(78, 72, 88)}><Glyph g="attack" />{name(T.attack)}</button>
      <button data-act="dash" tabIndex={-1} aria-label={T.dash} style={at(174, 66, 60)}><Glyph g="dash" />{name(T.dash)}</button>
      <button data-act="parry" tabIndex={-1} aria-label={T.parry} style={at(144, 142, 60)}><Glyph g="parry" />{name(T.parry)}</button>
      <button data-act="release" tabIndex={-1} className="free" aria-label={T.release} style={at(66, 168, 60)}><Glyph g="release" />{name(T.release)}</button>
      {KINDS.map((k, i) => <button key={k} data-act={'n' + (i + 1)} tabIndex={-1} className="node" aria-label={T.weave(W.elements[k])} style={at(...FAN[i]!, 46, { '--c': ELEMENTS[k].color })}><Glyph g={k} /></button>)}
      <button data-act="swap" tabIndex={-1} className="trades" ref={b('trade')} data-arm="jian" aria-label={T.swap} style={at(...FAN[4]!, 50)}><Hilts /></button>
      <button data-act="art" tabIndex={-1} className="art" aria-label={T.art} style={at(236, 37, 50)}><Glyph g="art" />{name(T.art)}</button>
      <button data-act="sense" tabIndex={-1} className="sense" ref={b('sense')} aria-label={T.sense} style={at(302, 104, 50)}><Glyph g="sense" />{name(T.sense)}</button>
      <button data-act="pause" tabIndex={-1} className="halt" aria-label={T.pause}><svg viewBox="0 0 24 24" aria-hidden><path d="M9 6 V18 M15 6 V18" /></svg></button>
    </div>);
});
/** Phones and tablets are played lying down. The fight waits while the screen stands up. */
export function Turn() {
  const { touch } = useUi(), { pad } = useWords();
  useEffect(() => { const m = matchMedia('(orientation: portrait)'), f = () => { const s = ui.get(); if (m.matches && s.touch && s.phase === 'run') ui.set({ phase: 'paused' }); }; f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return touch ? <div className="turn" role="alert"><svg viewBox="0 0 64 64" aria-hidden><rect x="21" y="8" width="22" height="40" rx="3" /><path d="M10 40 A26 26 0 0 0 30 58 M30 58 L24 52 M30 58 L23 61" /></svg><p>{pad.turn}</p></div> : null;
}
const LEVELS = ['high', 'medium', 'low'] as const;
/** The language, how the picture is drawn, how hard it shakes and flashes, how loud things are, and on a touch screen the switches that have no key there. */
export function Settings({ game }: { game: Game }) {
  const { lang, level, muted, phase, touch, pad } = useUi(), { settings: T, bind: B } = useWords(), [mine, setMine] = useState<Quality | null>(() => (automatic() ? null : (picked() ?? quality()))), [full, setFull] = useState(!!document.fullscreenElement), [chosen, setChosen] = useState(false), [feel, setFeel] = useState(comfort), [loud, setLoud] = useState(loudness), each = phase === 'paused' && !(touch && phone()); // one by one where there is room, all together in the menu and on a phone
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  const set = (q: Quality | null) => { pick(q); setMine(q); setChosen(true); game.grade(q ?? quality(), !q); };
  const turn = (v: Voice) => <button key={v} className="loud" onClick={() => setLoud(game.sound.turn(v))}>{T.voice[v]} <b>{loud[v] ? `${loud[v]}%` : T.amount.off}</b></button>;
  return (
    <div className="settings">
      <div role="group" aria-label={T.language} className="langs"><span>{T.language}</span>{LANGS.map(([l, name]) => <button key={l} lang={WORDS[l].code} aria-pressed={lang === l} onClick={() => game.speak(l)}>{name}</button>)}{!touch && <button className="rebind" onClick={() => ui.set({ binding: true })}>{pad ? B.show : B.open}</button>}</div>
      {touch && <div role="group" aria-label={T.screen}><button className="much" onClick={() => { game.quieter(); setLoud(loudness()); }}>{T.sound} <b>{T.amount[muted ? 'off' : game.sound.much]}</b></button>{canFill() && <button aria-pressed={full} onClick={() => void fill()}>{T.full}</button>}</div>}
      <div role="group" aria-label={T.graphics}><span>{T.graphics}</span><button aria-pressed={mine === null} onClick={() => set(null)}>{T.auto(mine === null ? T.level[level] : undefined)}</button>{LEVELS.map((q) => <button key={q} aria-pressed={mine === q} onClick={() => set(q)}>{T.level[q]}</button>)}{!each && <button className="feel" onClick={() => setFeel(ease())}>{T.feel} <b>{T.amount[most(feel)]}</b></button>}</div>
      {each && <div role="group" aria-label={T.feel}><span>{T.feel}</span>{FORCES.map((f) => <button key={f} className="feel" onClick={() => setFeel(ease(f))}>{T.force[f]} <b>{T.amount[feel[f]]}</b></button>)}</div>}
      {each && <div role="group" aria-label={T.volume}><span>{T.volume}</span>{VOICES.map(turn)}</div>}
      {chosen && <small>{T.grass}</small>}</div>);
}
