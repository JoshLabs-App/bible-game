/**
 * 总线末端：压缩器 + 软限幅。任何输入都被压在 -1 dBFS（0.891）以下。
 * GameAudio 与离线试听共用同一份，所以试听测到的峰值就是线上的峰值。
 */
export const PEAK_CEILING = 0.891; // -1 dBFS

export function createMasterChain(ctx: BaseAudioContext, dest: AudioNode = ctx.destination): AudioNode {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.knee.value = 6;
  comp.ratio.value = 12;
  comp.attack.value = 0.003;
  comp.release.value = 0.15;
  const shaper = ctx.createWaveShaper();
  const n = 2048;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = PEAK_CEILING * Math.tanh(x / PEAK_CEILING);
  }
  shaper.curve = curve;
  shaper.oversample = '2x';
  comp.connect(shaper);
  shaper.connect(dest);
  return comp;
}
