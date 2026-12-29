import type { Glyph } from '../i18n';
import type { Edict } from './edicts';
import type { PlaceId } from './director';
import { named } from './keys';
import { FORMS, LAST, type Lesson } from './lesson';
import { ui, words, type Say } from './store';
import { ELEMENTS, SENSE, TREK, type Element, type EnemyKind, type RealmId } from './tuning';
import { clamp } from './util';
import { HERBS, type HerbId } from './world/herbs';

type Deed = 'collect' | 'talk' | 'break' | 'steal';
/** The realm each kind of foe stands in. The old man lets nobody see his. */
const READ: Record<EnemyKind, RealmId | null> = { spear: 'foundation', caster: 'foundation', bearer: 'foundation', captain: 'core', beast: 'soul', elder: null };
/** How many plates there are to go round. */
export const PLATES = { herbs: 14, souls: 8 };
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
  /** The red thread tied to the bar: as much of it as is spun; or all that bears him now, beating as his heart does and wearing thin with his time. */
  thread(spun: number, on: boolean, beat: number, left: number) { this.css('thread', '--spun', (on ? 1 : spun).toFixed(3)); this.cls('thread', 'whole', spun >= 1 && !on); this.cls('thread', 'taut', on); this.cls('hp', 'brink', on); if (!on) return; const k = beat.toFixed(2); this.css('hp', '--beat', k); this.css('thread', '--beat', k); this.css('thread', '--left', left.toFixed(3)); }
  /** [ours] The card of the form being taught: its number and name, what to do, a bead for every time it has to come off, and a seal once it has. */
  form(on: boolean, l: Lesson, /** A lantern burns on the upper half of his life. */ lamp: boolean) {
    this.cls('form', 'on', on && !l.over); this.cls('form', 'over', on && l.over); this.cls('hp', 'vow', lamp || (on && l.last && !l.over)); if (!on || l.over) return; this.taught = l; this.card(l); this.cls('form', 'gold', l.last); this.css('form', '--need', String(l.need)); this.css('form', '--done', String(l.done)); this.cls('form', 'sealed', l.won);
  }
  private taught: Lesson | null = null;
  private card(l: Lesson) {
    const W = words().forms, id = l.id, cue = l.cue; this.cls('formt', 'cue', !!cue); if (id === 'whole') { this.text('formk', W.nth(LAST + 1)); this.text('formn', W.last.name); this.text('formt', W.last.how); return; }
    const f = W.list[id]; this.text('formk', W.count(l.at + 1, FORMS.length)); this.text('formn', f.name); this.text('formt', cue ? W.timing[cue] : ui.get().touch ? f.touch : named(f.keys, words()));
  }
  /** Borrowed light waits for a talisman. */
  lent(on: boolean) { this.cls('arms', 'lent', on); this.cls('pad', 'lent', on); }
  /** Which hilt the seal at the bottom right shows. */
  arm(id: string) { this.attr('arms', 'data-arm', id); this.attr('trade', 'data-arm', id); }
  /** The spear is out of his hand: its hilt goes pale, and the same key calls it. */
  craft(away: boolean) { this.cls('arms', 'gone', away); this.cls('pad', 'gone', away); }
  gauge(f: number, full: boolean) { this.css('gauge', '--fill', (f * 100).toFixed(1) + '%'); this.css('gauge', '--k', f.toFixed(3)); this.cls('gauge', 'full', full); }
  /** [ref] The player's bars burn orange once the boss calls the tide. */
  ember(on: boolean) { this.cls('hp', 'ember', on); this.cls('gauge', 'ember', on); }
  /** `free`: with nothing woven, the release has something else to do. */
  pips(n: number, charged: number, woven: readonly Element[], free = false, /** The chain he carries, when a release would let it go. */ own: readonly Element[] | null = null) {
    for (let i = 0; i < 5; i++) {
      this.css('pip' + i, 'display', i < n ? 'block' : 'none');
      const e = woven[i], o = own?.[i]; this.cls('pip' + i, 'own', !e && !!o); this.cls('pip' + i, 'on', i < charged || !!e); this.cls('pip' + i, 'woven', !!e);
      this.css('pip' + i, '--c', e ?? o ? ELEMENTS[(e ?? o)!].color : '#8d92ff'); this.glyph('pipg' + i, e ?? o ?? '');
    }
    const lastE = woven[woven.length - 1];
    this.cls('rune', 'ready', woven.length >= 2); this.cls('rune', 'lit', woven.length > 0 || charged > 0);
    this.cls('pad', 'spark', charged > woven.length); this.cls('arms', 'spark', charged > woven.length); this.cls('pad', 'loose', woven.length > 0 || free || !!own); this.cls('pad', 'ready', woven.length >= 2); // the same, on the buttons
    this.css('rune', '--c', woven.length >= 2 ? '#ff4a22' : lastE ? ELEMENTS[lastE].color : '#5b66ff'); // [ref] blue while charging, ember once a chain can be released
  }
  bar(i: number, on: boolean, x = 0, y = 0, frac = 0, elite = false, flare = false, stun = false, /** The beast's emblem: how full the ring round it is, or -1 for no emblem. */ ring = -1, /** What heaven has bidden him to carry. */ edict: Edict | '' = '') {
    const k = 'bar' + i; this.css(k, 'display', on ? 'block' : 'none'); if (!on) return;
    this.css(k, 'transform', `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%)`); this.text(k + 'n', edict && words().edicts[edict][0]);
    this.css(k, '--fill', (frac * 100).toFixed(1) + '%'); this.cls(k, 'elite', elite); this.cls(k, 'flare', flare); this.cls(k, 'stun', stun); this.cls(k, 'great', ring >= 0); if (ring >= 0) { this.css(k, '--ring', ring.toFixed(3)); this.css(k, '--f', frac.toFixed(4)); }
  }
  private buttons: { x: number; y: number; r: number; action: boolean }[] = [];
  /** Read the actual layout, including safe areas, only when the pad mounts or the viewport changes. */
  measurePad() {
    this.buttons.length = 0; const pad = this.el.get('pad'); if (!pad) return;
    const box = pad.getBoundingClientRect();
    for (const button of pad.querySelectorAll<HTMLButtonElement>('button[data-act]')) {
      const b = button.getBoundingClientRect();
      if (b.width > 0) this.buttons.push({ x: b.left - box.left + b.width / 2, y: b.top - box.top + b.height / 2, r: b.width / 2, action: button.dataset.act === 'break' });
    }
  }
  /** Is this spot under a button or within a few pixels of its rim? */
  behindButton(x: number, y: number, margin = 0) {
    for (const b of this.buttons) {
      if (b.action && !this.doing) continue;
      const dx = x - b.x, dy = y - b.y, r = b.r + margin;
      if (dx * dx + dy * dy <= r * r) return true;
    }
    return false;
  }
  /** Somebody strikes out of sight: where his mark is, how it is turned (upright it points up), how full it is, and whether his blade glints by now. */
  mark(i: number, on: boolean, x = 0, y = 0, turn = 0, full = 0, hot = false) { const k = 'mark' + i; this.cls(k, 'on', on); if (!on) return; this.css(k, 'transform', `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${turn.toFixed(2)}rad)`); this.css(k, '--f', full.toFixed(3)); this.cls(k, 'hot', hot); }
  /** [ref 169.2 s] The plate under a storage ring within reach. */
  collect(on: boolean, x = 0, y = 0) { this.plate('collect', on, x, y); }
  /** The same plate over somebody who will talk. */
  greet(on: boolean, x = 0, y = 0) { this.plate('greet', on, x, y); }
  /** [ref 56.2 s] The same prompt beside a foe whose breath can be taken. */
  steal(on: boolean, x = 0, y = 0) { this.plate('steal', on, x, y); }
  private put(k: string, x: number, y: number) { this.css(k, 'transform', `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`); }
  /** [ref 202.8 s] A herb seen from afar: its name on a dim plate, a white dot under it. Gathered, the dot becomes a star and a flag says so. */
  herb(i: number, on: boolean, x = 0, y = 0, id: HerbId = 'starwort', got = false) { const k = 'herb' + i; this.cls(k, 'on', on); if (!on) return; this.put(k, x, y); this.text(k + 'n', words().sense.herbs[id].name); this.cls(k, 'got', got); this.cls(k, 'vein', id === 'vein'); }
  /** The road between two lands: how plainly it shows, how far the sheet has been pulled, how far across the brush has come (in hundredths), and how high the road lies under him. */
  trek(a: number, x: number, go: number, y: number, rain: boolean) {
    this.cls('root', 'walk', a > 0); this.cls('trek', 'on', a > 0); if (a <= 0) return; const L = TREK.lap; this.css('trek', 'opacity', a.toFixed(2)); this.css('trek', '--go', go.toFixed(1) + '%'); for (const [k, s] of [['--x1', 0.12], ['--x2', 0.3], ['--x3', 1]] as const) this.css('trek', k, (-((x * s) % L)).toFixed(1) + 'px'); this.css('trek', '--y', y.toFixed(1) + 'px'); this.cls('trek', 'wet', rain);
  }
  /** [ref 175 s] The name of a hole in the air, right under it. */
  rift(on: boolean, x = 0, y = 0) { this.cls('rift', 'on', on); if (on) this.put('rift', x, y); }
  /** The one the spirit stops at unrolls: grade, name, what is told of it, and how its qi stirs. */
  read(on: boolean, x = 0, y = 0, id: HerbId = 'starwort', got = false) {
    this.cls('read', 'on', on); if (!on) return; const W = words(), S = W.sense, h = S.herbs[id], tier = HERBS[id].tier, vein = id === 'vein'; this.put('read', x, y); this.attr('read', 'data-tier', String(tier)); this.cls('read', 'got', got); this.cls('read', 'vein', vein);
    this.text('readr', S.grade(W.tiers[tier])); this.text('readn', h.name); this.text('reada', h.text[0]); this.text('readb', h.text[1]); this.text('readf', vein ? S.marked : S.got); this.text('reads', S.stir); this.text('readk', got && !vein ? S.spent : S.stirs[tier]);
  }
  /** [ref 56.2 s] Realm and name of a foe over its bar, with the pulse of its breath between them. `hot`: the spirit touches it. */
  soul(i: number, on: boolean, x = 0, y = 0, kind: EnemyKind = 'spear', hot = false, open = 0) {
    const k = 'soul' + i; this.cls(k, 'on', on); if (!on) return; const W = words(), R = READ[kind]; this.put(k, x, y); this.text(k + 'r', R ? W.realms[R] : W.sense.veiled); this.text(k + 'n', W.sense.foes[kind]); this.cls(k, 'hot', hot); this.cls(k, 'open', open > 0); this.css(k, '--left', Math.max(0, open / SENSE.open).toFixed(2));
  }
  /** [ref X-ExsgwHKQ8 53.6 s] Over the eye of a formation: a star for every blow it still bears. `open`: the spirit is close enough to read its grade, its name and its rule. */
  ward(on: boolean, x = 0, y = 0, left = 0, of = 1, grade = 1, open = false, hit = false) {
    this.cls('ward', 'on', on); if (!on) return; const W = words().ward; this.put('ward', x, y); this.css('ward', '--n', String(of)); this.css('ward', '--f', (left / of).toFixed(4)); this.cls('ward', 'open', open); this.cls('ward', 'hit', hit); this.text('wardg', W.grade(grade)); this.text('wardn', W.name); this.text('wardr', W.rule(of));
  }
  private plate(k: 'collect' | 'greet' | 'steal', on: boolean, x: number, y: number) { this.cls(k, 'on', on); if (on) this.css(k, 'transform', `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,0)`); }
  /** Under the bar hang the marks he carries. [ref 95 to 110 s] The red ring fills blow by blow; once full it turns white, runs out while he stands open, and is gone. */
  boss(on: boolean, frac = 0, lag = 0, phase = 1, posture = 0, open = 0, burn = 0, seal = 0) {
    this.cls('boss', 'on', on); if (!on) return;
    this.css('boss', '--fill', (frac * 100).toFixed(2) + '%'); this.css('boss', '--lag', (lag * 100).toFixed(2) + '%'); this.cls('boss', 'has-broken', posture > 0 || open > 0); this.cls('boss', 'has-open', open > 0); this.css('boss', '--broken', clamp(open > 0 ? open : posture).toFixed(3)); this.cls('boss', 'has-burn', burn > 0); if (burn > 0) this.css('boss', '--burn', clamp(burn).toFixed(2)); this.cls('boss', 'has-seal', seal > 0); if (seal > 0) this.css('boss', '--seal', clamp(seal).toFixed(2)); this.cls('boss', 'p2', phase > 1); this.cls('boss', 'pale', phase > 2); /* the still sea is bright */
  }
  trib(on: boolean, left = 0, red = false) { this.cls('trib', 'on', on); this.cls('trib', 'red', red); if (on) this.text('tribn', String(left)); }
  /** A sign in the present language: a character, or nothing for the style sheet to draw over. */
  private glyph(k: string, g: Glyph | '') { this.signs.set(k, g); this.attr(k, 'data-g', g); this.text(k, g ? (words().glyph[g] ?? '') : ''); }
  private toastT = 0; private lineT = 0; private placeT = 0; private said = new Map<'toast' | 'line' | 'place', Say>(); private signs = new Map<string, Glyph | ''>(); private doing: Deed | '' = '';
  private speak(k: 'toast' | 'line' | 'place', say: Say) { this.said.set(k, say); const s = say(words()), two = typeof s !== 'string', W = words(); this.text(k + 'a', named(two ? s[0] : s, W)); this.text(k + 'b', two ? named(s[1], W) : ''); this.cls(k, 'on', true); }
  /** The language changed: what is still on screen, or fading from it, is said again. A paused game writes nothing by itself. */
  renew() {
    const left = { toast: this.toastT, line: this.lineT, place: this.placeT }; for (const [k, say] of this.said) { this.speak(k, say); this.cls(k, 'on', left[k] > 0); }
    for (const [k, g] of this.signs) this.glyph(k, g); this.act(this.doing); if (this.taught) this.card(this.taught);
    // Plates that are put away keep no words of the old language; those in use are written again by `Game.plates`.
    for (let i = 0; i < PLATES.herbs; i++) this.text(`herb${i}n`, ''); for (let i = 0; i < PLATES.souls; i++) { this.text(`soul${i}r`, ''); this.text(`soul${i}n`, ''); } for (const c of 'rnabfsk') this.text('read' + c, ''); for (const c of 'gnr') this.text('ward' + c, '');
  }
  toast(say: Say, color = '#cfd2ff') { this.speak('toast', say); this.css('toast', '--c', color); this.toastT = 1.1; }
  /** Words are up that somebody may still be reading. */ get saying() { return this.lineT > 0; }
  line(say: Say, secs = 3.4) { this.speak('line', say); this.lineT = secs; }
  /** [ref 179.2 s] The name of a place, written down the upper left while the hero walks in. */
  place(id: PlaceId, secs = 4.2) { this.speak('place', (W) => W.places[id]); this.placeT = secs; }
  hush() { this.placeT = 0; this.cls('place', 'on', false); this.lineT = this.toastT = 0; this.cls('line', 'on', false); this.cls('toast', 'on', false); }
  /** The button that turns up when there is something to open, somebody to talk to, or a realm to break into. */
  act(what: Deed | '') { this.doing = what; if (what) { const W = words(); this.glyph('actg', what); this.text('actn', what === 'steal' ? W.sense.steal : W.hud[what === 'break' ? 'rise' : what]); } this.cls('act', 'on', !!what); }
  prompt(on: boolean) { this.cls('prompt', 'on', on); }
  tick(dt: number) {
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) this.cls('toast', 'on', false);
    if (this.placeT > 0 && (this.placeT -= dt) <= 0) this.cls('place', 'on', false);
    if (this.lineT > 0 && (this.lineT -= dt) <= 0) this.cls('line', 'on', false);
  }
}
