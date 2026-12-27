/**
 * 开发假章 94：模板 D「选择与让出」的每一种配置变体各一幕（只在开发和测试里存在，不进线上入口）。
 * 让 shell-all 的 facing-all / chaos-all / full-all 能覆盖模板 D 的每个分支；每幕都写了 autoplay。
 *  幕 give   让出（mode: give）——第 13 章幕 3 的最小写法
 *  幕 hold   按住（分段、每段重按、松手退回）+ 点一下 + 摸一下就到边的东西（decoy）
 *  幕 lead   带着走（松手走回、布条、路带、墙、牧群跟着）+ 松手自己走完（go）
 *  幕 tap    点一下派人走（分组不分先后、牧群跟着）+ 等
 *  幕 carry  扛着拖，只能摸到边（reach：先拖到三成回弹，再一点也拖不动）
 *  幕 rings  不分先后的两个带着走 + 各自的墙（拖错了环被拦在边上）
 *  幕 limit  按住自己想忍住（drive：按着慢、松手更快崩开）+ 派人走（hold.send）+ 只能走到几成（stopAt，走不下去）
 * 经文是开发占位（devVerses），不是真经文。
 */
import type { ActDef, At, ChapterDef, MoverSpec } from '../types';

const at = (site: string, dx = 0, dy = 0): At => ({ site, dx, dy });
const near = (id: string, dx: number, dy: number) => ({ id, nearSite: 'origin', dx, dy });
const cam = { at: at('origin'), zoom: 1, lock: true };
const man = (id: string, site: string, extra: Partial<MoverSpec> = {}): MoverSpec => ({ id, species: 'patriarch', at: at(site), faceVec: [0, 1], ...extra });

