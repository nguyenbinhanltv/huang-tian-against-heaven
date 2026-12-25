import { share } from './comfort';
import type { Input } from './input';
import { makeOf, PADS } from './keys';
import { ui } from './store';
import { hyp } from './util';

const DEAD = 0.2, FULL = 0.92, FIRST = 0.36, AGAIN = 0.13, DOWN = 0.35;
type Way = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown';
/** A gamepad. In a fight its buttons press the same buffered actions a key does. Everywhere else it speaks the keyboard's language, because every panel can be worked by keys already; only plain panels full of buttons need somebody to carry the focus about. */
export class Joypad {
  private was: boolean[] = []; private lean: Way | '' = ''; private next = 0; private mine = false; private on = -1; private off: (() => void)[] = []; private holds = false;
  constructor(private input: Input, private hush: () => void) {
    const on = <E extends Event>(n: string, f: (e: E) => void) => { window.addEventListener(n, f as EventListener, true); this.off.push(() => window.removeEventListener(n, f as EventListener, true)); };
    on<GamepadEvent>('gamepaddisconnected', (e) => { if (e.gamepad.index !== this.on) return; this.on = -1; this.drop(); if (ui.get().pad) { ui.set({ pad: '' }); this.hush(); } });
    // Whatever was used last decides which buttons are named.
    const other = (e: Event) => { if (e.isTrusted && ui.get().pad) ui.set({ pad: '' }); }; on('keydown', other); on('pointerdown', other);
  }
  /** Let go of everything. */
  private drop() { if (this.mine) { this.input.stick = null; this.mine = false; } if (this.holds) { this.holds = false; this.input.attackHeld = false; } this.was = []; this.lean = ''; }
  private pads() { const all = navigator.getGamepads?.() ?? [], live: Gamepad[] = []; for (const p of all) if (p?.connected && p.mapping === 'standard') live.push(p); return live; }
  /** Once for every picture the browser draws, whatever the game is doing. `now` in milliseconds. */
  poll(now: number) {
    const all = this.pads(); if (!all.length) { if (this.on >= 0) { this.on = -1; this.drop(); } return; }
    const stir = all.find((p) => p.index !== this.on && (p.buttons.some((b) => b.pressed) || hyp(p.axes[0]!, p.axes[1]!) > 0.6)); let p = all.find((q) => q.index === this.on); if (!p || stir) { this.drop(); p = stir ?? all[0]!; this.on = p.index; }
    const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0, d = hyp(x, y), far = d < DEAD ? 0 : Math.min(1, (d - DEAD) / (FULL - DEAD)), down = p.buttons.map((b) => b.pressed || b.value > DOWN), hit = (i: number) => !!down[i] && !this.was[i], fresh = down.some((v, i) => v && !this.was[i]);
    if ((fresh || far > 0.4) && (!ui.get().pad || ui.get().touch)) { this.input.aimWithMouse = false; ui.set({ pad: makeOf(p.id), touch: false }); }
    const s = ui.get(), run = s.phase === 'run' && this.input.enabled();
    if (run) {
      if (far) { this.input.stick = { x: (x / d) * far, y: (-y / d) * far }; this.mine = true; } else if (this.mine) { this.input.stick = null; this.mine = false; }
      for (let i = 0; i < down.length; i++) if (hit(i)) { const a = PADS[i]; if (a === 'pause' || a === 'arms') this.input.onMeta(a); else if (a) this.input.press(a); } const cut = !!down[2]; if (cut !== this.holds) { this.holds = cut; this.input.attackHeld = cut; }
      this.lean = ''; this.next = now + FIRST * 1000;
    } else { if (this.mine || this.holds) { const w = this.was; this.drop(); this.was = w; } this.menu(s.phase, down, hit, d > 0.55 ? (Math.abs(x) > Math.abs(y) ? (x < 0 ? 'ArrowLeft' : 'ArrowRight') : y < 0 ? 'ArrowUp' : 'ArrowDown') : '', now); }
    this.was = down;
  }
  private menu(phase: string, down: boolean[], hit: (i: number) => boolean, stick: Way | '', now: number) {
    const way = down[12] ? 'ArrowUp' : down[13] ? 'ArrowDown' : down[14] ? 'ArrowLeft' : down[15] ? 'ArrowRight' : stick, box = panel(phase);
    if (way && (way !== this.lean || now >= this.next)) { this.next = now + (way !== this.lean ? FIRST : AGAIN) * 1000; if (box) step(box, way); else say(way); } this.lean = way;
    if (hit(0)) { const at = document.activeElement; if (box) { if (at instanceof HTMLInputElement) send(box); else if (at instanceof HTMLElement && at !== box && box.contains(at)) at.click(); else step(box, 'ArrowDown'); } else say('Enter'); } else if (!down[0] && this.was[0] && !box) say('Enter', 'keyup');
    if (hit(1)) say(phase === 'loot' || phase === 'talk' ? 'KeyX' : 'Escape'); if (hit(9) && phase === 'arms' && box) send(box); else if (hit(9)) say(phase === 'arms' ? 'KeyF' : phase === 'paused' ? 'Escape' : 'Enter');
    if (hit(3)) say(phase === 'tree' || phase === 'menu' || phase === 'dead' || phase === 'victory' ? 'KeyE' : 'KeyR'); if (phase === 'tree') { if (hit(2)) say('KeyQ'); if (hit(8)) say('KeyW'); if (hit(4)) say('Minus'); if (hit(5)) say('Equal'); if (hit(11)) say('KeyR'); } else if (phase === 'arms' && (hit(4) || hit(5))) say('KeyQ'); else if (phase === 'paused' && hit(8)) say('KeyT');
  }
  /** A knock in the hand, as strong as the player wants the picture to shake. `deep` drives the heavy motor, `fine` the light one. */
  rumble(deep: number, fine: number, secs: number) { const k = share('shake'); if (!k || !ui.get().pad || this.on < 0) return; const v = navigator.getGamepads?.()[this.on]?.vibrationActuator; if (v?.playEffect) void v.playEffect('dual-rumble', { duration: secs * 1000, strongMagnitude: Math.min(1, deep * k), weakMagnitude: Math.min(1, fine * k) }).catch(() => {}); }
  dispose() { this.drop(); this.off.forEach((f) => f()); this.off = []; }
}
const say = (code: string, type = 'keydown') => { (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true })); };
/** A name is not typed on a gamepad: the one that is there will do. */
const send = (box: HTMLElement) => box.querySelector<HTMLElement>('[type=submit]')?.click();
/** The panel in front whose buttons are reached one by one, if this is one. The others know what to do with arrows. */
const panel = (phase: string): HTMLElement | null => document.querySelector<HTMLElement>('.bind') ?? (phase === 'tree' ? document.querySelector<HTMLElement>('.tree .sheet:has(button)') : phase === 'arms' ? document.querySelector<HTMLElement>('.naming') : phase === 'menu' ? document.querySelector<HTMLElement>('.menu') : /paused|dead|victory/.test(phase) ? document.querySelector<HTMLElement>('.panel') : null);
/** To the next button that way: how far it is, and how far to the side counts double. At the end it goes round. */
function step(box: HTMLElement, way: Way) {
  const all = [...box.querySelectorAll<HTMLElement>('button:not(:disabled), input')].filter((e) => e.offsetParent), at = document.activeElement as HTMLElement | null; if (!all.length) return; if (!at || !all.includes(at)) { (all.find((e) => !e.closest('.settings, dl')) ?? all[0]!).focus(); return; }
  const flat = way === 'ArrowLeft' || way === 'ArrowRight', sign = way === 'ArrowRight' || way === 'ArrowDown' ? 1 : -1, mid = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] as const; }, [ax, ay] = mid(at); let best: HTMLElement | null = null, low = 1e9, back: HTMLElement | null = null, most = -1e9;
  for (const e of all) { if (e === at) continue; const [x, y] = mid(e), on = (flat ? x - ax : y - ay) * sign, side = Math.abs(flat ? y - ay : x - ax); if (flat && side > 16) continue; if (on > 4 && on + side * (flat ? 2 : 0.45) < low) { low = on + side * (flat ? 2 : 0.45); best = e; } const far = -on - side * 0.45; if (on < -4 && far > most) { most = far; back = e; } }
  const to = best ?? back; to?.focus(); to?.scrollIntoView({ block: 'nearest' });
}
