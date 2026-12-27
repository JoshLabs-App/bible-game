#!/usr/bin/env node
/**
 * 章节外壳静态审计（并入 npm run audit，从而并入 npm run check）：
 * ① 章登记表没过期、章数据合规（转调 gen-chapter-index.mjs --check）；
 * ② 行为锁定：外壳 Mover（src/engine/shell/mover.ts）对固定随机轨迹的逐帧输出摘要必须等于黄金摘要（最初由迁移前的第 13 章 Mover 算出）；
 * ③ 台账（ledger.ts）读写：往返一致、坏数据 / 旧版本 / 超出章号都当没有、单章损坏只丢该章、存储报错不抛；
 * ④ 源码门禁（扫外壳、模板、章数据目录）：禁止布尔朝向（face: 1、face === 1、flipX: face）、Math.abs(Math.sin( 当位移（门禁 5）、
 *    外壳以外 new Mover(（会动的东西只能经外壳创建）、moverDraw/spriteBank 以外直接 drawSheet( / drawStatic( / drawImage(（人物与牲畜只能经统一画法）、
 *    界面与开发页里出现 Emoji。
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const fails = [];
const fail = (m) => fails.push(m);
const load = (code) => import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const bundle = async (rel) => load((await build({ entryPoints: [join(root, rel)], bundle: true, format: 'esm', platform: 'node', write: false })).outputFiles[0].text);

// ① 登记表
{
  const r = spawnSync(process.execPath, [join(root, 'scripts/gen-chapter-index.mjs'), '--check'], { encoding: 'utf8' });
  if (r.status !== 0) fail(`章登记表检查没过：\n${(r.stderr || r.stdout).trim().split('\n').map((l) => '    ' + l).join('\n')}`);
}

// ② Mover 行为锁定：外壳 Mover 对同一条随机轨迹（5 个物种 × 3 个种子 × 1500 帧：snap / chase / follow、不同镜头）的逐帧输出
//    （速度、朝向、走停、步态、步幅比、moverFrame 选行选帧镜像）算一个摘要，必须等于 scripts/golden/mover-trace.json。
//    摘要最初由第 13 章专用 Mover（B0-5b 迁移前）算出，迁移时两份逐帧逐字段一致后才写入——之后谁改了朝向 / 步态逻辑，这里就红。
//    （要有意改 Mover：先在汇报里说明，再用 `node scripts/audit-shell.mjs --update-golden` 重写摘要。）
{
  const B = await bundle('src/engine/shell/mover.ts');
  const { traceDigest } = await import('./golden/mover-trace-lib.mjs');
  const { digest, frames } = traceDigest(B);
  const goldenFile = join(root, 'scripts/golden/mover-trace.json');
  if (process.argv.includes('--update-golden')) { writeFileSync(goldenFile, JSON.stringify({ digest, frames }, null, 1) + '\n'); console.log('已重写 Mover 黄金摘要'); }
  else {
    const g = JSON.parse(readFileSync(goldenFile, 'utf8'));
    if (frames !== g.frames) fail(`Mover 行为锁定：轨迹帧数 ${frames} ≠ ${g.frames}`);
    else if (digest !== g.digest) fail('Mover 行为锁定：朝向 / 步态 / 选帧的输出和黄金摘要不一致（改了 mover.ts 或 facing.ts 的逻辑？）');
  }
}

// ③ 台账
{
  const L = await bundle('src/game/shell/ledger.ts');
  const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), m }; };
  const store = mem();
  const led = new L.Ledger(store);
  if (led.isDone(13)) fail('台账：空账本不该有第 13 章');
  const marks = [{ kind: 'altar', at: { site: 'bethel', dx: 5, dy: -2 }, tag: '示意' }, { kind: 'road', at: { site: 'bethel' }, to: 'hebron' }];
  led.complete(13, marks, 1000);
  led.complete(13, marks, 2000); // 重玩覆盖，不叠加
  const again = new L.Ledger(store);
  if (JSON.stringify(again.marks(13)) !== JSON.stringify(marks)) fail('台账：写入后重新读取与原来不一致（或重玩叠加了）');
  if (again.doneChapters().join() !== '13') fail(`台账：已完成章应为 13，实际 ${again.doneChapters()}`);
  if (store.m.size !== 1 || !store.m.has('gen_ledger_v1')) fail(`台账：存储键应只有 gen_ledger_v1，实际 ${[...store.m.keys()]}`);
  for (const [name, raw] of [['不是 JSON', '{坏'], ['版本不对', JSON.stringify({ v: 9, chapters: {} })], ['空对象', '{}'], ['数组', '[]'], ['null', 'null']]) {
    if (L.parseLedger(raw) !== null) fail(`台账：${name}应当作没有账本`);
  }
  const mixed = L.parseLedger(JSON.stringify({ v: 1, chapters: { 13: { ch: 13, doneAt: 1, marks: [{ kind: 'altar', at: { site: 'a' } }, { kind: 'bogus', at: { site: 'a' } }, { kind: 'well', at: {} }] }, 14: { ch: 99, doneAt: 1, marks: [] }, 77: { ch: 77, doneAt: 1, marks: [] }, 15: 'x' } }));
  if (!mixed || Object.keys(mixed.chapters).join() !== '13' || mixed.chapters['13'].marks.length !== 1) fail(`台账：单章损坏应只丢该章 / 该条，实际 ${JSON.stringify(mixed)}`);
  const bad = new L.Ledger({ getItem() { throw new Error('禁用'); }, setItem() { throw new Error('满了'); }, removeItem() { throw new Error('禁用'); } });
  try { bad.complete(1, []); } catch (e) { fail(`台账：存储报错不该抛出，实际 ${e.message}`); }
  if (!bad.isDone(1)) fail('台账：存储写不进时，本次会话内仍应记得刚完成的章');
}

// ④ 源码门禁
{
  const walk = (dir, out = []) => {
    if (!existsSync(dir)) return out;
    for (const n of readdirSync(dir)) { const f = join(dir, n); if (statSync(f).isDirectory()) walk(f, out); else if (/\.(ts|html|css)$/.test(n)) out.push(f); }
    return out;
  };
  const files = ['src/data/chapters', 'src/game/templates', 'src/game/shell', 'src/engine/shell', 'src/ui/shell'].flatMap((d) => walk(join(root, d))).concat(join(root, 'shell-dev.html'));
  const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;
  const RULES = [
    [/\bface\s*:\s*-?1\b|\bface\s*===?\s*-?1\b|\bflipX\s*:\s*face\b|\.face\b/, '布尔朝向（face: 1 / flipX: face）：朝向只能是由速度差分得出的弧度', null],
    [/Math\.abs\(\s*Math\.sin\(/, 'Math.abs(Math.sin( 当位移（门禁 5：零弹跳）', /engine\/shell\/overlaysFx\.ts$/], // overlaysFx.ts 里是尘沙的哈希噪声，不是位移
    [/\bnew Mover\(/, '外壳以外 new Mover(：会动的东西只能经 MoverRegistry.spawn（章数据 movers / herds 声明）创建', /engine\/shell\/(mover|herd)\.ts$/],
    [/\.drawSheet\(/, '直接画人物 / 牲畜的图集：只能经 moverDraw.ts 的统一画法', /engine\/shell\/(moverDraw|spriteBank)\.ts$/],
    [/\.drawStatic\(/, '直接画单帧精灵：只有统一画法与布景（renderer.ts 按章数据 props 画）可以', /engine\/shell\/(moverDraw|spriteBank|renderer)\.ts$/],
    [/\bdrawImage\(/, '直接 drawImage：只有精灵库与叠层（雾、园子、台账）可以', /engine\/shell\/(spriteBank|garden|overlays|overlaysFx|ledgerLayer)\.ts$/],
  ];
  for (const f of files) {
    const rel = relative(root, f);
    const src = readFileSync(f, 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:])\/\/.*$/gm, '$1');
    for (const [re, msg, allow] of RULES) {
      if (allow && allow.test(rel)) continue;
      const m = re.exec(code);
      if (m) fail(`${rel}：${msg}（${m[0]}）`);
    }
    if (EMOJI.test(src)) fail(`${rel}：界面里不许用 Emoji 图标`);
  }
}

// ⑤ 模板按需载入约定（chapter.html 的所有模板都走 loaders，首屏只带外壳）：
//    线上模板表（templates/index.ts）里每个模板 id 必须在 templates/loaders.ts 有一行 `<id>: () => import(...)`；
//    线上页面入口（chapterMain.ts、shellApp.ts）对 game/templates 只许引 loaders，不许静态引 index 或某个模板文件。
{
  const idx = readFileSync(join(root, 'src/game/templates/index.ts'), 'utf8');
  const ld = readFileSync(join(root, 'src/game/templates/loaders.ts'), 'utf8').replace(/\/\/.*$/gm, '');
  const body = /export const TEMPLATES[^=]*=\s*\{([^}]*)\}/.exec(idx)?.[1];
  if (!body) fail('模板按需载入：读不出 templates/index.ts 的 TEMPLATES 表');
  else for (const id of [...body.matchAll(/(?:^|,)\s*['"]?([A-Za-z-]+)['"]?\s*:/g)].map((m) => m[1])) {
    if (!new RegExp(`(^|[\\s{,])['"]?${id}['"]?\\s*:\\s*\\(\\)\\s*=>\\s*import\\(`).test(ld)) fail(`模板按需载入：模板 ${id} 在 templates/index.ts 登记了，templates/loaders.ts 里没有 \`${id}: () => import(...)\`（chapter.html 靠 loaders 按需载入模板）`);
  }
  for (const rel of ['src/ui/shell/chapterMain.ts', 'src/ui/shell/shellApp.ts']) {
    const src = readFileSync(join(root, rel), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    for (const m of src.matchAll(/(?:from|import\()\s*['"]([^'"]*game\/templates\/[^'"]*)['"]/g)) if (!/\/loaders$/.test(m[1])) fail(`${rel}：线上页面只许引 game/templates/loaders（按需载入），不许静态引 ${m[1]}`);
  }
}

if (fails.length) { console.error('外壳审计未通过：\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('外壳审计通过：登记表新鲜、Mover 行为锁定、台账读写、源码门禁、模板按需载入');
