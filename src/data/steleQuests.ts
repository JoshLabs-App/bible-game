import { plateUvToGrid, SINAI_3D_LANDMARKS } from '../assets/terrainPlates';
import { GENESIS_50_PLANS } from './genesis50ChaptersPlan';
import { GUIDED_CHAPTER_SCRIPTS } from './guidedCreationChapters';
import { GENESIS_CHAPTER_VERSES } from './genesisScriptureData';
import { GLOBAL_ERAS, MIDDLE_EAST_SITES } from './worldGeographyAndEras';

export interface SteleQuizOption {
  label: string;
  sub?: string;
  isCorrect: boolean;
  feedback: string;
}

export interface SteleQuestItem {
  id: string;
  chapter: number;
  beatIndex?: number;
  beatId?: string;
  steleName: string;
  verseRef: string;
  gx: number;
  gy: number;
  basePoints: number;
  question: string;
  verseQuote: string;
  options: SteleQuizOption[];
}

export interface ScholarRankMeta {
  id: 'shepherd' | 'scribe' | 'watchman' | 'scholar';
  title: string;
  minPoints: number;
  rewardName: string;
  rewardDesc: string;
}

export const SCHOLAR_RANKS: ScholarRankMeta[] = [
  {
    id: 'shepherd',
    title: '旷野牧人',
    minPoints: 0,
    rewardName: '何烈牧羊木杖',
    rewardDesc: '手执旷野皂荚木杖，自由畅游全书 50 章山川沙盘',
  },
  {
    id: 'scribe',
    title: '会幕执笔人',
    minPoints: 140,
    rewardName: '摩西金辉权杖特效',
    rewardDesc: '沙盘中摩西与先祖手杖绽放金色圣言微芒',
  },
  {
    id: 'watchman',
    title: '五经守护者',
    minPoints: 420,
    rewardName: '圣地琥珀金光环',
    rewardDesc: '角色脚下常驻流动的圣地金色波纹光环',
  },
  {
    id: 'scholar',
    title: '圣约博学者',
    minPoints: 900,
    rewardName: '五经书卷荣耀金徽',
    rewardDesc: '角色头顶浮现五经金印徽记与柔和圣言微芒',
  },
];

