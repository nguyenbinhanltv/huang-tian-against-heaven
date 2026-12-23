import type { Glyph } from '../i18n';
import type { PlaceId } from './director';
import { words, type Say } from './store';
import { ELEMENTS, type Element } from './tuning';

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
      this.css('pip' + i, '--c', e ? ELEMENTS[e].color : '#8d92ff'); this.glyph('pipg' + i, e ?? '');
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
  /** A sign in the present language: a character, or nothing for the style sheet to draw over. */
  private glyph(k: string, g: Glyph | '') { this.signs.set(k, g); this.attr(k, 'data-g', g); this.text(k, g ? (words().glyph[g] ?? '') : ''); }
  private toastT = 0; private lineT = 0; private placeT = 0; private said = new Map<'toast' | 'line' | 'place', Say>(); private signs = new Map<string, Glyph | ''>(); private doing: 'collect' | 'talk' | 'break' | '' = '';
  private speak(k: 'toast' | 'line' | 'place', say: Say) { this.said.set(k, say); const s = say(words()), two = typeof s !== 'string'; this.text(k + 'a', two ? s[0] : s); this.text(k + 'b', two ? s[1] : ''); this.cls(k, 'on', true); }
  /** The language changed: what is still on screen, or fading from it, is said again. A paused game writes nothing by itself. */
  renew() {
    const left = { toast: this.toastT, line: this.lineT, place: this.placeT }; for (const [k, say] of this.said) { this.speak(k, say); this.cls(k, 'on', left[k] > 0); }
    for (const [k, g] of this.signs) this.glyph(k, g); this.act(this.doing);
  }
  toast(say: Say, color = '#cfd2ff') { this.speak('toast', say); this.css('toast', '--c', color); this.toastT = 1.1; }
  line(say: Say, secs = 3.4) { this.speak('line', say); this.lineT = secs; }
  /** [ref 179.2 s] The name of a place, written down the upper left while the hero walks in. */
  place(id: PlaceId, secs = 4.2) { this.speak('place', (W) => W.places[id]); this.placeT = secs; }
  hush() { this.placeT = 0; this.cls('place', 'on', false); this.lineT = this.toastT = 0; this.cls('line', 'on', false); this.cls('toast', 'on', false); }
  /** The button that turns up when there is something to open, somebody to talk to, or a realm to break into. */
  act(what: 'collect' | 'talk' | 'break' | '') { this.doing = what; if (what) { this.glyph('actg', what); this.text('actn', words().hud[what === 'break' ? 'rise' : what]); } this.cls('act', 'on', !!what); }
  prompt(on: boolean) { this.cls('prompt', 'on', on); }
  tick(dt: number) {
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) this.cls('toast', 'on', false);
    if (this.placeT > 0 && (this.placeT -= dt) <= 0) this.cls('place', 'on', false);
    if (this.lineT > 0 && (this.lineT -= dt) <= 0) this.cls('line', 'on', false);
  }
}
