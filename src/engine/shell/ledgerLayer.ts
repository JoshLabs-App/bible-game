/**
 * 台账叠层（B0-6a）：别的章留在地图上的路、坛、井、石柱、坟，画在地面之上、人和牲畜之下（所有外壳章的所有幕都有）。
 * 画什么图、画多高：一律查下面的登记表 LEDGER_LOOKS（SHELL-3a，同一种东西只有一张表）；有这种留痕才去取图；路不用精灵，用令牌色矢量；图还没取回来时先画简化轮廓。
 * 性能：整层一次预画到离屏画布，镜头（位置 / 缩放 / 视口）没变就只贴图，变了才重画；每次重画只画屏幕范围内的留痕。
 * 缩放小了会糊成一团，所以分三档（z = 镜头缩放 ÷ 屏幕放大系数，手机竖屏 = 镜头缩放本身）：
 *   z ≥ ICON_MIN_ZOOM：图标 + 路；DOT_MIN_ZOOM ≤ z < ICON_MIN_ZOOM：同一格（DOT_CELL 屏幕像素）里的合并成一个点，路变细线；z < DOT_MIN_ZOOM：不画。
 */
import type { LedgerKind, PropSprite } from '../../data/chapters/types';
import type { OverlayItem } from '../../game/shell/ledgerView';
import type { ShellCamera } from './camera';
import type { ShellSpriteBank, StaticKey } from './spriteBank';

/**
 * 台账种类的画法表（SHELL-3a）：每一种留痕在地图上用哪一张现有精灵画、画多高。
 * 目前只是登记表：还没有「把台账画到地图上」的代码（要等真实区域接入，见 docs/SHELL.md 第六节），
 * 画的时候走 ShellSpriteBank.drawStatic，键就是这里的 sprite；scripts/audit-species.mjs 逐种检查图在不在。
 * 没有专门精灵的种类用最近的一张，原因写在 note 里；road 不画精灵（沿站点连线画路迹）。
 */
export interface LedgerLook {
  /** 精灵（public/sprites/<名>.webp）；null = 不画精灵（road 画路迹线）。 */
  sprite: PropSprite | null;
  /** 画在地图上的高度（精灵像素，随镜头档位缩放，与布景 PropSpec.h 同一量级）。 */
  h: number;
  /** 为什么用这一张（用的是最近的替代时必须写明）。 */
  note: string;
}

export const LEDGER_LOOKS: Record<LedgerKind, LedgerLook> = {
  road: { sprite: null, h: 0, note: '路迹：沿站点连线画线，不用精灵' },
  altar: { sprite: 'stone_altar', h: 54, note: '旧坛' },
  well: { sprite: 'stone_well', h: 54, note: '石井' },
  pillar: { sprite: 'stone_standing', h: 60, note: '立着的石头' },
  grave: { sprite: 'stele_low', h: 40, note: '矮石碑；没有专门的坟图，machpelah_* 是整座洞穴不合用，取最近的矮碑' },
  tent: { sprite: 'nomad_tent_black', h: 64, note: '黑帐棚' },
  heap: { sprite: 'rocks_natural', h: 44, note: '石堆；没有「垒起的石堆」专图，取天然碎石堆' },
  ark: { sprite: 'noah_ark', h: 72, note: '方舟（岸上的，带岩石底座）；浮在水上的 ark_floating 另有用途' },
  tower: { sprite: 'babel_tower', h: 84, note: '巴别塔（完成态）；阶段图 babel_stage1–4 留给建造幕' },
  granary: { sprite: 'royal_granary', h: 64, note: '粮仓' },
  hospitality: { sprite: 'hospitality', h: 56, note: '待客处（席、陶罐与水槽）' },
};


export const LEDGER_ICON_MIN_ZOOM = 0.2;
export const LEDGER_DOT_MIN_ZOOM = 0.08;
export const LEDGER_DOT_CELL = 22;

