#!/usr/bin/env node
/**
 * 章名表门禁（并入 npm run audit / check）：src/data/chapterNav.ts
 * ① 章号 1–50 连续；标题、范围非空；
 * ② 经文范围合法：末节不超过该章节数（GENESIS_VERSE_COUNTS）；无「另…/名册取…」说明且起点在章首的，末节必须等于全章节数；
 * ③ 标题与范围和 docs/chapters/INDEX.md 第一部分总表逐条一致（INDEX 改了这里没跟着改就红）。
 * 加 --mutate 只用于自检：故意让第 2 章标题与 INDEX 不同，应当变红。
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadNav, root } from './nav-lib.mjs';
import { loadIndex } from './scripture-lib.mjs';

const mutate = process.argv.includes('--mutate') ? [["title: '安息日与伊甸园'", "title: '安息日与园'"]] : [];
const { CHAPTER_NAV } = await loadNav(mutate);
const { GENESIS_VERSE_COUNTS } = await loadIndex();
/** INDEX 明确只取部分经文、又没写说明的章（审阅过）：末节可以小于全章节数。新增要有理由。 */
const PARTIAL = new Set([22]);
const fails = [];
const fail = (m) => fails.push(m);

if (CHAPTER_NAV.length !== 50) fail(`应有 50 条，实际 ${CHAPTER_NAV.length}`);
CHAPTER_NAV.forEach((e, i) => {
  if (e.n !== i + 1) fail(`第 ${i + 1} 条章号是 ${e.n}，应连续 1–50`);
  if (!e.title?.trim()) fail(`第 ${e.n} 章标题为空`);
  const m = /^(\d+):(\d+)–(?:(\d+):)?(\d+)/.exec(e.range || '');
  if (!m) return fail(`第 ${e.n} 章经文范围写法不对：${e.range}`);
  const [, c1, v1, c2, v2] = m.map((x) => (x === undefined ? x : Number(x)));
  const endCh = c2 ?? c1;
  const count = GENESIS_VERSE_COUNTS[endCh];
  if (c1 !== e.n) fail(`第 ${e.n} 章范围起点章号是 ${c1}`);
  if (v2 > count) fail(`第 ${e.n} 章范围末节 ${endCh}:${v2} 超过该章节数 ${count}`);
  const plain = e.range === `${c1}:${v1}–${c2 ? c2 + ':' : ''}${v2}`;
  if (plain && !c2 && v2 !== count && !PARTIAL.has(e.n)) fail(`第 ${e.n} 章范围 ${e.range} 末节应等于全章节数 ${count}（若只取一部分，请像 INDEX 那样写明说明）`);
});

// ③ 与 INDEX 第一部分逐条一致
const idx = readFileSync(resolve(root, 'docs/chapters/INDEX.md'), 'utf8').split('\n');
const start = idx.findIndex((l) => l.startsWith('## 一、总表'));
const table = new Map();
for (const l of idx.slice(start)) {
  if (l.startsWith('## ') && !l.startsWith('## 一')) break;
  const m = /^\| (\d+) \| ([^|]+?) \| ([^|]+?) \|/.exec(l);
  if (m) table.set(Number(m[1]), { title: m[2], range: m[3] });
}
if (table.size !== 50) fail(`INDEX 第一部分总表应有 50 行，读到 ${table.size}`);
CHAPTER_NAV.forEach((e) => {
  const t = table.get(e.n);
  if (!t) return;
  if (t.title !== e.title) fail(`第 ${e.n} 章标题与 INDEX 不一致：表「${e.title}」 / INDEX「${t.title}」`);
  if (t.range !== e.range) fail(`第 ${e.n} 章经文范围与 INDEX 不一致：表「${e.range}」 / INDEX「${t.range}」`);
});

if (fails.length) {
  console.error('❌ 章名表门禁未通过：\n' + fails.map((f) => '  - ' + f).join('\n'));
  process.exit(1);
}
console.log('✅ 章名表门禁通过（50 章；章号连续、范围合法、与 INDEX 逐条一致）');
