/**
 * 统一 QA 钩子 window.__game（只有 ?qa=1 才安装；本文件由页面动态载入，正式模式不带）。
 * 通用剧本（facing-all / chaos-all / full-all）只认这一组接口，所有外壳章长一个样（第 13 章旧页面的 __ch13 字段同名同形，通用剧本取 __game || __ch13）：
 *   state()      章 / 幕 / 阶段 / 经文 / 镜头 / 模板快照
 *   hotspots()   当前可点的东西（屏幕坐标）
 *   motion()     外壳登记的全部会动的东西的走向与画法（引擎上报，字段同 __ch13.motion()）
 *   drawn()      最近一帧里真正画出去的精灵（取自画布变换，不取引擎上报）
 *   validate()   状态合法性违规清单，空 = 合法
 *   advance(s)   游戏时间向前推 s 秒；renderNow() 立刻画一帧；action() 点「继续 / 再玩一次」
 *   autoplay()   当前幕的自动通关手势（章数据声明），targets(…) 把 hotspot: / site: / mover: 目标换成屏幕坐标
 */
import { moverFrame } from '../../engine/shell/mover';
import type { DrawnFrame } from '../../engine/shell/spriteBank';
import type { LedgerLayer } from '../../engine/shell/ledgerLayer';
import type { ShellEngine } from './shell';
import { validateShell } from './validate';

export interface QaRenderer { drawn(): DrawnFrame | null; renderNow(): void; ledgerLayer: LedgerLayer; layerOrder: string[]; reloadLedger(fromStore?: boolean): void }

export function installGameHook(engine: ShellEngine, renderer: QaRenderer): void {
  const target = (ref: string): { x: number; y: number } | null => {
    const [kind, id] = [ref.slice(0, ref.indexOf(':')), ref.slice(ref.indexOf(':') + 1)];
    if (kind === 'hotspot') { const h = engine.hotspots().find((x) => x.id === id); return h ? { x: h.x + h.w / 2, y: h.y + h.h / 2 } : null; }
    if (kind === 'site') { const p = engine.ctxForDraw().site(id); return engine.camera.toScreen(p.x, p.y); }
    if (kind === 'mover') { const m = engine.movers.get(id); return m ? engine.camera.toScreen(m.x, m.y) : null; }
    return null;
  };
  const api = {
    get chapter() { return engine.def.id; },
    get actIndex() { return engine.actIndex; },
    get actId() { return engine.act.id; },
    get actCount() { return engine.def.acts.length; },
    get phase() { return engine.phase; },
    get verses() { return [...engine.verses]; },
    get time() { return engine.time; },
    get actTime() { return engine.actTime; },
    get pointerActive() { return engine.pointer; },
    get camera() { const c = engine.camera; return { x: c.x, y: c.y, zoom: c.zoom, locked: c.locked, ...c.coverage() }; },
    state: () => ({ chapter: engine.def.id, act: engine.actIndex, actId: engine.act.id, phase: engine.phase, verses: [...engine.verses], template: engine.tpl.snapshot ? engine.tpl.snapshot(engine.templateState()) : null }),
    hotspots: () => engine.hotspots(),
    /** 本幕自动通关手势与自动检查要点（章数据声明）。 */
    autoplay: () => ({ gestures: engine.act.autoplay, check: engine.act.check }),
    target,
    motion: () => engine.moverList().map((m) => {
      const z = engine.camera.zoom;
      // 与画出的帧同一个钟：渲染用「界面幕时钟」groupTime（同一界面幕内连续，换界面幕归零），motion().t 必须同钟，朝向检查才对得上
      const clock = engine.groupTime;
      const f = moverFrame(m, clock);
      const body = m.spec.bodyH * engine.camera.sprite;
      const p = engine.camera.toScreen(m.x, m.y);
      return {
        id: m.id, kind: m.kind, species: m.species,
        t: clock, wx: m.x, wy: m.y, zoom: z, sx: p.x, sy: p.y, body,
        screenV: [m.vx * z, m.vy * z] as [number, number],
        band: f.band, flipX: f.flipX, vertical: f.vertical, row: f.row, col: f.col, sprite: f.sprite, frame: f.frame, mirrorFree: f.mirrorFree,
        moving: m.moving, gait: m.gait, strideRatio: m.strideRatio,
      };
    }),
    drawn: () => renderer.drawn(),
    validate: (): string[] => validateShell(engine),
    advance: (sec: number) => { for (let t = 0; t < sec - 1e-9; t += 0.04) engine.update(Math.min(0.04, sec - t)); },
    renderNow: () => renderer.renderNow(),
    action: () => engine.action(),
    /** 重玩；act = 从第几幕起（0 起，不给 = 起始幕）。 */
    restart: (act?: number) => engine.restart(act),
    /** 台账读数（只读）。 */
    ledger: () => ({ done: engine.ledger.doneChapters(), marks: engine.ledger.marks() }),
    /** 本章声明的占位标记（章级文档字段，不影响画面）；没声明 = 空数组。 */
    placeholders: () => (engine.def.placeholders ?? []).map((p) => ({ ...p })),
    /** 台账叠层：算出几处留痕、屏幕范围内画了几处、现在是哪一档（图标 / 合并点 / 不画）、重画 / 贴图次数、最近一帧的画层次序、留痕的世界坐标。 */
    ledgerOverlay: () => ({ ...renderer.ledgerLayer.info(), layers: [...renderer.layerOrder], items: renderer.ledgerLayer.items.map((i) => ({ ...i })) }),
    /** 重读账本（剧本在页面打开后改了 localStorage 时用）。 */
    reloadLedger: () => renderer.reloadLedger(),
    /** 站点的世界坐标（含偏移）。 */
    siteWorld: (id: string, dx = 0, dy = 0) => engine.ctxForDraw().site({ site: id, dx, dy }),
    /** 把镜头直接放到某处（剧本用：看台账叠层的某一档缩放）。 */
    cameraTo: (x: number, y: number, zoom: number) => { engine.camera.locked = false; engine.camera.snapTo({ x, y, zoom }); },
  };
  // 统一钩子对象可能已被声音库先挂了 getAudioLog / clearAudioLog：合并进去，不替换（getter 要原样保留）
  const host = window as unknown as { __game?: Record<string, unknown> };
  Object.defineProperties((host.__game ??= {}), Object.getOwnPropertyDescriptors(api));
}
