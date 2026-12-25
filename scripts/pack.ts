// Make a model small on the wire without anything the browser would have to be allowed to run: the page's policy forbids WebAssembly, which the usual decoders need.
// Triangles are put in an order in which neighbours follow each other, every column of numbers is replaced by the differences from one row to the next, and those are sorted by byte. gzip or brotli does the rest. src/game/unpack.ts undoes it.
// Some numbers are kept coarser than Blender wrote them, but never so that it could be seen: see `ways`. What comes back is held against what went in, and a difference larger than that stops the build.
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { AIM, ARC, BEAT, BEATS, HUE, NEAR, PACKED, PLAIN, TURN, Way, fine, lists, shade, unpack, type List } from '../src/game/unpack.ts';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).setLogger(new Logger(Logger.Verbosity.ERROR));
/** How finely a model is kept: metres between two `place`s a corner can have, bits of the grid its directions are found on (`aim`), and how many steps of shade there are from black to full, if not all of them. */
interface Grain { place: number; aim: number; hue?: number }
/** Bodies and what they hold come close to the eye. The ground and what stands on it are never nearer than some ten metres, where a point of the picture is five millimetres wide, and wear a texture over their shades. The shapes on the horizon stand fifty metres off in the haze. */
const BODY: Grain = { place: 0.0005, aim: 10 }, LAND: Grain = { place: 0.002, aim: 9, hue: 90 }, FAR: Grain = { place: 0.008, aim: 8, hue: 45 };
const GRAINS: Record<string, Grain> = { arena: LAND, flora: LAND, herbs: LAND, dell: LAND, peak: LAND, altar: LAND, ledge: LAND, court: LAND, pavilion: LAND, wall: LAND, marsh: LAND, backdrop: FAR };
/** By how many degrees a direction on the finest grid, and a turn, may come back off. */
const OFF = { aim: 0.2, turn: 0.02 };
/** As much of the file's own description as is asked about here. */
interface Doc { scenes?: { nodes?: number[] }[]; nodes?: { mesh?: number; skin?: number; children?: number[]; scale?: number[] }[]; skins?: { inverseBindMatrices?: number }[]; bufferViews: { byteOffset?: number }[]; accessors: { bufferView?: number; byteOffset?: number; normalized?: boolean }[]; meshes?: { primitives: { attributes: Record<string, number>; indices?: number }[] }[]; animations?: { channels: { sampler: number; target: { path: string } }[]; samplers: { input: number; output: number; interpolation?: string }[] }[] }
type Reader = (o: number) => number;

/** Which list is kept in which way: places on a grid (never finer than they are), directions as two numbers instead of three, turns as whole numbers instead of floats, and the moments of a clip, which all lie on a sixtieth of a second, as whole numbers too. */
function ways(j: Doc, f32: Reader, by: Grain): Map<number, number> {
  const out = new Map<number, number>(), size = new Map<number, number>(), start = (i: number) => (j.bufferViews[j.accessors[i]!.bufferView!]!.byteOffset ?? 0) + (j.accessors[i]!.byteOffset ?? 0);
  const walk = (i: number, by: number) => {
    const d = j.nodes![i]!, k = by * Math.max(...(d.scale ?? [1]).map(Math.abs)), bones = d.skin === undefined ? undefined : j.skins![d.skin]!.inverseBindMatrices; let real = k; if (bones !== undefined) { const o = start(bones); real = Math.hypot(f32(o), f32(o + 4), f32(o + 8)); } /* what wears a skin has its measure in there */
    if (d.mesh !== undefined) for (const q of j.meshes![d.mesh]!.primitives) size.set(q.attributes.POSITION!, Math.max(size.get(q.attributes.POSITION!) ?? 0, 2 * real)); for (const c of d.children ?? []) walk(c, k);
  };
  for (const s of j.scenes ?? []) for (const i of s.nodes ?? []) walk(i, 1);
  for (const [i, m] of size) out.set(i, Math.min(14, Math.max(8, Math.ceil(Math.log2(m / by.place)))));
  for (const m of j.meshes ?? []) for (const q of m.primitives) { if (q.attributes.NORMAL !== undefined) out.set(q.attributes.NORMAL, AIM + by.aim); if (by.hue && q.attributes.COLOR_0 !== undefined) out.set(q.attributes.COLOR_0, HUE + by.hue); }
  for (const a of j.animations ?? []) for (const c of a.channels) { const s = a.samplers[c.sampler]!; if (c.target.path === 'rotation' && s.interpolation !== 'CUBICSPLINE') out.set(s.output, TURN); out.set(s.input, BEAT); }
  return out;
}
/** Where a direction meets an octahedron with its lower half folded out flat, on the point of the grid that gives it back best. */
function fold(x: number, y: number, z: number, F: number): [number, number] {
  const l = Math.hypot(x, y, z) || 1, s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1, u = z < 0 ? (1 - Math.abs(y) / s) * (x < 0 ? -1 : 1) : x / s, v = z < 0 ? (1 - Math.abs(x) / s) * (y < 0 ? -1 : 1) : y / s; let best = -2, at: [number, number] = [0, 0];
  for (const a of [Math.floor(u * F), Math.ceil(u * F)]) for (const b of [Math.floor(v * F), Math.ceil(v * F)]) { let X = a / F, Y = b / F; const Z = 1 - Math.abs(X) - Math.abs(Y), t = Math.max(-Z, 0); X += X < 0 ? t : -t; Y += Y < 0 ? t : -t; const d = (X * x + Y * y + Z * z) / Math.hypot(X, Y, Z) / l; if (d > best) { best = d; at = [a, b]; } }
  return at;
}

