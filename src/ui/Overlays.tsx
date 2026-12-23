import { useEffect } from 'react';
import type { Game } from '../game/Game';
import { ELEMENTS, REALMS } from '../game/tuning';
import { useUi } from '../game/store';

const KEYS: [string, string][] = [['W A S D', 'Move'], ['Left click or J', 'Blade chain'], ['Right click or K', 'Parry'], ['Space', 'Dash'], ['1 2 3 4', 'Weave a spell node'], ['E', 'Release the chain'], ['F', 'Break through when the gauge is full']];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function Overlays({ game }: { game: Game | null }) {
  const s = useUi();
  useEffect(() => {
    if (s.phase !== 'draft' || !game) return; const f = (e: KeyboardEvent) => { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code), c = s.cards[i]; if (c) { e.preventDefault(); game.pickCard(c); } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, [s.phase, s.cards, game]);
  if (s.phase === 'error') return <div className="veil"><div className="panel"><h2>The game could not start</h2><p>{s.error}</p><p>Check that WebGL 2 is enabled in this browser, then reload.</p></div></div>;
  if (s.phase === 'loading') return <div className="veil solid"><div className="loading"><span lang="zh">逆天</span><i style={{ width: `${Math.round(s.progress * 100)}%` }} /><small>Loading {Math.round(s.progress * 100)}%</small></div></div>;
  if (!game) return null;
  if (s.phase === 'menu') return (
    <div className="menu"><header><h1><span lang="zh">逆天</span>Against Heaven</h1><p>You came back from the dead. Heaven has sent its army to correct that.</p><button autoFocus onClick={() => game.startRun()}>Begin the climb</button></header>
      <dl>{KEYS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}<div><dt>P · C · M · `</dt><dd>Pause, free camera, mute, debug</dd></div></dl></div>);
  if (s.phase === 'paused') return <div className="veil"><div className="panel"><h2>Paused</h2><dl className="keys">{KEYS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><Build game={game} /><div className="row"><button autoFocus onClick={() => game.resume()}>Resume</button><button className="quiet" onClick={() => game.toMenu()}>Leave run</button></div></div></div>;
  if (s.phase === 'draft') return (
    <div className="veil draft"><h2><span lang="zh">择一而承</span>Choose one inheritance</h2><div className="cards">{s.cards.map((c, i) => (
      <button key={c.id} className={`card t${c.tier}`} style={{ ['--c' as string]: c.el ? ELEMENTS[c.el].color : '#aeb0e6' }} onClick={() => game.pickCard(c)}><span className="seal" lang="zh">{c.el ? ELEMENTS[c.el].glyph : c.zh[0]}</span><strong lang="zh">{c.zh}</strong><em>{c.en}</em><p>{c.text}</p><kbd>{i + 1}</kbd></button>))}</div></div>);
  if (s.phase === 'dead' || s.phase === 'victory') { const won = s.phase === 'victory'; return (
    <div className="veil"><div className="panel end"><h2><span lang="zh">{won ? '承影已逝' : '身陨'}</span>{won ? 'Cheng Ying has fallen' : 'You have fallen'}</h2><p>{won ? 'The tide goes out. Above the clouds, a larger army is already forming.' : `You reached ${REALMS[s.realm]!.en}. Your will does not disperse.`}</p>
      <dl className="stats"><div><dt>Foes slain</dt><dd>{s.stats.kills}</dd></div><div><dt>Parries</dt><dd>{s.stats.parries}</dd></div><div><dt>Chains released</dt><dd>{s.stats.chains}</dd></div><div><dt>Time</dt><dd>{clock(s.stats.time)}</dd></div></dl><Build game={game} />
      <div className="row">{won && <button autoFocus onClick={() => game.continueRun()}>Climb higher (cycle {s.cycle + 1})</button>}<button className={won ? 'quiet' : ''} autoFocus={!won} onClick={() => game.startRun()}>{won ? 'New run' : 'Rise again'}</button><button className="quiet" onClick={() => game.toMenu()}>Main menu</button></div></div></div>); }
  return null;
}
function Build({ game: _g }: { game: Game }) { const { taken } = useUi(); return taken.length ? <ul className="build">{taken.map((c, i) => <li key={i} title={c.text}><span lang="zh">{c.zh}</span>{c.en}</li>)}</ul> : null; }
