#!/usr/bin/env node
/**
 * 物种 / 静物 / 台账种类登记审计（SHELL-3a，并入 npm run audit）：
 * ① 每个登记的物种（types.ts 的 MoverSpecies）：MOVER_SPECS 有对应项、图集登记（spriteBank 的 SHEET_SPECS）有对应项（牛除外，牛是单帧图）、
 *    图集文件存在、尺寸能整除登记的列 × 行（人物 6×5、牲畜 4×4，与选行规则的种类一致）、没有重复名、没有「登记了却不在联合类型里」的多余项；
 * ② 速度上限：natural × 1.3（Herd 的限制）不得超过 maxFps × ref（超了脚会滑）；
 * ③ 每个 PropSprite 有路径、文件存在；每个 LedgerKind 在 ledgerLayer 的画法表里有项，用到的精灵存在（路迹除外）；
 * ④ 物种画廊（dev/gen00.ts 的 GALLERY_SPECIES）覆盖了每个物种（领头的 patriarch 除外）；
 * ⑤ 台账兼容：旧格式（五种旧种类、无 name）的 gen_ledger_v1 原样读进来、原样写出去，新种类与 name 能读写，版本号仍是 1；
 * ⑥ QA 钩子 placeholders() 存在。
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const fails = [];
const fail = (m) => fails.push(m);
const load = (code) => import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const bundle = async (rel) => load((await build({ entryPoints: [join(root, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' })).outputFiles[0].text);

const types = readFileSync(join(root, 'src/data/chapters/types.ts'), 'utf8');
const unionOf = (name) => {
  const m = new RegExp(`export type ${name} =([^;]*);`).exec(types);
  return m ? [...m[1].replace(/\/\/[^\n]*/g, '').matchAll(/'([a-z0-9_]+)'/g)].map((x) => x[1]) : [];
};
const dups = (arr) => arr.filter((x, i) => arr.indexOf(x) !== i);

