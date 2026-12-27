/**
 * 开发假章 91：模板 A「走路迁徙」的自检章（只在开发和测试里存在）。每一种配置变体各一幕，让 facing-all / chaos-all / full-all（CHAPTERS=0,91）覆盖它：
 *   along   沿路拖（路过的点、地名与经文随站亮起、往回拖做不到、走完镜头拉回停一停）——第 12 / 22 / 31 / 35 / 39 / 50 章的主要带法
 *   tap     点选队伍，再点亮着的下一站，站站停留；点远处的站做不到——第 12 章幕 4「渐渐」、第 36 / 24 章
 *   days    按住就走、松手就停；一日的尽头天色暗下来；每段有最短用时——第 22 章幕 3「三日路」、第 31 章幕 3「七日追赶」、第 11 章幕 6
 *   resist  迟延：先使不上力，按够才被拉着走；再接一段自己走的路——第 19 章幕 3「被拉着手领出来」、第 39 章幕 1
 *   blocked 去不了的最后一站：试一下就静一下、出经文原句——第 11 章幕 6「走到哈兰就住下」、第 50 章回程
 *   lines   走遍（第 13 章幕 5 的最小变体，原样保留）
 * 经文是开发占位，没有真经文；站点都是主沙盘原点附近的偏移，不出现坐标。
 */
import type { ActDef, ChapterDef, MoverSpec, HerdSpec } from '../types';

const S = (id: string, dx: number, dy: number) => ({ id, nearSite: 'origin', dx, dy });
const walker = (at: string, toward: string): MoverSpec[] => [{ id: 'walker', species: 'patriarch', at: { site: at }, faceToward: toward, ring: 'gold' }];
const flock: HerdSpec[] = [{
  id: 'flock', leader: 'walker',
  members: [{ species: 'sheep', ox: -30, oy: 26, delay: 0.2 }, { species: 'cattle', ox: -64, oy: 36, delay: 0.4 }],
}];
const MOVE = ['walker', 'flock-sheep-0', 'flock-cattle-1'];
const dragAlong: ActDef['autoplay'] = [{ kind: 'drag', from: 'hotspot:walk-from', to: 'hotspot:walk-to', drop: true, repeat: 400, advanceSec: 1 }];
const holds = (n: number, sec = 2.5): ActDef['autoplay'] => Array.from({ length: n }, () => ({ kind: 'hold' as const, at: 'hotspot:walker', sec }));
const taps = (n: number): ActDef['autoplay'] => Array.from({ length: n }, () => [{ kind: 'tap' as const, at: 'hotspot:stop' }, { kind: 'wait' as const, sec: 1.4 }]).flat();
const cam = { at: { site: 'origin' }, zoom: 1, lock: true };

