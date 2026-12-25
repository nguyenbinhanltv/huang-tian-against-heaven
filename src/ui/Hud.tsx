import { memo } from 'react';
import { PLATES, type HudBridge } from '../game/hud';
import { ARMS, ELEMENTS, KINDS, MARKS, REALMS } from '../game/tuning';
import { named } from '../game/keys';
import { useUi, useWords } from '../game/store';
import { Glyph } from './Glyph';
import { Cap } from './Keys';
import { Stamp } from './Forms';
import { Trek } from './Trek';
import { Weapon } from './Weapon';

type Pt = readonly [number, number];
/** A tapered limb as a closed outline: r0 at the root, r1 at the tip, slightly knotted. */
function limb(pts: readonly Pt[], r0: number, r1: number) {
  const L: string[] = [], R: string[] = [], n = pts.length - 1;
  pts.forEach(([x, y], i) => { const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(n, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = (r0 + (r1 - r0) * (i / n)) * (i ? (i % 2 ? 1.18 : 0.9) : 0.45), nx = (-(b[1] - a[1]) / l) * w, ny = ((b[0] - a[0]) / l) * w; L.push(`${(x + nx).toFixed(1)} ${(y + ny).toFixed(1)}`); R.unshift(`${(x - nx).toFixed(1)} ${(y - ny).toFixed(1)}`); });
  return `M${[...L, ...R].join(' L')}Z`;
}
/** [ref] The gauge is an antler: overlapping tapered lengths with short tines. */
const ANTLER = [
  limb([[20, 32], [42, 37], [64, 40], [84, 44], [104, 41], [118, 38]], 3.4, 1.3), limb([[92, 43], [98, 34], [100, 27]], 1.5, 0.4), limb([[84, 44], [92, 52], [106, 55]], 1.5, 0.3), limb([[92, 50], [94, 57]], 0.9, 0.2),
  limb([[108, 45], [130, 42], [152, 36], [170, 35], [186, 33]], 3.1, 1.2), limb([[152, 36], [170, 26], [190, 22], [206, 14]], 1.7, 0.4), limb([[128, 42], [140, 49], [154, 51]], 1.4, 0.3), limb([[186, 22], [192, 16]], 0.9, 0.2),
  limb([[176, 38], [200, 36], [224, 34], [246, 30], [262, 31]], 3, 1.2), limb([[224, 34], [238, 24], [243, 14]], 1.4, 0.3), limb([[246, 31], [258, 40], [276, 43]], 1.4, 0.3),
  limb([[252, 33], [278, 29], [300, 28], [322, 30], [338, 27]], 2.8, 1.1), limb([[300, 28], [316, 19], [330, 16]], 1.3, 0.3), limb([[278, 29], [282, 20]], 1.1, 0.3),
  limb([[328, 31], [350, 28], [372, 31], [394, 34], [414, 33]], 2.7, 1.1), limb([[350, 28], [364, 17], [384, 11], [396, 3]], 1.5, 0.3), limb([[372, 31], [386, 39], [396, 41]], 1.1, 0.3),
].join(' ');
/** [ref 95 to 116 s] The boss's life runs in braided veins, 1320 units long: strands wound round each other and never twice in the same way, thick in the middle of the bar and drawn out into dark points at both ends. His life itself lies between `VEIN.from` and `VEIN.to`. */
const VEIN = { from: 270, to: 1050, long: 1320 }, BRAID = (() => {
  let seed = 95; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5, thick = (x: number) => Math.min(1, x / 270, (1320 - x) / 270) ** 0.75;
  const strand = (turn: number, high: number, wave: number) => { let d = '', a = turn; for (let x = 4; x <= 1316; x += 7) { a += (7 / wave) * (1 + rnd() * 1.3); d += `${d ? 'L' : 'M'}${x} ${(16 + (Math.sin(a) * high + rnd() * 3.4) * thick(x)).toFixed(1)}`; } return d; };
  let thorns = ''; for (let x = 40; x < 1290; x += 9 + rnd() * 8) { const up = rnd() > 0 ? 1 : -1, k = thick(x); thorns += `M${x.toFixed(0)} ${(16 + up * 6 * k).toFixed(1)}l${(3 + rnd() * 10).toFixed(1)} ${(up * (5 + rnd() * 5) * k).toFixed(1)}`; }
  return { wide: strand(0, 7, 8.5) + strand(2.1, 7, 9.5) + strand(4.2, 6, 7.5), thin: strand(1.4, 8, 6) + strand(3.6, 4, 5), thorns };
})();
/** [ours] The mark of a blow from outside the picture: a drawn blade seen edge on, with a thorn that points at whoever holds it. */
const THORN = 'M-47 10 C-34 -1 -18 -6 -5.5 -7 L0 -17 L5.5 -7 C18 -6 34 -1 47 10 C32 3.5 15 1 0 1 C-15 1 -32 3.5 -47 10 Z';
/** One line: down, twice round into a knot, and down again. */
const THREAD = 'M6 0 C5 4 7 7 6 11 C5 14 1 16 1.4 12.4 C1.8 9 10.2 9 10.6 12.4 C11 16 7 14 6 11.6 C5 14 4.6 18 6 20.6 C7 22.6 6 24 6 26';
const TIPS = 'M17 33 L9 31 L2 33 M9 31 L5 25 L6 19 M5 25 L0 24 M11 32 L8 39 L10 45 M8 39 L3 42 M417 33 L425 31 L432 33 M425 31 L429 25 L428 19 M429 25 L434 24 M423 32 L426 39 L424 45 M426 39 L431 42';
const FRAY = 'polygon(6% 3%, 12% 0, 17% 4%, 24% 1%, 31% 5%, 39% 0, 46% 3%, 55% 1%, 62% 5%, 70% 0, 78% 4%, 86% 1%, 94% 4%, 98% 9%, 93% 17%, 97% 26%, 94% 38%, 99% 50%, 94% 61%, 98% 73%, 93% 84%, 99% 90%, 92% 94%, 88% 100%, 82% 94%, 75% 99%, 68% 93%, 60% 100%, 53% 94%, 45% 99%, 38% 93%, 30% 100%, 23% 95%, 15% 99%, 9% 93%, 2% 96%, 6% 86%, 1% 74%, 6% 62%, 2% 50%, 7% 37%, 2% 25%, 7% 14%, 1% 7%)';

/** [ref] Silver cloud-dragon curl that closes each end of the life bar. */
function Flourish({ flip }: { flip?: boolean }) {
  return <svg className={'flourish' + (flip ? ' flip' : '')} viewBox="0 0 40 28" aria-hidden><path d="M39 14 C33 13 32 6 26 5 C20 4 17 9 21 11 C24 13 26 9 23 8 M39 15 C32 16 31 22 24 22 C17 22 16 16 21 16 C24 16 25 19 22 20 M26 5 C22 0 14 1 13 6 C12 10 17 11 17 8 M24 22 C20 27 12 26 11 21 C10 17 15 16 15 19 M20 13.5 C14 11 9 12 6 14 C4 15.5 2 15 1 13 M13 6 C9 5 6 7 4 9 M11 21 C8 22 6 21 4 19" /></svg>;
}
/** [ref X-ExsgwHKQ8 190.6 s] A drift of cloud drawn in a few thin strokes, on either side of the count. */
function Drift({ flip }: { flip?: boolean }) {
  return <svg className={'drift' + (flip ? ' flip' : '')} viewBox="0 0 440 56" aria-hidden><path d="M2 39 C14 31 28 44 46 36 S70 30 88 38 S112 42 130 35 M16 46 C34 39 50 53 74 45 S108 50 122 44 S146 41 160 47 M58 52 C72 47 84 56 106 50 M130 9 C142 2 154 14 172 7 S198 3 214 12 M150 15 C166 8 180 21 202 13 S226 17 236 12 M178 24 C190 15 208 30 228 21 S256 16 272 25 S292 26 302 20 M186 33 C204 25 218 41 242 32 S276 27 296 35 S330 37 352 31 S396 25 438 30 M192 42 C206 35 222 49 246 40 S280 37 296 44 S312 44 320 41 M214 27 C230 32 242 22 262 29 S296 32 318 26 M232 49 C246 43 262 54 290 46" /></svg>;
}
/** Mounted once. Every changing value is written by HudBridge, so playing never re-renders this tree; only another language does. */
export const Hud = memo(function Hud({ hud }: { hud: HudBridge }) {
  const b = hud.bind, { hud: T, sense: S } = useWords();
  return (
    <div className="hud" ref={b('root')}>
      <Trek hud={hud} />
      {Array.from({ length: 10 }, (_, i) => <div key={i} className="foebar" ref={b('bar' + i)}><i /><b /><em ref={b(`bar${i}n`)} /></div>)}
      {Array.from({ length: MARKS.most }, (_, i) => <div key={i} className="mk" ref={b('mark' + i)} aria-hidden>{['bed', 'full'].map((k) => <svg key={k} className={k} viewBox="-50 -20 100 34"><path d={THORN} /></svg>)}</div>)}
      <div className="collect" ref={b('collect')} data-act="break"><p>{T.collect}</p><Cap of="break" /></div>
      <div className="collect" ref={b('greet')} data-act="break"><p>{T.talk}</p><Cap of="break" /></div>
      {Array.from({ length: PLATES.herbs }, (_, i) => <div key={i} className="hb" ref={b('herb' + i)}><p ref={b(`herb${i}n`)} /><b /><em>{S.got}</em><em className="red">{S.marked}</em></div>)}
      <div className="fp rift" ref={b('rift')}><p>{S.rift}</p></div>
      {Array.from({ length: PLATES.souls }, (_, i) => <div key={i} className="fp" ref={b('soul' + i)}><small ref={b(`soul${i}r`)} /><p ref={b(`soul${i}n`)} /><i /></div>)}
      <div className="rd" ref={b('read')}><b /><em ref={b('readf')} /><small ref={b('readr')} /><p className="who" ref={b('readn')} /><div className="lines"><span ref={b('reada')} /><span ref={b('readb')} /></div><div className="stir"><span ref={b('reads')} /><span ref={b('readk')} /><u /></div></div>
      <div className="wd" ref={b('ward')}><small ref={b('wardg')} /><p ref={b('wardn')} /><div className="stars"><Flourish /><span><b /><i /><u /></span><Flourish flip /></div><em ref={b('wardr')} /></div>
      <div className="collect steal" ref={b('steal')} data-act="break"><p>{S.steal}</p><Cap of="break" /></div>
      <div className="bossbar" ref={b('boss')}>
        <div className="bossname">{T.boss}</div>
        <div className="bosshp">{['bed', 'lag', 'fill'].map((k) => <svg key={k} className={k} viewBox={`0 0 ${VEIN.long} 32`} preserveAspectRatio="none"><path className="root" d={BRAID.wide} /><path className="thorn" d={BRAID.thorns} />{k !== 'lag' && <><path className="vein" d={BRAID.wide} /><path className="thin" d={BRAID.thin} /></>}{k === 'fill' && <path className="lit" d={BRAID.wide} />}</svg>)}<i className="spark" /></div>
        <div className="bossmarks">{['burn', 'seal', 'broken'].map((k) => <span key={k} className={'m-' + k}><svg viewBox="-10 -10 20 20"><circle r="6.6" />{[0, 90, 180, 270].map((a) => <path key={a} d="M0-6.4C3.6-6.2 5.9-3.2 5.2.2 4.4-2.6 2.4-4 0-3.6" transform={`rotate(${a})`} />)}</svg></span>)}</div>
      </div>
      <div className="trib" ref={b('trib')}><Drift /><Drift flip /><span className="omen">{T.omen}</span><p>{T.bolts[0]} <strong ref={b('tribn')}>0</strong> {T.bolts[1]}</p><em>{T.red}</em></div>
      <div className="form" ref={b('form')}><small ref={b('formk')} /><p ref={b('formn')} /><em ref={b('formt')} /><i /><Stamp /></div>
      <div className="line" ref={b('line')}><p ref={b('linea')} /><small ref={b('lineb')} /></div>
      <div className="place" ref={b('place')}><p ref={b('placea')} /><span><svg viewBox="0 0 24 24" aria-hidden><path d="M3 5 L20 3 L21 20 L4 21 Z M7 8 C10 5 15 6 17 9 M7 12 C11 9 13 14 17 12 M8 17 C11 13 15 18 17 15 M12 5 L11 19" /></svg><b ref={b('placeb')} /></span></div>
      <div className="toast" ref={b('toast')}><strong ref={b('toasta')} /></div>
      <div className="vitals">
        <div className="prompt" ref={b('prompt')} data-act="break"><Rise /></div>
        <div className="rune" ref={b('rune')}><svg viewBox="0 0 64 32" aria-hidden><path className="chev" d="M12 8 L5 16 L12 24 M18 8 L11 16 L18 24 M52 8 L59 16 L52 24 M46 8 L53 16 L46 24" /><path className="petal" d="M32 15 C27 13 25 7 29 5 C33 4 34 10 32 15 M33 16 C35 11 41 9 43 13 C44 17 38 18 33 16 M32 17 C37 19 39 25 35 27 C31 28 30 22 32 17 M31 16 C29 21 23 23 21 19 C20 15 26 14 31 16" /></svg></div>
        <div className="pips">{Array.from({ length: 5 }, (_, i) => <span key={i} className="pip" ref={b('pip' + i)}><em className="glyph" ref={b('pipg' + i)} /></span>)}</div>
        <div className="hprow"><svg className="thread" ref={b('thread')} viewBox="0 0 12 34" aria-hidden><path className="bare" d={THREAD} /><path pathLength={1} d={THREAD} /><path className="tuft" d="M6 26 L3.4 34 M6 26 L6 35 M6 26 L8.6 34" /></svg><Flourish /><div className="hp" ref={b('hp')}><i className="lag" /><i className="fill" /><i className="segs" /><i className="mark" /></div><Flourish flip /></div>
        <svg className="gauge" ref={b('gauge')} viewBox="0 0 434 58" aria-hidden><defs><linearGradient id="antler" x1="0" x2="1"><stop offset="0" stopColor="#fff4ef" /><stop offset=".55" stopColor="#f0cfcb" /><stop offset="1" stopColor="#fff" /></linearGradient></defs><path className="off" d={ANTLER} /><path className="on" d={ANTLER} /><path className="tips" d={TIPS} /><g className="star"><path className="smear" d="M0 -9 L14 -2 L22 0 L14 2 L0 9 Z" /><path d="M0 -25 L1.7 -2.4 L9 0 L1.7 2.4 L0 25 L-1.7 2.4 L-9 0 L-1.7 -2.4 Z" /></g></svg>
      </div>
      <Realm />
      <div className="arms" ref={b('arms')} data-arm="jian">
        <div className="nodes">{KINDS.map((k) => <span key={k} style={{ ['--c' as string]: ELEMENTS[k].color }}><Glyph g={k} /><Cap of={NODE[KINDS.indexOf(k)]!} /></span>)}</div>
        <div className="seal"><svg viewBox="0 0 150 74" aria-hidden>
          <path className="arc" d="M39 3 C29 14 27 24 28 33 C31 22 34 13 40 5 Z M28 37 C29 48 33 56 41 64 C35 54 32 46 31 38 Z M111 3 C121 14 123 24 122 33 C119 22 116 13 110 5 Z M122 37 C121 48 117 56 109 64 C115 54 118 46 119 38 Z" />
          <path className="cloud" d="M58 66 C62 60 68 62 68 66 C68 70 62 70 62 67 M92 66 C88 60 82 62 82 66 C82 70 88 70 88 67 M68 66 C72 60 78 60 82 66 M54 67 C50 63 47 65 47 68 M96 67 C100 63 103 65 103 68" /></svg><Hilts /></div>
        <span className="trade"><Cap of="swap" /><span className="art"><Cap of="art" /></span></span>
      </div>
      <pre className="dbg" ref={b('dbg')} />
      <DebugFlag />
    </div>
  );
});
/** The hilt in hand, put together from the same parts as on the forge. It only changes there. */
export function Hilts() { const { forge } = useUi(); return forge && ARMS.map((w) => <div key={w} className={`hilt ${w}`}><Weapon smith={forge.smith} id={w} fit={forge.fit[w]} /></div>); }
const NODE = ['n1', 'n2', 'n3', 'n4'] as const;
function Rise() { const { touch } = useUi(), W = useWords(); return touch ? W.hud.rise : named(W.hud.riseKey, W); }
function Realm() {
  const { realm } = useUi(), { id } = REALMS[realm]!, W = useWords();
  return <div className="realm"><svg viewBox="0 0 100 100" aria-hidden><defs><linearGradient id="jade" x1="0" x2="1" y2="1"><stop offset="0" stopColor="#9db45a" /><stop offset=".45" stopColor="#4d6a24" /><stop offset="1" stopColor="#1f2f12" /></linearGradient></defs><circle cx="50" cy="50" r="42" /><circle className="inner" cx="50" cy="50" r="39.6" /><circle className="ticks" cx="50" cy="50" r="37.6" /><ellipse className="jade" cx="7" cy="51" rx="9" ry="15" transform="rotate(24 7 51)" /></svg><div className="plaque" style={{ clipPath: FRAY }}><Glyph g={id} /></div><p>{W.realms[id]}</p></div>;
}
function DebugFlag() { const { debug } = useUi(); return debug ? <style>{'.dbg{display:block}'}</style> : null; }
