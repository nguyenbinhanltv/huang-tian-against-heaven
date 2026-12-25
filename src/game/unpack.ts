/** The parts of a glTF file this needs to know about. */
interface Layout { bufferViews: { byteOffset?: number; byteStride?: number }[]; accessors: { bufferView?: number; byteOffset?: number; componentType: number; type: string; count: number }[]; meshes?: { primitives: { attributes: Record<string, number>; indices?: number }[] }[] }
/** One list in a model's data: `n` entries of `parts` numbers, each `w` bytes wide, `step` bytes from one entry to the next. `idx` marks the corners of triangles, `i` says which accessor it is. Places know the corners of the triangles they belong to (`by`), shades the places they lie on (`on`), if there is no doubt which. */
export interface List { i: number; at: number; n: number; parts: number; w: number; step: number; idx: boolean; by?: List; on?: List }

const WIDTH: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, PARTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
/** First word of a packed model, "HTP2", where a plain one says "glTF". It changes with the way models are packed: whoever holds a game from before a release then hears that a model does not load, instead of seeing it torn. */
export const PACKED = 0x32505448;
/** How a list is kept, in the byte before it. Up to 16 it is the bits of a grid coarser than the 16 the numbers have, and with NEAR on top places guessed from the triangles round about; PLAIN is the numbers as they are. From AIM on they are directions, and what goes beyond it is the bits of the grid those are found on; from HUE on shades, and what goes beyond it is how many steps there are from black to full. */
export const PLAIN = 0, NEAR = 16, TURN = 33, BEAT = 34, AIM = 64, HUE = 128;
/** Steps from the middle to the edge of a number in a quaternion. And how many beats a second has. */
export const ARC = 16383, BEATS = 60;
/** Steps from the middle to the edge of the folded octahedron a direction is found on. */
export const fine = (way: number) => (1 << (way - AIM - 1)) - 1;
/** What a step of shade stands for. They lie closer together in the dark, where the eye tells them apart. */
export const shade = (step: number, way: number) => Math.round((step / (way - HUE)) ** 2 * 255);
/** Milliseconds at a stretch, so that a fight going on meanwhile does not notice, and how many entries are done between two looks at the clock. */
const SPELL = 2, LOT = 8192;

/** Every list of a model, in the order they are packed: corners first, then places, then the rest, so that each finds what it leans on. scripts/pack.ts goes by the same. */
export function lists(j: Layout): List[] {
  const corners = new Set((j.meshes ?? []).flatMap((m) => m.primitives.map((p) => p.indices))), seen = new Set<number>(), out: List[] = [];
  j.accessors.forEach((a, i) => { if (a.bufferView === undefined) return; const v = j.bufferViews[a.bufferView]!, w = WIDTH[a.componentType]!, parts = PARTS[a.type]!, at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); if (!seen.has(at)) { seen.add(at); out.push({ i, at, n: a.count, parts, w, step: v.byteStride ?? parts * w, idx: corners.has(i) }); } });
  const start = (a: number | undefined) => { const q = a === undefined ? undefined : j.accessors[a]; return q?.bufferView === undefined ? undefined : out.find((l) => l.at === (j.bufferViews[q.bufferView!]!.byteOffset ?? 0) + (q.byteOffset ?? 0)); }, places = new Set<List>(), doubt = new Set<List>();
  for (const m of j.meshes ?? []) for (const { attributes: a, indices } of m.primitives) { const p = start(a.POSITION), c = start(indices), s = start(a.COLOR_0); if (!p) continue; places.add(p); if (!c || (p.by && p.by !== c)) doubt.add(p); p.by = c; if (s && s !== p && s.n === p.n) { if (s.on && s.on !== p) doubt.add(s); s.on = p; } }
  for (const l of doubt) l.by = l.on = undefined; const rank = (l: List) => (l.idx ? 0 : places.has(l) ? 1 : 2); return out.sort((a, b) => rank(a) - rank(b));
}

