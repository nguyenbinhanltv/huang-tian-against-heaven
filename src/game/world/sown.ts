import * as THREE from 'three';
import type { Quality } from '../device';
import type { Disposer } from '../util';

/** One plant in a list: where it stands (three), how it is turned, how large it is (three), and four numbers for whoever paints it. */
export const ROW = 11;
/** Metres along the side of a cell; how far beyond the picture's edge a cell is taken along, so that not every step of the hero asks for another list; and how much more than that may lie in the list before it is made anew. */
const CELL = 4.5, SPARE = 1.6, STALE = 1.3; /** A cell must lie so much further off than the border before it is taken for a far one, so that it does not change to and fro. */ const LEEWAY = 2.5;
/** Numbers are kept as whole ones between -32767 and 32767, which stand for this much: metres, sizes, the painter's four. */
const FAR = 64, BIG = 4, MOST = 2, WIDE = 12;
/** For the vertex shader: `sown` puts a point of the plant where this one stands, `sownN` turns a normal with it, `sownBy` are its four numbers. */
export const SOWN = `attribute vec4 aAt,aBy,aOf;
  vec3 sownT(vec3 p){ return vec3(p.x*aAt.w+p.z*aAt.z,p.y,p.z*aAt.w-p.x*aAt.z); }
  vec3 sown(vec3 p){ return sownT(p*aBy.xyz*${BIG}.)+vec3(aAt.x*${FAR}.,aBy.w*${BIG}.,aAt.y*${FAR}.); }
  vec3 sownN(vec3 n){ return sownT(n/aBy.xyz); }
  #define sownBy (aOf*${MOST}.)`;

/** How the plants of a bed look from further off: another shape, for every cell that lies beyond `from` metres, sooner on a weaker machine. By then the two should look alike. */
export interface Lite { shape: THREE.BufferGeometry; from: Record<Quality, number> }
interface Cell { x: number; y: number; z: number; r: number; from: number; n: number; taken: boolean; near: boolean; lite: boolean; d: number }
const VIEW = new THREE.Matrix4(), SIGHT = new THREE.Frustum(), EYE = new THREE.Vector3(), /** The six edges of the picture as plain numbers: which way is in (3), and how far off the middle. */ EDGE = new Float64Array(24);

/**
 * A bed of one kind of plant, drawn in a single call. The plants lie in cells; whenever the camera needs one that is not in the list, a new list is put together out of those in sight, nearest first, and handed over: a few hundred kilobytes, some times a second while the hero runs, and nothing while he stands.
 *
 * three.js asks a thing with levels of detail which one the camera should see, right before it looks at what hangs below it. That is the moment this needs, so it passes for one.
 */
