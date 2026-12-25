import { Arms } from './Arms';
import { Forms } from './Forms';
import { Flame, Inherit, Roads, Notes } from './Inherit';
import { Keys, Tip } from './Keys';
import { Loot } from './Loot';
import { Parley } from './Parley';
import { Settings } from './Touch';
import { Tree } from './Tree';
import type { Game } from '../game/Game';
import { fill, installed } from '../game/device';
import { DEEDS, type DeedId } from '../game/deeds';
import { label, named } from '../game/keys';
import { tale } from '../game/loot';
import { REALMS } from '../game/tuning';
import { useUi, useWords } from '../game/store';

/** Android gives a game the whole screen if it asks during a tap. iPads would leave it again at the first downward swipe, so there it stays a choice. */
const wide = () => { if (/Android/.test(navigator.userAgent) && !installed()) void fill(true); };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function Overlays({ game }: { game: Game | null }) { return <><Flame />{game && <Inherit game={game} />}{game && <Roads game={game} />}{game && <Arms game={game} />}{game && <Loot game={game} />}{game && <Parley game={game} />}{game && <Tree game={game} />}<Notes /><Screen game={game} />{game && <Keys game={game} />}</>; }
/** What to press, or where to put a thumb. */
function Hands({ className }: { className?: string }) {
  const { touch, pad } = useUi(), W = useWords(), B = W.bind, on: Record<string, string> = pad ? { move: B.stick, cut: label('attack', W), swap: label('swap', W), parry: label('parry', W), weave: B.cross, other: `${label('arms', W)} · ${label('pause', W)}` } : {};
  return <dl className={className}>{Object.entries(touch ? W.touches : W.keys).map(([id, [k, v]]) => <div key={id}><dt>{on[id] ?? named(k, W)}</dt><dd>{pad && id === 'other' ? B.small : v}</dd></div>)}</dl>;
}
function Screen({ game }: { game: Game | null }) {
  const s = useUi(), W = useWords(), done = Math.round(s.progress * 100);
  if (s.lost) return <div className="veil"><div className="loading"><strong>{W.title}</strong><small>{W.load.lost}</small></div></div>;
  if (s.phase === 'error') return <div className="veil"><div className="panel"><h2>{W.load.failed}</h2><p>{W.load.advice}</p><code lang="en">{s.error}</code></div></div>;
  if (s.phase === 'loading') return <div className="veil solid"><div className="loading"><strong>{W.title}</strong><i style={{ width: `${done}%` }} /><small>{W.load.loading(done)}</small></div></div>;
  if (!game) return null;
  if (s.phase === 'menu') return (
    <div className="menu"><header><h1>{W.title}</h1><p>{W.menu.pitch}</p><div className="start"><button autoFocus onClick={() => { if (s.touch) wide(); game.startRun(); }}>{W.menu.begin}</button><button className="quiet" onClick={() => { if (s.touch) wide(); game.practise(); }}>{W.menu.practise}</button><Cultivate game={game} /><Lamp game={game} /></div><Settings game={game} /></header>
      <Hands /></div>);
  if (s.phase === 'paused' && s.lesson) return <Forms game={game} />;
  if (s.phase === 'paused') return <div className="veil"><div className="panel pause"><h2>{W.pause.title}</h2><Hands className="keys" /><Build /><Settings game={game} /><div className="row"><button autoFocus onClick={() => game.resume()}>{W.pause.resume}</button><button className="quiet" onClick={() => game.openArms()}>{W.pause.forge}</button><button className="quiet" onClick={() => game.toMenu()}>{W.pause.leave}</button></div></div></div>;
  if (s.phase === 'dead' || s.phase === 'victory') { const won = s.phase === 'victory', T = W.end, tally: [string, string | number][] = [[T.kills, s.stats.kills], [T.parries, s.stats.parries], [T.clashes, s.stats.clashes], [T.chains, s.stats.chains], [T.time, clock(s.stats.time)]]; return (
    <div className={won ? 'veil won' : 'veil'}><div className="panel end"><h2>{won ? T.won[0] : T.lost}</h2><p>{won ? T.won[1] : T.reached(W.realms[REALMS[s.realm]!.id])}</p>
      <dl className="stats">{tally.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><div className="gains"><div>{s.stats.lamp && <p className={'fate' + (s.stats.lamp === 'lit' ? ' lit' : '')}>{LAMP}<span>{W.vow.name}</span>{s.stats.lamp === 'lit' ? W.vow.lit : W.vow.where[s.stats.lamp]}</p>}{won && <p className="fate lit"><span>{W.decoy.name}</span><i>{W.decoy.how}</i></p>}</div><Deeds /></div><Build />
      <div className="row">{won && <button autoFocus onClick={() => game.continueRun()}>{T.higher(s.cycle + 1)}</button>}<button className={won ? 'quiet' : ''} autoFocus={!won} onClick={() => game.startRun()}>{won ? T.fresh : T.again}</button><Cultivate game={game} /><button className="quiet" onClick={() => game.toMenu()}>{T.menu}</button><Lamp game={game} /></div></div></div>); }
  return null;
}
const LAMP = <svg viewBox="0 0 24 32" aria-hidden><path d="M8.4 30h7.2l1.1-1.2c2.8-4 4.8-9 4.8-14.300C21.500 7.500 17.500 3 12 2.500 6.500 3 2.500 7.500 2.500 14.500c0 5.300 2 10.300 4.800 14.300z" /><path className="ribs" d="M12 2.500V30M7.600 4.200C5.700 11 6 21 9 30M16.400 4.200C18.300 11 18 21 15 30M8 28.300h8" /></svg>;
/** [ours] The lantern of the tenth form: whoever has its seal says here whether it comes along on the next climb. */
function Lamp({ game }: { game: Game }) { const { lamp } = useUi(), { vow } = useWords(); return lamp && <button className={'quiet lamp' + (lamp.on ? ' lit' : '')} aria-pressed={lamp.on} title={vow.how} onClick={() => game.lesson.take(!lamp.on)}>{LAMP}<span>{vow.take}{lamp.up > 0 && <small>{vow.up(lamp.up)}</small>}</span></button>; }
/** [ref 209 s] The trailer's prompt for sitting down to cultivate. */
function Cultivate({ game }: { game: Game }) { const { arts } = useUi(), { menu } = useWords(); return <button className="quiet sit" onClick={() => game.openTree()}><Tip k="E" n={3} /><span>{menu.sit}</span>{arts.shards > 0 && <small>{menu.spare(arts.shards)}</small>}</button>; }
/** [ours] Twelve things worth having done once, as beads on a string: those behind him, those of this climb, and in words one that is still ahead. */
function Deeds() {
  const { arts: { deeds }, stats } = useUi(), { deeds: T } = useWords(), left = DEEDS.filter((d) => !deeds.includes(d)), next = left[(stats.kills + stats.parries) % (left.length || 1)], tell = (d: DeedId) => T.tell(T.list[d].name, T.list[d].how);
  return <div className="deeds"><p>{T.count(deeds.length, DEEDS.length)}</p><ul className="beads">{DEEDS.map((d) => <li key={d} className={stats.deeds.includes(d) ? 'bead-new' : deeds.includes(d) ? 'bead-old' : ''} title={tell(d)} />)}</ul>{stats.deeds.length > 0 && <p className="fresh">{stats.deeds.map((d) => T.list[d].name).join(' · ')}</p>}<p className="todo">{next ? <><small>{T.next}</small> <b>{T.list[next].name}</b> · {T.list[next].how}</> : T.all}</p></div>;
}
/** Everything taken on this run. */
function Build() { const { taken, relics } = useUi(), W = useWords(), all = [...taken.map((c) => W.cards[c.id]), ...relics.map((r) => tale(r, W))]; return all.length ? <ul className="build">{all.map((c, i) => <li key={i} title={c.text}>{c.name}</li>)}</ul> : null; }
