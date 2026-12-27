// 第 13 章「移动方向与朝向一致」剧本（ch13-facing）：幕 3、4、5 各自用手指触摸事件玩一遍，
// 10Hz 同时采样 window.__ch13.drawn()（画布上「真正画出去」的精灵、行、列、是否镜像、屏幕位置；?qa=1）与 motion()（引擎上报），
// 断言 R1–R6（方案 docs/CH13_MAP_AND_FACING_PLAN.md 第七节）。B0-3b 起判据读的是 drawn()，不再信引擎自己的上报：
//   · 镜像、行、列、是否待机、位移方向，全部取自画布变换与 drawImage 的源矩形（渲染端把镜像取反、步态帧冻结，上报数据都不变，只有 drawn() 看得出）；
//   · 速度由「画出的屏幕位置换回世界坐标后的位移」算，不用引擎上报的速度；
//   · 另加 R7（走动中画出的步态帧必须在换）、R8（画出的位置、高度与上报一致）、D（画出的与上报的不一致）。
// 判据是本文件自己写的「几何常识」（向右走不镜像、向左走镜像、向上走背影、向下走斜前、直上直下的牛用方向图……），
// 不读 src/core/facing.ts：这样把镜像条件取反（或让羊走路取腾跃帧）时，页面上画出来的和这里的常识对不上，剧本才会变红。
// 任何一条违规出现一次就失败，并打印违规的 Mover、时间、速度和画面行列。
const BTN = '#ch13-hint-btn';
const REF = { human: 0.17, sheep: 0.22, cattle: 0.24 }; // 每个步态帧走过的距离 / 身高（人取自主沙盘；羊、牛按各自 walkFps）
const IDLE_ROWS = { human: [0, 4], sheep: [0, 3] };
const WALK_ROWS = { human: [1, 2, 3], sheep: [1, 2] };

async function q(page, expr) { return page.evaluate(`(() => { const q = window.__ch13; return ${expr}; })()`); }

async function touchHand(page, ctx) {
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  const t = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1], id: 1, radiusX: 10, radiusY: 10, force: 1 }] : [] });
  const pts = (from, to, steps) => Array.from({ length: steps }, (_, i) => [from[0] + ((to[0] - from[0]) * (i + 1)) / steps, from[1] + ((to[1] - from[1]) * (i + 1)) / steps]);
  /** 一笔：按下—移动—抬起；gap = 两个移动事件之间等几毫秒；hold = 抬起前停多久。 */
  const stroke = async (from, to, steps = 14, gap = 14, hold = 80) => {
    await t('touchStart', from);
    for (const p of pts(from, to, steps)) { await t('touchMove', p); await page.waitForTimeout(gap); }
    await page.waitForTimeout(hold); await t('touchEnd', null);
  };
  /** 按下后分几段移动（可以往回）：legs = [[to, steps, gap], …]。 */
  const path = async (from, legs) => {
    await t('touchStart', from);
    let cur = from;
    for (const [to, steps, gap] of legs) { for (const p of pts(cur, to, steps)) { await t('touchMove', p); await page.waitForTimeout(gap); } cur = to; }
    await page.waitForTimeout(80); await t('touchEnd', null);
  };
  return { stroke, path };
}

/** 页内 10Hz 采样器：真实时间每 100ms 记一次；step(sec) 是按游戏时间每 0.1 秒推进并记一次（演出幕不用干等）。 */
async function installSampler(page) {
  await page.evaluate(() => {
    window.__rows = [];
    const rec = () => { const k = window.__ch13; window.__rows.push({ mo: k.motion(), dr: k.drawn() }); };
    window.__timer = setInterval(rec, 100);
    // 演出幕按游戏时间推进：每 0.1 秒推进后立刻画一帧再采样，drawn() 才跟得上
    window.__stepRec = (sec) => { clearInterval(window.__timer); for (let t = 0; t < sec - 1e-9; t += 0.1) { window.__ch13.advance(0.1); window.__ch13.renderNow(); rec(); } window.__timer = setInterval(rec, 100); };
  });
}
const stepRec = (page, sec) => page.evaluate((s) => window.__stepRec(s), sec);
const takeRows = (page) => page.evaluate(() => { const r = window.__rows; window.__rows = []; return r; });