/** 读 webp 宽高（VP8 / VP8L / VP8X 三种头）。 */
function webpSize(file) {
  const b = readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') return null;
  const t = b.toString('ascii', 12, 16);
  if (t === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  if (t === 'VP8L') { const v = b.readUInt32LE(21); return { w: 1 + (v & 0x3fff), h: 1 + ((v >> 14) & 0x3fff) }; }
  if (t === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  return null;
}
const spritePath = (p) => join(root, 'public', p.replace(/^\//, ''));

const species = unionOf('MoverSpecies');
const props = unionOf('PropSprite');
const kinds = unionOf('LedgerKind');
if (species.length < 5) fail('读不到 MoverSpecies 联合类型（types.ts 改了写法？）');
for (const [what, arr] of [['MoverSpecies', species], ['PropSprite', props], ['LedgerKind', kinds]]) {
  const d = dups(arr);
  if (d.length) fail(`${what} 里有重复名：${[...new Set(d)].join('、')}`);
}

// ① 物种
const M = await bundle('src/engine/shell/mover.ts');
const B = await bundle('src/engine/shell/spriteBank.ts');
for (const sp of species) {
  const spec = M.MOVER_SPECS[sp];
  if (!spec) { fail(`物种 ${sp}：MOVER_SPECS（mover.ts）没有对应项`); continue; }
  if (!(spec.bodyH > 0 && spec.ref > 0 && spec.maxFps > 0 && spec.natural > 0)) fail(`物种 ${sp}：规格里有非正数（${JSON.stringify(spec)}）`);
  // ② 速度上限
  if (spec.natural * 1.3 > spec.maxFps * spec.ref + 1e-9) fail(`物种 ${sp}：Herd 速度上限 natural×1.3=${(spec.natural * 1.3).toFixed(2)} 超过步频上限 maxFps×ref=${(spec.maxFps * spec.ref).toFixed(2)}（脚会滑）`);
  if (sp === 'cattle') continue;
  const sh = B.SHEET_SPECS[sp];
  if (!sh) { fail(`物种 ${sp}：图集登记（spriteBank.ts SHEET_SPECS）没有对应项`); continue; }
  const want = spec.kind === 'human' ? [6, 5] : spec.kind === 'sheep' ? [4, 4] : null;
  if (!want || sh.cols !== want[0] || sh.rows !== want[1]) fail(`物种 ${sp}：图集 ${sh.cols}×${sh.rows} 与种类 ${spec.kind} 的选行规则不符（人物 6×5、牲畜 4×4）`);
  const f = spritePath(sh.path);
  if (!existsSync(f)) { fail(`物种 ${sp}：图集文件 ${sh.path} 不存在`); continue; }
  const sz = webpSize(f);
  if (!sz) { fail(`物种 ${sp}：读不出 ${sh.path} 的尺寸`); continue; }
  if (sz.w % sh.cols !== 0 || sz.h % sh.rows !== 0) fail(`物种 ${sp}：${sh.path} 尺寸 ${sz.w}×${sz.h} 不能整除 ${sh.cols}×${sh.rows}`);
}
for (const k of Object.keys(M.MOVER_SPECS)) if (!species.includes(k)) fail(`MOVER_SPECS 里有「${k}」，但 MoverSpecies 联合类型里没有`);
for (const k of Object.keys(B.SHEET_SPECS)) if (k !== 'heading' && !species.includes(k)) fail(`SHEET_SPECS 里有「${k}」，但 MoverSpecies 联合类型里没有`);
const srcOf = (rel) => readFileSync(join(root, rel), 'utf8');
for (const rel of ['src/engine/shell/mover.ts', 'src/engine/shell/spriteBank.ts']) {
  // 源码里同一个键写了两遍（对象字面量后一个悄悄盖掉前一个）
  const s = srcOf(rel); const a = s.indexOf(rel.includes('mover') ? 'export const MOVER_SPECS' : 'export const SHEET_SPECS');
  const seg = s.slice(a, s.indexOf('\n};', a));
  const names = [...seg.matchAll(rel.includes('mover') ? /(?:^|[\s,{])([a-z][a-z0-9_]*):\s*(?:PLAIN|MAIN|\{)/gm : /(?:^|[\s,{])([a-z][a-z0-9_]*):\s*(?:H\(|A\(|\{)/gm)].map((x) => x[1]).filter((x) => !['kind', 'bodyH', 'ref', 'maxFps', 'natural', 'path', 'cols', 'rows'].includes(x));
  const d = dups(names);
  if (d.length) fail(`${rel}：物种登记里重复写了：${[...new Set(d)].join('、')}`);
}

// ③ 静物与台账画法
for (const p of props) {
  const path = B.PROP_SPRITE_PATHS[p];
  if (!path) { fail(`静物 ${p}：PROP_SPRITE_PATHS 没有对应项`); continue; }
  if (!existsSync(spritePath(path))) fail(`静物 ${p}：文件 ${path} 不存在`);
}
for (const k of Object.keys(B.PROP_SPRITE_PATHS)) if (!props.includes(k)) fail(`PROP_SPRITE_PATHS 里有「${k}」，但 PropSprite 联合类型里没有`);
const L = await bundle('src/engine/shell/ledgerLayer.ts');
for (const k of kinds) {
  const look = L.LEDGER_LOOKS[k];
  if (!look) { fail(`台账种类 ${k}：ledgerLayer.ts 没有画法`); continue; }
  if (k !== 'road' && (!look.sprite || !props.includes(look.sprite) || !existsSync(spritePath(`/sprites/${look.sprite}.webp`)))) fail(`台账种类 ${k}：画法用的精灵 ${look.sprite} 不在 PropSprite 里或文件不存在`);
  if (!look.note) fail(`台账种类 ${k}：画法没写 note（用了替代图必须写明）`);
}
for (const k of Object.keys(L.LEDGER_LOOKS)) if (!kinds.includes(k)) fail(`LEDGER_LOOKS 里有「${k}」，但 LedgerKind 联合类型里没有`);

// ④ 画廊覆盖
{
  const G = await bundle('src/data/chapters/dev/gen00.ts');
  const have = new Set(G.GALLERY_SPECIES);
  for (const sp of species) if (sp !== 'patriarch' && !have.has(sp)) fail(`物种画廊（dev/gen00.ts GALLERY_SPECIES）没有 ${sp}`);
  for (const sp of have) if (!species.includes(sp)) fail(`物种画廊里有「${sp}」，但它不是登记的物种`);
  const d = dups(G.GALLERY_SPECIES);
  if (d.length) fail(`物种画廊里重复：${d.join('、')}`);
}

// ⑤ 台账兼容
{
  const T = await bundle('src/game/shell/ledger.ts');
  const old = { v: 1, chapters: { 13: { ch: 13, doneAt: 5, marks: [
    { kind: 'road', at: { site: 'bethel' }, to: 'hebron' }, { kind: 'altar', at: { site: 'bethel', dx: 5 }, tag: '示意' },
    { kind: 'well', at: { site: 'a' } }, { kind: 'pillar', at: { site: 'b' } }, { kind: 'grave', at: { site: 'c' } }] } } };
  const raw = JSON.stringify(old);
  const parsed = T.parseLedger(raw);
  if (!parsed || JSON.stringify(parsed) !== raw) fail('台账兼容：旧格式（五种旧种类、无 name）读进来再写出去不一致');
  if (T.LEDGER_VERSION !== 1 || T.LEDGER_KEY !== 'gen_ledger_v1') fail('台账：版本号或存储键变了（必须仍是 1 / gen_ledger_v1）');
  const neu = { v: 1, chapters: { 6: { ch: 6, doneAt: 1, marks: kinds.map((k) => ({ kind: k, at: { site: 's' }, name: `名-${k}` })) } } };
  const back = T.parseLedger(JSON.stringify(neu));
  if (!back || JSON.stringify(back) !== JSON.stringify(neu)) fail('台账：新种类 / name 写入后读不回来（或被丢掉）');
  if (kinds.join() !== T.LEDGER_KINDS.join()) fail('台账：ledger.ts 的 LEDGER_KINDS 与 types.ts 的 LedgerKind 不一致');
}

// ⑥ QA 钩子
if (!/placeholders:\s*\(\)/.test(srcOf('src/game/shell/qa.ts'))) fail('QA 钩子 window.__game 没有 placeholders()（src/game/shell/qa.ts）');
if (!/placeholders\?:\s*\{\s*id: string; note: string\s*\}\[\]/.test(types)) fail('ChapterDef 没有可选字段 placeholders?: { id: string; note: string }[]');

if (fails.length) {
  console.error(`物种登记审计未通过（${fails.length} 处）：\n  - ${fails.join('\n  - ')}`);
  process.exit(1);
}
console.log(`物种登记审计通过：${species.length} 个物种（图集尺寸、规格、速度上限、画廊覆盖）、${props.length} 个静物、${kinds.length} 个台账种类、旧台账兼容、placeholders 钩子`);
