import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PICTURES } from '../ui/pictures';
import { Casts } from './plain';
import { oneSkin, Welds } from './whole';
import { grab } from './fetch';
import { unpack } from './unpack';
import type { Quality } from './device';
import type { Disposer } from './util';

export interface AssetEntry { id: string; kind?: string; files?: string[]; url: string; bytes: number; hash: string; tris: number; colliders?: number[][]; walls?: number[][]; posts?: number[][]; tufts?: number[][]; scars?: number[][]; /** Where the ground ends: the ledge's by z from -20 in steps of a metre, the court's by x in half metres. */ brink?: number[]; span?: number; length?: number; /** The picture a model wears, when it has one. */ skin?: string; clips?: Record<string, { duration: number; hit: number | null }>; sockets?: string[]; parts?: Record<string, readonly number[]>; sheet?: readonly number[]; mounts?: Record<string, { collar: number; butt: number; k: number }> }
/** Where the parts of a weapon meet, and where each one's picture lies on the sheet: x, y, width, height, then the point it hangs by. */
export interface Smith { mounts: NonNullable<AssetEntry['mounts']>; parts: NonNullable<AssetEntry['parts']>; sheet: readonly number[] }
/** What somebody can do: the clips by name, and how long each runs and when its blow lands. */
export interface Moves { clips: Map<string, THREE.AnimationClip>; info: Record<string, { duration: number; hit: number | null }> }
export interface Kit { gltf: Record<string, GLTF>; /** Who throws shadows, and how. */ casts: Casts; /** Weapons in one piece. */ welds: Welds; /** The hero moves in his own way; everyone else shares theirs. */ moves: { hero: Moves; foes: Moves }; colliders: number[][]; peakColliders: number[][]; /** All that, and the crags beyond the last step. */ peakWalls: number[][]; /** How far the summit's floor goes, by direction. */ peakBrink: number[]; dellColliders: number[][]; ledge: AssetEntry; court: AssetEntry; altar: AssetEntry; smith: Smith; /** Height maps, row 0 on the far side. */ relief: Record<'paving' | 'seal' | 'strata' | 'cloud', THREE.Texture>; /** The well's pictures, fetched after the menu is up. */ well: AssetEntry; picture(file: string): Promise<ImageBitmap>; /** Fetch one of those left for later. */ bring(id: string): Promise<void>; /** The height maps again, under the entry they came with, for whoever hands them to the graphics card. */ reliefs: Record<string, THREE.Texture[]> }

const RELIEF = ['paving', 'seal', 'strata', 'cloud'] as const;
/** Fetch and unpack everything but the entries in `later`, which `bring` gets one by one. */
export async function loadKit(res: Disposer, quality: Quality, later: ReadonlySet<string>, onProgress: (p: number) => void): Promise<Kit> {
  const base = import.meta.env.BASE_URL, raw = await grab(base + 'assets/manifest.json').catch((e: Error) => { throw new Error(`Asset manifest missing (${e.message}). Run "pnpm assets:build".`); });
  const man = JSON.parse(new TextDecoder().decode(raw)) as { assets: Record<string, AssetEntry> }, list = Object.values(man.assets).filter((a) => !a.files && !later.has(a.id)), loader = new GLTFLoader();
  const total = list.reduce((s, a) => s + a.bytes, 0), got = new Map<string, number>(); let shown = 0; const file = (url: string) => grab(base + url, (n) => { got.set(url, n); let s = 0; for (const v of got.values()) s += v; const p = Math.min(100, Math.floor((s / total) * 100)); if (p > shown) onProgress((shown = p) / 100); });
  const relief = async (f: string) => { const t = res.add(new THREE.Texture(await createImageBitmap(new Blob([await file(f)], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  /** The picture a model wears. Weak machines get it at half the size. */
  const worn = async (f: string) => { const o: ImageBitmapOptions = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }; if (quality === 'low') Object.assign(o, { resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high' }); const t = res.add(new THREE.Texture(await createImageBitmap(new Blob([await file(f)], { type: 'image/webp' }), o))); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const gltf: Record<string, GLTF> = {}, relieved = {} as Kit['relief'], foes: Moves = { clips: new Map(), info: { ...man.assets.moves!.clips, ...man.assets.beast!.clips } };
  const model = async (a: AssetEntry) => { const [g, map] = await Promise.all([file(a.url).then(unpack).then((b) => loader.parseAsync(b, '')), a.skin && worn(a.skin)]); gltf[a.id] = g; if (a.id === 'moves' || a.id === 'beast') for (const c of g.animations) foes.clips.set(c.name, c); if (map) g.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m && m.name !== 'glow') { m.map = map; m.needsUpdate = true; } }); if (a.kind === 'character') oneSkin(g.scene); res.addTree(g.scene); };
  await Promise.all(list.map(model));
  for (const f of Object.values(PICTURES)) new Image().src = f; // the stylesheet uses these; fetching early keeps the first inheritance screen from popping in
  const reliefs: Kit['reliefs'] = {}, bring = async (id: string) => { const a = man.assets[id]!; if (!a.files) { await model(a); return; } reliefs[id] = await Promise.all(a.files.map(relief)); a.files.forEach((f, i) => { relieved[RELIEF.find((k) => f.includes(k))!] = reliefs[id]![i]!; }); };
  return { gltf, casts: new Casts(res), welds: new Welds(res), moves: { hero: { clips: new Map(gltf.hero!.animations.map((c) => [c.name, c])), info: man.assets.hero!.clips! }, foes }, colliders: man.assets.arena!.colliders ?? [], peakColliders: man.assets.peak!.colliders ?? [], peakWalls: [...(man.assets.peak!.colliders ?? []), ...(man.assets.peak!.walls ?? [])], peakBrink: man.assets.peak!.brink ?? [], dellColliders: man.assets.dell!.colliders ?? [], ledge: man.assets.ledge!, court: man.assets.court!, altar: man.assets.altar!, smith: { mounts: man.assets.weapons!.mounts!, parts: man.assets.arms!.parts!, sheet: man.assets.arms!.sheet! }, relief: relieved, reliefs, bring, well: man.assets.well!, picture: async (f) => createImageBitmap(new Blob([await grab(base + f)], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }) };
}

/** Flatten a node into one float geometry (undoing mesh quantisation) for instancing. */
export function bakeGeometry(root: THREE.Object3D, res: Disposer, uv = false): THREE.BufferGeometry {
  root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert(), out: THREE.BufferGeometry[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; const g = new THREE.BufferGeometry(); const n = m.geometry.getAttribute('position').count;
    for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3]] as const) { const a = m.geometry.getAttribute(k), f = new Float32Array(n * s); for (let i = 0; i < n; i++) { f[i * s] = a ? a.getX(i) : 1; f[i * s + 1] = a ? a.getY(i) : 1; f[i * s + 2] = a ? a.getZ(i) : 1; } g.setAttribute(k, new THREE.BufferAttribute(f, s)); }
    if (uv) { const a = m.geometry.getAttribute('uv'), f = new Float32Array(n * 2); for (let i = 0; i < n; i++) { f[i * 2] = a ? a.getX(i) : 0; f[i * 2 + 1] = a ? a.getY(i) : 0; } g.setAttribute('uv', new THREE.BufferAttribute(f, 2)); }
    g.setIndex(m.geometry.index ? Array.from(m.geometry.index.array) : null); g.applyMatrix4(inv.clone().multiply(m.matrixWorld)); out.push(g);
  });
  const g = mergeGeometries(out)!; out.forEach((x) => x.dispose()); return res.add(g);
}
