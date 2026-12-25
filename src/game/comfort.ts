/** How much of the game's force reaches the eye. `shake` is everything that moves the whole picture (the shudder, the punch-in, the smear towards the edges), `flash` everything that lights all of it up at once, `slow` the moments in which time drags or stands still. The rules count in the game's own time and do not ask, all but the soldiers' drill: its drum counts in the player's. */
export const FORCES = ['shake', 'flash', 'slow'] as const;
export type Force = (typeof FORCES)[number];
/** Shares of what the trailer shows. */
const STEPS = { full: 1, low: 0.35, off: 0 } as const, ORDER = ['full', 'low', 'off'] as const, KEY = 'against-heaven.comfort';
export type Step = keyof typeof STEPS;
/** Whoever has asked his machine for less motion starts with little of the first two, until he says otherwise in the game. Slow motion he keeps: it is less of it, not more, and what it gives after a parry is time. */
const now = ((): Record<Force, Step> => {
  const s: Step = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'low' : 'full', own: Record<Force, Step> = { shake: s, flash: s, slow: 'full' };
  try { const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Record<Force, Step>>; for (const f of FORCES) { const k = kept[f]; if (k && ORDER.includes(k)) own[f] = k; } } catch { /* nothing kept, or nobody may look */ } return own;
})();
/** The share of it that is wanted. */
export const share = (f: Force) => STEPS[now[f]];
export const comfort = () => ({ ...now });
/** What the one button for all three says: the stronger of shake and flashes, for those are what somebody may have asked less of. */
export const most = (c: Record<Force, Step> = now) => ORDER[Math.min(ORDER.indexOf(c.shake), ORDER.indexOf(c.flash))]!;
/** One step down, and from none back to all of it. Without a name all three go together. */
export function ease(f?: Force) {
  const next = ORDER[(ORDER.indexOf(f ? now[f] : most()) + 1) % ORDER.length]!; for (const k of f ? [f] : FORCES) now[k] = next;
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* private window: it holds until the page closes */ } return comfort();
}
