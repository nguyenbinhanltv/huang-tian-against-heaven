import type { Action } from './input';
import type { Words } from '../i18n';
import { ui } from './store';

/** Everything a key can be given to. */
export type Bind = 'up' | 'left' | 'down' | 'right' | Action;
/** The first key of each is the one that is named on screen and can be changed; the others are there for whoever tries them. */
const FIRST: Record<Bind, readonly string[]> = { up: ['KeyW', 'ArrowUp'], left: ['KeyA', 'ArrowLeft'], down: ['KeyS', 'ArrowDown'], right: ['KeyD', 'ArrowRight'], attack: ['KeyJ'], parry: ['KeyK'], dash: ['Space', 'ShiftLeft'], swap: ['KeyQ'], art: ['KeyR'], n1: ['Digit1'], n2: ['Digit2'], n3: ['Digit3'], n4: ['Digit4'], release: ['KeyE', 'KeyL'], break: ['KeyF'], sense: ['KeyV'] };
export const BINDS = Object.keys(FIRST) as Bind[];
/** These open and close things everywhere, so no move can have them. */
const TAKEN = /^(Escape|KeyP|KeyT|KeyC|KeyM|Backquote|F\d+|Tab|Enter|NumpadEnter|Meta.*|Control.*|Alt.*|ContextMenu|CapsLock)$/, KEY = 'against-heaven.keys';
/** Only what the player has changed. */
const own = ((): Partial<Record<Bind, string>> => { const mine: Partial<Record<Bind, string>> = {}; try { const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown> | null; const used = new Set<string>(); for (const b of BINDS) { const c = kept?.[b]; if (typeof c === 'string' && /^[A-Z]\w{1,20}$/.test(c) && !TAKEN.test(c) && !used.has(c)) { used.add(c); mine[b] = c; } } } catch { /* nothing kept, or nobody may look */ } return mine; })();
const first = (b: Bind) => own[b] ?? FIRST[b][0]!;
let map = new Map<string, Bind>();
/** What was chosen goes before what came with the game. */
const build = () => { map = new Map(); for (const b of BINDS) map.set(first(b), b); for (const b of BINDS) for (const c of FIRST[b].slice(1)) if (!map.has(c)) map.set(c, b); };
build();
export const bindOf = (code: string) => map.get(code);
export const changed = () => Object.keys(own).length > 0;
const keep = () => { try { if (changed()) localStorage.setItem(KEY, JSON.stringify(own)); else localStorage.removeItem(KEY); } catch { /* private window: it holds until the page closes */ } build(); ui.set({ keys: ui.get().keys + 1 }); };
/** Give `b` another key. Whoever had it takes the old one, so nothing is ever left without. Says no to a key the game needs everywhere. */
export function rebind(b: Bind, code: string) { if (TAKEN.test(code)) return false; const was = first(b), other = BINDS.find((x) => x !== b && first(x) === code), set = (x: Bind, c: string) => { if (c === FIRST[x][0]) delete own[x]; else own[x] = c; }; set(b, code); if (other) set(other, was); keep(); return true; }
export function reset() { for (const b of BINDS) delete own[b]; keep(); }

/** The make of a gamepad decides what is written on its buttons. */
export type Make = 'xbox' | 'sony' | 'nintendo';
export const makeOf = (id: string): Make => (/054c|sony|dualshock|dualsense|playstation/i.test(id) ? 'sony' : /057e|nintendo|joy-con|pro controller/i.test(id) ? 'nintendo' : 'xbox');
/** Which button does what, as the browser numbers them: 0 to 3 are the four under the right thumb from the lowest one on, 4 to 7 the shoulders, 8 and 9 the small ones, 12 to 15 the cross. The right thumb strikes, turns blows and gets away; the cross weaves; the shoulders do what takes a moment. */
export const PADS: Partial<Record<number, Action | 'pause' | 'arms'>> = { 0: 'dash', 1: 'parry', 2: 'attack', 3: 'release', 4: 'swap', 5: 'art', 6: 'sense', 7: 'break', 8: 'arms', 9: 'pause', 12: 'n1', 15: 'n2', 13: 'n3', 14: 'n4' };
const FACE: Record<Make, readonly string[]> = { xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu'], sony: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options'], nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+'] }, CROSS: Record<number, string> = { 12: '↑', 13: '↓', 14: '←', 15: '→' };
const padName = (a: string, make: Make) => { const n = Object.keys(PADS).map(Number).find((k) => PADS[k] === a); return n === undefined ? '' : button(n, make); };
const SHORT: Record<string, string> = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Backslash: '\\', Comma: ',', Period: '.', Slash: '/', ShiftLeft: 'Shift', ShiftRight: 'Shift', Backspace: '⌫' };
/** What is written on a key. */
export const cap = (code: string, W: Words) => (code === 'Space' ? W.bind.space : (SHORT[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ')));
/** The name of button `n`. */
export const button = (n: number, make: Make) => CROSS[n] ?? FACE[make][n]!;
/** What to press for `b` on whatever was used last. */
export const label = (b: Bind | 'pause' | 'arms', W: Words) => { const { pad } = ui.get(); return pad ? padName(b, pad) : b === 'arms' ? 'T' : b === 'pause' ? 'P' : cap(first(b), W); };
/** A sentence with its keys filled in. `{sense}` stands for whatever the spirit sense is on; `{!attack}` for a click on the mouse, or on a gamepad for its button. */
export const named = (s: string, W: Words) => (s.includes('{') ? s.replace(/\{(!?)(\w+)\}/g, (_, mouse: string, b: string) => { const k = label(b as Bind, W); return mouse ? W.bind.click(b === 'parry', ui.get().pad ? k : '') : k; }) : s);
