/** The parts of a glTF file this needs to know about. */
interface Layout { bufferViews: { byteOffset?: number; byteStride?: number }[]; accessors: { bufferView?: number; byteOffset?: number; componentType: number; type: string; count: number }[]; meshes?: { primitives: { indices?: number }[] }[] }
/** One column of numbers in a model's data: where the first lies, how many there are, how wide each is and how far apart, in bytes. `idx` marks the corners of triangles. */
export interface Column { at: number; n: number; w: number; step: number; idx: boolean }

const WIDTH: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, PARTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
/** First word of a packed model, where a plain one says "glTF". */
export const PACKED = 0x4b505448;
/** Milliseconds at a stretch, so that a fight going on meanwhile does not notice. */
const SPELL = 2;

/** Every column of a model, in the order they are packed. scripts/pack.ts goes by the same list. */
export function columns(j: Layout): Column[] {
  const corners = new Set((j.meshes ?? []).flatMap((m) => m.primitives.map((p) => p.indices))), seen = new Set<number>(), out: Column[] = [];
  j.accessors.forEach((a, i) => {
    if (a.bufferView === undefined) return; const v = j.bufferViews[a.bufferView]!, w = WIDTH[a.componentType]!, parts = PARTS[a.type]!, idx = corners.has(i), step = v.byteStride ?? parts * w, at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    for (let k = 0; k < parts; k++) if (!seen.has(at + k * w)) { seen.add(at + k * w); out.push({ at: at + k * w, n: a.count, w, step, idx }); }
  });
  return out;
}
const breath = () => new Promise<void>((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); }); // unlike a timer, not held back on a page nobody sees

/**
 * Undo scripts/pack.ts and give back the .glb it was made from. A plain .glb, as the dev server sends it, passes through.
 * Packed, a column holds differences instead of values, the low bytes of all of them first: long runs of small numbers, which gzip squeezes to half. A corner says how far it lies behind the newest one, 0 being a new one.
 */
export async function unpack(file: ArrayBuffer): Promise<ArrayBuffer> {
  const head = new DataView(file); if (head.getUint32(0, true) !== PACKED) return file;
  const json = head.getUint32(12, true), bin = 28 + json, src = new Uint8Array(file), out = new ArrayBuffer(head.getUint32(8, true)), u8 = new Uint8Array(out), u16 = new Uint16Array(out, 0, out.byteLength >> 1), u32 = new Uint32Array(out, 0, out.byteLength >> 2);
  u8.set(src.subarray(0, bin)); u32[0] = 0x46546c67; let p = bin, from = performance.now();
  for (const c of columns(JSON.parse(new TextDecoder().decode(src.subarray(20, 20 + json))) as Layout)) {
    const { n, w } = c, to = w === 1 ? u8 : w === 2 ? u16 : u32, shift = w >> 1, step = c.step >> shift, p1 = p + n, p2 = p1 + n, p3 = p2 + n; let q = (bin + c.at) >> shift, x = 0;
    for (let i = 0; i < n; i++, q += step) {
      let d = src[p + i]!; if (w > 1) d |= src[p1 + i]! << 8; if (w > 2) d |= (src[p2 + i]! << 16) | (src[p3 + i]! << 24);
      if (c.idx) { to[q] = x - d; if (!d) x++; } else to[q] = x = (x + ((d >>> 1) ^ -(d & 1))) | 0;
    }
    p += n * w; if (performance.now() - from > SPELL) { await breath(); from = performance.now(); }
  }
  return out;
}