// ---------- 判据 ----------
const deg = (a, b) => { let d = Math.abs(a - b) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d; return (d * 180) / Math.PI; };

const frameKey = (r) => `${r.src}:${r.row}:${r.col}:${r.frame}`;
const kindOf = (src) => (/^(patriarch|lot|clansman)$/.test(src) ? 'human' : src === 'sheep' ? 'sheep' : 'cattle');
const walkingRow = (kind, d) => (kind === 'human' ? [1, 2, 3].includes(d.row) : kind === 'sheep' ? [1, 2].includes(d.row) : !/graze/.test(d.src));

/**
 * 把「引擎上报」(mo) 和「画布上画出的」(dr) 融成检查用的行：方向、行列、镜像、走 / 停、位置全部取自 dr；
 * 上报只用来对账（D / R8），以及 R2 需要的步态相位、身高。画面帧时间与上报不是同一刻的采样（刚点了继续还没画）跳过。
 */
function fuse(samples, label) {
  const rows = [], bad = [], notDrawnEarly = [];
  let total = 0, stale = 0;
  for (const { mo, dr } of samples) {
    if (!dr) continue;
    const byId = new Map();
    for (const d of dr.recs) { if (byId.has(d.id)) bad.push(`${label} D ${d.id} 同一帧画了两次`); byId.set(d.id, d); }
    for (const m of mo) {
      total++;
      if (Math.abs(dr.time - m.t) > 1e-9) { stale++; continue; }
      const d = byId.get(m.id);
      if (!d) {
        // 图还在加载（drawn().pending > 0；牛的第二帧吃草图、方向图幕 4 才取）：精灵库取不到图就什么都不画，牛会短暂不见——已知缺口，记数不判红（见 docs/verification/flow-tests.md「新发现」）
        if (dr.pending > 0) { notDrawnEarly.push(`${m.id}@${m.t.toFixed(1)}`); continue; }
        bad.push(`${label} D ${m.id} t=${m.t.toFixed(1)}s 上报有它，画布上没画出来`); continue;
      }
      const kind = kindOf(d.src), cam = dr.cam;
      const sprite = kind !== 'cattle' ? 'sheet' : /graze/.test(d.src) ? 'graze' : d.src === 'heading' ? 'heading' : 'walk';
      const frame = kind !== 'cattle' ? '' : d.src === 'heading' ? `heading-${d.col}${d.rot >= 0 ? 'a' : 'b'}${d.mirrored ? 'F' : ''}` : d.src.replace('cattle_', '') + (d.mirrored ? 'F' : '');
      rows.push({
        id: m.id, kind, t: dr.time, zoom: cam.zoom, body: m.body, gait: m.gait, band: m.band,
        // 画出的屏幕位置 → 世界坐标（相机取画这一帧时的）
        wx: cam.x + (d.x - cam.ax) / cam.zoom, wy: cam.y + (d.y - cam.ay) / cam.zoom,
        flipX: d.mirrored, row: d.row, col: d.col, src: d.src, sprite, frame, moving: walkingRow(kind, d),
      });
      const same = (a, b, what) => { if (a !== b) bad.push(`${label} D ${m.id} t=${m.t.toFixed(1)}s 上报与画出的不一致：${what} 上报 ${a}，画出 ${b}`); };
      same(m.kind, kind, '种类');
      same(m.flipX, d.mirrored, '镜像');
      if (kind !== 'cattle') { same(m.row, d.row, '图集行'); same(m.col, d.col, '图集列'); }
      if (Math.hypot(m.sx - d.x, m.sy - d.y) > 1.5) bad.push(`${label} R8 ${m.id} t=${m.t.toFixed(1)}s 画出的位置 (${d.x.toFixed(1)},${d.y.toFixed(1)}) 与上报 (${m.sx.toFixed(1)},${m.sy.toFixed(1)}) 差 > 1.5 像素`);
      if (Math.abs(d.h - m.body) > 0.02 * m.body + 0.5) bad.push(`${label} R8 ${m.id} t=${m.t.toFixed(1)}s 画出的高度 ${d.h.toFixed(1)} 与上报身高 ${m.body.toFixed(1)} 不符`);
    }
  }
  // 画出的帧与上报不是同一刻的采样会被跳过；跳过太多就说明对账没做成（渲染停了 / 帧时间对不上），不能算过
  if (total && stale / total > 0.25) bad.push(`${label} D 对账采样 ${total} 个里有 ${stale} 个画出的帧与上报不是同一刻（> 25%）：渲染可能停了`);
  // 「图还在加载」只是暂时的：被放过的那几个，后来必须真的画出来过，否则就是一直没画（永远加载不上也不能算过）
  for (const id of new Set(notDrawnEarly.map((x) => x.split('@')[0]))) if (!rows.some((r) => r.id === id)) bad.push(`${label} D ${id} 整段都没有画出来（图一直没加载好？）`);
  if (notDrawnEarly.length) console.log(`      [数据] ${label}：图还在加载时有 ${notDrawnEarly.length} 次「上报有、画布没画」：${[...new Set(notDrawnEarly.map((x) => x.split('@')[0]))].join('、')}，最晚 t=${notDrawnEarly.map((x) => +x.split('@')[1]).sort((a, b) => b - a)[0]}s`);
  return { rows, bad };
}