const GUIDED_BEAT_STELES: SteleQuestItem[] = [
  {
    id: 'stele_ch1_b0_sinai',
    chapter: 1,
    beatIndex: 0,
    beatId: 'ch1_b0_sinai',
    steleName: '何烈荆棘呼召碑',
    verseRef: '出 3:1–5 · 创 1:1',
    ...SINAI_3D_LANDMARKS.sideStele,
    basePoints: 50,
    question: '为什么《创世记》开篇不从埃及宫廷讲起，却先聚焦在何烈山荆棘火焰前蒙召的摩西，向旷野百姓宣讲「起初神创造天地」？',
    verseQuote: '神从荆棘里呼叫说：「摩西！摩西！……当把你脚上的鞋脱下来，因为你所站之地是圣地。」（出 3:4–5）',
    options: [
      {
        label: '向刚出埃及四百年偶像环境的以色列民显明：救赎他们的耶和华并非部落小神，而是创造宇宙天地万物的独一真神',
        sub: '连接出埃及救赎与创世记作者背景',
        isCorrect: true,
        feedback: '精准透彻！领百姓出埃及的自有永有者，正是创造天地的主，五经首尾合拢。',
      },
      {
        label: '因为摩西只是抄写了古埃及太阳神拉与尼罗河诸神争战造天地的神话传说',
        sub: '混淆圣经创造论与古近东多神神话',
        isCorrect: false,
        feedback: '恰恰相反！创世记第 1 章每一天都在正面拆毁埃及太阳神与巴比伦海怪神话。',
      },
    ],
  },
  {
    id: 'stele_ch1_b1_day1',
    chapter: 1,
    beatIndex: 1,
    beatId: 'ch1_b1_day1',
    steleName: '头一日破暗圣卷碑',
    verseRef: '创世记 1:1–5',
    ...plateUvToGrid('abyss', 0.64, 0.64),
    basePoints: 50,
    question: '细察创世记 1:3–5 与 1:14–19 的先后次序：神在「头一日」就造出了光并分出昼夜，但太阳月亮却是「第四日」才造，这显明什么？',
    verseQuote: '神说：「要有光」，就有了光。神看光是好的，就把光暗分开了。（创 1:3–4）',
    options: [
      {
        label: '光与昼夜节律的源头是神自己和祂大能的话语，根本不依赖古人所膜拜的太阳神',
        sub: '参创 1:3 与启示录 21:23',
        isCorrect: true,
        feedback: '一针见血！还没有太阳之前神一句话就有光，彻底打破了古埃及对太阳神的迷信。',
      },
      {
        label: '头一日深渊水怪与神大战三天三夜，摩擦生出了闪电火花',
        sub: '古巴比伦《埃努玛·埃利什》神话桥段',
        isCorrect: false,
        feedback: '圣经中深渊（Tehom）毫无神性，神的灵平静运行在水面上，唯凭话语创造光。',
      },
    ],
  },
  {
    id: 'stele_ch1_b2_day2',
    chapter: 1,
    beatIndex: 2,
    beatId: 'ch1_b2_day2',
    steleName: '第二日穹苍圣卷碑',
    verseRef: '创世记 1:6–8',
    ...plateUvToGrid('abyss', 0.66, 0.58),
    basePoints: 50,
    question: '经文细读考眼力：为什么创世六日里唯独「第二日（分开上下水）」结束时没有写「神看着是好的」，而第三日却写了两次？',
    verseQuote: '神就造出空气，将空气以下的水、空气以上的水分开了。事就这样成了。（创 1:7）',
    options: [
      {
        label: '因为「治水开辟栖居空间」的工程在第二日只完成一半，直到第三日聚水露出旱地才彻底完工，故第三日连赞两次「是好的」',
        sub: '严谨的希伯来叙事结构细节',
        isCorrect: true,
        feedback: '太敏锐了！1:10 旱地露出时补上第一次「神看着是好的」，1:12 蔬果长成再赞第二次！',
      },
      {
        label: '因为天空云雨归迦南风暴神巴力掌管，所以第二日的天空不算美好',
        sub: '违背独一造物主掌管天象的真理',
        isCorrect: false,
        feedback: '创 1:8 明言「神称空气为天」，命名权完全属于耶和华，巴力毫无地位。',
      },
    ],
  },
  {
    id: 'stele_ch1_b3_day3',
    chapter: 1,
    beatIndex: 3,
    beatId: 'ch1_b3_day3',
    steleName: '第三日海陆草木碑',
    verseRef: '创世记 1:9–13',
    ...plateUvToGrid('creation', 0.60, 0.64),
    basePoints: 50,
    question: '创 1:11–12 反复强调植物「结种子的菜蔬、结果子的树木，各从其类，果子都包着核」，这向务农的百姓传递了什么真理？',
    verseQuote: '地发生了青草和结种子的菜蔬，各从其类；并结果子的树木，各从其类；果子都包着核。神看着是好的。（创 1:12）',
    options: [
      {
        label: '神早已把生生不息的繁衍法则写进每一颗种子与果核里，庄稼丰收无需靠迦南神庙的邪淫丰饶祭祀',
        sub: '生命秩序源于创造主的智慧设计',
        isCorrect: true,
        feedback: '回答精彩！种子包在核里的稳定法则，让百姓安心耕作、单单感恩造物主。',
      },
      {
        label: '植物每年冬天死去，必须靠人哭泣献祭唤醒地母神才能重新发芽',
        sub: '古近东巴力与亚舍拉丰饶崇拜迷思',
        isCorrect: false,
        feedback: '圣经特意指出「果子都包着核、各从其类」，否定异教季节死而复生巫术。',
      },
    ],
  },
  {
    id: 'stele_ch1_b4_day4',
    chapter: 1,
    beatIndex: 4,
    beatId: 'ch1_b4_day4',
    steleName: '第四日大小二光碑',
    verseRef: '创世记 1:14–19',
    ...plateUvToGrid('creation', 0.50, 0.45),
    basePoints: 50,
    question: '为什么摩西在创 1:16 刻意不写当时家喻户晓的「太阳（Shemesh）」「月亮（Yareach）」名字，而只称它们为「两个大光：大的管昼，小的管夜」？',
    verseQuote: '于是神造了两个大光，大的管昼，小的管夜，又造众星，就把这些光摆列在天空，普照在地上。（创 1:16–17）',
    options: [
      {
        label: '因为在希伯来邻邦语言中「日、月」直接就是太阳神与月神的名字；称其为受造灯具「大光、小光」可彻底去神化，说明它们只是报时定节令的仆役',
        sub: '古近东去偶像化（Polemic）经典手笔',
        isCorrect: true,
        feedback: '满分考据！连「又造众星」在希伯来原文也仅用寥寥二字带过，破除巴比伦占星术！',
      },
      {
        label: '因为当时古人还没有给太阳和月亮起名字',
        sub: '不符合历史语言事实',
        isCorrect: false,
        feedback: '希伯来文早有 Shemesh 与 Yareach 二词，创 1 章是刻意避开异教神名以彰显唯独神是主！',
      },
    ],
  },
  {
    id: 'stele_ch1_b5_day5',
    chapter: 1,
    beatIndex: 5,
    beatId: 'ch1_b5_day5',
    steleName: '第五日深海百鸟碑',
    verseRef: '创世记 1:20–23',
    ...plateUvToGrid('creation', 0.60, 0.50),
    basePoints: 50,
    question: '创 1:21 特意点名「神就造出大鱼（Tanninim）」，并首次在创世记中赐下「滋生繁多」的祝福，这有什么深意？',
    verseQuote: '神就造出大鱼和水中所滋生各样有生命的动物，各从其类；又造出各样飞鸟，各从其类。（创 1:21）',
    options: [
      {
        label: '迦南神话里令人生畏的深海巨兽（Tanninim），在圣经里不过是神亲手造出来在海里欢跃并蒙神赐福的普通受造生物',
        sub: '参创 1:21–22 与诗篇 104:26',
        isCorrect: true,
        feedback: '完全正确！诗篇 104:26 甚至说鳄鱼/海兽是神「所造来在其中嬉戏的」！',
      },
      {
        label: '深海大鱼是与神势均力敌的混沌反派，人类出海必须向海怪献祭',
        sub: '乌加里特与巴比伦海怪迷思',
        isCorrect: false,
        feedback: '创 1:21 用最高级的创造动词「Bara」直接宣告：连大鱼也是神从无造有的受造物！',
      },
    ],
  },
  {
    id: 'stele_ch1_b6_day6',
    chapter: 1,
    beatIndex: 6,
    beatId: 'ch1_b6_day6',
    steleName: '第六日神之形像碑',
    verseRef: '创世记 1:24–31',
    ...plateUvToGrid('creation', 0.36, 0.58),
    basePoints: 50,
    question: '对比古埃及「唯独法老一人被称为神明的形像」，创世记 1:26–27 怎样定义了全人类的尊严与使命？',
    verseQuote: '神就照着自己的形像造人，乃是照着他的形像造男造女。（创 1:27）',
    options: [
      {
        label: '不分君王平民、不分男女，每一个人都是照着神的形像与样式受造的尊贵管家，奉命治理看守全地，且神看一切所造的「都甚好」',
        sub: '全人类平等尊严的圣经基石',
        isCorrect: true,
        feedback: '答对了！从前在埃及烧砖为奴的百姓听到这句话，立刻明白自己在神眼中何等尊贵！',
      },
      {
        label: '神造人只是因为诸神厌倦了挖水渠种地，所以捏泥人来做苦工供养神明',
        sub: '两河《阿特拉哈西斯》造人神话',
        isCorrect: false,
        feedback: '圣经正好颠倒过来：不是人做饭养活神，而是神在 1:29 把遍地菜蔬美果赐给人作食物！',
      },
    ],
  },
  {
    id: 'stele_ch2_b0_sabbath',
    chapter: 2,
    beatIndex: 0,
    beatId: 'ch2_b0_sabbath',
    steleName: '第七日圣安息金碑',
    verseRef: '创世记 2:1–3',
    ...plateUvToGrid('eden', 0.63, 0.54),
    basePoints: 50,
    question: '人类在第六日受造后，睁开眼迎来的第一个完整日子就是「第七日圣安息」；且全圣经第一个被「分别为圣」的事物是什么？',
    verseQuote: '神赐福给第七日，定为圣日；因为在这日，神歇了他一切创造的工，就安息了。（创 2:3）',
    options: [
      {
        label: '第一个分别为圣的不是一座山或神庙，而是「第七日的时间」——人先白白进入神的安息与团契，再从安息出发去工作，绝非法老手下永不停息的苦奴',
        sub: '恩典先于劳作的圣约节律',
        isCorrect: true,
        feedback: '太深刻了！「先安息、后工作」，这是圣经给忙碌焦虑世代最宝贵的自由礼物。',
      },
      {
        label: '神因为连续六天造天地耗尽了体力，不得不睡一觉恢复元气',
        sub: '以受造物的有限揣测全能者',
        isCorrect: false,
        feedback: '以赛亚书 40:28 明言创造地极的主并不疲乏也不困倦；「歇工（Shavat）」是完工登基享安息！',
      },
    ],
  },
  {
    id: 'stele_ch2_b1_adam_eden',
    chapter: 2,
    beatIndex: 1,
    beatId: 'ch2_b1_adam_eden',
    steleName: '尘土吹气立约碑',
    verseRef: '创世记 2:4–9',
    ...plateUvToGrid('eden', 0.63, 0.58),
    basePoints: 50,
    question: '为什么创世记第 1 章全程称「神（Elohim）」，一进入 2:4 却合称为「耶和华神（YHWH Elohim）」并细写抟土吹气？',
    verseQuote: '耶和华神用地上的尘土造人，将生气吹在他鼻孔里，他就成了有灵的活人，名叫亚当。（创 2:7）',
    options: [
      {
        label: '将宇宙全能创造主（Elohim）与西奈山立约救赎主（耶和华）合二为一，显明造天地的至高神同时像窑匠般俯身与人面对面吹入生命气息',
        sub: '超越性与亲密性的完美统一',
        isCorrect: true,
        feedback: '精辟！全能的造物主正是那位亲近你、将生命气息赐给你的立约之主。',
      },
      {
        label: '因为第 1 章和第 2 章讲的是两位互不相识的不同神明',
        sub: '割裂五经叙事统一性',
        isCorrect: false,
        feedback: '创 2:4 特意把两个名字连写为「耶和华神」，正是为了宣告二者乃是同一位真神！',
      },
    ],
  },
  {
    id: 'stele_ch2_b2_rivers',
    chapter: 2,
    beatIndex: 2,
    beatId: 'ch2_b2_rivers',
    steleName: '伊甸四河珍宝碑',
    verseRef: '创世记 2:10–14',
    ...plateUvToGrid('eden', 0.50, 0.58),
    basePoints: 50,
    question: '创 2:10–14 记载比逊河环绕的哈腓拉地有「好金、珍珠（香脂）、红玛瑙」，并点名希底结河与伯拉河，这有什么意义？',
    verseQuote: '第一道名叫比逊，就是环绕哈腓拉全地的。在那里有金子，并且那地的金子是好的；在那里又有珍珠和红玛瑙。（创 2:11–12）',
    options: [
      {
        label: '既把伊甸锚定在真实近东两河地理中，又以黄金、珍珠与大祭司肩带所用的「红玛瑙」预示伊甸本是地上第一座神圣会幕原型',
        sub: '对照出埃及记 25, 28 章会幕圣物材料',
        isCorrect: true,
        feedback: '眼力惊人！后来摩西造会幕和祭司胸牌肩带所用的精金与红玛瑙，正是在重现伊甸圣所！',
      },
      {
        label: '只是随便编造的童话寻宝口诀，与后来亚伯拉罕迁徙的两河毫无关系',
        sub: '忽略希底结（底格里斯）与伯拉（幼发拉底）地理连续性',
        isCorrect: false,
        feedback: '希底结河与伯拉河贯穿整本圣经历史，证明创世记立足于真实时空大地！',
      },
    ],
  },
  {
    id: 'stele_ch2_b3_guard',
    chapter: 2,
    beatIndex: 3,
    beatId: 'ch2_b3_guard',
    steleName: '伊甸恩典界限碑',
    verseRef: '创世记 2:15–17',
    ...plateUvToGrid('eden', 0.50, 0.55),
    basePoints: 50,
    question: '对读创 2:16–17 神的原话与第 3 章蛇的试探，神颁布伊甸命令时真实的先后顺序是什么？',
    verseQuote: '耶和华神吩咐他说：「园中各样树上的果子，你可以随意吃，只是分别善恶树上的果子，你不可吃，因为你吃的日子必定死！」（创 2:16–17）',
    options: [
      {
        label: '神先赐下浩瀚自由的恩典「园中各样树上的果子，你可以随意吃」，然后才为保护人立下唯独一棵树的圣约界限',
        sub: '看穿第 3 章古蛇「神岂是真说不许吃所有果子」的谎言',
        isCorrect: true,
        feedback: '完全正确！记住这 99% 的慷慨恩典，到第 3 章你一眼就能识破古蛇的抹黑话术！',
      },
      {
        label: '神小气地禁止亚当吃园中绝大多数果子，并且把修理看守当作对人类的苦役惩罚',
        sub: '颠倒堕落前尊贵祭司职分与恩典次序',
        isCorrect: false,
        feedback: '堕落前「修理看守（Avad & Shamar）」正是祭司供职看守会幕的同一组希伯来荣耀动词！',
      },
    ],
  },
  {
    id: 'stele_ch2_b4_eve',
    chapter: 2,
    beatIndex: 4,
    beatId: 'ch2_b4_eve',
    steleName: '骨肉一体婚约碑',
    verseRef: '创世记 2:18–25',
    ...plateUvToGrid('eden', 0.50, 0.62),
    basePoints: 50,
    question: '神说「我要为他造一个配偶帮助他（Ezer Kenegdo）」，并在亚当沉睡时取肋骨「建造」夏娃，希伯来原文『帮助者（Ezer）』是什么意思？',
    verseQuote: '那人说：这是我骨中的骨，肉中的肉……因此，人要离开父母，与妻子连合，二人成为一体。（创 2:23–24）',
    options: [
      {
        label: '在旧约中「Ezer」多用来称呼神作以色列强有力的拯救与扶持者；配搭「Kenegdo（面对面相配）」，表明妻子是与丈夫尊严同等、彼此成全的骨肉盟友',
        sub: '参诗篇 121:2「我的帮助（Ezer）从造天地的耶和华而来」',
        isCorrect: true,
        feedback: '满分原义！神没用头骨也没用脚骨，乃用贴近心房的肋骨建造女人，设立一夫一妻神圣盟约。',
      },
      {
        label: '「帮助者」在原文指地位低一等的打杂仆役',
        sub: '受后世字面误读影响',
        isCorrect: false,
        feedback: '希伯来文 Ezer 绝无卑微之意，旧约 21 次出现中有 16 次直接指神自己对人的强力扶助！',
      },
    ],
  },
  {
    id: 'stele_ch33_b0_ranks',
    chapter: 33,
    beatIndex: 0,
    beatId: 'ch33_b0_ranks',
    steleName: '兄弟相见碑',
    verseRef: '创世记 33:3–4',
    ...plateUvToGrid('near_east', 0.338, 0.497),
    basePoints: 50,
    question: '安置好家眷后，雅各走在哪里？他怎样迎见以扫？',
    verseQuote: GENESIS_CHAPTER_VERSES[33].slice(2, 4).map((verse) => verse.t).join(''),
    options: [
      {
        label: '他走到家眷前头，向以扫七次俯伏。',
        isCorrect: true,
        feedback: '创 33:3–4 记载，雅各先上前七次俯伏，以扫跑来拥抱他。',
      },
      {
        label: '他跟在拉结和约瑟后面，等全家都下拜以后才上前。',
        isCorrect: false,
        feedback: '读创 33:3、6–7，看看雅各与家眷谁先上前。',
      },
    ],
  },
  {
    id: 'stele_ch33_b1_succoth',
    chapter: 33,
    beatIndex: 1,
    beatId: 'ch33_b1_gift_succoth',
    steleName: '疏割护送碑',
    verseRef: '创世记 33:13–14',
    ...plateUvToGrid('near_east', 0.326, 0.495),
    basePoints: 50,
    question: '雅各说要按谁的力量慢慢前行？',
    verseQuote: GENESIS_CHAPTER_VERSES[33].slice(12, 14).map((verse) => verse.t).join(''),
    options: [
      {
        label: '按群畜和孩子的力量。',
        isCorrect: true,
        feedback: '孩子们年幼、牛羊正在乳养，雅各担心催赶会害死群畜。',
      },
      {
        label: '按以扫和他的随从走路的速度。',
        isCorrect: false,
        feedback: '创 33:14 记载，雅各请以扫先走，自己按群畜和孩子的力量前行。',
      },
    ],
  },
  {
    id: 'stele_ch33_b2_shechem',
    chapter: 33,
    beatIndex: 2,
    beatId: 'ch33_b2_shechem_altar',
    steleName: '伊利伊罗伊以色列圣坛碑',
    verseRef: '创世记 33:19–20',
    ...plateUvToGrid('near_east', 0.307, 0.495),
    basePoints: 50,
    question: '雅各在示剑买了哪块地？他给那里的祭坛起了什么名字？',
    verseQuote: GENESIS_CHAPTER_VERSES[33].slice(18, 20).map((verse) => verse.t).join(''),
    options: [
      {
        label: '买了支帐棚的那块地，祭坛叫伊利伊罗伊以色列。',
        isCorrect: true,
        feedback: '雅各用一百块银子买下那块地。坛名含有雅各得到的新名字「以色列」（创 32:28）。',
      },
      {
        label: '买了棚养牲畜的地，祭坛叫毗努伊勒。',
        isCorrect: false,
        feedback: '毗努伊勒是雅各摔跤后给那地方起的名字（创 32:30）。读创 33:19–20 找到祭坛的名字。',
      },
    ],
  },
];

