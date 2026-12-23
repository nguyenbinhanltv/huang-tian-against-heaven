import { useSyncExternalStore } from 'react';
import type { WeaponId } from './tuning';
import type { Card } from './upgrades';

/** Coarse UI state only. It changes on discrete events, never per frame; per-frame HUD writes go through HudBridge. */
export type Phase = 'loading' | 'menu' | 'run' | 'paused' | 'arms' | 'draft' | 'dead' | 'victory' | 'error';
/** A line at the right edge naming something just gained. */
export interface Note { id: number; zh: string; en: string; color: string }
let noteId = 0;
export interface UiState {
  phase: Phase; progress: number; realm: number; cards: Card[]; taken: Card[]; notes: Note[]; wave: string; cycle: number; weapon: WeaponId;
  debug: boolean; freelook: boolean; muted: boolean; error: string; stats: { kills: number; parries: number; chains: number; time: number };
}
let state: UiState = {
  phase: 'loading', progress: 0, realm: 0, cards: [], taken: [], notes: [], wave: '', cycle: 1, weapon: 'jian', debug: false, freelook: false, muted: false, error: '',
  stats: { kills: 0, parries: 0, chains: 0, time: 0 },
};
const subs = new Set<() => void>();
export const ui = {
  get: () => state,
  set(p: Partial<UiState>) { state = { ...state, ...p }; subs.forEach((f) => f()); },
  note(zh: string, en: string, color = '#cfd2ff') { ui.set({ notes: [...state.notes, { id: ++noteId, zh, en, color }].slice(-6) }); },
  dropNote(id: number) { ui.set({ notes: state.notes.filter((n) => n.id !== id) }); },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};
export const useUi = () => useSyncExternalStore(ui.subscribe, ui.get);
