/**
 * 第 13 章（让出与举目，13:8–17）：第一份真正的章数据（B0-5b 由旧页面的专用引擎迁来）。
 * 幕 3「让出」= 模板 D；幕 4「罗得举目」= 模板 I（witness）；幕 5「亚伯兰举目」= 模板 I（quad：四向看、dust：尘沙）+ 模板 A（走遍这地）。
 * 界面上仍是三幕（uiAct 3 / 4 / 5），幕 5 分成三个模板幕，经文卡一路累计。幕 1、2、6（13:1–7、18）还没做，见 docs/chapters/ch13.md。
 * 数值（让出的阻力与最短 1.2 秒、走遍的线长、四向看的亮区、幕 4 的节拍）与旧实现逐字相同；章里不出现坐标数字，只引用站点与相对偏移。
 * 站点偏移的单位 = 章节单位（1 主沙盘世界像素，1 公里 = 30）；带「示意」的偏移是相对站点的近景手绘布景，不是经文记的位置。
 */
import type { ActDef, At, ChapterDef, HerdSpec, MoverSpec, PropSpec, TrailSpec } from './types';

const at = (site: string, dx = 0, dy = 0): At => ({ site, dx, dy });

/** 亚伯兰营地的羊和牧人（待机吃草，相对伯特利，示意）。 */
const CAMP_SHEEP: ReadonlyArray<readonly [number, number]> = [[-234, 168], [-200, 190], [-164, 176], [-128, 196], [-252, 200]];
const camp = (): MoverSpec[] => [
  ...CAMP_SHEEP.map(([x, y], i): MoverSpec => ({ id: `camp-sheep-${i}`, species: 'sheep', at: at('bethel', x, y), seed: i * 1.7, faceVec: i % 2 === 0 ? [1, 0] : [-1, 0] })),
  { id: 'camp-herder', species: 'clansman', at: at('bethel', -182, 230), seed: 0.5, faceVec: [1, 0] },
];
/** 罗得的牧群相对罗得的摆位（精灵像素）：[种类, 偏移 x, y, 错峰起步秒数]。 */
const HERD: ReadonlyArray<readonly ['sheep' | 'cattle' | 'clansman', number, number, number]> = [
  ['sheep', 20, 84, 0.15], ['sheep', 52, 100, 0.4], ['sheep', 84, 88, 0.05], ['sheep', 110, 104, 0.55],
  ['cattle', 40, 118, 0.3], ['cattle', 100, 122, 0.6], ['clansman', 120, 70, 0.2],
];
const lotHerd = (unit: number, atEnd = false): HerdSpec[] => [{
  id: 'lot', leader: 'lot', unit,
  members: HERD.map(([species, ox, oy, delay], i) => ({ species, ox, oy, delay, faceVec: atEnd ? [0.3, 1] as const : i % 2 === 0 ? [-1, 0] as const : [1, 0] as const })),
}];
/** 开场摆人：亚伯兰与罗得面对面站（亚伯兰朝东、罗得朝西）；幕 5 起罗得已在所多玛城边。 */
const cast = (lotAt: string, atEnd = false): MoverSpec[] => [
  { id: 'abram', species: 'patriarch', at: at('abramHome'), faceVec: [1, 0], seed: 0, ring: 'gold' },
  { id: 'lot', species: 'lot', at: at(lotAt), faceVec: atEnd ? [0.3, 1] : [-1, 0], seed: 0, ring: 'ember' },
  ...camp(),
];
const LOT_ROUTE = ['lotHome', 'lotStop1', 'lotStop2', 'lotStop3'];
const lotTrail = (): TrailSpec[] => [{ kind: 'lot', route: LOT_ROUTE }];
const FIVE_TITLE = '亚伯兰举目 · 13:14–17';

