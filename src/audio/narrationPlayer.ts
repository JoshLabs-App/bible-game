import {
  GENESIS_CHAPTER_VERSES,
  getAskBibleGenesisAudioUrl,
} from '../data/genesisScriptureData';
import { NativeTtsController } from './narration/ttsEngine';
import type {
  NarrationCallbacks,
  NarrationSourceMode,
  NarrationStatus,
} from './narration/types';

export type { NarrationCallbacks, NarrationSourceMode, NarrationStatus };

/**
 * 创世记 1–50 章逐节实时语音与原声伴读引擎
 * 默认优先使用 AskBible 真人朗读原声（配合句末平滑淡出收音，零下句起音残留），并支持一键切换本机离线语音。
 */
export class NarrationPlayer {
  private audio: HTMLAudioElement;
  private cb: NarrationCallbacks;
  private chapter = 1;
  private currentVerse = 1;
  private status: NarrationStatus = 'idle';
  private sourceMode: NarrationSourceMode = 'askbible';
  private rate = 1.0;
  private pendingSeekSec: number | null = null;
  private playbackRequest = 0;
  private pollTimer: number | null = null;
  private tts: NativeTtsController;

  private checkpointTriggeredForChapter = -1;
  private loadedChapterAudio = -1;
  private pictureBookMode = false;
  private beatStartVerse: number | null = null;
  private beatEndVerse: number | null = null;

  constructor(cb: NarrationCallbacks, private readonly fallbackToTts = true) {
    this.cb = cb;
    this.audio = new Audio();
    this.audio.preload = 'auto';

    this.tts = new NativeTtsController({
      getChapter: () => this.chapter,
      getVerse: () => this.currentVerse,
      setVerse: (v) => {
        this.currentVerse = v;
      },
      getRate: () => this.rate,
      getStatus: () => this.status,
      setStatus: (s) => this.setStatus(s),
      getSourceMode: () => this.sourceMode,
      isPictureBookMode: () => this.pictureBookMode,
      getBeatBounds: () => ({ start: this.beatStartVerse, end: this.beatEndVerse }),
      getCheckpointTriggeredChapter: () => this.checkpointTriggeredForChapter,
      setCheckpointTriggeredChapter: (ch) => {
        this.checkpointTriggeredForChapter = ch;
      },
      pauseForCheckpoint: () => this.pause(true),
      getEstimatedDuration: (ch) => this.getEstimatedChapterDuration(ch),
      cb: this.cb,
    });

    this.audio.addEventListener('playing', () => {
      if (this.sourceMode === 'askbible' && this.status === 'loading' && !this.audio.paused) {
        this.setStatus('playing');
      }
    });

    this.audio.addEventListener('waiting', () => {
      if (this.sourceMode === 'askbible' && this.status === 'playing') {
        this.setStatus('loading');
      }
    });

    this.audio.addEventListener('ended', () => {
      if (this.sourceMode !== 'askbible') return;
      this.stopPolling();
      if (this.pictureBookMode) {
        const mustPause = this.cb.shouldPauseAfterVerse?.(this.chapter, this.currentVerse) ?? false;
        if (mustPause) {
          this.setStatus('checkpoint_wait');
          this.cb.onWaitingVerseAction?.(this.chapter, this.currentVerse);
          return;
        }
        this.setStatus('paused');
        this.cb.onChapterComplete(this.chapter);
        return;
      }
      if (this.beatEndVerse !== null) {
        const s = this.beatStartVerse ?? 1;
        const e = this.beatEndVerse;
        this.setStatus('beat_ready');
        this.cb.onBeatRangeComplete?.(this.chapter, s, e);
        return;
      }
      this.cb.onChapterComplete(this.chapter);
    });

    this.audio.addEventListener('error', () => {
      if (this.sourceMode === 'askbible' && (this.status === 'loading' || this.status === 'playing')) {
        this.pause();
        if (this.fallbackToTts) {
          this.sourceMode = 'tts';
          this.tts.speakCurrentVerse();
        }
      }
    });
  }

