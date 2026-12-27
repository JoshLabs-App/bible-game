// B0-6a 剧本 ledger-overlay：台账叠层（别的章留在地图上的路 / 坛 / 井 / 石柱 / 坟）。手机 390×844，页面 chapter.html。
//  开发服用开发假章（?ch=0，区域 dev，站点 origin），构建产物用第 13 章（区域 canaan，站点 bethel）。
//  造一份台账写进 localStorage（gen_ledger_v1）再打开页面：
//  · 留痕数量对：同区域别的章的都在；别的区域的、本章自己的、站点不存在 / 落在区域外 / 种类不认的都不算；ref 折回写法认得
//  · 在人下面、地面上面：画层次序 ground < ledger < items；像素对比——叠层开 / 关两帧，人身上的像素一样，空地上的留痕处不一样
//  · 缩放三档：图标 / 合并点 / 不画，与阈值一致；留痕上百时同一格合并
//  · 性能：镜头没动只贴图不重画（redraws 不涨），镜头动了才重画；一帧耗时有上限
//  · 坏数据（不是 JSON、版本不对、章里 marks 不是数组、单条坏）：不抛错（运行器把页面报错当失败）、当没有 / 只丢坏的那条、游戏照玩
import { judge, pixelCheck } from '../lib/ledger-pixels.mjs';
import { isDevServer } from '../lib/shell-play.mjs';

const LS = 'gen_ledger_v1';
const envOf = (dev) => (dev
  ? { ch: 0, base: 'origin', region: 'dev', other: 'canaan', mover: 'grazer' }
  : { ch: 13, base: 'bethel', region: 'canaan', other: 'egypt', mover: 'abram' });

const STUB = '<!doctype html><title>stub</title>';
async function seed(c, url, json) {
  const { page, go } = c;
  await go(url);
  await page.evaluate(([k, v]) => { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }, [LS, json]);
}
async function up(c, url, label) {
  const { page, go, h } = c;
  await go(url);
  await h.waitFor(() => page.evaluate(() => !!window.__game && window.__game.validate().join() !== 'validate 还没载入'), `${label}：没有 QA 钩子`, 15000);
}
const info = (page) => page.evaluate(() => window.__game.ledgerOverlay());
/** 叠层稳定：重画次数连续三次不变（图都到了）。 */
async function settle(c, label) {
  const { page, h } = c;
  let prev = -1, same = 0;
  await h.waitFor(async () => { await page.evaluate(() => window.__game.renderNow()); const r = (await info(page)).redraws; same = r === prev ? same + 1 : 0; prev = r; return same >= 3; }, `${label}：叠层一直在重画（没稳定）`, 10000, 200);
}

