// validate() 自检（ch13-validate-selftest）：证明状态合法性检查本身不是「永远绿」。
// B0-5b 起第 13 章跑在外壳上：在页面里直接 new 一个 ShellEngine（第 13 章章数据 + 线上模板 D / I / A），先确认五个模板幕（让出、罗得举目、四向看、尘沙、走遍）开场、推进后都合法（返回空），
// 再逐条把状态弄坏（e = 外壳引擎，s = 当前模板的状态），每一种弄坏都必须被 validateShell 报出，且报出的话里带对应关键字。
// 乱点剧本（ch13-chaos）和整章通关（ch13-full）靠它判「状态合法」，所以它漏判一类，乱点就会漏掉一类。
// 只在开发服比（能 import /src/…）；dist 上取不到源码模块，如实打印「跳过」。
const ACT = { give: 0, look: 1, quad: 2, dust: 3, walk: 4 };
const CASES = [
  // [说明, 幕, 弄坏的函数体, 应报出的关键字（正则）]
  ['让出幕出现别的步骤', 'give', "s.step = 'look'", '不该出现步骤'],
  ['标记状态不存在', 'give', "s.marker.mode = 'bogus'", '标记状态'],
  ['还在让出，标记却已交出', 'give', "s.marker.mode = 'given'", '还在让出'],
  ['让出完成，标记却没交出', 'give', "s.step = 'given'", '标记却是'],
  ['标记在被拖，没有手指', 'give', "s.marker.mode = 'drag'", '没有手指'],
  ['经文降序', 'give', "e.verses = [9, 8]", '严格升序'],
  ['经文重复', 'give', "e.verses = [8, 8, 9]", '严格升序'],
  ['让出幕出现 13:12', 'give', "e.verses = [12]", '不属于已到的幕'],
  ['经文 13:7 越界', 'give', "e.verses = [7]", '不在本章范围'],
  ['经文 13:18 越界', 'give', "e.verses = [18]", '不在本章范围'],
  ['经文节号不是整数', 'give', "e.verses = [8.5]", '不在本章范围'],
  ['让出前就有经文', 'give', "e.verses = [8]", '让出前就有经文'],
  ['交出了却没有 13:8', 'give', "s.step = 'given'; s.marker.mode = 'given'; e.verses = []", '没有出现第 8 节'],
  ['幕已做完却没有 13:13', 'look', "e.phase = 'between'; e.verses = [10]", '应已出现'],
  ['举目期间镜头没锁', 'look', "e.camera.locked = false", '锁'],
  ['四向没看完就 quad_done', 'quad', "s.step = 'quad_done'", '没看完'],
  ['方向亮了却没看过', 'quad', "s.dirLit.e = 0.5", '没记看过'],
  ['走完停留前就出 13:17', 'walk', "s.step = 'walk_done'; e.verses = [14, 15, 16, 17]; s.done = [true, true]", '走完停留前'],
  ['walk_done 但线没走完', 'walk', "s.step = 'walk_done'; s.done = [true, false]", '没有都走完'],
  ['横线走完纵线没走完', 'walk', "s.done = [false, true]", '前一条没走完'],
  ['walk.p 越界', 'walk', "s.p = 1.5", 'walk\\.p'],
  ['walked 为负', 'walk', "s.walked[0] = -5", 'walked\\[0\\]'],
  ['walked 超过线长', 'walk', "s.walked[1] = 1e9", 'walked\\[1\\]'],
  ['walk.line 非法', 'walk', "s.line = 2", 'walk\\.line'],
  ['dust 越界', 'dust', "s.dust = 2", 'dust'],
  ['fog 为 NaN', 'look', "s.fog = NaN", 'fog'],
  ['镜头 x 为 NaN', 'give', "e.camera.x = NaN", 'camera\\.x'],
  ['镜头缩放过小', 'give', "e.camera.zoom = 1e-4", '缩放'],
  ['镜头飞出地图', 'give', "e.camera.x = 1e7", '露出'],
  ['游戏时间为 NaN', 'give', "e.time = NaN", 'time'],
  ['游戏时间为负', 'give', "e.time = -1", '为负'],
  ['计时器时间为 NaN', 'give', "s.timers.list.push({ at: NaN, fn() {} })", '计时器'],
  ['计时器排在一百万秒以后', 'give', "s.timers.list.push({ at: s.t + 1e6, fn() {} })", '异常远'],
  ['标记位置为 NaN', 'give', "s.marker.x = NaN", 'marker\\.x'],
  ['标记拉力越界', 'give', "s.marker.strain = 3", 'marker\\.strain'],
  ['亚伯兰位置为 NaN', 'give', "e.movers.get('abram').x = NaN", 'abram\\.x'],
  ['罗得速度为无穷', 'give', "e.movers.get('lot').vy = Infinity", 'lot\\.vy'],
  ['牧群步态相位为 NaN', 'look', "e.movers.get('lot-sheep-0').gait = NaN", 'gait'],
  ['会动的东西编号重复', 'look', "e.movers.get('lot-sheep-1').id = 'lot-sheep-0'", '编号重复'],
  ['路迹长度为 NaN', 'walk', "s.trails.push({ pts: [], len: NaN, kind: 'abram' })", 'trails'],
  ['幕号不存在', 'give', "e.actIndex = 9", '不存在'],
];

