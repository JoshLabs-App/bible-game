#!/usr/bin/env node
/**
 * 第 13 章试玩样板的专项门禁（并入 npm run audit）。
 * ① 数据文件里 18 节与 public/scripture/bible.json 的 GEN 13 逐字一致；
 * ② 神的话（13:14–17）只出现在经文数据文件里：别处的源码里不能有这几节的整段文字，也不能有神的形象精灵；
 * ③ 罗得、牧人、迦南人没有台词字段；
 * ④ 所多玛只引用倾覆以前的城区精灵（不引用 sodom_ruins / burnt_ruin_house）；
 * ⑤ 本章的地图方位取自 MIDDLE_EAST_SITES 的三个点（原坐标没被改）；引用的精灵文件和地面贴图、区域裁片都存在且不用整张大图；本章没有 holy_fire、军盔军盾。
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const fails = [];
const fail = (m) => fails.push(m);

// ① 逐字
const bible = JSON.parse(readFileSync(join(root, 'public/scripture/bible.json'), 'utf8'));
const truth = bible.GEN['13'];
const { outputFiles } = await build({
  entryPoints: [join(root, 'src/data/ch13/ch13Scripture.ts')],
  bundle: true, format: 'esm', platform: 'node', write: false,
});
const mod = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
const mine = mod.CH13_VERSES;
if (!Array.isArray(mine) || mine.length !== 18 || truth.length !== 18) fail(`经文节数不对：数据 ${mine?.length}，bible.json ${truth.length}（应为 18）`);
else truth.forEach((v, i) => { if (mine[i] !== v) fail(`13:${i + 1} 与 bible.json 不一致\n  数据：${mine[i]}\n  原文：${v}`); });

// 收集本章源码（不含经文数据文件、不含本脚本）
function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const n of readdirSync(dir)) {
    const f = join(dir, n);
    if (statSync(f).isDirectory()) walk(f, out); else if (/\.(ts|css|html)$/.test(n)) out.push(f);
  }
  return out;
}
const dirs = [...['data', 'game', 'engine', 'ui'].map((d) => join(root, 'src', d, 'ch13')), ...['src/data/chapters', 'src/game/shell', 'src/game/templates', 'src/engine/shell', 'src/ui/shell'].map((d) => join(root, d))];
// 本章用到的共享地面（不含取样常量里的地理折线，只扫引用素材的部分在下面 ⑤）
const scriptureFile = join(root, 'src/data/ch13/ch13Scripture.ts');
const code = [...dirs.flatMap((d) => walk(d)), join(root, 'ch13.html')].filter((f) => f !== scriptureFile && existsSync(f));
const strip = (t) => t.replace(/[\s，。；：、「」『』？！〔〕（）,.;:'"?!()\[\]]/g, '');

// ② 神的话只在经文数据里
const godText = [14, 15, 16, 17].map((n) => strip(truth[n - 1]));
for (const f of code) {
  const t = strip(readFileSync(f, 'utf8'));
  for (let k = 0; k < godText.length; k++) {
    const g = godText[k];
    for (let i = 0; i + 10 <= g.length; i += 2) {
      if (t.includes(g.slice(i, i + 10))) { fail(`${relative(root, f)} 含 13:${14 + k} 的文字：神的话只能出现在 ch13Scripture.ts`); break; }
    }
  }
}
const forbidden = [
  [/sprites\/(?:god|yhwh|jehovah|angel|divine)|light_pillar|sky_beam|light_beam|pillar_of_light/i, '出现神像 / 天降光柱类素材'],
  [/sodom_ruins|burnt_ruin_house/, '所多玛引用了废墟素材（本章是倾覆以前）'],
  [/holy_fire/, '出现 holy_fire'],
  [/helmet|shield|军盔|军盾|头盔/i, '出现军盔军盾'],
  [/\b(?:dialogue|speech|utterance|台词|says)\s*[:=]/i, '出现台词字段（罗得、牧人、迦南人经文没记他们说话）'],
];
// 登记表文件（物种 / 静物 / 台账种类的名册，SHELL-3a）只是列出「有哪些图可用」，不是某一章在用：废墟素材的名字写在名册里不算第 13 章引用；
// 第 13 章自己的数据（gen13.ts 等）与各模板、外壳的画法逻辑仍然逐条查。
const REGISTRY_FILES = new Set(['src/data/chapters/types.ts', 'src/engine/shell/spriteBank.ts', 'src/engine/shell/ledgerLayer.ts']);
for (const f of code) {
  const t = readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
  const registry = REGISTRY_FILES.has(relative(root, f));
  for (const [re, msg] of forbidden) {
    if (registry && /sodom_ruins/.test(re.source)) continue;
    if (re.test(t)) fail(`${relative(root, f)}：${msg}`);
  }
}

// ⑤ 方位与精灵文件
const sites = readFileSync(join(root, 'src/data/geography/middleEastSites.ts'), 'utf8');
for (const [id, uv] of [['bethel', '0.306, 0.518'], ['hebron', '0.301, 0.556'], ['sodom', '0.327, 0.578']]) {
  const re = new RegExp(`id: '${id}'[\\s\\S]{0,200}?neGrid\\(${uv.replace(/[.]/g, '\\.')}\\)`);
  if (!re.test(sites)) fail(`MIDDLE_EAST_SITES 里 ${id} 的 neGrid(${uv}) 变了：第 13 章的站位（src/data/ch13/ch13Map.ts）直接取自这个点，改了要重看地图`);
}
const bank = readFileSync(join(root, 'src/engine/shell/spriteBank.ts'), 'utf8');
for (const m of bank.matchAll(/'\/(sprites|terrains)\/([^']+)'/g)) {
  if (!existsSync(join(root, 'public', m[1], m[2]))) fail(`素材文件不存在：public/${m[1]}/${m[2]}`);
}
const groundFiles = ['src/engine/ground/regionGround.ts', 'src/data/regions/canaan.ts', 'src/engine/shell/ground.ts']
  .map((f) => readFileSync(join(root, f), 'utf8')).join('\n');
const ground = groundFiles;
for (const m of ground.matchAll(/'\/terrains\/([^']+)'/g)) {
  if (!existsSync(join(root, 'public/terrains', m[1]))) fail(`地面贴图不存在：public/terrains/${m[1]}`);
  if (/near_east_3d|earth_|_3d\.webp/.test(m[1])) fail(`不得用大图：${m[1]}`);
  if (m[1].startsWith('regions/') && statSync(join(root, 'public/terrains', m[1])).size > 150000) fail(`区域裁片过大（>150KB）：${m[1]}`);
}

if (fails.length) {
  console.error('第 13 章样板审计失败：\n- ' + fails.join('\n- '));
  process.exit(1);
}
console.log(`第 13 章样板审计通过：18 节逐字一致，检查 ${code.length} 个源文件。`);
