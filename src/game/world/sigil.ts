import * as THREE from 'three';
import { Rng, TAU } from '../util';

const N = 512;
/** [ref X-ExsgwHKQ8 53.6 s] The diagram a formation is drawn with: bars of the old hexagrams, some of them broken and some tied by a spine, short hooks between them, and a few lines that wander through it all like rivers on a map. White is where the light lies thickest, so that whoever draws it can tear the edges. */
export function makeSigilTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d')!, r = new Rng(53), at: [number, number, number][] = []; x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.globalCompositeOperation = 'lighten'; x.lineCap = x.lineJoin = 'round';
  /** One brush stroke through `p`: a soft skirt, then the line itself. */
  const stroke = (p: [number, number][], w: number) => { for (const [k, v] of [[2.6, 70], [1.7, 130], [1, 255]] as const) { x.strokeStyle = `rgb(${v} ${v} ${v})`; x.lineWidth = w * k; x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); } };
  const free = (a: number, b: number, q: number) => Math.hypot(a - N / 2, b - N / 2) < N * 0.44 - q && at.every(([u, v, w]) => Math.hypot(u - a, v - b) > w + q);
  for (let i = 0; i < 3; i++) { // the rivers, thick and thin by turns
    let a = (i / 3) * TAU + r.range(-0.3, 0.3), px = N / 2 + Math.cos(a) * N * 0.42, py = N / 2 + Math.sin(a) * N * 0.42; a += Math.PI + r.range(-0.5, 0.5); let turn = 0;
    for (let j = 0; j < 26; j++) { turn = turn * 0.6 + r.range(-0.42, 0.42); a += turn; const d = Math.hypot(px - N / 2, py - N / 2); if (d > N * 0.40 && j > 3) a = Math.atan2(N / 2 - py, N / 2 - px) + r.range(-0.8, 0.8); const qx = px + Math.cos(a) * 14, qy = py + Math.sin(a) * 14; stroke([[px, py], [qx, qy]], 2.2 + 5.6 * Math.abs(Math.sin(j * 0.55 + i * 2)) * r.range(0.6, 1)); if (j % 3 === 0) at.push([qx, qy, 6]); px = qx; py = qy; }
  }
  for (let i = 0, tries = 0; i < 17 && tries < 900; tries++) { // the hexagrams
    const a = r.range(0, TAU), d = Math.sqrt(r.next()) * N * 0.42, cx = N / 2 + Math.cos(a) * d, cy = N / 2 + Math.sin(a) * d, s = r.range(15, 24); if (!free(cx, cy, s)) continue; i++; at.push([cx, cy, s]); const t = r.range(0, TAU), ux = Math.cos(t), uy = Math.sin(t), n = r.int(2, 4), w = r.range(2.3, 3.6), P = (u: number, v: number): [number, number] => [cx + ux * u - uy * v, cy + uy * u + ux * v];
    for (let j = 0; j < n; j++) { const v = (j - (n - 1) / 2) * (s * 1.7) / n, l = s * r.range(0.6, 1); if (r.next() < 0.4) { stroke([P(-l, v), P(-l * 0.22, v + r.range(-1, 1))], w); stroke([P(l * 0.22, v), P(l, v + r.range(-2, 2))], w); } else stroke([P(-l, v + r.range(-2, 2)), P(0, v), P(l, v + r.range(-2, 2))], w); } if (r.next() < 0.45) stroke([P(r.range(-4, 4), -s * 0.95), P(0, s * 0.95)], w * 0.9);
  }
  for (let i = 0, tries = 0; i < 26 && tries < 900; tries++) { const a = r.range(0, TAU), d = Math.sqrt(r.next()) * N * 0.44, cx = N / 2 + Math.cos(a) * d, cy = N / 2 + Math.sin(a) * d, s = r.range(7, 13); if (!free(cx, cy, s)) continue; i++; at.push([cx, cy, s]); const t = r.range(0, TAU), b = t + r.sign() * r.range(0.6, 1.5); stroke([[cx - Math.cos(t) * s, cy - Math.sin(t) * s], [cx, cy], [cx + Math.cos(b) * s, cy + Math.sin(b) * s]], r.range(1.9, 3.2)); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.name = 'sigil'; return t;
}
