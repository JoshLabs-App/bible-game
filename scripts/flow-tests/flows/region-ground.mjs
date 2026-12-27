// 区域地面取样一致性（egypt-ground-same，REGION-1a）：埃及区域裁片（src/data/regions/egypt.ts）的取样场，
// 和主沙盘 TerrainSplatRenderer.getBiomeAtWorld 在同一批世界点上给出的 水 / 草 / 岩权重，最大差必须 < 0.02。
// 做法：同一个浏览器里，页面 import 源码模块（RegionGround、chapterMap、近东底图），分别算一遍。
// 取不到 /src 源码模块（dist 构建产物）就如实打印「跳过」，不算失败（和 ch13-ground-same 同口径）。
// 点：站点（孟菲斯、歌珊、希伯仑、书珥、别是巴）、尼罗河干流与东支沿线（河上、河岸两侧）、其余在裁片内按固定种子散布。
const SAMPLES = 200;
const TOL = Number(process.env.REGION_GROUND_TOL || 0.02); // 环境变量只给调参时看数字用，验收一律 0.02

export default [
  {
    id: 'egypt-ground-same',
    name: '埃及地面取样 = 主沙盘取样：200 个相同世界点（孟菲斯、歌珊、尼罗河沿线…），水 / 草 / 岩权重最大差 < 0.02（只在开发服比；dist 上跳过）',
    async run({ page, step, go }) {
      step('打开开发页（任意页面都行，只为拿到开发服的 /src 模块）');
      await go('/shell-dev.html?ch=100&act=1&qa=1');
      step('页内：载入埃及区域地面、主沙盘取样，算同一批点');
      const res = await page.evaluate(async ({ N }) => {
        let ground, cmap, regs, rivers, plates, splat;
        try {
          [ground, cmap, regs, rivers, plates, splat] = await Promise.all([
            import('/src/engine/ground/regionGround.ts'), import('/src/data/chapterMap.ts'), import('/src/data/regions/index.ts'),
            import('/src/data/regions/rivers.ts'), import('/src/assets/terrainPlates.ts'), import('/src/engine/terrainSplatRenderer.ts'),
          ]);
        } catch { return { skipped: true }; }
        const E = regs.REAL_REGIONS.egypt;
        const g = new ground.RegionGround(E.px, E.url, E.fieldUrl);
        const t0 = Date.now();
        while (!g.ready() && Date.now() - t0 < 20000) await new Promise((r) => setTimeout(r, 100));
        if (!g.ready()) return { error: '埃及裁片 / 贴图 20 秒没加载完' };
        plates.preloadAllTerrainPlates();
        const t1 = Date.now();
        while (!plates.getTerrainPlateImage('near_east') && Date.now() - t1 < 60000) await new Promise((r) => setTimeout(r, 200));
        if (!plates.getTerrainPlateImage('near_east')) return { error: '近东底图 60 秒没加载完' };
        const R = new splat.TerrainSplatRenderer();

        const pts = [], tags = [];
        const W = (u, v) => plates.plateUvToWorld('near_east', u, v);
        for (const k of ['memphis', 'goshen', 'hebron', 'sinai', 'beersheba']) { const c = cmap.siteChapter('egypt', k); const w = cmap.toWorld('egypt', c[0], c[1]); pts.push([w.wx, w.wy]); tags.push(k); }
        let seed = 4242;
        const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
        // 尼罗河沿线：折线上取点，再往两侧各推 0、0.001、0.003、0.008 uv（河身、河岸、岸外）
        const lines = [['nile', rivers.NILE_RIVER_UV], ['nile-east', rivers.NILE_EAST_ARM_UV]];
        const px = E.px, uv = { u0: px.x / 3840, v0: px.y / 3840, u1: (px.x + px.w) / 3840, v1: (px.y + px.h) / 3840 };
        while (pts.length < N / 2) {
          const [name, line] = lines[Math.floor(rnd() * 2)];
          const i = Math.floor(rnd() * (line.length - 1)), t = rnd();
          const u = line[i][0] + (line[i + 1][0] - line[i][0]) * t, v = line[i][1] + (line[i + 1][1] - line[i][1]) * t;
          const off = [0, 0.001, 0.003, 0.008][Math.floor(rnd() * 4)] * (rnd() < 0.5 ? -1 : 1);
          const uu = u + off, vv = v;
          if (uu < uv.u0 + 0.004 || uu > uv.u1 - 0.004 || vv < uv.v0 + 0.004 || vv > uv.v1 - 0.004) continue;
          const w = W(uu, vv); pts.push([w.wx, w.wy]); tags.push(name);
        }
        while (pts.length < N) {
          const w = W(uv.u0 + (uv.u1 - uv.u0) * (0.02 + 0.96 * rnd()), uv.v0 + (uv.v1 - uv.v0) * (0.02 + 0.96 * rnd()));
          pts.push([w.wx, w.wy]); tags.push('scatter');
        }
        // 取样一次到位：RegionGround 在 ready 之后第一次调用才建场
        const mine = pts.map(([x, y]) => g.biomeAtWorld(x, y));
        const main = pts.map(([x, y]) => R.getBiomeAtWorld(x, y));
        // 尼罗河必须真的在埃及取样里出现（防「两边都没有河所以一致」）
        const nileWater = pts.map((p, i) => (tags[i].startsWith('nile') ? mine[i]?.water ?? 0 : null)).filter((x) => x !== null);
        return { pts, tags, mine, main, nileMax: Math.max(...nileWater), nileHigh: nileWater.filter((x) => x > 0.5).length, nileN: nileWater.length };
      }, { N: SAMPLES });
      if (res.skipped) { step('跳过：本环境取不到 /src 源码模块（dist 构建产物），只在开发服比对'); return; }
      if (res.error) throw new Error(res.error);

      let worst = { d: 0 };
      res.mine.forEach((m, i) => {
        const v = res.main[i];
        if (!m) throw new Error(`第 ${i} 个点（${res.tags[i]}）埃及取样返回空（地面没就绪）`);
        for (const k of ['water', 'grass', 'rock']) {
          const d = Math.abs(m[k] - v[k]);
          if (d > worst.d) worst = { d, i, k, tag: res.tags[i], mine: m[k], main: v[k], pt: res.pts[i] };
        }
      });
      step(`最大差 ${worst.d.toFixed(4)}（${worst.k ?? '-'}，${worst.tag ?? '-'}，第 ${worst.i ?? '-'} 点）；尼罗河点 ${res.nileN} 个、其中水权重 > 0.5 的 ${res.nileHigh} 个`);
      if (res.nileHigh < 10) throw new Error(`尼罗河沿线水权重 > 0.5 的点只有 ${res.nileHigh} 个：埃及取样里没有尼罗河（regionField 没补河？）`);
      if (worst.d >= TOL) throw new Error(`取样不一致：最大差 ${worst.d.toFixed(4)} ≥ ${TOL}；${JSON.stringify(worst)}`);
    },
  },
];
