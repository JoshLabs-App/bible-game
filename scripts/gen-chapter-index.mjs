#!/usr/bin/env node
/**
 * 章登记表生成脚本（外壳 v1，B0-5a）。扫描各章数据文件，生成登记表；章数据任务只新增自己的 genNN.ts，不手改登记表。
 *   node scripts/gen-chapter-index.mjs           重新生成
 *   node scripts/gen-chapter-index.mjs --check   登记表过期（或章数据不合规）就退出 1（并入 npm run check）
 * 扫描：src/data/chapters/gen<两位章号>.ts（线上章）与 src/data/chapters/dev/gen<两位章号>.ts（开发假章，只在开发和测试里存在）。
 * 做法：用 esbuild 把章数据文件转成 JS 再执行取出 default 导出（所以章数据只许 import type，不许带运行时依赖）；
 *       同时做结构校验（章号与文件名一致、唯一、幕 id 唯一、节号在范围内、站点先声明后引用、会动的东西声明完整、经文节号不超过该章节数）。
 * 产物（生成文件，勿手改，不含时间戳、行数等易变内容）：
 *   src/data/chapters/index.gen.ts      线上章：元数据 + 懒加载入口
 *   src/data/chapters/index.dev.gen.ts  开发假章的懒加载入口（单独一个文件，线上入口不引用它，打包时不会带进去）
 *   src/data/chapters/index.gen.json    全部章（含 dev）的元数据，给 Node 端剧本（facing-all 等）读
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build, transform } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const DIR = join(root, 'src/data/chapters');
const check = process.argv.includes('--check');
const errors = [];
const err = (m) => errors.push(m);

// 区域换算（REGION-1a）：站点是否落在区域矩形内、缩放下限，数据来自 src/data/regions 与 src/data/chapterMap.ts（同一份，不另抄一份）
const RM = await (async () => {
  const b = await build({
    stdin: {
      resolveDir: root, loader: 'ts',
      contents: `export * from './src/data/regions/index'; export * as chapterMap from './src/data/chapterMap';`,
    },
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error',
  });
  return import('data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].text).toString('base64'));
})();

async function loadDef(file) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(/^\s*import\s+(?!type\b)[^;]*?from\s+['"]([^'"]+)['"]/gm)) err(`${file.slice(root.length + 1)}：章数据只许 import type，发现运行时 import "${m[1]}"`);
  const js = await transform(src, { loader: 'ts', format: 'esm' });
  const mod = await import('data:text/javascript;base64,' + Buffer.from(js.code).toString('base64'));
  return mod.default;
}

const scanned = [];
for (const [dir, dev] of [[DIR, false], [join(DIR, 'dev'), true]]) {
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter((x) => /^gen\d{2,3}\.ts$/.test(x)).sort()) scanned.push({ file: join(dir, f), name: f, dev });
}

// 经文节数：从生成的经文数据取（src/data/scripture/genesis/chNN.ts 里的 verseCount）
function verseCount(ch) {
  const p = join(root, `src/data/scripture/genesis/ch${String(ch).padStart(2, '0')}.ts`);
  if (!existsSync(p)) return null;
  const m = /verseCount:\s*(\d+)/.exec(readFileSync(p, 'utf8'));
  return m ? Number(m[1]) : null;
}

// 台账种类与物种直接读 types.ts 里的联合类型（SHELL-3a 起不在这里手抄第二份；加种类 / 物种只改 types.ts）
const unionOf = (name) => {
  const m = new RegExp(`export type ${name} =([^;]*);`).exec(readFileSync(join(root, 'src/data/chapters/types.ts'), 'utf8'));
  return m ? [...m[1].replace(/\/\/[^\n]*/g, '').matchAll(/'([a-z0-9_]+)'/g)].map((x) => x[1]) : [];
};
const KINDS = unionOf('LedgerKind');
const SPECIES = unionOf('MoverSpecies');
const entries = [];
const seen = new Map();
for (const s of scanned) {
  const rel = s.file.slice(root.length + 1);
  let d;
  try { d = await loadDef(s.file); } catch (e) { err(`${rel}：载入失败：${e.message}`); continue; }
  if (!d || typeof d !== 'object') { err(`${rel}：没有 default 导出的章数据`); continue; }
  const want = Number(/^gen(\d+)\.ts$/.exec(s.name)[1]);
  if (d.id !== want) err(`${rel}：文件名是第 ${want} 章，章数据 id=${d.id}`);
  if (!!d.dev !== s.dev) err(`${rel}：${s.dev ? '放在 dev/ 的章必须写 dev: true' : '线上章不能写 dev: true（开发假章请放 dev/）'}`);
  if (!s.dev && (d.id < 1 || d.id > 50)) err(`${rel}：线上章号必须在 1–50`);
  if (s.dev && d.id !== 0 && d.id < 90) err(`${rel}：开发章号用 0 或 90 以上，免得和真章撞号（90–99 是各模板的假章，区域假章用 100 以上）`);
  if (seen.has(d.id)) err(`${rel}：章号 ${d.id} 与 ${seen.get(d.id)} 重复`);
  seen.set(d.id, rel);
  if (d.book !== 'gen') err(`${rel}：book 只能是 gen`);
  if (!['shell', 'legacy'].includes(d.runtime)) err(`${rel}：runtime 只能是 shell 或 legacy`);
  const [lo, hi] = d.verseRange ?? [];
  if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < 1 || hi < lo) err(`${rel}：verseRange 不合法`);
  const vc = s.dev ? null : verseCount(d.id);
  if (!s.dev && vc !== null && hi > vc) err(`${rel}：verseRange 到第 ${hi} 节，但创世记第 ${d.id} 章只有 ${vc} 节`);
  if (!s.dev && vc === null) err(`${rel}：找不到创世记第 ${d.id} 章的经文数据（src/data/scripture/genesis）`);
  if (!Array.isArray(d.acts) || !d.acts.length) err(`${rel}：至少要有一幕`);
  // 站点：先声明后引用
  const sites = new Set(['origin']);
  for (const st of d.sites ?? []) {
    if (!st.id || sites.has(st.id) && st.id !== 'origin') err(`${rel}：站点 ${st.id} 重复或缺 id`);
    if ('nearSite' in st && !sites.has(st.nearSite)) err(`${rel}：站点 ${st.id} 的参照站点 ${st.nearSite} 要先声明`);
    if (!('from' in st) && !('nearSite' in st)) err(`${rel}：站点 ${st.id} 要么 from MIDDLE_EAST_SITES / REGION_SITES、要么 nearSite + 偏移`);
    if ('from' in st && !['MIDDLE_EAST_SITES', 'REGION_SITES'].includes(st.from)) err(`${rel}：站点 ${st.id} 的 from ${st.from} 不认识`);
    sites.add(st.id);
  }
  const atOk = (a) => a && typeof a.site === 'string' && sites.has(a.site);
  const solid = (a) => atOk(a) && !offMapSet.has(a.site);
  const offMapSet = new Set();
  // 区域检查（REGION-1a）：①站点必须落在章所在区域矩形内（图外名牌写 offMap: true，且只能被地名标签引用）；②每幕 camera.zoom 不低于区域的缩放下限
  const offMap = offMapSet;
  const real = d.region in RM.REAL_REGIONS ? d.region : null;
  if (real) {
    const reg = RM.REAL_REGIONS[real], rect = RM.chapterMap.regionRect(real);
    for (const st of d.sites ?? []) {
      if (!('from' in st) || st.from !== 'MIDDLE_EAST_SITES') continue;
      let p;
      try { p = RM.chapterMap.siteChapter(real, st.id); } catch { err(`${rel}：站点 ${st.id} 不在主沙盘站点表（MIDDLE_EAST_SITES）里`); continue; }
      const inside = RM.chapterMap.inRegion(real, p[0], p[1]);
      if (st.offMap) { offMap.add(st.id); if (inside) err(`${rel}：站点 ${st.id} 在区域 ${real} 内，不能标 offMap（offMap 只给区域外的站点）`); }
      else if (!inside) err(`${rel}：站点 ${st.id} 不在区域 ${real} 内（章节坐标 ${Math.round(p[0])}, ${Math.round(p[1])}；区域范围 x ${Math.round(rect.x0)}…${Math.round(rect.x1)}、y ${Math.round(rect.y0)}…${Math.round(rect.y1)}）；要当图外名牌用请写 offMap: true`);
    }
    for (const st of d.sites ?? []) if ('nearSite' in st && offMap.has(st.nearSite)) err(`${rel}：站点 ${st.id} 以图外名牌站点 ${st.nearSite} 为参照；图外站点只能用在地名标签上`);
    const floor = Math.max(reg.zoomFloor.phone, reg.zoomFloor.wide);
    for (const a of d.acts ?? []) {
      const z = a.camera?.zoom;
      if (typeof z === 'number' && z < floor) err(`${rel} 幕 ${a.id}：camera.zoom ${z} 低于区域 ${real} 的缩放下限 ${floor}（手机竖屏 ${reg.zoomFloor.phone}、宽屏 ${reg.zoomFloor.wide}，取大者）；改成不小于 ${floor}，整路装不下就分两段或用名字牌加箭头`);
    }
  }
  const actIds = new Set(), allVerses = [];
  for (const a of d.acts ?? []) {
    const where = `${rel} 幕 ${a.id}`;
    if (actIds.has(a.id)) err(`${where}：幕 id 重复`);
    actIds.add(a.id);
    if (!a.template) err(`${where}：没有 template`);
    if (!solid(a.camera?.at)) err(`${where}：镜头站点 ${a.camera?.at?.site} 未声明（图外名牌站点不能当镜头）`);
    for (const v of a.verses ?? []) {
      if (!Number.isInteger(v) || v < lo || v > hi) err(`${where}：节号 ${v} 不在 verseRange ${lo}–${hi}`);
      allVerses.push(v);
    }
    if (!a.hint?.start) err(`${where}：没有提示条用语 hint.start`);
    if (!a.check || !(a.check.minSec >= 0) || !Array.isArray(a.check.mustMove)) err(`${where}：缺少自动检查要点 check`);
    const mids = new Set();
    for (const m of a.movers ?? []) {
      if (mids.has(m.id)) err(`${where}：会动的东西 ${m.id} 重复`);
      mids.add(m.id);
      if (!SPECIES.includes(m.species)) err(`${where}：${m.id} 物种 ${m.species} 不认识`);
      if (!solid(m.at)) err(`${where}：${m.id} 站点 ${m.at?.site} 未声明（图外名牌站点不能放人）`);
    }
    for (const h of a.herds ?? []) {
      if (!mids.has(h.leader)) err(`${where}：牧群 ${h.id} 的领头 ${h.leader} 没有在 movers 里声明`);
      h.members.forEach((m, i) => mids.add(`${h.id}-${m.species}-${i}`));
    }
    for (const id of a.check?.mustMove ?? []) if (!mids.has(id)) err(`${where}：check.mustMove 里的 ${id} 不是本幕声明的会动的东西`);
    if (d.runtime === 'shell') {
      if (!(a.autoplay ?? []).length) err(`${where}：外壳章每幕都要有自动通关手势 autoplay`);
      for (const g of a.autoplay ?? []) for (const ref of [g.at, g.from, g.to, ...(g.via ?? [])].filter(Boolean)) {
        const m = /^(hotspot|site|mover):(.+)$/.exec(ref);
        if (!m) err(`${where}：手势目标 ${ref} 写法不对（hotspot:/site:/mover:）`);
        else if (m[1] === 'site' && !sites.has(m[2])) err(`${where}：手势目标站点 ${m[2]} 未声明`);
        else if (m[1] === 'mover' && !mids.has(m[2])) err(`${where}：手势目标 ${m[2]} 不是本幕声明的会动的东西`);
      }
    }
  }
  if (allVerses.some((v, i) => i && v <= allVerses[i - 1])) err(`${rel}：各幕经文必须整体严格升序且不重复：${allVerses.join(',')}`);
  for (const p of d.props ?? []) {
    if (p.attach) { if (!p.attach.mover) err(`${rel}：布景 ${p.sprite} 的 attach 要写 mover`); }
    else if (!solid(p.at)) err(`${rel}：布景 ${p.sprite} 的站点 ${p.at?.site} 未声明（图外名牌站点不能放布景）`);
  }
  for (const l of d.labels ?? []) if (!atOk(l.at)) err(`${rel}：地名 ${l.text} 的站点 ${l.at?.site} 未声明`);
  for (const a of d.acts ?? []) {
    for (const t of a.trails ?? []) for (const id of t.route) if (!sites.has(id)) err(`${rel} 幕 ${a.id}：路迹站点 ${id} 未声明`);
    for (const m of a.movers ?? []) if (m.faceVec && !(m.faceVec.length === 2 && m.faceVec.every(Number.isFinite))) err(`${rel} 幕 ${a.id}：${m.id} 的 faceVec 要写 [dx, dy]`);
  }
  if (d.page && !(d.page.url && d.page.canvas && d.page.button)) err(`${rel}：page 要写 url / canvas / button`);
  for (const l of d.ledger ?? []) {
    if (!KINDS.includes(l.kind)) err(`${rel}：台账种类 ${l.kind} 不认识`);
    if (!solid(l.at)) err(`${rel}：台账站点 ${l.at?.site} 未声明（图外名牌站点不能进台账）`);
    if (l.to !== undefined && !sites.has(l.to)) err(`${rel}：台账终点 ${l.to} 未声明`);
    if (!actIds.has(l.afterAct)) err(`${rel}：台账 afterAct ${l.afterAct} 不是本章的幕`);
  }
  if (d.runtime === 'legacy' && !d.legacy?.page) err(`${rel}：legacy 章要写 legacy.page`);
  entries.push({
    id: d.id, file: s.dev ? `dev/${s.name.slice(0, -3)}` : s.name.slice(0, -3), dev: s.dev, title: d.title, runtime: d.runtime,
    region: d.region, verseRange: d.verseRange,
    acts: d.acts.map((a) => ({ id: a.id, template: a.template, verses: a.verses, mustMove: a.check.mustMove, minSec: a.check.minSec, uiAct: a.uiAct ?? null })),
    page: d.page ?? null,
    legacy: d.legacy ?? null,
  });
}
entries.sort((a, b) => a.id - b.id);

