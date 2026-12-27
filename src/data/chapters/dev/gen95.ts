/**
 * 开发假章 95：模板 I「vision」的每一种配置变体各一幕（只在开发和测试里存在，不进线上入口）：sky / ladder / frame / gaze / days / listen。
 * 让 shell-all 的 facing-all / chaos-all / full-all 能覆盖：天幕与虹（sky）、梯子（ladder）、梦框与逐个点（frame）、举目停留（gaze）、整幕升满读段（days）。
 * 时长压短（真章里是 70–90 秒的幕），结构与真章配置一致；经文是占位。第 13 章的 witness / quad / dust 由第 13 章自己的剧本覆盖。
 */
import type { ActDef, ChapterDef } from '../types';

const TOKENS = ['--status-danger', '--gold-bright', '--status-ok', '--gov-probe-stroke'];
const common = { camera: { at: { site: 'origin' }, zoom: 1, lock: true }, movers: [] as ActDef['movers'] };

const acts: ActDef[] = [
  {
    id: 'sky', title: '抬头看天', template: 'I', verses: [1, 2, 3, 4, 5], hint: { start: '抬头。向上拖。', done: '' }, ...common,
    config: {
      mode: 'vision',
      vision: {
        scenes: [{ tone: 'dusk', clouds: 5, seed: 3, arc: { tokens: TOKENS, keep: true } }],
        stages: [
          { kind: 'lift', liftSec: 3, travel: 0.5, resist: 0.3, hint: '抬头。向上拖。', marks: [{ verse: 1 }] },
          { kind: 'unfold', sec: 5, start: 'hold', endRelease: true, hint: '按住，看着云。', marks: [{ verse: 2, at: 0.5 }, { verse: 3 }] },
          { kind: 'still', sec: 1, hint: '', marks: [{ verse: 4, at: 0.5 }, { verse: 5 }] },
        ],
        settleSec: 1.5,
      },
    },
    autoplay: [{ kind: 'drag', from: 'hotspot:lift-a', via: ['hotspot:lift-b'], dwellSec: 6.4, to: 'hotspot:lift-c', drop: true }, { kind: 'wait', sec: 9 }],
    check: { minSec: 10, mustMove: [] },
  },
  {
    id: 'ladder', title: '梯子', template: 'I', verses: [6, 7, 8], hint: { start: '往上划', done: '' }, ...common,
    config: {
      mode: 'vision',
      vision: {
        scenes: [{ tone: 'night', height: 3, stars: 60, clouds: 4, seed: 5, ladder: { rungs: 28, waves: true } }],
        stages: [
          { kind: 'lift', liftSec: 4, travel: 0.55, resist: 0.6, hint: '往上划' },
          { kind: 'still', sec: 2, hint: '', marks: [{ verse: 6 }] },
          { kind: 'turn', dwell: 1, hint: '点一下，往下读', marks: [{ verse: 7 }] },
          { kind: 'turn', dwell: 1, hint: '点一下，往下读', quiet: true, marks: [{ verse: 8 }] },
        ],
        settleSec: 1.5,
      },
    },
    autoplay: [
      { kind: 'drag', from: 'hotspot:lift-a', via: ['hotspot:lift-b'], dwellSec: 8.2, to: 'hotspot:lift-c', drop: true },
      { kind: 'tap', at: 'hotspot:turn' }, { kind: 'tap', at: 'hotspot:turn' }, { kind: 'wait', sec: 3 },
    ],
    check: { minSec: 9, mustMove: [] },
  },
  {
    id: 'frame', title: '梦里的枝子', template: 'I', verses: [9, 10, 11], hint: { start: '向上看', done: '' }, ...common,
    config: {
      mode: 'vision',
      vision: {
        scenes: [{
          tone: 'night', stars: 20, seed: 9,
          items: [
            { id: 'b1', kind: 'branch', x: 0.25, y: 0.45, label: '一' },
            { id: 'b2', kind: 'branch', x: 0.5, y: 0.35, label: '二' },
            { id: 'b3', kind: 'branch', x: 0.75, y: 0.45, label: '三' },
          ],
        }],
        stages: [
          { kind: 'lift', liftSec: 2.5, travel: 0.5, hint: '向上看', marks: [{ verse: 9 }] },
          { kind: 'turn', dwell: 1, hint: '点一下，往下读' },
          { kind: 'tap', items: ['b1', 'b2', 'b3'], hint: '点每一根枝子', marks: [{ verse: 10 }] },
          { kind: 'turn', dwell: 1, hint: '点一下，往下读', marks: [{ verse: 11 }] },
        ],
        settleSec: 1.5,
      },
    },
    autoplay: [
      { kind: 'drag', from: 'hotspot:lift-a', via: ['hotspot:lift-b'], dwellSec: 5.5, to: 'hotspot:lift-c', drop: true },
      { kind: 'tap', at: 'hotspot:turn' }, { kind: 'tap', at: 'hotspot:item-b1' }, { kind: 'tap', at: 'hotspot:item-b2' }, { kind: 'tap', at: 'hotspot:item-b3' },
      { kind: 'tap', at: 'hotspot:turn' }, { kind: 'wait', sec: 3 },
    ],
    check: { minSec: 6, mustMove: [] },
  },
  {
    id: 'gaze', title: '举目停留', template: 'I', verses: [12], hint: { start: '向上看', done: '' },
    camera: { at: { site: 'origin' }, zoom: 1, lock: true },
    movers: [{ id: 'seer', species: 'patriarch', at: { site: 'origin' }, faceVec: [1, 0] }],
    config: {
      mode: 'vision',
      vision: {
        scenes: [{ tone: 'dusk', stars: 10, seed: 2 }],
        stages: [
          { kind: 'lift', liftSec: 2.5, travel: 0.5, hint: '向上看', to: 0.3 },
          { kind: 'gaze', sec: 4, look: { site: 'far' }, zoom: 0.6, spot: { site: 'far', dx: 0, dy: -20 }, hint: '', marks: [{ verse: 12 }] },
        ],
        settleSec: 1.5,
      },
    },
    autoplay: [{ kind: 'drag', from: 'hotspot:lift-a', via: ['hotspot:lift-b'], dwellSec: 5.5, to: 'hotspot:lift-c', drop: true }, { kind: 'wait', sec: 8 }],
    check: { minSec: 8, mustMove: [] },
  },
  {
    id: 'days', title: '依次看', template: 'I', verses: [13, 14, 15], hint: { start: '点一下，往下读', done: '' }, ...common,
    config: {
      mode: 'vision',
      vision: {
        raised: true,
        scenes: [{ tone: 'void', glow: { x: 0.5, y: 0.4 } }, { tone: 'dusk', clouds: 4, seed: 4 }, { tone: 'day', clouds: 3, seed: 8 }],
        stages: [
          { kind: 'turn', dwell: 1, hint: '点一下，往下读', marks: [{ verse: 13 }] },
          { kind: 'turn', dwell: 1, hint: '点一下，往下读', scene: 1, marks: [{ verse: 14 }] },
          { kind: 'turn', dwell: 1, hint: '点一下，往下读', scene: 2, marks: [{ verse: 15 }] },
        ],
        settleSec: 1.5,
      },
    },
    autoplay: [{ kind: 'tap', at: 'hotspot:turn' }, { kind: 'tap', at: 'hotspot:turn' }, { kind: 'tap', at: 'hotspot:turn' }, { kind: 'wait', sec: 3 }],
    check: { minSec: 4, mustMove: [] },
  },
  {
    id: 'listen', title: '按住，听', template: 'I', verses: [16, 17], hint: { start: '按住，听', done: '' }, ...common,
    config: {
      mode: 'vision',
      vision: {
        scenes: [{ tone: 'night', stars: 40, seed: 6 }],
        stages: [{ kind: 'hold', sec: 3, decay: 0.5, hint: '按住，听', marks: [{ verse: 16, at: 0.5 }, { verse: 17 }] }],
        settleSec: 1.5,
        raised: true,
      },
    },
    autoplay: [{ kind: 'hold', at: 'hotspot:hold', sec: 5 }, { kind: 'wait', sec: 3 }],
    check: { minSec: 4, mustMove: [] },
  },
];

const def: ChapterDef = {
  id: 95,
  book: 'gen',
  title: '开发假章：梦与举目',
  verseRange: [1, 17],
  region: 'dev',
  dev: true,
  runtime: 'shell',
  devVerses: Object.fromEntries(Array.from({ length: 17 }, (_, i) => [i + 1, `〔开发占位〕第 ${i + 1} 节。`])),
  sites: [{ id: 'far', nearSite: 'origin', dx: 0, dy: -220 }],
  acts,
  ledger: [],
};
export default def;
