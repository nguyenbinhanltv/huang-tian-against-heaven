import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Game } from '../game/Game';
import { FACTS, SLOTS, lends, part, type Slot, type Stat } from '../game/forge';
import { EMBLEM, TIERS } from '../game/loot';
import { useUi } from '../game/store';
import { ARMS, SWAP, WEAPONS, type WeaponId } from '../game/tuning';
import { Trove } from './Loot';
import { Bit, Weapon, layout, pictureOf } from './Weapon';

const css = (v: Record<string, string | number>) => v as CSSProperties;
const PEN = <svg viewBox="0 0 20 20" aria-hidden><path d="M3 17 L6 11 L15 1.5 Q17.6 1 18 4 L9 13.5 Z" /></svg>;
const FRESH = { was: null as Stat | null, slot: '' as Slot | '', rev: 0, old: '' };
/** Embers that jump from the metal; their paths are fixed per spark, so a redraw does not shuffle them. */
const SPARKS = Array.from({ length: 22 }, (_, i) => { const r = (n: number) => { const v = Math.sin(i * 12.9 + n * 78.2) * 43758.5; return v - Math.floor(v); }; return css({ '--sx': r(1).toFixed(2), '--dx': (r(2) * 26 - 13).toFixed(1), '--dy': (r(3) * 22 - 14).toFixed(1), '--r': `${(r(4) * 180).toFixed(0)}deg`, '--l': (0.9 + r(5) * 1.5).toFixed(2), '--wt': `${(r(6) * 0.22).toFixed(2)}s`, '--t': `${(0.6 + r(7) * 0.8).toFixed(2)}s` }); });