const head = '// 由 scripts/gen-chapter-index.mjs 自动生成，请勿手改（新增一章 = 新增 src/data/chapters/genNN.ts，然后 npm run chapters）。\n';
const prod = entries.filter((e) => !e.dev);
const dev = entries.filter((e) => e.dev);
const tsMeta = (list) => JSON.stringify(list, null, 2);
const outputs = {
  'index.gen.ts': `${head}import type { ChapterDef } from './types';\n\nexport interface ChapterIndexEntry {\n  id: number; file: string; dev: boolean; title: string; runtime: 'shell' | 'legacy'; region: string; verseRange: [number, number];\n  acts: { id: string; template: string; verses: number[]; mustMove: string[]; minSec: number; uiAct: number | null }[];\n  page: { url: string; canvas: string; button: string; actParam?: boolean } | null;\n  legacy: { page: string; hook: string; flows: { full: string[]; chaos: string[]; facing: string[]; validate?: string[] } } | null;\n}\n\n/** 线上章的元数据。 */\nexport const CHAPTER_INDEX: ChapterIndexEntry[] = ${tsMeta(prod)};\n\n/** 线上章的懒加载入口（按章号）。 */\nexport const CHAPTER_LOADERS: Record<number, () => Promise<{ default: ChapterDef }>> = {\n${prod.map((e) => `  ${e.id}: () => import('./${e.file}'),`).join('\n')}\n};\n`,
  'index.dev.gen.ts': `${head}import type { ChapterDef } from './types';\n\n/** 开发假章的懒加载入口（只在开发和测试入口里引用，线上入口不 import 本文件）。 */\nexport const DEV_CHAPTER_LOADERS: Record<number, () => Promise<{ default: ChapterDef }>> = {\n${dev.map((e) => `  ${e.id}: () => import('./${e.file}'),`).join('\n')}\n};\n`,
  'index.gen.json': JSON.stringify({ note: '由 scripts/gen-chapter-index.mjs 自动生成，勿手改', chapters: entries }, null, 2) + '\n',
};

if (errors.length) { console.error('章数据不合规：\n  ' + errors.join('\n  ')); process.exit(1); }
let stale = 0;
for (const [name, text] of Object.entries(outputs)) {
  const p = join(DIR, name);
  const cur = existsSync(p) ? readFileSync(p, 'utf8') : null;
  if (cur === text) continue;
  if (check) { console.error(`章登记表过期：src/data/chapters/${name}（运行 npm run chapters 重新生成）`); stale++; } else writeFileSync(p, text);
}
if (check) {
  if (stale) process.exit(1);
  console.log(`章登记表 ok：${prod.length} 章（线上）+ ${dev.length} 章（开发）`);
} else console.log(`章登记表已生成：${prod.length} 章（线上）+ ${dev.length} 章（开发）`);
