import type { Element } from './tuning';

/** The order the four seals have on the keys, and in the book. */
export const SEALS: readonly Element[] = ['talisman', 'blade', 'thunder', 'flame'];
/** Whether these three can be a chain of the book: exactly three, and never the same one twice in a row. The last of them closes it. */
export const recipe = (c: readonly Element[]) => c.length === 3 && c[0] !== c[1] && c[1] !== c[2];
export const written = (c: readonly Element[]) => c.join('>');
export const read = (key: string) => key.split('>') as Element[];
/** All thirty-six of them. */
export const RECIPES: ReadonlySet<string> = new Set(SEALS.flatMap((a) => SEALS.flatMap((b) => SEALS.map((c) => [a, b, c] as Element[]))).filter(recipe).map(written));
