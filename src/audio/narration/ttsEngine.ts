import { GENESIS_CHAPTER_VERSES, GenesisVerseItem } from '../../data/genesisScriptureData';
import type { NarrationCallbacks, NarrationSourceMode, NarrationStatus } from './types';

export function normalizeSpokenText(raw: string): string {
  return raw
    .replace(/「/g, '，“')
    .replace(/」/g, '”')
    .replace(/『/g, '‘')
    .replace(/』/g, '’')
    .replace(/[：，]，“/g, '：“')
    .replace(/^，“/, '“');
}

export function pickPreferredChineseVoice(
  voices: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;
  const zhVoices = voices.filter(
    (v) => /^(zh[-_](CN|Hans)|cmn)/i.test(v.lang) || /zh/i.test(v.lang)
  );
  if (zhVoices.length === 0) return null;

  const scoreVoice = (v: SpeechSynthesisVoice): number => {
    let s = 0;
    const name = v.name || '';
    const lang = v.lang || '';
    if (/zh[-_]CN/i.test(lang)) s += 40;
    if (/Tingting|婷婷|Siri|Premium|Enhanced|Natural|Xiaoxiao|Yunyang|Google\s*普通话/i.test(name)) {
      s += 80;
    } else if (/Reed|Meijia|美佳/i.test(name)) {
      s += 45;
    }
    if (/Grandma|Grandpa|Rocko|Flo|Shelley|Sandy|Eddy/i.test(name)) {
      s -= 35;
    }
    if (v.localService) s += 15;
    return s;
  };

  zhVoices.sort((a, b) => scoreVoice(b) - scoreVoice(a));
  return zhVoices[0];
}

export interface TtsPlaybackHost {
  getChapter: () => number;
  getVerse: () => number;
  setVerse: (v: number) => void;
  getRate: () => number;
  getStatus: () => NarrationStatus;
  setStatus: (s: NarrationStatus) => void;
  getSourceMode: () => NarrationSourceMode;
  isPictureBookMode: () => boolean;
  getBeatBounds: () => { start: number | null; end: number | null };
  getCheckpointTriggeredChapter: () => number;
  setCheckpointTriggeredChapter: (ch: number) => void;
  pauseForCheckpoint: () => void;
  getEstimatedDuration: (ch: number) => number;
  cb: NarrationCallbacks;
}

export class NativeTtsController {
  private ttsNextTimer: number | null = null;
  private ttsWatchdogTimer: number | null = null;
  private ttsSpeakDelayTimer: number | null = null;
  private ttsSeq = 0;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private preferredZhVoice: SpeechSynthesisVoice | null = null;

  constructor(private readonly host: TtsPlaybackHost) {
    this.initNativeVoices();
  }

