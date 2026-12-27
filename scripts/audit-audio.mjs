#!/usr/bin/env node
/**
 * 游戏声音系统门禁（并入 npm run audit）。
 * ① src/audio/game/ 不得引入任何外部音频文件地址：不许 http(s) 地址，不许 import 音频文件；
 *    字符串里的音频文件只许是已存在于 public/audio/ 的本地复用素材；
 * ② 不得未经用户手势创建 AudioContext：构造点只有 GameAudio.ts 的 defaultContextFactory，
 *    且只在 unlockFromGesture 里被调用；手势事件只许 touchend / pointerup / click / keydown（iOS 的 touchstart、pointerdown 不算手势）；
 * ③ 提示音与环境声名称都登记在 docs/audio/CUE_SHEET.md；名称里没有「神的声音」「天使的声音」之类；
 * ④ 不依赖 src/audio/ 下已有文件（ch33 声音保持原样）；
 * ⑤ 核心逻辑检查（音量封顶、静音不发声、发声数封顶、状态存取）见 scripts/audio-core-checks.mjs。
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { runAudioCoreChecks } from './audio-core-checks.mjs';

const root = resolve(import.meta.dirname, '..');
const dir = join(root, 'src/audio/game');
const fails = [];
const fail = (m) => fails.push(m);

function walk(d, out = []) {
  for (const n of readdirSync(d)) {
    const f = join(d, n);
    if (statSync(f).isDirectory()) walk(f, out);
    else if (/\.(ts|mjs|js)$/.test(n)) out.push(f);
  }
  return out;
}
const files = walk(dir);
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const src = new Map(files.map((f) => [f, strip(readFileSync(f, 'utf8'))]));
const rel = (f) => relative(root, f);

// 取函数 / 方法体（大括号配对）
function bodyOf(text, headerRe) {
  const m = headerRe.exec(text);
  if (!m) return null;
  let i = text.indexOf('{', m.index + m[0].length - 1);
  if (i < 0) return null;
  let depth = 0;
  for (let j = i; j < text.length; j++) {
    if (text[j] === '{') depth++;
    else if (text[j] === '}' && --depth === 0) return { start: i, end: j, text: text.slice(i, j + 1) };
  }
  return null;
}

// ① 外部音频地址
const AUDIO_EXT = /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|webm|mp4|aif|aiff)\b/i;
for (const [f, t] of src) {
  if (/https?:\/\//i.test(t)) fail(`${rel(f)}：出现 http(s) 地址（声音一律合成，不引外部地址）`);
  if (/(?:import|export)[^;]*from\s*['"][^'"]*\.(mp3|wav|ogg|m4a|aac|flac|opus)['"]/i.test(t)) fail(`${rel(f)}：import 了音频文件`);
  for (const m of t.matchAll(/['"`]([^'"`\n]*)['"`]/g)) {
    const s = m[1];
    if (!AUDIO_EXT.test(s)) continue;
    if (!s.startsWith('/audio/') || !existsSync(join(root, 'public', s))) fail(`${rel(f)}：音频文件 ${s} 不是 public/audio/ 下已有的本地素材`);
  }
}
// 不许新增音频文件进 src
const addedInSrc = [];
(function scan(d) {
  for (const n of readdirSync(d)) {
    const f = join(d, n);
    if (statSync(f).isDirectory()) scan(f);
    else if (AUDIO_EXT.test(n) && !/\.(ts|mjs|js)$/.test(n)) addedInSrc.push(rel(f));
  }
})(dir);
if (addedInSrc.length) fail(`src/audio/game/ 下不得放音频文件：${addedInSrc.join('、')}`);

// ② AudioContext 创建点
const CTOR = /new\s+(?:AC|AudioContext|webkitAudioContext|OfflineAudioContext|webkitOfflineAudioContext)\s*\(/;
for (const [f, t] of src) {
  if (f.endsWith('GameAudio.ts')) continue;
  if (CTOR.test(t)) fail(`${rel(f)}：只有 GameAudio.ts 的 defaultContextFactory 可以创建 AudioContext`);
}
const ga = src.get(join(dir, 'GameAudio.ts'));
if (!ga) fail('缺少 src/audio/game/GameAudio.ts');
else {
  const fac = bodyOf(ga, /function\s+defaultContextFactory\s*\([^)]*\)[^{]*\{/);
  if (!fac) fail('GameAudio.ts 缺 defaultContextFactory');
  else {
    const outside = ga.slice(0, fac.start) + ga.slice(fac.end + 1);
    if (CTOR.test(outside)) fail('GameAudio.ts：AudioContext 构造点必须只在 defaultContextFactory 内');
  }
  const unlock = bodyOf(ga, /private\s+unlockFromGesture\s*\(\s*\)[^{]*\{/);
  if (!unlock) fail('GameAudio.ts 缺 unlockFromGesture');
  else {
    const outside = ga.slice(0, unlock.start) + ga.slice(unlock.end + 1);
    if (/defaultContextFactory\s*\(/.test(outside.replace(/function\s+defaultContextFactory\s*\(/, ''))) fail('defaultContextFactory 只能在 unlockFromGesture 里调用');
    if (/ctxFactory\s*\(\s*\)/.test(outside)) fail('ctxFactory 只能在 unlockFromGesture 里调用');
    // 创建前必须先判断总开关
    if (!/if\s*\(\s*!this\.state\.enabled/.test(unlock.text.slice(0, 200))) fail('unlockFromGesture 开头必须先检查总开关（静音不创建任何节点）');
  }
  const calls = [...ga.matchAll(/this\.unlockFromGesture\(/g)].length;
  if (calls > 3) fail(`unlockFromGesture 的调用点过多（${calls}）：只许手势监听与 setEnabled`);
  const ev = /const\s+GESTURE_EVENTS\s*=\s*\[([^\]]*)\]/.exec(ga);
  if (!ev) fail('GameAudio.ts 缺 GESTURE_EVENTS');
  else {
    const names = [...ev[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
    const okSet = new Set(['touchend', 'pointerup', 'click', 'keydown']);
    for (const n of names) if (!okSet.has(n)) fail(`手势事件 ${n} 不算用户手势（iOS 只认 touchend / pointerup / click / keydown）`);
    if (!names.includes('touchend')) fail('手势事件必须含 touchend');
  }
}

// ③ 名称登记
const typesSrc = readFileSync(join(dir, 'cueTypes.ts'), 'utf8');
const arr = (name) => {
  const m = new RegExp(`export const ${name} = \\[([\\s\\S]*?)\\] as const`).exec(typesSrc);
  return m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : [];
};
const cueNames = arr('CUE_NAMES');
const ambNames = arr('AMBIENCE_NAMES');
if (cueNames.length < 20) fail(`提示音只有 ${cueNames.length} 个（要求至少 20 个）`);
const sheetPath = join(root, 'docs/audio/CUE_SHEET.md');
const sheet = existsSync(sheetPath) ? readFileSync(sheetPath, 'utf8') : '';
if (!sheet) fail('缺少 docs/audio/CUE_SHEET.md');
for (const n of [...cueNames, ...ambNames]) if (!sheet.includes('`' + n + '`')) fail(`提示音/环境声 ${n} 没有登记在 docs/audio/CUE_SHEET.md（用反引号写名字）`);
const libSrc = readFileSync(join(dir, 'cueLibrary.ts'), 'utf8');
const libNames = [...libSrc.matchAll(/\bD\('([a-z_]+)'/g)].map((m) => m[1]);
for (const n of cueNames) if (!libNames.includes(n)) fail(`提示音 ${n} 在 CUE_NAMES 里但没有实现（cueLibrary.ts）`);
for (const n of libNames) if (!cueNames.includes(n)) fail(`cueLibrary.ts 实现了 ${n} 但没登记进 CUE_NAMES`);
const FORBIDDEN = /god|angel|divine|heaven|holy|choir|voice_of|yahweh|lord|神|天使|圣灵|耶和华/i;
for (const n of [...cueNames, ...ambNames]) if (FORBIDDEN.test(n)) fail(`声音名称 ${n} 触碰红线：不做「神的声音」「天使的声音」类提示音`);
// 灾难只做环境和后果：名称里不许有血腥与惨叫
for (const n of [...cueNames, ...ambNames]) if (/scream|blood|gore|cry|wail|slaughter|death|惨叫|血/i.test(n)) fail(`声音名称 ${n}：暴力与灾难不做惨叫、血腥，只做风水火的后果声`);

// ④ 依赖方向：只引本目录
for (const [f, t] of src) {
  for (const m of t.matchAll(/from\s*['"]([^'"]+)['"]/g)) {
    if (!m[1].startsWith('./')) fail(`${rel(f)}：只许引用 src/audio/game/ 内的文件，发现 ${m[1]}`);
  }
}
for (const [f, t] of src) if (t.split('\n').length > 800) fail(`${rel(f)}：超过 800 行`);

// ⑤ 核心逻辑
try {
  fails.push(...(await runAudioCoreChecks()).map((m) => '核心检查：' + m));
} catch (e) {
  fail('核心检查未能运行：' + (e && e.stack ? e.stack : e));
}

if (fails.length) {
  console.error('✗ audit-audio 未通过：');
  for (const m of fails) console.error('  - ' + m);
  process.exit(1);
}
console.log(`✓ audit-audio 通过：${cueNames.length} 个提示音、${ambNames.length} 层环境声；${files.length} 个源文件；核心检查全过`);
