import { memo } from 'react';
import type { HudBridge } from '../game/hud';
import { ELEMENTS, REALMS, type Element } from '../game/tuning';
import { useUi } from '../game/store';

const BRANCH = 'M20 34 L64 38 L86 43 L112 40 L138 33 L172 36 L205 34 L232 29 L262 32 L286 25 L318 27 L352 24 L380 30 L412 34';
const TWIGS = 'M78 41 L92 52 L104 55 M112 40 L122 50 M138 33 L150 24 L176 18 L186 12 M232 29 L244 20 L247 11 M262 32 L272 41 L290 44 M286 25 L300 16 M352 24 L364 13 L386 6 M166 36 L176 43';
const TIPS = 'M16 34 L4 26 M16 34 L2 36 M16 34 L6 44 M10 30 L8 22 M416 34 L428 26 M416 34 L431 36 M416 34 L426 44 M422 30 L425 21';

function Flourish({ flip }: { flip?: boolean }) {
  return <svg className={'flourish' + (flip ? ' flip' : '')} viewBox="0 0 34 24" aria-hidden><path d="M33 12 C26 12 25 5 19 5 C14 5 13 10 17 11 C20 12 21 8 18 8 M33 12 C25 14 24 20 17 19 C11 18 12 12 7 13 C3 14 4 18 1 17 M19 5 C16 1 10 2 9 6 M17 19 C14 23 9 21 8 19" /></svg>;
}
/** Mounted once. Every changing value is written by HudBridge, so playing never re-renders this tree. */
export const Hud = memo(function Hud({ hud }: { hud: HudBridge }) {
  const b = hud.bind;
  return (
    <div className="hud" ref={b('root')}>
      {Array.from({ length: 10 }, (_, i) => <div key={i} className="foebar" ref={b('bar' + i)}><i /><b /></div>)}
      <div className="bossbar" ref={b('boss')}>
        <div className="bossname">承影<small>Cheng Ying</small></div>
        <div className="bosshp"><i className="lag" /><i className="fill" /></div>
        <div className="bosspips"><span /><span /></div>
      </div>
      <div className="trib" ref={b('trib')}><span className="omen">劫云漫天</span><p>余 <strong ref={b('tribn')}>0</strong> 道劫雷</p><small>bolts remain</small></div>
      <div className="line" ref={b('line')}><p ref={b('linez')} lang="zh" /><small ref={b('linee')} /></div>
      <div className="toast" ref={b('toast')}><strong ref={b('toastg')} lang="zh" /><small ref={b('toastn')} /></div>
      <div className="vitals">
        <div className="prompt" ref={b('prompt')} />
        <div className="rune" ref={b('rune')}><svg viewBox="0 0 64 32" aria-hidden><path className="chev" d="M12 8 L5 16 L12 24 M18 8 L11 16 L18 24 M52 8 L59 16 L52 24 M46 8 L53 16 L46 24" /><path className="petal" d="M32 15 C27 13 25 7 29 5 C33 4 34 10 32 15 M33 16 C35 11 41 9 43 13 C44 17 38 18 33 16 M32 17 C37 19 39 25 35 27 C31 28 30 22 32 17 M31 16 C29 21 23 23 21 19 C20 15 26 14 31 16" /></svg></div>
        <div className="pips">{Array.from({ length: 5 }, (_, i) => <span key={i} className="pip" ref={b('pip' + i)}><em ref={b('pipg' + i)} lang="zh" /></span>)}</div>
        <div className="hprow"><Flourish /><div className="hp" ref={b('hp')}><i className="lag" /><i className="fill" /><i className="segs" /></div><Flourish flip /></div>
        <svg className="gauge" ref={b('gauge')} viewBox="0 0 434 58" aria-hidden><g className="off"><path d={BRANCH} /><path className="twig" d={TWIGS} /></g><g className="on"><path d={BRANCH} /><path className="twig" d={TWIGS} /></g><path className="tips" d={TIPS} /><g className="star"><path d="M0 -22 L1.6 -2 L10 0 L1.6 2 L0 22 L-1.6 2 L-10 0 L-1.6 -2 Z" /></g></svg>
      </div>
      <Realm />
      <div className="arms">
        <div className="nodes">{(Object.entries(ELEMENTS) as [Element, (typeof ELEMENTS)[Element]][]).map(([k, e]) => <span key={k} style={{ ['--c' as string]: e.color }}><b lang="zh">{e.glyph}</b><kbd>{e.key}</kbd></span>)}</div>
        <svg viewBox="0 0 150 74" aria-hidden><path className="arc" d="M38 8 C27 20 27 34 37 50 M112 8 C123 20 123 34 113 50" /><path className="steel" d="M2 26 L70 25 L70 33 L2 32 L6 29 Z" /><path className="guard" d="M70 16 C76 18 80 22 80 29 C80 36 76 40 70 42 C74 34 74 24 70 16 Z" /><path className="grip" d="M80 27 L122 27 L122 31 L80 31 Z" /><circle className="guard" cx="126" cy="29" r="4.4" /><path className="cloud" d="M58 64 C62 58 68 60 68 64 C68 68 62 68 62 65 M92 64 C88 58 82 60 82 64 C82 68 88 68 88 65 M68 64 C72 58 78 58 82 64" /></svg>
      </div>
      <pre className="dbg" ref={b('dbg')} />
      <DebugFlag />
    </div>
  );
});
function Realm() {
  const { realm } = useUi(), r = REALMS[realm]!;
  return <div className="realm"><svg viewBox="0 0 100 100" aria-hidden><circle cx="50" cy="50" r="42" /><circle className="ticks" cx="50" cy="50" r="38.5" /></svg><div className="plaque" lang="zh">{r.name}</div><p lang="zh">{r.full}</p><small>{r.en}</small></div>;
}
function DebugFlag() { const { debug } = useUi(); return debug ? <style>{'.dbg{display:block}'}</style> : null; }
