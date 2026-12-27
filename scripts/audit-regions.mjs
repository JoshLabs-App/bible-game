#!/usr/bin/env node
/**
 * 区域自动检查（REGION-1a，docs/REGIONS_PLAN.md 第十八节第 2 条；并入 npm run audit）。
 *   ① 每个 src/data/regions/*.ts 的 px 与 scripts/gen-region-crops.mjs 的 REGIONS 逐值一致，且都是 5 的倍数（两处各一份，靠它对齐）；
 *   ② 画面图（<id>_full.webp）尺寸 = w×h，取样图（<id>_field.webp）尺寸 = w/5×h/5；
 *   ③ 镜头缩放下限（zoomFloor.phone / wide）与 plate.ts 的公式算出的数一致；
 *   ④ 方案登记的站点：gridToWorld 与方案表里的 uv 相差不超过 1 格（neGrid 取整，±32 世界像素），且落在所属区域矩形内、离边不少于 20 底图像素（约 11 公里）；
 *   ⑤ src/data/chapterMap.ts 在迦南与 src/data/ch13/ch13Map.ts 给出同一结果（站点、范围、双向换算）；埃及换算来回一致；
 *   ⑥ rivers.ts 的尼罗折线与主沙盘 terrainSplatRenderer.ts 源码里的数字逐个相同（复制没抄错）；
 *   ⑦ resolveSites() 对登记表里每个真实区域的章都不抛错；并核对三个场景：区域外站点必须抛「不在区域」、offMap 站点落在区域内、区域内站点标 offMap 必须抛错。
 * --selftest：检查自己不能永远绿——对数据做 14 种破坏，每一种都必须被报出。
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build, transform } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const load = (code) => import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const bundled = await build({
  stdin: {
    resolveDir: root, loader: 'ts',
    contents: `export * from './src/data/regions/index';
export * from './src/data/regions/plate';
export * as chapterMap from './src/data/chapterMap';
export * as ch13Map from './src/data/ch13/ch13Map';
export * as rivers from './src/data/regions/rivers';
export { resolveSites, offMapIds } from './src/game/shell/sites';
export { MIDDLE_EAST_SITES } from './src/data/geography/middleEastSites';
export { gridToWorld } from './src/core/isoGrid';
export { worldToPlateUv, plateUvToWorld } from './src/assets/terrainPlates';`,
  },
  bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error',
});
const M = await load(bundled.outputFiles[0].text);

// ---------- 方案登记的站点（REGIONS_PLAN.md 第五节表，uv 三位小数）与各区域必须装下的站点 ----------
const SITE_UV = {
  eden: [0.585, 0.168], ararat: [0.648, 0.088], nineveh: [0.618, 0.275], babel: [0.708, 0.436], ur: [0.818, 0.555], haran: [0.455, 0.222],
  damascus: [0.352, 0.415], gilead: [0.342, 0.474], dothan: [0.304, 0.474], shechem: [0.307, 0.495], bethel: [0.306, 0.518], hebron: [0.301, 0.556],
  sodom: [0.327, 0.578], beersheba: [0.286, 0.578], gerar: [0.268, 0.560], seir: [0.332, 0.625], sinai: [0.218, 0.618], goshen: [0.146, 0.595], memphis: [0.118, 0.652],
};
const MUST_COVER = {
  canaan: ['damascus', 'gilead', 'dothan', 'shechem', 'bethel', 'hebron', 'sodom', 'beersheba', 'gerar', 'seir'],
  egypt: ['gilead', 'dothan', 'shechem', 'bethel', 'hebron', 'sodom', 'beersheba', 'gerar', 'seir', 'sinai', 'goshen', 'memphis'],
};
const EDGE_PX = 20;

// ---------- 读 webp 尺寸（RIFF：VP8 / VP8L / VP8X） ----------
function webpSize(file) {
  const b = readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') return null;
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  return null;
}

// ---------- 收集数据 ----------
const cropsSrc = readFileSync(join(root, 'scripts/gen-region-crops.mjs'), 'utf8');
const crops = {};
for (const m of cropsSrc.matchAll(/\{\s*name:\s*'(\w+)',\s*x:\s*(\d+),\s*y:\s*(\d+),\s*w:\s*(\d+),\s*h:\s*(\d+)/g)) crops[m[1]] = { x: +m[2], y: +m[3], w: +m[4], h: +m[5] };
const sandboxSrc = readFileSync(join(root, 'src/engine/terrainSplatRenderer.ts'), 'utf8');

async function loadDefs() {
  const idx = JSON.parse(readFileSync(join(root, 'src/data/chapters/index.gen.json'), 'utf8')).chapters;
  const out = [];
  for (const e of idx) {
    if (!(e.region in M.REAL_REGIONS)) continue;
    const f = join(root, 'src/data/chapters', `${e.file}.ts`);
    const js = await transform(readFileSync(f, 'utf8'), { loader: 'ts', format: 'esm' });
    out.push({ id: e.id, def: (await load(js.code)).default });
  }
  return out;
}
const defs = await loadDefs();

function sizesOf(regions) {
  const o = {};
  for (const [id, r] of Object.entries(regions)) {
    const f = (u) => join(root, 'public', u);
    o[id] = { full: existsSync(f(r.url)) ? webpSize(f(r.url)) : null, field: existsSync(f(r.fieldUrl)) ? webpSize(f(r.fieldUrl)) : null };
  }
  return o;
}

/** 全部检查；返回违规清单（空 = 通过）。D 里是被检数据，--selftest 会弄坏它再调一遍。 */
function runChecks(D) {
  const bad = [];
  const fail = (m) => bad.push(m);
  const ids = Object.keys(D.regions);
  // ① px 一致、5 的倍数
  for (const id of ids) {
    const p = D.regions[id].px, c = D.crops[id];
    if ([p.x, p.y, p.w, p.h].some((n) => n % 5)) fail(`① ${id}：px ${JSON.stringify(p)} 不是 5 的倍数`);
    if (!c) fail(`① ${id}：scripts/gen-region-crops.mjs 的 REGIONS 里没有这个区域`);
    else for (const k of ['x', 'y', 'w', 'h']) if (c[k] !== p[k]) fail(`① ${id}：px.${k} 区域数据 ${p[k]}，裁图脚本 ${c[k]}`);
  }
  for (const n of Object.keys(D.crops)) if (!D.regions[n]) fail(`① 裁图脚本有区域 ${n}，src/data/regions/index.ts 里没有`);
  // ② 图尺寸
  for (const id of ids) {
    const p = D.regions[id].px, s = D.sizes[id];
    if (!s.full) fail(`② ${id}：画面图 ${D.regions[id].url} 不存在或不是 webp`);
    else if (s.full[0] !== p.w || s.full[1] !== p.h) fail(`② ${id}：画面图 ${s.full.join('×')}，应为 ${p.w}×${p.h}`);
    if (!s.field) fail(`② ${id}：取样图 ${D.regions[id].fieldUrl} 不存在或不是 webp`);
    else if (s.field[0] !== p.w / 5 || s.field[1] !== p.h / 5) fail(`② ${id}：取样图 ${s.field.join('×')}，应为 ${p.w / 5}×${p.h / 5}`);
  }
  // ③ 缩放下限
  for (const id of ids) {
    const want = M.zoomFloors(D.regions[id].px), got = D.regions[id].zoomFloor;
    if (want.phone !== got.phone || want.wide !== got.wide) fail(`③ ${id}：zoomFloor 写的是 手机 ${got.phone} / 宽屏 ${got.wide}，按范围算应为 手机 ${want.phone} / 宽屏 ${want.wide}`);
  }
  // ④ 站点
  for (const id of ids) {
    const p = D.regions[id].px;
    for (const sid of D.mustCover[id] ?? []) {
      const s = M.MIDDLE_EAST_SITES[sid];
      if (!s) { fail(`④ 站点表里没有 ${sid}（${id} 要装下它）`); continue; }
      const w = M.gridToWorld(s.gx, s.gy), uv = D.siteUv[sid];
      const e = M.plateUvToWorld('near_east', uv[0], uv[1]);
      if (Math.abs(w.wx - e.wx) > 64 || Math.abs(w.wy - e.wy) > 32) fail(`④ ${sid}：站点表位置与方案登记的 uv (${uv}) 相差超过 1 格（世界像素差 ${Math.round(w.wx - e.wx)}, ${Math.round(w.wy - e.wy)}）`);
      const q = M.worldToPlateUv('near_east', w.wx, w.wy), bx = q.u * 3840, by = q.v * 3840;
      if (bx < p.x + EDGE_PX || bx > p.x + p.w - EDGE_PX || by < p.y + EDGE_PX || by > p.y + p.h - EDGE_PX)
        fail(`④ 站点 ${sid}（底图像素 ${Math.round(bx)}, ${Math.round(by)}）不在区域 ${id}（${p.x}–${p.x + p.w}, ${p.y}–${p.y + p.h}）内或离边不足 ${EDGE_PX} 像素`);
    }
  }
  // ⑤ chapterMap 与 ch13Map 一致
  const C = D.chapterMap, H = D.ch13Map, near = (a, b) => Math.abs(a - b) < 1e-9;
  for (const sid of Object.keys(M.MIDDLE_EAST_SITES)) {
    const a = C.siteChapter('canaan', sid), w = C.siteWorld(sid), b = H.toChapter(w.wx, w.wy);
    if (!near(a[0], b[0]) || !near(a[1], b[1])) fail(`⑤ 站点 ${sid}：chapterMap 迦南 (${a}) 与 ch13Map (${b}) 不一致`);
    for (const [x, y] of [[0, 0], [123.5, -77.25], [-900, 1500]]) {
      const w1 = C.toWorld('canaan', x, y), w2 = H.toMainWorld(x, y);
      if (!near(w1.wx, w2.wx) || !near(w1.wy, w2.wy)) fail(`⑤ toWorld('canaan', ${x}, ${y}) 与 ch13Map.toMainWorld 不一致`);
    }
  }
  const rc = C.regionRect('canaan'), hb = H.CH13_BOUNDS;
  for (const k of ['x0', 'y0', 'x1', 'y1']) if (!near(rc[k], hb[k])) fail(`⑤ 迦南范围 ${k}：chapterMap ${rc[k]}，ch13Map ${hb[k]}`);
  for (const id of ids) {
    try {
      const o = C.siteChapter(id, D.regions[id].origin);
      if (!near(o[0], 0) || !near(o[1], 0)) fail(`⑤ ${id}：原点站点 ${D.regions[id].origin} 在章节坐标里不是 (0,0)：${o}`);
      const r = C.regionRect(id);
      if (!(r.x0 < 0 && r.x1 > 0 && r.y0 < 0 && r.y1 > 0)) fail(`⑤ ${id}：原点站点不在区域范围内`);
      const w = C.toWorld(id, 321.5, -42), back = C.toChapter(id, w.wx, w.wy);
      if (!near(back[0], 321.5) || !near(back[1], -42)) fail(`⑤ ${id}：toWorld → toChapter 来回不一致`);
    } catch (e) { fail(`⑤ ${id}：chapterMap 换算抛错：${e.message}`); }
  }
  // ⑥ 尼罗折线 = 主沙盘源码里的数
  for (const [name, pts] of [['NILE_RIVER_UV', D.rivers.NILE_RIVER_UV], ['NILE_EAST_ARM_UV', D.rivers.NILE_EAST_ARM_UV]]) {
    const m = new RegExp(`const ${name}[^=]*=\\s*\\[([\\s\\S]*?)\\n\\];`).exec(D.sandboxSrc);
    if (!m) { fail(`⑥ 主沙盘源码里找不到 ${name}`); continue; }
    const nums = [...m[1].matchAll(/\[\s*([\d.]+)\s*,\s*([\d.]+)\s*\]/g)].map((x) => [Number(x[1]), Number(x[2])]);
    if (JSON.stringify(nums) !== JSON.stringify(pts)) fail(`⑥ ${name}：rivers.ts ${JSON.stringify(pts)} 与主沙盘 ${JSON.stringify(nums)} 不同`);
  }
  // ⑦ resolveSites
  for (const { id, def } of D.defs) {
    try { M.resolveSites(def); } catch (e) { fail(`⑦ 第 ${id} 章 resolveSites 抛错：${e.message}`); }
  }
  const probe = (region, sites) => ({ id: 999, region, sites, acts: [] });
  const tryResolve = (def) => { try { return { ok: M.resolveSites(def) }; } catch (e) { return { err: e.message }; } };
  const out = tryResolve(probe('egypt', [{ id: 'haran', from: 'MIDDLE_EAST_SITES' }]));
  if (!out.err || !out.err.includes('不在区域 egypt 内')) fail(`⑦ 埃及章引用区域外站点 haran 应抛「不在区域 egypt 内」，实际：${JSON.stringify(out)}`);
  const off = tryResolve(probe('egypt', [{ id: 'haran', from: 'MIDDLE_EAST_SITES', offMap: true }]));
  const er = M.chapterMap.regionRect('egypt');
  if (!off.ok || !(off.ok.haran.x >= er.x0 && off.ok.haran.x <= er.x1 && off.ok.haran.y >= er.y0 && off.ok.haran.y <= er.y1)) fail(`⑦ offMap 站点 haran 应落在埃及区域边缘内，实际：${JSON.stringify(off)}`);
  const offIn = tryResolve(probe('egypt', [{ id: 'goshen', from: 'MIDDLE_EAST_SITES', offMap: true }]));
  if (!offIn.err) fail('⑦ 区域内站点 goshen 标 offMap 应抛错，实际没抛');
  return bad;
}

