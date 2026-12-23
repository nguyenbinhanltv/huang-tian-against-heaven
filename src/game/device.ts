/** What kind of machine this is, and how much it is asked to draw. */
export type Quality = 'high' | 'medium' | 'low';
const KEY = 'against-heaven.graphics', LEVELS: readonly string[] = ['high', 'medium', 'low'], asked = new URLSearchParams(location.search);
const known = (v: string | null): Quality | null => (v && LEVELS.includes(v) ? (v as Quality) : null);

/** Fingers first? `?touch=1` and `?touch=0` answer for the machine. */
export const fingers = () => (asked.get('touch') ? asked.get('touch') === '1' : matchMedia('(hover: none) and (pointer: coarse)').matches);
export const phone = () => Math.min(screen.width, screen.height) < 600;

/** The level somebody picked in the menu, or null while the game decides. */
export function picked(): Quality | null { try { return known(localStorage.getItem(KEY)); } catch { return null; } }
/** Only some browsers say how much memory there is; the rest start in the middle and the resolution follows the frame rate. */
export function quality(): Quality {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return known(asked.get('q')) ?? picked() ?? (!fingers() ? 'high' : memory !== undefined && memory <= 3 ? 'low' : 'medium');
}
export const automatic = () => !known(asked.get('q')) && !picked();
export function pick(q: Quality | null) { try { if (q) localStorage.setItem(KEY, q); else localStorage.removeItem(KEY); } catch { /* private window: it holds until the page closes */ } }
/** The most pixels per CSS pixel worth drawing. A phone packs three into each and nobody can see the third, so small screens are held to a number of pixels rather than a ratio. */
export function sharpness(q: Quality, w: number, h: number) {
  const dpr = window.devicePixelRatio || 1, room = (n: number) => Math.sqrt(n / (w * h));
  return Math.min(dpr, q === 'high' ? (fingers() ? Math.max(1.5, Math.min(2, room(2.6e6))) : 1.5) : q === 'medium' ? Math.max(1, Math.min(2, room(1.5e6))) : Math.max(1, Math.min(1.5, room(0.8e6))));
}

/** iPhones only give a page the whole screen once it is on the home screen. */
export const canFill = () => typeof document.documentElement.requestFullscreen === 'function' && document.fullscreenEnabled;
export const installed = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
export async function fill(on = !document.fullscreenElement) {
  if (!canFill()) return;
  try {
    if (!on) { if (document.fullscreenElement) await document.exitFullscreen(); return; }
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch { /* refused, or no such lock here: the game plays on as it is */ }
}
