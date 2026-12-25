/** The parts of a glTF file this needs to know about. */
interface Layout { bufferViews: { byteOffset?: number; byteStride?: number }[]; accessors: { bufferView?: number; byteOffset?: number; componentType: number; type: string; count: number }[]; meshes?: { primitives: { indices?: number }[] }[] }
/** One list in a model's data: `n` entries of `parts` numbers, each `w` bytes wide, `step` bytes from one entry to the next. `idx` marks the corners of triangles, `i` says which accessor it is. */
export interface List { i: number; at: number; n: number; parts: number; w: number; step: number; idx: boolean }

const WIDTH: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, PARTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
/** First word of a packed model, where a plain one says "glTF". */
export const PACKED = 0x4b505448;
/** How a list is kept, in the byte before it. Up to 16 it is the bits of a grid coarser than the 16 the numbers have; PLAIN is the numbers as they are. From AIM on they are directions, and what goes beyond it is the bits of the grid those are found on; from HUE on shades, and what goes beyond it is how many steps there are from black to full. */
export const PLAIN = 0, TURN = 33, BEAT = 34, AIM = 64, HUE = 128;
/** Steps from the middle to the edge of a number in a quaternion. And how many beats a second has. */
export const ARC = 16383, BEATS = 60;
/** Steps from the middle to the edge of the folded octahedron a direction is found on. */
export const fine = (way: number) => (1 << (way - AIM - 1)) - 1;
/** What a step of shade stands for. They lie closer together in the dark, where the eye tells them apart. */
export const shade = (step: number, way: number) => Math.round((step / (way - HUE)) ** 2 * 255);
/** Milliseconds at a stretch, so that a fight going on meanwhile does not notice, and how many entries are done between two looks at the clock. */
const SPELL = 2, LOT = 8192;

/** Every list of a model, in the order they are packed. scripts/pack.ts goes by the same. */
export function lists(j: Layout): List[] {
  const corners = new Set((j.meshes ?? []).flatMap((m) => m.primitives.map((p) => p.indices))), seen = new Set<number>(), out: List[] = [];
  j.accessors.forEach((a, i) => { if (a.bufferView === undefined) return; const v = j.bufferViews[a.bufferView]!, w = WIDTH[a.componentType]!, parts = PARTS[a.type]!, at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); if (!seen.has(at)) { seen.add(at); out.push({ i, at, n: a.count, parts, w, step: v.byteStride ?? parts * w, idx: corners.has(i) }); } });
  return out;
}
/** Somebody else's turn. */
export const breath = () => new Promise<void>((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); }); // unlike a timer, not held back on a page nobody sees

/**
 * Undo scripts/pack.ts and give back the .glb it was made from. A plain .glb, as the dev server sends it, passes through.
 * Packed, a column holds differences instead of values, the low bytes of all of them first: long runs of small numbers, which gzip squeezes to half. A corner says how far it lies behind the newest one, 0 being a new one.
 * Some numbers are finer than anybody can see, and those come back a hair off: places on a body to half a millimetre, directions on it (two numbers instead of three) to a sixth of a degree, turns to a hundredth. The ground and what stands on it come back a little further off, the shapes on the horizon most of all.
 */
export async function unpack(file: ArrayBuffer): Promise<ArrayBuffer> {
  const head = new DataView(file); if (head.getUint32(0, true) !== PACKED) return file;
  const json = head.getUint32(12, true), bin = 28 + json, src = new Uint8Array(file), out = new ArrayBuffer(head.getUint32(8, true)), u8 = new Uint8Array(out), u16 = new Uint16Array(out, 0, out.byteLength >> 1), i16 = new Int16Array(out, 0, out.byteLength >> 1), u32 = new Uint32Array(out, 0, out.byteLength >> 2), f32 = new Float32Array(out, 0, out.byteLength >> 2);
  u8.set(src.subarray(0, bin)); u32[0] = 0x46546c67; let p = bin, from = performance.now(); const rest = () => performance.now() - from > SPELL, wake = () => { from = performance.now(); };
  /** The difference in row `i` of a column of two bytes. */ const two = (at: number, n: number, i: number) => { const d = src[at + i]! | (src[at + n + i]! << 8); return (d >>> 1) ^ -(d & 1); };
  for (const { at, n, parts, w, step, idx } of lists(JSON.parse(new TextDecoder().decode(src.subarray(20, 20 + json))) as Layout)) {
    const way = src[p++]!, shift = w >> 1, hop = step >> shift, first = (bin + at) >> shift;
    if (way > AIM && way < HUE) { const F = fine(way); // where the direction meets an octahedron, its lower half folded out flat
      const v = p + 2 * n; let q = first, a = 0, b = 0; for (let i = 0; i < n; ) { for (const end = Math.min(n, i + LOT); i < end; i++, q += hop) { a += two(p, n, i); b += two(v, n, i); let x = a / F, y = b / F; const z = 1 - Math.abs(x) - Math.abs(y), t = z < 0 ? -z : 0; x += x < 0 ? t : -t; y += y < 0 ? t : -t; const k = 32767 / Math.sqrt(x * x + y * y + z * z); i16[q] = Math.round(x * k); i16[q + 1] = Math.round(y * k); i16[q + 2] = Math.round(z * k); } if (rest()) { await breath(); wake(); } }
      p += 4 * n;
    } else if (way === TURN) {
      const p1 = p + 2 * n, p2 = p1 + 2 * n, p3 = p2 + 2 * n; let q = first, x = 0, y = 0, z = 0, s = 0; for (let i = 0; i < n; ) { for (const end = Math.min(n, i + LOT); i < end; i++, q += hop) { x += two(p, n, i); y += two(p1, n, i); z += two(p2, n, i); s += two(p3, n, i); const k = 1 / Math.sqrt(x * x + y * y + z * z + s * s); f32[q] = x * k; f32[q + 1] = y * k; f32[q + 2] = z * k; f32[q + 3] = s * k; } if (rest()) { await breath(); wake(); } }
      p += 8 * n;
    } else for (let c = 0; c < parts; c++) {
      let q = first + c, x = 0, i = 0; const wide = way && way < HUE ? 2 : w, lit = way > HUE && c < 3 ? Uint8Array.from({ length: way - HUE + 1 }, (_, s) => shade(s, way)) : null;
      if (way === BEAT) for (; i < n; i++, q += hop) f32[q] = (x += two(p, n, i)) / BEATS;
      else if (lit) while (i < n) { for (const end = Math.min(n, i + LOT); i < end; i++, q += hop) { const d = src[p + i]!; u8[q] = lit[(x += (d >>> 1) ^ -(d & 1))]!; } if (rest()) { await breath(); wake(); } }
      else if (way && way < HUE) { const k = 32767 / ((1 << (way - 1)) - 1); while (i < n) { for (const end = Math.min(n, i + LOT); i < end; i++, q += hop) i16[q] = Math.round((x += two(p, n, i)) * k); if (rest()) { await breath(); wake(); } } }
      else { const to = w === 1 ? u8 : w === 2 ? u16 : u32, p1 = p + n, p2 = p1 + n, p3 = p2 + n; for (; i < n; i++, q += hop) { let d = src[p + i]!; if (w > 1) d |= src[p1 + i]! << 8; if (w > 2) d |= (src[p2 + i]! << 16) | (src[p3 + i]! << 24); if (idx) { to[q] = x - d; if (!d) x++; } else to[q] = x = (x + ((d >>> 1) ^ -(d & 1))) | 0; } }
      p += n * wide; if (rest()) { await breath(); wake(); }
    }
  }
  return out;
}
