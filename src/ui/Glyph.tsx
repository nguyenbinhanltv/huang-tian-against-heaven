import { useWords } from '../game/store';
import type { Glyph as Sign } from '../i18n';

/** A sign: its character in Chinese, a small drawing in every other language. */
export const Glyph = ({ g }: { g: Sign }) => <b className="glyph" data-g={g} aria-hidden>{useWords().glyph[g]}</b>;
/** Stands where a name has no picture and no character to be stamped with. */
export const STAR = <svg className="star" viewBox="0 0 20 20" aria-hidden><path d="M10 0 L12 8 L20 10 L12 12 L10 20 L8 12 L0 10 L8 8 Z" /></svg>;
