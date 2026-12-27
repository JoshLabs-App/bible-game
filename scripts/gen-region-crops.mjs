#!/usr/bin/env node
/**
 * 一次性脚本：从主沙盘的近东底图 near_east_3d.webp 裁出区域小图（产物提交进库，构建不依赖本脚本）。
 * 用法：node scripts/gen-region-crops.mjs [区域名 ...]   不带名字 = 全部区域；带名字只出那几块（新增区域时只出新的，别重出迦南：取样图要和迦南同一台机器、同一版 Chrome，见 docs/REGIONS_PLAN.md U-8）。需要本机 cwebp（brew install webp）和无头 Chrome（~/bin/flow-test-lib.mjs）
 * 产物两张：
 *   canaan_full.webp   裁片原分辨率（有损 q80），画面用：地面的「宏观光影柔合」与拉远时垫在程序化地面下面的卫星质感底图；
 *   canaan_field.webp  取样专用（无损，裁片按 5 倍缩小），只给 regionField.ts 算水 / 草 / 岩权重。
 *                      主沙盘取样场是把 3840 底图缩成 768 再逐像素算；有损裁片再缩一次，颜色阈值会漂，
 *                      权重和主沙盘差到 0.05–0.1，所以取样不能用有损裁片，要在这里一次缩好、无损存。
 * 范围与 src/data/regions/<name>.ts 里的 px 必须一致（scripts/audit-regions.mjs 逐值检查）；起点和宽高都取 5 的倍数（3840 → 768 正好 5 倍）。
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const SRC = join(root, 'public/terrains/near_east_3d.webp');
const K = 5;
const SIZE = 768; // 主沙盘取样场边长
const REGIONS = [
  { name: 'canaan', x: 920, y: 1540, w: 620, h: 1000, q: 80 },
  { name: 'egypt', x: 380, y: 1760, w: 960, h: 880, q: 80 },
];
const want = process.argv.slice(2);
for (const n of want) if (!REGIONS.some((r) => r.name === n)) throw new Error(`没有区域 ${n}；已有：${REGIONS.map((r) => r.name).join('、')}`);
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');

// 取样图必须和主沙盘一模一样：让浏览器自己用 drawImage(plate, 0, 0, 768, 768) 缩一遍（和 terrainSplatRenderer.ts 同一句），
// 再把裁片范围的像素原样存成无损图。浏览器自带的缩小滤镜没有公开规格，自己算（取点、取平均）都对不上，试过。
// 这一步借用全系公用库 ~/bin/flow-test-lib.mjs 里的 launch()（无头 Chrome）。
const lib = await import(pathToFileURL(join(homedir(), 'bin/flow-test-lib.mjs')).href);
const browser = await lib.launch();
const page = await (await browser.newContext()).newPage();
const plateUrl = 'data:image/webp;base64,' + readFileSync(SRC).toString('base64');

for (const r of REGIONS.filter((x) => !want.length || want.includes(x.name))) {
  if ([r.x, r.y, r.w, r.h].some((n) => n % K)) throw new Error(`${r.name}：裁片必须按 ${K} 像素对齐`);
  const full = join(root, 'public/terrains/regions', `${r.name}_full.webp`);
  execFileSync('cwebp', ['-quiet', '-crop', r.x, r.y, r.w, r.h, '-q', r.q, SRC, '-o', full].map(String));
  console.log(`${r.name}_full.webp   ${r.w}x${r.h}  ${statSync(full).size} 字节  sha256 ${sha(full)}`);

  const fw = r.w / K, fh = r.h / K, fx = r.x / K, fy = r.y / K;
  const png = await page.evaluate(async ({ plateUrl, SIZE, fx, fy, fw, fh }) => {
    const img = new Image();
    img.src = plateUrl;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = SIZE; c.height = SIZE;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, SIZE, SIZE);
    const out = document.createElement('canvas');
    out.width = fw; out.height = fh;
    out.getContext('2d').putImageData(g.getImageData(fx, fy, fw, fh), 0, 0);
    return out.toDataURL('image/png');
  }, { plateUrl, SIZE, fx, fy, fw, fh });
  const tmp = mkdtempSync(join(tmpdir(), 'region-'));
  const pngFile = join(tmp, 'field.png');
  writeFileSync(pngFile, Buffer.from(png.split(',')[1], 'base64'));
  const field = join(root, 'public/terrains/regions', `${r.name}_field.webp`);
  execFileSync('cwebp', ['-quiet', '-lossless', '-z', '9', pngFile, '-o', field]);
  console.log(`${r.name}_field.webp  ${fw}x${fh}  ${statSync(field).size} 字节  sha256 ${sha(field)}（取样图）`);
}
await browser.close();
