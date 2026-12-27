import { GENESIS_STORY_CONTENT } from '../genesisStoryContent';
import type { EraId } from './middleEastSites';

export interface GlobalCivCard {
  id: string;
  name: string;
  region: string;
  /** 世界地图相对百分比坐标 (0..100, 0..100) */
  mapX: number;
  mapY: number;
  /** 球面经纬度（东经为正，西经为负；北纬为正，南纬为负），用于 3D 可旋转圆地球投影！ */
  lon: number;
  lat: number;
  /** 太古聚拢单一大陆假想模式下的球面经纬度 */
  protoLon?: number;
  protoLat?: number;
  color: string;
  isBiblicalCore?: boolean;
  byEra: Record<
    EraId,
    {
      periodTitle: string;
      approxDate: string;
      headline: string;
      details: string;
      biblicalConnection: string;
    }
  >;
}

export interface ChapterChronologyMeta {
  eraBadge: string;
  biblicalAgeLabel: string;
  approxDateLabel: string;
  plateStage: 'single_gathering' | 'flood_cataclysm' | 'peleg_divided';
  plateLabel: string;
  worldSyncNote: string;
}

export interface EraMeta {
  id: EraId;
  name: string;
  chaptersLabel: string;
  chapterRange: [number, number];
  historicalRefLabel: string;
  worldSummary: string;
}

export const GLOBAL_ERAS: Record<EraId, EraMeta> = {
  era_primeval: {
    id: 'era_primeval',
    name: '太古起源与万族散居纪',
    chaptersLabel: '创世记 1–11 章',
    chapterRange: [1, 11],
    historicalRefLabel: '创世记太古叙事 · 按经节与家谱阅读',
    worldSummary:
      '从天地受造、出伊甸到挪亚一家经历洪水。列国表、巴别故事和闪的家谱接续，引出他拉一家。',
  },
  era_abraham: {
    id: 'era_abraham',
    name: '亚伯拉罕蒙召与圣约纪',
    chaptersLabel: '创世记 12–25 章',
    chapterRange: [12, 25],
    historicalRefLabel: '亚伯拉罕家族 · 从七十五岁出哈兰至以撒家谱',
    worldSummary:
      '亚伯兰七十五岁出哈兰，在迦南寄居。撒拉生以撒时，亚伯拉罕一百岁。家族婚姻、安葬与后代谱系把叙事交给以撒一家。',
  },
  era_isaac_jacob: {
    id: 'era_isaac_jacob',
    name: '以撒掘井与雅各毗努伊勒纪',
    chaptersLabel: '创世记 26–36 章',
    chapterRange: [26, 36],
    historicalRefLabel: '以撒与雅各家族 · 以经文明记的岁数与年数为准',
    worldSummary:
      '以撒在基拉耳与别是巴掘井。雅各往巴旦亚兰，在拉班家共二十年，回乡途中在雅博渡口获名以色列。本段以以扫的家谱收尾。',
  },
  era_joseph: {
    id: 'era_joseph',
    name: '约瑟治粮与以色列下歌珊纪',
    chaptersLabel: '创世记 37–50 章',
    chapterRange: [37, 50],
    historicalRefLabel: '约瑟与雅各全家 · 从十七岁牧羊到一百一十岁寿终',
    worldSummary:
      '约瑟十七岁时牧羊，后来被卖到埃及。其间穿插犹大与他玛的故事。约瑟三十岁时开始为法老办事，饥荒中与弟兄相认，雅各全家迁往埃及。',
  },
};

/**
 * 章次用于翻阅故事，时间信息沿用逐章经文内容。
 * plateStage 是现有地图渲染器的场景状态。
 */
export function getChapterChronology(chapter: number): ChapterChronologyMeta {
  const ch = Number.isFinite(chapter) ? Math.max(1, Math.min(50, Math.floor(chapter))) : 1;
  const story = GENESIS_STORY_CONTENT[ch];
  const era =
    Object.values(GLOBAL_ERAS).find(({ chapterRange: [start, end] }) => start <= ch && ch <= end) ??
    GLOBAL_ERAS.era_primeval;
  const plateStage = ch <= 5 ? 'single_gathering' : ch <= 8 ? 'flood_cataclysm' : 'peleg_divided';

  return {
    eraBadge: era.name,
    biblicalAgeLabel: `创世记第 ${ch} 章`,
    approxDateLabel: story.time,
    plateStage,
    plateLabel: '地图为叙事示意，地点锚点仅供导航',
    worldSyncNote: story.timeBasis,
  };
}

