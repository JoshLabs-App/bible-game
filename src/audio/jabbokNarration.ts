import type { JabbokMoment } from '../game/jabbokDawn';

export class JabbokNarration {
  private readonly audio = new Audio();
  private moment: JabbokMoment | undefined;
  private request = 0;
  private pending = false;
  private failed = false;

  constructor(private readonly onErrorChange: (failed: boolean) => void) {
    this.audio.preload = 'auto';
    this.audio.addEventListener('error', () => {
      if (this.audio.error && this.pending) this.setFailed(true);
    });
  }

  select(moment: JabbokMoment): void {
    if (moment === this.moment) return;
    this.pause();
    this.moment = moment;
    this.audio.src = new URL(`./audio/jabbok/${moment.replace(':', '-')}.mp3`, window.location.href).href;
    this.setFailed(false);
  }

  play(retry = false): void {
    if (!this.moment || this.audio.ended || !this.audio.paused || this.pending) return;
    if (this.audio.error) {
      if (!retry) {
        this.setFailed(true);
        return;
      }
      this.audio.load();
    }

    const request = ++this.request;
    this.pending = true;
    // Call play here, in the caller's input event, even while the file is loading.
    void this.audio.play().then(() => {
      if (request !== this.request) return;
      this.pending = false;
      this.setFailed(false);
    }, () => {
      if (request !== this.request) return;
      this.pending = false;
      this.setFailed(true);
    });
  }

  pause(): void {
    this.request += 1;
    this.pending = false;
    this.audio.pause();
  }

  private setFailed(failed: boolean): void {
    if (failed === this.failed) return;
    this.failed = failed;
    this.onErrorChange(failed);
  }
}