/** How many triangles back somebody looks for the one on the other side of an edge. */
const BACK = 32;
/**
 * Goes from triangle to triangle and tells of every corner that is new, in the order of their numbers, where it can be expected. Half the corners of a rock lie where another one lies already, with another direction: `back` says how many corners ago, 0 being a place nobody has been to.
 * Such a new place is expected where it would close a parallelogram with the triangle on the other side of the edge; failing that, half way between the two corners it is joined to, or at the one there is.
 * scripts/pack.ts goes the same way with all the places in hand, src/game/unpack.ts finds them as it goes; so both expect the same.
 */
export class Way {
  /** The next new corner, the next triangle, and the next new place. */ private i = 0; private t = 0; private m = 0; private at = 0; /** Which place a corner lies in, by the first corner that lay there. */ private id: Int32Array; private tri = new Int32Array(BACK * 3).fill(-1); /** The corner each one is most like: in the same place, or joined to it. */ readonly like: Int32Array;
  private corners: ArrayLike<number>; private n: number; /** Three numbers to a corner. */ private place: Int32Array; private back: Int32Array; /** Three numbers to a new place: how far it lies from where it is expected. */ private off: Int32Array; private find: boolean;
  /** With `find` it fills `place` from `off`, without it `off` from `place`. */
  constructor(corners: ArrayLike<number>, n: number, place: Int32Array, back: Int32Array, off: Int32Array, find: boolean) { this.corners = corners; this.n = n; this.place = place; this.back = back; this.off = off; this.find = find; this.id = new Int32Array(n); this.like = new Int32Array(n); } // written out, because Node reads this file as it is
  /** On to triangle `end`, or to the last one. True when all corners have been met. */
  go(end: number): boolean {
    const { corners: C, id, tri } = this, all = C.length / 3, stop = Math.min(all, end); let t = this.t, o = t * 3, r = this.at, i = this.i;
    for (; t < stop; t++, o += 3) {
      const a = C[o]!, b = C[o + 1]!, c = C[o + 2]!; if (a === i) { const p = b < i ? b : -1, q = c < i ? c : -1; if (p < 0) this.enter(i++, q, -1, r); else this.enter(i++, p, q, r); } if (b === i) { this.enter(i, a, c < i ? c : -1, r); i++; } if (c === i) this.enter(i++, a, b, r);
      tri[r] = id[a]!; tri[r + 1] = id[b]!; tri[r + 2] = id[c]!; r += 3; if (r === BACK * 3) r = 0;
    }
    this.t = t; this.at = r; if (t === all) while (i < this.n) this.enter(i++, -1, -1, r); this.i = i; return t === all;
  }
  /** `p` and `q` are the corners of its triangle that are known, `at` is where the next triangle will be put down. */
  private enter(i: number, p: number, q: number, at: number) {
    const P = this.place, id = this.id, d = this.back[i]!, f = i * 3; if (d) { const s = i - d, g = s * 3; this.like[i] = s; id[i] = id[s]!; P[f] = P[g]!; P[f + 1] = P[g + 1]!; P[f + 2] = P[g + 2]!; return; }
    id[i] = i; if (p < 0) p = i - 1; this.like[i] = p > q ? (p < 0 ? 0 : p) : q; let x = 0, y = 0, z = 0;
    if (p >= 0) { const a = p * 3; x = P[a]!; y = P[a + 1]!; z = P[a + 2]!; if (q >= 0) {
      const tri = this.tri, b = q * 3, u = id[p]!, v = id[q]!; let w = -1; for (let s = 0, r = at; s < BACK; s++) { r = r ? r - 3 : BACK * 3 - 3; const j = tri[r]!, k = tri[r + 1]!, l = tri[r + 2]!; if (j === u) w = k === v ? l : l === v ? k : -1; else if (k === u) w = j === v ? l : l === v ? j : -1; else if (l === u) w = j === v ? k : k === v ? j : -1; if (w >= 0) break; }
      x += P[b]!; y += P[b + 1]!; z += P[b + 2]!; if (w >= 0) { w *= 3; x -= P[w]!; y -= P[w + 1]!; z -= P[w + 2]!; } else { x >>= 1; y >>= 1; z >>= 1; }
    } }
    const O = this.off, m = this.m; this.m = m + 3; if (this.find) { P[f] = x + O[m]!; P[f + 1] = y + O[m + 1]!; P[f + 2] = z + O[m + 2]!; } else { O[m] = P[f]! - x; O[m + 1] = P[f + 1]! - y; O[m + 2] = P[f + 2]! - z; }
  }
}
/** Somebody else's turn. */
export const breath = () => new Promise<void>((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); }); // unlike a timer, not held back on a page nobody sees

