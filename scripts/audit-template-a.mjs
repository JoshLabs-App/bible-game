#!/usr/bin/env node
/**
 * 模板 A「走路迁徙」自检（纯逻辑，不开浏览器；并入 npm run audit）。
 * 做法：用 esbuild 把外壳引擎 + 模板 A + 开发章 91 打成一包，在 node 里无头地「玩」：按章数据的各变体（沿路拖 / 点选再点站 / 按住与日夜 / 迟延 / 去不了的站 / 走遍），
 * 逐帧调 validateShell（含模板 validate），断言：
 *   ① 每个变体都能玩到做完，经文按章数据次序出现、做完才出结尾的经文、台账记下；
 *   ② 做不到时（往回拖 / 点更远的站 / 去不了的站）：队伍站住、静一下、出经文原句，不退回、不报错、之后还能继续；
 *   ③ 必须经过的站不能跳过（一笔拖过头、一直按着，也只走到下一站）；
 *   ④ 取消 / 多指后无残留；所有点击区 ≥ 44px；叠层 draw 不抛错；
 *   ⑤ validate 不会永远绿（把状态逐项弄坏，必须一一报出）；配置非法时清楚报错（逐条）；
 *   ⑥ 源码门禁：模板 A 的文件里没有野生色值、Emoji、直接 new Mover、DOM 访问。
 * 验红：对源码打「故意破坏」补丁（让做完条件提前成立、让必须经过的点可以跳过、让取消后残留状态、让点击区小于 44px、让经文提前出现、
 * 让往回拖不再静一下、让配置检查放行、让 validate 漏报、塞进野生色值），每一个都必须让上面的检查变红；补丁只在内存里打，磁盘上的文件不动（所以不用「恢复」）。
 *   node scripts/audit-template-a.mjs            全部（基线必须全绿，每个破坏必须变红）
 *   node scripts/audit-template-a.mjs --no-mutate  只跑基线
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const ROUTE = /templates[\\/]a[\\/]route\.ts$/;

async function bundle(patches = []) {
  let routeSrc = '';
  const plugin = {
    name: 'mutate',
    setup(b) {
      b.onLoad({ filter: ROUTE }, (a) => {
        let src = readFileSync(a.path, 'utf8');
        for (const [from, to] of patches) {
          if (!src.includes(from)) throw new Error(`故意破坏的补丁没有对上源码（route.ts 改过了？）：${from.slice(0, 60)}`);
          src = src.split(from).join(to);
        }
        routeSrc = src;
        return { contents: src, loader: 'ts' };
      });
    },
  };
  const r = await build({
    stdin: {
      contents: [
        "export { ShellEngine } from './src/game/shell/shell';",
        "export { validateShell } from './src/game/shell/validate';",
        "export { Ledger } from './src/game/shell/ledger';",
        "export { templateA } from './src/game/templates/a';",
        "export { checkRouteConfig, HIT } from './src/game/templates/a/route';",
        "export { default as dev91 } from './src/data/chapters/dev/gen91';",
      ].join('\n'),
      resolveDir: root, loader: 'ts', sourcefile: 'tpl-a-entry.ts',
    },
    bundle: true, format: 'esm', platform: 'node', write: false, plugins: [plugin], logLevel: 'silent',
  });
  const mod = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
  return { ...mod, routeSrc };
}

/** 画布替身：任何方法都当没事，measureText 给个宽度。叠层 draw 有没有抛错靠它查。 */
function fakeCtx() {
  const calls = [];
  const fn = new Proxy(function () {}, {});
  const ctx = new Proxy({}, {
    get: (_, k) => (k === 'measureText' ? () => ({ width: 24 }) : k === 'calls' ? calls : (...a) => { calls.push(String(k)); return fn; }),
    set: () => true,
  });
  return ctx;
}

const memStore = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; };

