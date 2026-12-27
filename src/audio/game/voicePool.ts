/**
 * 同时发声数封顶与连点限速（纯逻辑，时间由调用方传入，Node 里可测）。
 * 持续型提示音（drag_tension）也占一个名额，直到 release。
 */

export interface VoiceSlot {
  id: number;
  name: string;
  priority: number;
  start: number;
  /** 预计结束时间（秒）；持续型为 Infinity。 */
  end: number;
}

export type AcquireResult =
  | { ok: true; id: number; stolen: VoiceSlot | null }
  | { ok: false; reason: 'full' };

export class VoicePool {
  private slots: VoiceSlot[] = [];
  private nextId = 1;

  constructor(public readonly max = 8) {}

  /** 清掉已到期的名额。 */
  prune(now: number): void {
    this.slots = this.slots.filter((s) => s.end > now);
  }

  active(now: number): number {
    this.prune(now);
    return this.slots.length;
  }

  /**
   * 申请名额。满了就挤掉「优先级最低、最早开始」的那个，但只挤优先级不高于新来的；
   * 挤不掉就拒绝新来的。
   */
  acquire(now: number, name: string, priority: number, duration: number): AcquireResult {
    this.prune(now);
    let stolen: VoiceSlot | null = null;
    if (this.slots.length >= this.max) {
      let victim: VoiceSlot | null = null;
      for (const s of this.slots) {
        if (!victim || s.priority < victim.priority || (s.priority === victim.priority && s.start < victim.start)) victim = s;
      }
      if (!victim || victim.priority > priority) return { ok: false, reason: 'full' };
      this.slots = this.slots.filter((s) => s.id !== victim!.id);
      stolen = victim;
    }
    const id = this.nextId++;
    this.slots.push({ id, name, priority, start: now, end: now + duration });
    return { ok: true, id, stolen };
  }

  /** 声音建好后回填真实结束时间。 */
  setEnd(id: number, end: number): void {
    const s = this.slots.find((x) => x.id === id);
    if (s) s.end = end;
  }

  release(id: number): void {
    this.slots = this.slots.filter((s) => s.id !== id);
  }

  clear(): void {
    this.slots = [];
  }
}

/** 同名提示音最小间隔。 */
export class RateGate {
  private last = new Map<string, number>();

  allow(name: string, now: number, minGap: number): boolean {
    const t = this.last.get(name);
    if (t !== undefined && now - t < minGap) return false;
    this.last.set(name, now);
    return true;
  }

  reset(): void {
    this.last.clear();
  }
}
