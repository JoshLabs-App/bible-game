#!/usr/bin/env node
// 发布门禁用：对刚构建好的 dist/ 起一个临时静态服务（随机空闲端口），跑用户流程剧本，没过 exit 1。
// 用法：node scripts/flow-tests/gate.mjs [--dist=dist]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const root = resolve(HERE, '../..');
const dist = resolve(root, (process.argv.find((a) => a.startsWith('--dist=')) || '--dist=dist').slice(7));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.woff2': 'font/woff2' };

const server = createServer(async (req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  let file = join(dist, p);
  if (!file.startsWith(dist)) { res.writeHead(403).end(); return; }
  // 带扩展名而不存在的路径必须 404（线上会回首页，把缺素材藏起来；这里不学它）。无扩展名的路径回首页，模拟单页回落。
  try { if ((await stat(file)).isDirectory()) file = join(file, 'index.html'); }
  catch { if (extname(p)) { res.writeHead(404).end(); return; } file = join(dist, 'index.html'); }
  try { res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(await readFile(file)); }
  catch { res.writeHead(404).end(); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;
if (process.argv.includes('--serve-only')) { console.log(base); setTimeout(() => process.exit(0), 60000); await new Promise(() => {}); } // 自测用：只起服务，60 秒后自动退出
// 其余参数（--only a,b / --json）原样交给运行器；CHAPTERS=… 环境变量照常传下去（只验指定的章，见 docs/verification/flow-tests.md）
const passArgs = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--dist=') && a !== '--serve-only' && !(i > 0 && all[i - 1] === '--dist'));
const child = spawn(process.execPath, [join(HERE, 'run.mjs'), '--base', base, ...passArgs], { stdio: 'inherit' });
const code = await new Promise((ok) => child.on('exit', (c) => ok(c ?? 1)));
server.close();
if (code !== 0) console.error('[用户流程剧本] 没过，不放行上线');
process.exit(code);
