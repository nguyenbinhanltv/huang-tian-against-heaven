import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { pack } from './scripts/pack.ts';
import { LATER } from './src/game/needs.ts';

/**
 * Give every model and texture of the build a name that carries its content hash, so browsers and Cloudflare can keep it for good
 * and an old pod can never answer for a new file. Models are packed on the way (scripts/pack.ts), and become .bin because Cloudflare does not cache .glb unless told to.
 * The page is told what the menu waits for, and src/game/fetch.ts, which stands in it as a file of its own, asks for that at once: otherwise the line lies idle until the game has come and been read.
 */
const stampAssets = (): Plugin => { let dir = 'dist'; return {
  name: 'stamp-assets', apply: 'build',
  configResolved(c) { dir = resolve(c.root, c.build.outDir); }, // so that `vite build --outDir elsewhere` stamps its own files and not somebody else's
  async closeBundle() {
    const path = join(dir, 'assets/manifest.json'), man = JSON.parse(readFileSync(path, 'utf8')) as { assets: Record<string, { kind?: string; url?: string; files?: string[]; hash: string; bytes: number; skin?: string; skinHash?: string; half?: string; halfHash?: string; parts?: unknown; slab?: unknown }> };
    const stamp = (f: string, hash: string) => { const to = f.replace(/\.(\w+)$/, (_, ext: string) => `-${hash.slice(0, 8)}.${ext === 'glb' ? 'bin' : ext}`); renameSync(join(dir, f), join(dir, to)); return to; };
    await Promise.all(Object.entries(man.assets).filter(([, a]) => a.url?.endsWith('.glb')).map(async ([id, a]) => { const f = join(dir, a.url!), was = readFileSync(f), now = await pack(was, id); writeFileSync(f, now); a.bytes += now.length - was.length; a.hash = createHash('sha256').update(now).digest('hex'); }));
    for (const a of Object.values(man.assets)) if (a.files && a.kind !== 'image') a.url = (a.files = a.files!.map((f) => stamp(f, a.hash)))[0]; else if (a.url && !a.files) { a.url = stamp(a.url, a.hash); if (a.skin) a.skin = stamp(a.skin, a.skinHash!); if (a.half) a.half = stamp(a.half, a.halfHash!); }
    // Pictures reach the page through the bundler, already stamped; the plain copies from public/ would never be asked for. What the manifest says about their layout stays.
    for (const [id, a] of Object.entries(man.assets)) if (a.kind === 'image') { for (const f of a.files!) rmSync(join(dir, f)); if (a.parts || a.slab) { delete a.url; a.files = []; } else delete man.assets[id]; }
    writeFileSync(path, JSON.stringify(man));
    const built = readdirSync(join(dir, 'assets')), page = join(dir, 'index.html'), here = (f: string) => './' + f, /* two names are one picture in two sizes: the page takes the one its machine needs */ first = [here('assets/manifest.json'), ...Object.entries(man.assets).filter(([id, a]) => a.url && !a.files && !LATER.has(id)).flatMap(([, a]) => [here(a.url!), ...(a.skin ? [[here(a.skin), here(a.half!)]] : [])])], early = built.find((f) => /^fetch-.*\.js$/.test(f) && readFileSync(join(dir, 'assets', f), 'utf8').includes('getElementById'))!; for (const f of built) if (/^names-.*\.js$/.test(f) || (/^fetch-.*\.js$/.test(f) && f !== early)) rmSync(join(dir, 'assets', f)); /* nobody asks for the list itself, nor for the door the bundler puts before a file that others share */
    writeFileSync(page, readFileSync(page, 'utf8').replace(/^(\s*)<script type="module"/m, (tag, pad: string) => `${pad}<script type="application/json" id="first">${JSON.stringify(first)}</script>${pad}<script type="module" crossorigin src="./assets/${early}"></script>${tag}`)); // not async: Safari then keeps it back until the game has come
  },
}; };

// refs/ is served by the dev server only (project root). It is never copied into dist/.
export default defineConfig({
  plugins: [react(), stampAssets()],
  base: './',
  // Work trees kept inside the project are other people's copies: a change there must not reload this page. (Relative to the root, so a server started in one of them still watches its own files.)
  server: { strictPort: true, watch: { ignored: [join(import.meta.dirname, '.claude') + '/**'] } },
  // What the game is built on changes a few times a year, the game several times a day: in a file of its own it keeps its name, and somebody who comes back after a release fetches only the rest. src/engine.ts holds it to one list of names, whatever the game uses of them at the moment.
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, rolldownOptions: { input: { index: 'index.html', fetch: 'src/game/fetch.ts', names: 'src/engine.ts' }, preserveEntrySignatures: 'exports-only' /* or the list would count for nothing */, output: { codeSplitting: { groups: [{ name: 'engine', test: /node_modules/ }] } } } },
});
