import { fingers } from './device';
import { STEADY as S } from './tuning';

/** When a frame is worth drawing. The browser asks at every refresh of the screen, 60 to 240 times a second.
 *  A machine that cannot keep up with a fast screen draws at every second or third refresh instead, so that every frame stands as long as the last; a phone or tablet always does, for the sake of its battery. And a picture in which nothing moves is only looked after now and then. */
export class Pace {
  /** Milliseconds between two refreshes, as measured. */ beat = 1000 / 60; /** A frame is drawn at every so many of them. */ every = 1; /** The picture stands still and is left alone. */ resting = false;
  private was = 0; private last = 0; private gaps: number[] = []; private quiet = 0; private drawn = 0; private late = 0; private eager = !fingers();
  /** The clock starts here: after loading, and after the page was out of sight. */
  start(now: number) { this.was = this.last = now; this.quiet = 0; this.resting = false; this.gaps.length = this.drawn = this.late = 0; }
  /** The picture has to be made again: its size is another one. */
  wake() { this.quiet = 0; }
  /** Somebody asked for more or less to be drawn: see once more whether every refresh can be met. */
  retry() { this.drawn = this.late = 0; this.eager = !fingers(); }
  /** Seconds to go forward if a frame is due at `now`, or -1. `still`: nothing in the picture moves. */
  step(now: number, still: boolean) {
    const gap = now - this.was; this.was = now; if (gap > 1 && gap < 100) this.gaps.push(gap);
    if (this.gaps.length >= S.look) { this.gaps.sort((a, b) => a - b); this.beat = this.gaps[S.sure]!; /* the late ones are ours, not the screen's: a busy machine may meet it only now and then */ this.gaps.length = 0; }
    this.quiet = still ? this.quiet + gap : 0; const rest = this.quiet > S.settle, woken = this.resting && !rest; this.resting = rest; const slow = Math.max(1, Math.floor(1000 / this.beat / S.least)); this.every = this.eager ? 1 : slow;
    const since = now - this.last; if (woken) { this.last = now; return Math.min(since, this.beat * slow) / 1000; } // the time it rested is not made up for
    if (since < (rest ? S.rest : this.every * this.beat) - this.beat / 2) return -1; this.last = now;
    if (this.eager && slow > 1 && !still && since < 100) { if (since > this.beat * 1.5) this.late++; if (++this.drawn >= S.trial) { if (this.late > S.trial * S.slack) this.eager = false; this.drawn = this.late = 0; } }
    return Math.max(0, since) / 1000;
  }
}
