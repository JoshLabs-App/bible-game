import type { Ch33ActId, Ch33GameState, ParticleFx } from '../../game/ch33/ch33Types';
import { paintCrossroadsScene, paintEpilogueScene, paintPaceScene } from './ch33JourneyPainters';
import { paintBlessingScene, paintBowsScene, paintDawnScene, paintRanksScene } from './ch33ScenePainters';
import { Ch33SpriteBank, type CanvasHotspot } from './ch33SpriteLoader';

export class Ch33CanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sprites: Ch33SpriteBank;
  private cssW = 390;
  private cssH = 844;
  private dpr = 1.5;
  private offsetLeft = 0;
  private offsetTop = 0;
  private lastAct: Ch33ActId | null = null;
  public hotspots: CanvasHotspot[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.sprites = new Ch33SpriteBank();
    this.updateViewportMetrics();
    window.addEventListener('resize', this.handleResize, { passive: true });
    window.addEventListener('orientationchange', this.handleResize, { passive: true });
  }

  private handleResize = (): void => {
    this.updateViewportMetrics();
  };

  /** 仅在初始化和窗口尺寸变更时读取几何尺寸，彻底消除 60FPS 同步回流卡顿 */
  public updateViewportMetrics(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.offsetLeft = rect.left;
    this.offsetTop = rect.top;
    this.cssW = Math.max(1, Math.round(rect.width || window.innerWidth));
    this.cssH = Math.max(1, Math.round(rect.height || window.innerHeight));
    // 手机竖屏限制 DPR ≤ 1.5：肉眼依旧锐利，GPU 像素填充量立降 44%，彻底稳住 60FPS
    const rawDpr = window.devicePixelRatio || 1;
    this.dpr = this.cssW <= 540 ? Math.min(1.5, Math.max(1, rawDpr)) : Math.min(2, Math.max(1, rawDpr));
    const bw = Math.round(this.cssW * this.dpr);
    const bh = Math.round(this.cssH * this.dpr);
    if (this.canvas.width !== bw || this.canvas.height !== bh) {
      this.canvas.width = bw;
      this.canvas.height = bh;
    }
  }

  public hitTest(clientX: number, clientY: number): CanvasHotspot | null {
    const x = clientX - this.offsetLeft;
    const y = clientY - this.offsetTop;
    for (let i = this.hotspots.length - 1; i >= 0; i--) {
      const h = this.hotspots[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        return h;
      }
    }
    return null;
  }

  public render(s: Ch33GameState): void {
    if (this.lastAct !== s.act) {
      this.lastAct = s.act;
      this.sprites.ensureActLoaded(s.act);
    }

    const w = this.cssW;
    const h = this.cssH;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'medium';

    const hasShake = s.shakeTime > 0;
    if (hasShake) {
      ctx.save();
      const mag = s.shakePower * Math.min(1, s.shakeTime * 5);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    let spots: CanvasHotspot[] = [];
    if (s.act === 'dawn') {
      spots = paintDawnScene(ctx, this.sprites, s, w, h);
    } else if (s.act === 'ranks') {
      spots = paintRanksScene(ctx, this.sprites, s, w, h);
    } else if (s.act === 'bows') {
      spots = paintBowsScene(ctx, this.sprites, s, w, h);
    } else if (s.act === 'blessing') {
      spots = paintBlessingScene(ctx, this.sprites, s, w, h);
    } else if (s.act === 'pace') {
      spots = paintPaceScene(ctx, this.sprites, s, w, h);
    } else if (s.act === 'crossroads') {
      spots = paintCrossroadsScene(ctx, this.sprites, s, w, h);
    } else {
      spots = paintEpilogueScene(ctx, this.sprites, s, w, h);
    }
    this.hotspots = spots;

    this.renderParticles(ctx, s.particles, w, h);
    if (hasShake) ctx.restore();
  }

  private renderParticles(ctx: CanvasRenderingContext2D, particles: ParticleFx[], w: number, h: number): void {
    if (particles.length === 0) return;
    for (const p of particles) {
      const alpha = Math.max(0, Math.min(1, p.life / Math.max(0.01, p.maxLife)));
      const px = p.x * w;
      const py = p.y * h;
      if (p.kind === 'gold') {
        ctx.fillStyle = `rgba(247, 217, 150, ${alpha})`;
      } else if (p.kind === 'shatter') {
        ctx.fillStyle = `rgba(253, 216, 130, ${alpha})`;
      } else if (p.kind === 'water') {
        ctx.fillStyle = `rgba(186, 230, 253, ${alpha * 0.85})`;
      } else if (p.kind === 'ember') {
        ctx.fillStyle = `rgba(251, 146, 60, ${alpha})`;
      } else {
        ctx.fillStyle = `rgba(220, 198, 162, ${alpha * 0.65})`;
      }
      ctx.beginPath();
      ctx.arc(px, py, p.size * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
