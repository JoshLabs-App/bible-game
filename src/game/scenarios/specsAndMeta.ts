import {
  Building,
  BuildingKind,
  Landmark,
  ResourceNode,
  Resources,
  ScenarioMeta,
  TileTerrain,
  Unit,
} from '../../types';

export interface BuildingSpec {
  kind: BuildingKind;
  name: string;
  hotkey: string;
  size: number;
  maxHp: number;
  buildTime: number; // 秒（单人基准）
  cost: Partial<Resources>;
  popBonus?: number;
  desc: string;
  bibleNote: string;
}

export const BUILDING_SPECS: Record<BuildingKind, BuildingSpec> = {
  main_tent: {
    kind: 'main_tent',
    name: '族长大帐',
    hotkey: 'H',
    size: 3,
    maxHp: 650,
    buildTime: 25,
    cost: { wood: 120, stone: 40 },
    popBonus: 8,
    desc: '家族核心营地，可招募家丁并存放全部采集物资。',
    bibleNote: '创 18:1 亚伯拉罕坐在帐棚门口',
  },
  tent: {
    kind: 'tent',
    name: '游牧黑帐棚',
    hotkey: '1',
    size: 2,
    maxHp: 220,
    buildTime: 8,
    cost: { wood: 30 },
    popBonus: 6,
    desc: '用黑山羊绒织成的游牧帐棚，提供 +6 家族人口上限。',
    bibleNote: '创 12:8 支搭帐棚，寄居应许之地',
  },
  altar: {
    kind: 'altar',
    name: '原石祭坛',
    hotkey: '2',
    size: 2,
    maxHp: 300,
    buildTime: 10,
    cost: { stone: 40 },
    desc: '以未经铁器凿打的原石筑坛，点亮大范围视野并持续增长信心见证。',
    bibleNote: '创 12:7 为向他显现的耶和华筑了一座坛',
  },
  well: {
    kind: 'well',
    name: '活水深井',
    hotkey: '3',
    size: 2,
    maxHp: 280,
    buildTime: 10,
    cost: { wood: 25, stone: 25 },
    desc: '开凿活水泉源，使周边 7 格内所有麦田收获效率提升 40%。',
    bibleNote: '创 26:19 仆人在谷中挖井，得了一口活水井',
  },
  farm: {
    kind: 'farm',
    name: '丰收麦田',
    hotkey: '4',
    size: 2,
    maxHp: 180,
    buildTime: 7,
    cost: { wood: 35 },
    desc: '开垦肥沃田垄种植大麦小麦，指派家丁耕作可持续收获粮草。',
    bibleNote: '创 26:12 在那地耕种，那一年有百倍的收成',
  },
  granary: {
    kind: 'granary',
    name: '王室粮仓',
    hotkey: '5',
    size: 2,
    maxHp: 360,
    buildTime: 11,
    cost: { wood: 40, stone: 25 },
    desc: '全资源就近缴存点，减少家丁往返路途，并提升粮食储备能力。',
    bibleNote: '创 41:48 聚敛七个丰年一切粮食积存在各城里',
  },
  barracks: {
    kind: 'barracks',
    name: '壮丁营帐',
    hotkey: '6',
    size: 3,
    maxHp: 420,
    buildTime: 12,
    cost: { wood: 55, stone: 20 },
    desc: '整备青铜盾矛，召集家里生养的精练壮丁护卫亲族与营救被掳者。',
    bibleNote: '创 14:14 率领他家里生养的精练壮丁三百一十八人',
  },
  ark: {
    kind: 'ark',
    name: '挪亚方舟',
    hotkey: '7',
    size: 4,
    maxHp: 1500,
    buildTime: 26,
    cost: { wood: 140, food: 60 },
    desc: '长三百肘、分上中下三层的歌斐木救赎巨舟，里外抹上防水松香。',
    bibleNote: '创 6:14–16 你要用歌斐木造一只方舟，分上中下三层',
  },
};

