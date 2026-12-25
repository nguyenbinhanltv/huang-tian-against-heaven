import { bindOf } from './keys';
import { hyp } from './util';
export type Action = 'attack' | 'parry' | 'dash' | 'release' | 'break' | 'swap' | 'art' | 'sense' | 'n1' | 'n2' | 'n3' | 'n4';

/** Buffered input. Presses stay valid for a short window so combos and parries feel responsive. */
export class Input {
  held = new Set<string>();
  mx = 0; my = 0; aimWithMouse = false; attackHeld = false;
  /** Set by the self-play bot and scripted scenes; overrides keyboard movement. */
  virtual: { x: number; y: number } | null = null;
  /** The thumb on glass or on a gamepad: any length up to one. */
  stick: { x: number; y: number } | null = null;
  private buf = new Map<Action, number>();
  private off: (() => void)[] = []; private wheelAt = 0;
  onMeta: (k: 'pause' | 'arms' | 'tree' | 'freelook' | 'debug' | 'mute') => void = () => {};
  enabled = () => true;

  attach(el: HTMLElement) {
    const on = <E extends Event>(t: EventTarget, n: string, f: (e: E) => void, o?: AddEventListenerOptions) => { t.addEventListener(n, f as EventListener, o); this.off.push(() => t.removeEventListener(n, f as EventListener)); };
    on<KeyboardEvent>(window, 'keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return; // someone is writing a name
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Escape' || e.code === 'KeyP') return this.onMeta('pause');
      if (e.code === 'KeyT') return this.onMeta('arms');
      if (e.code === 'KeyC') return this.onMeta('freelook');
      if (e.code === 'Backquote' || e.code === 'F3') { e.preventDefault(); return this.onMeta('debug'); }
      if (e.code === 'KeyM') return this.onMeta('mute');
      if (e.code === 'KeyE' && !this.enabled()) return this.onMeta('tree'); // in a fight E releases the chain
      if (!this.enabled()) return;
      this.held.add(e.code); this.tapped = true; const a = bindOf(e.code);
      if (a) { e.preventDefault(); if (a !== 'up' && a !== 'down' && a !== 'left' && a !== 'right') this.press(a); if (a === 'attack') this.attackHeld = true; }
      if (e.code.startsWith('Arrow')) e.preventDefault();
    });
    on<KeyboardEvent>(window, 'keyup', (e) => { this.held.delete(e.code); if (bindOf(e.code) === 'attack') this.attackHeld = false; });
    on(window, 'blur', () => this.clear());
    on<PointerEvent>(el, 'pointermove', (e) => { if (e.pointerType !== 'mouse') return; const r = el.getBoundingClientRect(); this.mx = ((e.clientX - r.left) / r.width) * 2 - 1; this.my = 1 - ((e.clientY - r.top) / r.height) * 2; this.aimWithMouse = true; });
    on<PointerEvent>(el, 'pointerdown', (e) => { if (e.pointerType !== 'mouse' || !this.enabled()) return; // fingers go through touch.ts
      if (e.button === 0) { this.press('attack'); this.attackHeld = true; } if (e.button === 1) { e.preventDefault(); this.press('sense'); } if (e.button === 2) this.press('parry'); });
    on<PointerEvent>(window, 'pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 0) this.attackHeld = false; });
    on<WheelEvent>(el, 'wheel', (e) => { if (Math.abs(e.deltaY) > 8 && e.timeStamp - this.wheelAt > 260 && this.enabled()) { this.wheelAt = e.timeStamp; this.press('swap'); } }, { passive: true }); // a trackpad sends dozens of these per flick
    on(el, 'contextmenu', (e) => e.preventDefault());
  }
  detach() { this.off.forEach((f) => f()); this.off = []; this.clear(); }
  clear() { this.held.clear(); this.buf.clear(); this.attackHeld = false; this.stick = null; }
  /** Releasing a chain is a commitment, so it waits out a full stagger; quick actions expire sooner. */
  press(a: Action) { this.tapped = true; this.buf.set(a, a === 'release' ? 0.45 : a === 'attack' ? 0.16 : 0.22); }
  peek(a: Action) { return (this.buf.get(a) ?? 0) > 0; }
  /** Something was pressed since this was last asked, no matter what or where: a key that does nothing, a finger on bare glass. */
  any() { const v = this.tapped; this.tapped = false; this.buf.clear(); return v; } tapped = false;
  take(a: Action) { const v = this.peek(a); if (v) this.buf.delete(a); return v; }
  tick(dt: number) { for (const [k, v] of this.buf) { if (v - dt <= 0) this.buf.delete(k); else this.buf.set(k, v - dt); } }
  axis(out: { x: number; y: number }) {
    if (this.virtual) { out.x = this.virtual.x; out.y = this.virtual.y; return out; }
    if (this.stick) { out.x = this.stick.x; out.y = this.stick.y; return out; }
    let l0 = 0, r = 0, u = 0, d = 0; for (const c of this.held) { const b = bindOf(c); if (b === 'left') l0 = 1; else if (b === 'right') r = 1; else if (b === 'up') u = 1; else if (b === 'down') d = 1; }
    out.x = r - l0; out.y = u - d;
    const l = hyp(out.x, out.y); if (l > 1) { out.x /= l; out.y /= l; } return out;
  }
}