  private setStatus(next: NarrationStatus): void {
    this.status = next;
    this.cb.onStatusChange(this.status, this.sourceMode);
  }

  public getStatus(): NarrationStatus {
    return this.status;
  }

  public getSourceMode(): NarrationSourceMode {
    return this.sourceMode;
  }

  public getActiveVoiceLabel(): string {
    if (this.sourceMode === 'askbible') return 'AskBible 真人原声';
    const vName = this.tts.getPreferredVoiceName();
    if (vName && /Tingting|婷婷/i.test(vName)) return '本机语音·婷婷';
    return '本机离线语音';
  }

  public preloadChapter(chapter: number): void {
    const ch = Math.max(1, Math.min(50, Math.floor(chapter)));
    const targetUrl = getAskBibleGenesisAudioUrl(ch);
    if (this.loadedChapterAudio !== ch || this.audio.src !== targetUrl) {
      this.pauseAudio();
      this.audio.volume = 1;
      this.audio.src = targetUrl;
      this.audio.playbackRate = this.rate;
      this.audio.load();
      this.loadedChapterAudio = ch;
    }
  }

  public setSourceMode(mode: NarrationSourceMode): void {
    if (this.sourceMode === mode) return;
    const wasPlaying = this.status === 'playing' || this.status === 'loading';
    this.pause(false);
    this.sourceMode = mode;
    if (wasPlaying) {
      this.play();
    } else {
      this.cb.onStatusChange(this.status, this.sourceMode);
    }
  }

  public toggleSourceMode(): NarrationSourceMode {
    const next: NarrationSourceMode = this.sourceMode === 'tts' ? 'askbible' : 'tts';
    this.setSourceMode(next);
    return this.sourceMode;
  }

  public getRate(): number {
    return this.rate;
  }

  public cycleRate(): number {
    const rates = [1.0, 1.25, 1.5, 0.9];
    const idx = rates.findIndex((r) => Math.abs(r - this.rate) < 0.03);
    this.rate = rates[(idx + 1) % rates.length];
    this.audio.playbackRate = this.rate;
    if (this.sourceMode === 'tts' && this.status === 'playing') {
      this.tts.speakCurrentVerse();
    }
    return this.rate;
  }

  public getChapter(): number {
    return this.chapter;
  }

  public getVerse(): number {
    return this.currentVerse;
  }

  public isPictureBookMode(): boolean {
    return this.pictureBookMode;
  }

  public loadPictureBookVerse(chapter: number, verse = 1, autoPlay = false): void {
    const ch = Math.max(1, Math.min(50, Math.floor(chapter)));
    const verses = GENESIS_CHAPTER_VERSES[ch] || [];
    const v = Math.max(1, Math.min(verses.length || 1, Math.floor(verse)));

    this.tts.cancel();
    this.stopPolling();
    this.pauseAudio();
    this.status = 'idle';

    this.pictureBookMode = true;
    this.beatStartVerse = null;
    this.beatEndVerse = null;
    this.chapter = ch;
    this.currentVerse = v;

    const vItem = verses[v - 1];
    if (vItem) {
      this.cb.onVerseChange(ch, v, vItem);
    }

    if (this.sourceMode === 'tts') {
      this.cb.onTimeProgress(vItem?.s ?? 0, this.getEstimatedChapterDuration(ch));
      if (autoPlay) {
        this.tts.speakCurrentVerse();
      } else {
        this.setStatus('paused');
      }
      return;
    }

    const targetUrl = getAskBibleGenesisAudioUrl(ch);
    if (this.loadedChapterAudio !== ch || this.audio.src !== targetUrl) {
      this.audio.src = targetUrl;
      this.audio.playbackRate = this.rate;
      this.loadedChapterAudio = ch;
    }

    const seekSec = v === 1 ? 0 : Math.max(0, (vItem?.s ?? 0) - 0.05);
    this.seekAudioSafely(seekSec);
    this.cb.onTimeProgress(seekSec, this.getEstimatedChapterDuration(ch));

    if (autoPlay) {
      this.play();
    } else {
      this.setStatus('paused');
    }
  }

