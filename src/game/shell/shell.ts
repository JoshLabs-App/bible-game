/**
 * 外壳引擎：一章 = 章数据（ChapterDef）+ 模板；这里管幕推进、统一输入、镜头、会动的东西、经文出现、台账。
 * 纯逻辑，不碰 DOM 与画布（画布在 engine/shell/renderer.ts，界面在 ui/shell）。
 * 一个幕的流程：play（模板玩）→ 模板 done → between（经文补齐、等玩家点「继续」）→ 下一幕；最后一幕做完 → end（写台账）。
 */
import type { ActDef, ChapterDef, LedgerOut } from '../../data/chapters/types';
import { ShellCamera } from '../../engine/shell/camera';
import type { Herd } from '../../engine/shell/herd';
import { MoverRegistry } from '../../engine/shell/herd';
import { RING_COLORS } from '../../engine/shell/overlays';
import { facingFromWorldDelta } from '../../core/facing';
import type { Mover, MoverView } from '../../engine/shell/mover';
import { Ledger, rootAt, type LedgerMark } from './ledger';
import { regionBounds, resolveAt, resolveSites, type SiteTable } from './sites';
import type { AnyTemplate, Hotspot, ShellCtx, ShellEvent, ShellHint, ShellPhase, ShellPointer, ShellView, TemplateTable } from './types';

export interface ShellOptions {
  def: ChapterDef;
  templates: TemplateTable;
  /** 起始幕（0 起）：之前的幕当作已做完，经文已出现。 */
  startAct?: number;
  seed?: number;
  ledger?: Ledger;
  /** 离散事件（声音等）与触感：界面层接；不传就丢掉。 */
  onEvent?: (e: ShellEvent) => void;
  onVibrate?: (ms: number | number[]) => void;
  /** 中景试看：镜头缩放压到这个数以下（?ground=mid 对比截图用，0 = 不压）。 */
  zoomCap?: number;
}

