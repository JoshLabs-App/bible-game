/**
 * chapter.html 的地面图预载（B0-6a）：页面是所有外壳章共用的，不知道是哪一章，所以在构建 / 开发服渲染 HTML 时，
 * 按章登记表（src/data/chapters/index.gen.json）生成一段同步内联脚本：读 ?ch=N，查「章 → 区域」，只为这个区域的地面画面图插 <link rel=preload as=image>
 * （JS 还在下载、解析时就开始取，和 ch13.html 里写死的那几行同一个做法）。没有 ch 参数回退到迦南；查不到区域的章（旧页面章、开发假章）什么都不预载。
 * 新区域接入外壳地面时，在下面 REGION_IMAGES 加一行（图路径与 src/engine/shell/ground.ts 用的一致）。
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** 区域 → 它的地面画面图（先取的在前）。 */
export const REGION_IMAGES = {
  canaan: [
    '/terrains/regions/canaan_field.webp',
    '/terrains/regions/canaan_full.webp',
    '/terrains/tiles/tex_grass_canaan.webp',
    '/terrains/tiles/tex_sand_desert.webp',
    '/terrains/tiles/tex_rock_highland.webp',
    '/terrains/tiles/tex_water_sea.webp',
  ],
};
export const DEFAULT_REGION = 'canaan';

export function preloadScript(chapters) {
  const chToRegion = {};
  for (const c of chapters) if (!c.dev && c.runtime === 'shell' && REGION_IMAGES[c.region]) chToRegion[c.id] = c.region;
  return `<script>(function(){var C=${JSON.stringify(chToRegion)},R=${JSON.stringify(REGION_IMAGES)},m=/[?&]ch=(\\d{1,4})(?=&|$)/.exec(location.search),r=m?C[+m[1]]:${JSON.stringify(DEFAULT_REGION)};if(!r)return;R[r].forEach(function(h){var l=document.createElement('link');l.rel='preload';l.as='image';l.href=h;document.head.appendChild(l)})})()</script>`;
}

export function chapterPreload() {
  return {
    name: 'chapter-region-preload',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (!String(ctx.filename ?? ctx.path).endsWith('chapter.html') || !html.includes('<!--chapter-preload-->')) return html;
        const chapters = JSON.parse(readFileSync(join(ROOT, 'src/data/chapters/index.gen.json'), 'utf8')).chapters;
        return html.replace('<!--chapter-preload-->', preloadScript(chapters));
      },
    },
  };
}