/** 这种留痕用哪张图、画多高（登记表里 sprite 为 null = 不用精灵）。 */
const spriteOf = (k: LedgerKind): { key: StaticKey; h: number } | null => { const l = LEDGER_LOOKS[k]; return l.sprite ? { key: l.sprite, h: l.h } : null; };
/** 点的颜色（令牌）。 */
const DOT_TOKEN: Record<LedgerKind, string> = {
  road: '--ch33-parchment', altar: '--ch33-gold', well: '--ch33-sage', pillar: '--ch33-gold-bright', grave: '--ch33-terracotta',
  tent: '--ch33-parchment', heap: '--ch33-parchment-muted', ark: '--ch33-sage', tower: '--ch33-gold-bright', granary: '--ch33-gold', hospitality: '--ch33-sage',
};

export type LedgerMode = 'icons' | 'dots' | 'off';
export interface LedgerInfo { total: number; visible: number; mode: LedgerMode; redraws: number; blits: number }

export class LedgerLayer {
  private off: HTMLCanvasElement | null = null;
  private key = '';
  private redraws = 0;
  private blits = 0;
  private visible = 0;
  private mode: LedgerMode = 'off';

  constructor(private bank: ShellSpriteBank, private token: (n: string) => string, public items: OverlayItem[] = []) {}

  setItems(items: OverlayItem[]): void { this.items = items; this.key = ''; }
  info(): LedgerInfo { return { total: this.items.length, visible: this.visible, mode: this.mode, redraws: this.redraws, blits: this.blits }; }

  static modeFor(z: number): LedgerMode { return z >= LEDGER_ICON_MIN_ZOOM ? 'icons' : z >= LEDGER_DOT_MIN_ZOOM ? 'dots' : 'off'; }

