// 全章通用剧本骨架：facing-all（朝向）、chaos-all（乱点）、full-all（自动通关）。
// 都从章登记表（src/data/chapters/index.gen.json，npm run chapters 生成）遍历所有章，不会漏章：
//   · 外壳章（runtime='shell'）：按章数据声明的 autoplay / check.mustMove 跑通用件（lib/shell-play.mjs、shell-chaos.mjs、facing-rules.mjs）；
//   · 旧页面章（runtime='legacy'，目前只有第 13 章，B0-5b 迁走）：委托它登记的现有剧本——整套跑时它们本来就各自在套件里，这里只核对剧本存在、不重复跑；
//     用 --only facing-all 单独跑时，这里会把委托的剧本现场跑一遍；
//   · 开发假章（dev）：只在开发服里有，构建产物上如实跳过（打印 [跳过]）。
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chaosChapter, chaosSeeds } from '../lib/shell-chaos.mjs';
import { isDevServer, judgeFacing, onlyIds, playShellChapter, registry } from '../lib/shell-play.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1297, height: 928 };

async function allFlows() {
  const map = new Map();
  for (const f of readdirSync(HERE).filter((x) => x.endsWith('.mjs')).sort()) {
    const mod = await import(pathToFileURL(join(HERE, f)).href);
    for (const fl of mod.default) map.set(fl.id, fl);
  }
  return map;
}

/** 旧页面章：核对登记的剧本都在；--only 单跑时现场跑一遍被委托的剧本。 */
async function delegate(env, entry, kind) {
  const ids = entry.legacy.flows[kind];
  const flows = await allFlows();
  for (const id of ids) if (!flows.has(id)) throw new Error(`第 ${entry.id} 章登记的 ${kind} 剧本 ${id} 不存在（登记表与剧本对不上）`);
  const only = onlyIds();
  if (!only) { console.log(`  [委托] 第 ${entry.id} 章 ${kind}：${ids.join('、')}（整套里各自单独跑，这里只核对存在）`); return; }
  for (const id of ids) {
    if (only.has(id)) continue;
    console.log(`  [委托] 第 ${entry.id} 章 ${kind}：现场跑 ${id}`);
    const fl = flows.get(id);
    await env.page.setViewportSize(fl.open?.viewport ?? PHONE);
    await fl.run(env);
  }
}

/** 遍历登记表：外壳章跑 fn，旧页面章委托，开发假章在非开发服跳过。 */
async function eachChapter(env, kind, fn) {
  const dev = await isDevServer(env.base);
  let ran = 0;
  for (const entry of registry()) {
    if (entry.dev && !dev) { console.log(`  [跳过] 第 ${entry.id} 章（${entry.title}）是开发假章，只在开发服跑，构建产物里没有`); continue; }
    env.step(`第 ${entry.id} 章 ${entry.title}`);
    if (entry.runtime === 'legacy') await delegate(env, entry, kind);
    else { await env.page.setViewportSize(PHONE); await fn(entry); }
    ran++;
  }
  if (!ran) throw new Error('登记表里一章都没跑（登记表空了？）');
}

export default [
  {
    id: 'facing-all',
    name: '全章朝向检查：遍历章登记表，外壳章按自动通关手势玩一遍，10Hz 采样画出的精灵（R1–R8：方向与镜像、步态帧在换、静止不滑、羊只取 1、3 列、画出与上报对账），并要求每幕声明必须动的东西真的动过；旧页面章委托 ch13-facing',
    async run(env) {
      await eachChapter(env, 'facing', async (entry) => {
        const { rows } = await playShellChapter(env, entry, 'touch', `第 ${entry.id} 章朝向`, { sample: true });
        const bad = judgeFacing(entry, rows, `第 ${entry.id} 章`);
        if (bad.length) { console.log('      ' + bad.slice(0, 12).join('\n      ')); throw new Error(`第 ${entry.id} 章朝向检查 ${bad.length} 处违规，第一条：${bad[0]}`); }
      });
    },
  },
  {
    id: 'chaos-all',
    name: '全章乱点：遍历章登记表，外壳章 3 个固定种子 × 400 次随机动作（按下 / 移动 / 抬起 / 取消 / 多指 / 拖出屏幕 / 缩放 / 切后台 / 点按钮 / 刷新到别的幕），validate() 全程为空、手指无残留、乱点后能重玩到章末；旧页面章委托 ch13-chaos',
    async run(env) {
      const { seeds: SEEDS, custom } = chaosSeeds(); // CHAOS_SEEDS=1307 只跑指定种子（写错直接报错）；不设 = 三个固定种子
      if (custom) console.log(`  [数据] 只跑了种子 ${SEEDS.join('、')}（环境变量 CHAOS_SEEDS），覆盖按这些种子算（只跑一个种子时覆盖断言大概率红，这是对的；发布前要不带它整套跑）`);
      await eachChapter(env, 'chaos', async (entry) => {
        const covered = new Set();
        const perSeed = {};
        for (const seed of SEEDS) { const got = await chaosChapter(env, entry, seed); perSeed[seed] = [...got].sort(); for (const c of got) covered.add(c); }
        // 乱点要真的走到过每一幕的「幕间」和章末，不能只在第一幕里打转
        const last = entry.acts.length;
        if (custom) console.log(`  [数据] 第 ${entry.id} 章（只跑了种子 ${SEEDS.join('、')}）各幕经过：${[...covered].sort().join('、')}；各种子各自 ${JSON.stringify(perSeed)}`);
        for (let i = 1; i <= last; i++) {
          const need = i < last ? `幕${i}/between` : `幕${last}/end`;
          if (!covered.has(need)) throw new Error(`第 ${entry.id} 章乱点没有经过「${need}」，覆盖不够（动作或种子需要调整）${custom ? `（只跑了种子 ${SEEDS.join('、')}，覆盖按这些种子算）` : ''}：经过 ${[...covered].sort().join('、')}；各种子各自经过 ${JSON.stringify(perSeed)}`);
        }
        env.step(`第 ${entry.id} 章乱点之后重玩到章末`);
        await env.page.setViewportSize(PHONE);
        await env.page.waitForTimeout(300);
        await playShellChapter(env, entry, 'touch', `第 ${entry.id} 章乱点后重玩`, { reuse: true });
      });
    },
  },
  {
    id: 'full-all',
    name: '全章自动通关：遍历章登记表，外壳章按章数据 autoplay 用触摸 / 鼠标 / 合成指针各玩到章末（手机竖屏），再用鼠标在电脑宽屏玩一遍；经文次序、每幕最短用时、台账、全程 validate() 为空；旧页面章委托 ch13-full 系列',
    async run(env) {
      await eachChapter(env, 'full', async (entry) => {
        for (const [kind, label] of [['touch', '手机竖屏·触摸'], ['mouse', '手机竖屏·鼠标'], ['synthetic', '手机竖屏·合成指针']]) await playShellChapter(env, entry, kind, `第 ${entry.id} 章 ${label}`);
        await env.page.setViewportSize(DESKTOP);
        await playShellChapter(env, entry, 'mouse', `第 ${entry.id} 章 电脑宽屏·鼠标`);
      });
    },
  },
];
