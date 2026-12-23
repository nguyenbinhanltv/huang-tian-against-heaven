/** No bytes for this long means the line has stalled, seconds. */
const STALL = 5;
/** A file still coming after this long gets a second request beside the first; whichever ends first wins. */
const HEDGE = 12;
const TRIES = 5;

/** Read one response to the end, giving up as soon as it stops moving. */
async function read(url: string, abort: AbortController, moved: (bytes: number) => void): Promise<ArrayBuffer> {
  let timer = 0; const tick = () => { clearTimeout(timer); timer = window.setTimeout(() => abort.abort(new Error('stalled')), STALL * 1000); };
  try {
    tick(); const r = await fetch(url, { signal: abort.signal }); if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const parts: Uint8Array[] = [], body = r.body!.getReader(); let n = 0;
    for (;;) { tick(); const { done, value } = await body.read(); if (done) break; parts.push(value); n += value.length; moved(n); }
    const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out.buffer;
  } finally { clearTimeout(timer); }
}

/** Fetch a file over a line that may hang: stalled requests are dropped and asked for again, slow ones are raced. `moved` hears the most bytes any request has so far. */
export async function grab(url: string, moved: (bytes: number) => void = () => {}): Promise<ArrayBuffer> {
  let best = 0, asked = 0, over = false; const live = new Set<AbortController>(), far = (n: number) => { if (n > best) moved((best = n)); };
  // A repeat carries its number, so no cache on the way can join it to the request that hangs.
  const lane = async () => { for (let i = 0; ; i++) { const c = new AbortController(), k = asked++; live.add(c); try { return await read(k ? `${url}${url.includes('?') ? '&' : '?'}r=${k}` : url, c, far); } catch (e) { if (over || i + 1 >= TRIES) throw new Error(`${url}: ${(e as Error).message}`); await new Promise((r) => setTimeout(r, 300 * 2 ** i)); } finally { live.delete(c); } } };
  let second = 0; const hedge = new Promise<ArrayBuffer>((ok, no) => { second = window.setTimeout(() => lane().then(ok, no), HEDGE * 1000); });
  try { return await Promise.any([lane(), hedge]); } catch (e) { throw e instanceof AggregateError ? e.errors[0] : e; } finally { over = true; clearTimeout(second); for (const c of live) c.abort(); }
}