function buildChapter3To50Stele(ch: number): SteleQuestItem {
  const plan = GENESIS_50_PLANS[ch];
  const cp = plan.checkpoint;
  const verses = GENESIS_CHAPTER_VERSES[ch] || [];
  const era = GLOBAL_ERAS[plan.eraId];
  const site = MIDDLE_EAST_SITES[cp.siteId] || MIDDLE_EAST_SITES[plan.startSiteId] || MIDDLE_EAST_SITES.eden;
  const vNum = Math.max(1, Math.min(verses.length, cp.afterVerse));
  const vText = verses[vNum - 1]?.t || plan.subtitle;
  const anchor = plan.anchors[0];

  // 均匀错开各章石碑坐标，避免同一圣地多章重叠，且始终紧邻该章主圣地路旁
  const angle = ((ch * 137.5) * Math.PI) / 180;
  const radius = 2.45 + (ch % 3) * 0.45;
  const gx = Math.max(4, Math.min(72, Number((site.gx + Math.cos(angle) * radius).toFixed(2))));
  const gy = Math.max(4, Math.min(72, Number((site.gy + Math.sin(angle) * radius).toFixed(2))));

  if (cp.type === 'choice' && cp.choiceOptions && cp.choiceOptions.length >= 2) {
    return {
      id: `stele_ch${ch}`,
      chapter: ch,
      steleName: `第 ${ch} 章 · ${site.name}圣卷碑`,
      verseRef: `创世记 ${ch}:${vNum}`,
      gx,
      gy,
      basePoints: 50,
      question: `${cp.actionTitle} —— ${cp.actionPrompt}`,
      verseQuote: cp.choiceQuote || `${vText}（创 ${ch}:${vNum}）`,
      options: cp.choiceOptions.map((o) => ({
        label: o.label,
        sub: o.sub,
        isCorrect: o.isBiblical,
        feedback: o.feedback,
      })),
    };
  }

  const correctLabel = anchor
    ? `${anchor.title}：${anchor.note.slice(0, 66)}${anchor.note.length > 66 ? '……' : ''}`
    : `${plan.title}：${plan.subtitle}（于${site.name}见证神的信实应许）`;

  const wrongLabel =
    ch <= 11
      ? `这只是古近东自然神话传说，人靠高塔强权即可自救，与独一真神的圣约审判和怜悯无关`
      : ch <= 25
        ? `先祖在${site.name}完全凭个人兵力与异教占卜立足，并未筑坛求告耶和华或信靠神的应许`
        : ch <= 36
          ? `雅各家族全然倚靠人意诡计便能夺得祝福，无需在伯特利与雅博渡口经历神的管教与更新`
          : `约瑟家族遭遇的波折纯属命运巧合，与神「差我在你们以先来保全生命」的救赎主权无关`;

  return {
    id: `stele_ch${ch}`,
    chapter: ch,
    steleName: `第 ${ch} 章 · ${site.name}圣卷碑`,
    verseRef: `创世记 ${ch}:${vNum}`,
    gx,
    gy,
    basePoints: 50,
    question: `研读《创世记》第 ${ch} 章（${plan.title} · 同期参照：${era.name}），结合经文与历史地理，下列哪项准确道出了本章在【${site.name}】的核心圣约见证？`,
    verseQuote: `「${vText}」（创 ${ch}:${vNum}）`,
    options: [
      {
        label: correctLabel,
        sub: anchor ? `${anchor.tag} · 创 ${ch}:${anchor.verse}` : `${plan.toledotGroup} · 圣经原典印证`,
        isCorrect: true,
        feedback: anchor
          ? `印证圆满！${anchor.note}`
          : `完全正确！你在【${site.name}】准确把握了《创世记》第 ${ch} 章的救赎脉络。`,
      },
      {
        label: wrongLabel,
        sub: '偏离创世记圣约主线与原典见证',
        isCorrect: false,
        feedback: `请再细读上方《创世记》${ch}:${vNum} 经文：整卷创世记处处显明神在真实历史中掌权并持守圣约！`,
      },
    ],
  };
}

