/**
 * 开发假章（章号 99）：模板 E「数算与点验」的每一种配置变体各一幕，只在开发和测试里存在，不进线上入口。
 * 用途：让 facing-all / chaos-all / full-all 覆盖到模板 E 的全部做法；scripts/audit-tpl-e.mjs 也用这些幕当「合法配置」样本。
 * 幕：sky 点星数不过来（15）/ grain 按住粮堆（41:49）/ lambs 点数·会走的目标（21）/ branches 点数·逐项点验（40、23:17）/
 *     weigh 按住分轮·称银（23:16）/ descend 按住分轮·光点递减（18、32、31）/ roll 点名册（46）。
 * 数字是开发占位（不是经文），真章的数字一律照经文。
 */
import type { ActDef, ChapterDef, SiteRef } from '../types';

const site = (id: string, dx: number, dy: number): SiteRef => ({ id, nearSite: 'origin', dx, dy });
const camera = { at: { site: 'origin' }, zoom: 1 } as const;
// 手势目标：星是随机出的，只能用 hotspot:star-N（做完之前一直都有）；其余一律用会一直在的 mover: / site:
const tap = (ref: string): ActDef['autoplay'][number] => ({ kind: 'tap', at: ref });
const hold = (ref: string, sec: number): ActDef['autoplay'][number] => ({ kind: 'hold', at: ref, sec });
const wait = (sec: number): ActDef['autoplay'][number] => ({ kind: 'wait', sec });

