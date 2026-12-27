// 朝向规则 R1–R8 的判据（通用库）：把「引擎上报」(motion) 和「画布上画出的」(drawn) 融成检查行，再按规则逐条判。
// 来源：scripts/flow-tests/flows/ch13-facing.mjs 的 fuse() / analyse()（B0-5a 原样提出来给外壳章的 facing-all 用；
// ch13-facing.mjs 本任务不动，B0-5b 把它改成引用本文件，到那时只剩这一份判据）。
// 判据是「几何常识」（向右走不镜像、向左走镜像、向上走背影、向下走斜前……），不读 src/core/facing.ts：
// 渲染端把镜像取反、步态帧冻结，上报数据都不变，只有 drawn() 看得出，所以本库读 drawn()。
// 输入 samples = [{ mo: __game.motion(), dr: __game.drawn() }, …]（10Hz）。
const REF = { human: 0.17, sheep: 0.22, cattle: 0.24 }; // 每个步态帧走过的距离 / 身高（人取自主沙盘；羊、牛按各自 walkFps）
const IDLE_ROWS = { human: [0, 4], sheep: [0, 3] };
const WALK_ROWS = { human: [1, 2, 3], sheep: [1, 2] };
// ---------- 判据 ----------
const deg = (a, b) => { let d = Math.abs(a - b) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d; return (d * 180) / Math.PI; };

const frameKey = (r) => `${r.src}:${r.row}:${r.col}:${r.frame}`;
// 种类优先取画出记录自带的 kind（SHELL-3a：新物种图名各不相同，不能按图名猜）；没有这个字段的旧记录 / 自检用的合成数据仍按图名分
const kindOf = (src, kind) => (kind === 'human' || kind === 'sheep' || kind === 'cattle' ? kind : /^(patriarch|lot|clansman)$/.test(src) ? 'human' : src === 'sheep' ? 'sheep' : 'cattle');
const walkingRow = (kind, d) => (kind === 'human' ? [1, 2, 3].includes(d.row) : kind === 'sheep' ? [1, 2].includes(d.row) : !/graze/.test(d.src));

/**
 * 把「引擎上报」(mo) 和「画布上画出的」(dr) 融成检查用的行：方向、行列、镜像、走 / 停、位置全部取自 dr；
 * 上报只用来对账（D / R8），以及 R2 需要的步态相位、身高。画面帧时间与上报不是同一刻的采样（刚点了继续还没画）跳过。
 */
export function fuse(samples, label) {
  const rows = [], bad = [], notDrawnEarly = [];
  let total = 0, stale = 0;
  // 段号 seg：按采样的真实先后，画出的帧时钟往回走了 = 换了界面幕（界面幕钟换幕归零，整章不是一个单调的钟）。
  // 判据按「同一个钟」的一段一段判，不同段的采样不能按钟面数值混排（否则前一幕的静止和后一幕的行走会交错成假的走停闪、假的滑行）。
  let seg = 0, lastClock = -Infinity;
  for (const { mo, dr } of samples) {
    if (!dr) continue;
    if (dr.time < lastClock - 1e-9) seg++;
    lastClock = dr.time;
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
      const kind = kindOf(d.src, d.kind), cam = dr.cam;
      const sprite = kind !== 'cattle' ? 'sheet' : /graze/.test(d.src) ? 'graze' : d.src === 'heading' ? 'heading' : 'walk';
      const frame = kind !== 'cattle' ? '' : d.src === 'heading' ? `heading-${d.col}${d.rot >= 0 ? 'a' : 'b'}${d.mirrored ? 'F' : ''}` : d.src.replace('cattle_', '') + (d.mirrored ? 'F' : '');
      rows.push({
        id: m.id, kind, seg, t: dr.time, zoom: cam.zoom, body: m.body, gait: m.gait, band: m.band,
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

export function analyse(samples, label) {
  const fused = fuse(samples, label);
  const rows = fused.rows;
  const bad = [...fused.bad];
  if (!rows.length) bad.push(`${label} D 一行画出的记录都没有（drawn() 为空）`);
  const stats = {};
  const note = (rule, r, extra) => bad.push(`${label} ${rule} ${r.id} t=${r.t.toFixed(1)}s ${extra} | 画出 mirrored=${r.flipX} row=${r.row} col=${r.col} src=${r.src} frame=${r.frame || '-'} 走动=${r.moving}`);
  const ids = [...new Set(rows.map((r) => r.id))];
  for (const id of ids) {
    const st = { moving: 0, reversals: 0, starts: [] };
    const ofId = rows.filter((r) => r.id === id);
    for (const sg of [...new Set(ofId.map((r) => r.seg))]) {
    const S = ofId.filter((r) => r.seg === sg).sort((a, b) => a.t - b.t);
    const v = S.map((r, i) => {
      if (i === 0) return null;
      const dt = r.t - S[i - 1].t;
      if (dt < 0.04 || dt > 0.35) return null;
      const vx = ((r.wx - S[i - 1].wx) / dt) * r.zoom, vy = ((r.wy - S[i - 1].wy) / dt) * r.zoom;
      return { vx, vy, s: Math.hypot(vx, vy), dir: Math.atan2(vy, vx), dt };
    });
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
        // （B0-5a：直上直下的判据放宽到 0.3，与引擎的 0.24 之间留出余量；原来 0.2 < |vx|/|vy| < 0.24 时引擎已算直上直下、镜像随意，这里却还判，会在边界上误报）
        if (!(r.sprite === 'heading' && (Math.abs(vx) < 0.3 * Math.abs(vy) || s < 20))) {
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
    }
    stats[id] = st;
  }
  return { bad, stats, ids };
}

