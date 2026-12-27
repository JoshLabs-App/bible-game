/**
 * 外壳画布：地面（有真实区域就画区域地面，没有就令牌色底板 + 网格）→ 模板底层（路迹、虚线、园子）→ 按 y 排序的布景与会动的东西 →
 * 模板中层（雾 / 亮区）→ 地名 → 模板叠层（标记、环、尘沙）。画法取自第 13 章样板（B0-5b 迁移，视觉不改）。
 * ?qa=1 时每帧记「真正画出去」的东西（ShellSpriteBank），drawn() 取最近一帧。
 */
import { overlayItems } from '../../game/shell/ledgerView';
import { hasRegionMap, resolveAt } from '../../game/shell/sites';
import type { ShellEngine } from '../../game/shell/shell';
import type { DrawLayer } from '../../game/shell/types';
import type { PropSpec } from '../../data/chapters/types';
import { type CameraGoal } from './camera';
import { type GroundMode, ShellGround } from './ground';
import { LedgerLayer } from './ledgerLayer';
import { drawMover } from './moverDraw';
import { drawLabel, drawTrails } from './overlays';
import { ShellSpriteBank, type StaticKey } from './spriteBank';

interface Item { y: number; draw: () => void }

export class ShellRenderer {
  readonly bank = new ShellSpriteBank();
  private ground: ShellGround | null;
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private cssCache = new Map<string, string>();
  /** 带 attach 的布景（跟着某个会动的东西走）升起的程度 0..1，按布景序号记。 */
  private up = new Map<number, number>();
  private lastRenderTime = -1;
  /** 台账叠层：别的章留在地图上的东西，画在地面之上、人和牲畜之下。 */
  readonly ledgerLayer: LedgerLayer;
  /** ?qa=1：最近一帧的画层次序（QA 断言「台账在人下面」用）。 */
  layerOrder: string[] = [];

  constructor(private canvas: HTMLCanvasElement, private engine: ShellEngine, groundMode: GroundMode = 'near') {
    const g = canvas.getContext('2d');
    if (!g) throw new Error('画布不可用');
    this.ctx = g;
    this.ground = hasRegionMap(engine.def.region) ? new ShellGround(engine.camera.bounds, groundMode, engine.def.region) : null;
    if (engine.def.props?.length || this.ground) { this.bank.ensureLoaded(); this.bank.scheduleLate(); }
    this.ledgerLayer = new LedgerLayer(this.bank, this.token);
    this.reloadLedger(false);
  }

  /** 重读账本并换算留痕（页面启动时一次；QA 剧本改了账本后可再调；坏数据当没有，不抛错）。 */
  reloadLedger(fromStore = true): void {
    try {
      if (fromStore) this.engine.ledger.load();
      this.ledgerLayer.setItems(overlayItems(this.engine.ledger, this.engine.def, this.engine.sites));
    } catch { this.ledgerLayer.setItems([]); }
  }

