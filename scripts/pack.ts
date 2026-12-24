// Make a model small on the wire without anything the browser would have to be allowed to run: the page's policy forbids WebAssembly, which the usual decoders need.
// Triangles are put in an order in which neighbours follow each other, every column of numbers is replaced by the differences from one row to the next, and those are sorted by byte. gzip does the rest. src/game/unpack.ts undoes it.
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { PACKED, columns, unpack } from '../src/game/unpack.ts';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).setLogger(new Logger(Logger.Verbosity.ERROR));

export async function pack(glb: Uint8Array): Promise<Uint8Array> {
  await MeshoptEncoder.ready; const doc = (await io.readBinary(glb)).setLogger(new Logger(Logger.Verbosity.ERROR)); await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }));
  const plain = Uint8Array.from(await io.writeBinary(doc)), src = new DataView(plain.buffer), json = src.getUint32(12, true), bin = 28 + json, out = new Uint8Array(plain.length); let p = bin;
  for (const { at, n, w, step, idx } of columns(JSON.parse(new TextDecoder().decode(plain.subarray(20, 20 + json))))) {
    const read = w === 1 ? (o: number) => src.getUint8(o) : w === 2 ? (o: number) => src.getUint16(o, true) : (o: number) => src.getUint32(o, true), s = 32 - w * 8; let x = 0;
    for (let i = 0; i < n; i++) {
      const v = read(bin + at + i * step); let d = x - v; if (idx) { if (d < 0) throw new Error('pack: a corner nobody has met yet'); if (!d) x++; } else { d = (-d << s) >> s; x = v; d = (d << 1) ^ (d >> 31); }
      for (let b = 0; b < w; b++) out[p + b * n + i] = d >>> (8 * b);
    }
    p += n * w;
  }
  out.set(plain.subarray(0, bin)); new DataView(out.buffer).setUint32(0, PACKED, true); const packed = out.slice(0, p), back = new Uint8Array(await unpack(packed.buffer));
  if (back.length !== plain.length || back.some((v, i) => v !== plain[i])) throw new Error('pack: does not come back as it was'); // padding that is not zero, or a layout nobody thought of
  return packed;
}
