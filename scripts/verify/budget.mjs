// What each staged scene may cost the graphics card: draws and triangles, at the highest setting. Both are counted, not timed, so a busy machine cannot change them.
// `scenes` fails when one goes more than 5% over. `--rebudget` writes down what the scenes cost now; do that when a scene is new, has become cheaper, or is meant to cost more, and say why in the commit.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OVER = 1.05, k = (n) => (n / 1000).toFixed(0) + 'k';
export function budget(dir) {
  const file = join(dir, 'budget.json'), read = () => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}), allowed = read(), now = {};
  return {
    /** Is this scene within its means? */
    judge(name, { calls, triangles }) {
      now[name] = { draws: calls, triangles }; const b = allowed[name]; if (!b) return { ok: false, says: `no budget yet: ${calls} draws, ${k(triangles)} triangles. Write it down with --rebudget` };
      const over = [[calls, b.draws, 'draws', String], [triangles, b.triangles, 'triangles', k]].filter(([is, may]) => is > may * OVER);
      return { ok: !over.length, says: over.length ? over.map(([is, may, what, f]) => `${f(is)} ${what}, ${((is / may - 1) * 100).toFixed(0)}% over ${f(may)}`).join('; ') : `${calls} of ${b.draws} draws, ${k(triangles)} of ${k(b.triangles)} triangles` };
    },
    /** Keep the numbers of this run. Scenes it did not play keep theirs, those that no longer exist are dropped. */
    keep(exist) { const all = { ...read(), ...now }, lines = Object.keys(all).filter((n) => exist.includes(n)).sort().map((n) => `  ${JSON.stringify(n)}: { "draws": ${all[n].draws}, "triangles": ${all[n].triangles} }`); writeFileSync(file, `{\n${lines.join(',\n')}\n}\n`); return Object.keys(now).length; },
  };
}
