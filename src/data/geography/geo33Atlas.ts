/**
 * 创世记 33 章 · 真实地理考据数据（自「看到3D圣经世界」GEN_CH33_CARTRIDGE 映射）
 *
 * 数据来源：看到3D圣经世界/src/cartridges/gen/ch33.ts（经真实圣经历史地理核审）
 * 映射目标：本项目 Canvas 2.5D 等轴测沙盘。
 *
 * 坐标说明：
 * - 源 wx/wz 为 3D 沙盘单位（1 单位 ≈ 0.55 km，东正西负 / 北负南正）。
 * - 本模块保留原始 wx/wz 与真实 GPS、海拔，并额外给出 iso(网格) 供等轴测渲染：
 *   isoX = (wx - wz) * ISO_SCALE + CENTER_X
 *   isoY = (wx + wz) * ISO_SCALE * ISO_TILT + CENTER_Y
 *   这是标准 45° 等轴测变换，与帝国时代 2 的 2.5D 投影一致。
 */

export const ISO_SCALE = 3.4;
export const ISO_TILT = 0.52;
export const CENTER_X = 420;
export const CENTER_Y = 250;

export interface GeoPoint {
  wx: number;
  wz: number;
}

export function toIso(p: GeoPoint): { x: number; y: number } {
  return {
    x: CENTER_X + (p.wx - p.wz) * ISO_SCALE,
    y: CENTER_Y + (p.wx + p.wz) * ISO_SCALE * ISO_TILT,
  };
}

export type Certainty = 'certain' | 'mainstream' | 'debated';

export interface SacredSite {
  id: string;
  name: string;
  hebrewSub: string;
  wx: number;
  wz: number;
  elevationMeters: number;
  certainty: Certainty;
  modernSite: string;
  summary: string;
  biblicalAnchor: string;
  actIndex: number;
}

export interface RouteSpec {
  id: string;
  label: string;
  color: string;
  points: ReadonlyArray<readonly [number, number]>;
  dashed?: boolean;
}

export interface GeoAct {
  id: string;
  index: number;
  shortLabel: string;
  title: string;
  versesLabel: string;
  startVerse: number;
  endVerse: number;
  landmarkId: string;
  tagline: string;
  interactive?: { promptTitle: string; promptHint: string };
}

export interface GeoStudyCard {
  id: string;
  category: 'geo' | 'hebrew' | 'artifact' | 'world';
  categoryLabel: string;
  title: string;
  verses: string;
  certainty: Certainty;
  hebrewTerm?: string;
  hebrewTranslit?: string;
  hebrewMeaning?: string;
  oneLineInsight: string;
  detail: string;
  crossRef: string;
  focusLandmarkId: string;
}

export const SITES: readonly SacredSite[] = [
  {
    id: 'penuel_jabbok',
    name: '河东开阔平原 · 毗努伊勒南原',
    hebrewSub: 'Plains South of Jabbok · 两队主人当先对迎与千畜分群全景',
    wx: 12.2,
    wz: 5.4,
    elevationMeters: -265,
    certainty: 'certain',
    modernSite: '约旦河东大平原（The Ghor，北邻雅博河，东倚基列山麓毗努伊勒）',
    summary:
      '清晨走出毗努伊勒山麓后，宽达十公里的约旦河东平坦草场一览无余：雅各亲自走在全队最前头，身后依次是三列家眷与绵延十余里的 1,400 余头纯种牛羊驼驴；以扫徒步走在四百壮丁最前头迎面而来。',
    biblicalAnchor: '创 32:14–23；33:1–4、8',
    actIndex: 0,
  },
  {
    id: 'jabbok_plain',
    name: '河东会面草场 · 七拜相拥处',
    hebrewSub: 'Meeting Plain of Ghor · 五群礼物 550 只（另有驼驹）陈列与兄弟相拥处',
    wx: 11.1,
    wz: 11.4,
    elevationMeters: -278,
    certainty: 'mainstream',
    modernSite: '约旦河东谷疏割以南开阔牧草平原',
    summary:
      '毫无河流阻隔的平坦草甸。雅各越过三列家眷向南一连七次俯伏，前锋五礼共 550 只牲畜（220山羊、220绵羊、30母驼、50牛、30驴，另有驼驹，经文未记数）分群陈列于平原之上；以扫脱离四百人阵列飞奔跑来抱颈同哭。',
    biblicalAnchor: '创 33:3–11',
    actIndex: 1,
  },
  {
    id: 'seir_fork',
    name: '河东南下大道 · 往西珥方向',
    hebrewSub: 'Rift Valley Way to Seir · 通往死海东南西珥高地',
    wx: 10.6,
    wz: 16.8,
    elevationMeters: -282,
    certainty: 'certain',
    modernSite: '约旦大裂谷东侧纵贯南北的平坦古商道',
    summary:
      '顺约旦河东谷向南通往死海东南西珥山的大道。以扫轻装四百人当日沿此南归；雅各因孩子年幼、上千头牛羊正在乳养不能催赶，在此掉头折向西北疏割。',
    biblicalAnchor: '创 33:12–16',
    actIndex: 3,
  },
  {
    id: 'succoth',
    name: '疏割 · 约旦河东棚寨',
    hebrewSub: 'Succoth · 牲畜草棚',
    wx: 9.2,
    wz: -6.0,
    elevationMeters: -268,
    certainty: 'mainstream',
    modernSite: '约旦河东谷 Tell Deir Alla 考古土丘遗址（雅博河汇入约旦河三角洲）',
    summary:
      '水草丰茂的大裂谷河东沃野（海平面下 268 米）。与以扫分道后，雅各北折至此停步，为自己盖造泥砖房屋，又为正在哺乳的牛羊群搭起座座枝叶草棚。',
    biblicalAnchor: '创 33:17',
    actIndex: 4,
  },
  {
    id: 'shechem',
    name: '示剑城东 · 伊利伊罗伊以色列坛',
    hebrewSub: 'Shechem · 以巴路山929m与基利心山876m双峰宽谷',
    wx: -29.8,
    wz: -9.6,
    elevationMeters: 521,
    certainty: 'certain',
    modernSite: '纳布卢斯东侧 Tell Balata 中青铜时代巨石城门遗址',
    summary:
      '从疏割西渡约旦河浅滩，顺瓦迪法拉宽谷一路西上爬升近 800 米，抵达以巴路山与基利心山之间的示剑城东平原。雅各以百块银子买地支帐，垒立未凿原石祭坛。',
    biblicalAnchor: '创 33:18–20（参创 35:1）',
    actIndex: 4,
  },
];

