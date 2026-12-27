#!/usr/bin/env node
// 每晚速度体检（JOSHUA 2026-12-04）：由 ~/bin/speed-nightly.mjs 调用；只读线上正式站。
// stdout 最后一行：{"items":[{"name","ms","limit"}]}。公用测法见 ~/bin/speed-lib.mjs。
import { homedir } from 'node:os';
const { run } = await import(`${homedir()}/bin/speed-lib.mjs`);
// 基地址：正式域名解析不到（域名还没生效）时回落到 workers.dev 备用地址，并在输出里注明。
const PRIMARY = 'https://game.askbible.me';
const FALLBACK = 'https://genesis-sinai.josh-zeng.workers.dev';
let BASE = PRIMARY;
try { await fetch(PRIMARY + '/', { method: 'HEAD', signal: AbortSignal.timeout(15000) }); }
catch (e) { BASE = FALLBACK; console.log(`[速度体检] ${PRIMARY} 暂不可达（${e.cause?.code || e.message}），回落到 workers.dev 备用地址 ${FALLBACK}`); }
console.log(`[速度体检] 基地址：${BASE}${BASE === FALLBACK ? '（备用地址，域名尚未生效）' : ''}`);
await run(async t => {
  await t.page('游戏首页可交互', BASE + '/', { limit: 2500 });
  await t.page('游戏首页（手机）', BASE + '/', { limit: 3000, mobile: true });
  await t.page('圣经页打开', BASE + '/bible.html', { limit: 2000 });
});