export const SCENARIO_METAS: ScenarioMeta[] = [
  {
    id: 'noah_ark',
    actLabel: '第一幕 · 太古洪峰纪元',
    chapters: '创世记 第 6 – 9 章',
    title: '歌斐之木与彩虹圣约',
    subtitle: '砍伐歌斐柏木分三阶段建造巨型方舟，吹角招聚成对百兽登舟，在洪峰退去后筑坛迎来云中彩虹之约。',
    patriarchName: '义人挪亚',
    patriarchSkillName: '百兽鸣号',
    patriarchSkillDesc: '吹响号角激励工匠提速 40%，并召唤视野内成对洁净活物自动聚向方舟。',
    keyVerseRef: '创世记 6:14, 22',
    keyVerseText: '你要用歌斐木造一只方舟，分一间一间地造，里外抹上松香。……凡神所吩咐他的，他都照样行了。',
    gameplayTags: ['奇观建造', '百兽集结', '洪水漫灌特效', '彩虹立约'],
    estimatedMinutes: '6–8 分钟',
  },
  {
    id: 'abram_canaan',
    actLabel: '第二幕 · 列祖游牧纪元',
    chapters: '创世记 第 12 – 14 章',
    title: '应许之地与夜袭救罗得',
    subtitle: '随亚伯兰踏入迦南迷雾，在摩利橡树与伯特利筑起原石祭坛，谦让罗得选择平原，率精练壮丁奇袭救回亲人！',
    patriarchName: '信心之父亚伯兰',
    patriarchSkillName: '筑坛远眺',
    patriarchSkillDesc: '举目向东西南北观看，驱散大片旷野迷雾，并令全军士气与移速提升 35%。',
    keyVerseRef: '创世记 12:1, 7',
    keyVerseText: '耶和华对亚伯兰说：“你要离开本地、本族、父家，往我所要指示你的地去。”……亚伯兰就在那里为向他显现的耶和华筑了一座坛。',
    gameplayTags: ['迷雾开拓', '圣所筑坛', '让地圣约抉择', '318精丁夜袭'],
    estimatedMinutes: '8–10 分钟',
  },
  {
    id: 'joseph_egypt',
    actLabel: '第三幕 · 经世宰辅纪元',
    chapters: '创世记 第 41 – 50 章',
    title: '丰荒十四年与歌珊团聚',
    subtitle: '辅佐约瑟在尼罗河畔把握七丰年开垦麦田、广建王室粮仓，熬过七荒年开仓赈灾，与众兄长相认并迎雅各入歌珊地！',
    patriarchName: '埃及宰相约瑟',
    patriarchSkillName: '通达治理',
    patriarchSkillDesc: '颁布王室储粮政令，使全图麦田收割与建造效率在 20 秒内激增 50%。',
    keyVerseRef: '创世记 45:7–8; 50:20',
    keyVerseText: '神差我在你们以先来，为要给你们存留余种在世上，又要大施拯救，保全你们的生命。……神的意思原是好的！',
    gameplayTags: ['尼罗河屯田', '王室粮仓网', '荒年赈灾', '弟兄相认终章'],
    estimatedMinutes: '8–10 分钟',
  },
];

export interface GeneratedScenarioData {
  mapSize: number;
  terrains: TileTerrain[][];
  nodes: ResourceNode[];
  buildings: Building[];
  units: Unit[];
  landmarks: Landmark[];
  initialResources: Resources;
  startCamGrid: { gx: number; gy: number };
}

let nextEntitySeq = 1;
export function resetScenarioEntitySeq(): void {
  nextEntitySeq = 1;
}

export function genId(prefix: string): string {
  return `${prefix}_${nextEntitySeq++}`;
}

export interface ScenarioCanvas {
  mapSize: number;
  terrains: TileTerrain[][];
  nodes: ResourceNode[];
  buildings: Building[];
  units: Unit[];
  landmarks: Landmark[];
  isAreaClear: (gx: number, gy: number, pad?: number) => boolean;
}

export function createScenarioCanvas(mapSize = 42): ScenarioCanvas {
  const terrains: TileTerrain[][] = Array.from({ length: mapSize }, () =>
    Array.from({ length: mapSize }, () => 'grass' as TileTerrain)
  );
  const nodes: ResourceNode[] = [];
  const buildings: Building[] = [];
  const units: Unit[] = [];
  const landmarks: Landmark[] = [];

  const isAreaClear = (gx: number, gy: number, pad = 2): boolean => {
    for (const b of buildings) {
      if (
        gx >= b.gx - pad &&
        gx < b.gx + b.size + pad &&
        gy >= b.gy - pad &&
        gy < b.gy + b.size + pad
      ) {
        return false;
      }
    }
    for (const lm of landmarks) {
      if (Math.hypot(gx - lm.gx, gy - lm.gy) < pad + 2) return false;
    }
    for (const n of nodes) {
      if (n.gx === gx && n.gy === gy) return false;
    }
    return true;
  };

  return { mapSize, terrains, nodes, buildings, units, landmarks, isAreaClear };
}

export function makeUnit(
  kind: Unit['kind'],
  name: string,
  x: number,
  y: number,
  faction: Unit['faction'],
  title?: string
): Unit {
  const stats: Record<
    Unit['kind'],
    { hp: number; speed: number; atk: number; range: number; vision: number }
  > = {
    moses: { hp: 240, speed: 3.6, atk: 14, range: 1.5, vision: 10 },
    holy_fire: { hp: 999, speed: 4.8, atk: 0, range: 0, vision: 12 },
    patriarch: { hp: 220, speed: 3.4, atk: 16, range: 1.5, vision: 8 },
    villager: { hp: 75, speed: 2.9, atk: 5, range: 1.3, vision: 6 },
    retainer: { hp: 135, speed: 3.3, atk: 18, range: 1.5, vision: 7 },
    sheep: { hp: 50, speed: 2.2, atk: 0, range: 0, vision: 3 },
    ark_pair: { hp: 90, speed: 2.5, atk: 0, range: 0, vision: 3 },
    raider: { hp: 95, speed: 2.7, atk: 10, range: 1.4, vision: 5 },
    captive_lot: { hp: 120, speed: 2.8, atk: 0, range: 0, vision: 5 },
  };
  const s = stats[kind];
  return {
    id: genId('u'),
    kind,
    name,
    title,
    faction,
    x,
    y,
    hp: s.hp,
    maxHp: s.hp,
    speed: s.speed,
    attack: s.atk,
    attackRange: s.range,
    attackCooldown: 0,
    vision: s.vision,
    path: [],
    task: { type: 'idle' },
    carryType: null,
    carryAmount: 0,
    carryCap: 15,
    workProgress: 0,
    animTime: Math.random() * 6.28,
    facing: 0,
  };
}