export default [
  {
    id: 'ch13-validate-selftest',
    name: '第 13 章 validate() 自检：五个模板幕开场与推进后合法；逐条弄坏状态（步骤、标记、经文次序与范围、镜头、计时器、NaN、编号重复……）都必须被报出',
    async run({ page, h, step, go }) {
      step('打开第 13 章页，动态载入外壳引擎与 validate（开发服）');
      await go('/ch13.html?act=3&qa=1');
      await h.waitFor(() => page.evaluate(() => !!window.__ch13), '没有 QA 钩子（?qa=1）');
      const can = await page.evaluate(async () => { try { await import(/* @vite-ignore */ '/src/game/shell/validate.ts'); return true; } catch { return false; } });
      if (!can) { console.log('      [跳过] 取不到源码模块（构建产物），validate 自检只在开发服跑，不算失败'); return; }
      step('开场与推进后都合法；逐条弄坏都被报出');
      const res = await page.evaluate(async ([cases, acts]) => {
        const S = await import(/* @vite-ignore */ '/src/game/shell/shell.ts');
        const V = await import(/* @vite-ignore */ '/src/game/shell/validate.ts');
        const L = await import(/* @vite-ignore */ '/src/game/shell/ledger.ts');
        const T = await import(/* @vite-ignore */ '/src/game/templates/index.ts');
        const D = (await import(/* @vite-ignore */ '/src/data/chapters/gen13.ts')).default;
        const mk = (start) => { const e = new S.ShellEngine({ def: D, templates: T.TEMPLATES, startAct: start, ledger: new L.Ledger(null) }); e.camera.setViewport(390, 844); return e; };
        const out = { base: [], missed: [], n: 0 };
        for (const [name, start] of Object.entries(acts)) {
          const e = mk(start);
          let v = V.validateShell(e);
          if (v.length) out.base.push(`${name} 开场：${v.join('；')}`);
          for (let t = 0; t < 12; t += 0.04) e.update(0.04);
          v = V.validateShell(e);
          if (v.length) out.base.push(`${name} 推进 12 秒后：${v.join('；')}`);
        }
        for (const [name, act, body, kw] of cases) {
          const e = mk(acts[act]);
          for (let t = 0; t < 0.2; t += 0.04) e.update(0.04);
          new Function('e', 's', body)(e, e.ts);
          const v = V.validateShell(e);
          out.n++;
          if (!v.some((x) => new RegExp(kw).test(x))) out.missed.push(`${name}：期望含「${kw}」，实际 ${v.length ? v.join('；') : '空（没报）'}`);
        }
        return out;
      }, [CASES, ACT]);
      if (res.base.length) throw new Error(`合法状态被误报：${res.base[0]}`);
      if (res.missed.length) { console.log('      validate 漏报：\n        ' + res.missed.join('\n        ')); throw new Error(`validate 漏报 ${res.missed.length}/${res.n} 种弄坏，第一条：${res.missed[0]}`); }
      console.log(`  [数据] validate 自检：${res.n} 种弄坏全部报出，五个模板幕开场与推进后均合法`);
    },
  },
];