  /** 贴到主画布（主画布的变换已是「CSS 像素 × dpr」）。 */
  draw(ctx: CanvasRenderingContext2D, cam: ShellCamera, dpr: number): void {
    const mode = this.items.length ? LedgerLayer.modeFor(cam.zoom / cam.viewScale) : 'off';
    this.mode = mode;
    if (mode === 'off') { this.visible = 0; return; }
    // 精灵图一张张取回来：已就绪的数量进缓存键，图到了就重画一次
    let ready = 0;
    if (mode === 'icons') for (const k of new Set(this.items.map((i) => spriteOf(i.kind)?.key))) if (k && this.bank.staticImage(k)) ready++;
    const key = [cam.vw, cam.vh, dpr, cam.x.toFixed(2), cam.y.toFixed(2), cam.zoom.toFixed(5), cam.anchorY.toFixed(1), mode, ready].join('|');
    if (!this.off) this.off = document.createElement('canvas');
    const off = this.off;
    if (key !== this.key) {
      this.key = key;
      off.width = Math.max(1, Math.round(cam.vw * dpr));
      off.height = Math.max(1, Math.round(cam.vh * dpr));
      const g = off.getContext('2d');
      if (!g) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, cam.vw, cam.vh);
      this.visible = mode === 'icons' ? this.paintIcons(g, cam) : this.paintDots(g, cam);
      this.redraws++;
    }
    this.blits++;
    ctx.drawImage(off, 0, 0, cam.vw, cam.vh);
  }

  private onScreen(cam: ShellCamera, x: number, y: number, pad: number): { x: number; y: number } | null {
    const p = cam.toScreen(x, y);
    return p.x >= -pad && p.x <= cam.vw + pad && p.y >= -pad && p.y <= cam.vh + pad ? p : null;
  }

  private paintIcons(g: CanvasRenderingContext2D, cam: ShellCamera): number {
    const ss = cam.sprite;
    let n = 0;
    // 路先画（在最下面），再按 y 从远到近画坛、井、石柱、坟
    for (const it of this.items) {
      if (it.kind !== 'road' || it.x2 === undefined || it.y2 === undefined) continue;
      const a = cam.toScreen(it.x, it.y), b = cam.toScreen(it.x2, it.y2);
      if (Math.max(a.x, b.x) < -20 || Math.min(a.x, b.x) > cam.vw + 20 || Math.max(a.y, b.y) < -20 || Math.min(a.y, b.y) > cam.vh + 20) continue;
      g.save();
      g.lineCap = 'round';
      g.globalAlpha = it.tag ? 0.55 : 0.8;
      g.strokeStyle = this.token('--ch33-shadow-soft'); g.lineWidth = 7 * ss;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      g.strokeStyle = this.token('--ch33-parchment'); g.lineWidth = 4 * ss;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      // 站点标记：路两头各一个小环
      g.globalAlpha = 1; g.strokeStyle = this.token('--ch33-gold'); g.lineWidth = 2;
      for (const p of [a, b]) { g.beginPath(); g.arc(p.x, p.y, 5 * ss, 0, Math.PI * 2); g.stroke(); }
      g.restore();
      n++;
    }
    const pts = this.items.filter((i) => i.kind !== 'road').sort((p, q) => p.y - q.y);
    for (const it of pts) {
      const s = this.onScreen(cam, it.x, it.y, 60);
      if (!s) continue;
      const sp = spriteOf(it.kind);
      g.save();
      if (it.tag) g.globalAlpha = 0.75;
      const img = sp ? this.bank.staticImage(sp.key) : null;
      if (sp && img) {
        const h = sp.h * ss, w = h * (img.naturalWidth / img.naturalHeight);
        g.drawImage(img, s.x - w / 2, s.y - h, w, h);
      } else this.vector(g, it.kind, s.x, s.y, ss); // 坟没有图；图还没取回来的先用矢量顶上
      g.restore();
      n++;
    }
    return n;
  }

  /** 令牌色单色矢量：坟 = 低矮的土堆 + 一块立石；坛 / 井 / 石柱的图没到时 = 简化轮廓。 */
  private vector(g: CanvasRenderingContext2D, kind: LedgerKind, x: number, y: number, ss: number): void {
    const body = this.token('--ch33-parchment-muted'), edge = this.token('--ch33-shadow-deep');
    g.lineWidth = 1.5; g.strokeStyle = edge; g.fillStyle = body;
    if (kind === 'grave') {
      const w = 26 * ss, h = 10 * ss;
      g.beginPath(); g.ellipse(x, y - h * 0.4, w / 2, h / 2, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); // 土堆
      g.fillStyle = this.token('--ch33-ink-muted');
      g.beginPath(); g.rect(x - 3 * ss, y - 24 * ss, 6 * ss, 15 * ss); g.fill(); g.stroke(); // 立石
    } else if (kind === 'altar') {
      g.beginPath(); g.rect(x - 14 * ss, y - 18 * ss, 28 * ss, 18 * ss); g.fill(); g.stroke();
    } else if (kind === 'well') {
      g.beginPath(); g.ellipse(x, y - 6 * ss, 14 * ss, 7 * ss, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    } else {
      g.beginPath(); g.rect(x - 5 * ss, y - 34 * ss, 10 * ss, 34 * ss); g.fill(); g.stroke();
    }
  }

  private paintDots(g: CanvasRenderingContext2D, cam: ShellCamera): number {
    const cells = new Map<string, { x: number; y: number; n: number; kind: LedgerKind }>();
    for (const it of this.items) {
      if (it.kind === 'road' && it.x2 !== undefined && it.y2 !== undefined) {
        const a = cam.toScreen(it.x, it.y), b = cam.toScreen(it.x2, it.y2);
        if (Math.max(a.x, b.x) < 0 || Math.min(a.x, b.x) > cam.vw || Math.max(a.y, b.y) < 0 || Math.min(a.y, b.y) > cam.vh) continue;
        g.save(); g.globalAlpha = 0.7; g.strokeStyle = this.token(DOT_TOKEN.road); g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.restore();
        continue;
      }
      const s = this.onScreen(cam, it.x, it.y, 10);
      if (!s) continue;
      const k = Math.floor(s.x / LEDGER_DOT_CELL) + ',' + Math.floor(s.y / LEDGER_DOT_CELL);
      const c = cells.get(k);
      if (c) c.n++; else cells.set(k, { x: s.x, y: s.y, n: 1, kind: it.kind });
    }
    for (const c of cells.values()) {
      g.fillStyle = this.token(DOT_TOKEN[c.kind]);
      g.strokeStyle = this.token('--ch33-shadow-deep'); g.lineWidth = 1;
      g.beginPath(); g.arc(c.x, c.y, c.n > 1 ? 5 : 3.5, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    return cells.size;
  }
}
