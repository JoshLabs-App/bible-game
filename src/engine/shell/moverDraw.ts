/**
 * 会动的东西的统一画法：外壳里唯一允许画人物 / 牲畜精灵的地方（scripts/audit-shell.mjs 禁止别处直接 drawSheet / drawImage 人物图）。
 * 选行、选帧、镜像全部来自 Mover + moverFrame（规则在 src/core/facing.ts），章与模板只管「谁在哪」。
 * 画法逐字取自第 13 章样板（B0-5b 迁移）：主角脚下的光环、罗得的暖色人物图、牛的垫底图（方向图 / 走动图没取回来先画吃草图，牛不会消失）。
 */
import type { ShellCamera } from './camera';
import { type Mover, moverFrame } from './mover';
import { drawRing } from './overlays';
import type { SheetKey, ShellSpriteBank, StaticKey } from './spriteBank';

export function drawMover(ctx: CanvasRenderingContext2D, bank: ShellSpriteBank, cam: ShellCamera, m: Mover, time: number): void {
  const p = cam.toScreen(m.x, m.y);
  const h = m.spec.bodyH * cam.sprite;
  const b = bank;
  const f = moverFrame(m, time);
  if (m.ring) drawRing(ctx, p.x, p.y, 20 * cam.sprite + 8, m.ring);
  if (b.qa) { b.tag = m.id; b.tagKind = m.kind; }
  if (m.kind === 'human' || m.kind === 'sheep') {
    // 图集键 = 物种名（SHEET_SPECS 登记；lot 与 patriarch 同图加暖色）
    b.drawSheet(ctx, m.species as SheetKey, f.row, f.col, p.x, p.y, h, f.flipX);
  } else if (f.sprite === 'heading') {
    // 方向图还没取回来的头几帧：先用行走图顶上，免得牛「消失」一下
    if (f.sway !== 0) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(f.sway); ctx.translate(-p.x, -p.y); }
    if (!b.drawSheet(ctx, 'heading', 0, f.col, p.x, p.y, h, f.flipX) && !b.drawStatic(ctx, 'cattle_walk1', p.x, p.y, h, f.flipX)) b.drawStatic(ctx, 'cattle_graze1', p.x, p.y, h, f.flipX);
    if (f.sway !== 0) ctx.restore();
  } else {
    // 行走图 / 吃草第二帧还没取回来的头几帧：先用吃草第一帧顶上（它在首屏就取了），牛不会消失
    const want = (f.frame === 'graze2' && !b.motionOn ? 'cattle_graze1' : `cattle_${f.frame}`) as StaticKey;
    if (!b.drawStatic(ctx, want, p.x, p.y, h, f.flipX)) b.drawStatic(ctx, 'cattle_graze1', p.x, p.y, h, f.flipX);
  }
  if (b.qa) { b.tag = ''; b.tagKind = ''; }
}
