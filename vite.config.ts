import { createHash } from 'node:crypto';
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { pack } from './scripts/pack.ts';

/**
 * Give every model and texture of the build a name that carries its content hash, so browsers and Cloudflare can keep it for good
 * and an old pod can never answer for a new file. Models are packed on the way (scripts/pack.ts), and become .bin because Cloudflare does not cache .glb unless told to.
 */
const stampAssets = (): Plugin => { let dir = 'dist'; return {
  name: 'stamp-assets', apply: 'build',
  configResolved(c) { dir = resolve(c.root, c.build.outDir); }, // so that `vite build --outDir elsewhere` stamps its own files and not somebody else's
  async closeBundle() {
    const path = join(dir, 'assets/manifest.json'), man = JSON.parse(readFileSync(path, 'utf8')) as { assets: Record<string, { kind?: string; url?: string; files?: string[]; hash: string; bytes: number; skin?: string; skinHash?: string; parts?: unknown; slab?: unknown }> };
    const stamp = (f: string, hash: string) => { const to = f.replace(/\.(\w+)$/, (_, ext: string) => `-${hash.slice(0, 8)}.${ext === 'glb' ? 'bin' : ext}`); renameSync(join(dir, f), join(dir, to)); return to; };
    await Promise.all(Object.values(man.assets).filter((a) => a.url?.endsWith('.glb')).map(async (a) => { const f = join(dir, a.url!), was = readFileSync(f), now = await pack(was); writeFileSync(f, now); a.bytes += now.length - was.length; a.hash = createHash('sha256').update(now).digest('hex'); }));
    for (const a of Object.values(man.assets)) if (a.files && a.kind !== 'image') a.url = (a.files = a.files!.map((f) => stamp(f, a.hash)))[0]; else if (a.url && !a.files) { a.url = stamp(a.url, a.hash); if (a.skin) a.skin = stamp(a.skin, a.skinHash!); }
    // Pictures reach the page through the bundler, already stamped; the plain copies from public/ would never be asked for. What the manifest says about their layout stays.
    for (const [id, a] of Object.entries(man.assets)) if (a.kind === 'image') { for (const f of a.files!) rmSync(join(dir, f)); if (a.parts || a.slab) { delete a.url; a.files = []; } else delete man.assets[id]; }
    writeFileSync(path, JSON.stringify(man));
  },
}; };

// refs/ is served by the dev server only (project root). It is never copied into dist/.
export default defineConfig({
  plugins: [react(), stampAssets()],
  base: './',
  // Work trees kept inside the project are other people's copies: a change there must not reload this page. (Relative to the root, so a server started in one of them still watches its own files.)
  server: { strictPort: true, watch: { ignored: [join(import.meta.dirname, '.claude') + '/**'] } },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