/**
 * Undo scripts/pack.ts and give back the .glb it was made from. A plain .glb, as the dev server sends it, passes through.
 * Packed, a column holds differences instead of values, the low bytes of all of them first: long runs of small numbers, which gzip squeezes to half. A corner says how far it lies behind the newest one, 0 being a new one. Places, and the shades on them, are told by how far they lie from where the triangles round about would have them (`Way`).
 * Some numbers are finer than anybody can see, and those come back a hair off: places on a body to half a millimetre, directions on it (two numbers instead of three) to a sixth of a degree, turns to a hundredth. The ground and what stands on it come back a little further off, the shapes on the horizon most of all.
 */
export async function unpack(file: ArrayBuffer): Promise<ArrayBuffer> {
  const head = new DataView(file); if (head.getUint32(0, true) !== PACKED) return file;
  const json = head.getUint32(12, true), bin = 28 + json, src = new Uint8Array(file), out = new ArrayBuffer(head.getUint32(8, true)), u8 = new Uint8Array(out), u16 = new Uint16Array(out, 0, out.byteLength >> 1), i16 = new Int16Array(out, 0, out.byteLength >> 1), u32 = new Uint32Array(out, 0, out.byteLength >> 2), f32 = new Float32Array(out, 0, out.byteLength >> 2);
  u8.set(src.subarray(0, bin)); u32[0] = 0x46546c67; let p = bin, from = performance.now(); const rest = () => performance.now() - from > SPELL, wake = () => { from = performance.now(); };
  /** Math.round for what fits into two bytes, and several times as fast. */ const near = (v: number) => ((v + 32768.5) | 0) - 32768;
  /** The difference in row `i` of a column of two bytes. */ const two = (at: number, n: number, i: number) => { const d = src[at + i]! | (src[at + n + i]! << 8); return (d >>> 1) ^ -(d & 1); };
  const walks = new Map<List, Way>(); for (const l of lists(JSON.parse(new TextDecoder().decode(src.subarray(20, 20 + json))) as Layout)) {
    const { at, n, parts, w, step, idx } = l, way = src[p++]!, shift = w >> 1, hop = step >> shift, first = (bin + at) >> shift;
    if (way > NEAR && way < TURN) {
      const c = l.by!, s = (bin + c.at) >> (c.w >> 1), k = 32767 / ((1 << (way - NEAR - 1)) - 1), P = new Int32Array(n * 3), back = new Int32Array(n); let m = 0; for (let i = 0; i < n; i++) if (!(back[i] = src[p + i]! | (src[p + n + i]! << 8))) m++; p += 2 * n; const off = new Int32Array(m * 3); for (let c = 0; c < 3; c++, p += 2 * m) for (let i = 0, o = c; i < m; i++, o += 3) off[o] = two(p, m, i); if (rest()) { await breath(); wake(); }
      const go = new Way((c.w === 1 ? u8 : c.w === 2 ? u16 : u32).subarray(s, s + c.n), n, P, back, off, true); walks.set(l, go);
      for (let t = LOT; !go.go(t); t += LOT) if (rest()) { await breath(); wake(); }
      for (let q = first, i = 0, o = 0; i < n; ) { for (const end = Math.min(n, i + LOT); i < end; i++, q += hop, o += 3) { i16[q] = near(P[o]! * k); i16[q + 1] = near(P[o + 1]! * k); i16[q + 2] = near(P[o + 2]! * k); } if (rest()) { await breath(); wake(); } }
    } else if (way > HUE && l.on && walks.has(l.on)) {
      const like = walks.get(l.on)!.like, v = new Uint8Array(n), lit = Uint8Array.from({ length: 256 }, (_, s) => shade(Math.min(s, way - HUE), way)); for (let c = 0; c < parts; c++, p += n) for (let q = first + c, i = 0; i < n; ) { for (const end = Math.min(n, i + LOT); i < end; i++, q += hop) { const d = src[p + i]!; v[i] = (i ? v[like[i]!]! : 0) + ((d >>> 1) ^ -(d & 1)); u8[q] = c < 3 ? lit[v[i]!]! : v[i]!; } if (rest()) { await breath(); wake(); } }
    } else if (way > AIM && way < HUE) { const F = fine(way); // where the direction meets an octahedron, its lower half folded out flat
      const v = p + 2 * n; let q = first, a = 0, b = 0; for (let i = 0; i < n; ) { for (const end = Math.min(n, i + LOT); i < end; i++, q += hop) { a += two(p, n, i); b += two(v, n, i); let x = a / F, y = b / F; const z = 1 - Math.abs(x) - Math.abs(y), t = z < 0 ? -z : 0; x += x < 0 ? t : -t; y += y < 0 ? t : -t; const k = 32767 / Math.sqrt(x * x + y * y + z * z); i16[q] = near(x * k); i16[q + 1] = near(y * k); i16[q + 2] = near(z * k); } if (rest()) { await breath(); wake(); } }
      p += 4 * n;
    } else if (way === TURN) {
      const p1 = p + 2 * n, p2 = p1 + 2 * n, p3 = p2 + 2 * n; let q = first, x = 0, y = 0, z = 0, s = 0; for (let i = 0; i < n; ) { for (const end = Math.min(n, i + LOT); i < end; i++, q += hop) { x += two(p, n, i); y += two(p1, n, i); z += two(p2, n, i); s += two(p3, n, i); const k = 1 / Math.sqrt(x * x + y * y + z * z + s * s); f32[q] = x * k; f32[q + 1] = y * k; f32[q + 2] = z * k; f32[q + 3] = s * k; } if (rest()) { await breath(); wake(); } }
      p += 8 * n;
    } else for (let c = 0; c < parts; c++) {
      let q = first + c, x = 0, i = 0; const wide = way && way < HUE ? 2 : w, lit = way > HUE && c < 3 ? Uint8Array.from({ length: way - HUE + 1 }, (_, s) => shade(s, way)) : null;
      if (way === BEAT) for (; i < n; i++, q += hop) f32[q] = (x += two(p, n, i)) / BEATS;
      else if (lit) while (i < n) { for (const end = Math.min(n, i + LOT); i < end; i++, q += hop) { const d = src[p + i]!; u8[q] = lit[(x += (d >>> 1) ^ -(d & 1))]!; } if (rest()) { await breath(); wake(); } }
      else if (way && way < HUE) { const k = 32767 / ((1 << (way - 1)) - 1); while (i < n) { for (const end = Math.min(n, i + LOT); i < end; i++, q += hop) i16[q] = near((x += two(p, n, i)) * k); if (rest()) { await breath(); wake(); } } }
      else { const to = w === 1 ? u8 : w === 2 ? u16 : u32, p1 = p + n, p2 = p1 + n, p3 = p2 + n; for (; i < n; i++, q += hop) { let d = src[p + i]!; if (w > 1) d |= src[p1 + i]! << 8; if (w > 2) d |= (src[p2 + i]! << 16) | (src[p3 + i]! << 24); if (idx) { to[q] = x - d; if (!d) x++; } else to[q] = x = (x + ((d >>> 1) ^ -(d & 1))) | 0; } }
      p += n * wide; if (rest()) { await breath(); wake(); }
    }
  }
  return out;
}