  public replayCurrentVerse(): void {
    const verses = GENESIS_CHAPTER_VERSES[this.chapter] || [];
    const vItem = verses[this.currentVerse - 1];
    if (!vItem) return;

    this.tts.cancel();
    this.stopPolling();
    this.pauseAudio();
    this.status = 'idle';

    if (this.sourceMode === 'tts') {
      this.tts.speakCurrentVerse();
    } else {
      const seekSec =
        this.currentVerse === 1 ? Math.max(0, vItem.s - 0.12) : Math.max(0, vItem.s - 0.05);
      this.seekAudioSafely(seekSec);
      this.play();
    }
  }

  public continuePictureBookNextVerse(autoPlay = true): void {
    const verses = GENESIS_CHAPTER_VERSES[this.chapter] || [];
    if (this.currentVerse >= verses.length) {
      this.cb.onChapterComplete(this.chapter);
      return;
    }

    const nextV = this.currentVerse + 1;
    const nextItem = verses[nextV - 1];
    this.currentVerse = nextV;
    if (nextItem) {
      this.cb.onVerseChange(this.chapter, nextV, nextItem);
    }

    if (!autoPlay) {
      this.pause(false);
      return;
    }

    if (this.sourceMode === 'tts') {
      this.tts.speakCurrentVerse();
    } else {
      if (nextItem && Math.abs(this.audio.currentTime - nextItem.s) > 0.36) {
        this.seekAudioSafely(Math.max(0, nextItem.s - 0.04));
      }
      this.play();
    }
  }

  public unlockAndPlayVerseRange(chapter: number, startVerse: number, endVerse: number): void {
    if (startVerse <= 0 || endVerse <= 0) {
      this.pause(false);
      return;
    }
    const ch = Math.max(1, Math.min(50, Math.floor(chapter)));
    const verses = GENESIS_CHAPTER_VERSES[ch] || [];
    const sV = Math.max(1, Math.min(verses.length || 1, Math.floor(startVerse)));
    const eV = Math.max(sV, Math.min(verses.length || 1, Math.floor(endVerse)));

    if (
      this.chapter === ch &&
      (this.status === 'playing' || this.status === 'loading') &&
      this.beatEndVerse !== null &&
      sV <= this.beatEndVerse + 1 &&
      eV > this.beatEndVerse
    ) {
      this.beatEndVerse = eV;
      this.audio.volume = 1;
      return;
    }

    this.loadBeatRange(ch, sV, eV, true);
  }

  public loadBeatRange(
    chapter: number,
    startVerse: number,
    endVerse: number,
    autoPlay = false,
    includeChapterHeading = true
  ): void {
    const ch = Math.max(1, Math.min(50, Math.floor(chapter)));
    const verses = GENESIS_CHAPTER_VERSES[ch] || [];
    const sV = Math.max(1, Math.min(verses.length || 1, Math.floor(startVerse)));
    const eV = Math.max(sV, Math.min(verses.length || 1, Math.floor(endVerse)));

    this.tts.cancel();
    this.stopPolling();
    this.pauseAudio();
    this.audio.volume = 1;
    this.status = 'idle';
    this.pictureBookMode = false;

    this.chapter = ch;
    this.currentVerse = sV;
    this.beatStartVerse = sV;
    this.beatEndVerse = eV;

    const vItem = verses[sV - 1];
    if (vItem) {
      this.cb.onVerseChange(ch, sV, vItem);
    }

    if (this.sourceMode === 'askbible') {
      const targetUrl = getAskBibleGenesisAudioUrl(ch);
      if (this.loadedChapterAudio !== ch || this.audio.src !== targetUrl) {
        this.audio.src = targetUrl;
        this.audio.playbackRate = this.rate;
        this.loadedChapterAudio = ch;
      }

      const seekSec = sV === 1 && includeChapterHeading ? 0 : Math.max(0, (vItem?.s ?? 0) - 0.02);
      this.seekAudioSafely(seekSec);
      this.cb.onTimeProgress(seekSec, this.getEstimatedChapterDuration(ch));

      if (autoPlay) {
        this.play();
      } else {
        this.setStatus('paused');
      }
    } else {
      this.cb.onTimeProgress(vItem?.s ?? 0, this.getEstimatedChapterDuration(ch));
      if (autoPlay) {
        this.tts.speakCurrentVerse();
      } else {
        this.setStatus('paused');
      }
    }
  }