function analyse(samples, label) {
  const fused = fuse(samples, label);
  const rows = fused.rows;
  const bad = [...fused.bad];
  if (!rows.length) bad.push(`${label} D 一行画出的记录都没有（drawn() 为空）`);
  const stats = {};
  const note = (rule, r, extra) => bad.push(`${label} ${rule} ${r.id} t=${r.t.toFixed(1)}s ${extra} | 画出 mirrored=${r.flipX} row=${r.row} col=${r.col} src=${r.src} frame=${r.frame || '-'} 走动=${r.moving}`);
  const ids = [...new Set(rows.map((r) => r.id))];
  for (const id of ids) {
    const S = rows.filter((r) => r.id === id).sort((a, b) => a.t - b.t);
    const v = S.map((r, i) => {
      if (i === 0) return null;
      const dt = r.t - S[i - 1].t;
      if (dt < 0.04 || dt > 0.35) return null;
      const vx = ((r.wx - S[i - 1].wx) / dt) * r.zoom, vy = ((r.wy - S[i - 1].wy) / dt) * r.zoom;
      return { vx, vy, s: Math.hypot(vx, vy), dir: Math.atan2(vy, vx), dt };
    });
    const st = { moving: 0, reversals: 0, starts: [] };
    let movingRun = 0, standRun = 0, idleSlide = 0, lastDir = null, inTurn = false;
    const toggles = [];
    for (let i = 1; i < S.length; i++) {
      const r = S[i], p = S[i - 1], w = v[i];
      if (!w) { movingRun = 0; standRun = 0; idleSlide = 0; continue; }
      if (r.moving) st.moving++;
      if (r.moving !== p.moving) { toggles.push(r.t); if (r.moving) st.starts.push(r.t); }
      // R6 走停不闪：1 秒内走↔停切换 ≤ 2 次
      const recent = toggles.filter((t) => r.t - t <= 1);
      if (recent.length > 2 && r.moving !== p.moving) note('R6', r, `1 秒内走停切换 ${recent.length} 次`);
      // R3 静止不滑：画成待机的，速度不能还在滑；待机行必须是待机行
      if (!r.moving) {
        idleSlide = w.s > 12 && v[i - 1] && v[i - 1].s > 12 ? idleSlide + 1 : 0;
        if (idleSlide >= 1) note('R3', r, `画成待机却在滑行（速度 ${w.s.toFixed(0)} px/s）`);
        if (r.kind !== 'cattle' && !IDLE_ROWS[r.kind].includes(r.row)) note('R3', r, `待机但取了行走行 ${r.row}`);
        if (r.kind === 'cattle' && r.sprite !== 'graze') note('R3', r, `牛待机却不是吃草图（${r.sprite}）`);
      } else {
        if (r.kind !== 'cattle' && !WALK_ROWS[r.kind].includes(r.row)) note('R1', r, `行走但取了待机行 ${r.row}`);
        if (r.kind === 'cattle' && r.sprite === 'graze') note('R1', r, '牛在走却画吃草图');
      }
      // 画风：同一个朝向带里，羊的待机行和行走行必须同一风格集（0、1 写实；2、3 像素。图集里朝后的行只有像素版，朝前 / 侧面只有写实版）
      // （待机时没有速度可对，朝向带用引擎的 band；画出的行才是被判的对象）
      if (r.kind === 'sheep' && (r.row >= 2) !== (r.band === 'back')) note('R4', r, `羊的画风与朝向不一致（朝向带 ${r.band} 却取了行 ${r.row}：待机与行走不是同一套画风）`);
      // R4：羊任何时候不取第 0 列（腾跃帧）；行走只取 1、3
      if (r.kind === 'sheep') {
        if (r.col === 0) note('R4', r, '羊取了第 0 列（前肢腾跃帧）');
        if (r.moving && r.col !== 1 && r.col !== 3) note('R4', r, `羊行走取了第 ${r.col} 列（只许 1、3）`);
      }
      // 原地踏步：走着的画面，速度却近乎 0 持续 0.5 秒
      standRun = r.moving && w.s < 3 ? standRun + 1 : 0;
      if (standRun === 5) note('R2', r, '原地踏步（画面在迈步，速度≈0）');
      // R1 方向一致：速度稳定在同一方向 ≥ 0.3 秒、速度 > 8 px/s 才判（起步和转身的瞬间不判，R5 要求 0.3 秒内跟上）
      const steady = i >= 3 && [i, i - 1, i - 2].every((k) => v[k] && v[k].s > 8) && [i - 1, i - 2].every((k) => deg(v[k].dir, w.dir) < 25);
      if (steady) {
        const { vx, vy, s } = w;
        if (!r.moving) note('R1', r, `速度 ${s.toFixed(0)} px/s 却画待机`);
        const back = vy < -0.45 * Math.abs(vx), side = Math.abs(vy) <= 0.25 * Math.abs(vx), front = vy > 0.5 * Math.abs(vx);
        const vert = Math.abs(vx) < 0.2 * Math.abs(vy), notVert = Math.abs(vx) > 0.3 * Math.abs(vy);
        // 向左走必须镜像、向右走不能镜像（人和羊；牛直上直下时方向图左右交替抬腿，不判镜像；是否「直上直下」由画出的位移判，不信上报）
        // 方向图（牛朝后）近乎停下时（< 20 px/s）位置差分的方向是噪声，也不判
        if (!(r.sprite === 'heading' && (vert || s < 20))) {
          if (vx < -0.1 * s && !r.flipX) note('R1', r, `向左走（vx=${vx.toFixed(0)}）却没镜像：倒着走`);
          if (vx > 0.1 * s && r.flipX) note('R1', r, `向右走（vx=${vx.toFixed(0)}）却镜像了：倒着走`);
        }
        if (r.kind === 'human') {
          if (back && r.row !== 3) note('R1', r, `向上走应取背影行 3，实际 ${r.row}`);
          if (side && r.row !== 2) note('R1', r, `向左右走应取侧面行 2，实际 ${r.row}`);
          if (front && r.row !== 1) note('R1', r, `向下走应取斜前行 1，实际 ${r.row}`);
        } else if (r.kind === 'sheep') {
          if (back && r.row !== 2) note('R1', r, `羊向上走应取行 2，实际 ${r.row}`);
          if ((side || front) && r.row !== 1) note('R1', r, `羊向下 / 左右走应取行 1，实际 ${r.row}`);
        } else {
          if ((back || vert) && r.sprite !== 'heading') note('R1', r, `牛向上或直上直下走应用方向图，实际 ${r.sprite}`);
          if ((side || front) && notVert && r.sprite !== 'walk') note('R1', r, `牛向左右 / 斜下走应用行走图，实际 ${r.sprite}`);
        }
        // R5 回头及时：这一段稳定方向与上一段（哪怕中间停过）相反 = 一次回头；到了「稳定 0.3 秒」这一刻朝向必须已经跟上（上面的 R1 在判），这里数次数
        if (lastDir !== null && deg(lastDir, w.dir) > 120 && !inTurn) { st.reversals++; inTurn = true; }
        if (lastDir !== null && deg(lastDir, w.dir) < 60) inTurn = false;
        lastDir = w.dir;
      }
      // R2 速度—步频：走了 ≥ 1 秒的稳定段内，每个步态帧走过的距离 / 身高 ∈ [0.4, 1.6] × 参考
      if (i >= 10 && S.slice(i - 9, i + 1).every((x) => x.moving) && v.slice(i - 9, i + 1).every((x) => x && x.s > 20)) {
        let dist = 0;
        for (let k = i - 9; k <= i; k++) dist += v[k].s * v[k].dt;
        const frames = S[i].gait - S[i - 10].gait;
        if (frames > 0.2) {
          const ratio = dist / (frames * r.body) / REF[r.kind];
          st.minRatio = Math.min(st.minRatio ?? 9, ratio); st.maxRatio = Math.max(st.maxRatio ?? 0, ratio);
          if (ratio < 0.4 || ratio > 1.6) note('R2', r, `步频与速度不匹配：每帧步幅是参考的 ${ratio.toFixed(2)} 倍（应在 0.4–1.6）`);
        }
      }
      // R7 步态帧确实在换：稳定走动 ≥ 1 秒，相邻采样画出的帧（图名 / 行 / 列）至少换 2 次；脚冻结、整个人平滑滑过去会在这里红
      if (i >= 10 && S.slice(i - 9, i + 1).every((x) => x.moving) && v.slice(i - 9, i + 1).every((x) => x && x.s > 20)) {
        let ch = 0;
        for (let k = i - 8; k <= i; k++) if (frameKey(S[k]) !== frameKey(S[k - 1])) ch++;
        st.minChanges = Math.min(st.minChanges ?? 99, ch);
        if (ch < 2) note('R7', r, `连续走 1 秒画出的步态帧只换了 ${ch} 次（脚冻结了？）`);
      }
      // R4 牛行走至少两种帧交替（连续走 ≥ 1 秒）
      if (r.kind === 'cattle') {
        movingRun = r.moving && w.s > 20 ? movingRun + 1 : 0;
        if (movingRun >= 10) {
          const set = new Set(S.slice(i - 9, i + 1).map((x) => x.frame + (x.flipX ? 'F' : '')));
          if (set.size < 2) note('R4', r, `牛连续走 1 秒只有一种帧（${[...set]}）`);
        }
      }
    }
    stats[id] = st;
  }
  return { bad, stats, ids };
}

