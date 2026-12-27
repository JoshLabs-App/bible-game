/**
 * 开发假章（章号 0）：两幕，各用一个最小模板，只在开发和测试里存在，不进线上入口。
 * 用途：演示章数据长什么样；让统一的通关 / 乱点 / 朝向剧本骨架在外壳上真跑一遍；故意造错验红（docs/verification/flow-tests.md）。
 */
import type { ChapterDef, HerdSpec, MoverSpecies } from '../types';

/**
 * 物种画廊（SHELL-3a）：每个登记的物种在领头人身后站一格（6 列 × 6 行，领头人占中间一格），拖着领头人走 北 → 东 → 南 → 西 → 终点，
 * 全体各走四个方向，朝向检查（facing-all）与联系表截图（scripts/shell-species-sheet.mjs）都用它。新增物种时在这里加一项（audit-species 会查漏）。
 */
export const GALLERY_SPECIES: MoverSpecies[] = [
  'lot', 'clansman', 'sheep', 'cattle',
  'citizen_woman', 'citizen_mid', 'citizen_old', 'citizen_youth', 'child', 'villager',
  'egypt_servant', 'elder_servant', 'egypt_man', 'egypt_woman', 'egypt_child',
  'isaac_adult', 'isaac_boy', 'jacob_adult', 'esau', 'benjamin', 'ephraim', 'hagar', 'ahuzzath', 'adam', 'eve',
  'lamb', 'donkey', 'donkey_loaded', 'camel', 'camel_loaded', 'deer',
];
const GALLERY_COLS = 6, GALLERY_STEP_X = 76, GALLERY_STEP_Y = 66, LEADER_SLOT = 14; // 第 3 列第 3 行
const galleryMembers: HerdSpec['members'] = GALLERY_SPECIES.map((species, i) => {
  const slot = i >= LEADER_SLOT ? i + 1 : i;
  return { species, ox: ((slot % GALLERY_COLS) - 2) * GALLERY_STEP_X, oy: (Math.floor(slot / GALLERY_COLS) - 2) * GALLERY_STEP_Y, delay: 0.1 };
});


const def: ChapterDef = {
  id: 0,
  book: 'gen',
  title: '开发假章',
  verseRange: [1, 3],
  region: 'dev',
  dev: true,
  runtime: 'shell',
  devVerses: { 1: '〔开发占位〕第 1 节：点亮三处。', 2: '〔开发占位〕第 2 节：带队走到终点。', 3: '〔开发占位〕第 3 节：物种画廊。' },
  placeholders: [{ id: 'dev-gallery', note: '物种画廊只在开发服里有，用来给每个登记的物种四个方向各走一遍' }],
  sites: [
    { id: 'a', nearSite: 'origin', dx: -90, dy: -70 },
    { id: 'b', nearSite: 'origin', dx: 80, dy: -40 },
    { id: 'c', nearSite: 'origin', dx: -10, dy: 90 },
    { id: 'start', nearSite: 'origin', dx: -160, dy: 40 },
    { id: 'goal', nearSite: 'origin', dx: 160, dy: -30, tag: '示意' },
    // 带路的折线：向北、向东、向南、向西，再斜上到终点——把四个方向与斜向都走到，朝向检查才有东西可查
    { id: 'n', nearSite: 'origin', dx: -160, dy: -160 },
    { id: 'e', nearSite: 'origin', dx: 40, dy: -160 },
    { id: 's', nearSite: 'origin', dx: 40, dy: 120 },
    { id: 'w', nearSite: 'origin', dx: -60, dy: 120 },
  ],
  acts: [
    {
      id: 'tap',
      title: '点亮三处',
      template: 'dev-tap',
      config: { points: [{ site: 'a' }, { site: 'b' }, { site: 'c' }] },
      camera: { at: { site: 'origin' }, zoom: 1 },
      verses: [1],
      hint: { start: '点亮三处光点', done: '三处都亮了' },
      movers: [{ id: 'grazer', species: 'sheep', at: { site: 'origin', dx: 20, dy: 20 } }],
      autoplay: [{ kind: 'tap', at: 'hotspot:t0' }, { kind: 'tap', at: 'hotspot:t1' }, { kind: 'tap', at: 'hotspot:t2' }],
      check: { minSec: 0.5, mustMove: [] },
    },
    {
      id: 'walk',
      title: '带队走到终点',
      template: 'dev-walk',
      config: { walker: 'walker', goal: { site: 'goal' }, goalRadius: 30 },
      camera: { at: { site: 'origin' }, zoom: 1 },
      verses: [2],
      hint: { start: '按住领头的人，拖到终点圈里' },
      movers: [{ id: 'walker', species: 'patriarch', at: { site: 'start' }, faceToward: 'goal' }],
      herds: [{
        id: 'flock', leader: 'walker',
        members: [
          { species: 'sheep', ox: -30, oy: 26, delay: 0.2 },
          { species: 'sheep', ox: -60, oy: 40, delay: 0.5 },
          { species: 'cattle', ox: -90, oy: 24, delay: 0.35 },
        ],
      }],
      autoplay: [{ kind: 'drag', from: 'mover:walker', via: ['site:n', 'site:e', 'site:s', 'site:w'], dwellSec: 1.2, to: 'site:goal' }],
      check: { minSec: 6, mustMove: ['walker', 'flock-sheep-0', 'flock-sheep-1', 'flock-cattle-2'] },
    },
    {
      id: 'gallery',
      title: '物种画廊',
      template: 'dev-walk',
      config: { walker: 'walker', goal: { site: 'goal' }, goalRadius: 30 },
      camera: { at: { site: 'origin' }, zoom: 0.6 },
      verses: [3],
      hint: { start: '拖着领头的人走一圈，每个物种走四个方向' },
      movers: [{ id: 'walker', species: 'patriarch', at: { site: 'start' }, faceToward: 'goal' }],
      herds: [{ id: 'gal', leader: 'walker', members: galleryMembers }],
      autoplay: [{ kind: 'drag', from: 'mover:walker', via: ['site:n', 'site:e', 'site:s', 'site:w'], dwellSec: 1.2, to: 'site:goal' }],
      check: { minSec: 6, mustMove: ['walker', ...GALLERY_SPECIES.map((sp, i) => `gal-${sp}-${i}`)] },
    },
  ],
  ledger: [
    { kind: 'pillar', at: { site: 'a' }, afterAct: 'tap' },
    { kind: 'road', at: { site: 'start' }, to: 'goal', afterAct: 'walk', tag: '示意' },
    // SHELL-3a 新增的台账种类各留一条（带名字），让 full-all 的章末台账检查与读写都走过新种类
    { kind: 'heap', at: { site: 'b' }, afterAct: 'gallery', name: '石堆' },
    { kind: 'tent', at: { site: 'c' }, afterAct: 'gallery' },
  ],
};
export default def;
