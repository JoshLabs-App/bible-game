import { plateUvToGrid } from '../../assets/terrainPlates';
import { ResourceNode, TileTerrain } from '../../types';

function neGrid(u: number, v: number): { gx: number; gy: number } {
  const g = plateUvToGrid('near_east', u, v);
  return {
    gx: Math.max(8, Math.min(4392, Math.round(g.gx))),
    gy: Math.max(8, Math.min(4392, Math.round(g.gy))),
  };
}

export const MACRO_MAP_SIZE = 4400;

export type EraId = 'era_primeval' | 'era_abraham' | 'era_isaac_jacob' | 'era_joseph';

export type SiteMonumentKind =
  | 'burning_bush'
  | 'eden_tree'
  | 'ararat_ark'
  | 'ark_relic'
  | 'babel_tower'
  | 'babel_ruins'
  | 'ziggurat'
  | 'walled_city'
  | 'pyramid'
  | 'sacred_oak'
  | 'altar'
  | 'well'
  | 'stone_pillar'
  | 'granary'
  | 'sodom_city'
  | 'sodom_ruins'
  | 'camp_tent';

export interface MiddleEastSite {
  id: string;
  name: string;
  ancientSub: string;
  gx: number;
  gy: number;
  regionLabel: string;
  baseVisual: SiteMonumentKind | 'oasis_marker';
  /** 是否属于同时代常驻文明城邦（开局即可见其风貌） */
  alwaysStanding: boolean;
  /** 若由剧情章节修筑后永久留存，记录落成后的地标形态 */
  builtVisual?: SiteMonumentKind;
  builtLabel?: string;
  geoNote: string;
}

/**
 * 真实古代近东（新月沃地 + 迦南走廊 + 尼罗河三角洲）核心圣经地理坐标
 * 等轴测投影方位：画面上方 = 正北（亚拉腊/哈兰），右侧 = 东方（两河/巴别/吾珥/波斯湾），
 * 中偏左纵轴 = 迦南走廊（但→示剑→伯特利→摩利亚→希伯仑→别是巴），左下 = 西奈与埃及尼罗河三角洲。
 */
