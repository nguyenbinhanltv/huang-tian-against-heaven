import * as THREE from 'three';
import type { Disposer } from './util';

/** Metres within which points count as one: fronds and leaves, cliffs and stumps, anything else that stands, and whoever walks with what he holds. A point of the shadow picture is 0.017 m wide and blurred over five of them. */
const GRAIN = { plant: 0.2, crag: 0.6, stone: 0.3, body: 0.05 }, TALL = 1.9, LEAST = 1200;
/** Numbers seen so far, each with its place in the order they came. */
class Seen {
  size = 0; private keys: Float64Array; private at: Int32Array; private mask: number;
  constructor(most: number) { let n = 16; while (n < most * 2) n *= 2; this.keys = new Float64Array(n); this.at = new Int32Array(n); this.mask = n - 1; }
  /** Its place; a new one gets `size` as it was before the call. */
  place(k: number) { let h = Math.imul((k >>> 0) ^ Math.imul((k / 4294967296) >>> 0, 0x9e3779b1), 0x85ebca6b); h = (h ^ (h >>> 15)) & this.mask; for (; this.at[h]; h = (h + 1) & this.mask) if (this.keys[h] === k) return this.at[h]! - 1; this.keys[h] = k; this.at[h] = ++this.size; return this.size - 1; }
}
const HELD = (o: THREE.Object3D | null): boolean => !!o && ((o as THREE.Bone).isBone || HELD(o.parent));
type List = Uint16Array | Uint32Array;
/** The bare numbers behind a column, however it is stored. */
export function raw(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) { return a instanceof THREE.InterleavedBufferAttribute ? { a: a.data.array, step: a.data.stride, o: a.offset } : { a: a.array, step: a.itemSize, o: 0 }; }

/** Where `o` is, as `root` sees it. Step by step from below, not by way of the world: so the same thing gives the same numbers wherever it is, and is known again. */
export function within(o: THREE.Object3D, root: THREE.Object3D) { M.copy(o.matrix); for (let p = o.parent; p && p !== root; p = p.parent) M.premultiply(p.matrix); return M; }
/** Seen by the sun alone: three.js lets the camera of a shadow have a layer of its own. */
export const SHADE = 1;
const V = new THREE.Vector3(), M = new THREE.Matrix4(), N = new THREE.Matrix4();

/**
 * A shadow is a soft patch on the ground: nobody can tell from it whether a frond has fingers or a stone its last chips, nor of how many pieces and metals a man is made. So the things themselves throw none. In their place stands one plain shape for each man, for each weapon, for each kind of tree and for each ground, which the picture never sees and the shadow draws in one go.
 */
export class Casts {
  /** What each plain shape stands for. */ readonly of = new WeakMap<THREE.Object3D, THREE.Mesh[]>();
  private lists = new WeakMap<THREE.BufferGeometry, List>(); private made = new Map<string, THREE.BufferGeometry>(); private both: THREE.Material; private solid: THREE.Material; /** What men and what forests are drawn with in the shadow; everything else takes the one three.js has for all. If they took it too, it would be set up anew for each man and again for the weapon in his hand, in every frame. */ private men: THREE.Material; private woods: THREE.Material;
  constructor(private res: Disposer) { this.both = res.add(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide })); this.solid = res.add(new THREE.MeshDepthMaterial()); this.men = res.add(new THREE.MeshDepthMaterial()); this.woods = res.add(new THREE.MeshDepthMaterial()); }

  /** Let everything below `root` that throws a shadow do it that way, but for what is hidden in it. It stops for breath now and then. With `known`, only where the plain shape is there already. */
  *under(root: THREE.Object3D, known = false): Generator<void> {
    const sets = new Map<string, { at: THREE.Object3D; list: THREE.Mesh[] }>(); root.updateWorldMatrix(true, true);
    const look = (o: THREE.Object3D) => { find(o as THREE.Mesh); for (const c of o.children) if (c.visible) look(c); }, find = (m: THREE.Mesh) => {
      if (!m.isMesh || !m.castShadow || m.layers.mask !== 1) return; const skin = m as THREE.SkinnedMesh, held = HELD(m); let at: THREE.Object3D = m, seen = m.visible; const up = (stop: (p: THREE.Object3D) => boolean) => { while (at.parent && !stop(at.parent)) { at = at.parent; if (at.parent && !stop(at.parent)) seen &&= at.visible; } };
      let kind = 'one'; if (skin.isSkinnedMesh) { at = m.parent!; kind = 'skin' + skin.skeleton.uuid; } else if (m instanceof THREE.InstancedMesh) { at = m.parent!; kind = 'many' + m.geometry.uuid; } else { up((p) => (held ? (p as THREE.Bone).isBone : p instanceof THREE.Scene)); if (!held) kind += (m.material as THREE.Material).side; }
      if (!seen || at === m) return; const k = at.uuid + kind; let s = sets.get(k); if (!s) sets.set(k, (s = { at, list: [] })); s.list.push(m);
    }; look(root);
    for (const { at, list } of sets.values()) {
      const first = list[0]!, skin = first instanceof THREE.SkinnedMesh, many = first instanceof THREE.InstancedMesh, shapes = many ? [first] : list, place = (m: THREE.Mesh) => within(m, at);
      const key = shapes.map((m) => ((m.geometry.userData.key as string | undefined) ?? m.geometry.id) + (skin || many ? '' : ':' + place(m).elements.map((x) => x.toFixed(4)).join())).join('|'); let g = this.made.get(key);
      if (!g) { if (known) continue; const parts: { m: THREE.Mesh; list: List }[] = []; for (const m of shapes) { let l = this.lists.get(m.geometry); if (!l) { l = yield* plainer(m); this.lists.set(m.geometry, l); yield; } parts.push({ m, list: l }); } g = this.res.add(join(parts, skin, skin || many ? null : place)); this.made.set(key, g); yield; }
      const mat = list.some((m) => (m.material as THREE.Material).side === THREE.DoubleSide) ? this.both : this.solid; let s: THREE.Mesh;
      if (skin) { const q = new THREE.SkinnedMesh(g, mat); q.position.copy(first.position); q.quaternion.copy(first.quaternion); q.scale.copy(first.scale); q.frustumCulled = false; at.add(q); q.bind(first.skeleton, first.bindMatrix); q.customDepthMaterial = this.men; s = q; }
      else if (many) { const all = list as THREE.InstancedMesh[], q = this.res.add(new THREE.InstancedMesh(g, mat, all.reduce((n, m) => n + m.count, 0))); let n = 0; for (const m of all) for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, N); q.setMatrixAt(n++, N.premultiply(place(m))); } at.add(q); q.customDepthMaterial = this.woods; s = q; } else at.add((s = new THREE.Mesh(g, mat)));
      s.name = 'shade'; this.of.set(s, list); s.castShadow = true; s.layers.set(SHADE); s.updateWorldMatrix(false, false); for (const m of list) m.castShadow = false;
    }
  }
  /** The same in one go. */
  now(root: THREE.Object3D, known = false) { for (const _ of this.under(root, known)); }
}