export const ROUTES: readonly RouteSpec[] = [
  {
    id: 'jacob',
    label: '雅各队伍 · 毗努伊勒→会面→疏割→示剑',
    color: '#e5bd73',
    dashed: false,
    points: [
      [22.8, -4.8], [16.0, -4.6], [12.6, -1.8], [11.8, 3.8], [11.0, 11.8],
      [9.2, -6.0], [5.4, -6.6], [-3.5, -7.6], [-13.5, -8.9], [-22.5, -9.3], [-29.8, -9.6],
    ],
  },
  {
    id: 'esau',
    label: '以扫四百人 · 南归西珥',
    color: '#de8757',
    dashed: true,
    points: [
      [10.9, 14.0], [10.7, 17.2], [10.5, 20.4], [10.3, 23.2], [10.1, 25.4],
    ],
  },
];

export const ACTS: readonly GeoAct[] = [
  {
    id: 'ranks', index: 0, shortLabel: '平原布阵',
    title: '第一幕 · 河东平原远望四百人与三列布阵',
    versesLabel: '创 33:1–2', startVerse: 1, endVerse: 2, landmarkId: 'penuel_jabbok',
    tagline: '走出毗努伊勒下到河东开阔平原，远见四百人北上，分排三列家眷',
    interactive: {
      promptTitle: '核对创 33:2 平原三列纵深站位',
      promptHint: '使女与孩子在最前，利亚居中，拉结与约瑟护在尽后头',
    },
  },
  {
    id: 'embrace', index: 1, shortLabel: '七拜相拥',
    title: '第二幕 · 越众七拜与飞奔相拥',
    versesLabel: '创 33:3–7', startVerse: 3, endVerse: 7, landmarkId: 'jabbok_plain',
    tagline: '开阔草场上微跛越众一连七拜，哥哥飞奔跑来抱颈同哭',
    interactive: {
      promptTitle: '一步一拜走向兄长（0 / 7）',
      promptHint: '陪微跛的雅各向南行完七次俯伏，见证以扫飞奔相拥',
    },
  },
  {
    id: 'berakah', index: 2, shortLabel: '归还祝福',
    title: '第三幕 · 五群礼物与见兄如见神面',
    versesLabel: '创 33:8–11', startVerse: 8, endVerse: 11, landmarkId: 'jabbok_plain',
    tagline: '和合本写「礼物」，希伯来原文换成了当年夺走的「祝福」',
  },
  {
    id: 'pace', index: 3, shortLabel: '量力慢行',
    title: '第四幕 · 体恤乳畜慢行与西珥分道',
    versesLabel: '创 33:12–16', startVerse: 12, endVerse: 16, landmarkId: 'seir_fork',
    tagline: '照着幼童与哺乳母羊的脚力缓行，以扫沿河东平川南归西珥',
  },
  {
    id: 'succoth_shechem', index: 4, shortLabel: '疏割与示剑',
    title: '第五幕 · 疏割搭棚、涉约旦河与示剑筑坛',
    versesLabel: '创 33:17–20', startVerse: 17, endVerse: 20, landmarkId: 'shechem',
    tagline: '口说往南去西珥，脚却折返西北疏割盖房、渡河上示剑买地筑坛',
    interactive: {
      promptTitle: '垒石筑立「伊利伊罗伊以色列」坛',
      promptHint: '在示剑城东摩利橡树与帐棚旁点按筑坛',
    },
  },
];

