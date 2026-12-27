import { Unit } from '../../types';
import {
  createScenarioCanvas,
  GeneratedScenarioData,
  genId,
  makeUnit,
} from './specsAndMeta';

export function buildNoahArkScenario(): GeneratedScenarioData {
  const { mapSize, terrains, nodes, buildings, units, landmarks, isAreaClear } =
    createScenarioCanvas(42);

  // 第一幕：苍翠古林地、环绕水系、中央亚拉腊前麓造舟高地
  for (let y = 0; y < mapSize; y++) {
    for (let x = 0; x < mapSize; x++) {
      const distCenter = Math.hypot(x - 20, y - 20);
      if (x + y > 68 || x < 3 || y < 3 || (x > 35 && y > 26)) {
        terrains[y][x] = 'water';
      } else if (x + y > 65 || x === 3 || y === 3) {
        terrains[y][x] = 'shallows';
      } else if (distCenter < 8) {
        terrains[y][x] = 'fertile';
      } else if (x > 26 && y < 12) {
        terrains[y][x] = 'rock';
      } else {
        terrains[y][x] = 'grass';
      }
    }
  }

  // 挪亚主帐
  buildings.push({
    id: genId('b'),
    kind: 'main_tent',
    name: '挪亚家族营帐',
    faction: 'player',
    gx: 16,
    gy: 18,
    size: 3,
    hp: 650,
    maxHp: 650,
    progress: 100,
    completed: true,
    trainQueue: [],
    rallyX: 19.5,
    rallyY: 21.5,
  });

  landmarks.push({
    id: 'lm_ark_plateau',
    name: '歌斐造舟高地',
    hebrewNote: '创 6:14 方舟建造台地',
    gx: 22,
    gy: 18,
    radius: 5,
    discovered: true,
    verseRef: '创世记 6:14–16',
    verseText: '你要用歌斐木造一只方舟，分一间一间地造，里外抹上松香。方舟要分上、中、下三层。',
    visualKind: 'ark_site',
  });

  landmarks.push({
    id: 'lm_ararat_rock',
    name: '亚拉腊山麓石台',
    hebrewNote: '创 8:4, 20 出舟筑坛之地',
    gx: 28,
    gy: 10,
    radius: 4,
    discovered: false,
    verseRef: '创世记 8:20',
    verseText: '挪亚为耶和华筑了一座坛，拿各类洁净的牲畜、飞鸟献在坛上为燔祭。',
    visualKind: 'bethel_hill',
  });

  // 挪亚英雄 + 5名家人工匠（闪、含、雅弗与家眷）
  units.push(makeUnit('patriarch', '挪亚', 19.5, 21.5, 'player', '义人族长'));
  const familyNames = ['长子闪', '次子含', '幼子雅弗', '巧匠家人', '勤勉家人'];
  familyNames.forEach((nm, idx) => {
    units.push(makeUnit('villager', nm, 15.5 + idx * 1.1, 22.0, 'player'));
  });

  // 丰茂歌斐木森林簇
  const forestClusters = [
    [11, 14],
    [12, 24],
    [25, 25],
    [18, 11],
    [29, 18],
    [9, 20],
  ];
  for (const [cx, cy] of forestClusters) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const gx = cx + dx;
        const gy = cy + dy;
        if (gx < 5 || gy < 5 || gx >= 36 || gy >= 36) continue;
        if ((gx * 13 + gy * 7) % 3 === 0) continue;
        if (terrains[gy][gx] === 'water' || !isAreaClear(gx, gy, 2)) continue;
        nodes.push({
          id: genId('node'),
          kind: 'gopher_tree',
          gx,
          gy,
          amount: 90,
          maxAmount: 90,
          resourceType: 'wood',
          shakeTimer: 0,
        });
      }
    }
  }

  // 石矿与野无花果丛
  const stones = [
    [26, 11],
    [27, 11],
    [26, 12],
    [13, 17],
    [14, 17],
  ];
  for (const [gx, gy] of stones) {
    if (isAreaClear(gx, gy, 1)) {
      nodes.push({
        id: genId('node'),
        kind: 'stone_outcrop',
        gx,
        gy,
        amount: 120,
        maxAmount: 120,
        resourceType: 'stone',
        shakeTimer: 0,
      });
    }
  }

  const berries = [
    [15, 24],
    [16, 24],
    [22, 23],
    [23, 23],
  ];
  for (const [gx, gy] of berries) {
    if (isAreaClear(gx, gy, 1)) {
      nodes.push({
        id: genId('node'),
        kind: 'berry_bush',
        gx,
        gy,
        amount: 110,
        maxAmount: 110,
        resourceType: 'food',
        shakeTimer: 0,
      });
    }
  }

  // 4对洁净与各样成对活物散落四周林间等待招聚
  const pairDefs: Array<{ name: string; x: number; y: number; sp: Unit['animalSpecies'] }> = [
    { name: '成对洁净绵羊', x: 13.5, y: 12.5, sp: 'sheep_pair' },
    { name: '成对森林梅花鹿', x: 28.5, y: 22.5, sp: 'deer' },
    { name: '成对旷野金狮', x: 11.5, y: 28.5, sp: 'lion' },
    { name: '成对洁白鸽群', x: 24.5, y: 13.5, sp: 'dove' },
  ];
  for (const pd of pairDefs) {
    const pairUnit = makeUnit('ark_pair', pd.name, pd.x, pd.y, 'neutral');
    pairUnit.animalSpecies = pd.sp;
    units.push(pairUnit);
  }

  return {
    mapSize,
    terrains,
    nodes,
    buildings,
    units,
    landmarks,
    initialResources: { wood: 110, food: 120, stone: 35, faith: 20 },
    startCamGrid: { gx: 19, gy: 19 },
  };
}

