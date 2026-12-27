// 第 13 章地面取样一致性（ch13-ground-same）：第 13 章页用的区域裁片取样场，和主沙盘的 TerrainSplatRenderer
// 在同一批世界点上给出的 水 / 草 / 岩 权重，最大差必须 < 0.02。
// 做法：在同一个浏览器里，让第 13 章页（?qa=1）和主沙盘的真渲染器（src/engine/terrainSplatRenderer.ts + 近东底图）各算一遍。
// 主沙盘渲染器没有暴露在 window 上，所以这条只在开发服（vite dev，能 import /src/…）下比；
// 对 dist 构建产物（test:flows:dist）取不到源码模块，如实打印「跳过」，不算失败，也不装作比过。
const SAMPLES = 200;
const TOL = Number(process.env.CH13_GROUND_TOL || 0.02); // 环境变量只给调参时看数字用，验收一律 0.02

export default [
  {
    id: 'ch13-ground-same',
    name: '第 13 章地面取样 = 主沙盘取样：200 个相同世界点，水 / 草 / 岩权重最大差 < 0.02（只在开发服比；dist 上跳过）',
    async run({ page, h, step, go }) {
      step('打开第 13 章页，等地面裁片和贴图到齐');
      await go('/ch13.html?act=3&qa=1');
      await h.waitFor(() => page.evaluate(() => !!window.__ch13), '没有 QA 钩子（?qa=1）');
      await h.waitFor(() => page.evaluate(() => window.__ch13.groundReady), '地面裁片 / 贴图没有加载好', 15000);

      step('取 200 个世界点（4 个站点、约旦河沿线、死海岸、其余在裁片内按固定种子散布）');
      const pts = await page.evaluate((N) => {
        const q = window.__ch13;
        const r = q.groundRect;
        const out = [];
        for (const k of ['bethel', 'hebron', 'sodom', 'ai']) { const s = q.sites[k]; const w = q.toMainWorld(s.x, s.y); out.push([w.wx, w.wy]); }
        let seed = 13;
        const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
        // 河与海附近的点占一半（边界最容易出差）：约旦河 u≈0.320–0.326，死海 v≈0.53–0.58
        const near = (wx0, wy0) => { const w = q.toMainWorld(wx0, wy0); return [w.wx + (rnd() - 0.5) * 900, w.wy + (rnd() - 0.5) * 900]; };
        const river = q.sites.bethel;
        while (out.length < N / 2) { const t = rnd(); out.push(near(113 + (rnd() - 0.5) * 60, 2400 * t - 300)); }
        while (out.length < N) out.push([r.x0 + (r.x1 - r.x0) * (0.04 + 0.92 * rnd()), r.y0 + (r.y1 - r.y0) * (0.04 + 0.92 * rnd())]);
        void river;
        return out;
      }, SAMPLES);

      step('第 13 章页：区域裁片取样');
      const mine = await page.evaluate((p) => p.map(([x, y]) => window.__ch13.groundBiome(x, y)), pts);

      step('同一浏览器：加载主沙盘的 TerrainSplatRenderer 和近东底图，算同一批点');
      const main = await page.evaluate(async (p) => {
        let mod, plates;
        try {
          [mod, plates] = await Promise.all([import('/src/engine/terrainSplatRenderer.ts'), import('/src/assets/terrainPlates.ts')]);
        } catch { return { skipped: true }; }
        plates.preloadAllTerrainPlates();
        const t0 = Date.now();
        while (Date.now() - t0 < 60000) {
          if (plates.getTerrainPlateImage('near_east')) break;
          await new Promise((r) => setTimeout(r, 200));
        }
        if (!plates.getTerrainPlateImage('near_east')) return { error: '近东底图 60 秒没加载完' };
        const R = new mod.TerrainSplatRenderer();
        return { values: p.map(([x, y]) => R.getBiomeAtWorld(x, y)) };
      }, pts);
      if (main.skipped) { step('跳过：本环境取不到 /src 源码模块（dist 构建产物），只在开发服比对'); return; }
      if (main.error) throw new Error(main.error);

      let worst = { d: 0 };
      mine.forEach((m, i) => {
        const v = main.values[i];
        if (!m) throw new Error(`第 ${i} 个点第 13 章取样返回空（地面没就绪）`);
        for (const k of ['water', 'grass', 'rock']) {
          const d = Math.abs(m[k] - v[k]);
          if (d > worst.d) worst = { d, i, k, mine: m[k], main: v[k], pt: pts[i] };
        }
      });
      step(`最大差 ${worst.d.toFixed(4)}（${worst.k ?? '-'}，第 ${worst.i ?? '-'} 点）`);
      if (worst.d >= TOL) throw new Error(`取样不一致：最大差 ${worst.d.toFixed(4)} ≥ ${TOL}；${JSON.stringify(worst)}`);
    },
  },
];
