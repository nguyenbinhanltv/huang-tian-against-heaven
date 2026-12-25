import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PICTURES } from '../ui/pictures';
import { Casts, raw } from './plain';
import { oneSkin, Welds } from './whole';
import { grab } from './fetch';
import { Prints } from './prints';
import { unpack } from './unpack';
import type { Quality } from './device';
import type { Disposer } from './util';

export interface AssetEntry { id: string; kind?: string; files?: string[]; url: string; bytes: number; hash: string; tris: number; colliders?: number[][]; walls?: number[][]; posts?: number[][]; tufts?: number[][]; scars?: number[][]; /** Where the ground ends: the ledge's by z from -20 in steps of a metre, the court's by x in half metres, the wall's along it from -20 in half metres. */ brink?: number[]; span?: number; length?: number; /** The picture a model wears, when it has one. */ skin?: string; /** The same picture at half the size, and how many bytes that saves. */ half?: string; spare?: number; clips?: Record<string, { duration: number; hit: number | null }>; sockets?: string[]; parts?: Record<string, readonly number[]>; sheet?: readonly number[]; mounts?: Record<string, { collar: number; butt: number; k: number }> }
/** Where the parts of a weapon meet, and where each one's picture lies on the sheet: x, y, width, height, then the point it hangs by. */
export interface Smith { mounts: NonNullable<AssetEntry['mounts']>; parts: NonNullable<AssetEntry['parts']>; sheet: readonly number[] }
/** What somebody can do: the clips by name, and how long each runs and when its blow lands. */
export interface Moves { clips: Map<string, THREE.AnimationClip>; info: Record<string, { duration: number; hit: number | null }> }
/** What is kept of a model's file. The loader would hold on to all of it. */
export type Model = Pick<GLTF, 'scene' | 'animations'>;
export interface Kit { gltf: Record<string, Model>; /** A weapon or a part of one, whichever file it came in; nothing while that file is on its way. */ arm: (name: string) => THREE.Object3D | undefined; /** Who throws shadows, and how. */ casts: Casts; /** Weapons in one piece. */ welds: Welds; /** The hero moves in his own way; everyone else shares theirs. */ moves: { hero: Moves; foes: Moves }; colliders: number[][]; peakColliders: number[][]; /** All that, and the crags beyond the last step. */ peakWalls: number[][]; /** How far the summit's floor goes, by direction. */ peakBrink: number[]; dellColliders: number[][]; ledge: AssetEntry; court: AssetEntry; wall: AssetEntry; marsh: AssetEntry; altar: AssetEntry; smith: Smith; /** Height maps, row 0 on the far side. One channel each: read `.r`. */ relief: Record<'paving' | 'seal' | 'strata' | 'cloud', THREE.Texture>; /** The pictures the graphics card is given. */ prints: Prints; /** The well's, fetched after the menu is up. */ well: AssetEntry; file(name: string): Promise<Blob>; /** Fetch one of those left for later. */ bring(id: string): Promise<void>; /** The height maps again, under the entry they came with, for whoever hands them to the graphics card. */ reliefs: Record<string, THREE.Texture[]> }