  public loadChapter(chapter: number, verse = 1, autoPlay = false): void {
    const ch = Math.max(1, Math.min(50, Math.floor(chapter)));
    const verses = GENESIS_CHAPTER_VERSES[ch] || [];
    const v = Math.max(1, Math.min(verses.length || 1, Math.floor(verse)));

    this.tts.cancel();
    this.stopPolling();
    this.pauseAudio();
    this.status = 'idle';

    this.pictureBookMode = false;
    this.beatStartVerse = null;
    this.beatEndVerse = null;

    const chapterChanged = this.chapter !== ch;
    this.chapter = ch;
    this.currentVerse = v;
    if (chapterChanged) {
      this.checkpointTriggeredForChapter = -1;
    }

    const vItem = verses[v - 1];
    if (vItem) {
      this.cb.onVerseChange(ch, v, vItem);
    }

    if (this.sourceMode === 'askbible') {
      const targetUrl = getAskBibleGenesisAudioUrl(ch);
      if (this.loadedChapterAudio !== ch || this.audio.src !== targetUrl) {
        this.audio.src = targetUrl;
        this.audio.playbackRate = this.rate;
        this.loadedChapterAudio = ch;
      }

      const seekSec = v === 1 ? 0 : Math.max(0, (vItem?.s ?? 0) - 0.08);
      this.seekAudioSafely(seekSec);
      this.cb.onTimeProgress(seekSec, this.getEstimatedChapterDuration(ch));

      if (autoPlay) {
        this.play();
      } else {
        this.setStatus('paused');
      }
    } else {
      this.cb.onTimeProgress(vItem?.s ?? 0, this.getEstimatedChapterDuration(ch));
      if (autoPlay) {
        this.tts.speakCurrentVerse();
      } else {
        this.setStatus('paused');
      }
    }
  }

  private seekAudioSafely(sec: number): void {
    this.pendingSeekSec = sec;
    if (this.audio.readyState >= 1) {
      try {
        this.audio.currentTime = sec;
        this.pendingSeekSec = null;
      } catch {
        // ignore before metadata
      }
    } else {
      const onMeta = () => {
        this.audio.removeEventListener('loadedmetadata', onMeta);
        if (this.pendingSeekSec !== null) {
          try {
            this.audio.currentTime = this.pendingSeekSec;
          } catch {
            // ignore
          }
          this.pendingSeekSec = null;
        }
      };
      this.audio.addEventListener('loadedmetadata', onMeta);
    }
  }

  public getEstimatedChapterDuration(ch: number): number {
    if (this.loadedChapterAudio === ch && Number.isFinite(this.audio.duration) && this.audio.duration > 1) {
      return this.audio.duration;
    }
    const verses = GENESIS_CHAPTER_VERSES[ch];
    if (!verses || verses.length === 0) return 120;
    return verses[verses.length - 1].e + 1.5;
  }

  private pauseAudio(): void {
    this.playbackRequest += 1;
    this.audio.pause();
  }

