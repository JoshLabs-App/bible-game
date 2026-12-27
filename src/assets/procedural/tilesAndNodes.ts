import { HALF_H, HALF_W, TILE_H, TILE_W } from '../../engine/isometric';
import { Landmark, ResourceNode, TileTerrain } from '../../types';
import type { ProceduralRenderer } from '../proceduralRenderer';

export const proceduralTilesAndNodesMethods = {
  PseudoRand(this: ProceduralRenderer, seed: number): number {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  },

  bakeTiles(this: ProceduralRenderer): void {
    const terrains: TileTerrain[] = ['grass', 'fertile', 'sand', 'water', 'shallows', 'rock'];
    for (const t of terrains) {
      for (let v = 0; v < 4; v++) {
        const c = document.createElement('canvas');
        c.width = TILE_W;
        c.height = TILE_H + 6;
        const ctx = c.getContext('2d')!;
        this.drawBakedTile(ctx, t, v);
        this.tileCanvases.set(`${t}_${v}`, c);
      }
    }
  },

  drawBakedTile(this: ProceduralRenderer, ctx: CanvasRenderingContext2D, terrain: TileTerrain, variant: number): void {
    const baseColors: Record<TileTerrain, [string, string, string]> = {
      grass: ['#4e7a32', '#538036', '#48722e'],
      fertile: ['#3f6129', '#44682c', '#3a5925'],
      sand: ['#c8a568', '#ceb074', '#c09c60'],
      water: ['#1e5f7e', '#23698a', '#195572'],
      shallows: ['#3b8aa8', '#4493b2', '#347f9c'],
      rock: ['#73706a', '#7c7972', '#6a6761'],
    };

    const [main, light, dark] = baseColors[terrain];

    // 菱形顶面（微柔和过渡，避免单瓦片斜向明暗切割造成棋盘感）
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(HALF_W, -0.6);
    ctx.lineTo(TILE_W + 0.6, HALF_H);
    ctx.lineTo(HALF_W, TILE_H + 0.6);
    ctx.lineTo(-0.6, HALF_H);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, 0, 0, TILE_H);
    grad.addColorStop(0, light);
    grad.addColorStop(0.5, main);
    grad.addColorStop(1, dark);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.clip();

    // 自然颗粒纹理与细节
    for (let i = 0; i < 34; i++) {
      const r1 = this.PseudoRand(variant * 100 + i * 3 + 1);
      const r2 = this.PseudoRand(variant * 100 + i * 3 + 2);
      const px = r1 * TILE_W;
      const py = r2 * TILE_H;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,252,225,0.08)' : 'rgba(18,24,12,0.08)';
      ctx.fillRect(px, py, 2.2, 1.6);
    }

    if (terrain === 'grass' || terrain === 'fertile') {
      // 丰茂草簇与偶发旷野小花/卵石
      for (let i = 0; i < 7; i++) {
        const rx = 12 + this.PseudoRand(variant * 31 + i) * 40;
        const ry = 6 + this.PseudoRand(variant * 57 + i) * 20;
        ctx.strokeStyle = terrain === 'fertile' ? '#6ca343' : '#74ab44';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 1.5, ry - 3);
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + 1.5, ry - 2.5);
        ctx.stroke();
      }
      if (variant === 1) {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(28, 14, 2, 2);
      } else if (variant === 3) {
        ctx.fillStyle = 'rgba(203,213,225,0.45)';
        ctx.fillRect(35, 18, 2.5, 1.8);
      }
    } else if (terrain === 'sand') {
      // 旷野风沙微纹与小砾石
      ctx.strokeStyle = 'rgba(255,244,214,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(14, 14 + variant);
      ctx.quadraticCurveTo(32, 11 + variant, 50, 16 + variant);
      ctx.stroke();
      ctx.fillStyle = 'rgba(120, 90, 50, 0.25)';
      ctx.fillRect(24 + variant * 3, 19, 2.2, 1.6);
    } else if (terrain === 'water' || terrain === 'shallows') {
      ctx.strokeStyle = 'rgba(224,247,255,0.22)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(18 + variant * 2, 14);
      ctx.lineTo(30 + variant * 2, 14);
      ctx.moveTo(30 - variant * 2, 21);
      ctx.lineTo(42 - variant * 2, 21);
      ctx.stroke();
    } else if (terrain === 'rock') {
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(18, 16);
      ctx.lineTo(32, 11);
      ctx.lineTo(45, 18);
      ctx.stroke();
    }

    ctx.restore();
  },

  drawTile(
    this: ProceduralRenderer,
    ctx: CanvasRenderingContext2D,
    terrain: TileTerrain,
    gx: number,
    gy: number,
    sx: number,
    sy: number,
    zoom: number,
    timeSec: number,
    floodLevel = 0
  ): void {
    const variant = (gx * 7 + gy * 13) & 3;
    const effectiveTerrain: TileTerrain =
      floodLevel > 0.35 && terrain !== 'rock'
        ? floodLevel > 0.7
          ? 'water'
          : 'shallows'
        : terrain;

    const img = this.tileCanvases.get(`${effectiveTerrain}_${variant}`);
    if (!img) return;
    const w = TILE_W * zoom;
    const h = (TILE_H + 6) * zoom;
    ctx.drawImage(img, sx - w * 0.5, sy, w, h);

    // 水面实时闪烁波光
    if (effectiveTerrain === 'water' || effectiveTerrain === 'shallows') {
      const wave = Math.sin(timeSec * 2.6 + gx * 0.8 + gy * 0.6);
      if (wave > 0.55) {
        ctx.fillStyle = `rgba(225, 248, 255, ${(wave - 0.55) * 0.45})`;
        ctx.fillRect(sx - 6 * zoom, sy + HALF_H * zoom, 12 * zoom, 1.6 * zoom);
      }
    }
  },

  /** 绘制圣经地标光柱与古朴铭牌 */
  drawLandmark(
    this: ProceduralRenderer,
    ctx: CanvasRenderingContext2D,
    lm: Landmark,
    sx: number,
    sy: number,
    zoom: number,
    timeSec: number
  ): void {
    const pulse = 0.65 + 0.35 * Math.sin(timeSec * 2.4);
    ctx.save();
    ctx.translate(sx, sy + HALF_H * zoom);

    if (lm.visualKind !== 'enemy_camp') {
      // 柔和圣约地面金环
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.42 * pulse})`;
      ctx.lineWidth = 2 * zoom;
      ctx.beginPath();
      ctx.ellipse(0, 0, 38 * zoom, 19 * zoom, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.5 * pulse})`;
      ctx.lineWidth = 2 * zoom;
      ctx.beginPath();
      ctx.ellipse(0, 0, 42 * zoom, 21 * zoom, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (lm.visualKind === 'sacred_oak') {
      // 摩利橡树 / 幔利橡树：千年参天古橡树
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(10 * zoom, 4 * zoom, 28 * zoom, 13 * zoom, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(-5 * zoom, -26 * zoom, 10 * zoom, 28 * zoom);

      const crowns = [
        { dx: -14, dy: -32, r: 18, c: '#2f5e26' },
        { dx: 14, dy: -30, r: 17, c: '#366b2b' },
        { dx: 0, dy: -42, r: 22, c: '#488236' },
        { dx: -4, dy: -46, r: 15, c: '#65a346' },
      ];
      for (const cr of crowns) {
        ctx.fillStyle = cr.c;
        ctx.beginPath();
        ctx.arc(cr.dx * zoom, cr.dy * zoom, cr.r * zoom, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (lm.visualKind === 'bethel_hill') {
      // 伯特利立石纪念处
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(-8 * zoom, 2 * zoom);
      ctx.lineTo(-4 * zoom, -24 * zoom);
      ctx.lineTo(5 * zoom, -22 * zoom);
      ctx.lineTo(9 * zoom, 2 * zoom);
      ctx.closePath();
      ctx.fill();
    }

    // 悬浮地标名牌
    if (zoom >= 0.7) {
      const labelY = lm.visualKind === 'sacred_oak' ? -68 * zoom : -36 * zoom;
      ctx.font = `600 ${Math.max(11, Math.round(12 * zoom))}px "Songti SC", "Noto Serif SC", serif`;
      const textW = ctx.measureText(lm.name).width;
      const padX = 8 * zoom;
      ctx.fillStyle = lm.visualKind === 'enemy_camp' ? 'rgba(69, 10, 10, 0.85)' : 'rgba(28, 22, 14, 0.84)';
      ctx.strokeStyle = lm.visualKind === 'enemy_camp' ? '#f87171' : '#d99b26';
      ctx.lineWidth = 1.2;
      const boxW = textW + padX * 2;
      const boxH = 20 * zoom;
      ctx.beginPath();
      ctx.roundRect(-boxW * 0.5, labelY - boxH * 0.5, boxW, boxH, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = lm.visualKind === 'enemy_camp' ? '#fecaca' : '#fde68a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lm.name, 0, labelY);
    }

    ctx.restore();
  },

  /** 绘制树木、石矿、野无花果丛 */
  drawResourceNode(
    this: ProceduralRenderer,
    ctx: CanvasRenderingContext2D,
    node: ResourceNode,
    sx: number,
    sy: number,
    zoom: number,
    timeSec: number
  ): void {
    ctx.save();
    const shake = node.shakeTimer > 0 ? Math.sin(timeSec * 45) * 2.5 * zoom : 0;
    ctx.translate(sx + shake, sy + HALF_H * zoom);

    // 接地阴影
    ctx.fillStyle = 'rgba(10, 15, 10, 0.34)';
    ctx.beginPath();
    ctx.ellipse(7 * zoom, 3 * zoom, 14 * zoom, 7 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();

    if (node.kind === 'gopher_tree') {
      // 歌斐巨柏（修长苍翠多层柏树）
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(-2.5 * zoom, -14 * zoom, 5 * zoom, 16 * zoom);

      const layers = [
        { y: -12, w: 15, h: 16, c: '#234d20' },
        { y: -21, w: 12.5, h: 15, c: '#2f6629' },
        { y: -30, w: 9.5, h: 14, c: '#3d7f34' },
        { y: -38, w: 6.5, h: 11, c: '#529944' },
      ];
      for (const l of layers) {
        ctx.fillStyle = l.c;
        ctx.beginPath();
        ctx.moveTo(0, (l.y - l.h) * zoom);
        ctx.lineTo(l.w * zoom, l.y * zoom);
        ctx.lineTo(-l.w * zoom, l.y * zoom);
        ctx.closePath();
        ctx.fill();
      }
    } else if (node.kind === 'oak_tree') {
      // 迦南橄榄/橡树
      ctx.fillStyle = '#684528';
      ctx.fillRect(-3 * zoom, -15 * zoom, 6 * zoom, 16 * zoom);
      const puffs = [
        { x: -7, y: -20, r: 9, c: '#3d632c' },
        { x: 7, y: -19, r: 8.5, c: '#497335' },
        { x: 0, y: -26, r: 10.5, c: '#5b8a42' },
        { x: -2, y: -28, r: 6.5, c: '#74a656' },
      ];
      for (const p of puffs) {
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x * zoom, p.y * zoom, p.r * zoom, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (node.kind === 'palm_tree') {
      // 尼罗河椰枣棕榈树
      ctx.strokeStyle = '#7c532f';
      ctx.lineWidth = 4.2 * zoom;
      ctx.beginPath();
      ctx.moveTo(0, 2 * zoom);
      ctx.quadraticCurveTo(4 * zoom, -16 * zoom, 1 * zoom, -32 * zoom);
      ctx.stroke();

      // 椰枣金果
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(0, -30 * zoom, 3 * zoom, 0, Math.PI * 2);
      ctx.fill();

      // 6片羽叶
      const angles = [-2.5, -1.7, -0.7, 0.3, 1.1, 2.0];
      ctx.strokeStyle = '#4d8832';
      ctx.lineWidth = 2.6 * zoom;
      for (const a of angles) {
        ctx.beginPath();
        ctx.moveTo(1 * zoom, -32 * zoom);
        ctx.quadraticCurveTo(
          (1 + Math.cos(a) * 11) * zoom,
          (-35 + Math.sin(a) * 5) * zoom,
          (1 + Math.cos(a) * 18) * zoom,
          (-26 + Math.sin(a) * 8) * zoom
        );
        ctx.stroke();
      }
    } else if (node.kind === 'stone_outcrop') {
      // 立体多面原石矿脉
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(-14 * zoom, 2 * zoom);
      ctx.lineTo(-10 * zoom, -13 * zoom);
      ctx.lineTo(2 * zoom, -17 * zoom);
      ctx.lineTo(14 * zoom, -8 * zoom);
      ctx.lineTo(12 * zoom, 4 * zoom);
      ctx.lineTo(-3 * zoom, 6 * zoom);
      ctx.closePath();
      ctx.fill();

      // 受光亮面
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(-10 * zoom, -13 * zoom);
      ctx.lineTo(2 * zoom, -17 * zoom);
      ctx.lineTo(0, -3 * zoom);
      ctx.lineTo(-14 * zoom, 2 * zoom);
      ctx.closePath();
      ctx.fill();

      // 侧面中灰
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(2 * zoom, -17 * zoom);
      ctx.lineTo(14 * zoom, -8 * zoom);
      ctx.lineTo(12 * zoom, 4 * zoom);
      ctx.lineTo(0, -3 * zoom);
      ctx.closePath();
      ctx.fill();
    } else if (node.kind === 'berry_bush') {
      // 野无花果/浆果丛
      const bushes = [
        { x: -6, y: -5, r: 7, c: '#366928' },
        { x: 6, y: -4, r: 6.5, c: '#447d33' },
        { x: 0, y: -9, r: 8, c: '#52913d' },
      ];
      for (const b of bushes) {
        ctx.fillStyle = b.c;
        ctx.beginPath();
        ctx.arc(b.x * zoom, b.y * zoom, b.r * zoom, 0, Math.PI * 2);
        ctx.fill();
      }
      const berries = [
        [-4, -8, '#dc2626'],
        [3, -10, '#f59e0b'],
        [6, -4, '#dc2626'],
        [-1, -4, '#f59e0b'],
      ] as const;
      for (const [bx, by, bc] of berries) {
        ctx.fillStyle = bc;
        ctx.beginPath();
        ctx.arc(bx * zoom, by * zoom, 1.9 * zoom, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  },

  /** 绘制 2.5D 等轴测建筑（含施工脚手架态与完工精细态） */
};