export function buildAbramCanaanScenario(): GeneratedScenarioData {
  const { mapSize, terrains, nodes, buildings, units, landmarks, isAreaClear } =
    createScenarioCanvas(42);

  // 第二幕：迦南应许之地（连片有机自然地貌：约旦河谷肥沃草甸、中部橄榄绿高地、西南内盖夫旷野沙丘、东北但城岩山）
  for (let y = 0; y < mapSize; y++) {
    for (let x = 0; x < mapSize; x++) {
      const riverX = 27 + Math.sin(y * 0.2) * 2;
      const bioNoise = Math.sin(x * 0.24) * Math.cos(y * 0.22) + Math.sin((x + y) * 0.14) * 0.5;
      if (Math.abs(x - riverX) < 1.5 && y > 10) {
        terrains[y][x] = y >= 18 && y <= 21 ? 'shallows' : 'water';
      } else if (x > 29 && y > 20) {
        // 约旦河东滋润平原（创 13:10 如同耶和华的园子）
        terrains[y][x] = 'fertile';
      } else if (Math.abs(x - riverX) < 4.2 && y > 10) {
        terrains[y][x] = 'fertile';
      } else if (x > 30 && y < 12) {
        terrains[y][x] = 'rock';
      } else if ((x < 12 && y > 24) || bioNoise > 0.62) {
        // 自然连片的迦南干旱旷野沙丘带
        terrains[y][x] = 'sand';
      } else {
        terrains[y][x] = 'grass';
      }
    }
  }

  // 亚伯兰初始大帐（刚入迦南北部）
  buildings.push({
    id: genId('b'),
    kind: 'main_tent',
    name: '亚伯兰族长大帐',
    faction: 'player',
    gx: 8,
    gy: 9,
    size: 3,
    hp: 650,
    maxHp: 650,
    progress: 100,
    completed: true,
    trainQueue: [],
    rallyX: 11.5,
    rallyY: 12.5,
  });

  landmarks.push(
    {
      id: 'lm_moreh',
      name: '示剑 · 摩利橡树',
      hebrewNote: '创 12:6–7 耶和华首次显现赐地处',
      gx: 15,
      gy: 16,
      radius: 4.5,
      discovered: false,
      verseRef: '创世记 12:7',
      verseText: '耶和华向亚伯兰显现，说：“我要把这地赐给你的后裔。”亚伯兰就在那里为向他显现的耶和华筑了一座坛。',
      visualKind: 'sacred_oak',
    },
    {
      id: 'lm_bethel',
      name: '伯特利东山',
      hebrewNote: '创 12:8 西边是伯特利，东边是艾',
      gx: 18,
      gy: 24,
      radius: 4.5,
      discovered: false,
      verseRef: '创世记 12:8',
      verseText: '从那里他又迁到伯特利东边的山，支搭帐棚；西边是伯特利，东边是艾。他在那里又为耶和华筑了一座坛，求告耶和华的名。',
      visualKind: 'bethel_hill',
    },
    {
      id: 'lm_mamre',
      name: '希伯仑 · 幔利橡树',
      hebrewNote: '创 13:18 亚伯兰长久安营筑坛处',
      gx: 14,
      gy: 33,
      radius: 4.5,
      discovered: false,
      verseRef: '创世记 13:18',
      verseText: '亚伯兰就搬了帐棚，来到希伯仑幔利的橡树那里居住，在那里为耶和华筑了一座坛。',
      visualKind: 'sacred_oak',
    },
    {
      id: 'lm_dan_camp',
      name: '北方但城 · 四王联军营寨',
      hebrewNote: '创 14:14–15 夜间分队奇袭营救罗得',
      gx: 34,
      gy: 8,
      radius: 5,
      discovered: false,
      verseRef: '创世记 14:14–16',
      verseText: '亚伯兰听见他侄儿被掳去，就率领他家里生养的精练壮丁三百一十八人，直追到但，便在夜间，自己同仆人分队杀败敌人……连他侄儿罗得和他的财物也都夺回来。',
      visualKind: 'enemy_camp',
    }
  );

  // 亚伯兰 + 家丁牧人 + 随行绵羊
  units.push(makeUnit('patriarch', '亚伯兰', 11.5, 12.5, 'player', '信心之父'));
  const servants = ['老仆以利以谢', '牧人拿鹤丁', '石匠家丁', '砍柴家丁'];
  servants.forEach((nm, i) => {
    units.push(makeUnit('villager', nm, 8.5 + i * 1.1, 13.2, 'player'));
  });
  units.push(makeUnit('retainer', '护营精练壮丁', 12.5, 11.5, 'player'));
  units.push(makeUnit('sheep', '随群肥绵羊', 7.5, 12.5, 'player'));
  units.push(makeUnit('sheep', '随群母羊羔', 6.8, 13.2, 'player'));

  // 东北角但城：被掳的罗得 + 3名四王劫掠守军
  units.push(makeUnit('captive_lot', '侄儿罗得', 35.5, 7.5, 'neutral', '被掳至亲'));
  units.push(makeUnit('raider', '基大老玛前锋卫兵', 32.5, 9.5, 'enemy'));
  units.push(makeUnit('raider', '示拿盟军哨兵', 34.0, 10.2, 'enemy'));
  units.push(makeUnit('raider', '以拉撒看守兵', 33.2, 7.8, 'enemy'));

  // 橄榄橡树林、石矿（供筑三座坛与军帐）、野无花果
  const treeSpots = [
    [6, 7],
    [7, 7],
    [6, 8],
    [13, 9],
    [14, 9],
    [14, 10],
    [12, 18],
    [13, 18],
    [12, 19],
    [21, 21],
    [22, 21],
    [21, 22],
    [10, 30],
    [11, 30],
    [18, 32],
  ];
  for (const [gx, gy] of treeSpots) {
    if (isAreaClear(gx, gy, 1)) {
      nodes.push({
        id: genId('node'),
        kind: 'oak_tree',
        gx,
        gy,
        amount: 85,
        maxAmount: 85,
        resourceType: 'wood',
        shakeTimer: 0,
      });
    }
  }

  const stoneSpots = [
    [13, 15],
    [14, 14],
    [16, 23],
    [17, 22],
    [12, 32],
    [11, 15],
    [10, 15],
  ];
  for (const [gx, gy] of stoneSpots) {
    if (isAreaClear(gx, gy, 1)) {
      nodes.push({
        id: genId('node'),
        kind: 'stone_outcrop',
        gx,
        gy,
        amount: 120,
        maxAmount: 120,
        resourceType: 'stone',
        shakeTimer: 0,
      });
    }
  }

  const berrySpots = [
    [9, 15],
    [10, 16],
    [19, 26],
    [20, 26],
    [16, 34],
  ];
  for (const [gx, gy] of berrySpots) {
    if (isAreaClear(gx, gy, 1)) {
      nodes.push({
        id: genId('node'),
        kind: 'berry_bush',
        gx,
        gy,
        amount: 110,
        maxAmount: 110,
        resourceType: 'food',
        shakeTimer: 0,
      });
    }
  }

  return {
    mapSize,
    terrains,
    nodes,
    buildings,
    units,
    landmarks,
    initialResources: { wood: 115, food: 130, stone: 65, faith: 25 },
    startCamGrid: { gx: 10, gy: 12 },
  };
}
