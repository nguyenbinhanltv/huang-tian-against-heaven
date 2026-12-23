import type { Element } from './tuning';
import { ELEMENTS } from './tuning';

/** Imperative bridge: React mounts the nodes once, then the game loop writes to them directly and only when a value changes. */
export class HudBridge {
  private el = new Map<string, HTMLElement | SVGElement>();
  private last = new Map<string, string | number>();
  bind = (k: string) => (n: HTMLElement | SVGElement | null) => { if (n) this.el.set(k, n); else { this.el.delete(k); } this.last.clear(); };
  private changed(k: string, v: string | number) { if (this.last.get(k) === v) return false; this.last.set(k, v); return true; }
  text(k: string, v: string) { const e = this.el.get(k); if (e && this.changed('t' + k, v)) e.textContent = v; }
  css(k: string, prop: string, v: string) { const e = this.el.get(k); if (e && this.changed(k + prop, v)) e.style.setProperty(prop, v); }
  attr(k: string, name: string, v: string) { const e = this.el.get(k); if (e && this.changed(k + '@' + name, v)) e.setAttribute(name, v); }
  cls(k: string, name: string, on: boolean) { const e = this.el.get(k); if (e && this.changed(k + '.' + name, on ? 1 : 0)) e.classList.toggle(name, on); }

  hp(frac: number, lag: number, segments: number) {
    this.css('hp', '--fill', (frac * 100).toFixed(1) + '%'); this.css('hp', '--lag', (lag * 100).toFixed(1) + '%');
    this.css('hp', '--segs', String(segments)); this.cls('hp', 'low', frac < 0.3);
  }
  /** Which hilt the seal at the bottom right shows. */
  arm(id: string) { this.attr('arms', 'data-arm', id); this.attr('trade', 'data-arm', id); }
  gauge(f: number, full: boolean) { this.css('gauge', '--fill', (f * 100).toFixed(1) + '%'); this.css('gauge', '--k', f.toFixed(3)); this.cls('gauge', 'full', full); }
  /** [ref] The player's bars burn orange once the boss calls the tide. */
  ember(on: boolean) { this.cls('hp', 'ember', on); this.cls('gauge', 'ember', on); }
  pips(n: number, charged: number, woven: readonly Element[]) {
    for (let i = 0; i < 5; i++) {
      this.css('pip' + i, 'display', i < n ? 'block' : 'none');
      const e = woven[i]; this.cls('pip' + i, 'on', i < charged || !!e); this.cls('pip' + i, 'woven', !!e);
      this.css('pip' + i, '--c', e ? ELEMENTS[e].color : '#8d92ff'); this.text('pipg' + i, e ? ELEMENTS[e].glyph : '');
    }
    const lastE = woven[woven.length - 1];
    this.cls('rune', 'ready', woven.length >= 2); this.cls('rune', 'lit', woven.length > 0 || charged > 0);
    this.cls('pad', 'spark', charged > woven.length); this.cls('pad', 'loose', woven.length > 0); this.cls('pad', 'ready', woven.length >= 2); // the same, on the buttons
    this.css('rune', '--c', woven.length >= 2 ? '#ff4a22' : lastE ? ELEMENTS[lastE].color : '#5b66ff'); // [ref] blue while charging, ember once a chain can be released
  }
  bar(i: number, on: boolean, x = 0, y = 0, frac = 0, elite = false, flare = false, stun = false, /** The beast's emblem: how full the ring round it is, or -1 for no emblem. */ ring = -1) {
    const k = 'bar' + i; this.css(k, 'display', on ? 'block' : 'none'); if (!on) return;
    this.css(k, 'transform', `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%)`);
    this.css(k, '--fill', (frac * 100).toFixed(1) + '%'); this.cls(k, 'elite', elite); this.cls(k, 'flare', flare); this.cls(k, 'stun', stun); this.cls(k, 'great', ring >= 0); if (ring >= 0) { this.css(k, '--ring', ring.toFixed(3)); this.css(k, '--f', frac.toFixed(4)); }
  }
  /** [ref 169.2 s] The plate under a storage ring within reach. */
  collect(on: boolean, x = 0, y = 0) { this.plate('collect', on, x, y); }
  /** The same plate over somebody who will talk. */
  greet(on: boolean, x = 0, y = 0) { this.plate('greet', on, x, y); }
  private plate(k: 'collect' | 'greet', on: boolean, x: number, y: number) { this.cls(k, 'on', on); if (on) this.css(k, 'transform', `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,0)`); }
  boss(on: boolean, frac = 0, lag = 0, posture = 0, phase = 1) {
    this.cls('boss', 'on', on); if (!on) return;
    this.css('boss', '--fill', (frac * 100).toFixed(2) + '%'); this.css('boss', '--lag', (lag * 100).toFixed(2) + '%'); this.css('boss', '--posture', posture.toFixed(3)); this.cls('boss', 'p2', phase > 1);
  }
  trib(on: boolean, left = 0) { this.cls('trib', 'on', on); if (on) this.text('tribn', String(left)); }
  private toastT = 0; private lineT = 0;
  toast(glyph: string, name: string, color = '#cfd2ff') { this.text('toastg', glyph); this.text('toastn', name); this.css('toast', '--c', color); this.cls('toast', 'on', true); this.toastT = 1.1; }
  line(zh: string, en: string, secs = 3.4) { this.text('linez', zh); this.text('linee', en); this.cls('line', 'on', true); this.lineT = secs; }
  /** [ref 179.2 s] The name of a place, written down the upper left while the hero walks in. */
  place(zh: string, sub: string, en: string, secs = 4.2) { this.text('placez', zh); this.text('places', sub); this.text('placee', en); this.cls('place', 'on', true); this.placeT = secs; } private placeT = 0;
  hush() { this.placeT = 0; this.cls('place', 'on', false); this.lineT = this.toastT = 0; this.cls('line', 'on', false); this.cls('toast', 'on', false); }
  /** The button that turns up when there is something to open, somebody to talk to, or a realm to break into. */
  act(glyph: string, name: string) { if (glyph) { this.text('actg', glyph); this.text('actn', name); } this.cls('act', 'on', !!glyph); }
  prompt(s: string) { this.text('prompt', s); this.cls('prompt', 'on', !!s); }
  tick(dt: number) {
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) this.cls('toast', 'on', false);
    if (this.placeT > 0 && (this.placeT -= dt) <= 0) this.cls('place', 'on', false);
    if (this.lineT > 0 && (this.lineT -= dt) <= 0) this.cls('line', 'on', false);
  }
}
