import type { JabbokFrame } from '../engine/jabbokDawnRenderer';

const FAMILY = 24;
const SUNRISE = 14.25;
const FAMILY_ORDER = 33;
const FAMILY_FRONT = 42;
const MEETING = 76;
const BOWS = [43, 48, 53, 58, 63, 68, 74];
const BOW_SECONDS = 2.05;

export type JabbokMoment = '32:30' | '32:31' | '33:1' | '33:2' | '33:3' | '33:4';
type JabbokAction = 'lift' | 'walk' | 'replay';

export class JabbokDawn {
  readonly frame: JabbokFrame = {
    phase: 'rise', time: 0, dawn: .12, jacob: 0, rise: 0,
    walk: 0, moving: false, bow: 0, esau: 105, esauMoving: false,
    embrace: 0, zoom: 1,
  };
  moment: JabbokMoment = '32:30';
  bows = 0;
  private rising = false;
  private bowElapsed: number | null = null;
  private runElapsed = 0;
  private embraceElapsed = 0;

  get action(): JabbokAction | null {
    switch (this.frame.phase) {
      case 'rise': return this.rising ? null : 'lift';
      case 'cross':
      case 'family':
      case 'approach': return 'walk';
      case 'done': return 'replay';
      default: return null;
    }
  }

  holdLift(progress: number): void {
    if (this.action === 'lift') this.frame.rise = Math.max(0, Math.min(.96, progress));
  }

  finishLift(): boolean {
    if (this.action !== 'lift') return false;
    this.rising = true;
    return true;
  }

  step(seconds: number, walking: boolean): void {
    const frame = this.frame;
    frame.time += seconds;
    frame.moving = false;
    frame.esauMoving = false;

    if (frame.phase === 'rise') {
      if (!this.rising) return;
      frame.rise = Math.min(1, frame.rise + seconds * .8);
      frame.dawn = .12 + frame.rise * .1;
      if (frame.rise === 1) frame.phase = 'cross';
      return;
    }

    if (frame.phase === 'run') {
      this.runElapsed += seconds;
      frame.esauMoving = true;
      frame.esau = Math.max(MEETING + .8, 91 - this.runElapsed * 3.4);
      if (frame.esau === MEETING + .8) frame.phase = 'embrace';
      return;
    }
    if (frame.phase === 'embrace') {
      this.embraceElapsed += seconds;
      frame.embrace = Math.min(1, this.embraceElapsed * 1.05);
      if (this.embraceElapsed >= 11.5) frame.phase = 'done';
      return;
    }
    if (frame.phase === 'done') return;

    if (this.bowElapsed !== null) {
      this.bowElapsed += seconds;
      const progress = Math.min(1, this.bowElapsed / BOW_SECONDS);
      frame.bow = Math.sin(Math.PI * progress) ** .76;
      if (progress === 1) {
        this.bowElapsed = null;
        frame.bow = 0;
        this.bows += 1;
      }
      return;
    }
    if (!walking) return;

    const nextBow = BOWS[this.bows] ?? Infinity;
    // Even a continuous hold leaves time for each verse to be read aloud.
    const pace = frame.phase === 'cross' ? .95 : frame.phase === 'family' ? .68 : 1.05;
    const next = Math.min(frame.jacob + seconds * pace, MEETING, nextBow);
    frame.moving = next > frame.jacob;
    frame.walk += next - frame.jacob;
    frame.jacob = next;
    frame.dawn = .22 + .78 * Math.min(1, next / FAMILY_FRONT);

    if (next >= MEETING) {
      frame.phase = 'run';
      this.moment = '33:4';
    } else if (next >= FAMILY_FRONT) {
      frame.phase = 'approach';
      this.moment = '33:3';
      if (next === nextBow) this.bowElapsed = 0;
    } else if (next >= FAMILY) {
      frame.phase = 'family';
      this.moment = next >= FAMILY_ORDER ? '33:2' : '33:1';
    } else if (next >= SUNRISE) {
      this.moment = '32:31';
    }
    if (next > FAMILY && frame.esau > 91) {
      frame.esau = Math.max(91, 105 - (next - FAMILY) * .4);
      frame.esauMoving = frame.esau > 91;
    }
  }
}
