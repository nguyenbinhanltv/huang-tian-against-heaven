#!/usr/bin/env node
// Dev helper: node scripts/verify/shot.mjs <outDir> <baseUrl> scene[,scene...] [extraFrames]
import { mkdirSync } from 'node:fs';
import { launch, open, ready } from './browser.mjs';
const [out, base, list, extra = '0'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await launch(), q = list.split(',');
const run = async (s) => {
  const t = Date.now(), url = new URL(base); if (s !== 'menu') url.searchParams.set('scene', s); // so the base can carry ?lang=
  const { page, problems, warnings, ctx } = await open(b, url.href);
  try {
    await ready(page); await page.waitForTimeout(s === 'menu' ? 1500 : 250);
    if (+extra) await page.evaluate((n) => window.__HT__.game.step(n), +extra);
    if (['parley', 'dare'].includes(s)) await page.waitForTimeout(1900); // the words are still being written
    await page.screenshot({ path: `${out}/${s}.png` });
    const i = await page.evaluate(() => window.__HT__.game.snapshot());
    console.log(s.padEnd(13), `${Date.now() - t} ms`, `calls ${i.calls} tris ${i.triangles} prog ${i.programs} state ${i.state} boss ${i.bossState}`);
  } catch (e) { console.log(s, 'FAILED', e.message.split('\n')[0], await page.evaluate(() => window.__HT__?.ui.get().error).catch(() => '')); }
  for (const p of [...new Set(problems)].slice(0, 6)) console.log('   !', p.slice(0, 900));
  for (const p of [...new Set(warnings)].slice(0, 3)) console.log('   ?', p.slice(0, 300));
  await ctx.close();
};
await Promise.all(Array.from({ length: Math.min(3, q.length) }, async () => { for (let s; (s = q.shift()); ) await run(s); }));
await b.close();
