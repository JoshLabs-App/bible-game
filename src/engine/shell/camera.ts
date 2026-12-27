/**
 * 外壳镜头：可平移、可整体锁定、带限位、能电影式滑动。由 src/engine/ch13/ch13Camera.ts 泛化而来：
 * 限位（bounds）由章的区域给，不再写死第 13 章；屏幕 = (世界 − 镜头中心) × 缩放 + 锚点，锚点在顶栏与底部操作区之间的可见区中央。
 */
export interface CameraBounds { x0: number; y0: number; x1: number; y1: number }
export interface CameraGoal { x: number; y: number; zoom: number }

export class ShellCamera {
  x = 0;
  y = 0;
  zoom = 0.7;
  /** 锁定：玩家的拖动不动镜头。 */
  locked = false;
  vw = 390;
  vh = 844;
  insetTop = 72;
  insetBottom = 236;
  /** 大屏放大系数：手机竖屏为 1。 */
  viewScale = 1;
  private goal: CameraGoal | null = null;
  private goalRate = 3.2;
  /** 中景试看：把镜头缩放压到这个数以下（只给 ?ground=mid 对比截图用，0 = 不压）。 */
  zoomCap = 0;

  constructor(public bounds: CameraBounds) {}

  setViewport(w: number, h: number): void {
    this.vw = w;
    this.vh = h;
    this.insetBottom = Math.min(236, Math.round(h * 0.28));
    const vs = Math.max(1, Math.min(2, Math.min(w / 390, h / 520)));
    if (Math.abs(vs - this.viewScale) > 1e-6) {
      const r = vs / this.viewScale;
      this.zoom *= r;
      if (this.goal) this.goal = { ...this.goal, zoom: this.goal.zoom * r };
      this.viewScale = vs;
    }
    this.clamp();
  }

  /** 精灵大小比例：近景大、拉远小，桌面大屏再乘放大系数（同 Ch13Camera）。 */
  get sprite(): number {
    return (0.46 + 0.3 * Math.max(0, Math.min(1, this.zoom / this.viewScale / 0.7))) * this.viewScale;
  }
  get anchorX(): number { return this.vw / 2; }
  get anchorY(): number { return this.insetTop + (this.vh - this.insetTop - this.insetBottom) / 2; }

  toScreen(wx: number, wy: number): { x: number; y: number } {
    return { x: (wx - this.x) * this.zoom + this.anchorX, y: (wy - this.y) * this.zoom + this.anchorY };
  }
  toWorld(sx: number, sy: number): { x: number; y: number } {
    return { x: (sx - this.anchorX) / this.zoom + this.x, y: (sy - this.anchorY) / this.zoom + this.y };
  }

  /** 玩家拖动（抓地图式）。锁定时没有任何反应，返回 false。 */
  panByScreen(dx: number, dy: number): boolean {
    if (this.locked) return false;
    this.goal = null;
    this.x -= dx / this.zoom;
    this.y -= dy / this.zoom;
    this.clamp();
    return true;
  }

  glideTo(goal: CameraGoal, rate = 3.2): void {
    this.goal = { ...goal, zoom: Math.max(this.capZoom(goal.zoom) * this.viewScale, this.minZoom) };
    this.goalRate = rate;
  }
  snapTo(goal: CameraGoal): void {
    this.x = goal.x; this.y = goal.y; this.zoom = Math.max(this.capZoom(goal.zoom) * this.viewScale, this.minZoom);
    this.goal = null;
    this.clamp();
  }
  private capZoom(z: number): number { return this.zoomCap > 0 ? Math.min(z, this.zoomCap) : z; }

  get gliding(): boolean { return this.goal !== null; }

  update(dt: number): void {
    if (!this.goal) return;
    if (this.goal.zoom < this.minZoom) this.goal.zoom = this.minZoom;
    const k = 1 - Math.exp(-this.goalRate * dt);
    this.x += (this.goal.x - this.x) * k;
    this.y += (this.goal.y - this.y) * k;
    this.zoom += (this.goal.zoom - this.zoom) * k;
    if (Math.abs(this.goal.x - this.x) < 0.3 && Math.abs(this.goal.y - this.y) < 0.3 && Math.abs(this.goal.zoom - this.zoom) < 0.002) {
      this.x = this.goal.x; this.y = this.goal.y; this.zoom = this.goal.zoom;
      this.goal = null;
    }
    this.clamp();
  }

  /** 最小缩放：再小，屏幕就比限位矩形还大，会露出没有地貌的边。 */
  get minZoom(): number {
    const B = this.bounds;
    return Math.max(this.vw / (B.x1 - B.x0), this.vh / (B.y1 - B.y0)) * 1.004;
  }

  /** QA：屏幕四角对应的世界点是否都在限位里；overshoot = 越界的屏幕像素量。 */
  coverage(): { ok: boolean; overshoot: number } {
    const B = this.bounds;
    let over = 0;
    for (const [sx, sy] of [[0, 0], [this.vw, 0], [0, this.vh], [this.vw, this.vh]] as const) {
      const w = this.toWorld(sx, sy);
      over = Math.max(over, (B.x0 - w.x) * this.zoom, (w.x - B.x1) * this.zoom, (B.y0 - w.y) * this.zoom, (w.y - B.y1) * this.zoom);
    }
    return { ok: over <= 0.5, overshoot: Math.max(0, over) };
  }

  /** 把一个世界矩形整个框进可见区（四周留 10%），返回「设计缩放」的镜头目标（glideTo 会再乘放大系数）。 */
  fitGoal(x0: number, y0: number, x1: number, y1: number): CameraGoal {
    const usableH = this.vh - this.insetTop - this.insetBottom;
    const z = Math.min((this.vw * 0.9) / Math.max(1, x1 - x0), (usableH * 0.9) / Math.max(1, y1 - y0));
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, zoom: z / this.viewScale };
  }

  /** 镜头中心现在能到的范围（按本机屏宽屏高、当前缩放）：超宽屏上可能根本到不了很远的地方。 */
  range(): { x0: number; x1: number; y0: number; y1: number } {
    const B = this.bounds;
    const left = this.anchorX / this.zoom, right = (this.vw - this.anchorX) / this.zoom;
    const up = this.anchorY / this.zoom, down = (this.vh - this.anchorY) / this.zoom;
    return { x0: B.x0 + left, x1: B.x1 - right, y0: B.y0 + up, y1: B.y1 - down };
  }

  clamp(): void {
    const B = this.bounds;
    if (this.zoom < this.minZoom) this.zoom = this.minZoom;
    const left = this.anchorX / this.zoom, right = (this.vw - this.anchorX) / this.zoom;
    const up = this.anchorY / this.zoom, down = (this.vh - this.anchorY) / this.zoom;
    const fit = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
    this.x = fit(this.x, B.x0 + left, B.x1 - right);
    this.y = fit(this.y, B.y0 + up, B.y1 - down);
  }
}