  public play(): void {
    if (this.pictureBookMode && this.status === 'checkpoint_wait') {
      this.replayCurrentVerse();
      return;
    }

    if (this.beatStartVerse !== null && this.beatEndVerse !== null && this.status === 'beat_ready') {
      this.loadBeatRange(this.chapter, this.beatStartVerse, this.beatEndVerse, true);
      return;
    }

    if (this.sourceMode === 'tts') {
      this.tts.speakCurrentVerse();
      return;
    }

    const targetUrl = getAskBibleGenesisAudioUrl(this.chapter);
    if (this.loadedChapterAudio !== this.chapter || !this.audio.src) {
      this.audio.src = targetUrl;
      this.loadedChapterAudio = this.chapter;
      const verses = GENESIS_CHAPTER_VERSES[this.chapter] || [];
      const vItem = verses[this.currentVerse - 1];
      if (this.currentVerse > 1 && vItem) {
        this.seekAudioSafely(Math.max(0, vItem.s - 0.02));
      }
    }

    this.audio.volume = 1;
    this.audio.playbackRate = this.rate;
    this.setStatus('loading');

    const request = ++this.playbackRequest;
    const startPlaybackNow = () => {
      if (request !== this.playbackRequest || this.sourceMode !== 'askbible') return;
      if (this.pendingSeekSec !== null && this.audio.readyState >= 1) {
        try {
          this.audio.currentTime = this.pendingSeekSec;
        } catch {
          // ignore
        }
        this.pendingSeekSec = null;
      }
      this.startPolling();
      this.audio
        .play()
        .then(() => {
          if (request === this.playbackRequest && this.status !== 'playing') this.setStatus('playing');
        })
        .catch(() => {
          if (request === this.playbackRequest) {
            this.stopPolling();
            this.setStatus('paused');
          }
        });
    };

    if (this.pendingSeekSec !== null && this.audio.readyState < 1) {
      this.audio.addEventListener('loadedmetadata', startPlaybackNow, { once: true });
      this.audio.load();
      return;
    }

    startPlaybackNow();
  }

  public pause(forCheckpoint = false): void {
    this.stopPolling();
    this.tts.cancel();
    this.pauseAudio();
    this.audio.volume = 1;
    this.setStatus(forCheckpoint ? 'checkpoint_wait' : 'paused');
  }

  public togglePlay(): void {
    if (this.status === 'playing' || this.status === 'loading') {
      this.pause(false);
    } else {
      this.play();
    }
  }

  public jumpToVerse(verse: number, keepPlaying?: boolean): void {
    const verses = GENESIS_CHAPTER_VERSES[this.chapter] || [];
    const v = Math.max(1, Math.min(verses.length, Math.floor(verse)));
    const shouldPlay =
      keepPlaying !== undefined
        ? keepPlaying
        : this.status === 'playing' || this.status === 'loading' || this.status === 'checkpoint_wait';

    if (this.pictureBookMode) {
      this.loadPictureBookVerse(this.chapter, v, shouldPlay);
      return;
    }

    this.tts.cancel();
    this.stopPolling();
    this.currentVerse = v;
    const vItem = verses[v - 1];
    if (vItem) {
      this.cb.onVerseChange(this.chapter, v, vItem);
    }

    if (this.sourceMode === 'askbible') {
      const targetSec = v === 1 ? 0 : Math.max(0, (vItem?.s ?? 0) - 0.04);
      this.seekAudioSafely(targetSec);
      this.cb.onTimeProgress(targetSec, this.getEstimatedChapterDuration(this.chapter));
      if (shouldPlay) {
        this.play();
      }
    } else if (shouldPlay) {
      this.tts.speakCurrentVerse();
    }
  }

  public stepVerse(delta: number): void {
    const verses = GENESIS_CHAPTER_VERSES[this.chapter] || [];
    const minV = this.beatStartVerse ?? 1;
    const maxV = this.beatEndVerse ?? verses.length;
    const nextV = Math.max(minV, Math.min(maxV, this.currentVerse + delta));
    this.jumpToVerse(nextV, true);
  }

  public resumeFromCheckpoint(): void {
    if (this.status !== 'checkpoint_wait') return;
    if (this.pictureBookMode) {
      this.continuePictureBookNextVerse(true);
      return;
    }
    const verses = GENESIS_CHAPTER_VERSES[this.chapter] || [];
    if (this.currentVerse < verses.length) {
      this.jumpToVerse(this.currentVerse + 1, true);
    } else {
      this.cb.onChapterComplete(this.chapter);
    }
  }

