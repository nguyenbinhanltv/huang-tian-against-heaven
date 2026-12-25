import * as THREE from 'three';
import { raw, within } from './plain';
import type { Disposer } from './util';

/** Most kinds of stuff one thing may be made of. */
export const STUFFS = 8;
type Piece = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
/** What a thing is made of, four numbers for each kind: how rough, how much of a metal, whether it has two sides (half) and is woven as well (one), and whether it glows. `lit` is the light it gives off. */
export interface Stuff { stuff: number[]; lit: number[]; two: boolean }
const GLOWS = /^(glow|rune|ember|coal)$/, M = new THREE.Matrix4(), N = new THREE.Matrix3(), V = new THREE.Vector3(), LOW = new THREE.Vector3(), HIGH = new THREE.Vector3();

function kinds(list: readonly Piece[]): Stuff & { of: number[] } {
  const all: THREE.MeshStandardMaterial[] = [], of = list.map(({ material: m }) => { let i = all.indexOf(m); if (i < 0) i = all.push(m) - 1; return i; }); if (all.length > STUFFS) throw new Error(`${all.length} kinds of stuff in one thing, ${STUFFS} at most`);
  return { of, two: all.some((m) => m.side === THREE.DoubleSide), stuff: all.flatMap((m) => [m.roughness, m.metalness, m.name === 'cloth' ? 1 : m.side === THREE.DoubleSide ? 0.5 : 0, GLOWS.test(m.name) ? 1 : 0]), lit: all.flatMap((m) => m.emissive.clone().multiplyScalar(m.emissiveIntensity).toArray()) };
}
/** Corners of all pieces one after another, and which piece each point came from goes where nobody looks: into the last byte of its colour. */
function corners(list: readonly Piece[]) {
  const first: number[] = []; let n = 0, k = 0; for (const { geometry: g } of list) { first.push(n); n += g.getAttribute('position').count; k += g.index!.count; } const index = n > 65535 ? new Uint32Array(k) : new Uint16Array(k); k = 0; list.forEach(({ geometry: g }, i) => { const a = g.index!.array; for (let j = 0; j < a.length; j++) index[k++] = a[j]! + first[i]!; }); return { first, n, index };
}
/** Copy a column as the numbers it is stored in. */
function copy(from: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, to: THREE.TypedArray, at: number, step: number, size: number) { const { a, step: s, o } = raw(from); for (let i = 0, p = o, q = at; i < from.count; i++, p += s, q += step) for (let j = 0; j < size; j++) to[q + j] = a[p + j]!; }

/**
 * A figure comes as four pieces, cloth, skin, metal and what glows, and each would be a call of its own for every one of them in the picture. They hang on the same bones and are painted point by point, so they can be one: which stuff a point is of stands beside its colour, and the shader looks up the rest. The cloth comes first, for whoever wants only that.
 */
export function oneSkin(scene: THREE.Object3D) {
  const list: (THREE.SkinnedMesh & Piece)[] = []; scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) list.push(o as THREE.SkinnedMesh & Piece); }); const a = list.sort((p, q) => Number(q.material.name === 'cloth') - Number(p.material.name === 'cloth'))[0]; if (!a) return;
  const { of, stuff, lit, two } = kinds(list), { first, n, index } = corners(list), shape = new Int16Array(n * 8), rest = new Uint8Array(n * 12), uv = a.geometry.getAttribute('uv') ? new Uint16Array(n * 2) : null;
  list.forEach(({ geometry: g }, i) => {
    const at = first[i]!, c = g.getAttribute('position').count; for (const [k, T] of [['position', Int16Array], ['normal', Int16Array], ['color', Uint8Array], ['skinIndex', Uint8Array], ['skinWeight', Uint8Array]] as const) if (!(raw(g.getAttribute(k)).a instanceof T)) throw new Error(`${list[i]!.name}: ${k} is stored in another way than expected`);
    copy(g.getAttribute('position'), shape, at * 8, 8, 3); copy(g.getAttribute('normal'), shape, at * 8 + 4, 8, 3); copy(g.getAttribute('color'), rest, at * 12, 12, 3); copy(g.getAttribute('skinIndex'), rest, at * 12 + 4, 12, 4); copy(g.getAttribute('skinWeight'), rest, at * 12 + 8, 12, 4); for (let j = 0; j < c; j++) rest[(at + j) * 12 + 3] = of[i]!; if (uv) copy(g.getAttribute('uv'), uv, at * 2, 2, 2);
  });
  const g = new THREE.BufferGeometry(), s = new THREE.InterleavedBuffer(shape, 8), r = new THREE.InterleavedBuffer(rest, 12); g.setIndex(new THREE.BufferAttribute(index, 1)); g.setAttribute('position', new THREE.InterleavedBufferAttribute(s, 3, 0, true)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(s, 3, 4, true)); g.setAttribute('color', new THREE.InterleavedBufferAttribute(r, 4, 0, true)); g.setAttribute('skinIndex', new THREE.InterleavedBufferAttribute(r, 4, 4)); g.setAttribute('skinWeight', new THREE.InterleavedBufferAttribute(r, 4, 8, true)); if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
  g.userData.cloth = list.reduce((k, m) => k + (m.material.name === 'cloth' ? m.geometry.index!.count : 0), 0);
  const m = new THREE.SkinnedMesh(g, material({ stuff, lit, two }, a.material.map)); m.name = a.name; m.position.copy(a.position); m.quaternion.copy(a.quaternion); m.scale.copy(a.scale); a.parent!.add(m); m.bind(a.skeleton, a.bindMatrix);
  // three.js draws the near before the far and wants to know where the middle of a thing lies. Left to itself it asks every point of a skin where its bones have it, for each new soldier, in the middle of a fight. The middle of a man is at his belt.
  m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.97, 0), 1.05); for (const o of list) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); }
}
/** Everything that differs from kind to kind is looked up, so the numbers here only have to be out of the way. A weapon always has two sides, whatever it is put together from next: another program would have to be made in the middle of a trade. */
export function material(s: Stuff = { stuff: [], lit: [], two: true }, map: THREE.Texture | null = null) { const m = new THREE.MeshStandardMaterial({ name: 'whole', vertexColors: true, roughness: 1, metalness: 1, map, side: s.two ? THREE.DoubleSide : THREE.FrontSide }); put(m, s); return m; }
/** Tell it what it is made of now. */
export function put(m: THREE.MeshStandardMaterial, s: Stuff) { m.userData.stuff = s.stuff; m.userData.lit = s.lit; (m.userData.show as (() => void) | undefined)?.(); }