export default [
  {
    id: 'ledger-overlay',
    name: '台账叠层：造一份台账，留痕数量对（同区域别的章在、别区域 / 本章自己 / 坏的不在）、画在地面之上人之下（次序 + 像素对比）、缩放三档、镜头不动不重画、上百条合并、坏数据不抛错',
    open: { viewport: { width: 390, height: 844 } },
    async run(c) {
      const { page, h, step, base } = c;
      const dev = await isDevServer(base);
      const E = envOf(dev);
      const url = `/chapter.html?ch=${E.ch}&qa=1`;
      const mk = (kind, dx, dy, extra = {}) => ({ kind, at: { site: E.base, dx, dy }, ...extra });
      const road = { kind: 'road', at: { site: E.base, dx: -120, dy: 0 }, to: 'x', toRef: { site: E.base, dx: 150, dy: 30 } };
      const good = [mk('altar', -70, 30), mk('well', 60, 50), mk('pillar', 0, -60), mk('grave', 90, -10), road];
      const ledger = { v: 1, chapters: {
        7: { ch: 7, doneAt: 1, region: E.region, marks: good },
        8: { ch: 8, doneAt: 2, region: E.other, marks: [mk('altar', 0, 0)] },
        [E.ch]: { ch: E.ch, doneAt: 3, region: E.region, marks: [mk('well', -100, -100)] },
        9: { ch: 9, doneAt: 4, region: E.region, marks: [
          mk('altar', 1e9, 0), { kind: 'altar', at: { site: 'nope-site' } }, { kind: 'zzz', at: { site: E.base } }, { kind: 'altar' },
          mk('altar', 5, 5, { tag: '示意' }), { kind: 'altar', at: { site: 'unknown-near', dx: 1 }, ref: { site: E.base, dx: -30, dy: -90 } },
        ] },
        10: { ch: 11, doneAt: 5, marks: [mk('altar', 0, 0)] },
        11: { ch: 11, doneAt: 'x', marks: [mk('altar', 0, 0)] },
        12: 'abc',
      } };
      const WANT = 7; // 5 + ch9 里两条有效的

      step('造台账（含坏数据），打开页面，留痕数量对');
      await seed(c, url, JSON.stringify(ledger));
      await up(c, url, '台账页');
      await settle(c, '台账页');
      let o = await info(page);
      if (o.total !== WANT) throw new Error(`留痕应有 ${WANT} 处，实际 ${o.total}：${JSON.stringify(o.items.map((i) => [i.ch, i.kind]))}`);
      const kinds = o.items.map((i) => i.kind).sort().join();
      if (kinds !== 'altar,altar,altar,grave,pillar,road,well') throw new Error(`留痕种类不对：${kinds}`);
      if (o.items.some((i) => i.ch === 8 || i.ch === E.ch || i.ch === 11)) throw new Error('别的区域的 / 本章自己的 / 坏章的留痕不该在');
      if (o.items.some((i) => !Number.isFinite(i.x) || !Number.isFinite(i.y))) throw new Error('留痕坐标出现非有限数');
      const s0 = await page.evaluate(([b]) => window.__game.siteWorld(b), [E.base]);
      const refOne = o.items.find((i) => Math.abs(i.x - (s0.x - 30)) < 1e-6 && Math.abs(i.y - (s0.y - 90)) < 1e-6);
      if (!refOne) throw new Error('ref 折回写法没画到 ref 指的位置');

      step('图标档：看得见的都画了（6 个点 + 1 条路）');
      await page.evaluate(([x, y]) => window.__game.cameraTo(x, y, 0.7), [s0.x, s0.y]);
      await settle(c, '图标档');
      o = await info(page);
      if (o.mode !== 'icons') throw new Error(`缩放 0.7 应是图标档，实际 ${o.mode}`);
      if (o.visible !== 7) throw new Error(`屏幕范围内应画 7 处（6 点 + 1 路），实际 ${o.visible}`);

      step('画层次序：地面 < 台账 < 布景与人');
      const L = o.layers;
      const ix = (n) => L.indexOf(n);
      if (!(ix('ground') >= 0 && ix('ground') < ix('ledger') && ix('ledger') < ix('items'))) throw new Error(`画层次序不对：${L.join(' > ')}`);

      step('像素对比：叠层开 / 关两帧，人身上一样，空地上的留痕处不一样（假时钟冻结时间，三帧同一时刻）');
      const pr = await pixelCheck(c, E);
      const badPixel = judge(pr);
      if (badPixel) throw new Error(badPixel);

      step('镜头没动只贴图，动了才重画');
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [LS, JSON.stringify(ledger)]);
      await page.evaluate(([x, y]) => { window.__game.reloadLedger(); window.__game.cameraTo(x, y, 0.7); }, [s0.x, s0.y]);
      await settle(c, '重画');
      const r0 = await info(page);
      await page.waitForTimeout(500);
      const r1 = await info(page);
      if (r1.redraws !== r0.redraws) throw new Error(`镜头没动，叠层还在重画：${r0.redraws} → ${r1.redraws}`);
      if (r1.blits < r0.blits + 5) throw new Error(`每帧应贴图：贴图次数只涨了 ${r1.blits - r0.blits}`);
      await page.evaluate(([x, y]) => { window.__game.cameraTo(x + 7, y + 3, 0.7); window.__game.renderNow(); }, [s0.x, s0.y]);
      const r2 = await info(page);
      if (r2.redraws !== r1.redraws + 1) throw new Error(`镜头动了应重画一次：${r1.redraws} → ${r2.redraws}`);

      step('缩放三档与阈值一致');
      const TH = { icon: 0.2, dot: 0.08 };
      const modeOf = (z) => (z >= TH.icon ? 'icons' : z >= TH.dot ? 'dots' : 'off');
      for (const z of [0.7, 0.45, 0.2, 0.15, 0.1, 0.05]) {
        await page.evaluate(([x, y, z]) => { window.__game.cameraTo(x, y, z); window.__game.renderNow(); }, [s0.x, s0.y, z]);
        const a = await info(page);
        const cam = await page.evaluate(() => window.__game.camera.zoom);
        if (a.mode !== modeOf(cam)) throw new Error(`镜头缩放 ${cam.toFixed(3)}：应是 ${modeOf(cam)} 档，实际 ${a.mode}`);
      }
      if (dev) {
        const r = await page.evaluate(async () => {
          const M = await import(/* @vite-ignore */ '/src/engine/shell/ledgerLayer.ts');
          const out = { edges: [M.LedgerLayer.modeFor(0.2), M.LedgerLayer.modeFor(0.1999), M.LedgerLayer.modeFor(0.08), M.LedgerLayer.modeFor(0.0799)], consts: [M.LEDGER_ICON_MIN_ZOOM, M.LEDGER_DOT_MIN_ZOOM] };
          const cv = document.createElement('canvas'); cv.width = 390; cv.height = 844;
          const items = Array.from({ length: 150 }, (_, i) => ({ kind: ['altar', 'well', 'pillar', 'grave'][i % 4], x: (i % 13) * 4, y: Math.floor(i / 13) * 4, ch: 7 }));
          const bank = { staticImage: () => null };
          const layer = new M.LedgerLayer(bank, () => '#888', items);
          const cam = (z) => ({ vw: 390, vh: 844, x: 20, y: 20, zoom: z, viewScale: 1, anchorY: 300, sprite: 0.5, toScreen: (wx, wy) => ({ x: (wx - 20) * z + 195, y: (wy - 20) * z + 300 }) });
          layer.draw(cv.getContext('2d'), cam(0.12), 1); out.dots = layer.info();
          layer.draw(cv.getContext('2d'), cam(0.05), 1); out.off = layer.info();
          layer.draw(cv.getContext('2d'), cam(0.5), 1); out.icons = layer.info();
          return out;
        });
        if (r.edges.join() !== 'icons,dots,dots,off') throw new Error(`阈值边界不对：${r.edges}（常量 ${r.consts}）`);
        if (r.dots.mode !== 'dots' || r.dots.visible > 6 || r.dots.visible < 1) throw new Error(`150 个留痕在缩放 0.12 应合并成少数几个点，实际 ${r.dots.visible}`);
        if (r.off.mode !== 'off' || r.off.visible !== 0) throw new Error(`缩放 0.05 应不画，实际 ${JSON.stringify(r.off)}`);
        if (r.icons.mode !== 'icons' || r.icons.visible < 100) throw new Error(`缩放 0.5 应画图标，实际 ${JSON.stringify(r.icons)}`);
      }

      step('留痕上百：一帧耗时有上限，镜头不动不重画');
      const many = { v: 1, chapters: { 7: { ch: 7, doneAt: 1, region: E.region, marks: Array.from({ length: 160 }, (_, i) => mk(['altar', 'well', 'pillar', 'grave'][i % 4], ((i * 37) % 301) - 150, ((i * 53) % 301) - 150)) } } };
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [LS, JSON.stringify(many)]);
      await page.evaluate(([x, y]) => { window.__game.reloadLedger(); window.__game.cameraTo(x, y, 0.7); }, [s0.x, s0.y]);
      await settle(c, '上百条');
      o = await info(page);
      if (o.total !== 160) throw new Error(`应有 160 处留痕，实际 ${o.total}`);
      const ms = await page.evaluate(() => { const t0 = performance.now(); for (let i = 0; i < 30; i++) window.__game.renderNow(); return (performance.now() - t0) / 30; });
      const o2 = await info(page);
      if (o2.redraws !== o.redraws) throw new Error('上百条留痕，镜头不动也在重画');
      if (ms > 25) throw new Error(`上百条留痕一帧平均 ${ms.toFixed(1)} 毫秒，超过 25`);

      step('坏数据：不抛错、当没有 / 只丢坏的那条，游戏照玩');
      const bads = [
        ['不是 JSON', 'not json {', 0], ['版本不对', '{"v":2,"chapters":{}}', 0], ['数组', '[]', 0], ['null', 'null', 0], ['chapters 不是对象', '{"v":1,"chapters":"x"}', 0],
        ['marks 不是数组', JSON.stringify({ v: 1, chapters: { 7: { ch: 7, doneAt: 1, marks: 'x' } } }), 0],
        ['单条坏', JSON.stringify({ v: 1, chapters: { 7: { ch: 7, doneAt: 1, region: E.region, marks: [null, 5, 'a', { kind: 'altar', at: { site: E.base, dx: 'a' } }, { kind: 'altar', at: { site: E.base, dx: 3 } }] } } }), 1],
        ['没有账本', null, 0],
      ];
      for (const [name, json, want] of bads) {
        await seed(c, url, json);
        await up(c, url, `坏数据「${name}」`);
        const b = await info(page);
        if (b.total !== want) throw new Error(`坏数据「${name}」：留痕应有 ${want} 处，实际 ${b.total}`);
        const v = await page.evaluate(() => { window.__game.advance(1); window.__game.renderNow(); return window.__game.validate(); });
        if (v.length) throw new Error(`坏数据「${name}」：validate 不空：${v[0]}`);
      }
    },
  },
];