  private startPolling(): void {
    this.stopPolling();
    this.pollTimer = window.setInterval(() => {
      if (this.sourceMode !== 'askbible' || this.audio.paused) return;
      const t = this.audio.currentTime;
      const dur = this.getEstimatedChapterDuration(this.chapter);
      this.cb.onTimeProgress(t, dur);

      const verses = GENESIS_CHAPTER_VERSES[this.chapter] || [];
      if (verses.length === 0) return;

      if (this.pictureBookMode) {
        const curItem = verses[this.currentVerse - 1];
        if (!curItem) return;

        if (t >= curItem.e - 0.24) {
          const mustPause = this.cb.shouldPauseAfterVerse
            ? this.cb.shouldPauseAfterVerse(this.chapter, this.currentVerse)
            : false;

          if (mustPause) {
            this.stopPolling();
            this.pauseAudio();
            this.setStatus('checkpoint_wait');
            this.cb.onWaitingVerseAction?.(this.chapter, this.currentVerse);
            return;
          }

          if (this.currentVerse >= verses.length) {
            this.stopPolling();
            this.pauseAudio();
            this.setStatus('paused');
            this.cb.onChapterComplete(this.chapter);
            return;
          }

          if (t >= curItem.e - 0.05) {
            const nextV = this.currentVerse + 1;
            const nextItem = verses[nextV - 1];
            this.currentVerse = nextV;
            if (nextItem) {
              this.cb.onVerseChange(this.chapter, nextV, nextItem);
            }
          }
        }
        return;
      }

      if (this.beatEndVerse !== null) {
        const minV = this.beatStartVerse ?? 1;
        const maxV = this.beatEndVerse;
        let matched = verses[minV - 1] || verses[0];
        for (let i = Math.min(verses.length, maxV) - 1; i >= minV - 1; i--) {
          if (verses[i] && verses[i].s <= t + 0.04) {
            matched = verses[i];
            break;
          }
        }
        if (matched && matched.v !== this.currentVerse) {
          this.currentVerse = matched.v;
          this.cb.onVerseChange(this.chapter, matched.v, matched);
        }

        const endItem = verses[maxV - 1];
        if (endItem) {
          const isLastVerseOfChapter = maxV >= verses.length;
          const stopAt = isLastVerseOfChapter ? endItem.e + 0.08 : endItem.e - 0.21;
          const fadeStart = stopAt - 0.14;

          if (t >= stopAt) {
            this.stopPolling();
            this.pauseAudio();
            this.audio.volume = 1;
            const s = this.beatStartVerse ?? 1;
            const e = this.beatEndVerse;
            this.setStatus('beat_ready');
            this.cb.onBeatRangeComplete?.(this.chapter, s, e);
            return;
          }

          if (t >= fadeStart) {
            const ratio = Math.min(1, Math.max(0, (t - fadeStart) / 0.14));
            this.audio.volume = Math.max(0.02, Math.cos(ratio * Math.PI * 0.5));
          } else if (this.audio.volume < 0.99) {
            this.audio.volume = 1;
          }
        }
        return;
      }

      let matched = verses[0];
      for (let i = verses.length - 1; i >= 0; i--) {
        if (verses[i].s <= t + 0.05) {
          matched = verses[i];
          break;
        }
      }

      if (matched.v !== this.currentVerse) {
        this.currentVerse = matched.v;
        this.cb.onVerseChange(this.chapter, matched.v, matched);
      }

      const curItem = verses[this.currentVerse - 1];
      if (
        curItem &&
        this.checkpointTriggeredForChapter !== this.chapter &&
        t >= curItem.e - 0.21
      ) {
        const shouldPause = this.cb.shouldPauseAtCheckpoint(this.chapter, this.currentVerse);
        if (shouldPause) {
          this.checkpointTriggeredForChapter = this.chapter;
          this.pause(true);
        }
      }
    }, 20);
  }

  private stopPolling(): void {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }
}