export const MIDDLE_EAST_SITES: Record<string, MiddleEastSite> = {
  horeb: {
    id: 'horeb',
    name: '何烈山（西奈山）',
    ancientSub: 'Mount Horeb / Sinai · 摩西牧羊见荆棘异象与领受书卷处',
    ...neGrid(0.262, 0.715),
    regionLabel: '南西奈干旱花岗岩山脉',
    baseVisual: 'oasis_marker',
    alwaysStanding: true,
    geoNote: '出 3:1–5 摩西牧羊来到神的山何烈山，神在荆棘火焰中向他显现（当时荆棘被火烧着却没有烧毁，并非永恒不灭的篝火）。摩西率百姓出埃及后在此领受神启示，执笔《创世记》教导百姓认识创造天地的主。',
  },
  eden: {
    id: 'eden',
    name: '伊甸四河源域',
    ancientSub: 'Eden · 比逊/基训/希底结/伯拉河源',
    ...neGrid(0.585, 0.168),
    regionLabel: '东方太古圣境',
    baseVisual: 'eden_tree',
    alwaysStanding: true,
    geoNote: '创 2:10–14 记载有河从伊甸流出来滋润那园子，从那里分为四道，其中希底结河（底格里斯河）与伯拉河（幼发拉底河）奠定了两河地理坐标。',
  },
  ararat: {
    id: 'ararat',
    name: '亚拉腊山',
    ancientSub: 'Mountains of Ararat · 乌拉尔图高地',
    ...neGrid(0.648, 0.088),
    regionLabel: '北方高山高原',
    baseVisual: 'oasis_marker',
    alwaysStanding: false,
    builtVisual: 'ararat_ark',
    builtLabel: '挪亚方舟停泊圣迹与燔祭坛',
    geoNote: '创 8:4 七月十七日方舟停在亚拉腊山上（今土耳其东部安纳托利亚高原最高峰一带，两河源头以北）。',
  },
  nineveh: {
    id: 'nineveh',
    name: '尼尼微 · 亚述',
    ancientSub: 'Nineveh · 底格里斯河上中游',
    ...neGrid(0.618, 0.275),
    regionLabel: '上美索不达米亚',
    baseVisual: 'walled_city',
    alwaysStanding: true,
    geoNote: '创 10:11 宁录从示拿地出来往亚述去，建造尼尼微、利河伯、迦拉等大城，位于底格里斯河东岸要冲。',
  },
  babel: {
    id: 'babel',
    name: '巴别 · 示拿平原',
    ancientSub: 'Shinar / Babylon · 幼发拉底中下游',
    ...neGrid(0.708, 0.436),
    regionLabel: '两河冲积平原',
    baseVisual: 'ziggurat',
    alwaysStanding: true,
    builtVisual: 'babel_tower',
    builtLabel: '示拿烧砖高塔旧址（创11）',
    geoNote: '创 11:2–3 两河冲积平原缺乏天然石材，故古人“拿砖当石头，又拿石漆当灰泥”筑造通天阶梯塔庙（Etemenanki 原型背景）。',
  },
  ur: {
    id: 'ur',
    name: '迦勒底的吾珥',
    ancientSub: 'Ur of the Chaldees · 苏美尔名城',
    ...neGrid(0.818, 0.555),
    regionLabel: '两河入海口都会',
    baseVisual: 'ziggurat',
    alwaysStanding: true,
    geoNote: '创 11:28、31 记载他拉一家从迦勒底的吾珥出发。地图采用常见的南部两河定位，经文未描述当地城市形制。',
  },
  haran: {
    id: 'haran',
    name: '哈兰 · 巴旦亚兰',
    ancientSub: 'Haran / Paddan-Aram · 新月北枢',
    ...neGrid(0.455, 0.222),
    regionLabel: '新月沃地北拱枢纽',
    baseVisual: 'walled_city',
    alwaysStanding: true,
    builtVisual: 'well',
    builtLabel: '哈兰城外古井与拿鹤宗族营地',
    geoNote: '创 11:31; 24:10; 29:4 位于幼发拉底河支流巴利克河畔，是连接两河流域与叙利亚—迦南商道的咽喉要冲（“哈兰”原义即“商道交汇处”）。',
  },
  damascus: {
    id: 'damascus',
    name: '大马色（大马士革）',
    ancientSub: 'Damascus · 叙利亚绿洲古都',
    ...neGrid(0.352, 0.415),
    regionLabel: '亚兰绿洲走廊',
    baseVisual: 'walled_city',
    alwaysStanding: true,
    geoNote: '创 14:15; 15:2 亚伯兰管家以利以谢的家乡，亦是亚伯兰夜袭四王追击至大马色左边的何把之地。',
  },
  dan: {
    id: 'dan',
    name: '但城 · 黑门山麓',
    ancientSub: 'Dan / Laish · 约旦河北源',
    ...neGrid(0.326, 0.432),
    regionLabel: '上加利利北境',
    baseVisual: 'oasis_marker',
    alwaysStanding: true,
    geoNote: '创 14:14 亚伯兰率家中生养精练壮丁三百一十八人北上追赶北方四王直到但城，连夜分队杀败敌军救回罗得。',
  },
  gilead: {
    id: 'gilead',
    name: '基列山 · 伊迦尔撒哈杜他',
    ancientSub: 'Mount Gilead · 约旦河东山地',
    ...neGrid(0.342, 0.474),
    regionLabel: '约旦河东高原',
    baseVisual: 'oasis_marker',
    alwaysStanding: false,
    builtVisual: 'stone_pillar',
    builtLabel: '雅各与拉班立约证石堆（米斯巴）',
    geoNote: '创 31:45–49 雅各逃离哈兰归回迦南途中，在基列山与拉班立石为柱、堆石为证，互不越界侵害。',
  },
  jabbok: {
    id: 'jabbok',
    name: '雅博渡口 · 毗努伊勒',
    ancientSub: 'Jabbok Ford / Peniel · 约旦东支流',
    ...neGrid(0.338, 0.496),
    regionLabel: '雅博河峡谷渡口',
    baseVisual: 'oasis_marker',
    alwaysStanding: false,
    builtVisual: 'stone_pillar',
    builtLabel: '毗努伊勒见证之地（以色列得名处）',
    geoNote: '创 32:22–30 雅各夜间送家眷过雅博渡口后独自摔跤直到黎明，蒙神改名为“以色列”，称那地为毗努伊勒（面对面见神得保性命）。',
  },
  succoth: {
    id: 'succoth',
    name: '疏割 · 约旦河东棚寨',
    ancientSub: 'Succoth (סֻכּוֹת / 棚子) · 雅博河汇入约旦河东谷',
    ...neGrid(0.326, 0.495),
    regionLabel: '约旦河东牧草平原',
    baseVisual: 'oasis_marker',
    alwaysStanding: false,
    builtVisual: 'camp_tent',
    builtLabel: '疏割（盖房并体恤乳养牲畜搭棚歇息处 · 创33:17）',
    geoNote: '创 33:17 记载，雅各到了疏割，为自己盖房，为牲畜搭棚。疏割的名字与搭棚相连。',
  },
  seir: {
    id: 'seir',
    name: '西珥山 · 以东红岩高地',
    ancientSub: 'Mount Seir / Edom · 死海东南砂岩高原',
    ...neGrid(0.332, 0.625),
    regionLabel: '死海以南红砂岩山地',
    baseVisual: 'oasis_marker',
    alwaysStanding: false,
    builtVisual: 'camp_tent',
    builtLabel: '以扫（以东）西珥山营寨（创33:16; 36:8）',
    geoNote: '创 33:16; 36:8–9 以扫与雅各抱颈和解后，当日起行回往死海东南的西珥山定居；后世佩特拉红砂岩峡谷即位于此区。',
  },
  dothan: {
    id: 'dothan',
    name: '多坍平原',
    ancientSub: 'Dothan · 国际沿海大道隘口',
    ...neGrid(0.304, 0.474),
    regionLabel: '撒玛利亚北谷',
    baseVisual: 'oasis_marker',
    alwaysStanding: true,
    geoNote: '创 37:17–28 多坍紧邻连接大马士革、基列与埃及的国际商道（Via Maris），故以实玛利/米甸香料驼队恰从此处经过下埃及。',
  },
  shechem: {
    id: 'shechem',
    name: '示剑 · 摩利橡树',
    ancientSub: 'Shechem · 以巴路与基利心山谷',
    ...neGrid(0.307, 0.495),
    regionLabel: '迦南中央山地中心',
    baseVisual: 'sacred_oak',
    alwaysStanding: true,
    builtVisual: 'altar',
    builtLabel: '示剑首座圣约祭坛与伊勒伊罗伊以色列坛',
    geoNote: '创 12:6–7 亚伯兰入迦南第一站，耶和华向他显现应许赐地，亚伯兰在此筑起迦南第一座坛；创 33:18–20 雅各亦在此买地支帐筑坛。',
  },
  bethel: {
    id: 'bethel',
    name: '伯特利（原名路斯）',
    ancientSub: 'Bethel · 中央山脊分水岭',
    ...neGrid(0.306, 0.518),
    regionLabel: '迦南中央山地',
    baseVisual: 'oasis_marker',
    alwaysStanding: false,
    builtVisual: 'stone_pillar',
    builtLabel: '亚伯兰求告之坛 · 雅各天梯浇油石柱',
    geoNote: '创 12:8; 13:3–4 亚伯兰在伯特利与艾之间支搭帐棚筑坛；创 28:12–19 孙子雅各途经同一山岭梦见天梯，立枕石为柱称“神的殿”；创 35 章再度上伯特利筑坛。',
  },
  moriah: {
    id: 'moriah',
    name: '摩利亚山 · 撒冷',
    ancientSub: 'Mount Moriah / Salem · 耶和华以勒',
    ...neGrid(0.306, 0.536),
    regionLabel: '犹大中央山地',
    baseVisual: 'walled_city',
    alwaysStanding: true,
    builtVisual: 'altar',
    builtLabel: '摩利亚山“耶和华以勒”顺服祭坛',
    geoNote: '创 14:18 撒冷王麦基洗德带着饼和酒迎福亚伯兰；创 22:2,14 亚伯拉罕在摩利亚地山上献以撒，神预备两角扣在稠密小树中的公羊代替。',
  },
  hebron: {
    id: 'hebron',
    name: '希伯仑 · 幔利橡树',
    ancientSub: 'Hebron / Mamre · 麦比拉祖茔',
    ...neGrid(0.301, 0.556),
    regionLabel: '犹大南部高地（海拔930米）',
    baseVisual: 'sacred_oak',
    alwaysStanding: true,
    builtVisual: 'altar',
    builtLabel: '幔利祭坛与麦比拉洞四代列祖安葬地',
    geoNote: '创 13:18; 18:1; 23:19; 49:30–31 列祖定居最久的大本营。亚伯拉罕在此接待三位使者，并用四百舍客勒银子向赫人以弗仑买下麦比拉洞，安葬撒拉、亚伯拉罕、以撒、利百加、利亚与雅各。',
  },
  sodom: {
    id: 'sodom',
    name: '所多玛 · 盐海平原',
    ancientSub: 'Sodom & Zoar · 约旦低谷死海畔',
    ...neGrid(0.327, 0.578),
    regionLabel: '死海（盐海）裂谷低地',
    baseVisual: 'sodom_city',
    alwaysStanding: true,
    geoNote: '创 13:10; 14:3; 19:24–28 罗得贪恋约旦河全平原滋润迁往所多玛；创19章因罪恶甚重遭硫磺与火倾覆，唯罗得逃入琐珥，亚伯拉罕从希伯仑高地东望烟气上腾如烧窑。',
  },
  beersheba: {
    id: 'beersheba',
    name: '别是巴 · 盟誓七井',
    ancientSub: 'Beersheba · 南地（内盖夫）门户',
    ...neGrid(0.286, 0.578),
    regionLabel: '南地半干旱牧区',
    baseVisual: 'oasis_marker',
    alwaysStanding: false,
    builtVisual: 'well',
    builtLabel: '别是巴盟誓井、垂丝柳树与以撒所筑的坛',
    geoNote: '创 21:31–33 亚伯拉罕掘井与亚比米勒立约，栽垂丝柳树求告永生神；创 26:18 以撒重挖父辈所挖的井，26:25 在此筑坛、支搭帐棚，仆人又挖井，26:32–33 称那井为示巴，因此这城名叫别是巴；创 46:1–4 雅各下埃及前在此献祭蒙神夜间应许同下同归。',
  },
  gerar: {
    id: 'gerar',
    name: '基拉耳谷',
    ancientSub: 'Gerar · 非利士平原南缘',
    ...neGrid(0.268, 0.560),
    regionLabel: '沿海与南地交界沃谷',
    baseVisual: 'walled_city',
    alwaysStanding: true,
    builtVisual: 'well',
    builtLabel: '利河伯宽阔活水井与百倍麦田',
    geoNote: '创 20:1; 26:12,22 以撒在饥荒中遵神命留居基拉耳耕种，当年有百倍收成；虽遭牧人争井（埃色、西提拿），终退让掘出“利河伯”（宽阔之地）。',
  },
  sinai: {
    id: 'sinai',
    name: '书珥旷野 · 庇耳拉海莱',
    ancientSub: 'Wilderness of Shur · 西奈北道',
    ...neGrid(0.218, 0.618),
    regionLabel: '迦南通往埃及古驿道',
    baseVisual: 'oasis_marker',
    alwaysStanding: false,
    builtVisual: 'well',
    builtLabel: '庇耳拉海莱（看顾人的神之井）',
    geoNote: '创 16:7–14 夏甲逃往书珥路上的水泉旁蒙耶和华使者眷顾，称神为“看顾人的神”；此路亦是迦南商旅进出埃及东境边防的必经陆桥。',
  },
  goshen: {
    id: 'goshen',
    name: '歌珊地 · 兰塞牧场',
    ancientSub: 'Land of Goshen · 尼罗河东三角洲',
    ...neGrid(0.146, 0.595),
    regionLabel: '尼罗河三角洲东翼沃土',
    baseVisual: 'camp_tent',
    alwaysStanding: true,
    builtVisual: 'granary',
    builtLabel: '约瑟王室储粮仓与以色列七十人歌珊营地',
    geoNote: "创 45:10; 47:6,27 位于埃及尼罗河三角洲东北部（考古对应阿瓦里斯 Tell el-Dab'a 区域），水草丰美且紧邻迦南门户，神在此保守雅各家生养众多成为大族。",
  },
  memphis: {
    id: 'memphis',
    name: '埃及王城 · 安城/孟菲斯',
    ancientSub: 'On (Heliopolis) & Memphis · 尼罗河都畿',
    ...neGrid(0.118, 0.652),
    regionLabel: '古埃及王室与金字塔核心区',
    baseVisual: 'pyramid',
    alwaysStanding: true,
    builtVisual: 'granary',
    builtLabel: '尼罗河中枢王室大粮仓群（创41）',
    geoNote: '创 41:45–57 法老赐名约瑟“撒发那忒巴内亚”，娶安城祭司女儿亚西纳为妻，在七个丰年聚敛埃及地一切粮食如海沙，七个荒年开仓救活天下饥民。',
  },
  desert_heart: {
    id: 'desert_heart',
    name: '叙利亚—阿拉伯大瀚海',
    ancientSub: 'Syrian-Arabian Desert · 干旱无人腹地',
    ...neGrid(0.510, 0.560),
    regionLabel: '中央荒漠天险',
    baseVisual: 'oasis_marker',
    alwaysStanding: false,
    geoNote: '横亘在巴比伦（吾珥）与迦南之间长达千里的无水荒漠。正因这道地理屏障，亚伯拉罕与雅各的家族车队必须沿幼发拉底河北上哈兰再南下迦南，走出一条“新月形”圣约之路。',
  },
};

export function buildRealisticMiddleEastMap(): {
  terrains: TileTerrain[][];
  nodes: ResourceNode[];
} {
  // 4400x4400（64,800x60,000 世界像素，1km=30px）巨幅地图采用多级四叉树分块 TerrainSplatRenderer 与视口按需植树，零大数组内存开销！
  return { terrains: [], nodes: [] };
}