const RELIEF = ['paving', 'seal', 'strata', 'cloud'] as const;
/** What there is to fetch, and what is known of it before it comes. */
export interface Contents { assets: Record<string, AssetEntry> }
export async function contents(): Promise<Contents> { return JSON.parse(new TextDecoder().decode(await grab(import.meta.env.BASE_URL + 'assets/manifest.json').catch((e: Error) => { throw new Error(`Asset manifest missing (${e.message}). Run "pnpm assets:build".`); }))) as Contents; }
/** Fetch and unpack everything but the entries in `later`, which `bring` gets one by one. */
export async function loadKit(man: Contents, res: Disposer, quality: Quality, later: ReadonlySet<string>, onProgress: (p: number) => void): Promise<Kit> {
  const base = import.meta.env.BASE_URL, list = Object.values(man.assets).filter((a) => !a.files && !later.has(a.id)), loader = new GLTFLoader(), prints = new Prints(res), webp = (b: ArrayBuffer) => new Blob([b], { type: 'image/webp' });
  const small = quality !== 'high', total = list.reduce((s, a) => s + a.bytes - (small ? (a.spare ?? 0) : 0), 0), got = new Map<string, number>(); let shown = 0; const file = (url: string) => grab(base + url, (n) => { got.set(url, n); let s = 0; for (const v of got.values()) s += v; const p = Math.min(100, Math.floor((s / total) * 100)); if (p > shown) onProgress((shown = p) / 100); });
  /** Grey, so a quarter of the room is enough for it. */
  const relief = async (f: string) => { const t = await prints.make(webp(await file(f))); t.format = THREE.RedFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  /** The picture a model wears. Phones and weak machines never show anybody large enough to need more than half of it, so they fetch no more than that. */
  const worn = async (a: AssetEntry) => { const t = await prints.make(webp(await file(small ? a.half! : a.skin!))); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const gltf: Record<string, Model> = {}, relieved = {} as Kit['relief'], foes: Moves = { clips: new Map(), info: { ...man.assets.moves!.clips, ...man.assets.beast!.clips } };
  const model = async (a: AssetEntry) => { const [g, map] = await Promise.all([file(a.url).then(unpack).then((b) => loader.parseAsync(b, '')), a.skin && worn(a)]); gltf[a.id] = { scene: g.scene, animations: g.animations }; if (a.id === 'moves' || a.id === 'beast') for (const c of g.animations) foes.clips.set(c.name, c); if (map) g.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m && m.name !== 'glow') { m.map = map; m.needsUpdate = true; } }); if (a.kind === 'character') oneSkin(g.scene); res.addTree(g.scene); };
  await Promise.all(list.map(model));
  for (const f of Object.values(PICTURES)) new Image().src = f; // the stylesheet uses these; fetching early keeps the first inheritance screen from popping in
  const reliefs: Kit['reliefs'] = {}, bring = async (id: string) => { const a = man.assets[id]!; if (!a.files) { await model(a); return; } reliefs[id] = await Promise.all(a.files.map(relief)); a.files.forEach((f, i) => { relieved[RELIEF.find((k) => f.includes(k))!] = reliefs[id]![i]!; }); };
  const arm = (n: string) => gltf.weapons!.scene.getObjectByName(n) ?? gltf.treasures?.scene.getObjectByName(n);
  return { gltf, arm, casts: new Casts(res), welds: new Welds(res), moves: { hero: { clips: new Map(gltf.hero!.animations.map((c) => [c.name, c])), info: man.assets.hero!.clips! }, foes }, colliders: man.assets.arena!.colliders ?? [], peakColliders: man.assets.peak!.colliders ?? [], peakWalls: [...(man.assets.peak!.colliders ?? []), ...(man.assets.peak!.walls ?? [])], peakBrink: man.assets.peak!.brink ?? [], dellColliders: man.assets.dell!.colliders ?? [], ledge: man.assets.ledge!, court: man.assets.court!, wall: man.assets.wall!, marsh: man.assets.marsh!, altar: man.assets.altar!, smith: { mounts: man.assets.weapons!.mounts!, parts: man.assets.arms!.parts!, sheet: man.assets.arms!.sheet! }, relief: relieved, reliefs, bring, prints, well: man.assets.well!, file: async (f) => webp(await grab(base + f)) };
}

/** What a whole number in a column stands for at most, by the bytes it takes. */
const MOST: Record<number, readonly [signed: number, plain: number]> = { 1: [127, 255], 2: [32767, 65535] };
/** A column as plain numbers, however it is stored; without one, `other` everywhere. */
function plainly(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined, size: number, n: number, other: number) {
  const f = new Float32Array(n * size); if (!a) return f.fill(other); const { a: from, step, o } = raw(a), signed = from instanceof Int16Array || from instanceof Int8Array, top = a.normalized ? MOST[from.BYTES_PER_ELEMENT]![signed ? 0 : 1] : 1;
  for (let i = 0, p = o; i < n; i++, p += step) for (let j = 0; j < size; j++) { const v = from[p + j]! / top; f[i * size + j] = signed && v < -1 ? -1 : v; } return f;
}
/** Flatten a node into one float geometry (undoing mesh quantisation) for instancing. */
export function bakeGeometry(root: THREE.Object3D, res: Disposer, uv = false): THREE.BufferGeometry {
  root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert(), out: THREE.BufferGeometry[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; const g = new THREE.BufferGeometry(), n = m.geometry.getAttribute('position').count, to = inv.clone().multiply(m.matrixWorld), E = to.elements, F = new THREE.Matrix3().getNormalMatrix(to).elements, col = (k: string, size: number, other: number) => { const f = plainly(m.geometry.getAttribute(k), size, n, other); g.setAttribute(k, new THREE.BufferAttribute(f, size)); return f; };
    const P = col('position', 3, 1), Q = col('normal', 3, 1); col('color', 3, 1); if (uv) col('uv', 2, 0);
    for (let i = 0; i < n * 3; i += 3) { // what applyMatrix4 would do, without asking each point for each of its numbers
      const x = P[i]!, y = P[i + 1]!, z = P[i + 2]!, a = Q[i]!, b = Q[i + 1]!, c = Q[i + 2]!; P[i] = E[0] * x + E[4] * y + E[8] * z + E[12]; P[i + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; P[i + 2] = E[2] * x + E[6] * y + E[10] * z + E[14];
      const u = F[0] * a + F[3] * b + F[6] * c, v = F[1] * a + F[4] * b + F[7] * c, w = F[2] * a + F[5] * b + F[8] * c, k = 1 / (Math.sqrt(u * u + v * v + w * w) || 1); Q[i] = u * k; Q[i + 1] = v * k; Q[i + 2] = w * k;
    }
    g.setIndex(m.geometry.index ? Array.from(m.geometry.index.array) : null); out.push(g);
  });
  const g = mergeGeometries(out)!; out.forEach((x) => x.dispose()); return res.add(g);
}
