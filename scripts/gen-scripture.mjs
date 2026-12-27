#!/usr/bin/env node
/**
 * 生成创世记 50 章经文数据：public/scripture/bible.json -> src/data/scripture/genesis/chNN.ts + index.ts
 * 用法：node scripts/gen-scripture.mjs          写文件
 *       node scripts/gen-scripture.mjs --check  只比对，不一致退出 1
 * 同输入同输出：不读系统时间。GENERATED_ON 是手动维护的「数据生成日期」，只在重新生成并有内容变化时改。
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
export const BIBLE_PATH = 'public/scripture/bible.json';
export const OUT_DIR = 'src/data/scripture/genesis';
export const GENERATED_ON = '2026-12-23';
const HEADER = '// 自动生成，勿手改。由 scripts/gen-scripture.mjs 从 ' + BIBLE_PATH + ' 生成；重新生成：node scripts/gen-scripture.mjs\n';

export const pad = (n) => String(n).padStart(2, '0');

export function readGenesis() {
  const gen = JSON.parse(readFileSync(join(root, BIBLE_PATH), 'utf8')).GEN;
  const chapters = [];
  for (let c = 1; c <= 50; c++) {
    const arr = gen[String(c)];
    if (!Array.isArray(arr) || arr.length === 0) throw new Error(`bible.json 缺创世记第 ${c} 章`);
    chapters.push(arr);
  }
  if (Object.keys(gen).length !== 50) throw new Error('创世记章数不是 50');
  return chapters;
}

function renderChapter(c, arr) {
  const lines = arr.map((t, i) => `    { v: ${i + 1}, t: ${JSON.stringify(t)} },`).join('\n');
  return `${HEADER}import type { ChapterScripture } from '../types';

export const GEN_CH${pad(c)}: ChapterScripture = {
  book: 'GEN',
  chapter: ${c},
  verseCount: ${arr.length},
  source: '${BIBLE_PATH} GEN["${c}"]；生成日期 ${GENERATED_ON}；和合本原文逐字',
  verses: [
${lines}
  ],
};
`;
}

function renderIndex(chapters) {
  const loaders = chapters.map((_, i) => `  ${i + 1}: () => import('./ch${pad(i + 1)}').then((m) => m.GEN_CH${pad(i + 1)}),`).join('\n');
  const counts = chapters.map((a, i) => `  ${i + 1}: ${a.length},`).join('\n');
  return `${HEADER}import type { ChapterScripture } from '../types';

/** 按章懒加载：每章是独立的动态导入块，不会打进别章的包。 */
export const GENESIS_LOADERS: Readonly<Record<number, () => Promise<ChapterScripture>>> = {
${loaders}
};

/** 章数与每章节数（校验用，体积很小，可同步引用）。 */
export const GENESIS_CHAPTER_COUNT = ${chapters.length};
export const GENESIS_VERSE_COUNTS: Readonly<Record<number, number>> = {
${counts}
};
`;
}

/** 返回 { 相对路径: 内容 } */
export function renderAll() {
  const chapters = readGenesis();
  const out = {};
  chapters.forEach((arr, i) => { out[`${OUT_DIR}/ch${pad(i + 1)}.ts`] = renderChapter(i + 1, arr); });
  out[`${OUT_DIR}/index.ts`] = renderIndex(chapters);
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = renderAll();
  if (process.argv.includes('--check')) {
    const bad = Object.entries(files).filter(([p, s]) => !existsSync(join(root, p)) || readFileSync(join(root, p), 'utf8') !== s);
    if (bad.length) { console.error('生成文件与脚本输出不一致：\n' + bad.map(([p]) => '  ' + p).join('\n')); process.exit(1); }
    console.log(`gen-scripture --check：${Object.keys(files).length} 个文件一致`);
  } else {
    mkdirSync(join(root, OUT_DIR), { recursive: true });
    for (const [p, s] of Object.entries(files)) writeFileSync(join(root, p), s);
    console.log(`已写入 ${Object.keys(files).length} 个文件到 ${OUT_DIR}`);
  }
}