export const ALL_STELE_QUESTS: SteleQuestItem[] = [
  ...GUIDED_BEAT_STELES,
  ...Array.from({ length: 48 }, (_, idx) => idx + 3)
    .filter((ch) => ch !== 33)
    .map((ch) => buildChapter3To50Stele(ch)),
];

export const STELE_BY_ID: Record<string, SteleQuestItem> = Object.fromEntries(
  ALL_STELE_QUESTS.map((s) => [s.id, s])
);

const STELE_STORAGE_KEY = 'genesis_stele_quests_v1';

export interface SteleAnswerOutcome {
  isCorrect: boolean;
  feedback: string;
  newlySolved: boolean;
  pointsAwarded: number;
  firstTryBonus: number;
  newRankUnlocked: ScholarRankMeta | null;
}

export class SteleQuestStore {
  public solvedIds = new Set<string>();
  public wrongAttemptedIds = new Set<string>();
  public points = 0;

  constructor() {
    this.load();
  }

  public getCurrentRank(): ScholarRankMeta {
    let cur = SCHOLAR_RANKS[0];
    for (const r of SCHOLAR_RANKS) {
      if (this.points >= r.minPoints) cur = r;
    }
    return cur;
  }

  public getNextRank(): ScholarRankMeta | null {
    for (const r of SCHOLAR_RANKS) {
      if (this.points < r.minPoints) return r;
    }
    return null;
  }

