#!/usr/bin/env node
/**
 * 01圣经游戏 · 单一系统色彩总表与业务层零野生色值硬门禁（JOSHUA 2026-11-23）
 *
 * 规则：
 * 1. 全站系统配色唯一真源：src/theme/theme-palette.ts → src/styles/tokens.css
 * 2. 业务界面与业务 CSS 严禁私自硬编码 #hex / rgb() / hsl() 或 var(--x, #...) 裸色兜底，统一引用 var(--...)。
 * 3. 仅 2.5D Canvas 引擎、地形/衣冠物理材质渲染器与色彩总表显式白名单豁免。
 * 4. 新文件 0 容忍；历史存量文件受 scripts/legacy-color-budgets.json 冻结水位线约束（只许收编减少，严禁反弹）。
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const budgetPath = resolve(root, 'scripts/legacy-color-budgets.json');
const scanRoots = ['src'];

// 显式白名单：唯一色彩真源 + 2.5D Canvas/WebGL 地形与古近东物理材质程序化渲染器（含模块化子目录）
const EXEMPT_PATH_RE =
  /^src\/(?:theme\/theme-palette\.ts|styles\/tokens\.css|engine\/.*|assets\/proceduralRenderer\.ts|assets\/procedural\/.*|data\/worldGeographyAndEras\.ts|data\/geography\/.*|data\/historicalConstraints\.ts)$|\.(?:test|spec)\./;

const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|\brgba?\([^)\n]+\)|\bhsla?\([^)\n]+\)/g;

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (/\.(css|ts|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

function countWildColors(filePath) {
  const src = readFileSync(filePath, 'utf8');
  let count = 0;
  for (const rawLine of src.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//') || line.startsWith('*') || line.startsWith('/*')) continue;
    const stripped = line.replace(/\/\*.*?\*\//g, '').replace(/\/\/.*$/, '');
    const matches = stripped.match(COLOR_RE);
    if (matches) count += matches.length;
  }
  return count;
}

const t0 = performance.now();
const files = scanRoots.flatMap((r) => walk(resolve(root, r)));
const counts = {};
let scanned = 0;

for (const abs of files) {
  const rel = relative(root, abs).replaceAll('\\', '/');
  if (EXEMPT_PATH_RE.test(rel)) continue;
  scanned += 1;
  const n = countWildColors(abs);
  if (n > 0) counts[rel] = n;
}

if (process.argv.includes('--update-budgets')) {
  const sorted = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(budgetPath, JSON.stringify(sorted, null, 2) + '\n', 'utf8');
  const total = Object.values(sorted).reduce((a, b) => a + b, 0);
  console.log(`✅ 已更新存量野生色值冻结水位线: ${Object.keys(sorted).length} 个文件，共 ${total} 处`);
  process.exit(0);
}

const budgets = existsSync(budgetPath) ? JSON.parse(readFileSync(budgetPath, 'utf8')) : {};
const violations = [];
const tightened = [];

for (const [rel, n] of Object.entries(counts)) {
  const max = budgets[rel] ?? 0;
  if (n > max) {
    violations.push(
      max === 0
        ? `  - [禁止新增野生色值] ${rel} 含 ${n} 处硬编码色值（#hex/rgb/hsl），请改用 var(--...) 或 src/theme/theme-palette.ts`
        : `  - [存量色值反弹] ${rel} 含 ${n} 处 > 冻结上限 ${max} 处（只许收编减少，严禁新增野生色值）`,
    );
  } else if (n < max) {
    tightened.push(`${rel}: ${max}→${n}`);
  }
}

if (violations.length > 0) {
  console.error('❌ 业务层零野生色值门禁未通过：\n' + violations.join('\n'));
  process.exit(1);
}

const ms = (performance.now() - t0).toFixed(1);
const legacyCount = Object.keys(counts).length;
const legacyTotal = Object.values(counts).reduce((a, b) => a + b, 0);
const bonus = tightened.length ? ` · 本次收编减少 ${tightened.length} 个文件` : '';
console.log(`✅ 业务层零野生色值门禁通过（扫描 ${scanned} 个业务文件 · 存量冻结 ${legacyCount} 文件/${legacyTotal} 处${bonus}，耗时 ${ms}ms）`);