export class Sown extends THREE.LOD {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry>; /** Those far off. */ readonly far: THREE.Mesh<THREE.InstancedBufferGeometry> | null = null; /** How many of those drawn are far off. */ away = 0; /** How many plants there are, how many are in the list, how often it was made. */ readonly count: number; drawn = 0; lists = 0; /** How good the picture is meant to be. */ grade: Quality = 'high';
  private part = 1; private border = 0; private fresh = false; private list: THREE.InstancedInterleavedBuffer; private want: Cell[] = [];
  private constructor(geo: THREE.BufferGeometry, mat: THREE.Material, res: Disposer, private all: Int16Array, private cells: Cell[], private lite?: Lite) {
    super(); this.count = all.length / WIDE; this.list = new THREE.InstancedInterleavedBuffer(new Int16Array(all.length), WIDE); this.list.setUsage(THREE.DynamicDrawUsage);
    const make = (geo: THREE.BufferGeometry) => { const g = res.add(new THREE.InstancedBufferGeometry()), m = new THREE.Mesh(g, mat); g.index = geo.index; for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); g.instanceCount = 0; this.begin(g, 0); m.frustumCulled = false; m.receiveShadow = true; this.add(m); return m; };
    this.mesh = make(geo); if (lite) { this.far = make(lite.shape); this.far.visible = false; }
  }
  /** The plants of `g` begin with the `n`th of the list. A new place needs new attributes: three.js looks at the old ones only once. */
  private begin(g: THREE.InstancedBufferGeometry, n: number) { ['aAt', 'aBy', 'aOf'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.list, 4, n * WIDE + i * 4, true))); }
  /** `rows` holds ROW numbers for each plant, in a random order. `sway`: metres it may be blown or pushed out of its place. Stops for breath now and then. */
  static *lay(geo: THREE.BufferGeometry, mat: THREE.Material, rows: readonly number[], sway: number, res: Disposer, lite?: Lite): Generator<void, Sown> {
    const n = rows.length / ROW, at = new Map<number, number>(), of = new Uint32Array(n), many: number[] = []; for (let i = 0; i < n; i++) { const k = Math.floor(rows[i * ROW]! / CELL) * 4096 + Math.floor(rows[i * ROW + 2]! / CELL); let c = at.get(k); if (c === undefined) { at.set(k, (c = many.length)); many.push(0); } of[i] = c; many[c]!++; if (i % 8192 === 8191) yield; }
    const next: number[] = []; let sum = 0; for (const m of many) { next.push(sum); sum += m; } const from = next.slice(), box = many.map(() => [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]), all = new Int16Array(n * WIDE), put = (o: number, v: number, by: number) => { all[o] = Math.round(Math.max(-1, Math.min(1, v / by)) * 32767); };
    geo.computeBoundingBox(); const { min, max } = geo.boundingBox!, wide = Math.max(-min.x, -min.z, max.x, max.z) * Math.SQRT2; yield;
    for (let i = 0; i < n; i++) {
      const r = i * ROW, c = of[i]!, o = next[c]!++ * WIDE, b = box[c]!, x = rows[r]!, y = rows[r + 1]!, z = rows[r + 2]!, a = rows[r + 3]!, w = wide * Math.max(rows[r + 4]!, rows[r + 6]!);
      put(o, x, FAR); put(o + 1, z, FAR); put(o + 2, Math.sin(a), 1); put(o + 3, Math.cos(a), 1); for (let j = 0; j < 3; j++) put(o + 4 + j, rows[r + 4 + j]!, BIG); put(o + 7, y, BIG); for (let j = 0; j < 4; j++) put(o + 8 + j, rows[r + 7 + j]!, MOST);
      b[0] = Math.min(b[0]!, x - w); b[1] = Math.min(b[1]!, y + min.y * rows[r + 5]!); b[2] = Math.min(b[2]!, z - w); b[3] = Math.max(b[3]!, x + w); b[4] = Math.max(b[4]!, y + max.y * rows[r + 5]!); b[5] = Math.max(b[5]!, z + w); if (i % 4096 === 4095) yield;
    }
    return new Sown(geo, mat, res, all, box.map((b, i) => ({ x: (b[0]! + b[3]!) / 2, y: (b[1]! + b[4]!) / 2, z: (b[2]! + b[5]!) / 2, r: Math.hypot(b[3]! - b[0]!, b[4]! - b[1]!, b[5]! - b[2]!) / 2 + sway, from: from[i]!, n: many[i]!, taken: false, near: false, lite: false, d: 0 })), lite);
  }
  /** Draw only so much of every cell. */
  set share(k: number) { if (k !== this.part) { this.part = k; this.fresh = false; } } get share() { return this.part; }
  /** Make the list anew for the next picture. */
  again() { this.fresh = false; }
  override update(camera: THREE.Camera) {
    VIEW.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.matrixWorld); SIGHT.setFromProjectionMatrix(VIEW, camera.coordinateSystem, (camera as THREE.PerspectiveCamera).reversedDepth); const from = this.lite?.from[this.grade] ?? Infinity; let miss = !this.fresh || from !== this.border, near = 0; this.border = from; this.worldToLocal(EYE.setFromMatrixPosition(camera.matrixWorld));
    for (let i = 0; i < 6; i++) { const { normal: v, constant } = SIGHT.planes[i]!, k = i * 4; EDGE[k] = v.x; EDGE[k + 1] = v.y; EDGE[k + 2] = v.z; EDGE[k + 3] = constant; }
    for (const c of this.cells) {
      const { x, y, z, r } = c; let deep = Infinity; for (let k = 0; k < 24; k += 4) { const e = EDGE[k]! * x + EDGE[k + 1]! * y + EDGE[k + 2]! * z + EDGE[k + 3]!; if (e < deep) deep = e; } if (!(c.near = deep >= -r - SPARE)) continue;
      const dx = x - EYE.x, dy = y - EYE.y, dz = z - EYE.z; c.d = Math.sqrt(dx * dx + dy * dy + dz * dz); near += this.of(c); if (!miss && (!c.taken || (c.lite && c.d - r < from))) miss = deep >= -r;
    }
    if (!miss && this.drawn <= near * STALE + 64) return;
    this.want.length = 0; for (const c of this.cells) if ((c.taken = c.near)) { c.lite = c.d - c.r > from + LEEWAY; this.want.push(c); } this.want.sort((a, b) => Number(a.lite) - Number(b.lite) || a.d - b.d);
    const to = this.list.array as Int16Array; let n = 0, full = -1; for (const c of this.want) { const k = this.of(c); if (c.lite && full < 0) full = n; to.set(this.all.subarray(c.from * WIDE, (c.from + k) * WIDE), n * WIDE); n += k; }
    if (full < 0) full = n; this.mesh.geometry.instanceCount = full; this.mesh.visible = full > 0; this.drawn = n; this.away = n - full; if (this.far) { this.far.visible = n > full; this.far.geometry.instanceCount = n - full; this.begin(this.far.geometry, full); } this.fresh = true; this.lists++; if (!n) return; this.list.clearUpdateRanges(); this.list.addUpdateRange(0, n * WIDE); this.list.needsUpdate = true;
  }
  private of(c: Cell) { return Math.ceil(c.n * this.part); }
}