/** [ref] weapon-table, 162.3 to 168 s: a slab of carved stone over a dark hollow with the weapon laid across it. Six lights stand for its six places. The part that could go in next waits above as a shadow; chosen, it drops in red hot and cools, and the one it replaced floats up. When the work is done the weapon is given a name. */
export function Arms({ game }: { game: Game }) {
  const { phase, weapon, forge } = useUi(), open = phase === 'arms', box = useRef<HTMLElement>(null), [slot, setSlot] = useState<Slot>('blade'), [last, setLast] = useState(FRESH), [tray, setTray] = useState(false), [naming, setNaming] = useState(false), before = useRef(''), smith = forge?.smith;
  const setId = (id: WeaponId) => { if (id === weapon) return; const was = game.forge.stat(weapon); if (game.player.swap(id)) { setLast((l) => ({ ...FRESH, was, rev: l.rev })); setTray(false); } };
  const put = (k: string) => { const was = game.forge.stat(weapon), old = game.forge.fit[weapon][slot]; if (game.forge.set(weapon, slot, k)) { game.sound.play('forge'); setLast((l) => ({ was, slot, rev: l.rev + 1, old })); } };
  const go = (d: number) => { setSlot((s) => SLOTS[(SLOTS.findIndex((x) => x.id === s) + d + SLOTS.length) % SLOTS.length]!.id); game.sound.play('ui'); };
  useEffect(() => { if (open) { box.current?.focus(); setLast(FRESH); setTray(false); setNaming(false); setSlot('blade'); before.current = JSON.stringify(game.forge.fit); } }, [open, game]);
  const list = open ? game.forge.choices(weapon, slot) : [], cur = forge?.fit[weapon][slot] ?? '', next = (n: number) => list[(list.indexOf(cur) + n + list.length) % list.length]!;
  const finish = () => { if (JSON.stringify(game.forge.fit) === before.current) game.resume(); else { setTray(false); setNaming(true); } };
  useEffect(() => {
    if (!open || naming) return; const f = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code), on = e.target instanceof HTMLButtonElement;
      if (i >= 0) setId(ARMS[i]!); else if (e.code === 'KeyQ') setId(ARMS[(ARMS.indexOf(weapon) + 1) % ARMS.length]!); else if (e.code === 'ArrowLeft' || e.code === 'KeyA') go(-1); else if (e.code === 'ArrowRight' || e.code === 'KeyD') go(1); else if (e.code === 'ArrowUp' || e.code === 'KeyW') put(next(1)); else if (e.code === 'ArrowDown' || e.code === 'KeyS') put(next(-1)); else if (e.code === 'KeyR') setTray(!tray);
      else if (e.code === 'KeyF' || (e.code === 'Enter' && !on)) finish(); else if (e.code === 'Escape' && tray) { setTray(false); e.stopImmediatePropagation(); } else return; e.preventDefault();
    }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true);
  });
  if (!open || !forge || !smith) return null;
  const w = WEAPONS[weapon], fit = forge.fit[weapon], stat = game.forge.stat(weapon), S = SLOTS.find((s) => s.id === slot)!, p = part(cur), T = TIERS[p?.tier ?? 0], { at, left, right } = layout(smith, weapon, fit), changed = ARMS.some((a) => a === weapon && JSON.stringify(fit) !== JSON.stringify(JSON.parse(before.current || '{}')[a] ?? fit)), title = forge.names[weapon], gem = slot === 'core' || slot === 'intent';
  const spot = at[last.slot === '' ? 'blade' : last.slot], rect = spot && smith.parts[spot.name], px = smith.sheet[2]!, hub = rect && spot ? spot.x + ((rect[2]! / 2 - rect[4]!) / px) * spot.k : (left + right) / 2, wide = rect && spot ? (rect[2]! / px) * spot.k : 0.3, tint = last.slot === 'core' || last.slot === 'intent';
  const waiting = [1, 2].map((n) => (list.length > n ? next(n) : null));
  return (
    <section ref={box} className={'table' + (naming ? ' named' : '')} role="dialog" aria-label="Forge" tabIndex={-1}>
      <div className="desk" style={css({ '--m': `calc(var(--u) * ${Math.min(33, 92 / (right - left)).toFixed(2)})`, '--far': weapon === 'thorn' ? 0.944 : 1 })}>
        <div className="slab" />{last.rev > 0 && <div key={last.rev} className="flare" />}
        <h2><span lang="zh">失落之物 聚散于此</span><small>What was lost gathers here</small></h2>
        <div className="rail" role="tablist"><kbd>A</kbd>{SLOTS.map((s) => <button key={s.id} role="tab" className={s.id === slot ? 'lit' : ''} aria-selected={s.id === slot} aria-label={s.en} onClick={() => setSlot(s.id)}><span lang="zh">{s.zh}</span><i /><small>{s.en}</small></button>)}<kbd>D</kbd></div>
        <div className="facts"><h3><span lang={title ? undefined : 'zh'}>{title || w.zh}</span>{title ? w.en : changed ? `${w.en}, reforged` : w.en}</h3>
          <dl>{FACTS.map(([k, zh, en, f]) => { const d = last.was ? stat[k] - last.was[k] : 0; return <div key={k} className={Math.abs(d) > 1e-6 ? 'moved' : ''}><dt><span lang="zh">{zh}</span>{en}</dt><dd>{f(stat[k])}{Math.abs(d) > 1e-6 ? <em className={k === 'weight' ? '' : d > 0 ? 'up' : 'down'}>{d > 0 ? '+' : '−'}{f(Math.abs(d))}</em> : null}</dd></div>; })}</dl><p>{w.moves}.</p></div>
        <div className="bench">
          {[...waiting].reverse().map((k, i) => { const far = i === 0; if (!k || (gem && !k)) return null; const r = gem ? null : smith.parts[pictureOf(k, slot, weapon)]; if (!gem && !r) return null; const big = slot === 'guard' || slot === 'pommel' ? smith.mounts[weapon]!.k : 1, wd = r ? (r[2]! / px) * big : 0; return (
            <button key={slot + k} className={'next' + (far ? ' far' : '') + (k === last.old && slot === last.slot ? ' freed' : '')} style={r ? css({ '--w': wd, '--h': (r[3]! / px) * big }) : css({ '--w': 0.2, '--h': 0.2 })} aria-label={`Fit ${part(k)!.en}`} onClick={() => put(k)}>{r ? <Bit smith={smith} name={pictureOf(k, slot, weapon)} k={big} x={(r[4]! / px) * big} className="shade" /> : <Trove cell={EMBLEM + SLOTS.indexOf(S)} />}</button>); })}
          <div key={weapon} className="lain" style={css({ '--cx': ((left + right) / 2).toFixed(4) })}><Weapon smith={smith} id={weapon} fit={fit} className={'whole ' + slot} glow={(s) => (last.rev > 0 && (s === last.slot || (tint && s === 'blade')) ? <b key={last.rev} className={'hot ' + (tint ? last.slot : '')} /> : null)} />
            {last.rev > 0 && <div key={last.rev} className="burst" style={css({ '--x': hub.toFixed(4), '--w': wide.toFixed(4) })}><i />{SPARKS.map((s, i) => <s key={i} style={s} />)}</div>}</div>
        </div>
        <button className="done" onClick={finish}><kbd>F</kbd><span lang="zh">完成炼制</span>{changed ? 'Finish and name it' : 'Finish'}</button>
        {!tray && <article key={cur + slot} className="card" style={css({ '--c': T.color })} aria-live="polite"><q lang="zh">{S.zh}</q>
          <div className="mark"><div className="gem"><Trove cell={EMBLEM + SLOTS.indexOf(S)} /></div><h3><span lang="zh">{p?.zh ?? '空'}</span>{p?.en ?? 'Nothing set'}</h3>{p && <><p className="grade"><span lang="zh">{T.zh}器胚</span> {T.en}</p><i className="scroll" /></>}</div>
          <div className="tell">{p && Object.keys(lends(p, weapon)).length > 0 && <><h4>Numbers</h4><dl>{FACTS.filter(([k]) => lends(p, weapon)[k] !== undefined).map(([k, , en, f]) => <div key={k}><dt>{en}</dt><dd>{f(lends(p, weapon)[k]!)}</dd></div>)}</dl></>}<h4>Effect</h4><p>{p?.text ?? (list.length > 1 ? 'This place is empty. Something you carry would fit it.' : `This place is empty. ${S.en}s turn up in the storage rings of the fallen.`)}</p>{!last.rev && slot === 'blade' && <p className="law">The first cut after a trade lands {Math.round((SWAP.bonus - 1) * 100)}% harder.</p>}</div></article>}
        {tray && <div className="tray" role="listbox" aria-label={`Every ${S.en.toLowerCase()} you own`}><h3><span lang="zh">全部器胚</span>{S.en}s you own that fit the {w.en}</h3><div>{list.map((k) => { const x = part(k); return <button key={k} role="option" aria-selected={k === cur} className={k === cur ? 'lit' : ''} style={css({ '--c': TIERS[x?.tier ?? 0].color })} onClick={() => put(k)}><Trove cell={EMBLEM + SLOTS.indexOf(S)} /><span lang="zh">{x?.zh ?? '空'}</span><small>{x?.en ?? 'Nothing set'}</small><i className="scroll" /></button>; })}</div></div>}
        <button className="leave" onClick={() => game.resume()}><kbd>T</kbd><span lang="zh">退出</span>Leave</button>
        <button className="every" aria-expanded={tray} onClick={() => setTray(!tray)}><kbd>R</kbd><span lang="zh">{tray ? '收起' : '展开全部器胚'}</span>{tray ? 'Close' : `All parts${list.length > 1 ? ` (${list.length})` : ''}`}</button>
        <div className="pick">{ARMS.map((id, i) => <button key={id} className={id === weapon ? 'lit' : ''} aria-pressed={id === weapon} aria-label={WEAPONS[id].en} onClick={() => setId(id)}><kbd>{i + 1}</kbd><span lang="zh">{WEAPONS[id].zh}</span></button>)}</div>
        {naming && <Name game={game} id={weapon} was={title} close={() => { setNaming(false); box.current?.focus(); }} />}
      </div>
    </section>);
}
/** [ref 167.4 to 168 s] The table goes dark behind a single line to write on. */
function Name({ game, id, was, close }: { game: Game; id: WeaponId; was: string; close: () => void }) {
  const [text, setText] = useState(was), seal = () => { if (text.trim()) { game.forge.name(id, text); game.hud.line(text.trim(), `${WEAPONS[id].en}, reforged`, 2.8); } game.sound.play('quench'); game.resume(); };
  return (
    <form className="naming" onSubmit={(e) => { e.preventDefault(); seal(); }} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
      <label htmlFor="weapon-name"><span lang="zh">赐名法器</span>{PEN}<small>Name this weapon</small></label><p><b>“</b><input id="weapon-name" autoFocus autoComplete="off" spellCheck={false} maxLength={16} value={text} placeholder={WEAPONS[id].en} onChange={(e) => setText(e.target.value)} /><b>”</b></p><button type="submit"><kbd>Enter</kbd>{text.trim() ? 'Give it this name' : 'Leave it unnamed'}</button>
    </form>);
}
