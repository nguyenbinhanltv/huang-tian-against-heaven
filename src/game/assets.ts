import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Disposer } from './util';

export interface AssetEntry { id: string; kind?: string; files?: string[]; url: string; bytes: number; hash: string; tris: number; colliders?: number[][]; posts?: number[][]; tufts?: number[][]; scars?: number[][]; clips?: Record<string, { duration: number; hit: number | null }>; sockets?: string[] }
export interface Kit { gltf: Record<string, GLTF>; clips: Map<string, THREE.AnimationClip>; clipInfo: Record<string, { duration: number; hit: number | null }>; colliders: number[][]; peakColliders: number[][]; altar: AssetEntry }

export async function loadKit(res: Disposer, onProgress: (p: number) => void): Promise<Kit> {
  const base = import.meta.env.BASE_URL, r = await fetch(base + 'assets/manifest.json');
  if (!r.ok) throw new Error(`Asset manifest missing (HTTP ${r.status}). Run "pnpm assets:build".`);
  const man = (await r.json()) as { assets: Record<string, AssetEntry> }, all = Object.values(man.assets), list = all.filter((a) => a.kind !== 'image'), loader = new GLTFLoader();
  for (const f of all.flatMap((a) => a.files ?? [])) new Image().src = base + f; // the stylesheet uses these; fetching early keeps the first inheritance screen from popping in
  const total = list.reduce((s, a) => s + a.bytes, 0); let done = 0; const gltf: Record<string, GLTF> = {};
  await Promise.all(list.map(async (a) => { const g = await loader.loadAsync(`${base}${a.url}?v=${a.hash}`); gltf[a.id] = g; res.addTree(g.scene); done += a.bytes; onProgress(done / total); }));
  const clips = new Map(gltf.hero!.animations.map((c) => [c.name, c]));
  return { gltf, clips, clipInfo: man.assets.hero!.clips ?? {}, colliders: man.assets.arena!.colliders ?? [], peakColliders: man.assets.peak!.colliders ?? [], altar: man.assets.altar! };
}

/** Flatten a node into one float geometry (undoing mesh quantisation) for instancing. */
export function bakeGeometry(root: THREE.Object3D, res: Disposer): THREE.BufferGeometry {
  root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert(), out: THREE.BufferGeometry[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; const g = new THREE.BufferGeometry(); const n = m.geometry.getAttribute('position').count;
    for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3]] as const) { const a = m.geometry.getAttribute(k), f = new Float32Array(n * s); for (let i = 0; i < n; i++) { f[i * s] = a ? a.getX(i) : 1; f[i * s + 1] = a ? a.getY(i) : 1; f[i * s + 2] = a ? a.getZ(i) : 1; } g.setAttribute(k, new THREE.BufferAttribute(f, s)); }
    g.setIndex(m.geometry.index ? Array.from(m.geometry.index.array) : null); g.applyMatrix4(inv.clone().multiply(m.matrixWorld)); out.push(g);
  });
  const g = mergeGeometries(out)!; out.forEach((x) => x.dispose()); return res.add(g);
}
