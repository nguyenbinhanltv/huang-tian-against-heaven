import type { Game } from '../game/Game';
import { FORMS, LAST } from '../game/lesson';
import { useUi, useWords } from '../game/store';

/** The red seal under a form that has come off: a sword between two curls of cloud, cut into the stone. It says the same in every language. */
export function Stamp() { return <svg className="stamp" viewBox="0 0 40 40" aria-hidden><path fillRule="evenodd" d="M3 4 L37 2.6 L37.6 36 L20 37.4 L2.6 36.6 Z M18.9 7 L21.1 7 L21.7 23 L25.6 23.4 L25.4 25.6 L21.5 25.5 L21.2 32.6 L18.8 32.6 L18.5 25.5 L14.6 25.6 L14.4 23.4 L18.3 23 Z M8 12 C12 7 17 11 14.4 15 C12.6 17.6 9.4 15.6 11 13.4 L9.8 12.8 C7 17 13 20.6 16 16 C19 10 11.6 5.4 6.4 11 Z M32 12 C28 7 23 11 25.6 15 C27.4 17.6 30.6 15.6 29 13.4 L30.2 12.8 C33 17 27 20.6 24 16 C21 10 28.4 5.4 33.6 11 Z M7 29 L12.6 28.6 L12.6 30.4 L7 30.8 Z M27.4 28.6 L33 29 L33 30.8 L27.4 30.4 Z" /></svg>; }
/** The pause screen of the practice ground: any of the nine can be picked, and those that have come off carry their seal. Under them, once there has been one, the tenth. */
export function Forms({ game }: { game: Game }) {
  const { lesson } = useUi(), W = useWords(), l = lesson!; return (
    <div className="veil"><div className="panel forms"><h2>{W.forms.title}</h2>
      <ol>{FORMS.map((id, i) => <li key={id}><button className={'form1' + (l.sealed.includes(id) ? ' sealed' : '') + (i === l.at && !l.over ? ' now' : '')} aria-current={i === l.at && !l.over} onClick={() => game.lesson.pick(i)}><small>{W.forms.nth(i + 1)}</small><span>{W.forms.list[id].name}</span><Stamp /></button></li>)}
        {l.last && <li className="tenth"><button className={'form1' + (l.last === 'gold' ? ' sealed' : '') + (l.at === LAST && !l.over ? ' now' : '')} aria-current={l.at === LAST && !l.over} onClick={() => game.lesson.pick(LAST)}><small>{W.forms.nth(LAST + 1)}</small><span>{W.forms.last.name}</span><em>{l.last === 'gold' ? W.forms.last.gift : W.forms.last.how}</em><Stamp /></button></li>}</ol>
      <div className="row">{!l.over && <button autoFocus onClick={() => game.resume()}>{W.pause.resume}</button>}<button className={l.over ? '' : 'quiet'} autoFocus={l.over} onClick={() => game.startRun()}>{W.menu.begin}</button><button className="quiet" onClick={() => game.toMenu()}>{W.end.menu}</button></div></div></div>);
}