export const GLOBAL_CIVILIZATIONS: GlobalCivCard[] = [
  {
    id: 'canaan_covenant',
    name: '迦南走廊 · 圣经列祖营地',
    region: '东地中海黎凡特陆桥',
    mapX: 38.5,
    mapY: 46.5,
    lon: 35.3,
    lat: 31.8,
    protoLon: 18.0,
    protoLat: 16.5,
    color: '#fbbf24',
    isBiblicalCore: true,
    byEra: {
      era_primeval: {
        periodTitle: '万族迁徙十字路口',
        approxDate: '创 10:15–19 迦南境界记录',
        headline: '连接亚非欧三大洲的咽喉走廊',
        details: '创世记10章明确记载迦南境界从西顿向基拉耳直到迦萨，又向所多玛、蛾摩拉直到拉沙，成为连接两河与尼罗河的陆桥。',
        biblicalConnection: '对应创 10 章列国表，记载进入列祖叙事前的迦南境界。',
      },
      era_abraham: {
        periodTitle: '中青铜迦南城邦与高地游牧并存',
        approxDate: '约前 2000–1800 年',
        headline: '低地设防城邑林立，中央山地橡树牧场开阔',
        details: '沿海与河谷分布着撒冷、示剑、希伯仑、所多玛等城邑，而中央山脊森林与草场恰适合亚伯拉罕家族带领牛羊群支搭帐棚、筑立原石祭坛。',
        biblicalConnection: '创 12–23 章：示剑摩利橡树、伯特利山岭、撒冷王麦基洗德、希伯仑麦比拉洞以四百舍客勒银子成交。',
      },
      era_isaac_jacob: {
        periodTitle: '水井契约与跨河宗族盟誓',
        approxDate: '约前 1900–1750 年',
        headline: '南地水权极其珍贵，香料商道南北贯通',
        details: '半干旱的内盖夫（南地）与基拉耳谷依赖深挖地下水脉；跨约旦河经基列山北通大马士革与哈兰的“王道”驼铃不断。',
        biblicalConnection: '创 26 章以撒重掘亚伯拉罕水井立约；创 28–35 章雅各往返哈兰、基列山立石堆、雅博渡口毗努伊勒摔跤与示剑买地。',
      },
      era_joseph: {
        periodTitle: '国际沿海大道（Via Maris）香料与籴粮商旅',
        approxDate: '约前 1750–1600 年',
        headline: '基列乳香、没药驼队络绎南下埃及',
        details: '东地中海气候波动常引发连年旱灾，迦南高地一旦欠收，唯有人工灌溉的尼罗河三角洲有余粮可籴。',
        biblicalConnection: '创 37 章多坍米甸/以实玛利商队带香料胶漆没药下埃及；创 42–46 章迦南大饥荒促成雅各全家七十人迁入歌珊地。',
      },
    },
  },
  {
    id: 'mesopotamia',
    name: '两河流域 · 苏美尔与巴比伦',
    region: '底格里斯河—幼发拉底河',
    mapX: 46.5,
    mapY: 44.0,
    lon: 44.5,
    lat: 32.5,
    protoLon: 26.5,
    protoLat: 18.0,
    color: '#f97316',
    byEra: {
      era_primeval: {
        periodTitle: '苏美尔早期城邦与塔庙（Ziggurat）时代',
        approxDate: '创 2, 8, 10–11 章地理背景',
        headline: '楔形文字、烧砖石漆建筑与阶梯通天塔庙',
        details: '两河下游冲积平原无山石，先民发明窑烧泥砖与天然沥青（石漆）黏合剂，在乌鲁克、埃里都、巴比伦兴建高耸的阶梯塔庙。',
        biblicalConnection: '创 11:3 “拿砖当石头，又拿石漆当灰泥”。经文列出建城的材料，城塔遗址未定。',
      },
      era_abraham: {
        periodTitle: '乌尔第三王朝更迭至伊辛-拉尔萨时期',
        approxDate: '约前 2000–1800 年',
        headline: '吾珥大都会繁华鼎盛与阿摩利人迁徙潮',
        details: '乌尔遗址留存王陵和塔庙，可供了解古代两河流域的城市生活。',
        biblicalConnection: '创 11:31 他拉带亚伯兰出迦勒底的吾珥北迁哈兰；创 14 章埃兰王基大老玛联合示拿王暗拉菲等四王远征死海五王。',
      },
      era_isaac_jacob: {
        periodTitle: '古巴比伦王国（汉谟拉比时代）与马里文书',
        approxDate: '约前 1900–1750 年',
        headline: '马里与努兹的古代文书',
        details: '马里与努兹各有出土文书，可供了解不同地方的宫廷事务与家庭生活。',
        biblicalConnection: '创31章记雅各陈述二十年服事的经历，也记拉结藏起神像。拉结的动机未载。',
      },
      era_joseph: {
        periodTitle: '古巴比伦晚期与亚述商站网络',
        approxDate: '约前 1750–1600 年',
        headline: '巴比伦天文历法积累，北方强邻叩关',
        details: '汉谟拉比王朝后期统治力渐衰，海地王朝在南方崛起，北方赫梯与胡里安势力南扩，两河与黎凡特保持远程驼队贸易。',
        biblicalConnection: '创世记后段记约瑟和雅各家先后迁往埃及，并以约瑟的遗命收束。',
      },
    },
  },
  {
    id: 'egypt',
    name: '尼罗河流域 · 古埃及文明',
    region: '上下埃及与尼罗河三角洲',
    mapX: 33.5,
    mapY: 52.5,
    lon: 31.2,
    lat: 29.8,
    protoLon: 12.0,
    protoLat: 11.5,
    color: '#38bdf8',
    byEra: {
      era_primeval: {
        periodTitle: '早王朝统一至古王国金字塔时代',
        approxDate: '创 10:6, 13–14 麦西（埃及）宗族',
        headline: '上下埃及统一、圣书体文字与吉萨大金字塔落成',
        details: '尼罗河定期泛滥孕育出高度集权的王室灌溉体系；吉萨金字塔是古王国留下的建筑。',
        biblicalConnection: '创10:6、13–14 在含的后裔中列出麦西及其宗族。',
      },
      era_abraham: {
        periodTitle: '埃及中王国鼎盛期（第十二王朝）',
        approxDate: '约前 1991–1802 年',
        headline: '贝尼哈桑古墓壁画实录闪米特家族入埃及场景',
        details: '中王国法老重修西奈东境“统治者之墙”边防站，第十二王朝贝尼哈桑（Beni Hasan）墓室彩绘逼真描绘了身着彩色羊毛织衣、牵驴携琴的37名迦南闪族首领“阿比沙”一行入境贸易。',
        biblicalConnection: '创 12:10 “那地遭遇饥荒，因饥荒甚大，亚伯兰就下埃及去寄居”。壁画可作为古埃及接待远来人群的背景参照。',
      },
      era_isaac_jacob: {
        periodTitle: '中王国晚期（第十二末至第十三王朝）',
        approxDate: '约前 1800–1720 年',
        headline: '尼罗河东三角洲闪族定居者显著增多',
        details: '埃及文献（如布鲁克林纸草）记载当时贵族府邸中有大量来自西北闪语区的男女家仆与管事，尼罗河水位观测站严密监测每年涨水高度以防饥荒。',
        biblicalConnection: '创 26:2 神嘱咐以撒在饥荒中“不要下埃及去”，留在基拉耳承受圣约试炼。',
      },
      era_joseph: {
        periodTitle: '中王国末至第二中间期（东三角洲繁荣期）',
        approxDate: '约前 1750–1600 年',
        headline: '东三角洲王城毗邻歌珊，王室粮仓、细麻衣金链与战车齐备',
        details: '此阶段埃及行政中心靠近东三角洲（阿瓦里斯/兰塞一带），闪米特背景官员可晋升宰相高位；轻型双轮马拉战车、印章戒指、安城（赫利奥波利斯）太阳祭司贵族及香料木乃伊防腐术均已完备。',
        biblicalConnection: '创 41:42–43 法老赐戒指、细麻衣、金链与副车；创 45:10 歌珊地就近照应王宫；创 50:2–3 埃及医官用四十天为以色列薰尸。',
      },
    },
  },
  {
    id: 'anatolia_aegean',
    name: '小亚细亚赫人与爱琴米诺斯',
    region: '安纳托利亚高原 · 克里特岛',
    mapX: 32.0,
    mapY: 37.5,
    lon: 29.0,
    lat: 38.2,
    protoLon: 13.5,
    protoLat: 25.0,
    color: '#a78bfa',
    byEra: {
      era_primeval: {
        periodTitle: '安纳托利亚早期青铜聚落与海岛航海兴起',
        approxDate: '创 10:2–5 雅弗诸岛国谱系',
        headline: '黑曜石与青铜冶炼活跃，爱琴海岛屿帆船通航',
        details: '小亚细亚高原矿藏丰富，爱琴海基克拉泽斯群岛与克里特岛开启地中海早期海上贸易网络。',
        biblicalConnection: '创 10:4–5 记载雅汪（希腊爱奥尼亚词源）、基提（塞浦路斯）等“海岛分开居住，各随自己的方言宗族立国”。',
      },
      era_abraham: {
        periodTitle: '卡内什商贸泥版期与克里特老王宫时代',
        approxDate: '约前 2000–1800 年',
        headline: '赫人城邦银矿贸易发达，克里特诺萨斯迷宫王宫初建',
        details: '安纳托利亚卡内什出土数万块亚述商人泥版，白银按“舍客勒”称重作为通用货币；赫人（赫梯先民）氏族商业触角延伸至叙利亚与迦南山地。',
        biblicalConnection: '创 23:10–16 亚伯拉罕在希伯仑城门口按“商人通用的银子”平了四百舍客勒向赫人以弗仑买下麦比拉田和洞，也包括田地四围的树木。',
      },
      era_isaac_jacob: {
        periodTitle: '赫梯诸侯兼并前夜与米诺斯新王宫盛世',
        approxDate: '约前 1900–1750 年',
        headline: '克里特壁画海洋文明鼎盛，地中海锡铜商船往返黎凡特',
        details: '克里特米诺斯商船抵达叙利亚乌加里特与迦南港口，交易雪松木、橄榄油与紫红染料。',
        biblicalConnection: '创 26:34; 27:46 以扫娶迦南地赫人女子为妻，令以撒与利百加忧心圣约血脉分别，促成雅各北上哈兰娶亲。',
      },
      era_joseph: {
        periodTitle: '赫梯古王国建立与希腊迈锡尼崛起',
        approxDate: '约前 1700–1600 年',
        headline: '哈图沙成为赫梯强国都城，迈锡尼黄金竖井墓兴起',
        details: '赫梯国王拉巴尔那与哈图西里一世统一安纳托利亚，公元前1595年甚至南下远征攻破古巴比伦城，改写近东格局。',
        biblicalConnection: '创46章记雅各全家迁往埃及。本卡中的安纳托利亚与爱琴海历史作为独立背景。',
      },
    },
  },
  {
    id: 'indus',
    name: '印度河流域 · 哈拉帕文明',
    region: '印度河与萨拉斯瓦蒂河平原',
    mapX: 61.5,
    mapY: 49.5,
    lon: 68.5,
    lat: 27.3,
    protoLon: 42.0,
    protoLat: 6.5,
    color: '#34d399',
    byEra: {
      era_primeval: {
        periodTitle: '早期哈拉帕农耕筑城阶段',
        approxDate: '约前 3300–2600 年',
        headline: '棉花驯化、标准比例泥砖与早期规划市镇出现',
        details: '印度河平原先民率先驯化棉花与瘤牛，建立起统一砖块长宽高比例（4:2:1）的早期城垣聚落。',
        biblicalConnection: '《创世记》未交代印度河流域这些聚落的年代。',
      },
      era_abraham: {
        periodTitle: '成熟哈拉帕文明巅峰（摩亨佐-达罗）',
        approxDate: '约前 2600–1900 年',
        headline: '棋盘街道、大浴池与跨地区贸易',
        details: '印度河流域城市留存排水设施、印章和珠饰。遗物可供了解当地工艺与贸易。',
        biblicalConnection: '创11–12章记他拉一家离开吾珥，亚伯兰后来从哈兰往迦南。古城遗物提供区域背景。',
      },
      era_isaac_jacob: {
        periodTitle: '哈拉帕晚期城市转型与内陆扩散',
        approxDate: '约前 1900–1700 年',
        headline: '河流改道与季风减弱引发大城市人口向东迁移',
        details: '摩亨佐-达罗等大型中心城池逐渐缩减，聚落向恒河上游与古吉拉特半岛分散，海上远程贸易随之放缓。',
        biblicalConnection: '创12、26、41章分别记载饥荒，具体气候事件与日期未载。',
      },
      era_joseph: {
        periodTitle: '后哈拉帕地方文化期',
        approxDate: '约前 1700–1500 年',
        headline: '彩绘灰陶与村落农牧形态延续，静待南亚铁器时代前奏',
        details: '印度河大型印章文字退出历史舞台，南亚次大陆进入多中心农牧聚落融合期。',
        biblicalConnection: '本卡讲述印度河流域的聚落历史。创49–50章讲述雅各的祝福、安葬及约瑟的遗命。',
      },
    },
  },
  {
    id: 'china_yellow_river',
    name: '黄河与长江 · 龙山至夏代二里头',
    region: '黄河流域的古代聚落与城址',
    mapX: 80.5,
    mapY: 43.0,
    lon: 112.5,
    lat: 34.6,
    protoLon: 64.0,
    protoLat: 24.5,
    color: '#f43f5e',
    byEra: {
      era_primeval: {
        periodTitle: '仰韶晚期 · 良渚水城玉礼 · 龙山万邦筑城',
        approxDate: '约前 3300–2000 年',
        headline: '良渚大型水利工程与玉琮礼制，黄河陶寺观象台与石峁巨石城',
        details: '长江下游良渚修筑外围水坝与莫角山宫殿台基，黄河中游山西陶寺出现夯土大城、二十节气观象台与朱书扁壶，陕西石峁筑起宏伟石城垣。',
        biblicalConnection: '创4章也记建城、音乐和铜铁工巧。黄河流域的考古分期属于独立的历史背景。',
      },
      era_abraham: {
        periodTitle: '夏代纪年早期 · 新砦期向二里头一期演进',
        approxDate: '约前 2000–1800 年（大禹治水传统纪年至夏初）',
        headline: '中原广域王权国家孕育，嵩山南北城址群整合',
        details: '传统夏代纪年起点（约前2070年）至洛阳偃师二里头遗址兴起：中轴线宫城规划初现，粟稻混作与家畜（猪牛羊）饲养体系成熟。',
        biblicalConnection: '创12章记亚伯兰前往示剑和伯特利附近。该段落与中国古代遗址的时间对应未定。',
      },
      era_isaac_jacob: {
        periodTitle: '二里头文化鼎盛期（二期—三期，“最早的中国”）',
        approxDate: '约前 1800–1680 年',
        headline: '井字形大道宫殿区、绿松石龙形器与最早青铜礼器群（爵、斝）',
        details: '洛阳盆地二里头都邑达300万平方米，设官营铸铜与绿松石作坊，铸造出东亚最早的复合范青铜容器“乳钉纹铜爵”，礼乐制度定型。',
        biblicalConnection: '创28–32章按雅各去哈兰与返乡的顺序叙述。二里头遗址的年代作为独立历史背景。',
      },
      era_joseph: {
        periodTitle: '夏商更替前夕（二里头四期至偃师/郑州早商兴起）',
        approxDate: '约前 1700–1600 年',
        headline: '二里头晚期与早商城垣（偃师商城、郑州商城）交替崛起',
        details: '公元前1600年前后商汤灭夏，中原涌现规模宏大的夯土城墙与青铜鼎鬲礼器体系，甲骨文的前身刻划符号持续演进。',
        biblicalConnection: '创41章明记约瑟三十岁时开始为法老办事。中国早期王朝的历史分期与经文的相对年序各有依据。',
      },
    },
  },
  {
    id: 'steppe_europe',
    name: '西欧巨石阵与欧亚草原车马网',
    region: '不列颠群岛 · 黑海—乌拉尔草原',
    mapX: 23.0,
    mapY: 27.5,
    lon: -1.8,
    lat: 51.2,
    protoLon: -5.0,
    protoLat: 36.0,
    color: '#94a3b8',
    byEra: {
      era_primeval: {
        periodTitle: '巨石阵早期环沟与颜那亚游牧扩散',
        approxDate: '约前 3000–2200 年',
        headline: '不列颠索尔兹伯里圆形土垣立石，黑海草原驯马与四轮牛车',
        details: '西欧沿海兴起巨石纪念碑传统，黑海—里海草原游牧民驾驭四轮实心木轮重车迁徙。',
        biblicalConnection: '呼应创 10 章人类宗族向北方与海岛远方延展的广阔历史图景。',
      },
      era_abraham: {
        periodTitle: '巨石阵砂岩三石塔主环建成 · 辛塔什塔辐条战车发明',
        approxDate: '约前 2000–1800 年',
        headline: '乌拉尔草原发明轻便辐条轮双马拉车，引发欧亚交通革命',
        details: '英国巨石阵立起标志性的巨型砂岩门字形石环对准夏至日出；同时中亚辛塔什塔文化发明轻型辐条车轮，数百年间南传近东、埃及与中国。',
        biblicalConnection: '创41:43与50:9 都提到车辆。经文没有交代车的制造技术或来源。',
      },
      era_isaac_jacob: {
        periodTitle: '中欧乌涅季采青铜琥珀之路',
        approxDate: '约前 1900–1700 年',
        headline: '内布拉星象铜盘时代，波罗的海琥珀南输地中海',
        details: '欧洲内陆形成贯通南北的琥珀与锡铜贸易古道，天文历法观测水平超乎想象（如德国出土镶金日月星团的内布拉星盘）。',
        biblicalConnection: '古人仰望星空既记录节令（创 1:14 作记号定节令），而在圣经启示中，亚伯拉罕与雅各更认识那位造众星并数点星宿之名立约的独一真神（创15:5）。',
      },
      era_joseph: {
        periodTitle: '战车技术席卷欧亚大陆东西两端',
        approxDate: '约前 1750–1600 年',
        headline: '从埃及尼罗河、小亚细亚直到东亚草原，青铜车马时代全面来临',
        details: '辐条马车迅速装备埃及、赫梯与巴比伦王室贵族，并继续沿草原走廊东传，为晚商殷墟马车坑奠定技术渊源。',
        biblicalConnection: '创 45:19,27 法老派埃及车辆接雅各，雅各“看见约瑟打发来接他的车辆，心就苏醒了”；创 50:9 更有“车辆马兵”护送雅各归葬希伯仑！',
      },
    },
  },
  {
    id: 'americas_caral_olmec',
    name: '地球另一侧 · 美洲卡拉尔与奥尔梅克前身',
    region: '南美秘鲁苏佩河谷 · 中美洲古聚落',
    mapX: 8.0,
    mapY: 58.0,
    lon: -77.5,
    lat: -10.9,
    protoLon: -54.0,
    protoLat: -8.0,
    color: '#fb7185',
    byEra: {
      era_primeval: {
        periodTitle: '白令陆桥先民迁徙与卡拉尔（Caral）圣城初兴',
        approxDate: '约前 3000–2500 年',
        headline: '转动地球看背面：秘鲁苏佩河谷筑起美洲最古老阶梯土石台基！',
        details: '人类宗族分散全地后，远古先民经北方白令陆桥迁入美洲；南美秘鲁卡拉尔-苏佩文明（Caral-Supe）筑起大型下沉圆形广场与阶梯平顶台基，种植棉花与葫芦，使用结绳记事（Quipu）雏形。',
        biblicalConnection: '创10–11章叙述家族分散。经文没有描述迁往美洲的路线和时期。',
      },
      era_abraham: {
        periodTitle: '秘鲁卡拉尔盛期与中美洲玉米全面驯化',
        approxDate: '约前 2000–1800 年',
        headline: '与埃及金字塔、吾珥大塔庙同时代矗立在西半球的卡拉尔巨构',
        details: '当亚伯拉罕行走在迦南山地时，地球另一侧的秘鲁沿海已有近30座无战乱围墙的礼仪聚落，渔农交换繁荣；墨西哥高地玉米、豆类与南瓜农业定型。',
        biblicalConnection: '帮助玩家转动圆地球直观看到：公元前2000年不仅中东与中国有古文明，西半球同样有人类族群繁衍生息。',
      },
      era_isaac_jacob: {
        periodTitle: '安第斯早期陶器期与太平洋沿岸航海采集',
        approxDate: '约前 1900–1750 年',
        headline: '安第斯高地骆马驯养与灌溉渠系扩展',
        details: '受厄尔尼诺气候波动影响，秘鲁沿海聚落向内陆河谷转移并发展出彩绘陶器与早期引水渠工程。',
        biblicalConnection: '创26、41章记饥荒。此卡记录美洲的历史背景，两者的时间对应未定。',
      },
      era_joseph: {
        periodTitle: '中美洲奥尔梅克（Olmec）前夕莫卡亚礼仪聚落',
        approxDate: '约前 1750–1600 年',
        headline: '太平洋沿岸帕索德拉阿马达大型议事厅与可可饮品出现',
        details: '墨西哥恰帕斯与海湾地区形成等级村落、球场雏形与精美陶器，孕育着日后的奥尔梅克文明。',
        biblicalConnection: '创41章讲述约瑟储粮。此卡呈现美洲聚落本身的历史。',
      },
    },
  },
  {
    id: 'oceania_austronesian',
    name: '跨海远航 · 古南岛先民与澳洲岩画',
    region: '西太平洋岛链 · 古萨胡尔陆架',
    mapX: 90.0,
    mapY: 66.0,
    lon: 128.0,
    lat: -6.5,
    protoLon: 76.0,
    protoLat: -18.0,
    color: '#2dd4bf',
    byEra: {
      era_primeval: {
        periodTitle: '海平面较低期的古陆桥迁徙与澳洲古老岩画',
        approxDate: '太古分散期至前 2500 年',
        headline: '趁冰期低海平面浅海陆架，远古族群跨越岛链抵达南方大陆',
        details: '史前低海平面时期，巽他古陆与萨胡尔古陆仅隔狭窄海峡，先民乘独木舟跨越岛链，在岩壁上留下赭石手印与狩猎叙事画。',
        biblicalConnection: '创10:5提到海岛分住。经文没有列出迁往太平洋岛屿的路线。',
      },
      era_abraham: {
        periodTitle: '台湾至吕宋海峡双体边架艇航海启航',
        approxDate: '约前 2000–1800 年',
        headline: '人类史上最辽阔的星象航海迁徙序幕拉开',
        details: '先民凭借季风、洋流与夜间星辰导航，驾驶边架独木舟从东亚东南沿海跨过巴士海峡进入菲律宾群岛。',
        biblicalConnection: '创 1:14 提到天上的光体用来作记号并定节令。航海辨位属于这张卡片介绍的历史背景。',
      },
      era_isaac_jacob: {
        periodTitle: '东南亚岛屿红衣陶聚落扩散',
        approxDate: '约前 1900–1750 年',
        headline: '芋头、山药与面包果随航海家族传遍热带海岛',
        details: '航海家族携带农作物种苗与家禽跨越苏拉威西与摩鹿加群岛。',
        biblicalConnection: '与近东列祖赶着羊群陆路迁徙相映成趣，展现全地人类生养众多。',
      },
      era_joseph: {
        periodTitle: '拉皮塔（Lapita）远洋航海文化前夜',
        approxDate: '约前 1750–1500 年',
        headline: '俾斯麦群岛黑曜石海上交换网形成，即将驶向南太平洋深处',
        details: '精美的齿纹印纹陶与远洋双体帆船技术成熟，人类即将踏足美拉尼西亚与波利尼西亚万千海岛。',
        biblicalConnection: '从近东歌珊地到太平洋万岛，全地皆在创造主护理之下。',
      },
    },
  },
];