const base = () => ({
  regions: structuredClone(JSON.parse(JSON.stringify(M.REAL_REGIONS))),
  crops: structuredClone(crops), sizes: sizesOf(M.REAL_REGIONS), siteUv: SITE_UV, mustCover: MUST_COVER,
  chapterMap: M.chapterMap, ch13Map: M.ch13Map, rivers: M.rivers, sandboxSrc, defs,
});

if (process.argv.includes('--selftest')) {
  const clean = runChecks(base());
  if (clean.length) { console.error('selftest 失败：原数据本身就不干净：\n' + clean.join('\n')); process.exit(1); }
  const cases = [
    ['egypt 的 px.x 差 5', (D) => { D.regions.egypt.px.x += 5; }, '①'],
    ['canaan 的 px.w 不是 5 的倍数', (D) => { D.regions.canaan.px.w += 1; }, '①'],
    ['裁图脚本里 egypt 的 y 改了', (D) => { D.crops.egypt.y += 5; }, '①'],
    ['区域数据多一个裁图脚本没有的区域', (D) => { D.regions.haran = { ...D.regions.egypt }; D.sizes.haran = D.sizes.egypt; }, '①'],
    ['egypt 取样图尺寸不对', (D) => { D.sizes.egypt.field = [100, 100]; }, '②'],
    ['egypt 画面图缺失', (D) => { D.sizes.egypt.full = null; }, '②'],
    ['egypt 缩放下限写错', (D) => { D.regions.egypt.zoomFloor.phone = 0.03; }, '③'],
    ['方案登记的 goshen uv 与站点表差 0.01', (D) => { D.siteUv = { ...D.siteUv, goshen: [0.156, 0.595] }; }, '④'],
    ['egypt 的范围缩小，书珥落到边外', (D) => { D.regions.egypt.px.w = 400; D.crops.egypt.w = 400; }, '④'],
    ['chapterMap 的迦南换算与 ch13Map 差 1', (D) => { D.chapterMap = { ...M.chapterMap, toWorld: (r, x, y) => M.chapterMap.toWorld(r, x + 1, y) }; }, '⑤'],
    ['egypt 的原点站点写成 memphis（和换算用的原点 goshen 对不上）', (D) => { D.regions.egypt.origin = 'memphis'; }, '⑤'],
    ['rivers.ts 的尼罗折线抄错一个数', (D) => { D.rivers = { ...M.rivers, NILE_RIVER_UV: M.rivers.NILE_RIVER_UV.map((p, i) => (i === 2 ? [0.126, p[1]] : p)) }; }, '⑥'],
    ['登记表里有一章引用了区域外站点', (D) => { D.defs = [...D.defs, { id: 998, def: { id: 998, region: 'egypt', sites: [{ id: 'haran', from: 'MIDDLE_EAST_SITES' }], acts: [] } }]; }, '⑦'],
    ['主沙盘源码里的尼罗东支被改了', (D) => { D.sandboxSrc = D.sandboxSrc.replace('[0.153, 0.595]', '[0.154, 0.595]'); }, '⑥'],
  ];
  let miss = 0;
  for (const [name, mutate, tag] of cases) {
    const D = base(); mutate(D);
    const r = runChecks(D);
    const hit = r.some((m) => m.startsWith(tag));
    console.log(`${hit ? '红（对）' : '没红（错）'}  ${name}${hit ? '' : '  ← 检查失灵'}`);
    if (!hit) miss++;
  }
  if (miss) { console.error(`selftest：${miss} 种破坏没被报出`); process.exit(1); }
  console.log(`audit-regions selftest 通过：${cases.length} 种破坏全部被报出`);
  process.exit(0);
}

const bad = runChecks(base());
if (bad.length) { console.error('区域检查失败：\n' + bad.map((m) => '  ' + m).join('\n')); process.exit(1); }
console.log(`区域检查 ok：${Object.keys(M.REAL_REGIONS).join('、')}；登记表 ${defs.length} 章（真实区域）resolveSites 全部通过`);
