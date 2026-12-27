#!/usr/bin/env node
/**
 * 朝向静态审计（并入 npm run audit）：「移动方向与朝向一致」的纯函数 + 源码门禁。
 * ① 表驱动：src/core/facing.ts 对 16 个方向 × 2 类别（人 / 动物）逐个断言「带、镜像、图集行」，表是手写的几何常识，
 *    不是从被测函数里算出来的（向右不镜像、向左镜像、向上背影、向下斜前、直上直下标 vertical；牛朝后或直上直下用方向图）；
 * ② 与主沙盘一致：facing.ts 里抄的 bandOf 必须和 src/assets/hdSprites.ts 的 resolveIsometricFacingBand 在 3600 个角度上逐点相同
 *    （facing.ts 在 src/core，不能 import 上层的 hdSprites，所以抄一份，由这里守住不分叉）；
 * ③ 禁止布尔式朝向：第 13 章引擎 / 游戏 / 界面和 facing.ts 里不得出现 face: 1 | -1、face === 1、flipX: face、.face 之类，
 *    也不得手写 Math.abs(Math.sin( 当位移（门禁 5 零弹跳）。
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { build, transform } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const fails = [];
const fail = (m) => fails.push(m);

async function load(code) { return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64')); }
const bundled = await build({ entryPoints: [join(root, 'src/core/facing.ts')], bundle: true, format: 'esm', platform: 'node', write: false });
const F = await load(bundled.outputFiles[0].text);

// ① 16 方向 × 2 类别。角度：屏幕方向，0 = 向右，顺时针（y 向下）。[角度, 带, 镜像, 直上直下]
const TABLE = [
  [0, 'side', false, false], [22.5, 'front', false, false], [45, 'front', false, false], [67.5, 'front', false, false],
  [90, 'front', false, true], [112.5, 'front', true, false], [135, 'front', true, false], [157.5, 'front', true, false],
  [180, 'side', true, false], [202.5, 'back', true, false], [225, 'back', true, false], [247.5, 'back', true, false],
  [270, 'back', false, true], [292.5, 'back', false, false], [315, 'back', false, false], [337.5, 'back', false, false],
  // 上下对称（B0-3a）：偏东偏北 15° 与偏东偏南 15° 一样都是侧面，不背身行进
  [15, 'side', false, false], [345, 'side', false, false], [165, 'side', true, false], [195, 'side', true, false],
];
for (const [deg, band, flip, vert] of TABLE) {
  const a = (deg * Math.PI) / 180;
  const tag = `${deg}°`;
  for (const kind of ['human', 'sheep', 'cattle']) {
    const p = F.expectedPose(Math.cos(a), Math.sin(a), kind);
    if (p.band !== band) fail(`${kind} ${tag}：带应为 ${band}，实际 ${p.band}`);
    if (p.flipX !== flip) fail(`${kind} ${tag}：镜像应为 ${flip}（向右不镜像、向左镜像），实际 ${p.flipX}`);
    if (p.vertical !== vert) fail(`${kind} ${tag}：直上直下应为 ${vert}，实际 ${p.vertical}`);
    const walkRow = kind === 'human' ? (band === 'back' ? 3 : band === 'side' ? 2 : 1) : kind === 'sheep' ? (band === 'back' ? 2 : 1) : -1;
    if (p.row !== walkRow) fail(`${kind} ${tag}：行走行应为 ${walkRow}，实际 ${p.row}`);
    const idle = F.poseFor(kind, F.facingFromWorldDelta(Math.cos(a), Math.sin(a)), false);
    const idleRow = kind === 'human' ? (band === 'back' ? 4 : 0) : kind === 'sheep' ? (band === 'back' ? 3 : 0) : -1;
    if (idle.row !== idleRow) fail(`${kind} ${tag}：待机行应为 ${idleRow}，实际 ${idle.row}`);
    if (kind === 'cattle') {
      const want = band === 'back' || vert ? 'heading' : 'walk';
      if (p.sprite !== want) fail(`cattle ${tag}：行走应取 ${want}，实际 ${p.sprite}`);
      if (idle.sprite !== 'graze') fail(`cattle ${tag}：待机应是吃草图，实际 ${idle.sprite}`);
    }
  }
}

// ② 与 hdSprites.ts 逐点一致
{
  const src = readFileSync(join(root, 'src/assets/hdSprites.ts'), 'utf8');
  const at = src.indexOf('export function resolveIsometricFacingBand');
  if (at < 0) fail('hdSprites.ts 里找不到 resolveIsometricFacingBand（主沙盘的方向判定被改名或搬走，facing.ts 要同步）');
  else {
    const end = src.indexOf('\n}\n', at);
    const js = await transform(src.slice(at, end + 3), { loader: 'ts' });
    const main = (await load(js.code + '\nexport { resolveIsometricFacingBand as f };')).f;
    let n = 0;
    for (let k = 0; k < 3600; k++) {
      const rad = (k / 3600) * Math.PI * 2 - Math.PI;
      for (const dz of [undefined, 0.12]) {
        const a = main(rad, dz), b = F.bandOf(rad, dz);
        if (a.band !== b.band || a.flipX !== b.flipX || a.vertical !== b.vertical) { if (n++ < 3) fail(`facing.ts 的 bandOf 与 hdSprites.ts 的 resolveIsometricFacingBand 在 ${((rad * 180) / Math.PI).toFixed(1)}°（死区 ${dz ?? '默认'}）不一致：${JSON.stringify(b)} vs ${JSON.stringify(a)}`); }
      }
    }
    if (n > 3) fail(`……共 ${n} 处不一致`);
  }
}

// ③ 禁止布尔式朝向
function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const n of readdirSync(dir)) {
    const f = join(dir, n);
    if (statSync(f).isDirectory()) walk(f, out); else if (/\.ts$/.test(n)) out.push(f);
  }
  return out;
}
const files = [join(root, 'src/core/facing.ts'), ...['src/engine/shell', 'src/game/shell', 'src/game/templates', 'src/ui/shell', 'src/ui/ch13'].flatMap((d) => walk(join(root, d)))];
const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\/.*$/gm, '');
const BAN = [
  [/\bface\s*:\s*(?:1|-1|boolean|true|false)\b/, '布尔 / 二值朝向字段（face: 1 | -1）'],
  [/\bface\s*(?:===|!==|==|!=)\s*-?\d/, '用 face 与 1 / -1 比较的布尔朝向'],
  [/\bflip\w*\s*:\s*face\b/, 'flipX: face（镜像直接取自布尔朝向）'],
  [/\.face\b/, '读写 .face（朝向只能来自 Mover.facing 弧度）'],
  [/:\s*1\s*\|\s*-1\b/, '1 | -1 联合类型（二值朝向）'],
  [/Math\.abs\(\s*Math\.sin\(/, 'Math.abs(Math.sin( 当位移（门禁 5：零弹跳）', /overlaysFx\.ts$/], // overlaysFx.ts 里是尘沙的哈希噪声，不是位移
];
for (const f of files) {
  const lines = strip(readFileSync(f, 'utf8')).split('\n');
  lines.forEach((ln, i) => { for (const [re, why, skip] of BAN) if (!(skip && skip.test(f)) && re.test(ln)) fail(`${relative(root, f)}:${i + 1} ${why}：${ln.trim()}`); });
}

if (fails.length) {
  console.error(`\n[audit-facing] ${fails.length} 项不合格：\n - ` + fails.join('\n - '));
  process.exit(1);
}
console.log(`[audit-facing] 通过：16 方向 × 3 类（人 / 羊 / 牛）表驱动、与主沙盘判定逐点一致（3600 角度 × 2 死区）、${files.length} 个文件无布尔朝向`);
