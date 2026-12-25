import { quality } from './device';

/** No bytes for this long means the line has stalled, seconds. */
const STALL = 5;
/** A file still coming after this long gets a second request beside the first; whichever ends first wins. */
const HEDGE = 12;
const TRIES = 5;

/** Read one response to the end, giving up as soon as it stops moving. */
async function read(url: string, abort: AbortController, moved: (bytes: number) => void, early: boolean): Promise<ArrayBuffer> {
  let n = 0, still = 0; const watch = window.setInterval(() => { if (early && !n && !begun) return; /* the game itself goes before it, so nothing need have come yet */ if (++still > STALL * 4) abort.abort(new Error('stalled')); }, 250);
  try {
    const r = await fetch(url, { signal: abort.signal, priority: early ? 'low' : 'auto' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); still = 0;
    const parts: Uint8Array[] = [], body = r.body!.getReader();
    for (;;) { const { done, value } = await body.read(); if (done) break; still = 0; parts.push(value); n += value.length; moved(n); }
    const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out.buffer;
  } finally { clearInterval(watch); }
}

async function get(url: string, moved: (bytes: number) => void, early: boolean): Promise<ArrayBuffer> {
  let best = 0, asked = 0, over = false; const live = new Set<AbortController>(), far = (n: number) => { if (n > best) moved((best = n)); };
  // A repeat carries its number, so no cache on the way can join it to the request that hangs.
  const lane = async () => { for (let i = 0; ; i++) { const c = new AbortController(), k = asked++; live.add(c); try { return await read(k ? `${url}${url.includes('?') ? '&' : '?'}r=${k}` : url, c, far, early && !k); } catch (e) { if (over || i + 1 >= TRIES) throw new Error(`${url}: ${(e as Error).message}`); await new Promise((r) => setTimeout(r, 300 * 2 ** i)); } finally { live.delete(c); } } };
  let second = 0; const hedge = new Promise<ArrayBuffer>((ok, no) => { second = window.setTimeout(() => lane().then(ok, no), HEDGE * 1000); });
  try { return await Promise.any([lane(), hedge]); } catch (e) { throw e instanceof AggregateError ? e.errors[0] : e; } finally { over = true; clearTimeout(second); for (const c of live) c.abort(); }
}

/** Asked for before anybody needed it: how far it has come, and who wants to know. */
interface Sent { file: Promise<ArrayBuffer>; n: number; hear(bytes: number): void }
const sent = new Map<string, Sent>(); /** The game has come and asks for things itself. */ let begun = false;
/** Fetch a file over a line that may hang: stalled requests are dropped and asked for again, slow ones are raced. `moved` hears the most bytes any request has so far. If the file is on its way already, that is the one. */
export async function grab(url: string, moved: (bytes: number) => void = () => {}): Promise<ArrayBuffer> { begun = true; const s = sent.get(url); if (!s) return get(url, moved, false); sent.delete(url); s.hear = moved; if (s.n) moved(s.n); return s.file; }

// The build puts this file into the page by itself, ahead of the game, and beside it the list of what the menu waits for (vite.config.ts). So all of that is on its way while the game is still being fetched and read. A preload link would do the same with less, but Safari does not hand its files on to fetch() and gets every one of them twice.
for (const x of JSON.parse(document.getElementById('first')?.textContent ?? '[]') as (string | [whole: string, half: string])[]) { const url = typeof x === 'string' ? x : x[quality() === 'high' ? 0 : 1], s: Sent = { n: 0, hear() {}, file: get(url, (n) => s.hear((s.n = n)), !url.endsWith('.json')) }; s.file.catch(() => {}); /* whoever takes it hears of it */ sent.set(url, s); }