const acts: ActDef[] = [
  {
    id: 'give', title: '让出', template: 'D',
    config: {
      giver: 'giver', receiver: 'receiver', homeUp: 100, label: '先挑', givenLabel: '已交出',
      beats: [{ verse: 1, after: 0 }, { verse: 2, after: 1.5 }], doneAfter: 4,
      hints: { idle: '按住头上的金环，拖给他', heavy: '越拖越沉，别松手', onTarget: '按住别松手，它正慢慢过去' },
    },
    camera: cam, verses: [1, 2], hint: { start: '按住头上的金环，拖给他' },
    movers: [man('giver', 'g1', { ring: 'gold' }), { id: 'receiver', species: 'lot', at: at('g2'), faceVec: [-1, 0], ring: 'ember' }],
    autoplay: [{ kind: 'drag', from: 'hotspot:marker', to: 'hotspot:receiver' }],
    check: { minSec: 5, mustMove: [] },
  },
  {
    id: 'hold', title: '按住与摸到边', template: 'D',
    config: {
      mode: 'steps',
      steps: [
        { id: 'h1', kind: 'hold', at: { mover: 'speaker' }, segments: [{ sec: 1.2, reveal: [{ verse: 3 }] }, { sec: 1.2, reveal: [{ verse: 4 }] }], separate: true, decay: 0.5, hint: '按住他，把话说完（分两次）', pause: 0.5 },
        { id: 'h2', kind: 'tap', at: { at: at('door') }, hint: '点一下门', close: [{ verse: 5 }] },
      ],
      decoys: [{ id: 'curtain', at: { at: at('curtain') }, verse: 3 }, { id: 'pullspeaker', at: { mover: 'speaker' }, pull: { stop: 45 }, verse: 3 }],
      doneAfter: 0.8, hints: { idle: '按住他' },
    },
    camera: cam, verses: [3, 4, 5], hint: { start: '按住他' },
    movers: [man('speaker', 'sp')],
    autoplay: [{ kind: 'hold', at: 'hotspot:h1', sec: 1.6 }, { kind: 'hold', at: 'hotspot:h1', sec: 1.6 }, { kind: 'tap', at: 'hotspot:h2' }],
    check: { minSec: 3.3, mustMove: [] },
  },
  {
    id: 'lead', title: '带着走', template: 'D',
    config: {
      mode: 'steps',
      steps: [
        {
          id: 'l1', kind: 'lead', who: 'adam', to: { at: at('clearing') }, radius: 24, onRelease: 'back', corridor: 70,
          pace: [[0, 0.9], [0.7, 0.9], [1, 0.45]], strap: { toward: { at: at('hook') }, snapAt: 0.5 },
          hint: '按住他，拖到空地上；松手他会走回去', open: [{ verse: 6 }], edgeVerse: 6, pause: 0.5,
        },
        { id: 'l2', kind: 'lead', who: 'adam', to: { at: at('gate') }, radius: 24, onRelease: 'go', commit: 0.25, hint: '再拖他去门口', close: [{ verse: 7 }, { verse: 8, after: 0.6 }] },
      ],
      walls: [{ at: { at: at('pond') }, r: 40, show: true, verse: 6 }],
      doneAfter: 1, hints: { idle: '按住他，拖到空地上' },
    },
    camera: cam, verses: [6, 7, 8], hint: { start: '按住他，拖到空地上' },
    movers: [man('adam', 'treeA', { ring: 'gold' })],
    herds: [{ id: 'flock', leader: 'adam', members: [{ species: 'sheep', ox: -30, oy: 26, delay: 0.2 }, { species: 'sheep', ox: -60, oy: 40, delay: 0.5 }] }],
    autoplay: [
      { kind: 'drag', from: 'hotspot:l1', via: ['site:clearing'], dwellSec: 7, to: 'mover:adam', drop: true },
      { kind: 'drag', from: 'hotspot:l2', via: ['site:gate'], dwellSec: 1.2, to: 'mover:adam', drop: true, advanceSec: 8 },
    ],
    check: { minSec: 5, mustMove: ['adam', 'flock-sheep-0', 'flock-sheep-1'] },
  },
  {
    id: 'tap', title: '点一下派人走', template: 'D',
    config: {
      mode: 'steps',
      steps: [
        { id: 't_door', kind: 'tap', at: { at: at('door2') }, drag: { to: { mover: 'maid' }, radius: 40, stuck: { tries: 3, verse: 9 } }, send: [{ who: 'maid', to: { at: at('door2') } }], hint: '从门拖一道线到她那里，她会自己走过来', open: [{ verse: 9 }] },
        { id: 't_pen1', kind: 'tap', group: 'pens', at: { at: at('pen1') }, send: [{ who: 'shepherd', to: { at: at('camp') } }], hint: '点羊圈、牛圈，不分先后' },
        { id: 't_pen2', kind: 'tap', group: 'pens', at: { at: at('pen2') }, send: [{ who: 'cowherd', to: { at: at('camp') } }], hint: '点羊圈、牛圈，不分先后' },
        { id: 't_wait', kind: 'wait', sec: 1, hint: '看着他们走完', close: [{ verse: 10 }] },
      ],
      doneAfter: 0.8, hints: { idle: '点一下门' },
    },
    camera: cam, verses: [9, 10], hint: { start: '点一下门' },
    movers: [
      { id: 'maid', species: 'lot', at: at('tent'), faceVec: [0, 1] },
      { id: 'shepherd', species: 'clansman', at: at('pen1', 0, 30), faceVec: [0, 1] },
      { id: 'cowherd', species: 'clansman', at: at('pen2', 0, 30), faceVec: [0, 1] },
    ],
    herds: [
      { id: 'flockA', leader: 'shepherd', members: [{ species: 'sheep', ox: -26, oy: 22, delay: 0.2 }, { species: 'sheep', ox: -52, oy: 34, delay: 0.4 }] },
      { id: 'herdB', leader: 'cowherd', members: [{ species: 'cattle', ox: 30, oy: 26, delay: 0.3 }] },
    ],
    autoplay: [
      { kind: 'drag', from: 'hotspot:t_door', to: 'mover:maid', drop: true }, { kind: 'wait', sec: 5 },
      { kind: 'tap', at: 'hotspot:t_pen1' }, { kind: 'tap', at: 'hotspot:t_pen2' }, { kind: 'wait', sec: 12 },
    ],
    check: { minSec: 5, mustMove: ['maid', 'shepherd', 'cowherd', 'flockA-sheep-0', 'flockA-sheep-1', 'herdB-cattle-0'] },
  },
  {
    id: 'carry', title: '扛着拖，只能摸到边', template: 'D',
    config: {
      mode: 'steps',
      steps: [{
        id: 'c1', kind: 'carry', from: { mover: 'joseph' }, to: { mover: 'jacob' }, label: '手', reach: [0.33, 0], idleDone: 12,
        hint: '按住头上的手，拖向他', onGrab: [{ verse: 11 }], edgeVerse: 12, hints: { heavy: '越拖越沉', onTarget: '按住别松手' },
      }],
      doneAfter: 1, hints: { idle: '按住头上的手，拖向他' },
    },
    camera: cam, verses: [11, 12], hint: { start: '按住头上的手，拖向他' },
    movers: [man('joseph', 'jo'), { id: 'jacob', species: 'lot', at: at('ja'), faceVec: [-1, 0] }],
    autoplay: [{ kind: 'drag', from: 'hotspot:c1', via: ['site:ja'], dwellSec: 1.5, to: 'mover:jacob', drop: true, repeat: 3, advanceSec: 1.5 }],
    check: { minSec: 4, mustMove: [] },
  },
  {
    id: 'rings', title: '不分先后，各进各的环', template: 'D',
    config: {
      mode: 'steps',
      steps: [
        { id: 'r0', kind: 'wait', sec: 1, open: [{ verse: 13 }], hint: '看着他们站好' },
        { id: 'ka', kind: 'lead', group: 'rings', who: 'ka', to: { at: at('ringA') }, radius: 20, hint: '把两个人各领进自己的环' },
        { id: 'kb', kind: 'lead', group: 'rings', who: 'kb', to: { at: at('ringB') }, radius: 20, hint: '把两个人各领进自己的环' },
        { id: 'r9', kind: 'wait', sec: 1, close: [{ verse: 14 }] },
      ],
      walls: [{ at: { at: at('ringB') }, r: 45, show: true, verse: 13, for: ['ka'] }, { at: { at: at('ringA') }, r: 45, show: true, verse: 13, for: ['kb'] }],
      doneAfter: 0.8, hints: { idle: '把两个人各领进自己的环' },
    },
    camera: cam, verses: [13, 14], hint: { start: '把两个人各领进自己的环' },
    movers: [{ id: 'ka', species: 'clansman', at: at('ka0'), faceVec: [0, 1] }, { id: 'kb', species: 'clansman', at: at('kb0'), faceVec: [0, 1] }],
    autoplay: [
      { kind: 'wait', sec: 1.5 },
      { kind: 'drag', from: 'hotspot:ka', via: ['site:ringA'], dwellSec: 5, to: 'mover:ka', drop: true },
      { kind: 'drag', from: 'hotspot:kb', via: ['site:ringB'], dwellSec: 5, to: 'mover:kb', drop: true },
      { kind: 'wait', sec: 3 },
    ],
    check: { minSec: 5, mustMove: ['ka', 'kb'] },
  },
  {
    id: 'limit', title: '憋不住与走不下去', template: 'D',
    config: {
      mode: 'steps',
      steps: [
        { id: 'k1', kind: 'hold', at: { mover: 'selfm' }, segments: [{ sec: 3 }], drive: { pressing: 1, released: 1.8 }, send: [{ who: 'friend', to: { mover: 'selfm' }, radius: 40 }], hint: '按住自己，想忍住', open: [{ verse: 15 }], close: [{ verse: 16 }], pause: 0.4 },
        { id: 'k2', kind: 'lead', who: 'walker', to: { at: at('far') }, radius: 20, stopAt: 0.4, onRelease: 'stay', hint: '往前走', edgeVerse: 17 },
      ],
      doneAfter: 1.5, hints: { idle: '按住自己，想忍住' },
    },
    camera: cam, verses: [15, 16, 17], hint: { start: '按住自己，想忍住' },
    movers: [man('selfm', 'selfS'), { id: 'friend', species: 'clansman', at: at('friendS'), faceVec: [0, 1] }, { id: 'walker', species: 'lot', at: at('walkS'), faceVec: [0, -1] }],
    autoplay: [
      { kind: 'hold', at: 'hotspot:k1', sec: 1.2 }, { kind: 'wait', sec: 2.5 },
      { kind: 'drag', from: 'hotspot:k2', via: ['site:far'], dwellSec: 2.5, to: 'mover:walker', drop: true },
      { kind: 'wait', sec: 2 },
    ],
    check: { minSec: 4, mustMove: ['friend', 'walker'] },
  },
];

