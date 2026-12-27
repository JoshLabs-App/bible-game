import {
  createScenarioCanvas,
  GeneratedScenarioData,
  genId,
  makeUnit,
} from './specsAndMeta';

export function buildJosephEgyptScenario(): GeneratedScenarioData {
  const { mapSize, terrains, nodes, buildings, units, landmarks, isAreaClear } =
    createScenarioCanvas(42);

  // 第三幕：joseph_egypt 埃及尼罗河三角洲与歌珊地（创 41–50）
  for (let y = 0; y < mapSize; y++) {
    for (let x = 0; x < mapSize; x++) {
      const riverCenter = 20 + Math.sin(y * 0.18) * 2.5;
      const distRiver = Math.abs(x - riverCenter);
      if (distRiver < 2.0) {
        terrains[y][x] = y >= 15 && y <= 19 ? 'shallows' : 'water';
      } else if (distRiver < 7.5) {
        // 尼罗河肥沃黑土带
        terrains[y][x] = 'fertile';
      } else if (x > 26 && y < 18) {
        // 东北部肥美歌珊牧区（创 47:11 埃及最好的地）
        terrains[y][x] = 'grass';
      } else {
        terrains[y][x] = 'sand';
      }
    }
  }

  buildings.push({
    id: genId('b'),
    kind: 'main_tent',
    name: '约瑟宰相行辕',
    faction: 'player',
    gx: 11,
    gy: 18,
    size: 3,
    hp: 700,
    maxHp: 700,
    progress: 100,
    completed: true,
    trainQueue: [],
    rallyX: 14.5,
    rallyY: 21.5,
  });

  // 初始赠送1块示范尼罗河麦田
  buildings.push({
    id: genId('b'),
    kind: 'farm',
    name: '尼罗河黑土官田',
    faction: 'player',
    gx: 15,
    gy: 18,
    size: 2,
    hp: 180,
    maxHp: 180,
    progress: 100,
    completed: true,
    trainQueue: [],
    rallyX: 15,
    rallyY: 18,
    foodRemaining: 600,
  });

  landmarks.push(
    {
      id: 'lm_nile_granary',
      name: '尼罗河王室储粮区',
      hebrewNote: '创 41:48–49 积蓄五谷如同海边的沙',
      gx: 14,
      gy: 14,
      radius: 4.5,
      discovered: true,
      verseRef: '创世记 41:49',
      verseText: '约瑟积蓄五谷甚多，如同海边的沙，无法计算，因为谷不可胜数。',
      visualKind: 'ark_site',
    },
    {
      id: 'lm_goshen',
      name: '歌珊肥美牧区（兰塞境）',
      hebrewNote: '创 47:11 安置父亲雅各与弟兄全家七十人',
      gx: 31,
      gy: 11,
      radius: 5,
      discovered: false,
      verseRef: '创世记 47:11–12',
      verseText: '约瑟遵着法老的命，把埃及最好的地，就是兰塞境内的地，给他父亲和弟兄居住，作为产业。约瑟用粮食供养他父亲和他弟兄……',
      visualKind: 'goshen_land',
    }
  );

  units.push(makeUnit('patriarch', '宰相约瑟', 14.5, 21.5, 'player', '埃及全地治理者'));
  const egyptWorkers = ['司农家宰', '尼罗河农夫', '筑仓石匠', '棕榈樵夫', '运粮仆人'];
  egyptWorkers.forEach((nm, idx) => {
    units.push(makeUnit('villager', nm, 10.5 + idx * 1.1, 22.2, 'player'));
  });

  // 椰枣棕榈树林
  const palmSpots = [
    [8, 13],
    [9, 13],
    [9, 14],
    [10, 14],
    [12, 26],
    [13, 26],
    [13, 27],
    [14, 27],
    [28, 14],
    [29, 14],
    [30, 15],
    [27, 9],
    [28, 9],
  ];
  for (const [gx, gy] of palmSpots) {
    if (isAreaClear(gx, gy, 1)) {
      nodes.push({
        id: genId('node'),
        kind: 'palm_tree',
        gx,
        gy,
        amount: 95,
        maxAmount: 95,
        resourceType: 'wood',
        shakeTimer: 0,
      });
    }
  }

  // 采石场
  const egyptStones = [
    [7, 19],
    [7, 20],
    [8, 20],
    [9, 28],
    [10, 28],
    [33, 13],
    [34, 13],
  ];
  for (const [gx, gy] of egyptStones) {
    if (isAreaClear(gx, gy, 1)) {
      nodes.push({
        id: genId('node'),
        kind: 'stone_outcrop',
        gx,
        gy,
        amount: 130,
        maxAmount: 130,
        resourceType: 'stone',
        shakeTimer: 0,
      });
    }
  }

  const egyptBerries = [
    [15, 24],
    [16, 24],
    [29, 12],
  ];
  for (const [gx, gy] of egyptBerries) {
    if (isAreaClear(gx, gy, 1)) {
      nodes.push({
        id: genId('node'),
        kind: 'berry_bush',
        gx,
        gy,
        amount: 120,
        maxAmount: 120,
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
    initialResources: { wood: 135, food: 140, stone: 75, faith: 30 },
    startCamGrid: { gx: 14, gy: 19 },
  };
}
