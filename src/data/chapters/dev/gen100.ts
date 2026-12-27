/**
 * 开发假章（章号 100）：埃及区域地面试跑（REGION-1a）。只在开发和测试里存在，不进线上入口。
 * 六幕各用最小模板 dev-tap（每幕一只站着的羊：朝向检查要有会动的东西可查，一个都没有会报「画出的记录都没有」），镜头固定在孟菲斯 / 歌珊、缩放 1.0 / 0.3 / 0.1：给「主沙盘与外壳并排截图」用（scripts/probe/region-shots.mjs），
 * 也让通用的通关 / 乱点 / 朝向剧本在埃及区域上真跑一遍（站点解析、镜头限位、区域地面、图外名牌）。
 * 章号用 100：90–99 是各模板的假章，不占。
 */
import type { ChapterDef } from '../types';

const def: ChapterDef = {
  id: 100,
  book: 'gen',
  title: '开发假章 · 埃及地面',
  verseRange: [1, 6],
  region: 'egypt',
  dev: true,
  runtime: 'shell',
  devVerses: {
    1: '〔开发占位〕孟菲斯 · 近景。', 2: '〔开发占位〕孟菲斯 · 中景。', 3: '〔开发占位〕孟菲斯 · 远景。',
    4: '〔开发占位〕歌珊 · 近景。', 5: '〔开发占位〕歌珊 · 中景。', 6: '〔开发占位〕歌珊 · 远景。',
  },
  sites: [
    { id: 'memphis', from: 'MIDDLE_EAST_SITES' },
    { id: 'goshen', from: 'MIDDLE_EAST_SITES' },
    { id: 'hebron', from: 'MIDDLE_EAST_SITES' },
    // 图外名牌：哈兰在埃及块外（北偏东），只能标名牌
    { id: 'haran', from: 'MIDDLE_EAST_SITES', offMap: true },
  ],
  labels: [
    { text: '孟菲斯', at: { site: 'memphis' }, oy: 14 },
    { text: '歌珊', at: { site: 'goshen' }, oy: 14 },
    { text: '希伯仑', at: { site: 'hebron' }, oy: 14 },
    { text: '哈兰 ↑', at: { site: 'haran' } },
  ],
  acts: [
    {
      id: 'm10',
      title: '孟菲斯 · 缩放 1.0',
      template: 'dev-tap',
      config: { points: [{ site: 'memphis' }] },
      camera: { at: { site: 'memphis' }, zoom: 1.0 },
      movers: [{ id: 'grazer', species: 'sheep', at: { site: 'memphis', dx: 24, dy: 18 } }],
      verses: [1],
      hint: { start: '点亮孟菲斯', done: '亮了' },
      autoplay: [{ kind: 'tap', at: 'hotspot:t0' }],
      check: { minSec: 0.3, mustMove: [] },
    },
    {
      id: 'm03',
      title: '孟菲斯 · 缩放 0.3',
      template: 'dev-tap',
      config: { points: [{ site: 'memphis' }] },
      camera: { at: { site: 'memphis' }, zoom: 0.3 },
      movers: [{ id: 'grazer', species: 'sheep', at: { site: 'memphis', dx: 24, dy: 18 } }],
      verses: [2],
      hint: { start: '点亮孟菲斯', done: '亮了' },
      autoplay: [{ kind: 'tap', at: 'hotspot:t0' }],
      check: { minSec: 0.3, mustMove: [] },
    },
    {
      id: 'm01',
      title: '孟菲斯 · 缩放 0.1',
      template: 'dev-tap',
      config: { points: [{ site: 'memphis' }] },
      camera: { at: { site: 'memphis' }, zoom: 0.1 },
      movers: [{ id: 'grazer', species: 'sheep', at: { site: 'memphis', dx: 24, dy: 18 } }],
      verses: [3],
      hint: { start: '点亮孟菲斯', done: '亮了' },
      autoplay: [{ kind: 'tap', at: 'hotspot:t0' }],
      check: { minSec: 0.3, mustMove: [] },
    },
    {
      id: 'g10',
      title: '歌珊 · 缩放 1.0',
      template: 'dev-tap',
      config: { points: [{ site: 'goshen' }] },
      camera: { at: { site: 'goshen' }, zoom: 1.0 },
      movers: [{ id: 'grazer', species: 'sheep', at: { site: 'goshen', dx: 24, dy: 18 } }],
      verses: [4],
      hint: { start: '点亮歌珊', done: '亮了' },
      autoplay: [{ kind: 'tap', at: 'hotspot:t0' }],
      check: { minSec: 0.3, mustMove: [] },
    },
    {
      id: 'g03',
      title: '歌珊 · 缩放 0.3',
      template: 'dev-tap',
      config: { points: [{ site: 'goshen' }] },
      camera: { at: { site: 'goshen' }, zoom: 0.3 },
      movers: [{ id: 'grazer', species: 'sheep', at: { site: 'goshen', dx: 24, dy: 18 } }],
      verses: [5],
      hint: { start: '点亮歌珊', done: '亮了' },
      autoplay: [{ kind: 'tap', at: 'hotspot:t0' }],
      check: { minSec: 0.3, mustMove: [] },
    },
    {
      id: 'g01',
      title: '歌珊 · 缩放 0.1',
      template: 'dev-tap',
      config: { points: [{ site: 'goshen' }] },
      camera: { at: { site: 'goshen' }, zoom: 0.1 },
      movers: [{ id: 'grazer', species: 'sheep', at: { site: 'goshen', dx: 24, dy: 18 } }],
      verses: [6],
      hint: { start: '点亮歌珊', done: '亮了' },
      autoplay: [{ kind: 'tap', at: 'hotspot:t0' }],
      check: { minSec: 0.3, mustMove: [] },
    },
  ],
  ledger: [{ kind: 'pillar', at: { site: 'memphis' }, afterAct: 'm01' }],
};
export default def;
