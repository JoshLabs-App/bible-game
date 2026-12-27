#!/usr/bin/env node
// 缺素材检查（REL-FIX）：扫描构建产物里的 html / js / css，把指向本站的素材路径（带扩展名）
// 逐个核对是否在产物里。缺一个就退出码 1 并列清单。
// 原因：线上对不存在的文件一律回首页（SPA 回落），流程剧本和速度门禁都查不出缺素材。
// 用法：node scripts/check-dist-assets.mjs [--dist=dist] [--json]
import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || `--${n}=${d}`).slice(n.length + 3);
const dist = resolve(root, arg('dist', 'dist'));
const asJson = process.argv.includes('--json');

const EXT = 'mp4|webm|mp3|ogg|wav|m4a|webp|png|jpg|jpeg|gif|svg|avif|ico|json|geojson|glb|gltf|bin|woff2?|ttf|js|css|wasm|atlas|ktx2|dem|txt|html';
const SCAN = new Set(['.html', '.js', '.css', '.mjs']);
// 站内一级目录：取产物顶层目录 + 固定名单
const topDirs = new Set(['video', 'terrains', 'sprites', 'audio', 'assets']);
for (const e of await readdir(dist, { withFileTypes: true })) if (e.isDirectory()) topDirs.add(e.name);
const dirAlt = [...topDirs].map((d) => d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
// 引号 / url( / 反引号 / = 之后紧跟的站内绝对路径，或以一级目录开头的相对路径
const RE = new RegExp(`(?:["'\`(=]|^)(\\/?(?:${dirAlt})\\/[\\w\\-.%@~+/]*\\.(?:${EXT}))(?=[?#"'\`)\\s,;]|$)`, 'g');

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (SCAN.has(extname(e.name))) yield p;
  }
}
const exists = async (p) => { try { return (await stat(p)).isFile(); } catch { return false; } };

const missing = new Map(); // 路径 -> 引用它的文件集合
let scanned = 0, refs = new Set();
for await (const f of walk(dist)) {
  scanned++;
  const text = await readFile(f, 'utf8');
  for (const m of text.matchAll(RE)) {
    let p = m[1];
    if (!p.startsWith('/')) p = '/' + p;
    if (p.includes('//')) continue;
    refs.add(p);
    if (await exists(join(dist, decodeURIComponent(p)))) continue;
    // 例外：地图册页（atlas）运行时会把 /sprites/x 改写成 /sprites/atlas/x（resolveAtlasSprite，src/data/geography/atlasChapters.ts），
    // 改写后的文件在就算有。只对地图册页自己的产物放行，别处不放行。
    if (/(^|\/)atlas[-.]/.test(f.slice(dist.length + 1)) && p.startsWith('/sprites/') && !p.startsWith('/sprites/atlas/')
      && await exists(join(dist, decodeURIComponent(p.replace('/sprites/', '/sprites/atlas/'))))) continue;
    if (!missing.has(p)) missing.set(p, new Set());
    missing.get(p).add(f.slice(dist.length + 1));
  }
}
const list = [...missing].map(([path, by]) => ({ path, referencedBy: [...by].slice(0, 3) })).sort((a, b) => a.path.localeCompare(b.path));
if (asJson) console.log(JSON.stringify({ dist, scanned, referenced: refs.size, missing: list }, null, 2));
else {
  console.log(`[缺素材检查] 扫描 ${scanned} 个文件，引用站内素材 ${refs.size} 个，缺 ${list.length} 个（${dist}）`);
  for (const x of list) console.log(`  缺：${x.path}  <- ${x.referencedBy.join(', ')}`);
}
if (list.length) { console.error('[缺素材检查] 没过：产物里缺被引用的素材，不放行上线'); process.exit(1); }