/** Take the plain shapes out for a moment, so that nobody makes ready to paint what is never painted, and whatever else is not wanted yet. Call what comes back to put them in again. */
export function aside(root: THREE.Object3D, also: readonly THREE.Object3D[]) { const out: [THREE.Object3D, THREE.Object3D][] = also.map((o) => [o, o.parent!]); root.traverse((o) => { if (o.layers.mask === 1 << SHADE) out.push([o, o.parent!]); }); for (const [o] of out) o.removeFromParent(); return () => { for (const [o, p] of out) p.add(o); }; }

/** One shape out of several: only the points somebody uses, and of those only where they are and which joints move them. */
function join(parts: { m: THREE.Mesh; list: List }[], skin: boolean, place: ((m: THREE.Mesh) => THREE.Matrix4) | null) {
  const index: number[] = [], pos: number[] = [], joints: number[] = [], pull: number[] = [];
  for (const { m, list } of parts) {
    const g = m.geometry, P = g.getAttribute('position'), J = skin ? g.getAttribute('skinIndex') : null, W = skin ? g.getAttribute('skinWeight') : null, at = new Map<number, number>(), mx = place?.(m);
    for (const i of list) { let k = at.get(i); if (k === undefined) { at.set(i, (k = pos.length / 3)); V.fromBufferAttribute(P, i); if (mx) V.applyMatrix4(mx); pos.push(V.x, V.y, V.z); if (J && W) for (let j = 0; j < 4; j++) { joints.push(J.getComponent(i, j)); pull.push(W.getComponent(i, j)); } } index.push(k); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (skin) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(pull, 4)); } g.setIndex(index); return g;
}

/** All points that share a little box become one of them, and triangles that shrink to nothing, or are there already, are left out. What comes back are corners: numbers of the shape's own points, three for each triangle that is left. */
function* plainer(m: THREE.Mesh): Generator<void, List> {
  const g = m.geometry, pos = g.getAttribute('position'), idx = g.index, n = pos.count, mat = m.material as THREE.Material, skin = m instanceof THREE.SkinnedMesh; if (!idx) return Uint32Array.from({ length: n }, (_, i) => i); if (idx.count < LEAST) return idx.array as List;
  const { a: P, step: ps, o: po } = raw(pos), I = idx.array, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0, p = po; i < n; i++, p += ps) for (let j = 0; j < 3; j++) { const v = P[p + j]!; if (v < lo[j]!) lo[j] = v; if (v > hi[j]!) hi[j] = v; }
  const w = m.matrixWorld.getMaxScaleOnAxis() * (pos.normalized ? 1 / (P instanceof Int16Array ? 32767 : P instanceof Uint16Array ? 65535 : 127) : 1), grain = skin ? (GRAIN.body / TALL) * Math.max(hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!) : (HELD(m) ? GRAIN.body : m instanceof THREE.InstancedMesh || /scrub|flora/.test(m.name) ? GRAIN.plant : /rocks|crags|stumps/.test(m.name) ? GRAIN.crag : GRAIN.stone) / w;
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
  return t > I.length * 0.75 ? (I as List) : out.slice(0, t);
}
