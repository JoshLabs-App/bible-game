/**
 * QA 发声日志（?qa=1 才开）：提示音名、参数、时间。静音时不记。
 * 统一从 window.__game.getAudioLog() 读。
 */
import type { CueParams } from './cueTypes';

export interface AudioLogEntry {
  /** 序号，从 1 起。 */
  n: number;
  /** 毫秒时间戳（performance.now 或注入的时钟）。 */
  t: number;
  /** 提示音名，或 `ambience:<名>` / `music:<名>` / `narration:<动作>`。 */
  name: string;
  params: CueParams | Record<string, unknown>;
  /** 是否真的送进了音频图：false = 还没被手势解锁、被限速或被名额拒绝。 */
  audible: boolean;
  /** 没发出声的原因。 */
  skipped?: 'locked' | 'rate' | 'full';
}

export class AudioLog {
  private items: AudioLogEntry[] = [];
  private n = 0;

  constructor(private cap = 500) {}

  add(t: number, name: string, params: AudioLogEntry['params'], audible: boolean, skipped?: AudioLogEntry['skipped']): void {
    this.n += 1;
    this.items.push({ n: this.n, t, name, params: { ...params }, audible, ...(skipped ? { skipped } : {}) });
    if (this.items.length > this.cap) this.items.splice(0, this.items.length - this.cap);
  }

  get(): AudioLogEntry[] {
    return this.items.map((e) => ({ ...e, params: { ...e.params } }));
  }

  clear(): void {
    this.items = [];
  }
}

export interface GameQaHost {
  __game?: Record<string, unknown>;
}

/** 把 getAudioLog / clearAudioLog 挂到统一的 window.__game 上（不覆盖已有字段）。 */
export function attachAudioQaHook(
  host: GameQaHost,
  api: { getAudioLog(): AudioLogEntry[]; clearAudioLog(): void },
): void {
  const g = (host.__game ??= {});
  g.getAudioLog = () => api.getAudioLog();
  g.clearAudioLog = () => api.clearAudioLog();
}
