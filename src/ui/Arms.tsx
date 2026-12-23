import { useEffect, useRef, type CSSProperties } from 'react';
import type { Game } from '../game/Game';
import { useUi } from '../game/store';
import { ARMS, SWAP, WEAPONS, type Weapon, type WeaponId } from '../game/tuning';

const pct = (v: number) => `${Math.round(v * 100)}%`;
/** [ref 163 s] The trailer's seven numbers, in its order. */
const FACTS: [keyof Weapon['stat'], string, string, (v: number) => string][] = [['dmg', '伤害', 'Damage', String], ['length', '长度', 'Length', String], ['weight', '重量', 'Weight', String], ['guard', '防御力', 'Defence', String], ['flow', '经脉效率', 'Chain charge', pct], ['crit', '暴击率', 'Crit rate', pct], ['critDmg', '暴击伤害', 'Crit damage', pct]];

/** [ref] weapon-table, 162 to 166 s: a slab of carved stone, the weapon laid across it, its numbers down the left and an ink card under it. A newly chosen weapon arrives red hot and cools. */
export function Arms({ game }: { game: Game }) {
  const { phase, weapon } = useUi(), open = phase === 'arms', was = useRef<WeaponId>(weapon), hot = useRef(false), shown = useRef(false), now = useRef<WeaponId>(weapon), box = useRef<HTMLElement>(null);
  if (!open || !shown.current) { was.current = now.current = weapon; hot.current = false; } else if (now.current !== weapon) { was.current = now.current; now.current = weapon; hot.current = true; } shown.current = open;
  const step = (d: number) => game.player.swap(ARMS[(ARMS.indexOf(weapon) + d + ARMS.length) % ARMS.length]);
  useEffect(() => { if (open) box.current?.focus(); }, [open]);
  useEffect(() => {
    if (!open) return; const f = (e: KeyboardEvent) => {
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code), d = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, KeyQ: 1 }[e.code];
      if (e.repeat) return; if (i >= 0) game.player.swap(ARMS[i]); else if (d) step(d); else if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) game.resume(); else return; e.preventDefault();
    }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  });
  if (!open) return null;
  const w = WEAPONS[weapon], old = WEAPONS[was.current].stat, at = ARMS.indexOf(weapon);
  return (
    <section ref={box} className="table" role="dialog" aria-label="Weapon table" tabIndex={-1}>
      <h2><span lang="zh">失落之物 聚散于此</span><small>What was lost gathers here</small></h2>
      <div className="rail">{ARMS.map((id, i) => <button key={id} className={id === weapon ? 'lit' : ''} aria-pressed={id === weapon} onClick={() => game.player.swap(id)}><span lang="zh">{WEAPONS[id].zh}</span><i /><kbd>{i + 1}</kbd></button>)}</div>
      <div className="facts"><h3><span lang="zh">{w.zh}</span>{w.en}</h3><dl>{FACTS.map(([k, zh, en, f]) => { const d = w.stat[k] - old[k]; return <div key={k} className={d ? 'moved' : ''}><dt><span lang="zh">{zh}</span>{en}</dt><dd>{f(w.stat[k])}{d ? <em className={d > 0 ? 'up' : 'down'}>{d > 0 ? '+' : '−'}{f(+Math.abs(d).toFixed(2))}</em> : null}</dd></div>; })}</dl></div>
      <div className="bench"><div key={weapon} className="lain" style={{ '--n': at } as CSSProperties}><i />{hot.current && <i className="heat" />}</div></div>
      <article key={weapon} className="card" aria-live="polite"><div className={`gem ${weapon}`}><i className={`hilt ${weapon}`} /></div><div><h4>Moves</h4><p>{w.moves}.</p><h4>Nature</h4><p>{w.text}</p><p className="law">The first cut after a trade lands {Math.round((SWAP.bonus - 1) * 100)}% harder.</p></div></article>
      <button className="leave" onClick={() => game.resume()}><kbd>T</kbd>Back to the fight</button><p className="how"><kbd>Q</kbd>Next weapon</p>
    </section>);
}