const def: ChapterDef = {
  id: 91,
  book: 'gen',
  title: '开发假章：模板 A 自检',
  verseRange: [1, 15],
  region: 'dev',
  dev: true,
  runtime: 'shell',
  devVerses: Object.fromEntries(Array.from({ length: 15 }, (_, i) => [i + 1, `〔开发占位〕第 ${i + 1} 节。`])),
  sites: [
    // along：向东、向南（带一个路过的折点）、向西南
    S('a0', -120, -150), S('a1', 80, -150), S('a1p', 80, -70), S('a2', -20, -10), S('a3', -100, 70),
    // tap：向东南、向南、向东
    S('b0', -90, -120), S('b1', 20, -70), S('b2', 20, 30), S('b3', 80, 100),
    // days：一路向南
    S('c0', -100, -150), S('c1', -100, -60), S('c2', -100, 30), S('c3', -100, 120),
    // resist：向南，再自己走向西南
    S('d0', 90, -140), S('d1', 90, -30), S('d2', -40, 70),
    // blocked：向东南，最后一站去不了
    S('e0', -120, -110), S('e1', 0, 10), S('e2', 120, 110),
    // lines：两条线
    S('l1a', -120, -90), S('l1b', 120, -90), S('l2a', -110, 60), S('l2b', 110, 130),
  ],
  acts: [
    {
      id: 'along', title: '沿路拖', template: 'A',
      config: {
        mode: 'route', lead: 'walker', zoom: 1, ahead: 'leg',
        stops: [
          { at: 'a0', name: '甲', verses: [1] },
          { at: 'a1', name: '乙', verses: [2], dwell: 0.6, hint: '沿虚线往东拖', refuse: 2 },
          { at: 'a1p', pass: true },
          { at: 'a2', name: '丙', verses: [3], minSec: 2.5, hint: '往南拖', refuse: 3 },
          { at: 'a3', name: '丁', dwell: 0.4, hint: '往西南拖' },
        ],
        end: { fit: true, holdSec: 1, verses: [4] },
      },
      camera: cam, verses: [1, 2, 3, 4], hint: { start: '沿路带队走', busy: '' },
      movers: walker('a0', 'a1'), herds: flock, autoplay: dragAlong, check: { minSec: 6, mustMove: MOVE },
    },
    {
      id: 'tap', title: '点选再点站', template: 'A',
      config: {
        mode: 'route', lead: 'walker', zoom: 1, how: 'tap', select: true, selectVerses: [5], names: 'ahead',
        stops: [
          { at: 'b0', name: '子' },
          { at: 'b1', name: '丑', verses: [6], dwell: 0.5, refuse: 6 },
          { at: 'b2', name: '寅', dwell: 1.2, refuse: 7 },
          { at: 'b3', name: '卯', onGo: [7], dwell: 0.5, refuse: 7 },
        ],
      },
      camera: cam, verses: [5, 6, 7], hint: { start: '点一下队伍，再点亮着的下一站', busy: '' },
      movers: walker('b0', 'b1'), herds: flock,
      autoplay: [{ kind: 'tap', at: 'hotspot:walker' }, ...taps(14)], check: { minSec: 4, mustMove: MOVE },
    },
    {
      id: 'days', title: '日与夜', template: 'A',
      config: {
        mode: 'route', lead: 'walker', zoom: 1, how: 'hold', ahead: 'all',
        stops: [
          { at: 'c0', name: '一日' },
          { at: 'c1', verses: [8], dusk: 1.2, minSec: 2 },
          { at: 'c2', verses: [9], dusk: 1.2, minSec: 2, refuse: 9 },
          { at: 'c3', name: '三日', verses: [10], minSec: 2, refuse: 10 },
        ],
      },
      camera: cam, verses: [8, 9, 10], hint: { start: '按住，往前走', busy: '' },
      movers: walker('c0', 'c1'), herds: flock, autoplay: holds(14), check: { minSec: 8, mustMove: MOVE },
    },
    {
      id: 'resist', title: '迟延与被拉着走', template: 'A',
      config: {
        mode: 'route', lead: 'walker', zoom: 1, how: 'along',
        stops: [
          { at: 'd0', name: '家门' },
          { at: 'd1', name: '城门', verses: [11], resist: { sec: 1.2, tries: 2 }, refuse: 11, hint: '带他走' },
          { at: 'd2', name: '城外', verses: [12], how: 'auto', dwell: 0.5, hint: '' },
        ],
      },
      camera: cam, verses: [11, 12], hint: { start: '带他走', busy: '' },
      movers: walker('d0', 'd1'), herds: flock, autoplay: holds(10, 2), check: { minSec: 4, mustMove: MOVE },
    },
    {
      id: 'blocked', title: '去不了的站', template: 'A',
      config: {
        mode: 'route', lead: 'walker', zoom: 1, how: 'hold', pause: 1,
        stops: [
          { at: 'e0', name: '住下', verses: [13] },
          { at: 'e1', name: '哈兰', dwell: 0.5 },
          { at: 'e2', name: '前方', blocked: true, refuse: 14 },
        ],
      },
      camera: cam, verses: [13, 14], hint: { start: '按住，往前走', busy: '' },
      movers: walker('e0', 'e1'), herds: flock, autoplay: holds(14), check: { minSec: 3, mustMove: MOVE },
    },
    {
      id: 'lines', title: '走遍', template: 'A',
      config: {
        lines: [['l1a', 'l1b'], ['l2a', 'l2b']], mover: 'walker', zoom: 1, speed: 0.8, autoSpeed: 1.5, revealSec: 1, verse: 15, unit: 30,
        hints: { auto: '走向虚线的起点……', lines: ['沿虚线拖动，走遍一遍', '再沿虚线拖动，再走一遍'] },
      },
      camera: cam, verses: [15], hint: { start: '沿虚线走遍', done: '' },
      movers: walker('l1a', 'l1b'), herds: flock, autoplay: dragAlong, check: { minSec: 5, mustMove: MOVE },
    },
  ],
  ledger: [
    { kind: 'road', at: { site: 'a0' }, to: 'a3', afterAct: 'along' },
    { kind: 'road', at: { site: 'b0' }, to: 'b3', afterAct: 'tap' },
    { kind: 'road', at: { site: 'c0' }, to: 'c3', afterAct: 'days', tag: '示意' },
    { kind: 'road', at: { site: 'd0' }, to: 'd2', afterAct: 'resist' },
    { kind: 'road', at: { site: 'e0' }, to: 'e1', afterAct: 'blocked' },
    { kind: 'road', at: { site: 'l1a' }, to: 'l2b', afterAct: 'lines' },
  ],
};
export default def;