const def: ChapterDef = {
  id: 94,
  book: 'gen',
  title: '开发假章（模板 D）',
  verseRange: [1, 17],
  region: 'dev',
  dev: true,
  runtime: 'shell',
  devVerses: Object.fromEntries(Array.from({ length: 17 }, (_, i) => [i + 1, `〔开发占位〕第 ${i + 1} 节。`])),
  sites: [
    near('g1', -100, 20), near('g2', 100, 20),
    near('sp', 0, 20), near('door', 70, -130), near('curtain', -100, -120),
    near('treeA', -120, 90), near('clearing', 80, 20), near('gate', 0, -150), near('hook', -150, -20), near('pond', -10, 120),
    near('door2', -100, -100), near('tent', 90, -110), near('pen1', -100, 40), near('pen2', 100, 40), near('camp', 0, 130),
    near('jo', -100, 30), near('ja', 100, 30),
    near('selfS', 0, 40), near('friendS', -110, -60), near('walkS', 0, 120), near('far', 0, -140),
    near('ringA', -90, -80), near('ringB', 90, -80), near('ka0', -90, 90), near('kb0', 90, 90),
  ],
  acts,
  ledger: [{ kind: 'road', at: at('g1'), to: 'g2', afterAct: 'rings', tag: '示意' }],
};
export default def;
