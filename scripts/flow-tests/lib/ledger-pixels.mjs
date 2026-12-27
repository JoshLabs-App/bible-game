// 台账叠层「在人下面」的像素对比（ledger-overlay 剧本用；也可 node 直接跑做诊断，见文件末）。
// 做法：新开一页，Playwright 假时钟（page.clock.install）接管 requestAnimationFrame / performance.now / Date.now，
// 先 runFor 让地面分块建完、图集解码完，再冻结时间，在同一个同步片段里取「开 / 关 / 开」三帧；
// 三帧在同一个假时间点上画，精灵动画相位相同，同样的叠层逐像素相等，不需要「稳定点」过滤。
// 判据：在精灵的不透明掩膜（图集里 alpha=255、向内缩 1 个屏幕像素；镜头拉近到 2.2）上，叠层开与关逐像素完全一致。
// record = true 时另给每帧记「绘制调用清单」，列出差异像素最后是被谁写的（诊断用）。

const RECORDER = `(() => {
  const proto = CanvasRenderingContext2D.prototype, calls = (window.__calls = []);
  window.__rec = false;
  const main = () => document.getElementById('ch13-canvas');
  const paths = new WeakMap();
  const tx = (ctx, x, y) => { const m = ctx.getTransform(); return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; };
  const pt = (ctx, x, y) => { let p = paths.get(ctx); if (!p) paths.set(ctx, (p = [])); p.push(tx(ctx, x, y)); };
  const bbox = (ps, pad) => { const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]); return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad]; };
  const hook = (name, f) => { const o = proto[name]; proto[name] = function (...a) { try { f.call(this, a); } catch (e) {} return o.apply(this, a); }; };
  hook('beginPath', function () { paths.set(this, []); });
  hook('moveTo', function (a) { pt(this, a[0], a[1]); });
  hook('lineTo', function (a) { pt(this, a[0], a[1]); });
  hook('rect', function (a) { pt(this, a[0], a[1]); pt(this, a[0] + a[2], a[1] + a[3]); });
  hook('arc', function (a) { pt(this, a[0] - a[2], a[1] - a[2]); pt(this, a[0] + a[2], a[1] + a[2]); });
  hook('ellipse', function (a) { pt(this, a[0] - a[2], a[1] - a[3]); pt(this, a[0] + a[2], a[1] + a[3]); });
  const rec = (ctx, t, bb, extra) => { if (!window.__rec) return; calls.push({ i: calls.length, t, main: ctx.canvas === main(), alpha: ctx.globalAlpha, comp: ctx.globalCompositeOperation, fill: String(ctx.fillStyle).slice(0, 24), bb, ...extra }); };
  hook('fillRect', function (a) { rec(this, 'fillRect', bbox([tx(this, a[0], a[1]), tx(this, a[0] + a[2], a[1] + a[3])], 0)); });
  hook('fill', function () { const p = paths.get(this); if (p && p.length) rec(this, 'fill', bbox(p, 1)); });
  hook('stroke', function () { const p = paths.get(this); if (p && p.length) rec(this, 'stroke', bbox(p, this.lineWidth)); });
  hook('quadraticCurveTo', function (a) { pt(this, a[0], a[1]); pt(this, a[2], a[3]); });
  hook('bezierCurveTo', function (a) { pt(this, a[0], a[1]); pt(this, a[2], a[3]); pt(this, a[4], a[5]); });
  hook('arcTo', function (a) { pt(this, a[0], a[1]); pt(this, a[2], a[3]); });
  hook('roundRect', function (a) { pt(this, a[0], a[1]); pt(this, a[0] + a[2], a[1] + a[3]); });
  hook('strokeRect', function (a) { rec(this, 'strokeRect', bbox([tx(this, a[0], a[1]), tx(this, a[0] + a[2], a[1] + a[3])], this.lineWidth)); });
  hook('clearRect', function (a) { rec(this, 'clearRect', bbox([tx(this, a[0], a[1]), tx(this, a[0] + a[2], a[1] + a[3])], 0)); });
  hook('fillText', function (a) { const p = tx(this, a[1], a[2]); rec(this, 'fillText', [p[0] - 200, p[1] - 40, p[0] + 200, p[1] + 20], { src: String(a[0]).slice(0, 12) }); });
  hook('strokeText', function (a) { const p = tx(this, a[1], a[2]); rec(this, 'strokeText', [p[0] - 200, p[1] - 40, p[0] + 200, p[1] + 20]); });
  hook('putImageData', function () { rec(this, 'putImageData', [-1e9, -1e9, 1e9, 1e9]); });
  hook('drawImage', function (a) {
    const im = a[0]; const n = a.length; const [dx, dy, dw, dh] = n === 3 ? [a[1], a[2], im.width, im.height] : n === 5 ? [a[1], a[2], a[3], a[4]] : [a[5], a[6], a[7], a[8]];
    const src = im instanceof HTMLCanvasElement ? (im === main() ? 'main-canvas' : 'offscreen-canvas(台账叠层)') : (im.src ? im.src.split('/').pop() : '?');
    rec(this, 'drawImage', bbox([tx(this, dx, dy), tx(this, dx + dw, dy + dh)], 0), { src, args: a.slice(1).map((v) => Math.round(v * 10000) / 10000), mat: (() => { const m = this.getTransform(); return [m.a, m.d, m.e, m.f].map((v) => Math.round(v * 10000) / 10000); })() });
  });
})();`;

