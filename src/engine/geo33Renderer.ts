/**
 * 创世记 33 章 · 真实地理 2.5D 等轴测沙盘渲染器
 *
 * 帝国时代 2 风格：45° 菱形地形网格 + 抬升地块侧面 + 河道 + 古道
 * + 地标石碑 + 营帐 + 牲畜群 + 海拔分层着色。全部程序化绘制，零外部资产。
 *
 * 严格遵守项目六道门禁：
 * - 阶段 2 衣冠：人物用牧人束腰袍/包头女眷色块，绝不用夏娃树叶或未堕落亚当精灵。
 * - 牲畜贴地站立，无弹跳帧；待机低头吃草。
 * - 疏割多顶黑山羊绒帐棚 + 草棚；示剑未凿原石坛。
 */

import {
  ACTS, CERTAINTY_COLOR, ROUTES, SITES, toIso,
  type SacredSite,
} from '../data/geography/geo33Atlas';

export interface RenderState {
  activeAct: number;
  selectedSiteId: string | null;
  hoverSiteId: string | null;
  showRoutes: boolean;
  showElevation: boolean;
  time: number;
}

export interface Hotspot {
  id: string;
  kind: 'site' | 'act' | 'toggle';
  x: number;
  y: number;
  w: number;
  h: number;
}

const TILE = 26;

