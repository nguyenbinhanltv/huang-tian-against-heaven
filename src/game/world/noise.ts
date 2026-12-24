import * as THREE from 'three';
import { clamp, smooth } from '../util';

/** Tileable value noise used on the CPU (masks) and baked into one RGBA texture for every shader. */
function hash(x: number, y: number, s: number) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function vnoise(x: number, y: number, per: number, seed: number) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi; const m = (a: number) => ((a % per) + per) % per;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(m(xi), m(yi), seed), b = hash(m(xi + 1), m(yi), seed), c = hash(m(xi), m(yi + 1), seed), d = hash(m(xi + 1), m(yi + 1), seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
export function fbm(x: number, y: number, per: number, seed: number, oct = 4) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { s += a * vnoise(x, y, per, seed + i); n += a; x *= 2; y *= 2; per *= 2; a *= 0.5; } return s / n; }

/** What a shader asks of the soft noise when it wants a slope: R its height, G and B how it leans along u and v. One look-up instead of three. The smaller pictures are made here, because not every card can shrink one of these itself. */
function lean(h: Float32Array, size: number) {
  let d = new Float32Array(size * size * 4); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const at = (i: number, j: number) => h[((y + j + size) % size) * size + ((x + i + size) % size)]!, k = (y * size + x) * 4; d[k] = at(0, 0); d[k + 1] = (at(1, 0) - at(-1, 0)) * size / 2; d[k + 2] = (at(0, 1) - at(0, -1)) * size / 2; }
  const mips: { data: Uint16Array<ArrayBuffer>; width: number; height: number }[] = []; for (let n = size; ; n >>= 1) { mips.push({ data: Uint16Array.from(d, (v) => THREE.DataUtils.toHalfFloat(v)), width: n, height: n }); if (n === 1) break; const s = n >> 1, q = new Float32Array(s * s * 4); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) for (let c = 0; c < 3; c++) { const a = (y * 2 * n + x * 2) * 4 + c; q[(y * s + x) * 4 + c] = (d[a]! + d[a + 4]! + d[a + n * 4]! + d[a + n * 4 + 4]!) / 4; } d = q; }
  const t = new THREE.DataTexture(mips[0]!.data, size, size, THREE.RGBAFormat, THREE.HalfFloatType); t.mipmaps = mips; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.name = 'lean'; t.needsUpdate = true; return t;
}

/** R: soft fbm, G: ridged cracks, B: cell noise, A: fine grain. `lean` is made of R. */
export function makeNoiseTexture(size = 256) {
  const d = new Uint8Array(size * size * 4), soft = new Float32Array(size * size); const N = 8; const pts: [number, number][] = [];
  for (let i = 0; i < N * N; i++) pts.push([hash(i, 1, 9), hash(i, 2, 9)]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, k = (y * size + x) * 4;
    d[k] = (soft[k >> 2] = clamp((fbm(u * 4, v * 4, 4, 1, 5) - 0.2) / 0.6)) * 255;
    let r = 0, a = 0.6; for (let o = 0; o < 4; o++) { const p = 5 << o; r += a * (1 - Math.abs(vnoise(u * p, v * p, p, 20 + o) * 2 - 1)); a *= 0.45; } d[k + 1] = clamp((r - 0.35) / 0.75) * 255;
    let best = 9; const cx = Math.floor(u * N), cy = Math.floor(v * N);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const gx = cx + i, gy = cy + j, q = pts[(((gy % N) + N) % N) * N + (((gx % N) + N) % N)]!; best = Math.min(best, Math.hypot(gx + q[0] - u * N, gy + q[1] - v * N)); }
    d[k + 2] = clamp(best) * 255; d[k + 3] = clamp((fbm(u * 24, v * 24, 24, 50, 3) - 0.2) / 0.6) * 255;
  }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return { noise: t, lean: lean(soft, size) };
}

export const PLATFORM_R = 8.6;
/** Winding dirt path through the field; 1 on the path, 0 in deep grass. */
export function pathMask(x: number, z: number) {
  const c = 5.2 * Math.sin(z * 0.115 + 0.6) + 1.5 * Math.sin(z * 0.31), w = 2.6 + 1.2 * Math.sin(z * 0.21 + 2);
  const c2 = 3.8 * Math.sin(x * 0.13 + 1.1) - 1.5, w2 = 1.7 + 0.8 * Math.sin(x * 0.27);
  const n = (fbm(x * 0.22 + 40, z * 0.22 + 40, 4096, 5, 3) - 0.5) * 5.5;
  return Math.max(1 - smooth(w - 1, w + 1.3, Math.abs(x - c) + n), (1 - smooth(w2 - 1, w2 + 1.2, Math.abs(z - c2) + n)) * 0.92, 1 - smooth(PLATFORM_R + 0.1, PLATFORM_R + 2.4, Math.hypot(x, z) + n * 0.4));
}
export const grassDensity = (x: number, z: number) => (1 - pathMask(x, z)) * smooth(0.16, 0.42, fbm(x * 0.35 + 9, z * 0.35 + 9, 4096, 11, 3)) * (Math.hypot(x, z) < PLATFORM_R + 0.4 ? 0 : 1);
/** Rust and ochre drifts mixed into the lavender. */
export const rustMask = (x: number, z: number) => smooth(0.55, 0.7, fbm(x * 0.1 + 70, z * 0.1 + 20, 4096, 31, 3));

export const MASK_SIZE = 80;
export function makeMaskTexture(colliders: number[][], n = 256) {
  const d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * MASK_SIZE, z = ((j + 0.5) / n - 0.5) * MASK_SIZE, k = (j * n + i) * 4; let ao = 1;
    for (const c of colliders) ao = Math.min(ao, 0.35 + 0.65 * smooth(c[2]! * 0.75, c[2]! * 1.25 + 0.7, Math.hypot(x - c[0]!, z - c[1]!)));
    d[k] = grassDensity(x, z) * 255; d[k + 1] = rustMask(x, z) * 255; d[k + 2] = ao * 255; d[k + 3] = pathMask(x, z) * 255;
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
