/**
 * 开发假章 98：模板 H「命名与家谱」的每一种配置变体各一幕（只在开发和测试里存在，不进线上入口）。
 *  lines  ＝ 竖排行 + 寿线（line：落石 / 无记号 / 淡出）+ 写名 + 做不到（线到头还按着）      → 第 5 章
 *  tiles  ＝ 按住涌出名牌（spawn）+ 点开一块（tap）+ 收成名牌堆 + 分开                        → 第 10 章（辅：第 36 章页 1–2）
 *  chain  ＝ 按住带上依次亮起一串（chain，前一块淡灰）+ 点一下落在地图上 + 收页徽记            → 第 36 章（页 5–6）
 *  rename ＝ 横排名册 + 继承账本里的名 + 写名 + 拖新名牌改名 / 起一个还没有来的名（虚线位）   → 第 16、17 章
 *  call   ＝ 按住圈满点名（ring，按次序）+ 点一下长出一组儿子 + 戴环                          → 第 49、35、29、30、25、41、50 章
 * 经文是开发占位字，只为演示节号出现的次序。config 的字段说明见 docs/templates/h.md。
 */
import type { ChapterDef } from '../types';

const cam = { at: { site: 'origin' }, zoom: 1 } as const;

const def: ChapterDef = {
  id: 98,
  book: 'gen',
  title: '开发假章（模板 H）',
  verseRange: [1, 18],
  region: 'dev',
  dev: true,
  runtime: 'shell',
  devVerses: {
    1: '〔开发占位〕第 1 节：第一行的线长到头，落下一颗石子。', 2: '〔开发占位〕第 2 节：给第二行写上名字。', 3: '〔开发占位〕第 3 节：这一行的线到头，什么也没有落。',
    4: '〔开发占位〕第 4 节：最后一行的线没有写完。', 5: '〔开发占位〕第 5 节：第一支涌出三张名牌。', 6: '〔开发占位〕第 6 节：第二支涌出两张名牌。',
    7: '〔开发占位〕第 7 节：点开停下的那一张，两支分开。', 8: '〔开发占位〕第 8 节：第一块亮起。', 9: '〔开发占位〕第 9 节：第二块亮起，前一块淡灰。',
    10: '〔开发占位〕第 10 节：点一下，名牌落在地上。', 11: '〔开发占位〕第 11 节：名字一笔一笔写进空位。', 12: '〔开发占位〕第 12 节：新的名放到旧名的位置上。',
    13: '〔开发占位〕第 13 节：名先立在那里，人还没有来。', 14: '〔开发占位〕第 14 节：按住第一个名字。', 15: '〔开发占位〕第 15 节：按住第二个名字。', 16: '〔开发占位〕第 16 节：点第三个，一组名字长出来。', 17: '〔开发占位〕第 17 节：点一只活物，起一个名。', 18: '〔开发占位〕第 18 节：按住另一只，名字写进空位。',
  },
  sites: [
    { id: 'a', nearSite: 'origin', dx: -90, dy: -70 },
    { id: 'b', nearSite: 'origin', dx: 80, dy: -40 },
  ],
  acts: [
    {
      id: 'lines', title: '寿线与石子', template: 'H', camera: cam, verses: [1, 2, 3, 4], movers: [],
      hint: { start: '按住亮着的名字', done: '这一页写完了' },
      config: {
        band: { layout: 'column', at: 'top', lineMax: 969, cap: 6, slots: [{ id: 'adam', text: '亚当', state: 'on' }] },
        beats: [
          { id: 'l1', kind: 'hold', mode: 'line', target: 'adam', years: 930, end: 'stone', verses: [1], readSec: 0.4, done: [{ op: 'add', slot: { id: 'seth', text: '塞特', state: 'empty' } }], hint: '按住亮着的名字' },
          { id: 'l2', kind: 'hold', mode: 'write', target: 'seth', verses: [2], readSec: 0.4, hint: '按住空位，写上名字', done: [{ op: 'add', slot: { id: 'enoch', text: '以诺', state: 'on' } }, { op: 'add', slot: { id: 'noah', text: '挪亚', state: 'dim' } }] },
          { id: 'l3', kind: 'hold', mode: 'line', target: 'enoch', years: 365, end: 'none', verses: [3], overrun: 4, readSec: 1, done: [{ op: 'state', id: 'noah', state: 'on' }] },
          { id: 'l4', kind: 'hold', mode: 'line', target: 'noah', years: 500, end: 'fade', verses: [4], readSec: 0.4 },
        ],
      },
      autoplay: [{ kind: 'hold', at: 'hotspot:l1', sec: 4.4 }, { kind: 'hold', at: 'hotspot:l2', sec: 1.7 }, { kind: 'hold', at: 'hotspot:l3', sec: 1.7 }, { kind: 'hold', at: 'hotspot:l4', sec: 2.4 }],
      check: { minSec: 8, mustMove: [] },
    },
    {
      id: 'tiles', title: '涌出的名牌', template: 'H', camera: cam, verses: [5, 6, 7], movers: [],
      hint: { start: '按住亮着的名字', done: '两支都收好了' },
      config: {
        band: { layout: 'tiles', at: 'middle', cap: 16, slots: [{ id: 'yafu', text: '雅弗', state: 'on', group: 'yafu' }, { id: 'han', text: '含', state: 'dim', group: 'han' }] },
        beats: [
          {
            id: 't1', kind: 'hold', mode: 'spawn', target: 'yafu', verses: [5], readSec: 0.4,
            kids: [{ id: 'gomer', text: '歌篾', state: 'on', group: 'yafu' }, { id: 'magog', text: '玛各', state: 'on', group: 'yafu' }, { id: 'javan', text: '雅完', state: 'on', group: 'yafu' }],
            done: [{ op: 'pile', group: 'yafu', label: '雅弗' }, { op: 'state', id: 'han', state: 'on' }],
          },
          {
            id: 't2', kind: 'hold', mode: 'spawn', target: 'han', verses: [6], readSec: 0.4, hint: '按住亮着的名字',
            kids: [{ id: 'cush', text: '古实', state: 'on', group: 'han' }, { id: 'mizraim', text: '麦西', state: 'on', group: 'han' }],
            done: [{ op: 'add', slot: { id: 'nimrod', text: '宁录', state: 'dim', group: 'han' }, after: 'cush' }],
          },
          { id: 't3', kind: 'tap', target: 'nimrod', verses: [7], readSec: 0.4, hint: '点停下的那一张', enter: [{ op: 'state', id: 'nimrod', state: 'on' }], done: [{ op: 'pile', group: 'han', label: '含' }, { op: 'spread' }] },
        ],
      },
      autoplay: [{ kind: 'hold', at: 'hotspot:t1', sec: 1.6 }, { kind: 'hold', at: 'hotspot:t2', sec: 1.3 }, { kind: 'tap', at: 'hotspot:t3' }, { kind: 'wait', sec: 1.5 }],
      check: { minSec: 2.5, mustMove: [] },
    },
    {
      id: 'chain', title: '一个接着一个', template: 'H', camera: cam, verses: [8, 9, 10], movers: [],
      hint: { start: '按住，往下推', done: '名字落在地上了' },
      config: {
        band: {
          layout: 'row', at: 'middle', cap: 8,
          slots: [{ id: 'k1', text: '比拉', state: 'dim' }, { id: 'k2', text: '约巴', state: 'dim' }, { id: 'k3', text: '户珊', state: 'dim' }, { id: 'k4', text: '哈达', state: 'dim' }],
        },
        beats: [
          { id: 'c1', kind: 'hold', mode: 'chain', chain: ['k1', 'k2', 'k3', 'k4'], itemVerses: [8, 9, 0, 0], sec: 0.7, grayPrev: true, readSec: 0.4, done: [{ op: 'add', slot: { id: 'tents', text: '族长', state: 'on' } }], hint: '按住，往下推' },
          { id: 'c2', kind: 'tap', target: 'tents', verses: [10], readSec: 0.4, hint: '点一下，落在地上', done: [{ op: 'land', ids: ['k1', 'k2'], at: [{ site: 'a' }, { site: 'b' }] }, { op: 'fold', label: '西珥' }] },
        ],
      },
      autoplay: [{ kind: 'hold', at: 'hotspot:c1', sec: 3.6 }, { kind: 'tap', at: 'hotspot:c2' }, { kind: 'wait', sec: 1 }],
      check: { minSec: 3, mustMove: [] },
    },
    {
      id: 'rename', title: '起名与改名', template: 'H', camera: cam, verses: [11, 12, 13], movers: [],
      hint: { start: '按住空位，写上名字', done: '名册换好了' },
      config: {
        band: {
          layout: 'row', at: 'top', cap: 8,
          inherit: [{ id: 'abram', text: '亚伯兰' }, { id: 'sarai', text: '撒莱' }],
          slots: [{ id: 'ishmael', text: '以实玛利', state: 'empty' }, { id: 'isaac', text: '…', state: 'ghost' }],
        },
        beats: [
          { id: 'r1', kind: 'hold', mode: 'write', target: 'ishmael', verses: [11], readSec: 0.4, hint: '按住空位，写上名字' },
          { id: 'r2', kind: 'place', card: { id: 'c-abraham', text: '亚伯拉罕' }, onto: 'abram', sec: 2, verses: [12], wrong: 12, readSec: 0.4, hint: '把新的名放上去' },
          { id: 'r3', kind: 'place', card: { id: 'c-isaac', text: '以撒' }, onto: 'isaac', sec: 2, keepGhost: true, verses: [13], wrong: 13, readSec: 0.4, hint: '把名放进去' },
        ],
      },
      autoplay: [
        { kind: 'hold', at: 'hotspot:r1', sec: 3 },
        { kind: 'drag', from: 'hotspot:r2', to: 'hotspot:r2-to', drop: true },
        { kind: 'drag', from: 'hotspot:r3', to: 'hotspot:r3-to', drop: true },
        { kind: 'wait', sec: 2.8 },
      ],
      check: { minSec: 6.5, mustMove: [] },
    },
    {
      id: 'call', title: '依次点名', template: 'H', camera: cam, verses: [14, 15, 16], movers: [],
      hint: { start: '按住亮着的名字', done: '名字点齐了' },
      config: {
        band: {
          layout: 'tiles', at: 'middle', cap: 10,
          slots: [{ id: 'n1', text: '流便', state: 'on' }, { id: 'n2', text: '西缅', state: 'dim' }, { id: 'n3', text: '利未', state: 'dim' }],
        },
        beats: [
          { id: 'k1', kind: 'hold', mode: 'ring', target: 'n1', sec: 1.2, verses: [14], readSec: 0.4, hint: '按住亮着的名字' },
          { id: 'k2', kind: 'hold', mode: 'ring', target: 'n2', sec: 1.2, verses: [15], readSec: 0.4, enter: [{ op: 'state', id: 'n2', state: 'on' }] },
          {
            id: 'k3', kind: 'tap', target: 'n3', verses: [16], readSec: 0.4, hint: '点亮着的名字', enter: [{ op: 'state', id: 'n3', state: 'on' }],
            done: [{ op: 'add', slot: { id: 'kid1', text: '犹大', state: 'on', group: 'g' } }, { op: 'add', slot: { id: 'kid2', text: '以萨迦', state: 'on', group: 'g' } }, { op: 'ring', ids: ['n1', 'n2'] }],
          },
        ],
      },
      autoplay: [{ kind: 'hold', at: 'hotspot:k1', sec: 1.7 }, { kind: 'hold', at: 'hotspot:k2', sec: 1.7 }, { kind: 'tap', at: 'hotspot:k3' }, { kind: 'wait', sec: 1 }],
      check: { minSec: 3, mustMove: [] },
    },
    {
      id: 'name', title: '给活物起名', template: 'H', camera: cam, verses: [17, 18],
      movers: [{ id: 'ox', species: 'cattle', at: { site: 'a' } }, { id: 'ewe', species: 'sheep', at: { site: 'b' } }],
      hint: { start: '点一只，给它起名', done: '名字起好了' },
      config: {
        band: { layout: 'tiles', at: 'bottom', cap: 6 },
        beats: [
          { id: 'm1', kind: 'tap', onMover: 'ox', verses: [17], readSec: 0.4, hint: '点一只，给它起名', done: [{ op: 'add', slot: { id: 'n-ox', text: '牛', state: 'on' } }] },
          { id: 'm2', kind: 'hold', mode: 'write', onMover: 'ewe', target: 'n-ewe', verses: [18], readSec: 0.4, hint: '按住另一只，写上名字', enter: [{ op: 'add', slot: { id: 'n-ewe', text: '羊', state: 'empty' } }] },
        ],
      },
      autoplay: [{ kind: 'tap', at: 'hotspot:m1' }, { kind: 'hold', at: 'hotspot:m2', sec: 1.2 }, { kind: 'wait', sec: 1 }],
      check: { minSec: 0.8, mustMove: [] },
    },
  ],
  ledger: [
    { kind: 'pillar', at: { site: 'a' }, afterAct: 'lines' },
    { kind: 'altar', at: { site: 'b' }, afterAct: 'call', tag: '示意' },
  ],
};
export default def;
