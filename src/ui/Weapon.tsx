import type { CSSProperties, ReactNode } from 'react';
import type { Smith } from '../game/assets';
import type { Loadout, Slot } from '../game/forge';
import type { WeaponId } from '../game/tuning';

const len = (v: number) => `calc(var(--m) * ${v.toFixed(4)})`;
/** Which picture stands for a part on this weapon; cores and intents have none of their own. */
export const pictureOf = (part: string, slot: Slot, id: WeaponId) => (slot === 'grip' ? `${part}_${id}` : part);
/** One part cut out of the sheet, hung by its joint at `x` metres to the right of the collar. `--m` is the length of a metre. */
export function Bit({ smith, name, x = 0, k = 1, className, children }: { smith: Smith; name: string; x?: number; k?: number; className?: string; children?: ReactNode }) {
  const r = smith.parts[name]; if (!r) return null; const [sx, sy, w, h, ox, oy] = r as [number, number, number, number, number, number], [W, H, px] = smith.sheet as [number, number, number], q = k / px;
  return <i className={'bit ' + (className ?? '')} style={{ left: len(x - ox * q), top: len(-oy * q), width: len(w * q), height: len(h * q), '--size': `${((W / w) * 100).toFixed(3)}% ${((H / h) * 100).toFixed(3)}%`, '--at': `${((sx / (W - w)) * 100).toFixed(3)}% ${((sy / (H - h)) * 100).toFixed(3)}%` } as CSSProperties}>{children}</i>;
}
/** Where the four parts of a weapon hang, in metres right of its collar, and how far it reaches each way. */
export function layout(smith: Smith, id: WeaponId, fit: Loadout) {
  const m = smith.mounts[id]!, px = smith.sheet[2]!, end = m.collar - m.butt, at: Partial<Record<Slot, { name: string; x: number; k: number }>> = { grip: { name: `${fit.grip}_${id}`, x: m.collar, k: 1 }, pommel: { name: fit.pommel, x: end, k: m.k }, blade: { name: fit.blade, x: 0, k: 1 }, guard: { name: fit.guard, x: 0, k: m.k } };
  const p = smith.parts[fit.pommel]!, left = -smith.parts[fit.blade]![4]! / px, right = end + ((p[2]! - p[4]!) / px) * m.k; return { at, left, right };
}
/** A whole weapon as it is fitted, tip to the left. */
export function Weapon({ smith, id, fit, className, glow }: { smith: Smith; id: WeaponId; fit: Loadout; className?: string; glow?: (s: Slot) => ReactNode }) {
  const { at } = layout(smith, id, fit); return <div className={className}>{(Object.entries(at) as [Slot, { name: string; x: number; k: number }][]).map(([s, b]) => <Bit key={s + b.name} smith={smith} {...b} className={s}>{glow?.(s)}</Bit>)}</div>;
}