const acts: ActDef[] = [
  {
    id: 'give', title: '让出 · 13:8–9', template: 'D', uiAct: 3,
    config: {
      giver: 'abram', receiver: 'lot', homeUp: 100, label: '先挑', givenLabel: '已交出',
      beats: [{ verse: 8, after: 0 }, { verse: 9, after: 5.2 }], doneAfter: 7.2,
      hints: { idle: '按住头上的金环「先挑」，拖给罗得', heavy: '越拖越沉。别松手，拖到罗得身上', onTarget: '按住别松手，它正慢慢过去' },
      next: [{ at: at('lotHome', 10, -20), zoom: 0.62 }, { at: at('lotHome', 0, 400), zoom: 0.1 }],
    },
    camera: { at: at('bethel', 5, 50), zoom: 0.7, lock: true },
    verses: [8, 9], hint: { start: '按住头上的金环「先挑」，拖给罗得', done: '' },
    movers: cast('lotHome'), herds: lotHerd(1.1),
    autoplay: [{ kind: 'drag', from: 'hotspot:marker', to: 'hotspot:lot' }],
    check: { minSec: 8.4, mustMove: [] },
  },
  {
    id: 'look', title: '罗得举目 · 13:10–13', template: 'I', uiAct: 4,
    config: {
      mode: 'witness', hint: '罗得举目了。这一次，你只能看着',
      beats: [
        { at: 0, glide: { at: at('lotHome', 10, -20), zoom: 0.62, sec: 2.4 } },
        { at: 1.4, glide: { at: at('bethel', 1000, 1700), zoom: 0.2, sec: 0.9 } },
        { at: 2.4, fogStart: true, herdUnit: 4 },
        { at: 3, verse: 10 },
        { at: 9, verse: 11, leg: 0 },
        { at: 13.4, verse: 12, leg: 1 },
        { at: 17.6, leg: 2 },
        { at: 22.2, verse: 13 },
      ],
      trek: { mover: 'lot', route: LOT_ROUTE, durs: [2.8, 3.6, 4.2], camDy: 400, camZoom: 0.1 },
      doneAt: 25.5,
      plainLight: { darkMax: 0.52, fadeSec: 5.5, startFog: 0.01 },
      carryGiven: { mover: 'lot', label: '已交出', fadeAt: 7.6, fadeSec: 1.2 },
      next: [{ at: at('bethel', 500, 1500), zoom: 0.12 }, { at: at('bethel', 0, 20), zoom: 0.12 }],
    },
    camera: { at: at('bethel', 5, 60), zoom: 0.5, lock: true },
    verses: [10, 11, 12, 13], hint: { start: '罗得举目了。这一次，你只能看着', done: '' },
    movers: cast('lotHome'), herds: lotHerd(1.5),
    autoplay: [{ kind: 'wait', sec: 26 }],
    check: { minSec: 25, mustMove: ['lot', 'lot-sheep-0', 'lot-cattle-4', 'lot-clansman-6'] },
  },
  {
    id: 'quad', title: FIVE_TITLE, template: 'I', uiAct: 5,
    config: {
      mode: 'quad', hint: '拖动地图，向东、西、南、北各看一次',
      center: at('bethel', 0, 20), dist: 750, glow: at('bethel', 0, 10), glowR: 1080, dark: 0.6, litSec: 1.3,
      dirs: [
        { id: 'e', label: '东', from: -50, to: 80 },
        { id: 'w', label: '西', from: 140, to: 230 },
        { id: 's', label: '南', from: 80, to: 140 },
        { id: 'n', label: '北', from: 230, to: 310 },
      ],
      intro: { at: at('bethel', 0, 20), zoom: 0.12, sec: 1.6 },
      settle: { glide: { at: at('fiveWide'), zoom: 0.12, sec: 1.2 }, verses: [{ verse: 14, after: 0 }, { verse: 15, after: 5 }] },
      pan: { c: [0.5, 0.4], dx: 170, dy: 250 },
    },
    camera: { at: at('bethel', 0, 20), zoom: 0.17 },
    verses: [14, 15], hint: { start: '拖动地图，向东、西、南、北各看一次', done: '' },
    movers: cast('lotStop3', true), herds: lotHerd(4, true), trails: lotTrail(),
    autoplay: [
      { kind: 'drag', from: 'hotspot:pan-c', to: 'hotspot:pan-w', drop: true },
      { kind: 'drag', from: 'hotspot:pan-c', to: 'hotspot:pan-e', drop: true },
      { kind: 'drag', from: 'hotspot:pan-c', to: 'hotspot:pan-e', drop: true },
      { kind: 'drag', from: 'hotspot:pan-c', to: 'hotspot:pan-n', drop: true },
      { kind: 'drag', from: 'hotspot:pan-c', to: 'hotspot:pan-s', drop: true },
      { kind: 'drag', from: 'hotspot:pan-c', to: 'hotspot:pan-s', drop: true },
      { kind: 'wait', sec: 6 },
    ],
    check: { minSec: 5, mustMove: [] },
    cardFresh: false,
  },
  {
    id: 'dust', title: FIVE_TITLE, template: 'I', uiAct: 5, cardFresh: true,
    config: { mode: 'dust', dustSec: 4.2, verse: { verse: 16, after: 0.6 } },
    camera: { at: at('fiveWide'), zoom: 0.12, lock: true },
    verses: [16], hint: { start: '看着尘沙铺满', done: '' },
    movers: cast('lotStop3', true), herds: lotHerd(4, true), trails: lotTrail(),
    autoplay: [{ kind: 'wait', sec: 5 }],
    check: { minSec: 4.2, mustMove: [] },
  },
  {
    id: 'walk', title: FIVE_TITLE, template: 'A', uiAct: 5, cardFresh: true,
    config: {
      mover: 'abram', lines: [['lineNorth', 'bethel', 'hebronS'], ['lineWest', 'lineEast']],
      zoom: 0.4, speed: 0.8, autoSpeed: 1.5, revealSec: 3.4, verse: 17, dust: 1, unit: 30,
      hints: { auto: '亚伯兰走向虚线的起点……', lines: ['沿虚线拖动，亚伯兰由北向南纵走一遍', '再沿虚线拖动，由西向东横走一遍'] },
    },
    camera: { at: at('fiveWide'), zoom: 0.12, lock: true },
    verses: [17], hint: { start: '沿虚线走遍这地', done: '' },
    movers: cast('lotStop3', true), herds: lotHerd(4, true), trails: lotTrail(),
    autoplay: [{ kind: 'drag', from: 'hotspot:walk-from', to: 'hotspot:walk-to', drop: true, repeat: 400, advanceSec: 1 }],
    check: { minSec: 44, mustMove: ['abram'] },
  },
];