export class Geo33Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cssW = 840;
  private cssH = 560;
  private dpr = 2;
  private hotspots: Hotspot[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.resize();
    window.addEventListener('resize', () => this.resize(), { passive: true });
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.cssW = Math.max(320, Math.round(rect.width || 840));
    this.cssH = Math.max(240, Math.round(rect.height || 560));
    this.dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
  }

  public getHotspots(): Hotspot[] {
    return this.hotspots;
  }

  public hitTest(clientX: number, clientY: number): Hotspot | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    for (let i = this.hotspots.length - 1; i >= 0; i--) {
      const h = this.hotspots[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
    }
    return null;
  }

  // 世界坐标(wx,wz) -> 画布坐标：以数据源 CENTER 为基准做等轴测，再做整体居中缩放
  private project(wx: number, wz: number): { x: number; y: number } {
    const iso = toIso({ wx, wz });
    const scale = Math.min(this.cssW / 860, this.cssH / 560);
    const x = this.cssW / 2 + (iso.x - 420) * scale;
    const y = this.cssH / 2 + (iso.y - 250) * scale - 20;
    return { x, y };
  }

  public render(st: RenderState): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.cssW, this.cssH);
    this.hotspots = [];

    // 天空/背景：河东平原清晨暖色
    ctx.fillStyle = '#cdd6c4';
    ctx.fillRect(0, 0, this.cssW, this.cssH);
    this.paintBackdrop();

    // 地形网格：约旦裂谷 Elevation -280m -> 示剑 +521m
    this.paintTerrain(st.showElevation);

    // 河流：雅博河（北）+ 约旦河（西纵向）
    this.paintRivers();

    // 古道
    if (st.showRoutes) this.paintRoutes();

    // 地块装饰：草丛、石块、橡树（按地理位置分布，固定伪随机）
    this.paintScatter();

    // 地标（按 y 排序做深度遮挡）+ 名牌自动避让：屏幕上过近则逐层上移
    const sorted = [...SITES].sort((a, b) => this.project(a.wx, a.wz).y - this.project(b.wx, b.wz).y);
    const placed: Array<{ x: number; y: number }> = [];
    for (const site of sorted) {
      const p = this.project(site.wx, site.wz);
      let lane = 0;
      while (placed.some((q) => Math.abs(q.x - p.x) < 108 && Math.abs(q.y - (p.y - lane * 19)) < 18)) lane++;
      placed.push({ x: p.x, y: p.y - lane * 19 });
      this.paintSite(site, st, lane);
    }

    // 演出层：牲畜群 + 人物队伍（会面草场）
    this.paintHerdAndPeople(st);

    // 顶部罗盘与比例
    this.paintCompass();
  }

  private paintBackdrop(): void {
    const ctx = this.ctx;
    // 远山：基列群山（东，画面右上）与示剑双峰（西，画面左上）
    ctx.save();
    ctx.fillStyle = 'rgba(122,140,116,0.45)';
    ctx.beginPath();
    ctx.moveTo(this.cssW * 0.55, 0);
    ctx.lineTo(this.cssW * 0.72, this.cssH * 0.10);
    ctx.lineTo(this.cssW * 0.86, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(140,150,130,0.35)';
    ctx.beginPath();
    ctx.moveTo(this.cssW * 0.06, 0);
    ctx.lineTo(this.cssW * 0.16, this.cssH * 0.08);
    ctx.lineTo(this.cssW * 0.28, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private terrainColor(wx: number, wz: number, showElevation: boolean): string {
    // 示剑在西(wx很负)海拔高；河东平原(wx~10)海拔-280；南端(z 大)更低
    const south = Math.max(0, wz) * 0.004;
    const t = Math.max(0, Math.min(1, (10 - wx) / 42 - south));
    if (!showElevation) {
      const g = Math.round(150 + t * 36);
      return `rgb(${Math.round(122 + t * 46)},${g},${Math.round(104 - t * 12)})`;
    }
    // 海拔分层：-280 深绿 -> 0 黄绿 -> +521 赭褐
    if (t < 0.4) {
      const k = t / 0.4;
      return `rgb(${Math.round(96 + k * 70)},${Math.round(140 + k * 22)},${Math.round(104 - k * 24)})`;
    }
    const k = (t - 0.4) / 0.6;
    return `rgb(${Math.round(166 + k * 34)},${Math.round(162 - k * 22)},${Math.round(80 - k * 18)})`;
  }

  private diamond(cx: number, cy: number, w: number, h: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(cx, cy - h / 2);
    ctx.lineTo(cx + w / 2, cy);
    ctx.lineTo(cx, cy + h / 2);
    ctx.lineTo(cx - w / 2, cy);
    ctx.closePath();
  }

  private paintTerrain(showElevation: boolean): void {
    const ctx = this.ctx;
    const rangeX = 46;
    const rangeZ = 34;
    // 由远及近绘制（z 小 -> 大），x 从负到正，保证菱形拼接正确
    for (let gz = -rangeZ; gz <= rangeZ; gz += 2) {
      for (let gx = -rangeX; gx <= 34; gx += 2) {
        const p = this.project(gx, gz);
        if (p.x < -TILE || p.x > this.cssW + TILE || p.y < -TILE || p.y > this.cssH + TILE) continue;
        const jitter = ((gx * 13 + gz * 7) % 5) * 0.6;
        const color = this.terrainColor(gx, gz, showElevation);
        // 地块厚度（侧面）
        ctx.fillStyle = shade(color, -0.22);
        ctx.beginPath();
        ctx.moveTo(p.x - TILE / 2, p.y);
        ctx.lineTo(p.x, p.y + TILE * 0.26);
        ctx.lineTo(p.x, p.y + TILE * 0.26 + 5);
        ctx.lineTo(p.x - TILE / 2, p.y + 5);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + TILE * 0.26);
        ctx.lineTo(p.x + TILE / 2, p.y);
        ctx.lineTo(p.x + TILE / 2, p.y + 5);
        ctx.lineTo(p.x, p.y + TILE * 0.26 + 5);
        ctx.closePath();
        ctx.fill();
        // 顶面
        ctx.fillStyle = color;
        this.diamond(p.x, p.y + jitter, TILE, TILE * 0.52);
        ctx.fill();
        ctx.strokeStyle = 'rgba(60,70,50,0.10)';
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }
    }
  }

  private paintRivers(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = 'round';
    // 约旦河：沿 wx≈3 纵向南北（z -34..34），略弯
    ctx.strokeStyle = '#3f7f96';
    ctx.lineWidth = 11;
    ctx.beginPath();
    for (let z = -34; z <= 34; z += 2) {
      const wx = 3 + Math.sin(z * 0.18) * 1.6;
      const p = this.project(wx, z);
      if (z === -34) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150,205,220,0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // 雅博河：自东(wx 30)向西汇入约旦河(z≈-2)
    ctx.strokeStyle = '#3f7f96';
    ctx.lineWidth = 7;
    ctx.beginPath();
    const jabbok: Array<[number, number]> = [[32, -9], [24, -7], [16, -5], [10, -3], [4, -2]];
    jabbok.forEach(([wx, wz], i) => {
      const p = this.project(wx, wz);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150,205,220,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  private paintRoutes(): void {
    const ctx = this.ctx;
    for (const route of ROUTES) {
      ctx.save();
      ctx.strokeStyle = 'rgba(30,24,16,0.45)';
      ctx.lineWidth = 6;
      ctx.setLineDash([]);
      ctx.beginPath();
      route.points.forEach(([wx, wz], i) => {
        const p = this.project(wx, wz);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      ctx.strokeStyle = route.color;
      ctx.lineWidth = 2.5;
      ctx.setLineDash(route.dashed ? [7, 6] : []);
      ctx.stroke();
      ctx.restore();
    }
  }

  private paintScatter(): void {
    const ctx = this.ctx;
    // 固定散点草丛/石块/橡树，避免每帧抖动
    for (let i = 0; i < 90; i++) {
      const gx = -34 + ((i * 37) % 68);
      const gz = -30 + ((i * 53) % 60);
      const p = this.project(gx, gz);
      if (p.x < 0 || p.x > this.cssW || p.y < 0 || p.y > this.cssH) continue;
      const k = i % 7;
      if (k === 0) {
        // 石块
        ctx.fillStyle = 'rgba(120,116,100,0.8)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, 3.2, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (k === 3 && gx > 6) {
        // 耐旱刺灌木（河东）
        ctx.strokeStyle = 'rgba(92,110,70,0.75)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 3, p.y - 4);
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + 3, p.y - 3);
        ctx.stroke();
      } else {
        // 草丛
        ctx.strokeStyle = 'rgba(86,116,64,0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x - 2, p.y);
        ctx.lineTo(p.x - 3, p.y - 3);
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x, p.y - 4);
        ctx.moveTo(p.x + 2, p.y);
        ctx.lineTo(p.x + 3, p.y - 3);
        ctx.stroke();
      }
    }
  }

  private paintSite(site: SacredSite, st: RenderState, labelLane = 0): void {
    const ctx = this.ctx;
    const p = this.project(site.wx, site.wz);
    const labelY = p.y - 40 - labelLane * 19;
    const isActive = ACTS[st.activeAct]?.landmarkId === site.id;
    const isSelected = st.selectedSiteId === site.id;
    const isHover = st.hoverSiteId === site.id;

    ctx.save();
    // 地标底座阴影
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (site.id === 'succoth') {
      this.paintTentCamp(p.x, p.y, 3);
    } else if (site.id === 'shechem') {
      this.paintAltar(p.x, p.y);
    } else if (site.id === 'seir_fork') {
      this.paintForkSign(p.x, p.y);
    } else {
      this.paintStele(p.x, p.y, CERTAINTY_COLOR[site.certainty]);
    }

    // 名牌（避让上移时加引线指回地标）
    if (labelLane > 0) {
      ctx.strokeStyle = 'rgba(184,137,62,0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x, labelY + 19);
      ctx.lineTo(p.x, p.y - 20);
      ctx.stroke();
    }
    const label = site.name.split(' · ')[0];
    ctx.font = '500 12px "PingFang SC", sans-serif';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = isSelected || isHover ? 'rgba(20,28,40,0.94)' : 'rgba(20,28,40,0.80)';
    roundRect(ctx, p.x - tw / 2 - 7, labelY, tw + 14, 19, 5);
    ctx.fill();
    ctx.strokeStyle = isSelected ? '#fbbf24' : 'rgba(184,137,62,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f3efe6';
    ctx.textAlign = 'center';
    ctx.fillText(label, p.x, labelY + 13);
    ctx.restore();

    this.hotspots.push({ id: site.id, kind: 'site', x: p.x - 20, y: labelY - 4, w: 40, h: 60 });

    // 海拔标注（激活/选中时）
    if (isActive || isSelected) {
      ctx.save();
      ctx.font = '11px "PingFang SC", sans-serif';
      ctx.fillStyle = site.elevationMeters < 0 ? '#bfe6f0' : '#f0d6a8';
      ctx.textAlign = 'center';
      ctx.fillText(`${site.elevationMeters >= 0 ? '+' : ''}${site.elevationMeters}m`, p.x, p.y + 20);
      ctx.restore();
    }
  }

  private paintStele(x: number, y: number, color: string): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#8a8272';
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 26);
    ctx.lineTo(x + 6, y - 26);
    ctx.lineTo(x + 7, y - 2);
    ctx.lineTo(x - 7, y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a8a08c';
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 26);
    ctx.lineTo(x, y - 32);
    ctx.lineTo(x + 6, y - 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(x - 3, y - 20, 6, 3);
  }

  private paintTentCamp(x: number, y: number, count: number): void {
    const ctx = this.ctx;
    for (let i = 0; i < count; i++) {
      const tx = x + (i - (count - 1) / 2) * 13;
      const ty = y - (i % 2) * 4;
      // 黑山羊绒帐棚
      ctx.fillStyle = '#3a3a3e';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 18);
      ctx.lineTo(tx + 11, ty);
      ctx.lineTo(tx - 11, ty);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4c4c50';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 18);
      ctx.lineTo(tx + 4, ty - 1);
      ctx.lineTo(tx - 4, ty - 1);
      ctx.closePath();
      ctx.fill();
    }
    // 枝叶草棚（sukkot）
    ctx.fillStyle = '#9a8a56';
    ctx.fillRect(x - 4, y + 2, 20, 5);
    ctx.strokeStyle = '#7a7040';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x - 4 + i * 6, y + 2);
      ctx.lineTo(x - 4 + i * 6, y - 5);
      ctx.stroke();
    }
  }

  private paintAltar(x: number, y: number): void {
    const ctx = this.ctx;
    // 未凿原石坛
    ctx.fillStyle = '#9c9484';
    ctx.beginPath();
    ctx.moveTo(x - 11, y);
    ctx.lineTo(x + 11, y);
    ctx.lineTo(x + 8, y - 14);
    ctx.lineTo(x - 8, y - 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b3ab99';
    ctx.beginPath();
    ctx.ellipse(x, y - 14, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 14);
    ctx.lineTo(x, y - 21);
    ctx.lineTo(x + 3, y - 14);
    ctx.closePath();
    ctx.fill();
  }

  private paintForkSign(x: number, y: number): void {
    const ctx = this.ctx;
    ctx.strokeStyle = '#8a6a3e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 24);
    ctx.stroke();
    ctx.fillStyle = '#b8893e';
    ctx.beginPath();
    ctx.moveTo(x + 1, y - 24);
    ctx.lineTo(x + 13, y - 20);
    ctx.lineTo(x + 1, y - 16);
    ctx.closePath();
    ctx.fill();
  }

  private paintHerdAndPeople(st: RenderState): void {
    const ctx = this.ctx;
    const field = this.project(9.5, 6.5);
    // 五群礼物牲畜：贴地站立，无弹跳；低头吃草
    const herdDefs = [
      { dx: -70, dy: 6, n: 7, kind: 'sheep' },
      { dx: -44, dy: 14, n: 6, kind: 'sheep' },
      { dx: -14, dy: 20, n: 5, kind: 'cattle' },
      { dx: 20, dy: 18, n: 4, kind: 'camel' },
      { dx: 48, dy: 12, n: 4, kind: 'donkey' },
    ];
    for (const h of herdDefs) {
      for (let i = 0; i < h.n; i++) {
        const bx = field.x + h.dx + (i % 3) * 8;
        const by = field.y + h.dy + Math.floor(i / 3) * 5;
        // 极缓慢低头吃草摆动，无垂直弹跳
        const graze = Math.sin(st.time * 0.0012 + i) * 1.2;
        const color = h.kind === 'camel' ? '#b8965f' : h.kind === 'cattle' ? '#8a6a4a' : h.kind === 'donkey' ? '#7c7266' : '#e4ded0';
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath();
        ctx.ellipse(bx, by, 5, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(bx, by - 3, 5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        // 头（低头吃草）
        ctx.beginPath();
        ctx.ellipse(bx + 4, by - 1 + graze, 2.4, 2, 0, 0, Math.PI * 2);
        ctx.fill();
        // 腿：贴地四条短线
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(bx - 2, by - 1); ctx.lineTo(bx - 2, by + 2);
        ctx.moveTo(bx + 2, by - 1); ctx.lineTo(bx + 2, by + 2);
        ctx.stroke();
      }
    }

    // 雅各（牧人束腰袍）与以扫（猎手），分列两侧
    const jacob = this.project(11.4, 4.2);
    const esau = this.project(11.1, 13.2);
    this.paintPerson(jacob.x, jacob.y, '#6d7f9a', '#c8b48c', '雅各');
    this.paintPerson(esau.x, esau.y, '#9a6a4a', '#a89060', '以扫');
    // 四百人方阵剪影（以扫身后）
    for (let i = 0; i < 8; i++) {
      const gx = esau.x + (i % 4) * 6 - 6;
      const gy = esau.y + 8 + Math.floor(i / 4) * 6;
      ctx.fillStyle = 'rgba(90,70,50,0.55)';
      ctx.beginPath();
      ctx.ellipse(gx, gy - 3, 2, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private paintPerson(x: number, y: number, robe: string, head: string, label: string): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 5, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = robe;
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x + 5, y);
    ctx.lineTo(x + 3, y - 15);
    ctx.lineTo(x - 3, y - 15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = head;
    ctx.beginPath();
    ctx.arc(x, y - 18, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '11px "PingFang SC", sans-serif';
    ctx.fillStyle = '#f8f0df';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y - 25);
  }

  private paintCompass(): void {
    const ctx = this.ctx;
    const cx = this.cssW - 40;
    const cy = 36;
    ctx.save();
    ctx.fillStyle = 'rgba(20,28,40,0.7)';
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(184,137,62,0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx + 4, cy + 2);
    ctx.lineTo(cx - 4, cy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f3efe6';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('北', cx, cy + 13);
    ctx.restore();
  }
}

function shade(rgb: string, amt: number): string {
  const m = rgb.match(/(\d+),(\d+),(\d+)/);
  if (!m) return rgb;
  const f = (n: string) => Math.max(0, Math.min(255, Math.round(parseInt(n, 10) * (1 + amt))));
  return `rgb(${f(m[1])},${f(m[2])},${f(m[3])})`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
