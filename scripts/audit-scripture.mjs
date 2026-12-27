#!/usr/bin/env node
/**
 * 经文数据门禁（并入 npm run audit / npm run check）：
 * ① 生成文件与 gen-scripture.mjs 输出逐字一致（有人手改就红）；
 * ② 创世记 50 章齐全，每章节数、每节原文与 bible.json 一致；
 * ③ 另一条独立路径：直接用正则从生成的 .ts 文本里抠出每节字符串，逐章对比字数与特殊符号（「」『』〔〕）个数；
 * ④ index.ts：50 章懒加载表齐全、不静态引入章文件、节数表与 bible.json 一致；
 * ⑤ 报告体积（单章与总量）。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { renderAll, readGenesis, OUT_DIR, pad } from './gen-scripture.mjs';
import { loadGeneratedChapters, loadIndex, root } from './scripture-lib.mjs';

const fails = [];
const fail = (m) => fails.push(m);
const truth = readGenesis();

// ①
const files = renderAll();
for (const [p, s] of Object.entries(files)) {
  let cur = null;
  try { cur = readFileSync(join(root, p), 'utf8'); } catch {}
  if (cur !== s) fail(`${p} 缺失或与脚本输出不一致（不要手改；运行 node scripts/gen-scripture.mjs）`);
}
const onDisk = readdirSync(join(root, OUT_DIR)).filter((f) => f.endsWith('.ts'));
if (onDisk.length !== 51) fail(`${OUT_DIR} 下应有 51 个 .ts（50 章 + index），实际 ${onDisk.length}`);

// ②
const gen = await loadGeneratedChapters();
const marks = ['「', '」', '『', '』', '〔', '〕', '　'];
const count = (s, ch) => s.split(ch).length - 1;
truth.forEach((arr, i) => {
  const c = i + 1, d = gen[c];
  if (!d || d.chapter !== c || d.book !== 'GEN') return fail(`第 ${c} 章数据缺失或章号不对`);
  if (d.verseCount !== arr.length || d.verses.length !== arr.length) fail(`第 ${c} 章节数 ${d.verses.length}/${d.verseCount} ≠ bible.json ${arr.length}`);
  arr.forEach((t, j) => {
    if (d.verses[j]?.v !== j + 1) fail(`${c}:${j + 1} 节号次序不对`);
    if (d.verses[j]?.t !== t) fail(`${c}:${j + 1} 原文与 bible.json 不一致`);
  });
  // ③ 独立路径：从文本里正则抠
  const text = readFileSync(join(root, OUT_DIR, `ch${pad(c)}.ts`), 'utf8');
  const got = [...text.matchAll(/\{ v: (\d+), t: ("(?:[^"\\]|\\.)*") \},/g)].map((m) => JSON.parse(m[2]));
  if (got.length !== arr.length) fail(`${c} 章（独立读取）节数 ${got.length} ≠ ${arr.length}`);
  const chars = (xs) => xs.reduce((n, t) => n + [...t].length, 0);
  if (chars(got) !== chars(arr)) fail(`${c} 章（独立读取）字数 ${chars(got)} ≠ ${chars(arr)}`);
  for (const m of marks) {
    const a = arr.reduce((n, t) => n + count(t, m), 0), b = got.reduce((n, t) => n + count(t, m), 0);
    if (a !== b) fail(`${c} 章符号「${m}」个数 ${b} ≠ ${a}`);
  }
});

// ④
const idxSrc = readFileSync(join(root, OUT_DIR, 'index.ts'), 'utf8');
if (/^import .*from '\.\/ch\d+'/m.test(idxSrc)) fail('index.ts 静态引入了章文件（会把各章打进同一个包）');
const idx = await loadIndex();
if (idx.GENESIS_CHAPTER_COUNT !== 50) fail('GENESIS_CHAPTER_COUNT ≠ 50');
for (let c = 1; c <= 50; c++) {
  if (typeof idx.GENESIS_LOADERS[c] !== 'function') fail(`索引缺第 ${c} 章加载器`);
  else if ((await idx.GENESIS_LOADERS[c]()).chapter !== c) fail(`索引第 ${c} 章加载到别章`);
  if (idx.GENESIS_VERSE_COUNTS[c] !== truth[c - 1].length) fail(`索引节数表第 ${c} 章不对`);
}
if (Object.keys(idx.GENESIS_LOADERS).length !== 50) fail('索引章数不是 50');

// ⑤
const sizes = onDisk.filter((f) => f !== 'index.ts').map((f) => [f, statSync(join(root, OUT_DIR, f)).size]);
const total = sizes.reduce((n, [, s]) => n + s, 0) + statSync(join(root, OUT_DIR, 'index.ts')).size;
const max = sizes.reduce((a, b) => (b[1] > a[1] ? b : a)), min = sizes.reduce((a, b) => (b[1] < a[1] ? b : a));

if (fails.length) {
  console.error(`scripture 门禁失败（${fails.length} 项）：\n- ` + fails.slice(0, 40).join('\n- '));
  process.exit(1);
}
console.log(`scripture 门禁通过：50 章、${truth.reduce((n, a) => n + a.length, 0)} 节；总体积 ${(total / 1024).toFixed(1)} KB（单章 ${(min[1] / 1024).toFixed(1)}–${(max[1] / 1024).toFixed(1)} KB，最大 ${max[0]}）`);
