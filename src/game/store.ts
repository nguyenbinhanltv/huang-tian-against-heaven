import { useSyncExternalStore } from 'react';
import type { Card } from './upgrades';

/** Coarse UI state only. It changes on discrete events, never per frame; per-frame HUD writes go through HudBridge. */
export type Phase = 'loading' | 'menu' | 'run' | 'paused' | 'draft' | 'dead' | 'victory' | 'error';
export interface UiState {
  phase: Phase; progress: number; realm: number; cards: Card[]; taken: Card[]; wave: string; cycle: number;
  debug: boolean; freelook: boolean; muted: boolean; error: string; stats: { kills: number; parries: number; chains: number; time: number };
}
let state: UiState = {
  phase: 'loading', progress: 0, realm: 0, cards: [], taken: [], wave: '', cycle: 1, debug: false, freelook: false, muted: false, error: '',
  stats: { kills: 0, parries: 0, chains: 0, time: 0 },
};
const subs = new Set<() => void>();
export const ui = {
  get: () => state,
  set(p: Partial<UiState>) { state = { ...state, ...p }; subs.forEach((f) => f()); },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};
export const useUi = () => useSyncExternalStore(ui.subscribe, ui.get);
