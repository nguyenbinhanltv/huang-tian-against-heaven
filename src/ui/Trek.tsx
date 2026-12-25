import type { HudBridge } from '../game/hud';
import { wend } from '../game/trek';
import { TREK } from '../game/tuning';

const W = TREK.wide, L = TREK.lap, MID = 640;
/** The same hand every time: a road that looked different whenever the language changed would not be a road. */
const hand = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
const n = (v: number) => v.toFixed(1);
/** One stroke of a brush along the road, `off` to its side: a closed outline, thick where the brush was pressed. */
function stroke(off: number, thick: number, seed: number, from = 0, to = L * 2) {
  const r = hand(seed), up: string[] = [], down: string[] = []; let w = thick;
  for (let x = from; x <= to; x += 16) { const end = Math.min(1, (x - from) / 40, (to - x) / 40 + 0.05), y = MID + wend(x) + off + r() * 1.6; w = Math.max(thick * 0.3, Math.min(thick * 1.7, w + r() * thick * 0.7)); up.push(`${x} ${n(y - w * 0.5 * end)}`); down.unshift(`${x} ${n(y + w * 0.5 * end)}`); }
  return `M${up.join('L')}L${down.join('L')}Z`;
}
/** Everything that is repeated has to begin again where it ended. */
const twice = (f: (x0: number) => string) => f(0) + f(L);
const ROAD = stroke(-19, 6, 11) + stroke(21, 8, 23), DRY = (() => { const r = hand(41); let d = ''; for (let i = 0; i < 46; i++) { const x = Math.abs(r() * 2) * L, long = 50 + Math.abs(r()) * 260, off = r() * 30; for (const k of [0, L]) if (x + k + long < L * 2) d += stroke(off, 1.6, 100 + i, Math.round(x + k), Math.round(x + k + long)); } return d; })();
const GRASS = (() => { const r = hand(77); const L1: [number, number, number][] = []; for (let i = 0; i < 40; i++) { const s = r() > 0 ? 1 : -1; L1.push([Math.abs(r() * 2) * L, s > 0 ? 34 + Math.abs(r()) * 80 : -27 - Math.abs(r()) * 26, 0.6 + Math.abs(r())]); }
  return twice((k) => L1.map(([x, y, s]) => { const at = MID + wend(x) + y; return [-9, -3, 4, 10].map((lean, i) => `M${n(x + k + i * 2 * s)} ${n(at)}q${n(lean * 0.2 * s)} ${n(-9 * s)} ${n(lean * s)} ${n(-(13 + (i % 2) * 7) * s)}`).join(''); }).join('')); })();
/** Bare trees, bent by the same wind. */
const TREES = twice((k) => [[330, -34, 1], [1010, -30, 0.72], [1370, -38, 1.18]].map(([x, y, s]) => { const p = (a: number, b: number) => `${n(x! + k + a * s!)} ${n(MID + wend(x!) + y! + b * s!)}`; return `M${p(-7, 4)}C${p(-3, -30)} ${p(-10, -56)} ${p(4, -88)}L${p(9, -88)}C${p(0, -56)} ${p(8, -30)} ${p(9, 4)}Z M${p(2, -70)}Q${p(22, -96)} ${p(58, -104)}Q${p(26, -90)} ${p(6, -62)}Z M${p(4, -86)}Q${p(-4, -112)} ${p(-28, -124)}Q${p(4, -118)} ${p(9, -86)}Z M${p(7, -84)}Q${p(26, -120)} ${p(66, -134)}Q${p(34, -112)} ${p(10, -80)}Z M${p(1, -52)}Q${p(-20, -66)} ${p(-38, -64)}Q${p(-16, -60)} ${p(1, -44)}Z`; }).join(''));
/** Hills, washed in from their ridge downwards. */
const ridge = (seed: number, y: number, high: number) => { const r = hand(seed), h = [0, 0, 0, 0, 0].map(() => [Math.abs(r()) * high, r() * 6] as const), at = (x: number) => y - h.reduce((s, [a, q], i) => s + a * (0.5 + 0.5 * Math.sin((x / L) * Math.PI * 2 * (i + 1) + q)), 0); let d = `M0 ${n(at(0))}`; for (let x = 20; x <= L * 2; x += 20) d += `L${x} ${n(at(x) + (x % L ? r() * 3 : 0))}`; return [d, d + `L${L * 2} ${y + 60}L0 ${y + 60}Z`] as const; };
const FAR = ridge(5, 470, 130), NEAR = ridge(9, 560, 90);

/** The road between two lands, on one long sheet that is pulled along under him. HudBridge moves it. */
export function Trek({ hud }: { hud: HudBridge }) {
  return (
    <div className="trek" ref={hud.bind('trek')} aria-hidden>
      <svg className="tkmap" viewBox={`0 0 ${W} 900`} preserveAspectRatio="xMidYMid slice">
        <defs>{[['wash1', '#54557a', 0.55], ['wash2', '#6c6d94', 0.5]].map(([id, c, o]) => <linearGradient key={id} id={id as string} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c as string} stopOpacity={o as number} /><stop offset="1" stopColor={c as string} stopOpacity="0" /></linearGradient>)}</defs>
        <g className="tk1"><path fill="url(#wash1)" d={FAR[1]} /><path className="tkline" d={FAR[0]} /></g><g className="tk2"><path fill="url(#wash2)" d={NEAR[1]} /><path className="tkline" d={NEAR[0]} /></g>
        <g className="tk3"><path className="tktree" d={TREES} /><path className="tkroad" d={ROAD} /><path className="tkdry" d={DRY} /><path className="tkgrass" d={GRASS} /></g>
      </svg>
      <svg className="tkman" viewBox={`0 0 ${W} 900`} preserveAspectRatio="xMidYMid slice"><g className="tkat"><g transform={`translate(${W * TREK.at} ${MID + 4}) scale(1.22)`}>
        <ellipse cx="0" cy="2" rx="30" ry="4" fill="#0008" /><g className="tklegs"><path d="M-3-30L-5-2L5-1" /><path d="M3-30L2-2L12-1" /></g>
        <g className="tkbody"><path className="tkcase" d="M-30-44L16-88" /><path className="tkcoat" d="M-10-92C-15-64-22-38-37-13C-30-15-26-9-20-12C-14-8-8-13-2-9C4-13 10-8 17-12C15-40 14-66 10-92Z" /><path className="tkfold" d="M-6-84C-9-56-14-36-24-15M1-84C0-56-2-34-5-13M7-84C8-58 9-34 11-13" /><path className="tkarm" d="M8-86C16-74 19-62 15-49L9-50C12-62 9-72 2-82Z" /><path className="tkfur" d="M-15-90C-18-97-9-102-1-100C7-103 15-98 13-91C15-86 6-84 0-86C-7-83-15-85-15-90Z" /><path className="tkhair" d="M8-117C2-123-8-120-9-112C-14-104-15-90-27-74C-17-78-11-85-7-95L3-99C9-102 11-111 8-117Z" /><path className="tkface" d="M8-115C12-111 12-107 10-103C7-99 2-99 1-103C3-107 4-112 8-115Z" /></g>
      </g></g></svg>
      <div className="tkrain">{Array.from({ length: 16 }, (_, i) => <i key={i} />)}</div>
    </div>);
}