export const STUDY_CARDS: readonly GeoStudyCard[] = [
  {
    id: 'card_geo_rift', category: 'geo', categoryLabel: '圣经历史地理核实',
    title: '为什么相见处在「约旦河东大平原」而非窄山谷？', verses: '创 32:22–23；33:1–4, 16–18',
    certainty: 'certain',
    oneLineInsight:
      '雅各昨夜已渡过雅博河；今晨走出东侧基列山口，脚下是宽达 10 公里的约旦河东冲积平原（The Ghor）——正因平川开阔，才能远望四百人、摆开五群 550 只牲畜（另有驼驹）与三列家眷。',
    detail:
      '东边基列群山在此陡降至海平面下 268 米的疏割平原，雅博河在北侧西注约旦河，南侧平原一马平川直通死海与西珥。以扫南归后，雅各并未南下，而是北折疏割搭棚，再涉约旦河顺瓦迪法拉宽谷西上 +521 米的示剑山口。',
    crossRef: '对照创 32:22「夜间过了雅博渡口」与 33:1「雅各举目观看」',
    focusLandmarkId: 'penuel_jabbok',
  },
  {
    id: 'card_heb_berakah', category: 'hebrew', categoryLabel: '希伯来原文点睛',
    title: '和合本都译「礼物」，原文第 11 节换成了「祝福」', verses: '创 33:10–11 ↔ 创 27:36',
    certainty: 'certain', hebrewTerm: 'בִּרְכָתִי', hebrewTranslit: 'birkātî (源自 berakah)', hebrewMeaning: '我的祝福 / 福分',
    oneLineInsight: '第 10 节雅各还说「收下这赔礼（minḥāh）」，第 11 节再三恳求时，原文突然换成了「收下我的祝福（birkātî）」。',
    detail: '二十年前以扫放声痛哭说长子名分与福分都被夺；二十年后在河东草场上，雅各亲手用当年抢走的同一个词，把可见的产业奉还给哥哥。',
    crossRef: '创 27:35–36 · 路 19:8 真实的悔改带着可见的归还',
    focusLandmarkId: 'jabbok_plain',
  },
  {
    id: 'card_heb_panim', category: 'hebrew', categoryLabel: '双关叙事眼',
    title: '两张「脸（Panim）」的先后次序', verses: '创 32:30 ↔ 创 33:10',
    certainty: 'certain', hebrewTerm: 'פָּנִים', hebrewTranslit: 'pānîm', hebrewMeaning: '脸 / 面容',
    oneLineInsight: '昨夜在毗努伊勒（神之面）见了神的脸而存活，今晨才有勇气不躲在妇孺身后，面对得罪过的哥哥的脸。',
    detail: '创 32–33 章贯穿高频词根「面（panim）」：先送礼物在「我面前」，再历经毗努伊勒「面对面见神」，最终说出「见了你的面，如同见了神的面」。',
    crossRef: '创 32:20, 30；林后 5:18–20',
    focusLandmarkId: 'penuel_jabbok',
  },
  {
    id: 'card_artifact_succoth', category: 'artifact', categoryLabel: '古近东器物考据',
    title: '黑山羊绒帐棚 vs 疏割草棚与百块称银', verses: '创 33:17–20',
    certainty: 'debated', hebrewTerm: 'קְשִׂיטָה', hebrewTranslit: 'qəśîṭāh', hebrewMeaning: '古称量银块（百块银子）',
    oneLineInsight: '中青铜时代（约公元前 19–18 世纪）尚无铸造硬币，「百块银子」是未铸造的称量银锭/羊形砝码银块（两说并陈）。',
    detail: '列祖日常住可拔营的条纹毛毡与山羊绒帐棚；雅各却在疏割盖造定居泥砖房（bayit）与牲畜枝叶棚（sukkot），又在示剑城外置产筑立未凿原石坛。经文诚实记录他敬拜的真诚，也记录他停在半路、尚未履行回伯特利还愿的张力。',
    crossRef: '伯 42:11（同见 qesitah 古词）；创 35:1 神催促上伯特利',
    focusLandmarkId: 'shechem',
  },
];

export const CERTAINTY_LABEL: Record<Certainty, string> = {
  certain: '确定',
  mainstream: '主流',
  debated: '存疑',
};

export const CERTAINTY_COLOR: Record<Certainty, string> = {
  certain: '#4ade80',
  mainstream: '#fbbf24',
  debated: '#f87171',
};
