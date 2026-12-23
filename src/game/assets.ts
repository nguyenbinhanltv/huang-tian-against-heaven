import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PICTURES } from '../ui/pictures';
import { grab } from './fetch';
import type { Disposer } from './util';

export interface AssetEntry { id: string; kind?: string; files?: string[]; url: string; bytes: number; hash: string; tris: number; colliders?: number[][]; posts?: number[][]; tufts?: number[][]; scars?: number[][]; /** Where the ground ends: the ledge's by z from -20 in steps of a metre, the court's by x in half metres. */ brink?: number[]; span?: number; length?: number; clips?: Record<string, { duration: number; hit: number | null }>; sockets?: string[]; parts?: Record<string, readonly number[]>; sheet?: readonly number[]; mounts?: Record<string, { collar: number; butt: number; k: number }> }
/** Where the parts of a weapon meet, and where each one's picture lies on the sheet: x, y, width, height, then the point it hangs by. */
export interface Smith { mounts: NonNullable<AssetEntry['mounts']>; parts: NonNullable<AssetEntry['parts']>; sheet: readonly number[] }
export interface Kit { gltf: Record<string, GLTF>; clips: Map<string, THREE.AnimationClip>; clipInfo: Record<string, { duration: number; hit: number | null }>; colliders: number[][]; peakColliders: number[][]; dellColliders: number[][]; ledge: AssetEntry; court: AssetEntry; altar: AssetEntry; smith: Smith; /** Height maps, row 0 on the far side. */ relief: { paving: THREE.Texture; seal: THREE.Texture; strata: THREE.Texture; cloud: THREE.Texture }; /** The well's pictures, fetched after the menu is up. */ well: AssetEntry; picture(file: string): Promise<ImageBitmap> }

export async function loadKit(res: Disposer, onProgress: (p: number) => void): Promise<Kit> {
  const base = import.meta.env.BASE_URL, raw = await grab(base + 'assets/manifest.json').catch((e: Error) => { throw new Error(`Asset manifest missing (${e.message}). Run "pnpm assets:build".`); });
  const man = JSON.parse(new TextDecoder().decode(raw)) as { assets: Record<string, AssetEntry> }, list = Object.values(man.assets).filter((a) => !a.files), reliefs = [man.assets.carving!, man.assets.strata!, man.assets.cloud!], carved = reliefs.flatMap((a) => a.files!), loader = new GLTFLoader();
  const total = [...list, ...reliefs].reduce((s, a) => s + a.bytes, 0), got = new Map<string, number>(); let shown = 0; const file = (url: string) => grab(base + url, (n) => { got.set(url, n); let s = 0; for (const v of got.values()) s += v; const p = Math.min(100, Math.floor((s / total) * 100)); if (p > shown) onProgress((shown = p) / 100); });
  const relief = async (f: string) => { const t = res.add(new THREE.Texture(await createImageBitmap(new Blob([await file(f)], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const gltf: Record<string, GLTF> = {}, models = list.map(async (a) => { const g = await loader.parseAsync(await file(a.url), ''); gltf[a.id] = g; res.addTree(g.scene); });
  const [[paving, seal, strata, cloud]] = await Promise.all([Promise.all(carved.map(relief)), ...models]);
  for (const f of Object.values(PICTURES)) new Image().src = f; // the stylesheet uses these; fetching early keeps the first inheritance screen from popping in
  const clips = new Map([...gltf.hero!.animations, ...gltf.beast!.animations].map((c) => [c.name, c]));
  return { gltf, clips, clipInfo: { ...man.assets.hero!.clips, ...man.assets.beast!.clips }, colliders: man.assets.arena!.colliders ?? [], peakColliders: man.assets.peak!.colliders ?? [], dellColliders: man.assets.dell!.colliders ?? [], ledge: man.assets.ledge!, court: man.assets.court!, altar: man.assets.altar!, smith: { mounts: man.assets.weapons!.mounts!, parts: man.assets.arms!.parts!, sheet: man.assets.arms!.sheet! }, relief: { paving: paving!, seal: seal!, strata: strata!, cloud: cloud! }, well: man.assets.well!, picture: async (f) => createImageBitmap(new Blob([await grab(base + f)], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }) };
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