/** 整章都在的布景（相对站点的近景手绘，示意）：旧坛、亚伯兰的帐棚、橡树、所多玛城区、罗得一家的帐棚。 */
const SODOM: ReadonlyArray<readonly [PropSpec['sprite'], number, number, number]> = [
  ['mudbrick_market', -62, -20, 96], ['mudbrick_courtyard', 58, -14, 92], ['city_gatehouse', 0, 0, 120], ['mudbrick_homestead', -34, 40, 84],
  ['mudbrick_market', 40, 48, 90], ['mudbrick_courtyard', -96, 30, 86], ['mudbrick_homestead', 92, 36, 82],
];
const props: PropSpec[] = [
  { sprite: 'stone_altar', at: at('bethel', 6, -8), h: 70 },
  { sprite: 'nomad_tent_black', at: at('bethel', -188, 70), h: 122 },
  { sprite: 'shepherd_tent_side', at: at('bethel', -150, 128), h: 96, flip: true },
  { sprite: 'sacred_oak', at: at('hebron'), h: 150 },
  ...SODOM.map(([sprite, ox, oy, h]): PropSpec => ({ sprite, at: at('sodomCity'), ox, oy, h, spread: { x: 170, y: 130 } })),
  { sprite: 'bedouin_tent', attach: { mover: 'lot' }, ox: 58, oy: -4, h: 118 },
  { sprite: 'shepherd_tent_side', attach: { mover: 'lot' }, ox: 76, oy: 46, h: 96 },
];

const def: ChapterDef = {
  id: 13,
  book: 'gen',
  title: '让出与举目',
  verseRange: [8, 17],
  region: 'canaan',
  runtime: 'shell',
  page: { url: '/ch13.html', canvas: '#ch13-canvas', button: '#ch13-hint-btn', actParam: true },
  sites: [
    { id: 'bethel', from: 'MIDDLE_EAST_SITES' },
    { id: 'hebron', from: 'MIDDLE_EAST_SITES' },
    { id: 'sodom', from: 'MIDDLE_EAST_SITES' },
    { id: 'lotStop1', from: 'REGION_SITES' },
    { id: 'lotStop2', from: 'REGION_SITES' },
    { id: 'riverMid', from: 'REGION_SITES' },
    { id: 'seaWest', from: 'REGION_SITES' },
    { id: 'ai', nearSite: 'bethel', dx: 90, dy: 4, tag: '示意' },
    { id: 'abramHome', nearSite: 'bethel', dx: -90, dy: 80, tag: '示意' },
    { id: 'lotHome', nearSite: 'bethel', dx: 100, dy: 80, tag: '示意' },
    { id: 'lotStop3', nearSite: 'sodom', dx: 200, dy: -560, tag: '示意' },
    { id: 'sodomCity', nearSite: 'sodom', dx: 400, dy: -40, tag: '示意' },
    { id: 'fiveWide', nearSite: 'bethel', dx: 500, dy: 1500, tag: '示意' },
    { id: 'lineNorth', nearSite: 'bethel', dx: 0, dy: -900 },
    { id: 'hebronS', nearSite: 'hebron', dx: 0, dy: 40 },
    { id: 'lineWest', nearSite: 'bethel', dx: -1700, dy: 800 },
    { id: 'lineEast', nearSite: 'bethel', dx: 730, dy: 800 },
  ],
  props,
  labels: [
    { text: '伯特利', at: at('bethel'), oy: -84 },
    { text: '艾（示意）', at: at('ai'), oy: -84, minZoom: 0.62 },
    { text: '希伯仑 · 幔利橡树', at: at('hebron'), oy: 20 },
    { text: '所多玛（示意）', at: at('sodomCity'), oy: -150 },
    { text: '约但河', at: at('riverMid', 150, 0) },
    { text: '盐海', at: at('seaWest', -363, 0) },
  ],
  acts,
  ledger: [{ kind: 'road', at: { site: 'bethel' }, to: 'hebron', afterAct: 'walk' }],
};
export default def;