  /** 取主题令牌色（CSS 变量），带缓存。 */
  token = (name: string): string => {
    let v = this.cssCache.get(name);
    if (v === undefined) { v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); this.cssCache.set(name, v); }
    return v;
  };

  resize(): void {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.bank.dpr = this.dpr;
    this.engine.camera.setViewport(w, h);
  }

  drawn() { return this.bank.drawn(); }
  renderNow(): void { this.render(); }

  // ---------- 地面（QA 与「地面没好游戏时钟不走」用；没有真实区域的章恒为就绪） ----------
  groundBiome(wx: number, wy: number): { water: number; grass: number; rock: number } | null { return this.ground ? this.ground.ground.biomeAtWorld(wx, wy) : null; }
  groundRect(): { x0: number; y0: number; x1: number; y1: number } | null { return this.ground ? this.ground.ground.worldRect() : null; }
  groundReady(): boolean { return this.ground ? this.ground.ground.ready() : true; }
  groundRevealed(): number { return this.ground ? this.ground.revealed() : 1; }
  groundChunks(): number { return this.ground ? this.ground.chunkCount() : 0; }
  groundWarm(goals: readonly CameraGoal[]): boolean { return this.ground ? this.ground.prewarmSettled(goals) : true; }

  render(): void {
    const e = this.engine, cam = e.camera, ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    const gt = e.groupTime;
    if (this.bank.qa) this.bank.frameStart(gt, { x: cam.x, y: cam.y, zoom: cam.zoom, ax: cam.anchorX, ay: cam.anchorY, vw: cam.vw, vh: cam.vh });
    if (this.ground) this.ground.draw(ctx, cam, e.tpl.prewarm ? e.tpl.prewarm(e.templateState(), e.ctxForDraw()) : []);
    else {
      ctx.fillStyle = this.token('--ch33-night-bg');
      ctx.fillRect(0, 0, cam.vw, cam.vh);
      this.drawGrid();
    }
    // 开场地面淡入时，人物景物一起淡入（不会先冒出来站在一片底色上）
    const fadeIn = this.ground ? this.ground.revealed() : 1;
    if (fadeIn < 1) { ctx.save(); ctx.globalAlpha = fadeIn; }
    const layer: DrawLayer = { ctx, cam, time: gt, token: this.token };
    const sctx = e.ctxForDraw();
    const qaOrder = this.bank.qa ? (this.layerOrder = ['ground']) : null;
    // 台账留痕：地面之上、一切布景和人之下
    this.ledgerLayer.draw(ctx, cam, this.dpr);
    qaOrder?.push('ledger');
    // 前面幕走完的路迹（静态），再是模板自己的底层
    drawTrails(ctx, cam, this.staticTrails());
    e.tpl.drawUnder?.(e.templateState(), layer, sctx);
    qaOrder?.push('trails', 'under');
    this.drawItems(ctx, e, gt);
    qaOrder?.push('items');
    e.tpl.drawMid?.(e.templateState(), layer, sctx);
    this.drawLabels(ctx, e);
    e.tpl.draw(e.templateState(), layer, sctx);
    if (fadeIn < 1) ctx.restore();
    if (this.bank.qa) this.bank.frameEnd();
  }

  private staticTrails() {
    const e = this.engine;
    return (e.act.trails ?? []).map((t) => {
      const pts = t.route.map((id) => { const p = resolveAt(e.sites, id); return [p.x, p.y] as const; });
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
      return { pts, len, kind: t.kind };
    });
  }

  /**
   * 精灵大小随镜头档位变（和主沙盘一样：近景大、拉远小，夹在 46–76 像素的人物范围内）。
   * 布景、牧群这类「图标簇」的相对摆位用屏幕像素 × 精灵比例，拉远时不会糊成一团；人物和行走路线用真实世界坐标。
   */
  private drawItems(ctx: CanvasRenderingContext2D, e: ShellEngine, time: number): void {
    const cam = e.camera, ss = cam.sprite;
    if (e.actIndex >= 1) this.bank.warmLate();
    for (const m of e.moverList()) this.bank.ensureFor(m.species);
    const items: Item[] = [];
    const b = this.bank;
    const dt = this.lastRenderTime < 0 ? 0 : Math.max(0, Math.min(0.1, e.time - this.lastRenderTime));
    this.lastRenderTime = e.time;
    (e.def.props ?? []).forEach((p: PropSpec, i) => {
      let wx: number, wy: number, ox = p.ox ?? 0, oy = p.oy ?? 0, h = p.h, alpha = 1;
      if (p.attach) {
        const m = e.movers.get(p.attach.mover);
        if (!m) return;
        // 它站住时升起、走动时落下
        const cur = this.up.get(i) ?? 1;
        const up = cur + ((m.moving ? 0 : 1) - cur) * Math.min(1, dt * 3);
        this.up.set(i, up);
        if (up <= 0.02) return;
        wx = m.x; wy = m.y; h = p.h * (0.6 + 0.4 * up); alpha = up;
      } else {
        const base = resolveAt(e.sites, p.at!);
        wx = base.x; wy = base.y;
        if (p.spread) {
          const cap = (v: number, mx: number) => Math.max(-mx, Math.min(mx, v));
          wx += cap((ox * ss) / cam.zoom, p.spread.x); wy += cap((oy * ss) / cam.zoom, p.spread.y);
          ox = 0; oy = 0;
        }
      }
      const key = p.sprite as StaticKey;
      items.push({ y: wy + oy / Math.max(cam.zoom, 0.05), draw: () => {
        const q = cam.toScreen(wx, wy);
        const x = q.x + ox * ss, y = q.y + oy * ss;
        if (alpha < 1) { ctx.save(); ctx.globalAlpha = alpha; }
        b.drawStatic(ctx, key, x, y, h * ss, !!p.flip);
        if (alpha < 1) ctx.restore();
      } });
    });
    // 会动的东西一律从 Mover 取朝向、步态，按 y 排序；选行选帧的规则在 src/core/facing.ts
    for (const m of e.moverList()) items.push({ y: m.y, draw: () => drawMover(ctx, b, cam, m, time) });
    items.sort((a, c) => a.y - c.y);
    for (const it of items) it.draw();
  }

  private drawLabels(ctx: CanvasRenderingContext2D, e: ShellEngine): void {
    const cam = e.camera;
    for (const l of e.def.labels ?? []) {
      if (l.minZoom !== undefined && cam.zoom / cam.viewScale < l.minZoom) continue;
      const p = resolveAt(e.sites, l.at);
      drawLabel(ctx, cam, l.text, p.x, p.y, l.oy ?? 0);
    }
  }

  /** 平地的参照网格（每 100 章节单位一条线），让镜头移动看得见。 */
  private drawGrid(): void {
    const cam = this.engine.camera, ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = this.token('--ch33-gold-line');
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    const a = cam.toWorld(0, 0), b = cam.toWorld(cam.vw, cam.vh);
    const step = 100;
    ctx.beginPath();
    for (let x = Math.ceil(a.x / step) * step; x < b.x; x += step) { const p = cam.toScreen(x, a.y); ctx.moveTo(p.x, 0); ctx.lineTo(p.x, cam.vh); }
    for (let y = Math.ceil(a.y / step) * step; y < b.y; y += step) { const p = cam.toScreen(a.x, y); ctx.moveTo(0, p.y); ctx.lineTo(cam.vw, p.y); }
    ctx.stroke();
    ctx.restore();
  }
}
