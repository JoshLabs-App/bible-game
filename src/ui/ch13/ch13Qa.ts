/**
 * 旧名字的检查钩子 window.__ch13（?qa=1 才有；本文件由页面动态载入，正式模式不带）。
 * B0-5b 起它不再是第 13 章自己的实现，而是转调外壳的统一钩子 window.__game（每次调用现取，不缓存）；
 * 旧剧本用到的、外壳钩子没有的字段（act / step 旧步骤名、marker、dirSeen、walk、walked、coverOk、地面读数、声音读数）在这里按旧形状补上。
 */
import { CH13_SITES, CH13_WALK_LINES, toMainWorld } from '../../data/ch13/ch13Map';
import type { ShellApp } from '../shell/shellApp';
import type { Ch13Compat } from './ch13Compat';
import type { Ch13Sound } from './ch13Sound';

type Game = Record<string, (...a: never[]) => unknown> & { [k: string]: unknown };
const G = (): Game => (window as unknown as { __game: Game }).__game;

export function installCh13Hook(app: ShellApp, compat: Ch13Compat, sound: () => Ch13Sound | null): void {
  const { engine, renderer, def } = app;
  const call = <T>(name: string, ...args: unknown[]): T => (G()[name] as unknown as (...a: unknown[]) => T)(...args);
  const api = {
    get act() { return compat.state.act; },
    get step() { return compat.step; },
    /** 本界面幕（幕 3 / 4 / 5）里已出现的节号：旧页面每一幕都从空开始。 */
    get verses(): number[] {
      const a = engine.act;
      const group = def.acts.slice(0, engine.actIndex + 1).filter((x) => x.uiAct === a.uiAct);
      return engine.verses.filter((v) => group.some((x) => x.verses.includes(v)));
    },
    get camera() { const c = engine.camera; return { x: c.x, y: c.y, zoom: c.zoom, locked: c.locked }; },
    get marker() { return { ...compat.state.marker }; },
    /** 界面幕时钟（秒，每进一幕从 0 起，幕 5 的三个模板幕连着计）。 */
    get time() { return compat.time; },
    /** 先挑标记与手指（去掉按下偏移）的屏幕位置、罗得胸口位置——让出手感的断言用。 */
    markerScreen: () => {
      const s = compat.state, m = s.marker, c = engine.camera;
      const p = c.toScreen(m.x, m.y), l = c.toScreen(s.lot.x, s.lot.y), h = c.toScreen(s.abram.x, s.abram.y - 100);
      return { x: p.x, y: p.y, finger: m.finger, lot: { x: l.x, y: l.y - 40 * c.sprite }, home: h, mode: m.mode, held: m.held, gaveAfter: m.gaveAfter };
    },
    /** 镜头四边是否都落在地面裁片里；任何时刻都应为 true。 */
    get coverOk() { return engine.camera.coverage(); },
    get viewScale() { return engine.camera.viewScale; },
    get walked() { return [...compat.state.walked]; },
    get walk() { const w = compat.state.walk; return { ...w, done: [...w.done] }; },
    get dirSeen() { return { ...compat.state.dirSeen }; },
    hotspots: () => call('hotspots'),
    /** 声音层的 QA 钩子：张力声强度轨迹、声音按钮状态；发声日志在 window.__game.getAudioLog()。 */
    audioTrace: () => { const s = sound(); return s ? s.getTrace() : []; },
    clearAudioTrace: () => sound()?.clearTrace(),
    get audioState() { const s = sound(); return s ? s.audio.getState() : null; },
    get audioDebug() { const s = sound(); return s ? s.audio.debug() : null; },
    /** 地面取样（主沙盘世界像素 → 水草岩权重）；地面没就绪返回 null。ch13-ground-same 用。 */
    groundBiome: (wx: number, wy: number) => renderer.groundBiome(wx, wy),
    get groundReady() { return renderer.groundReady(); },
    get groundRevealed() { return renderer.groundRevealed(); },
    get groundChunks() { return renderer.groundChunks(); },
    get groundWarm() { return renderer.groundWarm(engine.tpl.prewarm ? engine.tpl.prewarm(engine.templateState(), engine.ctxForDraw()) : []); },
    get groundRect() { return renderer.groundRect(); },
    toMainWorld: (x: number, y: number) => toMainWorld(x, y),
    get sites() { return CH13_SITES; },
    get walkLines() { return CH13_WALK_LINES; },
    /** 走遍的两条线的长度（世界单位；1 公里 = 30），取自模板 A 的快照（章数据里的站点连线算出）。 */
    get walkLengths(): number[] { return CH13_WALK_LINES.map((_, i) => lineLength(i)); },
    motion: () => call('motion'),
    advance: (sec: number) => call('advance', sec),
    restart: () => call('restart', 0),
    renderNow: () => call('renderNow'),
    drawn: () => call('drawn'),
    get pointerActive() { return G().pointerActive; },
    validate: (): string[] => call('validate'),
  };
  function lineLength(i: number): number {
    const lines = def.acts.find((a) => a.id === 'walk')!.config as { lines: string[][] };
    const pts = lines.lines[i]!.map((id) => engine.ctxForDraw().site(id));
    let n = 0;
    for (let k = 1; k < pts.length; k++) n += Math.hypot(pts[k]!.x - pts[k - 1]!.x, pts[k]!.y - pts[k - 1]!.y);
    return n;
  }
  (window as unknown as { __ch13: typeof api }).__ch13 = api;
}