async function runAll(B) {
  const fails = [];
  const check = (ok, msg) => { if (!ok && fails.length < 200) fails.push(msg); };
  const scene = async (name, fn) => { try { await fn(); } catch (e) { fails.push(`${name}：抛错 ${e.message.split('\n')[0]}`); } };
  const def = B.dev91;
  const idx = (id) => def.acts.findIndex((a) => a.id === id);
  const mk = (act, d = def) => new B.ShellEngine({ def: d, templates: { A: B.templateA }, startAct: act, seed: 7, ledger: new B.Ledger(memStore()) });
  const snap = (e) => e.tpl.snapshot(e.ts);
  const hs = (e, id) => e.hotspots().find((h) => h.id === id);
  const mid = (h) => [h.x + h.w / 2, h.y + h.h / 2];
  const step = (e, sec, onFrame) => { for (let t = 0; t < sec - 1e-9; t += 0.04) { e.update(0.04); onFrame?.(); } };
  const ptr = (e, kind, p, id = 1) => e.pointerEvent(kind, id, p[0], p[1]);
  const layer = (e) => ({ ctx: fakeCtx(), cam: e.camera, time: 1.3, token: () => '#000' });

  /** 每帧体检：validateShell 为空；点击区 ≥ 44；每秒试画一次叠层。 */
  const watcher = (e, label) => {
    let n = 0;
    return () => {
      n++;
      if (n % 5) return;
      const bad = B.validateShell(e);
      if (bad.length) fails.push(`${label}：validate 报了 ${bad[0]}`);
      for (const h of e.hotspots()) if (h.w < 44 || h.h < 44) fails.push(`${label}：点击区 ${h.id} 只有 ${h.w}×${h.h}，小于 44px`);
      if (n % 25 === 0 && e.phase === 'play') { const L = layer(e); e.tpl.drawUnder?.(e.ts, L, e.ctxForDraw()); e.tpl.draw(e.ts, L, e.ctxForDraw()); }
    };
  };

  const swipe = (e, a, b, w) => { ptr(e, 'down', a); for (let i = 1; i <= 8; i++) { ptr(e, 'move', [a[0] + ((b[0] - a[0]) * i) / 8, a[1] + ((b[1] - a[1]) * i) / 8]); step(e, 0.04, w); } ptr(e, 'up', b); };
  /** 无头自动通关：各变体的手势和章数据 autoplay 同一个意思。 */
  function playAct(e, id, w, limit = 240) {
    const tapLead = () => { const h = hs(e, 'walker'); if (h) { ptr(e, 'down', mid(h)); ptr(e, 'up', mid(h)); } };
    if (id === 'tap') { step(e, 0.2, w); tapLead(); }
    for (let t = 0; t < limit && e.phase === 'play'; t += 0.6) {
      if (id === 'along' || id === 'lines') { const f = hs(e, 'walk-from'), g = hs(e, 'walk-to'); if (f && g) swipe(e, mid(f), mid(g), w); step(e, 0.3, w); }
      else if (id === 'tap') { const h = hs(e, 'stop'); if (h) { ptr(e, 'down', mid(h)); ptr(e, 'up', mid(h)); } step(e, 0.5, w); }
      else { const h = hs(e, 'walker'); if (h) ptr(e, 'down', mid(h)); step(e, 2.5, w); ptr(e, 'up', mid(h ?? { x: 0, y: 0, w: 0, h: 0 })); step(e, 0.2, w); }
    }
    return e.phase !== 'play';
  }

  /**
   * 浏览器剧本（lib/shell-play.mjs 的 doGestures）的无头翻版：逐条执行章数据 autoplay，行为与浏览器一致——
   * 目标 hotspot: / mover: / site: 在手势要用的那一刻必须存在（最多等 4 秒，等的时候不看本幕是否已经做完，和浏览器一样会判「卡死」），
   * 每条手势之前才看本幕做完没有；tap = 按 70ms 抬起再等 90ms；hold = 按住 sec 秒；drag = 14 步各 14ms，drop / repeat / advanceSec 同浏览器。
   * 返回错误句子或 null。不偷用起点、不替手势多等。
   */
  function runGestures(e, gestures, actIndex, limitSec = 150) {
    let sim = 0;
    const sleep = (sec) => { let r = sec; while (r > 1e-9) { const d = Math.min(0.04, r); e.update(d); r -= d; sim += d; } };
    const tgt = (ref) => {
      const k = ref.indexOf(':'), kind = ref.slice(0, k), id = ref.slice(k + 1);
      if (kind === 'hotspot') { const h = hs(e, id); return h ? { x: h.x + h.w / 2, y: h.y + h.h / 2 } : null; }
      if (kind === 'site') { const p = e.ctxForDraw().site(id); return e.camera.toScreen(p.x, p.y); }
      if (kind === 'mover') { const m = e.movers.get(id); return m ? e.camera.toScreen(m.x, m.y) : null; }
      return null;
    };
    const target = (ref, timeout = 4) => { for (let w = 0; ; w += 0.08) { const p = tgt(ref); if (p) return p; if (w > timeout) throw new Error(`手势目标 ${ref} 一直没出现（卡死？）`); sleep(0.08); } };
    const ended = () => e.actIndex !== actIndex || e.phase !== 'play';
    const adv = (sec) => { for (let t = 0; t < sec - 1e-9; t += 0.04) e.update(Math.min(0.04, sec - t)); };
    try {
      for (const g of gestures) {
        if (ended()) return null;
        if (sim > limitSec) return `手势执行超过 ${limitSec} 秒还没做完`;
        if (g.kind === 'wait') { sleep(g.sec); continue; }
        if (g.kind === 'tap') { const p = target(g.at); ptr(e, 'down', [p.x, p.y]); sleep(0.07); ptr(e, 'up', [p.x, p.y]); sleep(0.09); continue; }
        if (g.kind === 'hold') { const p = target(g.at); ptr(e, 'down', [p.x, p.y]); sleep(g.sec); ptr(e, 'up', [p.x, p.y]); continue; }
        if (g.kind === 'drag') {
          for (let rep = 0; rep < (g.repeat ?? 1); rep++) {
            if (ended()) return null;
            if (sim > limitSec) return `拖动超过 ${limitSec} 秒还没做完`;
            let a = null;
            for (let tries = 0; tries < 40 && !a; tries++) {
              try { a = target(g.from, g.advanceSec ? 0.3 : 4); } catch (err) { if (!g.advanceSec) throw err; a = null; }
              if (!a) { adv(g.advanceSec); if (ended()) return null; }
            }
            if (!a) return `手势目标 ${g.from} 一直没出现（卡死？）`;
            ptr(e, 'down', [a.x, a.y]);
            let cur = a;
            for (const ref of [...(g.via ?? []), g.to]) {
              const b = target(ref);
              for (let i = 1; i <= 14; i++) { ptr(e, 'move', [cur.x + ((b.x - cur.x) * i) / 14, cur.y + ((b.y - cur.y) * i) / 14]); sleep(0.014); }
              cur = b;
              if (ref !== g.to) sleep(g.dwellSec ?? 1.5);
            }
            if (g.drop) { ptr(e, 'up', [cur.x, cur.y]); if (g.advanceSec) adv(g.advanceSec); continue; }
            while (!ended()) { if (sim > limitSec) { ptr(e, 'up', [cur.x, cur.y]); return `拖到终点后 ${limitSec} 秒还没做完`; } const b = target(g.to); ptr(e, 'move', [b.x, b.y]); sleep(0.12); }
            ptr(e, 'up', [cur.x, cur.y]);
            break;
          }
        }
      }
    } catch (err) { return err.message; }
    return null;
  }

  // ⓪ 章数据 autoplay 逐条照浏览器的方式执行（热点要在手势用的那一刻存在；整章连着玩；中途被打断后从中间接着玩）
  await scene('autoplay 手势', async () => {
    const e = mk(0), w = watcher(e, 'autoplay 整章');
    for (let i = 0; i < def.acts.length; i++) {
      const a = def.acts[i];
      step(e, 1.8, w);
      const err = runGestures(e, a.autoplay, i);
      check(!err, `「${a.id}」幕 autoplay：${err}`);
      check(e.phase !== 'play', `「${a.id}」幕 autoplay 执行完了，本幕却没有做完`);
      if (i < def.acts.length - 1) e.action();
    }
    check(e.phase === 'end', `autoplay 整章走完应是「章末」，实际 ${e.phase}`);
    // 中途被打断（乱点留下的状态）后，从头再执行一遍手势也要能做完：已做完的步骤的热点不能消失
    for (const [i, a] of def.acts.entries()) {
      const e2 = mk(i), w2 = watcher(e2, `打断后接着玩（${a.id}）`);
      step(e2, 1.8, w2);
      playAct(e2, a.id, w2, 2.4);
      if (e2.phase !== 'play') continue;
      const err = runGestures(e2, a.autoplay, i);
      check(!err, `「${a.id}」幕打断后接着执行 autoplay：${err}`);
      check(e2.phase !== 'play', `「${a.id}」幕打断后接着执行 autoplay，本幕没有做完`);
    }
  });

  // ① 每个变体玩到做完 + 整章走完写台账
  await scene('整章通关', async () => {
    const e = mk(0), w = watcher(e, '整章通关');
    for (let i = 0; i < def.acts.length; i++) {
      const a = def.acts[i];
      const ok = playAct(e, a.id, w);
      check(ok, `「${a.id}」幕在模拟 240 秒内没有做完（卡死？）`);
      const want = def.acts.slice(0, i + 1).flatMap((x) => x.verses);
      check(e.verses.join() === want.join(), `「${a.id}」幕做完后经文是 ${e.verses.join()}，应为 ${want.join()}`);
      check(e.actTime >= a.check.minSec - 1e-6, `「${a.id}」幕只用了 ${e.actTime.toFixed(1)} 秒，章数据要求至少 ${a.check.minSec} 秒（被跳过了？）`);
      check(B.validateShell(e).length === 0, `「${a.id}」幕做完后 validate 不为空：${B.validateShell(e)[0]}`);
      if (i < def.acts.length - 1) e.action();
    }
    check(e.phase === 'end', `整章走完应是「章末」，实际 ${e.phase}`);
    check(e.ledger.isDone(91), '章末台账里没有第 91 章');
  });

  // 经文只在该出现的时候出现：沿路拖那一幕，一站一站对
  await scene('经文次序', async () => {
    const e = mk(idx('along')), w = watcher(e, '经文次序');
    check(e.verses.join() === '1', `进幕时应只出起点的第 1 节，实际 ${e.verses.join()}`);
    check(!e.tpl.done(e.ts), '一进幕 done() 就成立了');
    let lastLit = 1;
    for (let t = 0; t < 200 && e.phase === 'play'; t += 0.6) {
      const f = hs(e, 'walk-from'), g = hs(e, 'walk-to');
      if (f && g) swipe(e, mid(f), mid(g), w);
      step(e, 0.3, w);
      const sn = snap(e), lit = sn.lit.filter(Boolean).length;
      if (e.phase === 'play') {
        check(!e.verses.includes(4), '走完以前，结尾的第 4 节出现了');
        check(!e.verses.includes(3) || sn.lit[2] || sn.phase === 'refuse' || sn.leg >= 2, '第 3 站还没到，第 3 节就出现了');
      }
      check(lit >= lastLit, '亮着的站变少了'); lastLit = lit;
    }
    check(e.phase !== 'play' && e.verses.includes(4), '走完以后结尾的第 4 节应已出现');
  });

  // ② 做不到：往回拖
  await scene('往回拖', async () => {
    const e = mk(idx('along')), w = watcher(e, '往回拖');
    step(e, 0.6, w);
    const f = hs(e, 'walk-from'), g = hs(e, 'walk-to');
    swipe(e, mid(f), mid(g), w); step(e, 0.5, w);
    const wp0 = snap(e).wp;
    const f2 = hs(e, 'walk-from'), g2 = hs(e, 'walk-to');
    swipe(e, mid(g2), mid(f2), w); swipe(e, mid(g2), mid(f2), w);
    const sn = snap(e);
    check(sn.phase === 'refuse', `往回拖应「静一下」（refuse），实际 ${sn.phase}`);
    check(sn.wp >= wp0 - 0.5, `往回拖时队伍退了（${wp0.toFixed(1)} → ${sn.wp.toFixed(1)}）`);
    check(e.verses.includes(2), '往回拖应出第 2 节经文原句');
    step(e, 1.3, w);
    check(snap(e).phase === 'walk', '静一下以后应回到可以继续走');
    check(playAct(e, 'along', w), '做不到之后应该还能走完');
  });
  await scene('点选与点远处的站', async () => {
    const e = mk(idx('tap')), w = watcher(e, '点站');
    step(e, 0.3, w);
    check(snap(e).phase === 'select', `点选幕一开始应等着点队伍，实际 ${snap(e).phase}`);
    const v0 = e.verses.length;
    check(e.verses.length === v0 && v0 === 4, `点选队伍以前不该出本幕的经文，实际 ${e.verses.join()}`);
    const far = hs(e, 'stop-1');
    if (far) { ptr(e, 'down', mid(far)); ptr(e, 'up', mid(far)); step(e, 0.2, w); }
    check(snap(e).phase === 'select', '没点队伍就点站，不该开始走');
    const h = hs(e, 'walker'); ptr(e, 'down', mid(h)); ptr(e, 'up', mid(h)); step(e, 0.1, w);
    check(snap(e).phase === 'walk', '点了队伍应开始');
    check(e.verses.slice(v0).join() === '5', `点选队伍应出 selectVerses（第 5 节），实际 ${e.verses.slice(v0).join() || '空'}`);
    const farStop = hs(e, 'stop-3');
    check(!!farStop, '点选幕应能点到远处的站（做不到才有的回应）');
    if (farStop) {
      ptr(e, 'down', mid(farStop)); ptr(e, 'up', mid(farStop)); step(e, 0.1, w);
      const sn = snap(e);
      check(sn.phase === 'refuse' && sn.leg === 1, `点远处的站应静一下、仍在第 1 站前，实际 ${sn.phase} 第 ${sn.leg} 站`);
      check(e.verses.includes(6), '点远处的站应出第 6 节经文原句');
      check(!e.verses.includes(7), '去第 4 站还没出发，onGo 的第 7 节不该出现');
      step(e, 1.2, w);
    }
    check(playAct(e, 'tap', w), '点远处的站之后还能点完');
  });
  await scene('去不了的站', async () => {
    const e = mk(idx('blocked')), w = watcher(e, '去不了的站');
    check(playAct(e, 'blocked', w), '去不了的站，试一下以后应做完');
    check(e.verses.includes(14), '去不了的站应出第 14 节经文原句');
  });

  // ③ 必须经过的站不能跳过
  await scene('不能跳站', async () => {
    const e = mk(idx('along')), w = watcher(e, '不能跳站');
    step(e, 0.6, w);
    const f = hs(e, 'walk-from');
    ptr(e, 'down', mid(f)); ptr(e, 'move', [mid(f)[0] + 4000, mid(f)[1]]);
    step(e, 3, w);
    const sn = snap(e);
    check(sn.tp <= sn.stations[Math.min(sn.leg, sn.stations.length - 1)] + 1e-6, '一笔拖过头，目标路程越过了下一站');
    ptr(e, 'up', [0, 0]); step(e, 0.2, w);
    // 按住一整分钟（按住不拖），自己的脚步也不能越过当前这一段
    const e2 = mk(idx('days')), w2 = watcher(e2, '按住不放');
    step(e2, 0.6, w2);
    const h = hs(e2, 'walker'); ptr(e2, 'down', mid(h)); step(e2, 30, w2);
    const s2 = snap(e2);
    check(s2.lit.slice(2).every((x) => !x) || s2.leg >= 3, '按住不放时跳过了站（一日的尽头被越过）');
    check(s2.wp <= s2.stations[Math.min(s2.leg, s2.stations.length - 1)] + 2, '按住不放时已走路程越过了下一站');
    ptr(e2, 'up', [0, 0]);
  });
  await scene('迟延', async () => {
    const e = mk(idx('resist')), w = watcher(e, '迟延');
    step(e, 0.6, w);
    const h = hs(e, 'walker'); ptr(e, 'down', mid(h)); step(e, 0.8, w);
    check(!snap(e).pulled, '按了不到 resist.sec 就被拉着走了');
    const wp0 = snap(e).wp;
    step(e, 0.2, w);
    check(snap(e).wp - wp0 < 3, '迟延期间队伍不该真的往前走');
    step(e, 1, w);
    check(snap(e).pulled, '按够了 resist.sec 还没有被拉着走');
    ptr(e, 'up', mid(h));
    check(playAct(e, 'resist', w), '迟延之后应能走完');
  });

  // ④ 取消 / 多指后无残留
  await scene('取消与多指', async () => {
    for (const id of ['along', 'days', 'tap']) {
      const e = mk(idx(id)), w = watcher(e, `取消（${id}）`);
      step(e, 0.6, w);
      if (id === 'tap') { const h = hs(e, 'walker'); ptr(e, 'down', mid(h)); ptr(e, 'up', mid(h)); }
      const h = hs(e, id === 'along' ? 'walk-from' : id === 'tap' ? 'stop' : 'walker');
      ptr(e, 'down', mid(h)); ptr(e, 'down', [30, 30], 2); ptr(e, 'move', [mid(h)[0] + 5, mid(h)[1] + 30]); step(e, 0.2, w);
      ptr(e, 'cancel', mid(h)); step(e, 0.1, w);
      check(e.pointer === null, `取消后外壳还记着手指（${id}）`);
      check(snap(e).pointer === null, `取消后模板还记着手指（${id}）`);
      check(B.validateShell(e).length === 0, `取消后 validate 不为空（${id}）：${B.validateShell(e)[0]}`);
      check(snap(e).phase !== 'end', `取消不该让一幕做完（${id}）`);
    }
  });

  // ⑤ validate 不能永远绿
  await scene('validate 验红', async () => {
    const e = mk(idx('along'));
    step(e, 0.6);
    swipe(e, mid(hs(e, 'walk-from')), mid(hs(e, 'walk-to')));
    for (let i = 0; i < 40 && snap(e).leg < 2; i++) { const f = hs(e, 'walk-from'), g = hs(e, 'walk-to'); if (f && g) swipe(e, mid(f), mid(g)); step(e, 0.3); }
    check(snap(e).leg >= 2 && e.phase === 'play', `验红前置：应已走过第一站，实际第 ${snap(e).leg} 站`);
    const s = e.ts, v0 = B.validateShell(e);
    check(v0.length === 0, `验红前置：好状态 validate 应为空：${v0[0]}`);
    const cases = [
      ['已走路程越过下一站', () => { const o = s.wp; s.wp = s.st[s.leg].s + 50; return () => { s.wp = o; }; }, '越过'],
      ['还没到的站亮着', () => { s.lit[s.leg] = true; return () => { s.lit[s.leg] = false; }; }, '还没到'],
      ['走过的站没亮', () => { s.lit[s.leg - 1] = false; return () => { s.lit[s.leg - 1] = true; }; }, '没有亮'],
      ['目标路程在已走之后', () => { const o = s.tp; s.tp = s.wp - 8; return () => { s.tp = o; }; }, '往回走'],
      ['时间不是有限数', () => { const o = s.t; s.t = NaN; return () => { s.t = o; }; }, '有限'],
      ['阶段非法', () => { const o = s.phase; s.phase = 'zzz'; return () => { s.phase = o; }; }, '阶段'],
      ['没走完却标做完', () => { s.finished = true; return () => { s.finished = false; }; }, '做完'],
      ['非走路阶段还有手指', () => { const o = s.phase; s.phase = 'dwell'; s.until = s.t + 1; s.ptr = { id: 1, sx: 0, sy: 0, at: 0, back: 0, refused: false }; return () => { s.phase = o; s.ptr = null; }; }, '手指'],
      ['走完以前结尾经文先出现', () => { e.verses.push(4); return () => { e.verses.pop(); }; }, '走完以前'],
      ['暗度越界', () => { s.dark = 3; return () => { s.dark = 0; }; }, '暗度'],
    ];
    for (const [name, apply, expect] of cases) {
      const undo = apply();
      const bad = [...e.tpl.validate(s, e.ctxForDraw())];
      undo();
      check(bad.some((m) => m.includes(expect)), `validate 没有报出「${name}」（期望含「${expect}」，实际 ${bad.join('；') || '空'}）`);
    }
    check(B.validateShell(e).length === 0, '验红之后状态没有还原干净');
  });

  // 配置非法时清楚报错
  await scene('配置报错', async () => {
    const e = mk(0);
    const actVerses = [1, 2, 3, 4];
    const env = { actVerses, moverIds: ['walker'], site: (a) => { try { return e.ctxForDraw().site(a); } catch { return null; } } };
    const good = JSON.parse(JSON.stringify(def.acts[0].config));
    check(B.checkRouteConfig(good, env).length === 0, `好配置不该报错：${B.checkRouteConfig(good, env)[0]}`);
    const mod = (f) => { const c = JSON.parse(JSON.stringify(good)); f(c); return c; };
    const cases = [
      ['只有一站', mod((c) => { c.stops = [c.stops[0]]; }), '至少要有起点'],
      ['lead 没声明', mod((c) => { c.lead = 'nobody'; }), 'lead'],
      ['节号不在本幕', mod((c) => { c.stops[1].verses = [9]; }), '不在本幕'],
      ['经文倒序', mod((c) => { c.stops[1].verses = [3]; c.stops[3].verses = [2]; }), '严格升序'],
      ['终点是路过的点', mod((c) => { c.stops[4].pass = true; delete c.stops[4].name; delete c.stops[4].dwell; delete c.stops[4].hint; }), '不能是路过'],
      ['路过的点写了 name', mod((c) => { c.stops[2].name = '某'; }), '不能再写 name'],
      ['blocked 不在最后', mod((c) => { c.stops[1].blocked = true; c.stops[1].refuse = 2; }), 'blocked'],
      ['blocked 没写 refuse', mod((c) => { c.stops[4].blocked = true; }), '必须写 refuse'],
      ['相邻两站重合', mod((c) => { c.stops[1].at = c.stops[0].at; }), '重合'],
      ['带法不认识', mod((c) => { c.stops[1].how = 'fly'; }), '不认识'],
      ['resist 配了 tap', mod((c) => { c.stops[1].how = 'tap'; c.stops[1].resist = { sec: 1, tries: 1 }; }), 'resist 只能配'],
      ['zoom 为 0', mod((c) => { c.zoom = 0; }), 'zoom'],
      ['站点不存在', mod((c) => { c.stops[1].at = 'zzz'; }), '不存在'],
      ['起点写了带法', mod((c) => { c.stops[0].how = 'tap'; }), '起点那一站'],
      ['起点写了 onGo', mod((c) => { c.stops[0].onGo = [1]; }), 'onGo'],
      ['selectVerses 没有 select', mod((c) => { c.selectVerses = [1]; }), 'selectVerses'],
    ];
    for (const [name, cfg, expect] of cases) {
      const bad = B.checkRouteConfig(cfg, env);
      check(bad.some((m) => m.includes(expect)), `配置「${name}」没有被报出（期望含「${expect}」，实际 ${bad.join('；') || '空'}）`);
    }
    // 进幕时抛出的是整段中文
    const d2 = JSON.parse(JSON.stringify(def)); d2.acts[0].config.lead = 'nobody';
    let msg = ''; try { mk(0, d2); } catch (err) { msg = err.message; }
    check(msg.includes('配置不合法') && msg.includes('lead'), `配置非法时 init 应抛出「配置不合法…lead…」，实际「${msg.slice(0, 60)}」`);
  });

  // ⑥ 源码门禁
  await scene('源码门禁', async () => {
    for (const f of ['src/game/templates/a.ts', 'src/game/templates/a/route.ts', 'src/game/templates/a/lines.ts']) {
      const src = (f.endsWith('route.ts') ? B.routeSrc : readFileSync(join(root, f), 'utf8')).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
      check(!/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/.test(src), `${f} 里有野生色值（颜色只能取令牌）`);
      check(!/\p{Extended_Pictographic}/u.test(src), `${f} 里有 Emoji`);
      check(!/new Mover\(/.test(src), `${f} 自己 new Mover（会动的东西只能经外壳）`);
      check(!/\bdocument\.|\bwindow\.|localStorage/.test(src), `${f} 碰了 DOM / 存储（模板只做纯逻辑）`);
      check(!/Math\.abs\(Math\.sin\(/.test(src), `${f} 用了 Math.abs(Math.sin( 当位移（门禁 5）`);
      check(!/drawImage\(|drawSheet\(|drawStatic\(/.test(src), `${f} 自己画精灵（人和牲畜只能经 moverDraw）`);
    }
  });
  return fails;
}

// ---------- 故意破坏 ----------
const MUTATIONS = [
  ['让「做完」条件提前成立（走到第一站就算做完）', [['done: (s) => s.finished,', 'done: (s) => s.finished || s.lit[1] === true,']]],
  ['让必须经过的点可以跳过（目标路程不再被下一站卡住）', [
    ['s.tp = Math.max(s.wp, Math.min(gate, s.tp));', 's.tp = Math.max(s.wp, s.tp);'],
    ['Math.min(leg.s, s.tp + (alongPx * 1.15) / ctx.camera.zoom)', 's.tp + (alongPx * 1.15) / ctx.camera.zoom'],
    ['if (how === \'auto\' || (how === \'tap\' && s.going) || (how === \'hold\' && s.ptr)) s.tp = Math.min(gate, s.tp + cap * dt);', 'if (how === \'auto\' || (how === \'tap\' && s.going) || (how === \'hold\' && s.ptr)) s.tp = s.tp + cap * dt;'],
  ]],
  ['让取消后残留状态（cancel 不清手指记录）', [["if (ev.kind === 'up' && resisting(s) && s.t - p.at > 0.25) s.tries++;\n      s.ptr = null;", "if (ev.kind === 'up' && resisting(s) && s.t - p.at > 0.25) s.tries++;\n      if (ev.kind === 'up') s.ptr = null;"]]],
  ['让点击区小于 44px（HIT 改成 30）', [['export const HIT = 48;', 'export const HIT = 30;']]],
  ['让经文提前出现（到第一站就把本幕的节全出了）', [['for (const v of leg.stop.verses ?? []) showVerse(ctx, v, false);', 'for (const v of ctx.act.verses) showVerse(ctx, v, false);']]],
  ['让往回拖不再静一下、也不出经文', [['if (p.back >= REFUSE_BACK_PX && !p.refused) {', 'if (false && p.back >= REFUSE_BACK_PX && !p.refused) {']]],
  ['让配置检查放行没声明的 lead', [['if (!cfg.lead || !env.moverIds.includes(cfg.lead))', 'if (false)']]],
  ['让 validate 漏报「还没到的站亮着」', [['if (i >= s.leg && s.lit[i])', 'if (false && s.lit[i])']]],
  ['让 stop / walk 热点在走完停一停时消失（浏览器里手势会找不到目标）', [['const done = s.leg >= n;\n    const how', 'const done = s.leg >= n;\n    if (done) return out;\n    const how']]],
  ['塞进野生色值', [['export const HIT = 48;', "export const HIT = 48;\nconst WILD = '#ff0000';"]]],
];

const t0 = Date.now();
const base = await runAll(await bundle());
let red = 0;
if (base.length) { red++; console.error(`模板 A 自检：基线不绿（${base.length} 条）\n  ` + base.slice(0, 12).join('\n  ')); }
else console.log('模板 A 自检：基线全绿');
if (!process.argv.includes('--no-mutate')) {
  for (const [name, patches] of MUTATIONS) {
    let got;
    try { got = await runAll(await bundle(patches)); } catch (e) { got = [`构建/运行抛错：${e.message.split('\n')[0]}`]; }
    if (!got.length) { red++; console.error(`  [未变红] 故意破坏：${name} —— 检查没有发现它`); }
    else console.log(`  [变红 ✓] 故意破坏：${name}（${got.length} 条，例：${got[0].slice(0, 70)}）`);
  }
}
console.log(`模板 A 自检用时 ${((Date.now() - t0) / 1000).toFixed(1)} 秒`);
process.exit(red ? 1 : 0);
