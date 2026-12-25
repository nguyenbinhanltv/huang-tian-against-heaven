import { useSyncExternalStore } from 'react';
import type { ArtsView } from './arts';
import { fingers, quality, type Quality } from './device';
import type { ForgeView } from './forge';
import type { Haul, Item } from './loot';
import { WORDS, first, type Lang, type Two, type Words } from '../i18n';
import type { FormId } from './lesson';
import type { Make } from './keys';
import type { LineId } from './parley';
import type { WeaponId } from './tuning';
import type { DeedId } from './deeds';
import type { RoadId } from './roads';
import type { Card } from './upgrades';
import type { Fate } from './vow';

/** Coarse UI state only. It changes on discrete events, never per frame; per-frame HUD writes go through HudBridge. */
export type Phase = 'loading' | 'menu' | 'run' | 'paused' | 'arms' | 'tree' | 'loot' | 'talk' | 'draft' | 'dead' | 'victory' | 'error';
/** Something to say, asked for in whatever language is spoken when it is shown. Two strings are a heading and a smaller line under it. */
export type Say = (w: Words) => string | Two;
/** A line at the right edge naming something just gained. */
export interface Note { id: number; say: Say; color: string; cell?: number; wait: number }
let noteId = 0;
export interface UiState {
  phase: Phase; lang: Lang; progress: number; realm: number; cards: Card[]; /** Where the way forks: the two roads, while he chooses. */ roads: readonly RoadId[]; taken: Card[]; notes: Note[]; /** Where the run is: an id, never shown. */ wave: string; cycle: number; weapon: WeaponId; forge: ForgeView | null; arts: ArtsView; /** The knot under the pointer on the meridian tree. */ mark: string; haul: Haul | null; /** The line being said. */ talk: LineId | ''; /** On the practice ground: which form is being taught, and which have their seal. */ lesson: { at: number; sealed: readonly FormId[]; /** They have all been let go, and are out of sight. */ over: boolean; /** The tenth: not spoken of, there to be tried, or his. */ last: '' | 'open' | 'gold' } | null; stones: number; relics: Item[];
  debug: boolean; freelook: boolean; muted: boolean; error: string; /** Fingers were used last, not a mouse or keys. */ touch: boolean; /** A gamepad was used last, and of which make. */ pad: Make | ''; /** Counts up whenever a key is given to something else. */ keys: number; /** The list of keys is open. */ binding: boolean; /** What the picture is drawn at now. */ level: Quality; /** The graphics card dropped the picture and it is being built again. */ lost: boolean; stats: { kills: number; parries: number; clashes: number; chains: number; time: number; /** What became of the lantern. */ lamp: Fate; /** Deeds done for the first time on this climb. */ deeds: readonly DeedId[] }; /** For whoever has the tenth form: is its lantern to come along, and how often has it burned all the way up? */ lamp: { on: boolean; up: number } | null;
}
let state: UiState = {
  phase: 'loading', lang: first(), progress: 0, realm: 0, cards: [], roads: [], taken: [], notes: [], wave: '', cycle: 1, weapon: 'jian', forge: null, arts: { open: [], shards: 0, presets: [], deeds: [], book: [], own: '' }, mark: '', haul: null, talk: '', lesson: null, stones: 0, relics: [], debug: false, freelook: false, muted: false, error: '', touch: fingers(), pad: '', keys: 0, binding: false, level: quality(), lost: false,
  stats: { kills: 0, parries: 0, clashes: 0, chains: 0, time: 0, lamp: '', deeds: [] }, lamp: null,
};
const subs = new Set<() => void>();
export const ui = {
  get: () => state,
  set(p: Partial<UiState>) { state = { ...state, ...p }; subs.forEach((f) => f()); },
  /** `cell` shows an item's picture; `wait` staggers a handful taken at once. */
  note(say: Say, color = '#cfd2ff', cell?: number, wait = 0) { ui.set({ notes: [...state.notes, { id: ++noteId, say, color, cell, wait }].slice(-6) }); },
  dropNote(id: number) { ui.set({ notes: state.notes.filter((n) => n.id !== id) }); },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};
export const useUi = () => useSyncExternalStore(ui.subscribe, ui.get);
/** The dictionary of the moment, for the game. */
export const words = () => WORDS[state.lang];
/** The same for a component, which is drawn again when the language changes and for nothing else. */
export const useWords = () => WORDS[useSyncExternalStore(ui.subscribe, () => state.lang)];
