import { plateUvToGrid } from '../../assets/terrainPlates';
import type { GuidedChapterScript } from './types';

export const CHAPTER_2_GUIDED_SCRIPT: GuidedChapterScript = {
    chapter: 2,
    chapterTitle: '创世记 第 2 章 · 第七日圣安息、伊甸四河与建造夏娃',
    chapterSubtitle: '见证神赐福第七日定为圣日、耶和华神抟土吹气造亚当、一道河从伊甸流出分为四道（产天然好金、珍珠与红玛瑙），以及修理看守与建造夏娃',
    beats: [
      {
        id: 'ch2_b0_sabbath',
        stepBadge: '第一幕 · 创 2:1–3',
        shortTab: '第七日·圣安息',
        title: '见证神赐福第七日定为圣日：人不是法老砖窑里永不停歇的奴隶',
        startVerse: 1,
        endVerse: 3,
        visualStage: 'ch2_sabbath',
        cameraZoom: 0.90,
        focusGrid: plateUvToGrid('eden', 0.50, 0.40),
        mosesQuestion:
          '「在埃及督工鞭下，百姓全年无休做砖筑城……全能的神第七日歇了工，难道是神累了吗？」',
        mythBrokenTag: '圣约自由 · 神赐福第七日分别为圣，邀请人进入与神同享的安息',
        guidedInstruction:
          '天地万物都已造齐！点击伊甸高地晨光中的圣所中心，见证神在第七日歇了祂一切创造的工，赐福给第七日、定为圣日（刻录 2:1–3）！',
        tasks: [
          {
            id: 't_ch2_sabbath',
            label: '见证赐福第七日 · 定为圣日',
            mapPrompt: '① 点击伊甸高地圣光：见证神赐福给第七日、定为圣日（刻录 2:1–3）',
            ...plateUvToGrid('eden', 0.50, 0.36),
            iconKind: 'sabbath_fire',
            unlockVerses: [1, 3],
            rewardToast: '镌刻创 2:1–3 · 神赐福第七日定为圣日，享造物完全之安息！',
          },
        ],
        study: {
          geoAndRelation: {
            title: '人类受造后的头一个完整日子，竟是与神一同安息！',
            body: '人第六日受造，睁开眼迎来的头一天就是第七日安息日——人不是先靠劳苦赚取资格，而是先白白领受神已做成的恩典，再从安息出发去工作。',
          },
          scriptureDetail: {
            title: '为什么第七日没有写「有晚上，有早晨」？',
            body: '前六日都有「有晚上，有早晨」作结，唯独第七日没有封闭结尾，指向神永恒荣耀的安息向着受造界敞开（来 4:9「必另有一安息日的安息为神的子民存留」）。',
          },
          hebrewAndRedemption: {
            title: '全圣经第一个「分别为圣（Qadash）」不是地点，而是时间',
            body: '在还没有会幕与圣殿之前，神先把「第七日」分别为圣——叫人在忙碌世界里定期停下双手，纪念那创造并救赎我们的主（申 5:15）。',
          },
          worldHistorySync: {
            title: '对比古帝国无休止的徭役制度',
            body: '古代世界从未有「每七日全民（连仆婢牲畜）歇工安息」的律例；创 2:1–3 为人类确立了超越经济剥削的神圣生命节律。',
          },
        },
      },
      {
        id: 'ch2_b1_adam_eden',
        stepBadge: '第二幕 · 创 2:4–9',
        shortTab: '吹气造亚当·植双树',
        title: '雾气腾地滋润遍地 · 尘土造人吹入生命之气，东植伊甸生命树与善恶树',
        startVerse: 4,
        endVerse: 9,
        visualStage: 'ch2_form_adam',
        cameraZoom: 0.92,
        focusGrid: plateUvToGrid('eden', 0.50, 0.45),
        mosesQuestion:
          '「第 1 章从宇宙全景看造人，那神与人面对面究竟有多亲密？为什么神名在这里变为『耶和华神』？」',
        mythBrokenTag: '立约之名显现 · 窑匠般亲手塑尘土、将生命之气吹入他鼻孔',
        guidedInstruction:
          '聚焦造人现场！先在雾气滋润的园中草地见证耶和华神用地上的尘土造人、吹入生气唤醒亚当，再点击园心见证【生命树与分别善恶树】从地里长出来！（刻录 2:4–9）',
        tasks: [
          {
            id: 't_ch2_dust',
            label: '尘土吹入生气 · 唤醒亚当',
            mapPrompt: '① 点击园中草地：见证尘土造人吹入生气，成为有灵的活人（刻录 2:4–7）',
            ...plateUvToGrid('eden', 0.50, 0.64),
            iconKind: 'dust_breath',
            unlockVerses: [4, 7],
            rewardToast: '镌刻创 2:4–7 · 亚当苏醒成为有灵的活人！',
          },
          {
            id: 't_ch2_trees',
            label: '东立伊甸园 · 生命树与善恶树',
            mapPrompt: '② 点击园心双树：见证生命树与分别善恶树屹立园中（刻录 2:8–9）',
            ...plateUvToGrid('eden', 0.50, 0.42),
            iconKind: 'eden_trees',
            unlockVerses: [8, 9],
            rewardToast: '镌刻创 2:8–9 · 生命树与分别善恶树屹立园中！',
          },
        ],
        study: {
          geoAndRelation: {
            title: '第 1 章宏观鸟瞰 vs 第 2 章立约特写（创 2:4「来历 Toledot」）',
            body: '第 1–2 章绝非互相矛盾的两套故事，而是古近东叙事经典的「先全景总纲、后焦点特写」：2:4 开启全书十次「来历（Toledot）」的第一篇，聚焦人在伊甸园的圣约关系。',
          },
          scriptureDetail: {
            title: '神名的精妙合用：「耶和华神（YHWH Elohim）」',
            body: '第 1 章全用「神（Elohim，全能造物主）」，从 2:4 起转为「耶和华神」——让以色列百姓确知：在西奈山与你们立约的耶和华，正是起初亲手抟土造人的那一位！',
          },
          hebrewAndRedemption: {
            title: '尘土（Adamah）与生气（Neshamah）：尊贵而谦卑的受造者',
            body: '「亚当（Adam）」取自红土「亚达玛（Adamah）」，提醒人当存谦卑；但神亲自将生命之气吹入他鼻孔（参约 20:22 复活主向门徒吹气受圣灵），使尘土拥有与神相交的灵性生命。',
          },
          worldHistorySync: {
            title: '伊甸园的圣殿原型：东向入口、活水泉源与黄金宝石',
            body: '旧约学者指出，伊甸园向东开启、园中有生命树与活水流出，后来摩西建造的旷野会幕与所罗门圣殿（基路伯、金灯台棕树雕花）处处都在重现伊甸圣所的荣美。',
          },
        },
      },
      {
        id: 'ch2_b2_rivers',
        stepBadge: '第三幕 · 创 2:10–14',
        shortTab: '伊甸一源分四河',
        title: '有河从伊甸流出来滋润那园子，从那里分为四道 · 天然好金、香脂与红玛瑙',
        startVerse: 10,
        endVerse: 14,
        visualStage: 'ch2_eden_rivers',
        cameraZoom: 0.86,
        focusGrid: plateUvToGrid('eden', 0.50, 0.52),
        mosesQuestion:
          '「伊甸园只是虚无缥缈的传说吗？看这一源分四道的水系与天然金块、香脂树脂（珍珠）及红玛瑙原石，它锚定在真实大地上！」',
        mythBrokenTag: '真实历史地理锚点 · 比逊河哈腓拉天然矿藏、基训水系与希底结/伯拉双河',
        guidedInstruction:
          '按创 2:10–14 勘察从伊甸流出的四道河源头：先点击左下金色砾石河床【比逊河】查看哈腓拉天然金块、珍珠（香脂）与红玛瑙原石，再依次勘察右下【基训河】与东西分流的【希底结河、伯拉河】！',
        tasks: [
          {
            id: 't_ch2_pishon',
            label: '勘察【比逊河】天然金与红玛瑙',
            mapPrompt: '① 点击左下砾石河岸：查看哈腓拉天然好金、珍珠（香脂）与红玛瑙原石（刻录 2:10–12）',
            ...plateUvToGrid('eden', 0.31, 0.72),
            iconKind: 'river_pishon_gold',
            unlockVerses: [10, 12],
            rewardToast: '镌刻创 2:10–12 · 哈腓拉天然好金、珍珠与红玛瑙原石！',
          },
          {
            id: 't_ch2_gihon',
            label: '勘察【基训河】古实水系',
            mapPrompt: '② 点击右下河道：勘察环绕古实全地的第二道河基训（刻录 2:13）',
            ...plateUvToGrid('eden', 0.75, 0.72),
            iconKind: 'river_gihon',
            unlockVerses: [13, 13],
            rewardToast: '镌刻创 2:13 · 第二道河基训源流勘测完成！',
          },
          {
            id: 't_ch2_tworivers',
            label: '勘察【希底结与伯拉大河】',
            mapPrompt: '③ 点击上侧分流河道：贯通亚述东边希底结河与第四道伯拉河（刻录 2:14）',
            ...plateUvToGrid('eden', 0.24, 0.28),
            iconKind: 'river_tigris_euphrates',
            unlockVerses: [14, 14],
            rewardToast: '镌刻创 2:14 · 一源分四道大河贯通，锚定真实近东水脉！',
          },
        ],
        study: {
          geoAndRelation: {
            title: '把创世与先祖历史焊死在同一张真实中东地图上！',
            body: '第三道河希底结（底格里斯河）与第四道河伯拉河（幼发拉底河），正是第 11–12 章亚伯拉罕从吾珥出发北上哈兰所沿着走的那两条母亲河！',
          },
          scriptureDetail: {
            title: '哈腓拉地的三样圣所珍宝：好金、珍珠（香脂 Bdellium）、红玛瑙',
            body: '摩西在创 2:12 特意记录这三样珍宝，因为后来以色列人在西奈山造会幕时：吗哪色如珍珠（民 11:7），大祭司以弗得肩带上刻十二支派名字的正是两块红玛瑙（出 28:9）！',
          },
          hebrewAndRedemption: {
            title: '从伊甸四河到新耶路撒冷「生命水的河」',
            body: '伊甸一源分四河滋润四方，贯穿以西结书 47 章圣殿流出的活水江河，最终在启示录 22:1–2 成就：一道生命水的河明亮如水晶，两岸生命树结十二样果子医治万民。',
          },
          worldHistorySync: {
            title: '两河源头高原与古近东青金石、红玛瑙及黄金贸易带',
            body: '底格里斯与幼发拉底发源于安纳托利亚—亚美尼亚高原群山，周边的扎格罗斯与阿拉伯古河床自古便以冲积砂金、树脂香料与玛瑙玉石闻名近东。',
          },
        },
      },
      {
        id: 'ch2_b3_guard',
        stepBadge: '第四幕 · 创 2:15–17',
        shortTab: '守园·恩典与界限',
        title: '修理看守伊甸圣所 · 先领受「各树随意吃」再铭记唯一界碑',
        startVerse: 15,
        endVerse: 17,
        visualStage: 'ch2_covenant_cmd',
        cameraZoom: 0.94,
        focusGrid: plateUvToGrid('eden', 0.50, 0.36),
        mosesQuestion:
          '「很多人以为神立善恶树是在故意刁难人……仔细看经文顺序：神先给了多大的自由，才立那一道界限？」',
        mythBrokenTag: '恩典先于诫命 · 99%「园中各样树上果子随意吃」+ 1 道爱的保护边界',
        guidedInstruction:
          '操控园中的亚当走近两棵圣树：先到左侧生命树下执行【修理看守·采摘各样树上果子随意吃】，再到右侧分别善恶树旁铭记唯一禁令！（刻录 2:15–17）',
        tasks: [
          {
            id: 't_ch2_tend',
            label: '修理看守 · 各树果子随意吃',
            mapPrompt: '① 派亚当走近生命树与果园：体验「园中各样树上果子随意吃」（刻录 2:15–16）',
            ...plateUvToGrid('eden', 0.43, 0.42),
            iconKind: 'tend_fruits',
            unlockVerses: [15, 16],
            rewardToast: '镌刻创 2:15–16 · 修理看守伊甸园，园中各样美果随意吃！',
          },
          {
            id: 't_ch2_boundary',
            label: '铭记分别善恶树唯一诫命',
            mapPrompt: '② 派亚当在分别善恶树前铭记神原话（刻录 2:17）',
            ...plateUvToGrid('eden', 0.59, 0.42),
            iconKind: 'covenant_boundary',
            unlockVerses: [17, 17],
            rewardToast: '镌刻创 2:17 · 铭记神原话：只是分别善恶树上的果子不可吃！',
          },
        ],
        study: {
          geoAndRelation: {
            title: '堕落前就有工作！工作不是咒诅，而是祭司般的尊荣职分',
            body: '创 2:15「修理（Avad，服事/耕作）、看守（Shamar，谨守/护卫）」这两个希伯来动词组合，在摩西五经后文专指利未祭司在会幕里的「供职与看守」（民 3:7–8）！',
          },
          scriptureDetail: {
            title: '务必背熟创 2:16–17 原话，下一章一眼识破古蛇的谎言！',
            body: '神原话第一句是慷慨至极的「园中各样树上的果子，你可以随意吃（吃，你尽管吃）！」；而第 3 章蛇开口第一句却恶意扭曲成「神岂是真说不许你们吃园中所有树上的果子吗？」',
          },
          hebrewAndRedemption: {
            title: '真爱与自由意志的试金石：甘心信靠神定义善恶的主权',
            body: '分别善恶树的界限不是剥夺，而是让人在自由中用顺服回应神的爱——承认唯有造物主是善恶标准，而非人自己篡夺神位。',
          },
          worldHistorySync: {
            title: '近东君王宗主条约（Suzerainty Treaty）：先赐美地产业，后立盟约条款',
            body: '正如西奈十诫先宣告「我是领你出埃及为奴之家的耶和华」再颁布诫命，创 2 章也是神先白白把整座伊甸园赐给人享用，才设立唯一的盟约记号。',
          },
        },
      },
      {
        id: 'ch2_b4_eve',
        stepBadge: '第五幕 · 创 2:18–25',
        shortTab: '百兽起名·造夏娃',
        title: '百兽一公一母成双走过 · 惊觉那人独居不好 · 沉睡肋旁建夏娃',
        startVerse: 18,
        endVerse: 25,
        visualStage: 'ch2_name_animals',
        cameraZoom: 0.92,
        focusGrid: plateUvToGrid('eden', 0.50, 0.44),
        mosesQuestion:
          '「前六天每次都说『好』，怎么到了 2:18 神第一次说『那人独居不好』？为什么要先让亚当给动物起名，才造夏娃？」',
        mythBrokenTag: '神圣婚姻真义 · 女人由肋旁「建造」与男平齐，二人成为一体',
        guidedInstruction:
          '超生动的收官互动！依次点击给走近亚当的两批【成双活物】起名盖印——亲眼看着它们成双结伴跑开、唯留亚当独居无偶；最后在双圣树前见证神取肋骨建造【夏娃】，一男一女两人并立成为一体！',
        tasks: [
          {
            id: 't_ch2_name1',
            label: '为成双绵羊与飞鸟起名',
            mapPrompt: '① 派亚当走近西侧草坡为成双羊群与飞鸟起名（刻录 2:18–19）',
            ...plateUvToGrid('eden', 0.35, 0.52),
            iconKind: 'name_sheep',
            unlockVerses: [18, 19],
            rewardToast: '镌刻创 2:18–19 · 那人叫各样活物什么，就是它的名字！',
          },
          {
            id: 't_ch2_name2',
            label: '为成双走兽起名 · 觉察独居',
            mapPrompt: '② 派亚当走近东侧草坡为成双走兽起名（刻录 2:20）',
            ...plateUvToGrid('eden', 0.65, 0.52),
            iconKind: 'name_lions',
            unlockVerses: [20, 20],
            rewardToast: '镌刻创 2:20 · 百兽皆成双，只是那人没有遇见配偶帮助他！',
          },
          {
            id: 't_ch2_eve',
            label: '园中沉睡 · 肋骨建造夏娃',
            mapPrompt: '③ 派亚当回到园心草地沉睡，见证取肋建造夏娃（刻录 2:21–25）',
            ...plateUvToGrid('eden', 0.50, 0.60),
            iconKind: 'sleep_eve',
            unlockVerses: [21, 25],
            rewardToast: '镌刻创 2:21–25 · 骨中的骨、肉中的肉！二人成为一体！',
          },
        ],
        study: {
          geoAndRelation: {
            title: '神何等智慧的引导：先借给百兽起名唤醒亚当对伴侣的渴慕',
            body: '神没有直接把夏娃塞给亚当，而是先领成双成对的牲畜飞鸟走兽到亚当面前起名，让亚当在行使治理权柄的同时，亲身意识到动物虽可爱却无法与他心灵相契。',
          },
          scriptureDetail: {
            title: '「配偶帮助他（Ezer Kenegdo）」绝非低人一等的附庸！',
            body: '希伯来文「帮助者（Ezer）」在旧约出现 21 次，其中 16 次直接用来称呼「神是患难中拯救保护以色列的帮助者」（诗 121:2）！「Kenegdo」意为「面对面相配、平起平坐的同伴」。',
          },
          hebrewAndRedemption: {
            title: '亚当沉睡肋旁建成新妇，预表基督十架肋旁流血水建立教会',
            body: '创 2:22 神用肋骨「建造（Banah，与建圣殿同词）」女人，引发人类第一首欢呼赞美诗「骨中的骨，肉中的肉」；保罗在弗 5:31–32 指明「二人成为一体」这奥秘极大，是指着基督和教会说的！',
          },
          worldHistorySync: {
            title: '确立一夫一妻圣约婚姻蓝图（主耶稣在太 19:4–6 亲自引证）',
            body: '在古近东多妻制与女性被视作财产的背景下，创 2:24「人要离开父母，与妻子连合，二人成为一体」立下了超越时代的神圣婚姻根基。',
          },
        },
      },
    ],
    review: {
      title: '创世记 第 2 章 · 伊甸圣约与四河勘探圆满盖印',
      subtitle: '你已携手摩西与亚当走遍伊甸四河、守园起名并迎来夏娃！完成 2 道精读辨析即可进入第 3–50 章中东圣约长卷：',
      fourDimTakeaways: [
        { badge: '① 圣安息与来历', text: '第七日分别为圣使人脱离奴役进入安息；2:4 以「耶和华神」立约之名聚焦人在伊甸园的亲密关系。' },
        { badge: '② 真实四河坐标', text: '比逊河（哈腓拉好金、珍珠、红玛瑙）、基训河、希底结河（底格里斯）、伯拉河（幼发拉底）锚定真实近东大地。' },
        { badge: '③ 恩典与界限', text: '工作（修理看守）在堕落前已是祭司尊荣；神先赐「各样树上果子随意吃」，仅立一道善恶树保护边界。' },
        { badge: '④ 配偶与一体', text: '「帮助者（Ezer Kenegdo）」意为面对面相配的强力同伴；神取肋建造女人，确立「离开父母、连合一体」的婚姻圣约。' },
      ],
      questions: [
        {
          id: 'ch2_q1',
          dimBadge: '经文细节与防防骗对比',
          question: '在创 2:16–17 中，耶和华神对亚当颁布伊甸园果树命令时，真实的先后顺序与重点是什么？',
          verseHint: '参创 2:16–17，对比第 3 章古蛇的试探话术',
          options: [
            {
              label: '先赐下极大的丰盛恩典「园中各样树上的果子，你可以随意吃」，随后才针对唯独一棵分别善恶树立下不可吃的保护界限',
              isCorrect: true,
              explanation: '非常精准！牢记这句原话，进入第 3 章时你一眼就能看穿蛇是怎样把 99% 的恩典抹黑成「神不许你们吃所有果子」的。',
            },
            {
              label: '园里绝大部分果树都严禁触碰，只有表现合格才允许偶尔品尝一两颗果子',
              isCorrect: false,
              explanation: '恰恰相反！创 2:9,16 强调神使各样悦人眼目、好作食物的树从地里长出来，并且吩咐「各样树上的果子你可以随意吃」。',
            },
          ],
        },
        {
          id: 'ch2_q2',
          dimBadge: '地理考据与救赎预表',
          question: '关于创 2 章的「伊甸四道河」与「取肋骨建造女人」，下列哪一项完全符合圣经经文？',
          verseHint: '参创 2:10–14 及 2:18–24',
          options: [
            {
              label: '比逊河环绕产好金、珍珠、红玛瑙的哈腓拉，希底结与伯拉河即真实两河；神用肋骨「建造」与亚当面对面相配的配偶，二人成为一体',
              isCorrect: true,
              explanation: '完全正确！伊甸既扎根在真实历史地理中，又指向基督与教会合一的救赎奥秘（弗 5:31–32）。',
            },
            {
              label: '伊甸园的四条河纯属虚构地名；亚当是因为嫌弃管理果园太累才随便挑了一只动物作帮手',
              isCorrect: false,
              explanation: '创 2:14 的希底结河与伯拉河贯穿整部圣经历史；且 2:20 明言百兽中「只是那人没有遇见配偶帮助他」，故神亲自用肋骨建造女人。',
            },
          ],
        },
      ],
      nextChapterButtonLabel: '盖印第 2 章 · 率领亚当夏娃进入第 3 章（及全书 50 章中东与全球沙盘）',
    },
};