const def: ChapterDef = {
  id: 99,
  book: 'gen',
  title: '开发假章（模板 E）',
  verseRange: [1, 15],
  region: 'dev',
  dev: true,
  runtime: 'shell',
  devVerses: {
    1: '〔开发占位〕第 1 节：点一颗星。', 2: '〔开发占位〕第 2 节：手放开以后才出。', 3: '〔开发占位〕第 3 节：按住粮堆。',
    4: '〔开发占位〕第 4 节：点出三只。', 5: '〔开发占位〕第 5 节：逐项点验三处。', 6: '〔开发占位〕第 6 节：第一份。',
    7: '〔开发占位〕第 7 节：第二份。', 8: '〔开发占位〕第 8 节：第一次开口。', 9: '〔开发占位〕第 9 节：第二次开口。',
    10: '〔开发占位〕第 10 节：第三次开口。', 11: '〔开发占位〕第 11 节：第一户。', 12: '〔开发占位〕第 12 节：第二户（有空位）。',
    13: '〔开发占位〕第 13 节：第三户。', 14: '〔开发占位〕第 14 节：名册走完。', 15: '〔开发占位〕第 15 节：合计。',
  },
  sites: [
    site('heap', 0, 60),
    // lambs：左边一群羊，右边一圈栏
    site('s0', -140, -70), site('s1', -120, -30), site('s2', -140, 10), site('s3', -110, 50), site('s4', -130, 90),
    site('p0', 90, -10), site('p1', 110, 20), site('p2', 90, 50), site('p3', 120, 80), site('p4', 70, 80),
    // branches
    site('b0', -90, -90), site('b1', 0, -60), site('b2', 90, -90),
    // weigh / descend
    site('scale', 0, -30), site('scale2', 70, -30), site('beam', 0, -110), site('pan', -80, 40), site('tray', 90, 40), site('dots', 0, -120),
    // roll：左边是帐，右边是车队
    site('ta0', -100, -80), site('ta1', -100, -50), site('ta2', -100, -20),
    site('tb0', -100, 20), site('tb1', -100, 50),
    site('tc0', -100, 90), site('tc1', -80, 120),
    site('carA', 50, -90), site('carB', 50, 10), site('carC', 50, 100), site('earth', 0, -150),
  ],
  acts: [
    {
      id: 'sky', title: '数星（数不过来）', template: 'E',
      config: {
        kind: 'overflow', input: 'tap', sky: true,
        initial: 24, spawnPerSec: 5, spawnPerTap: 3, maxTapsPerSec: 3, cap: 160,
        minSec: 3, minTaps: 4, maxSec: 8,
        verses: [{ verse: 1, at: 1.2 }, { verse: 2, at: 2.4 }],
        hints: { work: '点一颗星，数一颗。', release: '放开手。' },
      },
      camera, verses: [1, 2], hint: { start: '点一颗星，数一颗。' }, movers: [],
      autoplay: [tap('hotspot:star-0'), wait(0.4), tap('hotspot:star-1'), wait(0.4), tap('hotspot:star-2'), wait(0.4), tap('hotspot:star-3'), wait(0.4), tap('hotspot:star-4'), wait(0.4), tap('hotspot:star-5'), wait(2)],
      check: { minSec: 3, mustMove: [] },
    },
    {
      id: 'grain', title: '按住粮堆（数不下去）', template: 'E',
      config: {
        kind: 'overflow', input: 'hold', heapAt: { site: 'heap' },
        initial: 10, spawnPerSec: 4, cap: 120, holdSec: 1.5,
        verses: [{ verse: 3, at: 0 }],
        hints: { work: '按住粮堆，数。', release: '放开手。' },
      },
      camera, verses: [3], hint: { start: '按住粮堆，数。' }, movers: [],
      autoplay: [hold('site:heap', 6)],
      check: { minSec: 1.5, mustMove: [] },
    },
    {
      id: 'lambs', title: '点出三只（会走的目标）', template: 'E',
      config: {
        kind: 'count', need: 3, maxWalking: 3, settleSec: 1, slots: 'bottom',
        targets: [0, 1, 2, 3, 4].map((i) => ({ id: `l${i}`, at: { site: `s${i}` }, mover: `l${i}`, to: { site: `p${i}` } })),
        verses: [{ verse: 4, atCount: 3 }],
        extra: { verse: 4, hushSec: 1 },
        hints: { work: '点羊羔，另放一处。', full: '够了。' },
      },
      camera, verses: [4], hint: { start: '点羊羔，另放一处。' },
      movers: [0, 1, 2, 3, 4].map((i) => ({ id: `l${i}`, species: 'sheep' as const, at: { site: `s${i}` }, faceToward: 'p0' })),
      autoplay: [tap('mover:l0'), wait(0.2), tap('mover:l1'), wait(0.2), tap('mover:l2'), wait(0.3), tap('mover:l3'), wait(1)],
      check: { minSec: 1, mustMove: ['l0', 'l1', 'l2'] },
    },
    {
      id: 'branches', title: '逐项点验三处（次序固定）', template: 'E',
      config: {
        kind: 'count', need: 3, ordered: true, maxWalking: 1, settleSec: 1, slots: 'top',
        targets: [0, 1, 2].map((i) => ({ id: `b${i}`, at: { site: `b${i}` } })),
        verses: [{ verse: 5, atCount: 3 }],
        extra: { hushSec: 1 },
        hints: { work: '依次点验三处。', full: '三处都点过了。' },
      },
      camera, verses: [5], hint: { start: '依次点验三处。' }, movers: [],
      autoplay: [tap('site:b0'), wait(0.2), tap('site:b1'), wait(0.2), tap('site:b2'), wait(1)],
      check: { minSec: 1, mustMove: [] },
    },
    {
      id: 'weigh', title: '称（按住·点验·拖送）', template: 'E',
      config: {
        kind: 'rounds', hold: { at: { site: 'scale' } }, verifyAt: { site: 'beam' }, trayFrom: { site: 'pan' }, trayTo: { site: 'tray' },
        rounds: [6, 7].map((v) => ({ holdSec: 1, cells: 4, verify: true, deliver: true, verse: v, pauseSec: 0.3, ...(v === 7 ? { at: { site: 'scale2' } } : {}) })),
        hints: { hold: '按住银袋。', verify: '点横梁。', deliver: '把银块拖过去。', wait: '' },
      },
      camera, verses: [6, 7], hint: { start: '按住银袋。' }, movers: [],
      // 每轮：按住（慢机器上游戏时间只有一半，所以按住的秒数要比所需长一倍多）→ 点横梁 → 拖到托盘；全是 site: 目标，被打断后从头再做也行
      autoplay: ['site:scale', 'site:scale2'].flatMap((h): ActDef['autoplay'] => [hold(h, 3.2), tap('site:beam'), { kind: 'drag', from: 'site:pan', to: 'site:tray', drop: true }]),
      check: { minSec: 2, mustMove: [] },
    },
    {
      id: 'descend', title: '近前开口（按住·光点递减）', template: 'E',
      config: {
        kind: 'rounds', hold: { at: { site: 'scale' }, mover: 'abe', size: 120 },
        dots: { at: { site: 'dots' }, cols: 5, total: 15 },
        rounds: [
          { holdSec: 1, count: { from: 15, to: 10, step: 5 }, lit: 10, verse: 8, pauseSec: 0.5 },
          { holdSec: 1.2, count: { from: 10, to: 5, step: 5 }, lit: 5, verse: 9, pauseSec: 0.5 },
          { holdSec: 1.5, cells: 3, lit: 5, verse: 10 },
        ],
        hints: { hold: '按住，开口。', wait: '等候回答。' },
      },
      camera, verses: [8, 9, 10], hint: { start: '按住，开口。' },
      movers: [{ id: 'abe', species: 'patriarch', at: { site: 'scale' } }],
      autoplay: [hold('mover:abe', 4), hold('mover:abe', 4), hold('mover:abe', 5)],
      check: { minSec: 3, mustMove: [] },
    },
    {
      id: 'roll', title: '点名册（一户一户走出来）', template: 'E',
      config: {
        kind: 'roll', stepSec: 0.5, ghostSec: 0.6,
        houses: [
          { id: 'a', segment: 0, at: { site: 'carA' }, gap: { dx: 0, dy: 26 }, verse: 11, members: [{ mover: 'a0', name: '甲' }, { mover: 'a1', name: '乙' }, { mover: 'a2', name: '丙' }] },
          { id: 'b', segment: 0, at: { site: 'carB' }, gap: { dx: 0, dy: 26 }, verse: 12, members: [{ mover: 'b0', name: '丁' }, { ghost: true, name: '戊' }, { mover: 'b1', bead: false }] },
          { id: 'c', segment: 1, at: { site: 'carC' }, gap: { dx: 0, dy: 26 }, verse: 13, before: { tapAt: { site: 'earth' }, hollow: 2 }, members: [{ mover: 'c0', name: '己' }, { mover: 'c1', name: '庚' }] },
        ],
        belt: { segments: [{ solid: 4, hollow: 0 }, { solid: 2, hollow: 2 }] },
        finish: { verses: [{ verse: 14, at: 1 }, { verse: 15, at: 3 }], hollowFlashAt: 2 },
        hints: { hold: '按住这一户。', tap: '点那一块地。', wait: '' },
      },
      camera, verses: [11, 12, 13, 14, 15], hint: { start: '按住这一户。' },
      movers: [['a0', 'ta0'], ['a1', 'ta1'], ['a2', 'ta2'], ['b0', 'tb0'], ['b1', 'tb1'], ['c0', 'tc0'], ['c1', 'tc1']].map(([id, at]) => ({ id: id!, species: 'clansman' as const, at: { site: at! }, faceToward: 'carA' })),
      autoplay: [hold('mover:a0', 10), hold('mover:b0', 10), tap('site:earth'), hold('mover:c0', 8), wait(3)],
      check: { minSec: 5, mustMove: ['a0', 'a1', 'a2', 'b0', 'b1', 'c0', 'c1'] },
    },
  ],
  ledger: [{ kind: 'pillar', at: { site: 'heap' }, afterAct: 'grain' }],
};
export default def;
