// Shared launcher: headless Chromium on the real GPU where one exists, software GL otherwise (CI).
import { cpus, loadavg } from 'node:os';
import { chromium, webkit } from 'playwright';
/** How much longer a page may take to start or to be photographed while the machine is busy with other things: up to five times. What is measured in frames or milliseconds has nothing to do with it. */
const patience = () => Math.min(5, Math.max(1, loadavg()[0] / cpus().length / 6));
/** Every page asks for English unless a check says otherwise: left alone, a browser speaks the language of the machine it runs on. */
const english = (b) => { const make = b.newContext.bind(b); b.newContext = (o = {}) => make({ locale: 'en-US', ...o }); return b; };
// HT_RESOLVE=host:ip checks a new domain before this machine's DNS cache has caught up.
export async function launch(engine = 'chromium') {
  if (engine === 'webkit') return english(await webkit.launch()); // what every browser on an iPhone or iPad is built on
  const gpu = process.platform === 'darwin' ? ['--use-angle=metal'] : process.env.HT_GPU ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const [host, ip] = (process.env.HT_RESOLVE ?? '').split(':'), dns = host && ip ? [`--host-resolver-rules=MAP ${host} ${ip}`] : [];
  return english(await chromium.launch({ channel: 'chromium', headless: true, args: [...gpu, ...dns, '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] }));
}
/** Open a page that records every console error, warning and page error. With `touch` the machine has fingers and no mouse. */
export async function open(browser, url, o = {}) {
  const ctx = await browser.newContext({ viewport: { width: o.width ?? 1280, height: o.height ?? 720 }, deviceScaleFactor: o.dpr ?? 1, ...(o.touch ? { hasTouch: true, isMobile: true } : {}) }), page = await ctx.newPage(), problems = [], warnings = []; page.setDefaultTimeout(30000 * patience()); if (o.init) await page.addInitScript(o.init);
  page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text()); else if (m.type() === 'warning') warnings.push(m.text()); });
  page.on('pageerror', (e) => problems.push('page: ' + e.message));
  page.on('requestfailed', (r) => { if (!/ERR_ABORTED|^cancelled$/.test(r.failure()?.errorText ?? '')) /* given up by the page itself; WebKit has its own word for it */ problems.push('request: ' + r.url() + ' ' + r.failure()?.errorText); });
  await page.goto(url, { waitUntil: 'load' });
  return { page, ctx, problems, warnings };
}
/** Resolves once shaders are compiled and any ?scene= has been staged; rejects on a start-up error. */
export async function ready(page, ms = 60000) {
  await page.waitForFunction(() => window.__HT__?.ready || window.__HT__?.ui.get().phase === 'error', null, { timeout: ms * patience(), polling: 100 });
  const err = await page.evaluate(() => (window.__HT__.ready ? '' : window.__HT__.ui.get().error)); if (err) throw new Error('start-up failed: ' + err);
}