/** mulberry32：种子确定的随机数。 */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class ShellEngine {
  readonly def: ChapterDef;
  readonly camera: ShellCamera;
  readonly movers = new MoverRegistry();
  readonly ledger: Ledger;
  readonly sites: SiteTable;
  actIndex = 0;
  phase: ShellPhase = 'play';
  time = 0;
  actTime = 0;
  /** 本界面幕（uiAct 相同的连续幕算一幕）已过的时间；做完以后、幕间也继续走（画面动画用）。 */
  groupTime = 0;
  /** 被锁住的镜头被试拖的次数（每进一幕清零；界面提示条据此抖一下）。 */
  lockTries = 0;
  /** 已出现的经文节号（整章累计，严格升序）。 */
  verses: number[] = [];
  /** 当前正按着的指针编号（没有 = null）。 */
  pointer: number | null = null;
  tpl!: AnyTemplate;
  ts: unknown;
  private herds = new Map<string, Herd>();
  private rand: () => number;
  private seed: number;
  private templates: TemplateTable;
  private ctx!: ShellCtx;
  private startAct: number;
  private lastUiAct: number | null = null;
  private onEvent: (e: ShellEvent) => void;
  private onVibrate: (ms: number | number[]) => void;

  constructor(o: ShellOptions) {
    if (o.def.runtime !== 'shell') throw new Error(`第 ${o.def.id} 章不是外壳章（runtime=${o.def.runtime}）`);
    this.def = o.def;
    this.templates = o.templates;
    this.seed = o.seed ?? 1;
    this.rand = rng(this.seed);
    this.ledger = o.ledger ?? new Ledger();
    this.sites = resolveSites(o.def);
    this.onEvent = o.onEvent ?? (() => {});
    this.onVibrate = o.onVibrate ?? (() => {});
    this.camera = new ShellCamera(regionBounds(o.def.region));
    this.camera.zoomCap = o.zoomCap ?? 0;
    this.camera.setViewport(390, 844);
    this.startAct = Math.max(0, Math.min(o.def.acts.length - 1, o.startAct ?? 0));
    this.enterAct(this.startAct);
  }

  get act(): ActDef { return this.def.acts[this.actIndex]!; }
  /** 界面幕号：章数据 uiAct，不写 = 幕序号 + 1。 */
  get uiAct(): number { return this.act.uiAct ?? this.actIndex + 1; }
  view(): MoverView { return { zoom: this.camera.zoom, sprite: this.camera.sprite }; }

  /** 重玩：回到起始幕（深链 ?act= 进来的是那一幕；给了 act 就改回从那一幕起，测试用），经文清空到起始幕之前（台账里的完成记录保留）。 */
  restart(act?: number): void {
    if (act !== undefined) this.startAct = Math.max(0, Math.min(this.def.acts.length - 1, act));
    this.rand = rng(this.seed);
    this.time = 0;
    this.lastUiAct = null;
    this.enterAct(this.startAct);
  }

  private makeCtx(): ShellCtx {
    const self = this;
    return {
      def: this.def,
      get act() { return self.act; },
      camera: this.camera,
      get time() { return self.time; },
      get actTime() { return self.actTime; },
      get groupTime() { return self.groupTime; },
      get verses() { return self.verses; },
      emit: (e) => self.onEvent(e),
      vibrate: (ms) => self.onVibrate(ms),
      lockTry: () => { self.lockTries++; },
      site: (at) => resolveAt(self.sites, at),
      mover: (id) => { const m = self.movers.get(id); if (!m) throw new Error(`本幕没有声明会动的东西 ${id}`); return m; },
      herd: (id) => { const h = self.herds.get(id); if (!h) throw new Error(`本幕没有声明牧群 ${id}`); return h; },
      reveal: (v) => self.reveal(v),
      rand: () => self.rand(),
    };
  }

  private reveal(v: number): void {
    if (!this.act.verses.includes(v)) throw new Error(`经文 ${this.def.id}:${v} 不属于本幕（${this.act.id}）`);
    if (this.verses.includes(v)) return;
    if (this.verses.length && v < this.verses[this.verses.length - 1]!) throw new Error(`经文 ${this.def.id}:${v} 出现次序不对（已有 ${this.verses.join(',')}）`);
    this.verses.push(v);
    this.onEvent({ t: 'verse', n: v });
  }

  private enterAct(i: number): void {
    this.actIndex = i;
    this.phase = 'play';
    this.actTime = 0;
    this.pointer = null;
    this.lockTries = 0;
    // 之前的幕当作已做完：经文已出现
    this.verses = this.def.acts.slice(0, i).flatMap((a) => a.verses);
    const act = this.act;
    const tpl = this.templates[act.template];
    if (!tpl) throw new Error(`模板 ${act.template} 没有登记（第 ${this.def.id} 章幕 ${act.id}）`);
    this.tpl = tpl;
    // 镜头
    const c = resolveAt(this.sites, act.camera.at);
    this.camera.locked = false;
    this.camera.snapTo({ x: c.x, y: c.y, zoom: act.camera.zoom });
    this.camera.locked = !!act.camera.lock;
    // 界面幕换了（或重玩）：画面动画的时钟从头
    const ui = this.uiAct;
    if (ui !== this.lastUiAct) { this.groupTime = 0; this.lastUiAct = ui; this.onEvent({ t: 'act', act: ui }); }
    // 会动的东西：外壳按声明统一创建
    this.movers.clear();
    this.herds.clear();
    const v = this.view();
    for (const [k, s] of act.movers.entries()) {
      const p = resolveAt(this.sites, s.at);
      const f = s.faceToward ? resolveAt(this.sites, s.faceToward) : null;
      const face = s.faceVec ? facingFromWorldDelta(s.faceVec[0], s.faceVec[1]) : f ? facingFromWorldDelta(f.x - p.x, f.y - p.y) : undefined;
      const m = this.movers.spawn(s.id, s.species, p.x, p.y, s.seed ?? k * 1.3, face);
      if (s.ring) m.ring = RING_COLORS[s.ring];
    }
    for (const h of act.herds ?? []) {
      const leader = this.movers.get(h.leader);
      if (!leader) throw new Error(`牧群 ${h.id} 的领头 ${h.leader} 没有在 movers 里声明`);
      this.herds.set(h.id, this.movers.spawnHerd(h.id, leader, h.members, v, h.unit));
    }
    this.ctx = this.makeCtx();
    this.ts = this.tpl.init(this.ctx, act.config);
    this.movers.step(0, v);
  }

  // ---------- 每帧 ----------
  update(dt: number): void {
    if (!(dt >= 0) || !Number.isFinite(dt)) return;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    this.groupTime += dt;
    this.camera.update(dt);
    if (this.phase === 'play') {
      this.actTime += dt;
      this.tpl.update(this.ts, dt, this.ctx);
    }
    this.movers.step(dt, this.view());
    if (this.phase === 'play' && this.tpl.done(this.ts)) this.finishAct();
  }

  private finishAct(): void {
    for (const v of this.act.verses) if (!this.verses.includes(v)) { this.verses.push(v); this.onEvent({ t: 'verse', n: v }); }
    this.pointer = null;
    if (this.actIndex === this.def.acts.length - 1) {
      this.phase = 'end';
      this.ledger.complete(this.def.id, this.marks(), Date.now(), this.def.region);
    } else this.phase = 'between';
  }

  private marks(): LedgerMark[] {
    const sites = this.def.sites;
    // at / to 是本章自己声明的「站点 + 偏移」时，另存折回根站点的写法（ref / toRef），别的章画到地图上要用
    return this.def.ledger.map((l: LedgerOut): LedgerMark => {
      const r = rootAt(sites, l.at), tr = l.to ? rootAt(sites, { site: l.to }) : null;
      return {
        kind: l.kind, at: l.at, ...(l.to ? { to: l.to } : {}), ...(l.tag ? { tag: l.tag } : {}), ...(l.name ? { name: l.name } : {}),
        ...(r.site !== l.at.site ? { ref: r } : {}), ...(tr && l.to && tr.site !== l.to ? { toRef: tr } : {}),
      };
    });
  }

  /** 点「继续」或「再玩一次」。 */
  action(): void {
    if (this.phase === 'between') this.enterAct(this.actIndex + 1);
    else if (this.phase === 'end') this.restart();
  }

  // ---------- 输入 ----------
  /** 统一输入入口：画布内屏幕坐标。一次只认一根手指，其余丢弃；抬起 / 取消一律放掉。 */
  pointerEvent(kind: ShellPointer['kind'], id: number, sx: number, sy: number): void {
    if (this.phase !== 'play') { if (kind === 'up' || kind === 'cancel') { if (this.pointer === id) this.pointer = null; } return; }
    if (kind === 'down') { if (this.pointer !== null) return; this.pointer = id; }
    else if (this.pointer !== id) return;
    const w = this.camera.toWorld(sx, sy);
    this.tpl.pointer(this.ts, { kind, id, sx, sy, wx: w.x, wy: w.y }, this.ctx);
    if (kind === 'up' || kind === 'cancel') this.pointer = null;
  }

  hotspots(): Hotspot[] { return this.phase === 'play' ? this.tpl.hotspots(this.ts, this.ctx) : []; }
  moverList(): readonly Mover[] { return this.movers.all(); }
  ctxForDraw(): ShellCtx { return this.ctx; }
  templateState(): unknown { return this.ts; }

  getView(): ShellView {
    const a = this.act;
    const ui = this.uiAct;
    // 经文卡：同一界面幕里已出现的节号（第 13 章的幕 5 分成几个模板幕，卡里一直累计）
    const group = a.uiAct !== undefined ? this.def.acts.slice(0, this.actIndex + 1).filter((x) => x.uiAct === a.uiAct) : [a];
    let verses = this.verses.filter((v) => group.some((x) => x.verses.includes(v)));
    if (a.cardFresh && !a.verses.some((v) => this.verses.includes(v))) verses = [];
    let hint: ShellHint | null;
    if (this.phase === 'play') hint = this.tpl.hint ? this.tpl.hint(this.ts, this.ctx) : { text: a.hint.start, button: null, chips: null, tone: 'normal' };
    else if (this.phase === 'between') hint = { text: a.hint.done ?? '', button: '继续', chips: null, tone: 'normal' };
    else hint = null;
    return {
      chapter: this.def.id, title: this.def.title, actIndex: this.actIndex, actCount: this.def.acts.length, actTitle: a.title,
      phase: this.phase, hint,
      button: this.phase === 'between' ? 'next' : this.phase === 'end' ? 'again' : null,
      verses, uiAct: ui, verseRange: this.def.verseRange, lockTries: this.lockTries,
    };
  }
}
