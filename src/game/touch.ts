import type { Action, Input } from './input';
import { hyp } from './util';

const DEAD = 0.14, FULL = 0.62;
interface Finger { act: string; button: Element | null; x: number; y: number }
/** Thumbs on glass. A stick appears wherever the left thumb lands, and the buttons under the right one press the same buffered keys a keyboard does, so chains and parries keep their timing. Every finger holds its own button. */
export class TouchPad {
  private down = new Map<number, Finger>(); private off: (() => void)[] = []; private stick: HTMLElement | null = null; private nub: HTMLElement | null = null;
  constructor(private input: Input, private root: HTMLElement, private mode: { on: () => boolean; set: (on: boolean) => void }) {
    const on = <E extends Event>(t: EventTarget, n: string, f: (e: E) => void, o?: AddEventListenerOptions) => { t.addEventListener(n, f as EventListener, o); this.off.push(() => t.removeEventListener(n, f as EventListener, o)); };
    // Whatever was used last decides which controls are shown.
    on<PointerEvent>(window, 'pointerdown', (e) => { const touch = e.pointerType !== 'mouse'; if (touch !== mode.on()) mode.set(touch); if (touch) input.aimWithMouse = false; }, { capture: true });
    on<KeyboardEvent>(window, 'keydown', (e) => { if (mode.on() && !(e.target instanceof HTMLInputElement) && /^(Key|Arrow|Digit|Space|Shift)/.test(e.code)) mode.set(false); }, { capture: true });
    on<PointerEvent>(root, 'pointerdown', (e) => this.press(e)); on<PointerEvent>(root, 'pointermove', (e) => this.move(e));
    for (const n of ['pointerup', 'pointercancel']) on<PointerEvent>(window, n, (e) => this.lift(e.pointerId));
    // No page zoom, magnifier or long-press menu in the middle of a fight.
    on<TouchEvent>(root, 'touchstart', (e) => { if (this.playing && e.cancelable) e.preventDefault(); }, { passive: false }); on(root, 'contextmenu', (e) => { if (mode.on()) e.preventDefault(); }); on(document, 'gesturestart', (e) => e.preventDefault());
  }
  private get playing() { return this.mode.on() && this.input.enabled(); }
  /** One notch of a pad: how far a button or the stick reaches, in pixels. */
  private get unit() { return (this.stick?.offsetWidth ?? 120) / 2; }
  private press(e: PointerEvent) {
    if (e.pointerType === 'mouse' || !this.playing) return; this.input.tapped = true; const b = (e.target as Element).closest('[data-act]'), box = this.root.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    if (b) {
      const act = b.getAttribute('data-act')!; if (act === 'pause') { this.input.onMeta('pause'); return; }
      this.down.set(e.pointerId, { act, button: b, x, y }); b.classList.add('down'); this.input.press(act as Action); if (act === 'attack') this.input.attackHeld = true;
    } else if (x < box.width * 0.45 && !this.held('stick')) {
      this.stick = this.root.querySelector('.stick'); this.nub = this.root.querySelector('.stick i'); this.down.set(e.pointerId, { act: 'stick', button: this.stick, x, y }); this.stick?.classList.add('down'); this.lean(x, y, x, y);
    } else return;
    try { this.root.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ }
  }
  private move(e: PointerEvent) {
    const f = this.down.get(e.pointerId); if (f?.act !== 'stick') return; if (!this.playing) { this.input.stick = null; return; }
    const box = this.root.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top, r = this.unit, d = hyp(x - f.x, y - f.y);
    if (d > r) { f.x += (x - f.x) * (1 - r / d); f.y += (y - f.y) * (1 - r / d); } // the base follows a thumb that wanders, so turning back is always one short push
    this.lean(f.x, f.y, x, y);
  }
  private lean(bx: number, by: number, x: number, y: number) {
    const r = this.unit, dx = (x - bx) / r, dy = (y - by) / r, d = hyp(dx, dy), k = d < DEAD ? 0 : Math.min(1, (d - DEAD) / (FULL - DEAD)) / d; this.input.stick = { x: dx * k, y: -dy * k };
    if (this.stick) this.stick.style.transform = `translate3d(${bx.toFixed(1)}px,${by.toFixed(1)}px,0) translate(-50%,-50%)`; if (this.nub) this.nub.style.transform = `translate3d(${(dx * r).toFixed(1)}px,${(dy * r).toFixed(1)}px,0)`;
  }
  private held(act: string) { for (const f of this.down.values()) if (f.act === act) return true; return false; }
  private lift(id: number) {
    const f = this.down.get(id); if (!f) return; this.down.delete(id); if (f.act !== 'stick') { if (!this.held(f.act)) f.button?.classList.remove('down'); if (f.act === 'attack' && !this.held('attack')) this.input.attackHeld = false; return; }
    this.input.stick = null; f.button?.classList.remove('down'); if (this.stick) this.stick.style.transform = ''; if (this.nub) this.nub.style.transform = ''; // back to its resting place
  }
  dispose() { for (const id of [...this.down.keys()]) this.lift(id); this.off.forEach((f) => f()); this.off = []; }
}