interface Weld { g: THREE.BufferGeometry; at: THREE.Vector3; k: number; stuff: Stuff; users: number }
/** Weapons, whose pieces can be traded: every way of putting one together that is in somebody's hand is one shape, and a few that no longer are stay for a while. */
export class Welds {
  private made = new Map<string, Weld>(); constructor(private res: Disposer) {}
  /** Turn all pieces below `w` into one mesh. Marks that hang on a piece stay where they are. `was` is what the hand held before. */
  join(w: THREE.Object3D, mat: THREE.MeshStandardMaterial, was?: string) {
    const list: Piece[] = []; w.traverse((o) => { const m = o as Piece; if (m.isMesh && m.layers.mask === 1) list.push(m); }); w.updateWorldMatrix(true, true); const key = list.map((m) => m.geometry.id + ':' + within(m, w).elements.map((x) => x.toFixed(4)).join()).join('|');
    let d = this.made.get(key); if (d) this.made.delete(key); else d = this.weld(list, w, key); this.made.set(key, d); d.users++; if (was) this.leave(was); let idle = [...this.made.values()].filter((x) => !x.users).length; for (const [k, x] of this.made) if (idle > 6 && !x.users) { this.res.drop(x.g); this.made.delete(k); idle--; }
    put(mat, d.stuff); const mesh = new THREE.Mesh(d.g, mat); mesh.name = 'weapon'; mesh.position.copy(d.at); mesh.scale.setScalar(d.k); mesh.castShadow = true;
    for (const m of list) { if (m.children.length) { const mark = new THREE.Group(); mark.name = m.name; mark.position.copy(m.position); mark.quaternion.copy(m.quaternion); mark.scale.copy(m.scale); mark.add(...m.children); m.parent!.add(mark); } m.removeFromParent(); } w.add(mesh); return key;
  }
  /** Nobody holds this one any more. */
  leave(key: string) { const d = this.made.get(key); if (d) d.users--; }
  private weld(list: Piece[], w: THREE.Object3D, key: string): Weld {
    const { of, ...stuff } = kinds(list), { first, n, index } = corners(list), pos = new Float32Array(n * 3), shape = new Int16Array(n * 8), paint = new Uint8Array(n * 4); LOW.setScalar(Infinity); HIGH.setScalar(-Infinity);
    list.forEach((m, i) => { const P = m.geometry.getAttribute('position'), Q = m.geometry.getAttribute('normal'), at = first[i]!; M.copy(within(m, w)); N.getNormalMatrix(M); for (let j = 0; j < P.count; j++) { V.fromBufferAttribute(P, j).applyMatrix4(M).toArray(pos, (at + j) * 3); LOW.min(V); HIGH.max(V); V.fromBufferAttribute(Q, j).applyMatrix3(N).normalize().multiplyScalar(32767).round().toArray(shape, (at + j) * 8 + 4); paint[(at + j) * 4 + 3] = of[i]!; } copy(m.geometry.getAttribute('color'), paint, at * 4, 4, 3); });
    const at = LOW.clone().add(HIGH).multiplyScalar(0.5), k = Math.max(HIGH.x - LOW.x, HIGH.y - LOW.y, HIGH.z - LOW.z) / 2 || 1; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) shape[i * 8 + j] = Math.round(((pos[i * 3 + j]! - at.getComponent(j)) / k) * 32767);
    const g = this.res.add(new THREE.BufferGeometry()), s = new THREE.InterleavedBuffer(shape, 8); g.userData.key = key; g.setIndex(new THREE.BufferAttribute(index, 1)); g.setAttribute('position', new THREE.InterleavedBufferAttribute(s, 3, 0, true)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(s, 3, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(paint, 4, true)); return { g, at, k, stuff, users: 0 };
  }
}
