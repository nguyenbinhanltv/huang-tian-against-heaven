import { Arms } from './Arms';
import { Flame, Inherit, Notes } from './Inherit';
import { Loot } from './Loot';
import { Parley } from './Parley';
import { Settings } from './Touch';
import { Tree } from './Tree';
import type { Game } from '../game/Game';
import { fill, installed } from '../game/device';
import { REALMS } from '../game/tuning';
import { useUi } from '../game/store';

const KEYS: [string, string][] = [['W A S D', 'Move'], ['Left click or J', 'Blade chain'], ['Right click or K', 'Parry'], ['Space', 'Dash'], ['Q or wheel', 'Trade weapons'], ['1 2 3 4', 'Weave a spell node'], ['E', 'Release the chain'], ['F', 'Break through when the gauge is full, open a fallen ring, or talk']];
const TOUCHES: [string, string][] = [['Left thumb', 'Move: the stick appears where you touch'], ['斩 Attack', 'Tap for the blade chain, or hold'], ['格 Parry', 'Turn a blow back the moment it lands'], ['闪 Dash', 'Slip through, the way the stick points'], ['符 剑 雷 炎', 'Weave a spell node'], ['释 Release', 'Let the chain go'], ['The hilt', 'Trade weapons']];
/** Android gives a game the whole screen if it asks during a tap. iPads would leave it again at the first downward swipe, so there it stays a choice. */
const wide = () => { if (/Android/.test(navigator.userAgent) && !installed()) void fill(true); };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function Overlays({ game }: { game: Game | null }) { return <><Flame />{game && <Inherit game={game} />}{game && <Arms game={game} />}{game && <Loot game={game} />}{game && <Parley game={game} />}{game && <Tree game={game} />}<Notes /><Screen game={game} /></>; }
function Screen({ game }: { game: Game | null }) {
  const s = useUi(), keys = s.touch ? TOUCHES : KEYS;
  if (s.lost) return <div className="veil"><div className="loading"><span lang="zh">逆天</span><small>The picture was lost. Building it again.</small></div></div>;
  if (s.phase === 'error') return <div className="veil"><div className="panel"><h2>The game could not start</h2><p>{s.error}</p><p>Check that WebGL 2 is enabled in this browser, then reload.</p></div></div>;
  if (s.phase === 'loading') return <div className="veil solid"><div className="loading"><span lang="zh">逆天</span><i style={{ width: `${Math.round(s.progress * 100)}%` }} /><small>Loading {Math.round(s.progress * 100)}%</small></div></div>;
  if (!game) return null;
  if (s.phase === 'menu') return (
    <div className="menu"><header><h1><span lang="zh">逆天</span>Against Heaven</h1><p>You came back from the dead. Heaven has sent its army to correct that.</p><div className="start"><button autoFocus onClick={() => { if (s.touch) wide(); game.startRun(); }}>Begin the climb</button><Cultivate game={game} /></div><Settings game={game} /></header>
      <dl>{keys.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}{!s.touch && <div><dt>T · P · C · M · `</dt><dd>Forge, pause, free camera, mute, debug</dd></div>}</dl></div>);
  if (s.phase === 'paused') return <div className="veil"><div className="panel pause"><h2>Paused</h2><dl className="keys">{keys.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><Build game={game} /><Settings game={game} /><div className="row"><button autoFocus onClick={() => game.resume()}>Resume</button><button className="quiet" onClick={() => game.openArms()}>Forge</button><button className="quiet" onClick={() => game.toMenu()}>Leave run</button></div></div></div>;
  if (s.phase === 'dead' || s.phase === 'victory') { const won = s.phase === 'victory'; return (
    <div className="veil"><div className="panel end"><h2><span lang="zh">{won ? '承影已逝' : '身陨'}</span>{won ? 'Cheng Ying has fallen' : 'You have fallen'}</h2><p>{won ? 'The tide goes out. Above the clouds, a larger army is already forming.' : `You reached ${REALMS[s.realm]!.en}. Your will does not disperse.`}</p>
      <dl className="stats"><div><dt>Foes slain</dt><dd>{s.stats.kills}</dd></div><div><dt>Parries</dt><dd>{s.stats.parries}</dd></div><div><dt>Chains released</dt><dd>{s.stats.chains}</dd></div><div><dt>Time</dt><dd>{clock(s.stats.time)}</dd></div></dl><Build game={game} />
      <div className="row">{won && <button autoFocus onClick={() => game.continueRun()}>Climb higher (cycle {s.cycle + 1})</button>}<button className={won ? 'quiet' : ''} autoFocus={!won} onClick={() => game.startRun()}>{won ? 'New run' : 'Rise again'}</button><Cultivate game={game} /><button className="quiet" onClick={() => game.toMenu()}>Main menu</button></div></div></div>); }
  return null;
}
/** [ref 209 s] The trailer's prompt for sitting down to cultivate. */
function Cultivate({ game }: { game: Game }) { const { arts } = useUi(); return <button className="quiet sit" onClick={() => game.openTree()}><kbd>E</kbd><span lang="zh">修炼</span>Cultivate{arts.shards > 0 && <small>{arts.shards} to spend</small>}</button>; }
function Build({ game: _g }: { game: Game }) { const { taken, relics } = useUi(), all = [...taken, ...relics]; return all.length ? <ul className="build">{all.map((c, i) => <li key={i} title={c.text}><span lang="zh">{c.zh}</span>{c.en}</li>)}</ul> : null; }
