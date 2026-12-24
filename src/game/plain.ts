import * as THREE from 'three';

/** Metres within which points count as one: fronds and leaves, cliffs and stumps, anything else that stands, and whoever walks with what he holds. A point of the shadow picture is 0.017 m wide and blurred over five of them. */
const GRAIN = { plant: 0.2, crag: 0.6, stone: 0.3, body: 0.05 }, TALL = 1.9, LEAST = 1200;
/** Corners of the plainer self: they lie behind the shape's own in the same list, `n` of them from `at` on. */
const known = new WeakMap<THREE.BufferGeometry, { at: number; n: number } | null>();
let from = 0, count = 0;
const swap: THREE.Object3D['onBeforeShadow'] = (_r, _o, _c, _s, g) => { const p = known.get(g), d = g.drawRange; from = d.start; count = d.count; if (p) { d.start = p.at; d.count = p.n; } };
const back: THREE.Object3D['onAfterShadow'] = (_r, _o, _c, _s, g) => { g.drawRange.start = from; g.drawRange.count = count; };
/** Let it throw a shadow, with its plainer self if it has one. */
export function casts(m: THREE.Mesh) { m.castShadow = true; m.onBeforeShadow = swap; m.onAfterShadow = back; }

/** Numbers seen so far, each with its place in the order they came. */
class Seen {
  size = 0; private keys: Float64Array; private at: Int32Array; private mask: number;
  constructor(most: number) { let n = 16; while (n < most * 2) n *= 2; this.keys = new Float64Array(n); this.at = new Int32Array(n); this.mask = n - 1; }
  /** Its place; a new one gets `size` as it was before the call. */
  place(k: number) { let h = Math.imul((k >>> 0) ^ Math.imul((k / 4294967296) >>> 0, 0x9e3779b1), 0x85ebca6b); h = (h ^ (h >>> 15)) & this.mask; for (; this.at[h]; h = (h + 1) & this.mask) if (this.keys[h] === k) return this.at[h]! - 1; this.keys[h] = k; this.at[h] = ++this.size; return this.size - 1; }
}
const held = (o: THREE.Object3D | null): boolean => !!o && ((o as THREE.Bone).isBone || held(o.parent));
/** The bare numbers behind a column, however it is stored. */
function raw(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) { return a instanceof THREE.InterleavedBufferAttribute ? { a: a.data.array, step: a.data.stride, o: a.offset } : { a: a.array, step: a.itemSize, o: 0 }; }

/**
 * A shadow is a soft patch on the ground: nobody can tell from it whether a frond has fingers or a stone its last chips. So everything under `root` that throws one gets a plainer self that only the shadow pass draws.
 * All points that share a little box become one of them, and triangles that shrink to nothing, or are there already, are left out. The points stay the shape's own, so there is nothing to fetch and little to keep, and joints move both alike.
 * To be done before a shape is first drawn. It stops for breath now and then.
 */
export function* plainly(root: THREE.Object3D): Generator<void> {
  const all: THREE.Mesh[] = []; root.updateWorldMatrix(true, true); root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.castShadow) all.push(m); });
  for (const m of all) { casts(m); if (known.has(m.geometry)) continue; const made = yield* simpler(m); known.set(m.geometry, made); yield; }
}
function* simpler(m: THREE.Mesh): Generator<void, { at: number; n: number } | null> {
  const g = m.geometry, pos = g.getAttribute('position'), idx = g.index, n = pos.count, mat = m.material as THREE.Material, skin = m instanceof THREE.SkinnedMesh; if (!idx || idx.count < LEAST || g.drawRange.start || g.drawRange.count !== Infinity || g.groups.length) return null;
  const { a: P, step: ps, o: po } = raw(pos), I = idx.array, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0, p = po; i < n; i++, p += ps) for (let j = 0; j < 3; j++) { const v = P[p + j]!; if (v < lo[j]!) lo[j] = v; if (v > hi[j]!) hi[j] = v; }
  const w = m.matrixWorld.getMaxScaleOnAxis() * (pos.normalized ? 1 / (P instanceof Int16Array ? 32767 : P instanceof Uint16Array ? 65535 : 127) : 1), grain = skin ? (GRAIN.body / TALL) * Math.max(hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!) : (held(m) ? GRAIN.body : m instanceof THREE.InstancedMesh || /scrub|flora/.test(m.name) ? GRAIN.plant : /rocks|crags|stumps/.test(m.name) ? GRAIN.crag : GRAIN.stone) / w;
  const ny = Math.ceil((hi[1]! - lo[1]!) / grain) + 1, nz = Math.ceil((hi[2]! - lo[2]!) / grain) + 1, nx = Math.ceil((hi[0]! - lo[0]!) / grain) + 1, J = skin ? raw(g.getAttribute('skinIndex')) : null, W = skin ? raw(g.getAttribute('skinWeight')) : null;
  const boxes = new Seen(n), of = new Uint32Array(n), sum = new Float64Array(n * 4), best = new Uint32Array(n), near = new Float64Array(n).fill(Infinity); yield;
  for (let i = 0, p = po; i < n; i++, p += ps) { // which box, and where the middle of the points in it lies
    const x = P[p]! - lo[0]!, y = P[p + 1]! - lo[1]!, z = P[p + 2]! - lo[2]!; let b = 0; if (J && W) { let most = -1; for (let j = 0; j < 4; j++) { const q = W.a[W.o + i * W.step + j]!; if (q > most) { most = q; b = J.a[J.o + i * J.step + j]!; } } } // an arm that hangs beside the body stays an arm
    const c = (of[i] = boxes.place(((b * nx + Math.floor(x / grain)) * ny + Math.floor(y / grain)) * nz + Math.floor(z / grain))) * 4; sum[c]! += x; sum[c + 1]! += y; sum[c + 2]! += z; sum[c + 3]!++; if (i % 8192 === 8191) yield;
  }
  for (let i = 0, p = po; i < n; i++, p += ps) { const c = of[i]!, k = 1 / sum[c * 4 + 3]!, d = (P[p]! - lo[0]! - sum[c * 4]! * k) ** 2 + (P[p + 1]! - lo[1]! - sum[c * 4 + 1]! * k) ** 2 + (P[p + 2]! - lo[2]! - sum[c * 4 + 2]! * k) ** 2; if (d < near[c]!) { near[c] = d; best[c] = i; } } yield;
  const both = mat.side === THREE.DoubleSide, N = boxes.size, faces = new Seen(I.length / 3), out = new Uint32Array(I.length); let t = 0;
  for (let i = 0; i < I.length; i += 3) {
    let a = of[I[i]!]!, b = of[I[i + 1]!]!, c = of[I[i + 2]!]!; if (a === b || b === c || a === c) continue; while (a > b || a > c) { const q = a; a = b; b = c; c = q; } if (both && b > c) { const q = b; b = c; c = q; }
    const was = faces.size; if (faces.place((a * N + b) * N + c) === was) { out[t] = best[a]!; out[t + 1] = best[b]!; out[t + 2] = best[c]!; t += 3; } if (i % 24576 === 24573) yield;
  }
  if (t > I.length * 0.75) return null; const list = new (n > 65535 ? Uint32Array : Uint16Array)(I.length + t); list.set(I); list.set(out.subarray(0, t), I.length); g.setIndex(new THREE.BufferAttribute(list, 1)); g.setDrawRange(0, I.length); return { at: I.length, n: t };
}
/** The same in one go. */
export function plain(root: THREE.Object3D) { for (const _ of plainly(root)); }