/** `id` is what the model is called in the manifest; it decides how finely it is kept. */
export async function pack(glb: Uint8Array, id = ''): Promise<Uint8Array> {
  await MeshoptEncoder.ready; const doc = (await io.readBinary(glb)).setLogger(new Logger(Logger.Verbosity.ERROR)); await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }));
  const plain = Uint8Array.from(await io.writeBinary(doc)), src = new DataView(plain.buffer), json = src.getUint32(12, true), bin = 28 + json, out = new Uint8Array(plain.length + 4096), j = JSON.parse(new TextDecoder().decode(plain.subarray(20, 20 + json))) as Doc & Parameters<typeof lists>[0], all = lists(j), want = ways(j, (o) => src.getFloat32(bin + o, true), GRAINS[id] ?? BODY), took = new Map<number, number>(), walks = new Map<List, Way>(); let p = bin;
  /** A column of differences, `w` bytes each. */ const put = (v: ArrayLike<number>, w: number) => { const s = 32 - w * 8, n = v.length; let x = 0; for (let i = 0; i < n; i++) { let d = ((v[i]! - x) << s) >> s; x = v[i]!; d = (d << 1) ^ (d >> 31); for (let b = 0; b < w; b++) out[p + b * n + i] = d >>> (8 * b); } p += n * w; };
  /** The same without the difference: they are differences already. */ const raw = (v: ArrayLike<number>, w: number, fold = true) => { const n = v.length; for (let i = 0; i < n; i++) { const d = fold ? (v[i]! << 1) ^ (v[i]! >> 31) : v[i]!; for (let b = 0; b < w; b++) out[p + b * n + i] = d >>> (8 * b); } p += n * w; };
  for (const l of all) {
    const { i, at, n, parts, w, step, idx } = l, o = bin + at, short = (r: number, c: number) => src.getInt16(o + r * step + c * 2, true), float = (r: number, c: number) => src.getFloat32(o + r * step + c * 4, true), row = Array.from({ length: n }, (_, r) => r); let way = want.get(i) ?? PLAIN;
    if (way === BEAT ? w !== 4 || parts !== 1 || row.some((r) => Math.fround(Math.round(float(r, 0) * BEATS) / BEATS) !== float(r, 0)) : way === TURN ? w !== 4 || parts !== 4 : way > HUE ? w !== 1 || parts < 3 : way !== PLAIN && (w !== 2 || parts !== 3 || !j.accessors[i]!.normalized)) way = PLAIN; else if (way > PLAIN && way <= NEAR && l.by) way += NEAR; took.set(i, way); out[p++] = way;
    if (way > NEAR && way < TURN) {
      const c = l.by!, k = ((1 << (way - NEAR - 1)) - 1) / 32767, P = new Int32Array(n * 3), met = new Map<string, number>(), back = new Int32Array(n), off = new Int32Array(n * 3), corners = Int32Array.from({ length: c.n }, (_, r) => { const q = bin + c.at + r * c.step; return c.w === 1 ? src.getUint8(q) : c.w === 2 ? src.getUint16(q, true) : src.getUint32(q, true); });
      for (const r of row) { for (let a = 0; a < 3; a++) P[r * 3 + a] = Math.round(short(r, a) * k); const key = P.subarray(r * 3, r * 3 + 3).join(), q = met.get(key); if (q !== undefined && r - q < 65536) back[r] = r - q; met.set(key, r); }
      const go = new Way(corners, n, P, back, off, false); go.go(Infinity); walks.set(l, go); raw(back, 2, false); const m = back.reduce((s, b) => s + +!b, 0); for (let a = 0; a < 3; a++) raw(Int32Array.from({ length: m }, (_, r) => off[r * 3 + a]!), 2);
    } else if (way > HUE && l.on && walks.has(l.on)) {
      const like = walks.get(l.on)!.like; for (let c = 0; c < parts; c++) { const v = row.map((r) => { const s = src.getUint8(o + r * step + c); return c < 3 ? Math.round(Math.sqrt(s / 255) * (way - HUE)) : s; }); raw(v.map((s, r) => ((s - (r ? v[like[r]!]! : 0)) << 24) >> 24), 1); }
    } else if (way === BEAT) put(row.map((r) => Math.round(float(r, 0) * BEATS)), 2);
    else if (way === TURN) for (let c = 0; c < 4; c++) put(row.map((r) => Math.round(float(r, c) * ARC)), 2);
    else if (way > HUE) for (let c = 0; c < parts; c++) put(row.map((r) => { const v = src.getUint8(o + r * step + c); return c < 3 ? Math.round(Math.sqrt(v / 255) * (way - HUE)) : v; /* the fourth is no shade: it says what a place is made of, or how far it sways */ }), 1);
    else if (way > AIM) { const F = fine(way), f = row.map((r) => fold(short(r, 0), short(r, 1), short(r, 2), F)); put(f.map((q) => q[0]), 2); put(f.map((q) => q[1]), 2); }
    else if (way) { const k = ((1 << (way - 1)) - 1) / 32767; for (let c = 0; c < 3; c++) put(row.map((r) => Math.round(short(r, c) * k)), 2); }
    else for (let c = 0; c < parts; c++) {
      const read: Reader = w === 1 ? (q) => src.getUint8(q) : w === 2 ? (q) => src.getUint16(q, true) : (q) => src.getUint32(q, true); if (!idx) { put(row.map((r) => read(o + r * step + c * w) | 0), w); continue; }
      let x = 0; for (let r = 0; r < n; r++) { const d = x - read(o + r * step); if (d < 0) throw new Error('pack: a corner nobody has met yet'); if (!d) x++; for (let b = 0; b < w; b++) out[p + b * n + r] = d >>> (8 * b); } p += n * w;
    }
  }
  out.set(plain.subarray(0, bin)); new DataView(out.buffer).setUint32(0, PACKED, true); const packed = out.slice(0, p); same(plain, new Uint8Array(await unpack(packed.buffer)), bin, all, took); return packed;
}
/** What comes back must be what went in: to the byte, or within what `ways` allows. */
function same(was: Uint8Array, now: Uint8Array, bin: number, all: List[], took: Map<number, number>) {
  const bad = (what: string): never => { throw new Error(`pack: ${what} does not come back as it was`); }, a = new DataView(was.buffer), b = new DataView(now.buffer), rest = Uint8Array.from(was); if (now.length !== was.length) bad('the length');
  for (const { i, at, n, parts, w, step } of all) { const way = took.get(i)!; if (way === PLAIN) continue; for (let r = 0; r < n; r++) {
    const o = bin + at + r * step; if (way > HUE) { for (let c = 0; c < parts; c++) { const v = was[o + c]!, k = c < 3 ? shade(Math.round(Math.sqrt(v / 255) * (way - HUE)), way) : v; if (now[o + c] !== k || Math.abs(v - k) > 2 + (Math.sqrt(v / 255) * 255) / (way - HUE)) bad('a shade'); rest[o + c] = k; } continue; }
    const aim = way > AIM, get = (d: DataView, c: number) => (w === 4 ? d.getFloat32(o + c * 4, true) : d.getInt16(o + c * 2, true)), A = Array.from({ length: parts }, (_, c) => get(a, c)), B = A.map((_, c) => get(b, c));
    if (aim || way === TURN) { const len = (v: number[]) => Math.hypot(...v), dot = A.reduce((s, v, c) => s + v * B[c]!, 0) / (len(A) * len(B) || 1), deg = (Math.acos(Math.min(1, Math.abs(dot))) * 180) / Math.PI; if (len(A) && (aim ? dot < 0 || deg > OFF.aim * 2 ** (AIM + 10 - way) : 2 * deg > OFF.turn)) bad(`${aim ? 'a direction' : 'a turn'} (${deg.toFixed(3)}° off)`); }
    else if (way === BEAT ? A[0] !== B[0] : A.some((v, c) => Math.abs(v - B[c]!) > 16383 / ((1 << (way - (way > NEAR ? NEAR : 0) - 1)) - 1) + 1)) bad(way === BEAT ? 'a moment' : 'a place');
    for (let c = 0; c < parts * w; c++) rest[o + c] = now[o + c]!; } }
  if (rest.some((v, i) => v !== now[i])) bad('something'); // padding that is not zero, or a layout nobody thought of
}
