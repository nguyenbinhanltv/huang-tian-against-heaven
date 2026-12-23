import { en } from './en';
import { vi } from './vi';
import type { Words } from './words';
import { zh } from './zh';

export type { Glyph, Two, Words } from './words';
export type Lang = 'vi' | 'zh' | 'en';
export const WORDS: Record<Lang, Words> = { vi, zh, en };
/** Each in its own words: the one place where the three stand side by side. */
export const LANGS: readonly (readonly [Lang, string])[] = [['vi', 'Tiếng Việt'], ['zh', '中文'], ['en', 'English']];

const KEY = 'against-heaven.language';
const known = (v: string | null | undefined): Lang | null => { const s = (v ?? '').toLowerCase().split('-')[0]!; return s === 'vi' || s === 'zh' || s === 'en' ? s : null; };
const kept = () => { try { return known(localStorage.getItem(KEY)); } catch { return null; } };

/** `?lang=` decides, then what was picked here before, then the first of the browser's languages that the game speaks. The trailer is in Chinese, so the inspector that lays it over the game is too. */
export function first(): Lang {
  const q = new URLSearchParams(location.search);
  return known(q.get('lang')) ?? (q.get('ref') === '1' ? 'zh' : null) ?? kept() ?? navigator.languages.map(known).find((l) => l !== null) ?? 'en';
}
export function keep(l: Lang) { try { localStorage.setItem(KEY, l); } catch { /* private window: it holds until the page closes */ } }
/** The page round the game: its language, its name, and the manifest it is put on a home screen from. */
export function dress(l: Lang) {
  const W = WORDS[l], meta = (name: string, v: string) => document.querySelector(`meta[name="${name}"]`)?.setAttribute('content', v);
  document.documentElement.lang = W.code; document.title = W.title; meta('description', W.about); meta('apple-mobile-web-app-title', W.title);
  document.querySelector('link[rel="manifest"]')?.setAttribute('href', l === 'en' ? './manifest.webmanifest' : `./manifest.${l}.webmanifest`);
}
