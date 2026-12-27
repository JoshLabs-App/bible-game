#!/usr/bin/env node
/**
 * 经文引用检查：扫描 docs/chapters/ch*.md 里所有「【章:节】原句」，与 src/data/scripture 生成数据逐条比对。
 * 用法：node scripts/check-scripture-refs.mjs [docs/chapters/ch22.md ...]   （默认全部）
 *       加 --verbose 同时列出「不全」项；有「不一致」时退出 1（供建造工人、盲审者用；不并入 npm run check）。
 * 判定（节号不是经文的一部分；【】后的文字取到下一个【或行尾，去掉首尾空白）：
 *   一致   —— 文字以该节原文开头（后面跟的是稿里的括号说明、」、提示等，不算错）
 *   不全   —— 文字是该节原文的开头一截（稿里节选或被行内说明截断；标「节选」的不算）
 *   不一致 —— 其余：改字、漏字、加字、节号对不上、章里没有这一节
 *   仅标节号 —— 【】后是说明而非引文（与原文开头相同的字不足 2 个，或以「整节」「回顾卡」「至」「与」等标签词、标点开头），不比对
 *   空     —— 【】后没有文字（如「【27:6】至【27:17】」只是范围），不比对
 * 只查「【章:节】」写法；散在句子里的「…」短引文不查（噪声太大，需人看；误引多出在这类，见 docs/chapters/INDEX.md 易错清单第一条）。
 * 章号取稿名 chNN 的 NN；稿里写别章的节号（如 3:21）按稿里写的章号比对。
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { loadGeneratedChapters, root } from './scripture-lib.mjs';

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const dir = join(root, 'docs/chapters');
const files = args.filter((a) => !a.startsWith('--')).length
  ? args.filter((a) => !a.startsWith('--'))
  : readdirSync(dir).filter((f) => /^ch\d+\.md$/.test(f)).sort().map((f) => join(dir, f));

const data = await loadGeneratedChapters();
const norm = (s) => s.replace(/[\s　]+$/u, '').replace(/^[\s　]+/u, '');
const LABEL = /^(整节|回顾卡|同上|首次|已出现|至|与|的卡|读完|点|按次序|——|（|\*\*|[，。；：、|])/u;
const stats = { 一致: 0, 不全: 0, 不一致: 0, 仅标节号: 0, 空: 0, 节选: 0 };
const bad = [], partial = [];

for (const f of files) {
  const lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const re = /【(\d+):(\d+)( 节选)?】/g;
    const marks = [...line.matchAll(re)];
    marks.forEach((m, k) => {
      const ch = Number(m[1]), v = Number(m[2]);
      const end = k + 1 < marks.length ? marks[k + 1].index : line.length;
      const text = norm(line.slice(m.index + m[0].length, end));
      const where = `${basename(f)}:${i + 1} 【${ch}:${v}】`;
      if (m[3]) { stats.节选++; return; }
      if (!text) { stats.空++; return; }
      const verse = data[ch]?.verses[v - 1];
      if (!verse) { stats.不一致++; bad.push(`${where} 数据里没有这一节`); return; }
      const truth = norm(verse.t);
      if (text.startsWith(truth)) { stats.一致++; return; }
      if (truth.startsWith(text)) { stats.不全++; partial.push(`${where} 只有前 ${text.length}/${truth.length} 字：${text.slice(0, 30)}`); return; }
      let p = 0; while (p < text.length && p < truth.length && text[p] === truth[p]) p++;
      // 纯节号标注（【13:8】后跟「整节（…）」「回顾卡」「至」「与」标点等说明，不是引文）不比对
      if (p < 2 || LABEL.test(text)) { stats.仅标节号++; if (process.env.DBG) console.log(where, text.slice(0, 14)); return; }
      stats.不一致++;
      bad.push(`${where} 第 ${p + 1} 字起不同\n    稿：${text.slice(Math.max(0, p - 6), p + 14)}\n    原：${truth.slice(Math.max(0, p - 6), p + 14)}`);
    });
  });
}
console.log(`扫描 ${files.length} 份稿：` + Object.entries(stats).map(([k, n]) => `${k} ${n}`).join('，'));
if (bad.length) console.log('\n不一致：\n' + bad.join('\n'));
if (verbose && partial.length) console.log('\n不全：\n' + partial.join('\n'));
else if (partial.length) console.log(`\n（另有 ${partial.length} 条「不全」，加 --verbose 列出）`);
process.exit(bad.length ? 1 : 0);
