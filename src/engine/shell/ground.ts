/**
 * 外壳的区域地面（由第 13 章样板的地面泛化，B0-5b）：主沙盘同款程序化瓦片（见 ../ground/regionGround.ts），画在区域裁片上；
 * 章节坐标（原点 = 区域原点站点）换算成主沙盘世界像素靠 chapterMap.regionOrigin（canaan = 伯特利、egypt = 歌珊，REGION-1a 起按区域给原点）。
 */
import { regionOrigin } from '../../data/chapterMap';
import type { RegionId } from '../../data/chapters/types';
import { REAL_REGIONS, type RealRegionId } from '../../data/regions';
import { RegionGround, type GroundView } from '../ground/regionGround';
import { type CameraBounds, type CameraGoal, ShellCamera } from './camera';

export type GroundMode = 'near' | 'mid';

/** 地面淡入时长（毫秒）。 */
const REVEAL_MS = 350;
/** 瓦片缓存超过这个数就不再预热（总上限 84，留出余量给眼前的画面）。 */
const PREWARM_CACHE_CAP = 70;
/** 开场等瓦片合成的最长时间（毫秒，从贴图就绪算起）：超了就边补边画，不再等（保险，免得极端屏幕上一直不显示）。 */
const REVEAL_MAX_WAIT_MS = 2500;
const REVEAL_FAILSAFE_MS = 8000;

/**
 * 第 13 章的地面：主沙盘同款程序化手绘地面（regionGround.ts），画在迦南区域裁片上。
 * near = 近景手绘草地（全不透明，拉远到 0.16 以下只轻轻透出底图裁片）；
 * mid = 主沙盘原规则（0.085→0.16 淡入，更远处是卫星质感的底图裁片），配合 ShellCamera.zoomCap 做对比截图。
 */
export class ShellGround {
  readonly ground: RegionGround;
  private readonly origin: { wx: number; wy: number };
  /** 第一次「可见瓦片全部合成好」的时刻（毫秒）；在这之前地面不画（只有底色），到了再淡入，免得开场露出粗糙的低清块。 */
  private revealAt = -1;
  private readyAt = -1;
  private readonly scratch: ShellCamera;
  private warmIdx = 0;
  private warmFor: readonly CameraGoal[] | null = null;
  private warmBlocked = false;

  /** region = 章所在的真实区域（默认迦南，和第 13 章原来一致）。 */
  constructor(bounds: CameraBounds, private mode: GroundMode = 'near', region: RegionId = 'canaan') {
    if (!(region in REAL_REGIONS)) throw new Error(`区域 ${region} 没有真实地图，不能画区域地面`);
    const r = REAL_REGIONS[region as RealRegionId];
    this.ground = new RegionGround(r.px, r.url, r.fieldUrl);
    this.origin = regionOrigin(region as RealRegionId);
    this.scratch = new ShellCamera(bounds);
  }

  /** 屏幕左上角对应的主沙盘世界坐标。 */
  view(cam: ShellCamera): GroundView {
    return {
      wx0: this.origin.wx + cam.x - cam.anchorX / cam.zoom,
      wy0: this.origin.wy + cam.y - cam.anchorY / cam.zoom,
      zoom: cam.zoom, w: cam.vw, h: cam.vh,
    };
  }

  /** 缓存里的瓦片数（QA 用）。 */
  chunkCount(): number { return this.ground.cachedChunks(); }

  /** 地面淡入的进度 0..1（QA 用）。 */
  revealed(): number {
    // 保险：页面打开 8 秒了地面还没好（图片没取回之类），不再让人物景物一直透明
    if (this.revealAt < 0) return performance.now() > REVEAL_FAILSAFE_MS ? 1 : 0;
    return Math.min(1, (performance.now() - this.revealAt) / REVEAL_MS);
  }

  draw(ctx: CanvasRenderingContext2D, cam: ShellCamera, goals: readonly CameraGoal[] = []): void {
    ctx.fillStyle = 'rgb(122, 112, 84)';
    ctx.fillRect(0, 0, cam.vw, cam.vh);
    if (!this.ground.ready()) return;
    const v = this.view(cam);
    const zm = cam.zoom / cam.viewScale;
    const main = RegionGround.mainOpacity(zm);
    const opacity = this.mode === 'near' ? 0.6 + 0.4 * main : main;
    const stable = this.revealAt >= 0;
    // 开场：先把首屏可见的瓦片全部合成好（逐帧切片），好了才显示并淡入
    const fade = stable ? this.revealed() : 0;
    if (fade > 0) {
      if (opacity < 1) this.ground.drawBase(ctx, v, fade);
      this.ground.draw(ctx, v, opacity * fade);
    } else {
      // 只算不画
      const now = performance.now();
      if (this.readyAt < 0) this.readyAt = now;
      if (this.ground.warm(v) || now - this.readyAt > REVEAL_MAX_WAIT_MS) this.revealAt = now;
    }
    if (this.revealed() >= 1 && goals.length > 0) this.prewarm(cam, goals);
  }

  /**
   * 空闲时把「下一幕」镜头会用到的瓦片逐块预热（每帧最多一块的时间预算），到那一幕不再露出低清垫底块。
   * 只预热下一幕的落点：一个视图在大屏上要 30 多块（每块 1 MB），缓存总共才 84 块，贪多会把眼前的挤掉；缓存快满了就停。
   */
  private prewarm(cam: ShellCamera, goals: readonly CameraGoal[]): void {
    if (goals !== this.warmFor) { this.warmFor = goals; this.warmIdx = 0; this.warmBlocked = false; }
    if (this.warmIdx >= goals.length || this.warmBlocked) return;
    if (this.ground.cachedChunks() > PREWARM_CACHE_CAP) { this.warmBlocked = true; return; }
    const cur = this.scratch;
    cur.setViewport(cam.vw, cam.vh);
    cur.zoomCap = cam.zoomCap;
    cur.snapTo(goals[this.warmIdx]);
    if (this.ground.warm(this.view(cur))) this.warmIdx++;
  }

  /** 这一幕要预热的落点是否处理完了（预热完，或缓存吃紧停了；没有落点也算完）。QA 用。 */
  prewarmSettled(goals: readonly CameraGoal[]): boolean {
    return goals.length === 0 || (goals === this.warmFor && (this.warmIdx >= goals.length || this.warmBlocked));
  }
}
