/**
 * 脚步节拍：步频由「走过的距离」驱动，不由定时器驱动——停下就不响，快走更密。
 * 纯逻辑，Node 里可测。
 */
import { clamp01 } from './rng';

export interface StepEvent {
  /** 左右脚交替 0 / 1。 */
  foot: 0 | 1;
  /** 这一步的音量强度 0–1（随速度）。 */
  strength: number;
}

export class StrideAccumulator {
  private acc = 0;
  private foot: 0 | 1 = 0;

  /** @param stride 一步的距离（和 advance 用同一单位，如地图像素或米）。 */
  constructor(public stride: number) {}

  /**
   * 前进 distance，返回这一段里应该响的脚步。
   * @param speed01 当前速度 0–1（慢走 0.3、跑 1），决定音量。
   * 单次最多返回 4 步，防止一次大位移（切回前台、传送）刷出一串。
   */
  advance(distance: number, speed01: number): StepEvent[] {
    if (!(distance > 0) || !(this.stride > 0)) return [];
    this.acc += distance;
    const out: StepEvent[] = [];
    while (this.acc >= this.stride && out.length < 4) {
      this.acc -= this.stride;
      out.push({ foot: this.foot, strength: clamp01(0.25 + 0.75 * clamp01(speed01)) });
      this.foot = this.foot === 0 ? 1 : 0;
    }
    if (this.acc >= this.stride) this.acc %= this.stride;
    return out;
  }

  reset(): void {
    this.acc = 0;
  }
}
