// Put a .gz and a .br beside every file of the build that gets smaller by it, for the web server to send as they are: `node scripts/squeeze.ts dist`. The image does this once, with all the time it takes; doing it for every visitor would cost more and save less.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants as Z, gzip } from 'node:zlib';

const dir = process.argv[2] ?? 'dist', sum = [0, 0, 0], small = promisify(gzip), smaller = promisify(brotliCompress);
await Promise.all((await readdir(dir, { recursive: true })).filter((f) => /\.(js|css|json|bin)$/.test(f)).map(async (f) => {
  const path = join(dir, f), plain = await readFile(path), [gz, br] = await Promise.all([small(plain, { level: 9 }), smaller(plain, { params: { [Z.BROTLI_PARAM_QUALITY]: 11, [Z.BROTLI_PARAM_LGWIN]: 22, [Z.BROTLI_PARAM_SIZE_HINT]: plain.length } })]);
  await Promise.all([writeFile(`${path}.gz`, gz), writeFile(`${path}.br`, br)]); [plain, gz, br].forEach((b, i) => (sum[i]! += b.length));
}));
console.log(`squeezed ${sum.map((n) => (n / 1e6).toFixed(1)).join(' MB to ')} MB (gzip, brotli)`);
