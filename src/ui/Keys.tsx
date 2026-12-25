import { useEffect, useRef, useState } from 'react';
import type { Game } from '../game/Game';
import { BINDS, button, changed, label, rebind, reset, type Bind } from '../game/keys';
import { ui, useUi, useWords } from '../game/store';

/** Which key does what, and another one for whoever wants it. Somebody with a gamepad in hand is shown its buttons instead; those stay where they are. */
export function Keys({ game }: { game: Game }) {
  const { binding: open, pad, touch } = useUi(), W = useWords(), T = W.bind, [ask, setAsk] = useState<Bind | null>(null), [no, setNo] = useState(false), box = useRef<HTMLElement>(null), from = useRef<HTMLElement | null>(null);
  const close = () => { setAsk(null); ui.set({ binding: false }); from.current?.focus(); };
  useEffect(() => { if (!open) return; from.current = document.activeElement as HTMLElement | null; box.current?.focus(); setAsk(null); setNo(false); }, [open]);
  useEffect(() => { if (open && touch) close(); if (pad) setAsk(null); }, [open, touch, pad]);
  useEffect(() => {
    if (!open) return; const f = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; if (e.code === 'Escape') { if (ask) setAsk(null); else close(); } else if (ask) { const ok = rebind(ask, e.code); setNo(!ok); if (ok) { setAsk(null); game.sound.play('forge'); } } else if (/^(Tab|Enter|Space|Arrow.*)$/.test(e.code)) return; /* the browser's own way through buttons */ e.preventDefault(); e.stopImmediatePropagation();
    }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true);
  });
  if (!open) return null;
  return (
    <div className="veil over"><section ref={box} className="panel bind" role="dialog" aria-label={T.title} tabIndex={-1}>
      <h2>{T.title}</h2><p role="status">{pad ? T.fixed : ask ? (no ? T.taken : T.press(T.names[ask])) : T.how}</p>
      <dl>{BINDS.map((b) => <div key={b}><dt>{T.names[b]}</dt><dd>{pad ? <kbd>{label(b, W) || T.stick}</kbd> : <button className={ask === b ? 'ask' : ''} aria-label={T.change(T.names[b], label(b, W))} onClick={() => { setNo(false); setAsk(ask === b ? null : b); }}>{ask === b ? '…' : label(b, W)}</button>}</dd></div>)}</dl>
      <div className="row"><button onClick={close}>{T.done}</button>{!pad && <button className="quiet" disabled={!changed()} onClick={() => { setAsk(null); reset(); game.sound.play('quench'); }}>{T.reset}</button>}</div>
    </section></div>);
}
/** A key that works a panel. With a gamepad in hand it is the button `n` that does the same, or nothing. */
export function Tip({ k, n }: { k: string; n?: number }) { const { pad } = useUi(); return pad && n === undefined ? null : <kbd>{pad ? button(n!, pad) : k}</kbd>; }
/** The name of a key, wherever one is shown. It changes when the key does, or when a gamepad is taken up. */
export function Cap({ of }: { of: Bind }) { useUi(); return <kbd>{label(of, useWords())}</kbd>; }