  public initNativeVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const pick = () => {
      const picked = pickPreferredChineseVoice(window.speechSynthesis.getVoices());
      if (!picked) return;
      const prevName = this.preferredZhVoice?.name;
      this.preferredZhVoice = picked;
      if (this.preferredZhVoice?.name !== prevName) {
        this.host.cb.onStatusChange(this.host.getStatus(), this.host.getSourceMode());
      }
    };
    pick();
    window.speechSynthesis.addEventListener?.('voiceschanged', pick);
  }

  public getPreferredVoiceName(): string | undefined {
    return this.preferredZhVoice?.name;
  }

  private clearAllTimers(): void {
    if (this.ttsNextTimer !== null) {
      window.clearTimeout(this.ttsNextTimer);
      this.ttsNextTimer = null;
    }
    if (this.ttsWatchdogTimer !== null) {
      window.clearTimeout(this.ttsWatchdogTimer);
      this.ttsWatchdogTimer = null;
    }
    if (this.ttsSpeakDelayTimer !== null) {
      window.clearTimeout(this.ttsSpeakDelayTimer);
      this.ttsSpeakDelayTimer = null;
    }
  }

  public cancel(): void {
    this.ttsSeq += 1;
    this.clearAllTimers();
    this.activeUtterance = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public speakCurrentVerse(): void {
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    const wasBusy = Boolean(synth && (synth.speaking || synth.pending));
    this.cancel();

    const seq = this.ttsSeq;
    const ch = this.host.getChapter();
    const curV = this.host.getVerse();
    const verses = GENESIS_CHAPTER_VERSES[ch] || [];
    const item: GenesisVerseItem | undefined = verses[curV - 1];
    if (!item) {
      this.host.cb.onChapterComplete(ch);
      return;
    }

    this.host.setStatus('playing');
    this.host.cb.onTimeProgress(item.s, this.host.getEstimatedDuration(ch));

    if (!synth) return;
    if (!this.preferredZhVoice) this.initNativeVoices();

    const cleanBody = normalizeSpokenText(item.t);
    const spokenText = item.m
      ? ''
      : curV === 1
        ? `创世记第${ch}章。${cleanBody}`
        : cleanBody;

    if (!spokenText) {
      this.advanceNext(seq);
      return;
    }

    const launchUtterance = () => {
      if (seq !== this.ttsSeq) return;
      try {
        synth.resume();
      } catch {
        // ignore
      }

      const rate = this.host.getRate();
      const u = new SpeechSynthesisUtterance(spokenText);
      u.lang = this.preferredZhVoice?.lang || 'zh-CN';
      if (this.preferredZhVoice) u.voice = this.preferredZhVoice;
      u.rate = Math.min(1.6, Math.max(0.82, rate * 0.96));

      const finishOnce = () => {
        if (seq !== this.ttsSeq || this.activeUtterance !== u) return;
        if (this.ttsWatchdogTimer !== null) {
          window.clearTimeout(this.ttsWatchdogTimer);
          this.ttsWatchdogTimer = null;
        }
        this.activeUtterance = null;
        if (this.host.getStatus() !== 'playing' || this.host.getSourceMode() !== 'tts') return;
        this.advanceNext(seq);
      };

      u.onend = finishOnce;
      u.onerror = finishOnce;

      const maxWaitMs = Math.max(5000, Math.round((spokenText.length * 440) / Math.max(0.8, rate)));
      this.ttsWatchdogTimer = window.setTimeout(finishOnce, maxWaitMs);

      this.activeUtterance = u;
      synth.speak(u);
    };

    if (wasBusy) {
      this.ttsSpeakDelayTimer = window.setTimeout(() => {
        this.ttsSpeakDelayTimer = null;
        launchUtterance();
      }, 35);
    } else {
      launchUtterance();
    }
  }

  private advanceNext(seq: number): void {
    if (seq !== this.ttsSeq) return;
    const ch = this.host.getChapter();
    const curV = this.host.getVerse();
    const verses = GENESIS_CHAPTER_VERSES[ch] || [];

    if (this.host.isPictureBookMode()) {
      const mustPause = this.host.cb.shouldPauseAfterVerse
        ? this.host.cb.shouldPauseAfterVerse(ch, curV)
        : false;
      if (mustPause) {
        this.host.setStatus('checkpoint_wait');
        this.host.cb.onWaitingVerseAction?.(ch, curV);
        return;
      }

      if (curV < verses.length) {
        this.ttsNextTimer = window.setTimeout(() => {
          this.ttsNextTimer = null;
          if (seq !== this.ttsSeq || this.host.getStatus() !== 'playing' || this.host.getSourceMode() !== 'tts') return;
          const nextV = this.host.getVerse() + 1;
          this.host.setVerse(nextV);
          const nextItem = verses[nextV - 1];
          if (nextItem) this.host.cb.onVerseChange(ch, nextV, nextItem);
          this.speakCurrentVerse();
        }, 180);
      } else {
        this.host.setStatus('paused');
        this.host.cb.onChapterComplete(ch);
      }
      return;
    }

    const { start: beatStart, end: beatEnd } = this.host.getBeatBounds();
    if (beatEnd !== null) {
      if (curV >= beatEnd) {
        const s = beatStart ?? 1;
        this.host.setStatus('beat_ready');
        this.host.cb.onBeatRangeComplete?.(ch, s, beatEnd);
        return;
      }
      this.ttsNextTimer = window.setTimeout(() => {
        this.ttsNextTimer = null;
        if (seq !== this.ttsSeq || this.host.getStatus() !== 'playing' || this.host.getSourceMode() !== 'tts') return;
        const nextV = this.host.getVerse() + 1;
        this.host.setVerse(nextV);
        const nextItem = verses[nextV - 1];
        if (nextItem) this.host.cb.onVerseChange(ch, nextV, nextItem);
        this.speakCurrentVerse();
      }, 150);
      return;
    }

    if (this.host.getCheckpointTriggeredChapter() !== ch) {
      const shouldPause = this.host.cb.shouldPauseAtCheckpoint(ch, curV);
      if (shouldPause) {
        this.host.setCheckpointTriggeredChapter(ch);
        this.host.pauseForCheckpoint();
        return;
      }
    }

    if (curV < verses.length) {
      const nextV = curV + 1;
      this.host.setVerse(nextV);
      const nextItem = verses[nextV - 1];
      if (nextItem) this.host.cb.onVerseChange(ch, nextV, nextItem);
      this.speakCurrentVerse();
    } else {
      this.host.cb.onChapterComplete(ch);
    }
  }
}
