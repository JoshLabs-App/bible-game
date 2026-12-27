/**
 * 外壳状态合法性检查（QA 用：?qa=1 时由 window.__game.validate() 动态载入，正式模式不带）。
 * 返回违规清单（中文一句一条），空数组 = 合法。只读，不改任何状态。
 * 外壳层查：幕与阶段、经文次序与范围、镜头、会动的东西、手指残留、台账；模板层转调 template.validate。
 */
import type { ShellEngine } from './shell';

export function validateShell(e: ShellEngine): string[] {
  const bad: string[] = [];
  const def = e.def;
  const fin = (name: string, v: unknown) => { if (typeof v !== 'number' || !Number.isFinite(v)) bad.push(`${name} 不是有限数字：${String(v)}`); };

  if (!Number.isInteger(e.actIndex) || e.actIndex < 0 || e.actIndex >= def.acts.length) { bad.push(`幕号 ${e.actIndex} 不存在（本章 ${def.acts.length} 幕）`); return bad; }
  if (!['play', 'between', 'end'].includes(e.phase)) bad.push(`阶段 ${e.phase} 不合法`);
  if (e.phase === 'between' && e.actIndex >= def.acts.length - 1) bad.push('最后一幕做完不该是「幕间」，应是「章末」');
  if (e.phase === 'end' && e.actIndex !== def.acts.length - 1) bad.push('没到最后一幕就进了「章末」');
  fin('time', e.time); fin('actTime', e.actTime);
  if (e.time < 0) bad.push(`游戏时间为负：${e.time}`);
  if (e.actTime < 0 || e.actTime > e.time + 1e-6) bad.push(`本幕用时 ${e.actTime} 不在 [0, ${e.time}] 内`);

  // 经文：严格升序、在本章范围、属于已到的幕、已做完的幕必须出齐
  const [lo, hi] = def.verseRange;
  const allowed = new Set(def.acts.slice(0, e.actIndex + 1).flatMap((a) => a.verses));
  for (let i = 0; i < e.verses.length; i++) {
    const v = e.verses[i]!;
    if (!Number.isInteger(v) || v < lo || v > hi) bad.push(`经文节号 ${v} 不在本章范围 ${def.id}:${lo}–${hi}`);
    else if (!allowed.has(v)) bad.push(`经文 ${def.id}:${v} 不属于已到的幕`);
    if (i > 0 && !(v > e.verses[i - 1]!)) bad.push(`经文必须严格升序且不重复：${e.verses.join(',')}`);
  }
  for (const a of def.acts.slice(0, e.actIndex)) for (const v of a.verses) if (!e.verses.includes(v)) bad.push(`第 ${def.acts.indexOf(a) + 1} 幕已过，经文 ${def.id}:${v} 应已出现`);
  if (e.phase !== 'play') for (const v of e.act.verses) if (!e.verses.includes(v)) bad.push(`本幕已做完，经文 ${def.id}:${v} 应已出现`);

  // 镜头
  const c = e.camera;
  fin('camera.x', c.x); fin('camera.y', c.y); fin('camera.zoom', c.zoom);
  if (Number.isFinite(c.zoom) && c.zoom < c.minZoom * 0.999) bad.push(`镜头缩放 ${c.zoom} 小于最小缩放 ${c.minZoom}，会露出地图以外`);
  if (Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.zoom) && c.zoom > 0 && !c.coverage().ok) bad.push(`镜头露出了地图限位以外（越界 ${c.coverage().overshoot.toFixed(1)} 像素）`);
  if (e.phase === 'play' && e.act.camera.lock && !c.locked) bad.push('本幕声明镜头锁定，实际没锁');

  // 会动的东西：编号不重复、全部来自声明、数字有限
  const declared = new Set<string>();
  for (const m of e.act.movers) declared.add(m.id);
  for (const h of e.act.herds ?? []) h.members.forEach((s, i) => declared.add(`${h.id}-${s.species}-${i}`));
  const seen = new Set<string>();
  for (const m of e.movers.all()) {
    if (seen.has(m.id)) bad.push(`会动的东西编号重复：${m.id}`);
    seen.add(m.id);
    if (!declared.has(m.id)) bad.push(`${m.id} 不是章数据声明的会动的东西（只能经外壳按声明创建）`);
    for (const k of ['x', 'y', 'vx', 'vy', 'gait', 'facing', 'strideRatio'] as const) fin(`${m.id}.${k}`, m[k]);
  }
  for (const id of declared) if (!seen.has(id)) bad.push(`声明了 ${id} 却没有创建`);

  // 手指：不在玩的时候不该有手指记录
  if (e.phase !== 'play' && e.pointer !== null) bad.push(`阶段 ${e.phase} 不该还有手指按着（指针 ${e.pointer}）`);

  // 台账：章末必须已记
  if (e.phase === 'end' && !e.ledger.isDone(def.id)) bad.push('章末台账里没有这一章的完成记录');

  // 模板自己的不变量
  if (e.phase === 'play') {
    try { for (const m of e.tpl.validate(e.ts, e.ctxForDraw())) bad.push(`模板 ${e.tpl.id}：${m}`); }
    catch (err) { bad.push(`模板 ${e.tpl.id} 的 validate 抛错（状态已损坏）：${(err as Error).message}`); }
  }
  return bad;
}