const ZOOM = 2.2;

/** 取「开 / 关 / 开」三帧并比对。c = 剧本环境（ctx、base、h）；E = 环境表；opts.record = 记绘制调用。返回 { ok, msg, detail }。 */
export async function pixelCheck(c, E, { record = false } = {}) {
  const { ctx, base, h } = c;
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    if (record) await page.addInitScript(RECORDER);
    await page.clock.install({ time: 0 });
    await page.goto(`${base}/chapter.html?ch=${E.ch}&qa=1`, { waitUntil: 'load', timeout: 30000 });
    // 假时钟下 rAF 只在 runFor 时走：一边推进假时间，一边用真时间等图和脚本
    const pump = async (cond, what, max = 150) => {
      for (let i = 0; i < max; i++) {
        await page.clock.runFor(100);
        if (await page.evaluate(cond)) return;
        await page.waitForTimeout(40);
      }
      throw new Error(`${what}（假时钟下等不到）`);
    };
    await pump(() => !!window.__game && window.__game.validate().join() !== 'validate 还没载入', '页面没起来');
    const mk = (kind, dx, dy) => ({ kind, at: { site: E.base, dx, dy } });
    const geo = await page.evaluate(([base, id]) => { const g = window.__game, m = g.motion().find((q) => q.id === id), s = g.siteWorld(base); return m ? { wx: m.wx, wy: m.wy, sx: s.x, sy: s.y } : null; }, [E.base, E.mover]);
    if (!geo) throw new Error(`没有会动的东西 ${E.mover}`);
    const A = { dx: geo.wx - geo.sx, dy: geo.wy - geo.sy }, B = { dx: A.dx, dy: A.dy - 60 };
    const two = { v: 1, chapters: { 7: { ch: 7, doneAt: 1, region: E.region, marks: [mk('altar', A.dx, A.dy), mk('altar', B.dx, B.dy)] } } };
    await page.evaluate(([k, v, x, y, z]) => { localStorage.setItem(k, v); window.__game.reloadLedger(); window.__game.cameraTo(x, y, z); }, ['gen_ledger_v1', JSON.stringify(two), geo.wx, geo.wy, ZOOM]);
    // 推进假时间：地面分块建完、图集与台账图标解码完、叠层不再重画；然后冻结
    let last = -1, same = 0;
    for (let i = 0; i < 200 && same < 6; i++) {
      await page.clock.runFor(100);
      await page.waitForTimeout(40);
      const st = await page.evaluate(([x, y, z]) => { const g = window.__game; g.cameraTo(x, y, z); g.renderNow(); return { r: g.ledgerOverlay().redraws, pend: g.drawn()?.pending ?? 0 }; }, [geo.wx, geo.wy, ZOOM]);
      same = st.r === last && st.pend === 0 ? same + 1 : 0; last = st.r;
    }
    if (same < 6) throw new Error('剧本自身问题：叠层 / 图集一直没稳定（假时钟下推进 20 秒仍在变）');

    // 冻结在这里：下面一个同步片段里取三帧
    const res = await page.evaluate(async ([id, base, bdx, bdy, empty, full, record]) => {
      const g = window.__game, cv = document.getElementById('ch13-canvas'), kk = cv.width / cv.clientWidth, c2 = cv.getContext('2d');
      g.renderNow();
      const rec = g.drawn().recs.find((r) => r.id === id);
      if (!rec) return { err: `drawn() 里没有 ${id}` };
      const SPEC = { patriarch: ['/sprites/patriarch_sheet.webp', 6, 5], lot: ['/sprites/patriarch_sheet.webp', 6, 5], clansman: ['/sprites/clansman_sheet.webp', 6, 5], sheep: ['/sprites/sheep_sheet.webp', 4, 4] };
      const sp = SPEC[rec.src];
      if (!sp) return { err: `不认识的图集 ${rec.src}` };
      const img = new Image(); img.src = sp[0]; await img.decode();
      // decode 是异步的：这里的 await 之后重新取一次 rec（时间被冻结，不会变）
      g.renderNow();
      const r2 = g.drawn().recs.find((r) => r.id === id);
      const cw = img.naturalWidth / sp[1], chh = img.naturalHeight / sp[2], W = Math.floor(cw), H = Math.floor(chh);
      // 掩膜 = 把「同一张图、同一个源矩形、同一个目标矩形、同样的画布缩放与平滑设置」单独画到一张透明画布上，
      // 取 alpha 恰好 255 的屏幕像素（图集被缩小到 1/9 时，边缘会被滤波混进透明像素，不能按源图的 alpha 推）；再向内缩 1 个屏幕像素。
      const mk = document.createElement('canvas'); mk.width = cv.width; mk.height = cv.height;
      const mx = mk.getContext('2d'); mx.imageSmoothingEnabled = c2.imageSmoothingEnabled; mx.imageSmoothingQuality = c2.imageSmoothingQuality;
      mx.setTransform(kk, 0, 0, kk, 0, 0);
      const w = r2.h * cw / chh;
      if (r2.mirrored) { mx.translate(r2.x, 0); mx.scale(-1, 1); mx.drawImage(img, r2.col * cw, r2.row * chh, W, H, -w / 2, r2.y - r2.h, w, r2.h); }
      else mx.drawImage(img, r2.col * cw, r2.row * chh, W, H, r2.x - w / 2, r2.y - r2.h, w, r2.h);
      const md = mx.getImageData(0, 0, mk.width, mk.height).data, MW = mk.width;
      const solidAt = (x, y) => md[(y * MW + x) * 4 + 3] === 255;
      const pts = [];
      for (let y = 1; y < mk.height - 1; y++) for (let x = 1; x < MW - 1; x++) {
        if (!solidAt(x, y)) continue;
        let ok = true;
        for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) if (!solidAt(x + i, y + j)) { ok = false; break; }
        if (ok) pts.push([x, y]);
      }
      const cam = g.camera, vh = innerHeight, insetBottom = Math.min(236, Math.round(vh * 0.28)), ay = 72 + (vh - 72 - insetBottom) / 2;
      const ss = 0.46 + 0.3 * Math.max(0, Math.min(1, cam.zoom / 0.7));
      const wB = g.siteWorld(base, bdx, bdy), spot = { x: (wB.x - cam.x) * cam.zoom + innerWidth / 2, y: (wB.y - cam.y) * cam.zoom + ay };
      const read = (x, y, ww, hh) => Array.from(c2.getImageData(Math.round(x * kk), Math.round(y * kk), ww, hh).data);
      const frame = (json, withRec) => {
        localStorage.setItem('gen_ledger_v1', json); g.reloadLedger(); g.renderNow();
        if (withRec) { window.__calls.length = 0; window.__rec = true; }
        g.renderNow();
        window.__rec = false;
        const mine = withRec ? window.__calls.slice() : null;
        const all = c2.getImageData(0, 0, cv.width, cv.height).data;
        const at = pts.map(([x, y]) => [all[(y * cv.width + x) * 4], all[(y * cv.width + x) * 4 + 1], all[(y * cv.width + x) * 4 + 2], all[(y * cv.width + x) * 4 + 3]]);
        return { mine, at, spot: read(spot.x - 8, spot.y - 56 * ss * 0.5 - 6, 16, 12), t: g.time, pos: g.drawn().recs.find((r) => r.id === id) };
      };
      // 对照帧：台账叠层照常「贴一次」（走同一条画布路径），但贴的内容换成几乎全空的图。
      // 不能用「台账清空」当对照：Chrome 画布在「贴了一张非空画布」与「什么都没贴」两种情况下，
      // 同一张精灵图的栅格化路径不同（缩小滤波差约 4%，与谁盖谁无关；记录器逐调用证实绘制调用完全一样）。
      const faint = document.createElement('canvas'); faint.width = cv.width; faint.height = cv.height;
      { const fx = faint.getContext('2d'); fx.fillStyle = 'rgba(0,0,0,0.004)'; fx.fillRect(0, 0, 1, 1); }
      const oDI = c2.drawImage;
      const withSub = (f) => { c2.drawImage = function (im, ...r) { return oDI.call(this, im instanceof HTMLCanvasElement && im !== cv && im.width === cv.width && im.height === cv.height ? faint : im, ...r); }; try { return f(); } finally { c2.drawImage = oDI; } };
      // 预热：Chrome 对「反复回读像素」的画布会改用软件栅格，切换发生在前几次回读；先读几次，让三帧都在同一种栅格模式下
      for (let i = 0; i < 8; i++) { g.renderNow(); c2.getImageData(0, 0, 1, 1); }
      const on = frame(full, record), calls = record ? on.mine : [];
      const sub = withSub(() => frame(full, false));
      const on2 = frame(full, record);
      const diffIdx = [];
      pts.forEach((_, i) => { if ([0, 1, 2].some((j) => on.at[i][j] !== sub.at[i][j])) diffIdx.push(i); });
      const diffOnOn2 = pts.filter((_, i) => [0, 1, 2].some((j) => on.at[i][j] !== on2.at[i][j])).length;
      let spotDiff = 0; for (let i = 0; i < on.spot.length; i += 4) if (on.spot[i] !== sub.spot[i] || on.spot[i + 1] !== sub.spot[i + 1] || on.spot[i + 2] !== sub.spot[i + 2]) spotDiff++;
      let writers = null;
      if (record) {
        writers = {};
        for (const i of diffIdx.slice(0, 400)) {
          const [x, y] = [pts[i][0] / kk, pts[i][1] / kk];
          const cov = calls.filter((q) => q.main && q.bb && x >= q.bb[0] && x <= q.bb[2] && y >= q.bb[1] && y <= q.bb[3]);
          const last = cov.slice(-2).map((q) => `${q.t}${q.src ? '(' + q.src + ')' : ''} α${q.alpha}${q.comp !== 'source-over' ? ' ' + q.comp : ''} #${q.i}/${calls.length}`).join(' ← ');
          writers[last] = (writers[last] || 0) + 1;
        }
      }
      return { n: pts.length, diff: diffIdx.length, diffOnOn2, spotDiff, tSame: on.t === sub.t && on.t === on2.t, posSame: JSON.stringify([on.pos.x, on.pos.y, on.pos.row, on.pos.col]) === JSON.stringify([sub.pos.x, sub.pos.y, sub.pos.row, sub.pos.col]), writers, callCount: calls.length, allCalls: record ? calls.map((q) => `${q.i} ${q.t} ${q.src || ''} a=${q.alpha} ${q.comp} bb=${q.bb && q.bb.map(Math.round)}`) : null, callDiff: record ? calls.map((q, i) => { const o = on2.mine[i]; const f = (z) => z && `${z.t} ${z.src || ''} ${z.args || ''} ${z.mat || ''} ${z.alpha}`; return f(q) === f(o) ? null : `#${i}: ${f(q)} <> ${f(o)}`; }).filter(Boolean).slice(0, 12) : null, firstDiff: diffIdx.slice(0, 5).map((i) => [pts[i], on.at[i], sub.at[i]]) };
    }, [E.mover, E.base, B.dx, B.dy, JSON.stringify({ v: 1, chapters: {} }), JSON.stringify(two), record]);
    if (errors.length) throw new Error(`页面报错：${errors[0]}`);
    return res;
  } finally { await page.close(); }
}

/** 按剧本口径判：返回错误文字或 null。 */
export function judge(r) {
  if (r.err) return `剧本自身问题：${r.err}`;
  if (r.n < 12) return `剧本自身问题：人的不透明掩膜只有 ${r.n} 个点（要 ≥ 12）`;
  if (!r.tSame) return '剧本自身问题：三帧的游戏时间不一致';
  if (!r.posSame) return '剧本自身问题：三帧里人画的位置 / 帧不一致';
  if (r.diffOnOn2 > 0) return `剧本自身问题：同样的叠层两帧，人的不透明掩膜上仍有 ${r.diffOnOn2} 个点不同（假时钟没把画面冻住）`;
  if (r.diff > 0) return `台账盖到了人身上：叠层开 / 关两帧，人的不透明掩膜（${r.n} 点）上有 ${r.diff} 个点像素不一样`;
  if (r.spotDiff < 20) return `空地上的留痕处叠层开 / 关两帧几乎一样（只有 ${r.spotDiff} 个像素不同），留痕没画出来`;
  return null;
}