  public isSolved(steleId: string): boolean {
    return this.solvedIds.has(steleId);
  }

  public getUnansweredCount(): number {
    return ALL_STELE_QUESTS.length - this.solvedIds.size;
  }

  public getUnansweredSteles(): SteleQuestItem[] {
    return ALL_STELE_QUESTS.filter((s) => !this.solvedIds.has(s.id));
  }

  public getSolvedSteles(): SteleQuestItem[] {
    return ALL_STELE_QUESTS.filter((s) => this.solvedIds.has(s.id));
  }

  public getSteleForScene(chapter: number, guidedBeatIndex = 0): SteleQuestItem | undefined {
    if (GUIDED_CHAPTER_SCRIPTS[chapter]) {
      const script = GUIDED_CHAPTER_SCRIPTS[chapter];
      const beat = script?.beats[guidedBeatIndex];
      if (beat) {
        return ALL_STELE_QUESTS.find((s) => s.beatId === beat.id);
      }
    }
    return STELE_BY_ID[`stele_ch${chapter}`];
  }

  public answerStele(steleId: string, optionIdx: number): SteleAnswerOutcome {
    const stele = STELE_BY_ID[steleId];
    if (!stele || !stele.options[optionIdx]) {
      return {
        isCorrect: false,
        feedback: '未找到该选项',
        newlySolved: false,
        pointsAwarded: 0,
        firstTryBonus: 0,
        newRankUnlocked: null,
      };
    }

    const opt = stele.options[optionIdx];
    if (!opt.isCorrect) {
      this.wrongAttemptedIds.add(steleId);
      this.save();
      return {
        isCorrect: false,
        feedback: opt.feedback,
        newlySolved: false,
        pointsAwarded: 0,
        firstTryBonus: 0,
        newRankUnlocked: null,
      };
    }

    if (this.solvedIds.has(steleId)) {
      return {
        isCorrect: true,
        feedback: `${opt.feedback}（本碑已盖印领奖，欢迎随时重温）`,
        newlySolved: false,
        pointsAwarded: 0,
        firstTryBonus: 0,
        newRankUnlocked: null,
      };
    }

    const prevRank = this.getCurrentRank();
    const firstTryBonus = this.wrongAttemptedIds.has(steleId) ? 0 : 20;
    const totalAward = stele.basePoints + firstTryBonus;
    this.solvedIds.add(steleId);
    this.points += totalAward;
    this.save();

    const afterRank = this.getCurrentRank();
    const newRankUnlocked = afterRank.id !== prevRank.id ? afterRank : null;

    return {
      isCorrect: true,
      feedback: opt.feedback,
      newlySolved: true,
      pointsAwarded: totalAward,
      firstTryBonus,
      newRankUnlocked,
    };
  }

  private save(): void {
    try {
      localStorage.setItem(
        STELE_STORAGE_KEY,
        JSON.stringify({
          solved: Array.from(this.solvedIds),
          wrong: Array.from(this.wrongAttemptedIds),
          points: this.points,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(STELE_STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (Array.isArray(data.solved)) {
        this.solvedIds = new Set(data.solved);
      }
      if (Array.isArray(data.wrong)) {
        this.wrongAttemptedIds = new Set(data.wrong);
      }
      if (typeof data.points === 'number' && data.points >= 0) {
        this.points = data.points;
      }
    } catch {
      // ignore malformed storage
    }
  }
}