async function toActFive(page, h, drag) {
  const cx = 195, cy = 340;
  await page.waitForTimeout(1800);
  for (const [dx, dy] of [[-170, 0], [170, 0], [170, 0], [0, -250], [0, 250], [0, 250]]) await drag.stroke([cx, cy], [cx + dx, cy + dy]);
  await h.waitFor(() => q(page, 'q.verses.includes(14)'), '四向看完没出 13:14', 8000);
  await q(page, 'q.advance(5.5)');
  await page.locator(BTN).click();
  await h.waitFor(() => q(page, 'q.verses.includes(16)'), '没出 13:16', 4000);
  await q(page, 'q.advance(5)');
  await h.waitFor(() => q(page, "q.step === 'dust_done'"), '尘沙没铺满');
  await page.locator(BTN).click();
  await h.waitFor(() => q(page, "q.step === 'walk'"), '没进走遍');
}

export default [
  {
    id: 'ch13-facing',
    name: '第 13 章移动方向与朝向一致（手机宽，手指触摸事件）：幕 3、4、5 10Hz 采样每个会动的东西，R1 方向一致 / R2 步频 / R3 静止不滑 / R4 动物帧合法 / R5 回头及时 / R6 走停不闪',
    async run({ page, ctx, h, step, go }) {
      const drag = await touchHand(page, ctx);
      const all = [];
      const check = (label, rows, cover) => {
        const r = analyse(rows, label);
        all.push(...r.bad);
        cover?.(r);
        return r;
      };

      step('幕 3：开场两人面对面站（亚伯兰在左朝右、罗得在右朝左）；先挑拖给罗得');
      await go('/ch13.html?act=3&qa=1');
      await h.waitFor(() => page.evaluate(() => !!window.__ch13 && window.__ch13.motion().length > 0), '没有 QA 钩子 motion()（?qa=1）');
      await installSampler(page);
      await page.waitForTimeout(1500);
      const first = await q(page, 'q.motion()');
      const fd = await q(page, 'q.drawn()');
      const dAb = fd && fd.recs.find((d) => d.id === 'abram'), dLot = fd && fd.recs.find((d) => d.id === 'lot');
      if (!dAb || !dLot) throw new Error('幕 3 开场画布上没有画出亚伯兰或罗得（drawn() 里没有）');
      // 取自画出的镜像：亚伯兰在左应朝右（不镜像），罗得在右应朝左（镜像）
      if (dAb.mirrored || !dLot.mirrored) throw new Error(`幕 3 开场亚伯兰应朝右（不镜像）、罗得应朝左（镜像），实际画出 亚伯兰 mirrored=${dAb.mirrored}，罗得 mirrored=${dLot.mirrored}：背对背站着`);
      if (!(dAb.x < dLot.x)) throw new Error(`幕 3 开场亚伯兰应在罗得左边，画出的位置 ${dAb.x.toFixed(0)} / ${dLot.x.toFixed(0)}`);
      if (first.some((m) => m.moving)) throw new Error('幕 3 开场有人在走');
      const hs = await q(page, 'q.hotspots()');
      const c = (id) => { const t = hs.find((x) => x.id === id); return [t.x + t.w / 2, t.y + t.h / 2]; };
      // 让出要标记本身走到罗得身上、按住至少 1.2 秒：慢拖，过罗得 70 像素，手指停住等它走完（B0-3a；只改操作，检查逻辑不动）
      const mk = c('marker'), lt = c('lot'), dl = Math.hypot(lt[0] - mk[0], lt[1] - mk[1]);
      await drag.stroke(mk, [lt[0] + ((lt[0] - mk[0]) / dl) * 70, lt[1] + ((lt[1] - mk[1]) / dl) * 70], 60, 28, 3500);
      await h.waitFor(() => q(page, 'q.verses.includes(8)'), '幕 3 没交出去');
      await stepRec(page, 5.5);
      await h.waitFor(() => q(page, "q.step === 'give_done'"), '幕 3 没走到可继续');
      check('幕3', await takeRows(page), (r) => {
        if (r.ids.length < 13) throw new Error(`幕 3 应有 13 个会动的东西（亚伯兰、罗得、5 羊 + 牧人、罗得的 4 羊 2 牛 1 牧人），motion() 只给了 ${r.ids.length} 个`);
      });

      step('幕 4：点继续，罗得三段赶路；锁定期间手指想拖也拖不动');
      await page.locator(BTN).click();
      await h.waitFor(() => q(page, 'q.act === 4'), '没进幕 4');
      await installSampler(page);
      const vp = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      for (let k = 0; k < 4; k++) {
        await stepRec(page, 6.4);
        await drag.stroke([vp.w * 0.5, vp.h * 0.35], [vp.w * 0.2, vp.h * 0.5], 6);
      }
      await h.waitFor(() => q(page, "q.step === 'look_done'"), '幕 4 没演完', 12000);
      check('幕4', await takeRows(page), (r) => {
        const lotS = r.stats.lot;
        if (lotS.moving < 60) throw new Error(`幕 4 罗得走动的采样只有 ${lotS.moving} 个（应 ≥ 60），剧本没有覆盖到三段路`);
        const herd = r.ids.filter((id) => id.startsWith('lot-'));
        for (const id of herd) if (r.stats[id].moving < 40) throw new Error(`幕 4 ${id} 走动的采样只有 ${r.stats[id].moving} 个，牧群没有跟着走`);
        // F9：牧群各自错峰起步（不是一块贴图一起动）：罗得开始赶路（≥ 6 秒以后的第一次起步）后，各成员起步的时间要错开
        const T0 = lotS.starts.find((x) => x > 6);
        const lags = herd.map((id) => r.stats[id].starts.find((x) => x >= T0 - 0.3)).filter((x) => x !== undefined).map((x) => x - T0);
        if (lags.length < herd.length) throw new Error(`幕 4 罗得起步后只有 ${lags.length}/${herd.length} 个牧群成员跟着起步`);
        const spread = Math.max(...lags) - Math.min(...lags);
        if (spread < 0.2) throw new Error(`幕 4 牧群起步时间只差 ${spread.toFixed(2)} 秒（应 ≥ 0.2）：整群同时起步像一块贴图`);
      });

      step('幕 5：先看东西南北，进走遍；纵线：慢拖、拖到一半往回拖、再拖到头；横线同样');
      await page.locator(BTN).click();
      await h.waitFor(() => q(page, 'q.act === 5'), '没进幕 5');
      await installSampler(page);
      await toActFive(page, h, drag);
      await takeRows(page);
      // （B0-3a 起走遍的线是 100 公里级、镜头缩放 0.4：这里只改「怎么操作」——分笔拖、等脚步走完；检查逻辑一字未动）
      const settle = async (cond, what) => { for (let k = 0; k < 80 && !(await q(page, cond)); k++) await stepRec(page, 0.5); if (!(await q(page, cond))) throw new Error(what); };
      await settle('!q.walk.auto', '亚伯兰没走到纵线起点'); // 自动走向起点
      const cx = vp.w / 2, y0 = 130;
      await drag.path([cx, y0], [[[cx, y0 + 72], 24, 80]]); // 手指比脚步慢：每 80ms 一个事件、每次 3px
      await page.waitForTimeout(400);
      await drag.stroke([cx, y0], [cx, y0 + 300], 10, 20); // 往下拖
      await stepRec(page, 3.2); // 等亚伯兰追上一段
      await drag.stroke([cx, y0 + 300], [cx, y0 + 20], 8, 20); // 往回拖（向北退）
      await stepRec(page, 2.5);
      for (let k = 0; k < 40 && !(await q(page, 'q.walk.done[0]')); k++) { await drag.stroke([cx, y0], [cx, y0 + 330], 12); await stepRec(page, 1.5); }
      await settle('q.walk.done[0]', '纵线没走完');
      await stepRec(page, 1);
      await settle('!q.walk.auto', '亚伯兰没走到横线起点');
      const y1 = vp.h * 0.45;
      await drag.stroke([40, y1], [40 + 300, y1], 10, 20); // 向东
      await stepRec(page, 3.2);
      await drag.stroke([40 + 300, y1], [40 + 20, y1], 8, 20); // 往回向西
      await stepRec(page, 2.5);
      for (let k = 0; k < 40 && !(await q(page, 'q.walk.done[1]')); k++) { await drag.stroke([40, y1], [40 + 300, y1], 12); await stepRec(page, 1.5); }
      await settle('q.walk.done[1]', '横线没走完');
      await stepRec(page, 4); // 走完后镜头拉回、停几秒再出 13:17
      await h.waitFor(() => q(page, 'q.verses.includes(17)'), '两条线走完没出 13:17', 12000);
      await page.waitForTimeout(800);
      check('幕5', await takeRows(page), (r) => {
        const a = r.stats.abram;
        if (a.moving < 80) throw new Error(`幕 5 亚伯兰走动的采样只有 ${a.moving} 个（应 ≥ 80）`);
        if (a.reversals < 2) throw new Error(`幕 5 只观察到 ${a.reversals} 次往回拖（应 ≥ 2：纵线一次、横线一次），R5 没有覆盖到`);
      });

      if (all.length) {
        // 剧本运行器只打印错误的第一行：详细清单先逐条打印，再抛一行摘要
        console.log(`      朝向检查违规清单（共 ${all.length} 条，列前 20 条）：\n        ` + all.slice(0, 20).join('\n        '));
        throw new Error(`朝向检查出现 ${all.length} 条违规，第一条：${all[0]}`);
      }
    },
  },
];
