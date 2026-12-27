import { plateUvToGrid, SINAI_3D_LANDMARKS } from '../../assets/terrainPlates';
import type { GuidedChapterScript } from './types';

export const CHAPTER_1_GUIDED_SCRIPT: GuidedChapterScript = {
    chapter: 1,
    chapterTitle: '创世记 第 1 章 · 何烈山启示与太初六日创造',
    chapterSubtitle: '在何烈山荆棘火焰前领受启示：从渊面黑暗中显现的太初真光，见证六日创造秩序，镌刻全章 31 节圣言',
    beats: [
      {
        id: 'ch1_b0_sinai',
        stepBadge: '何烈山序幕 · 出埃及记 3:1–5',
        shortTab: '何烈荆棘火',
        title: '荒漠花岗岩何烈山：旷野牧羊 → 荆棘被火烧着却未烧毁 → 脱鞋侍立领受启示',
        startVerse: 0,
        endVerse: 0,
        visualStage: 'sinai_prologue',
        cameraZoom: 0.88,
        focusGrid: SINAI_3D_LANDMARKS.cameraFocusStart,
        mosesQuestion:
          '「我在干旱嶙峋的何烈山谷牧放羊群，那丛荒漠荆棘为何被火烧着，枝刺却没有烧毁？呼召我的耶和华究竟是谁？」',
        mythBrokenTag: '解答《创世记》执笔缘起 · 出埃及记 3:1–5 荆棘中的呼召',
        guidedInstruction:
          '先派摩西牧羊走近干旱砾石山谷中的【何烈山坡道口】开启序幕旁白，亲眼看见高处花岗岩台上一丛荆棘被火烧着却没有烧毁（神为向摩西显现这大异象而使荆棘此刻不被烧坏），再沿山坡小径上前脱鞋聆听呼召！（路旁【圣卷碑】可选做答题）',
        tasks: [
          {
            id: 't_ch1_sinai_foot',
            label: '牧羊行至何烈山谷',
            mapPrompt: '点击山谷：牧羊走近何烈山花岗岩坡道口 · 开启序幕旁白',
            ...SINAI_3D_LANDMARKS.footTask,
            iconKind: 'name_sheep',
            unlockVerses: [0, 0],
            rewardToast: '行至神的山何烈山谷 · 看见岩台上荆棘被火烧着却未烧毁',
          },
          {
            id: 't_ch1_sinai_bush',
            label: '上前观看未毁荆棘异象',
            mapPrompt: '点击高处岩台：沿花岗岩山径走近荆棘丛观看这大异象',
            ...SINAI_3D_LANDMARKS.summitMosesStand,
            iconKind: 'burning_bush',
            unlockVerses: [0, 0],
            rewardToast: '当站之地乃是圣地！脱鞋侍立，领受《创世记》太初启示',
          },
        ],
        study: {
          geoAndRelation: {
            title: '真实的何烈山（西奈山）：极度干旱的南西奈红褐色花岗岩荒漠山地',
            body: '按圣经地理与地质考据，何烈山（Jabal Musa 一带）为前寒武纪红褐色花岗岩断崖与干涸砾石河谷（Wadi），唯有岩缝零星生长耐旱刺灌木（希伯来文 seneh），绝非海边椰林绿洲。',
          },
          scriptureDetail: {
            title: '「荆棘被火烧着，却没有烧毁」（出 3:2–3）的原典真义',
            body: '这火不是漫山大火，也不是四处飞行的永恒火盆，而是神向摩西显现的那一刻，火在荆棘枝刺中烧着却不烧坏荆棘，为要吸引摩西过去观看并向他说话。',
          },
          hebrewAndRedemption: {
            title: '荆棘火中说话的自有永有者（I AM）就是创造天地的主',
            body: '在何烈山荆棘中向摩西显现的耶和华（出 3:14），不是地方部落偶像，而是「起初创造天地」的宇宙唯一真神。',
          },
          worldHistorySync: {
            title: '写给刚出埃及旷野一代的「世界观重塑书」',
            body: '以色列人在埃及为奴四百年，四周尽是太阳神、河神、星象占卜。摩西领受并写下创世记 1–2 章，每一日都在精准破除当时的异教偶像迷思。',
          },
        },
      },
      {
        id: 'ch1_b1_day1',
        stepBadge: '头一日 · 创 1:1–5',
        shortTab: '头一日·光暗',
        title: '空虚混沌渊面黑暗 · 神说「要有光」在黑暗中显出真光划分昼夜',
        startVerse: 1,
        endVerse: 5,
        visualStage: 'void_waters',
        cameraZoom: 0.92,
        focusGrid: plateUvToGrid('abyss', 0.50, 0.50),
        mosesQuestion:
          '「此时尚无天空云朵、尚无陆地山崖草木、尚无日月星辰——在无边黑暗深渊中，光从何而来？」',
        mythBrokenTag: '破除迷思 ① · 尚无太阳与世界万物时，神的话语在黑暗中显出太初真光',
        guidedInstruction:
          '在创世异象中注视无边幽暗的深渊水面（此时尚无陆地、云层与人类）：先见证神的灵运行在黑暗水面上，再见证神说「要有光」，太初真光在黑暗中显现并将光暗分开（刻录 1:1–5）！',
        tasks: [
          {
            id: 't_ch1_spirit',
            label: '见证渊面黑暗与圣灵运行',
            mapPrompt: '① 点击幽暗渊面：见证地是空虚混沌、神的灵运行在水面上（刻录 1:1–2）',
            ...plateUvToGrid('abyss', 0.36, 0.56),
            iconKind: 'spirit_ripple',
            unlockVerses: [1, 2],
            rewardToast: '镌刻创 1:1–2 · 渊面黑暗，神的灵运行在水面上！',
          },
          {
            id: 't_ch1_light',
            label: '神说「要有光」· 分开光暗',
            mapPrompt: '② 点击黑暗深渊：见证太初真光在黑暗中显现、分开昼夜（刻录 1:3–5）',
            ...plateUvToGrid('abyss', 0.64, 0.42),
            iconKind: 'light_divide',
            unlockVerses: [3, 5],
            rewardToast: '镌刻创 1:3–5 · 黑暗中显出真光，光暗分开，头一日成就！',
          },
        ],
        study: {
          geoAndRelation: {
            title: '前三天「分界立领域」的第一步：时间与光暗秩序',
            body: '「空虚混沌」指尚未分界、尚无住客。头一日神先用话语把光暗分开，称光为昼、称暗为夜，建立起宇宙节律的第一道秩序。',
          },
          scriptureDetail: {
            title: '细察惊人细节：第一天已经有光，第四天才造太阳！',
            body: '创 1:3 头一日就有光与昼夜，直到 1:14 第四日才造大小二光。这向读者显明：光不依赖太阳神，神自己和祂的话语才是光的本源（参启 21:23）。',
          },
          hebrewAndRedemption: {
            title: 'Bara（从无造有）与约翰福音 1 章的回响',
            body: '「创造（Bara）」在旧约唯独以神为主语；「神说要有光」预表太初之道——生命在祂里头，这生命就是人的光，光照在黑暗里（约 1:1–5）。',
          },
          worldHistorySync: {
            title: '对比两河《埃努玛·埃利什》血腥神话',
            body: '古巴比伦神话称诸神靠厮杀劈开海怪尸体才造天地；创世记却极其庄严平静：深渊只是受造物，神无需争战，唯凭一句话「要有光，就有了光」。',
          },
        },
      },
      {
        id: 'ch1_b2_day2',
        stepBadge: '第二日 · 创 1:6–8',
        shortTab: '第二日·穹苍',
        title: '诸水之间造出空气穹苍 · 分开空气以下的水与空气以上的水',
        startVerse: 6,
        endVerse: 8,
        visualStage: 'day2_sky',
        cameraZoom: 0.92,
        focusGrid: plateUvToGrid('abyss', 0.50, 0.48),
        mosesQuestion:
          '「迦南人拜风暴云雨之神巴力，以为雨水看偶像脸色……天空大气与水循环到底归谁统管？」',
        mythBrokenTag: '破除迷思 ② · 穹苍与上下诸水皆按神命立定界限',
        guidedInstruction:
          '此时尚无陆地与草木，唯有大水与刚分开的光暗：点击水天中心，见证神在诸水之间造出空气（穹苍），将空气以下的水与空气以上的水分开（刻录 1:6–8）！',
        tasks: [
          {
            id: 't_ch1_sky',
            label: '见证造出空气 · 分上下水',
            mapPrompt: '① 点击水天中心：见证神造出空气分开上下诸水（刻录 1:6–8）',
            ...plateUvToGrid('abyss', 0.50, 0.46),
            iconKind: 'sky_vault',
            unlockVerses: [6, 8],
            rewardToast: '镌刻创 1:6–8 · 神称空气为「天」，第二日成就！',
          },
        ],
        study: {
          geoAndRelation: {
            title: '开辟纵向呼吸空间：大气水循环保护罩',
            body: '头一日分出昼夜时间，第二日神在上下大水之间撑开「空气（穹苍 Raqia）」，为接下来第三日陆地植物与第五日飞鸟预备了不可或缺的大气层。',
          },
          scriptureDetail: {
            title: '为什么唯独第二日没有写「神看着是好的」？',
            body: '极精妙的文本细节！因为「水」的分界工作在第二日只完成了一半（分了上下水），要等到第三日上半段（1:9–10 聚水露旱地）才彻底完工，所以在第三日连续说了两次「神看着是好的」！',
          },
          hebrewAndRedemption: {
            title: '神为大水划定界限，预备生命气息的空间',
            body: '箴言 8:27–29 颂赞神立高天、在渊面画圆圈。神把原本淹没一切的大水约束在天上云层与地上大海之间，显明祂掌管自然水文法则。',
          },
          worldHistorySync: {
            title: '回应农牧民族对干旱与暴雨的恐惧',
            body: '迦南山地靠天吃饭（「雨水滋润之地」，申 11:11）。创 1:6–8 教导百姓：天上云层之水是耶和华亲手设立的宝库，绝非迦南风暴神巴力的私产。',
          },
        },
      },
      {
        id: 'ch1_b3_day3',
        stepBadge: '第三日 · 创 1:9–13',
        shortTab: '第三日·海陆草木',
        title: '天下的水聚在一处露旱地 · 野地自然发生青草、结子菜蔬与包核果树',
        startVerse: 9,
        endVerse: 13,
        visualStage: 'day3_land_flora',
        cameraZoom: 0.88,
        focusGrid: plateUvToGrid('creation', 0.48, 0.48),
        mosesQuestion:
          '「大海退去露出的原始大陆（此时尚无人类耕种），怎样长出养活万类的粮果？植物结果子需要向丰饶偶像求情吗？」',
        mythBrokenTag: '破除迷思 ③ · 无人耕地之时，地按神命自然发生三阶野生草木果树，「果子包着核」各从其类',
        guidedInstruction:
          '此时尚无人类与农田建筑！依次点击原始海岸与原野：先见证天下的水聚在一处露出旱地，再依次见证大地发生【嫩青草】、【结种子的野生谷草菜蔬】与【果子包着核的树木】！',
        tasks: [
          {
            id: 't_ch1_land',
            label: '聚水为海 · 露出旱地',
            mapPrompt: '① 点击海岸礁崖：见证天下的水聚在一处，使旱地露出来（刻录 1:9–10）',
            ...plateUvToGrid('creation', 0.62, 0.72),
            iconKind: 'land_rise',
            unlockVerses: [9, 10],
            rewardToast: '镌刻创 1:9–10 · 称旱地为地，称水的聚处为海！',
          },
          {
            id: 't_ch1_grass',
            label: '地发生【嫩绿青草】',
            mapPrompt: '② 点击西北原野草甸：见证地发生嫩青草（刻录 1:11）',
            ...plateUvToGrid('creation', 0.25, 0.24),
            iconKind: 'seed_grass',
            unlockVerses: [11, 11],
            rewardToast: '镌刻创 1:11 · 原始大地披上野生嫩青草！',
          },
          {
            id: 't_ch1_grain',
            label: '地生出【结子菜蔬】',
            mapPrompt: '③ 点击谷地野生金黄谷草丛：见证结种子的菜蔬各从其类（刻录 1:12）',
            ...plateUvToGrid('creation', 0.50, 0.56),
            iconKind: 'seed_grain',
            unlockVerses: [12, 12],
            rewardToast: '镌刻创 1:12 · 野生结种子的菜蔬谷草各从其类！',
          },
          {
            id: 't_ch1_fruit',
            label: '地长出【包核果树】',
            mapPrompt: '④ 点击山坡野生果树林：见证结果子的树木果子都包着核（刻录 1:13）',
            ...plateUvToGrid('creation', 0.36, 0.44),
            iconKind: 'seed_fruit',
            unlockVerses: [13, 13],
            rewardToast: '镌刻创 1:13 · 果子包核生生不息，第三日双倍美好！',
          },
        ],
        study: {
          geoAndRelation: {
            title: '真实中东海陆格局初现：地中海、波斯湾、红海与新月沃土',
            body: '你看沙盘右下角的小地图已经亮起！西侧大海（地中海）、东南波斯湾、西南红海聚水成海，中间露出的正是亚伯拉罕与摩西脚下的真实近东大地。',
          },
          scriptureDetail: {
            title: '三阶植物分类与「果子包着核」的生命延续法则',
            body: '创 1:11–12 清晰区分：① 青草（地表牧草）、② 结种子的菜蔬（五谷庄稼）、③ 结果子的树木（果子包着核）。神把繁殖基因内置在种子里，无需年年靠巫术催生。',
          },
          hebrewAndRedemption: {
            title: '一粒麦子与生命种子的救赎比喻',
            body: '「各从其类（Lemino）」彰显受造界的稳定秩序；主耶稣后来也借种子生长与「一粒麦子落在地里结出许多子粒」（约 12:24）阐明神国生命的丰盛繁衍。',
          },
          worldHistorySync: {
            title: '新月沃土恰是人类考古最早驯化小麦与无花果的摇篮',
            body: '现代植物考古证实，野生二粒小麦、大麦、无花果与橄榄最早的驯化核心带，正位于创世记沙盘中央的新月沃土北弧山麓！',
          },
        },
      },
      {
        id: 'ch1_b4_day4',
        stepBadge: '第四日 · 创 1:14–19',
        shortTab: '第四日·日月星',
        title: '天空摆列大小二光与众星 · 定节令日子年岁，破除异教日月崇拜',
        startVerse: 14,
        endVerse: 19,
        visualStage: 'day4_luminaries',
        cameraZoom: 0.90,
        focusGrid: plateUvToGrid('creation', 0.48, 0.34),
        mosesQuestion:
          '「埃及法老自封『太阳神拉之子』，巴比伦人天天观星算命……为什么经文连『太阳、月亮』的异教神名都不写，只称『两个大光：大的管昼，小的管夜』？」',
        mythBrokenTag: '破除迷思 ④ · 日月众星不是神明，只是神摆列在天空管昼夜、定节令的受造光体',
        guidedInstruction:
          '草木在第三日已长成，第四日神才造大小二光与众星摆列在天空（此时尚无人类与金属仪器）！依次点击东西两侧天际，见证神设立【大光管昼】与【小光及众星管夜】！',
        tasks: [
          {
            id: 't_ch1_sun',
            label: '见证大光 · 管昼定节令',
            mapPrompt: '① 点击东侧海天高崖天光：见证神造大光管昼、定节令日子年岁（刻录 1:14–16）',
            ...plateUvToGrid('creation', 0.62, 0.25),
            iconKind: 'luminary_sun',
            unlockVerses: [14, 16],
            rewardToast: '镌刻创 1:14–16 · 大光管昼，作记号定节令日子年岁！',
          },
          {
            id: 't_ch1_stars',
            label: '见证小光与众星 · 管夜',
            mapPrompt: '② 点击西侧山脊夜空：见证小光与众星摆列在天空普照地上（刻录 1:17–19）',
            ...plateUvToGrid('creation', 0.35, 0.22),
            iconKind: 'luminary_moon',
            unlockVerses: [17, 19],
            rewardToast: '镌刻创 1:17–19 · 又造众星普照大地，第四日成就！',
          },
        ],
        study: {
          geoAndRelation: {
            title: '前后三日完美对称：第 1 日【光暗领域】↔ 第 4 日【天体住客】',
            body: '第 1 日开辟了光暗交替的领域，第 4 日神把大小二光与众星像牧者一样「摆列」在天空轨道上管理昼夜，结构严丝合缝。',
          },
          scriptureDetail: {
            title: '刻意避讳「日神、月神」名号，顺手带过「又造众星」！',
            body: '在希伯来语中「太阳（Shemesh）」「月亮（Yareach）」常与邻邦日神月神同名，故创 1:16 刻意直呼「两个大光：大的管昼，小的管夜」，对巴比伦最崇拜的漫天星宿仅用四字「又造众星」一笔带过！',
          },
          hebrewAndRedemption: {
            title: '「定节令（Moedim）」：指向逾越节、五旬节与救赎时刻表',
            body: '日月不是给人占星算命的，而是作神子民敬拜与救赎圣历的「节令（Moedim）」路标，直到那真正的公义日头向敬畏神的人升起（玛 4:2）。',
          },
          worldHistorySync: {
            title: '直击埃及安城（Heliopolis）太阳神庙与巴比伦占星塔庙',
            body: '你在第 41 章会见到的埃及安城（太阳城），举国跪拜太阳圆盘；而摩西在西奈山写下第四日，一句话就给全宇宙的天体「去神化」——它们只是受造的路灯与钟表。',
          },
        },
      },
      {
        id: 'ch1_b5_day5',
        stepBadge: '第五日 · 创 1:20–23',
        shortTab: '第五日·鱼鸟',
        title: '水生大鱼与各样活物 · 飞鸟展翅天空并领受首次「神就赐福」',
        startVerse: 20,
        endVerse: 23,
        visualStage: 'day5_sea_birds',
        cameraZoom: 0.88,
        focusGrid: plateUvToGrid('creation', 0.54, 0.50),
        mosesQuestion:
          '「腓尼基与迦南水手最怕深海巨兽（大鱼 Tanninim），传说连众神都忌惮它……它在真神面前究竟算什么？」',
        mythBrokenTag: '破除迷思 ⑤ · 深海巨兽只是神造来欢腾戏水的大鱼，且蒙神赐福滋生繁多',
        guidedInstruction:
          '对应第二日分开的水与天！先点击蔚蓝海湾见证神造出【大鱼与水中滋生的各样活物】，再点击高山天际见证【各样飞鸟】翱翔并领受全书第一次「神就赐福」！（刻录 1:20–23）',
        tasks: [
          {
            id: 't_ch1_whale',
            label: '见证大鱼与水中百物',
            mapPrompt: '① 点击深蓝海湾：见证神造出大鱼与水中滋生各样活物（刻录 1:20–21）',
            ...plateUvToGrid('creation', 0.78, 0.64),
            iconKind: 'sea_whale',
            unlockVerses: [20, 21],
            rewardToast: '镌刻创 1:20–21 · 神造出大鱼与水中滋生百物！',
          },
          {
            id: 't_ch1_birds',
            label: '见证飞鸟翱翔 · 首次赐福',
            mapPrompt: '② 点击山崖高空：见证各样飞鸟展翅，听首次「神就赐福」（刻录 1:22–23）',
            ...plateUvToGrid('creation', 0.45, 0.24),
            iconKind: 'sky_birds',
            unlockVerses: [22, 23],
            rewardToast: '镌刻创 1:22–23 · 生养众多充满海空，第五日成就！',
          },
        ],
        study: {
          geoAndRelation: {
            title: '第 2 日【水与天】↔ 第 5 日【游鱼与飞鸟住客】',
            body: '第二日预备了下方大水与上方天空，第五日立刻让水中多多滋生游鱼、空中飞鸟展翅翱翔，荒寂的水陆上空瞬间充满灵动生机。',
          },
          scriptureDetail: {
            title: '全书第一次出现「神创造（Bara）活物」与第一次「神就赐福」！',
            body: '注意两个关键第一次：① 1:21 再次动用最高规格动词「创造（Bara）」造出「大鱼（Tanninim）」与有血肉气息的活物；② 1:22 全书第一次写「神就赐福给它们」，赋予动物主动繁衍的生命力。',
          },
          hebrewAndRedemption: {
            title: '天父看顾麻雀与深海大鲸的欢歌',
            body: '诗篇 104:26 说深海大鲸（鳄鱼/海兽）不过是神「所造来在其中玩耍的」；主耶稣更指着空中飞鸟安慰门徒：你们的天父尚且养活它，何况你们呢（太 6:26）！',
          },
          worldHistorySync: {
            title: '乌加里特泥版中的海怪 Lotan / Tannin 与创世记的去魅',
            body: '叙利亚出土的迦南乌加里特史诗把 Tannin 描绘成需要风暴神拼死斩杀的七头海妖；而摩西在 1:21 庄严宣告：大鱼根本不是邪神，是耶和华亲手造且看着为好的生灵。',
          },
        },
      },
      {
        id: 'ch1_b6_day6',
        stepBadge: '第六日 · 创 1:24–31',
        shortTab: '第六日·造人甚好',
        title: '牧场唤醒百兽牛羊 · 见证「男女皆有神形像」受托治理全地',
        startVerse: 24,
        endVerse: 31,
        visualStage: 'day6_animals_human',
        cameraZoom: 0.90,
        focusGrid: plateUvToGrid('creation', 0.49, 0.42),
        mosesQuestion:
          '「埃及与巴比伦都宣称『唯独君王是神的形像』，老百姓生来只是替诸神挖河做砖的苦力……普通人在神眼里到底有什么尊荣？」',
        mythBrokenTag: '破除迷思 ⑥ · 人人皆披戴神的形像与样式，不是神奴而是王室管家！',
        guidedInstruction:
          '创世最高潮！先唤醒牧场牛羊走兽，再走近中央高地见证神「照着自己的形像造男造女」，最后颁赐百果粮草、盖下「一切甚好」金印！',
        tasks: [
          {
            id: 't_ch1_beasts',
            label: '唤醒草原牲畜与走兽',
            mapPrompt: '① 前往绿野牧场唤醒牲畜、昆虫与野兽（刻录 1:24–25）',
            ...plateUvToGrid('creation', 0.40, 0.43),
            iconKind: 'land_beasts',
            unlockVerses: [24, 25],
            rewardToast: '镌刻创 1:24–25 · 牛羊小鹿雄狮遍满草原！',
          },
          {
            id: 't_ch1_humans',
            label: '见证按神形像造男造女',
            mapPrompt: '② 走近高地圣光见证造男造女（刻录 1:26–28）',
            ...plateUvToGrid('creation', 0.52, 0.34),
            iconKind: 'image_humans',
            unlockVerses: [26, 28],
            rewardToast: '镌刻创 1:26–28 · 照神形像造男造女，赐福治理全地！',
          },
          {
            id: 't_ch1_verygood',
            label: '赐百果为食 · 盖印「甚好」',
            mapPrompt: '③ 完成第六日恩典供应，盖印全章 31 节（刻录 1:29–31）',
            ...plateUvToGrid('creation', 0.62, 0.44),
            iconKind: 'very_good',
            unlockVerses: [29, 31],
            rewardToast: '镌刻创 1:29–31 · 神看一切所造的都甚好！第 1 章圆满！',
          },
        ],
        study: {
          geoAndRelation: {
            title: '第 3 日【旱地与草木】↔ 第 6 日【陆地走兽与人类管家】',
            body: '神像慈爱君王先建好宫殿花园（1–3 日）、挂好灯盏养好鱼鸟牛羊（4–6 日上），最后才迎请祂的形像代表——人类进入丰盛齐全的家园。',
          },
          scriptureDetail: {
            title: '语气突变：「我们要照着我们的形像造人」+ 连用三次「创造（Bara）」',
            body: '造万物皆说「要有…」「地要生出…」，唯独 1:26 神圣商议「我们要照着我们的形像、按着我们的样式造人」，1:27 诗歌体连用三次 Bara，且在 1:31 升级为「都甚好（Tov Me\'od）」！',
          },
          hebrewAndRedemption: {
            title: '神的形像（Tselem Elohim）在基督里恢复更新',
            body: '无论男女贵贱，每个人都承载神的尊贵形像；罪虽玷污了这形像，但基督「本是神荣耀所发的光辉、不能看见之神的像」（西 1:15），救赎正是叫我们恢复神儿子荣耀的样式。',
          },
          worldHistorySync: {
            title: '人类历史上最伟大的尊严宣言：推翻古代帝国「唯君王有神像」特权',
            body: '古埃及铭文只称法老为「拉神的活像」，巴比伦《阿特拉哈西斯》称造人是为了替诸神扛苦役；唯有创 1:27 宣告刚从砖窑解放的每一个男女百姓，都是造物主的尊贵形像代表！',
          },
        },
      },
    ],
    review: {
      title: '创世记 第 1 章 · 何烈启示与 31 节圣言镌刻圆满',
      subtitle: '你已在创世异象中完整见证头六日创造秩序！用 2 道细读辨析为第一卷书盖印：',
      fourDimTakeaways: [
        { badge: '① 秩序对称', text: '前三天分界立领域（光暗 / 水天 / 旱地草木），后三天填入万类住客（日月星 / 鱼鸟 / 走兽与人）。' },
        { badge: '② 经文细节', text: '头一日已有光，第四日才造大小二光；果子包着核「各从其类」；第六日总评升级为「都甚好」。' },
        { badge: '③ 神的形像', text: '唯独造人经神圣商议「照我们的形像造男造女」，受托治理看守全地而非做诸神苦奴。' },
        { badge: '④ 破除迷思', text: '深渊大鱼只是受造宠物，日月众星只是报时定节令的灯具，彻底破除埃及太阳神与两河混沌神话。' },
      ],
      questions: [
        {
          id: 'ch1_q1',
          dimBadge: '经文细节与破除迷思',
          question: '摩西在创世记第 1 章记载「光」在头一日就已造出，而管昼夜的「两个大光与众星」直到第四日才造，这向刚出埃及的百姓显明了什么核心真理？',
          verseHint: '参创 1:3–5 与 1:14–19',
          options: [
            {
              label: '光与生命的本源在于神和祂的话语，日月星辰并非埃及/巴比伦所拜的神明，只是神设立分昼夜、定节令的受造灯具',
              isCorrect: true,
              explanation: '完全正确！创 1 章连「太阳、月亮」的异教神名都刻意避开，直称「大光、小光」，彻底拆毁了太阳神崇拜。',
            },
            {
              label: '太阳神在第四天战胜了黑暗海怪，自己升上天空掌管人类命运',
              isCorrect: false,
              explanation: '这是古近东异教神话的观念；创 1:16–17 明确说「神造了两个大光……就把这些光摆列在天空普照地上」。',
            },
          ],
        },
        {
          id: 'ch1_q2',
          dimBadge: '原文与人类尊严',
          question: '与古埃及「唯独法老拥有神像」、巴比伦「造人给诸神当苦力」相比，创 1:26–28 对人类身份作出了怎样革命性的宣告？',
          verseHint: '参创 1:26–28「神就照着自己的形像造人，乃是照着他的形像造男造女」',
          options: [
            {
              label: '无论男女尊卑，每一个人都是照着神的形像与样式受造的尊贵代表，蒙神赐福去生养众多、治理看守大地',
              isCorrect: true,
              explanation: '答对了！这正是圣经赋予全人类平等尊严与管家使命的根基。',
            },
            {
              label: '只有君王祭司才有神的形像，普通百姓受造只是为了采集食物供养神庙',
              isCorrect: false,
              explanation: '再看创 1:27,29：神照自己形像造男造女，并且是神把遍地菜蔬果子赐给人作食物，而非神需要人供养！',
            },
          ],
        },
      ],
      nextChapterButtonLabel: '盖印第 1 章 · 进入第 2 章（第七日圣安息、伊甸四河与建造夏娃）',
    },
};
