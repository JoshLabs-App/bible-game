/**
 * 开发假章（章号 93）：模板 C「建造与立记」的每一种配置变体各占一幕，只在开发和测试里存在，不进线上入口。
 * 用途：让 shell-all 的 facing-all / chaos-all / full-all 能真跑到模板 C 的每一种手势组合（用 CHAPTERS=93）；
 *   scripts/audit-template-c.mjs 也读它来逐幕自动通关（纯逻辑，不开浏览器）。每幕对应哪几章见 docs/templates/c.md「变体与章」。
 * 章号约定：开发章用 0 或 90 以上；模板 C 用 93（A = 91、B = 92 留给别的模板任务，互不撞号、不改同一个文件）。
 */
import type { ChapterDef } from '../types';

const def: ChapterDef = {
  id: 93,
  book: 'gen',
  title: '开发假章 C：建造与立记',
  verseRange: [1, 20],
  region: 'dev',
  dev: true,
  runtime: 'shell',
  devVerses: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, `〔开发占位〕第 ${i + 1} 节。`])),
  sites: [
    { id: 'a1s0', nearSite: 'origin', dx: -120, dy: -110 },
    { id: 'a1s1', nearSite: 'origin', dx: 120, dy: -110 },
    { id: 'a1s2', nearSite: 'origin', dx: -120, dy: 110 },
    { id: 'a1s3', nearSite: 'origin', dx: 120, dy: 110 },
    { id: 'a1alt', nearSite: 'origin', dx: 0, dy: 0 },
    { id: 'a2alt', nearSite: 'origin', dx: 0, dy: 10 },
    { id: 'a2pile', nearSite: 'origin', dx: -130, dy: -70 },
    { id: 'a2b1', nearSite: 'origin', dx: -130, dy: -60 },
    { id: 'a2b2', nearSite: 'origin', dx: -110, dy: -90 },
    { id: 'a3pil', nearSite: 'origin', dx: 0, dy: 20 },
    { id: 'a3stone', nearSite: 'origin', dx: -110, dy: -90 },
    { id: 'a3jar', nearSite: 'origin', dx: 110, dy: -90 },
    { id: 'a3lab', nearSite: 'origin', dx: 0, dy: -120 },
    { id: 'a3old', nearSite: 'origin', dx: -110, dy: 100 },
    { id: 'a4pil', nearSite: 'origin', dx: 0, dy: 10 },
    { id: 'a4cup', nearSite: 'origin', dx: -90, dy: 100 },
    { id: 'a4jar', nearSite: 'origin', dx: 90, dy: 100 },
    { id: 'a5pil', nearSite: 'origin', dx: -30, dy: -10 },
    { id: 'a5heap', nearSite: 'origin', dx: 50, dy: 40 },
    { id: 'a5pile', nearSite: 'origin', dx: -130, dy: 100 },
    { id: 'a5b1', nearSite: 'origin', dx: -120, dy: 110 },
    { id: 'a5b2', nearSite: 'origin', dx: -100, dy: 95 },
    { id: 'a5n1', nearSite: 'origin', dx: -80, dy: -100 },
    { id: 'a5n2', nearSite: 'origin', dx: 100, dy: -100 },
    { id: 'a5mid', nearSite: 'origin', dx: 0, dy: -40 },
    { id: 'a6well', nearSite: 'origin', dx: 0, dy: 0 },
    { id: 'a6plate', nearSite: 'origin', dx: 110, dy: 100 },
    { id: 'a6mid', nearSite: 'origin', dx: 0, dy: 0 },
    { id: 'a7kiln', nearSite: 'origin', dx: -110, dy: -90 },
    { id: 'a7mold', nearSite: 'origin', dx: 100, dy: -100 },
    { id: 'a7pile', nearSite: 'origin', dx: -110, dy: 100 },
    { id: 'a7tower', nearSite: 'origin', dx: 60, dy: 30 },
    { id: 'a7pass', nearSite: 'origin', dx: -30, dy: -10 },
    { id: 'a8ark', nearSite: 'origin', dx: 0, dy: 40 },
    { id: 'a8door', nearSite: 'origin', dx: -110, dy: -80 },
    { id: 'a8rope', nearSite: 'origin', dx: 100, dy: -100 },
    { id: 'a8l0', nearSite: 'origin', dx: -60, dy: 110 },
    { id: 'a8l1', nearSite: 'origin', dx: -60, dy: 60 },
    { id: 'a8l2', nearSite: 'origin', dx: -60, dy: 10 },
    { id: 'a8wall', nearSite: 'origin', dx: 60, dy: 0 },
    { id: 'a8end', nearSite: 'origin', dx: 70, dy: 100 },
    { id: 'a9altar', nearSite: 'origin', dx: 70, dy: -60 },
    { id: 'a9tent', nearSite: 'origin', dx: -40, dy: 50 },
    { id: 'a9pack', nearSite: 'origin', dx: -120, dy: -20 },
    { id: 'a9walker', nearSite: 'origin', dx: -120, dy: 100 },
  ],
  acts: [
    {
      id: 'altar-carry', title: '拖石垒坛，按住求告', template: 'C',
      config: {
        build: { kind: 'altar', at: { site: 'a1alt' }, parts: 4 },
        steps: [
          { id: 'stones', kind: 'carry', item: 'stone', count: 4, from: [{ site: 'a1s0' }, { site: 'a1s1' }, { site: 'a1s2' }, { site: 'a1s3' }], to: { site: 'a1alt' }, r: 40, speed: 110, hint: '把石头一块一块拖进圈里', reveal: { verse: 1 } },
          { id: 'call', kind: 'hold', at: { site: 'a1alt' }, sec: 1.5, release: 'reset', hint: '按住坛，不要松手', reveal: { verse: 2 } },
        ],
      },
      camera: { at: { site: 'origin' }, zoom: 1 },
      verses: [1, 2], hint: { start: '拖石垒坛', done: '坛立好了' }, movers: [],
      autoplay: [
        { kind: 'drag', from: 'hotspot:item', to: 'hotspot:zone', drop: true, repeat: 4 },
        { kind: 'hold', at: 'hotspot:hold', sec: 3.5 },
      ],
      check: { minSec: 4, mustMove: [] },
    },
    {
      id: 'altar-hold', title: '按住空地垒坛', template: 'C',
      config: {
        build: { kind: 'altar', at: { site: 'a2alt' }, parts: 6 },
        steps: [
          { id: 'raise', kind: 'hold', at: { site: 'a2alt' }, sec: 2.4, release: 'keep', grow: 6, crew: { movers: ['b1', 'b2'], from: { site: 'a2pile' } }, hint: '按住空地，石块一层层垒起', reveal: { verse: 3 } },
        ],
      },
      camera: { at: { site: 'origin' }, zoom: 1 },
      verses: [3], hint: { start: '按住空地筑坛', done: '坛成了' },
      movers: [
        { id: 'b1', species: 'clansman', at: { site: 'a2b1' }, faceToward: 'a2alt' },
        { id: 'b2', species: 'clansman', at: { site: 'a2b2' }, faceToward: 'a2alt' },
      ],
      autoplay: [{ kind: 'hold', at: 'hotspot:hold', sec: 6 }],
      check: { minSec: 2, mustMove: ['b1', 'b2'] },
    },
    {
      id: 'pillar-oil', title: '立柱，浇油，起名', template: 'C',
      config: {
        build: { kind: 'pillar', at: { site: 'a3pil' }, parts: 1 },
        stood: [{ kind: 'plot', at: { site: 'a3old' } }],
        steps: [
          { id: 'raise', kind: 'carry', item: 'stone', count: 1, from: { site: 'a3stone' }, to: { site: 'a3pil' }, r: 34, speed: 45, hint: '把石头拖到圈里，立起来', reveal: { verse: 4, at: 1 } },
          { id: 'jar', kind: 'carry', item: 'jar', count: 1, from: { site: 'a3jar' }, to: { site: 'a3pil' }, r: 34, speed: 120, adds: false, hint: '把油罐拖到石柱上' },
          { id: 'oil', kind: 'hold', at: { site: 'a3pil' }, sec: 1.5, release: 'reset', pour: 'oil', hint: '按住，油顺着石面流下', reveal: { verse: 5 } },
          { id: 'name', kind: 'tap', targets: [{ site: 'a3lab' }], order: 'free', adds: false, hint: '点地名', reveal: { verse: 6 } },
        ],
      },
      camera: { at: { site: 'origin' }, zoom: 1 },
      verses: [4, 5, 6], hint: { start: '立柱', done: '柱立好了' }, movers: [],
      autoplay: [
        { kind: 'drag', from: 'hotspot:item', to: 'hotspot:zone', drop: true },
        { kind: 'drag', from: 'hotspot:item', to: 'hotspot:zone', drop: true },
        { kind: 'hold', at: 'hotspot:hold', sec: 3.5 },
        { kind: 'tap', at: 'hotspot:t0' },
      ],
      check: { minSec: 4, mustMove: [] },
    },
    {
      id: 'pillar-pour', title: '点三下：立柱，奠酒，浇油', template: 'C',
      config: {
        build: { kind: 'pillar', at: { site: 'a4pil' }, parts: 1 },
        steps: [
          { id: 'rise', kind: 'tap', targets: [{ site: 'a4pil' }], order: 'seq', hint: '点空地，立石柱', reveal: { verse: 7, at: 1 } },
          { id: 'wine', kind: 'tap', targets: [{ site: 'a4cup' }], order: 'seq', adds: false, pour: 'wine', hint: '点酒杯' },
          { id: 'oil', kind: 'tap', targets: [{ site: 'a4jar' }], order: 'seq', adds: false, pour: 'oil', hint: '点油罐', reveal: { verse: 8 } },
        ],
      },
      camera: { at: { site: 'origin' }, zoom: 1 },
      verses: [7, 8], hint: { start: '立柱，奠酒，浇油', done: '三样都做了' }, movers: [],
      autoplay: [{ kind: 'tap', at: 'hotspot:t0' }, { kind: 'tap', at: 'hotspot:t0' }, { kind: 'tap', at: 'hotspot:t0' }],
      check: { minSec: 0.4, mustMove: [] },
    },
    {
      id: 'heap-hold', title: '堆石为证，称名', template: 'C',
      config: {
        build: { kind: 'heap', at: { site: 'a5heap' }, parts: 8 },
        stood: [{ kind: 'pillar', at: { site: 'a5pil' } }],
        steps: [
          { id: 'heap', kind: 'hold', at: { site: 'a5heap' }, sec: 3, release: 'keep', grow: 8, crew: { movers: ['b1', 'b2'], from: { site: 'a5pile' } }, hint: '按住柱旁的空地', reveal: { verse: 9, at: 1 } },
          { id: 'names', kind: 'tap', targets: [{ site: 'a5n1' }, { site: 'a5n2' }], order: 'free', adds: false, hint: '各点一边', reveal: { verse: 10 } },
          { id: 'witness', kind: 'tap', targets: [{ site: 'a5mid' }], order: 'free', adds: false, hint: '点石堆', reveal: { verse: 11 } },
        ],
      },
      camera: { at: { site: 'origin' }, zoom: 1 },
      verses: [9, 10, 11], hint: { start: '堆石为证', done: '石堆立好了' },
      movers: [
        { id: 'b1', species: 'clansman', at: { site: 'a5b1' }, faceToward: 'a5heap' },
        { id: 'b2', species: 'clansman', at: { site: 'a5b2' }, faceToward: 'a5heap' },
      ],
      autoplay: [
        { kind: 'hold', at: 'hotspot:hold', sec: 7 },
        { kind: 'tap', at: 'hotspot:t0' }, { kind: 'tap', at: 'hotspot:t1' },
        { kind: 'tap', at: 'hotspot:t0' },
      ],
      check: { minSec: 3, mustMove: ['b1', 'b2'] },
    },
    {
      id: 'well-scrub', title: '挖井，起名，手放开', template: 'C',
      config: {
        build: { kind: 'well', at: { site: 'a6well' }, parts: 3 },
        steps: [
          { id: 'dig', kind: 'scrub', at: { site: 'a6well' }, span: 90, angle: 20, strokes: 5, grow: 2, hint: '在圈上来回划', reveal: { verse: 12 } },
          { id: 'name', kind: 'carry', item: 'plate', count: 1, from: { site: 'a6plate' }, to: { site: 'a6well' }, r: 40, speed: 120, hint: '把名牌拖到井上', reveal: { verse: 13 } },
          { id: 'rest', kind: 'rest', sec: 2.5, touch: 'pause', hint: '手放开，等一会儿', reveal: { verse: 14 } },
        ],
      },
      camera: { at: { site: 'origin' }, zoom: 1 },
      verses: [12, 13, 14], hint: { start: '挖井', done: '井挖好了' }, movers: [],
      autoplay: [
        { kind: 'drag', from: 'hotspot:scrub-a', via: ['hotspot:scrub-b', 'hotspot:scrub-a', 'hotspot:scrub-b', 'hotspot:scrub-a'], to: 'hotspot:scrub-b', dwellSec: 0.05, drop: true },
        { kind: 'drag', from: 'hotspot:item', to: 'hotspot:zone', drop: true },
        { kind: 'wait', sec: 5 },
      ],
      check: { minSec: 3, mustMove: [] },
    },
    {
      id: 'tower-bricks', title: '烧砖，抹灰泥，起塔，传不动', template: 'C',
      config: {
        build: { kind: 'tower', at: { site: 'a7tower' }, parts: 3 },
        steps: [
          { id: 'kiln', kind: 'hold', at: { site: 'a7kiln' }, sec: 1.5, release: 'fade', hint: '按住窑口', reveal: { verse: 15, at: 0.5 } },
          { id: 'smear', kind: 'scrub', at: { site: 'a7mold' }, span: 70, angle: 90, strokes: 4, hint: '在砖面上来回抹' },
          { id: 'lay', kind: 'carry', item: 'brick', count: 3, from: { site: 'a7pile' }, to: { site: 'a7tower' }, r: 40, speed: 100, hint: '把砖拖到塔基上', cam: { at: { site: 'origin' }, zoom: 0.85 } },
          { id: 'pass', kind: 'try', item: 'brick', from: { site: 'a7pile' }, to: { site: 'a7pass' }, tries: 3, hint: '把砖递给旁边的人', reveal: { verse: 16 } },
        ],
      },
      camera: { at: { site: 'origin' }, zoom: 1 },
      verses: [15, 16], hint: { start: '烧砖起塔', done: '工地停了' }, movers: [],
      autoplay: [
        { kind: 'hold', at: 'hotspot:hold', sec: 3.5 },
        { kind: 'drag', from: 'hotspot:scrub-a', via: ['hotspot:scrub-b', 'hotspot:scrub-a', 'hotspot:scrub-b'], to: 'hotspot:scrub-a', dwellSec: 0.05, drop: true },
        { kind: 'drag', from: 'hotspot:item', to: 'hotspot:zone', drop: true, repeat: 3 },
        { kind: 'drag', from: 'hotspot:item', to: 'hotspot:spot', drop: true, repeat: 3 },
      ],
      check: { minSec: 4, mustMove: [] },
    },
    {
      id: 'ark-build', title: '三层，门，松香，量，延长', template: 'C',
      config: {
        build: { kind: 'ark', at: { site: 'a8ark' }, parts: 6 },
        steps: [
          { id: 'layers', kind: 'tap', targets: [{ site: 'a8l0' }, { site: 'a8l1' }, { site: 'a8l2' }], order: 'seq', hint: '从下往上，点三层', reveal: { verse: 17, at: 1 } },
          { id: 'door', kind: 'carry', item: 'plank', count: 1, from: { site: 'a8door' }, to: { site: 'a8wall' }, r: 40, speed: 110, adds: false, hint: '把门拖到船的旁边' },
          { id: 'pitch', kind: 'scrub', at: { site: 'a8wall' }, span: 70, angle: 90, strokes: 3, hint: '用手指抹满外面', reveal: { verse: 18 } },
          { id: 'rope', kind: 'hold', at: { site: 'a8rope' }, sec: 1.5, release: 'reset', hint: '按住绳头，别松手' },
          { id: 'long', kind: 'follow', path: [{ site: 'a8ark' }, { site: 'a8end' }], sec: 4, lag: 120, zoomTo: 0.6, grow: 3, hint: '跟着前沿向前拖', reveal: { verse: 19 } },
        ],
      },
      camera: { at: { site: 'origin' }, zoom: 1 },
      verses: [17, 18, 19], hint: { start: '造方舟', done: '方舟造成了' }, movers: [],
      autoplay: [
        { kind: 'tap', at: 'hotspot:t0' }, { kind: 'tap', at: 'hotspot:t1' }, { kind: 'tap', at: 'hotspot:t2' },
        { kind: 'drag', from: 'hotspot:item', to: 'hotspot:zone', drop: true },
        { kind: 'drag', from: 'hotspot:scrub-a', via: ['hotspot:scrub-b', 'hotspot:scrub-a'], to: 'hotspot:scrub-b', dwellSec: 0.05, drop: true },
        { kind: 'hold', at: 'hotspot:hold', sec: 3.5 },
        { kind: 'hold', at: 'hotspot:front', sec: 9 },
      ],
      check: { minSec: 6, mustMove: [] },
    },
    {
      id: 'tent-walk', title: '驴背上的帐棚落下，人走到坛前', template: 'C',
      config: {
        build: { kind: 'tent', at: { site: 'a9tent' }, parts: 1 },
        stood: [{ kind: 'altar', at: { site: 'a9altar' } }],
        steps: [
          { id: 'tent', kind: 'carry', item: 'tent', count: 1, from: { mover: 'pack' }, to: { site: 'a9tent' }, r: 40, speed: 110, hint: '把帐棚从驴背上拖到圈里', reveal: { verse: 20 } },
          { id: 'stand', kind: 'walk', mover: 'walker', to: { site: 'a9altar', dx: -40, dy: 40 }, hint: '他走到坛前' },
        ],
      },
      camera: { at: { site: 'origin' }, zoom: 1 },
      verses: [20], hint: { start: '支搭帐棚', done: '帐棚支好了' },
      movers: [
        { id: 'pack', species: 'cattle', at: { site: 'a9pack' }, faceToward: 'a9tent' },
        { id: 'walker', species: 'patriarch', at: { site: 'a9walker' }, faceToward: 'a9altar' },
      ],
      autoplay: [{ kind: 'drag', from: 'hotspot:item', to: 'hotspot:zone', drop: true }, { kind: 'wait', sec: 12 }],
      check: { minSec: 3, mustMove: ['walker'] },
    },
  ],
  ledger: [
    { kind: 'altar', at: { site: 'a1alt' }, afterAct: 'altar-carry' },
    { kind: 'pillar', at: { site: 'a3pil' }, afterAct: 'pillar-oil' },
    { kind: 'well', at: { site: 'a6well' }, afterAct: 'well-scrub' },
    { kind: 'pillar', at: { site: 'a5heap' }, afterAct: 'heap-hold', tag: '示意' },
  ],
};
export default def;
