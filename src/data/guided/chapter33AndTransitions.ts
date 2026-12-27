import { plateUvToGrid } from '../../assets/terrainPlates';
import type { BeatTransitionNarrative, GuidedChapterScript } from './types';

export const CHAPTER_33_GUIDED_SCRIPT: GuidedChapterScript = {
    chapter: 33,
    chapterTitle: '创世记 第 33 章 · 兄弟相见、疏割搭棚、示剑筑坛',
    chapterSubtitle: '雅各走在家眷前头，七次俯伏迎见以扫。兄弟分别后，带领家眷和牧群去疏割，再到示剑买地筑坛。',
    beats: [
      {
        id: 'ch33_b0_ranks',
        stepBadge: '第一幕 · 创世记 33:1–7 · 兄弟相见',
        shortTab: '家眷列队与七次俯伏',
        title: '以扫带着四百人来了，雅各上前迎见',
        startVerse: 1,
        endVerse: 7,
        visualStage: 'ch33_reconcile',
        cameraZoom: 0.64,
        focusGrid: plateUvToGrid('near_east', 0.3433, 0.5024),
        mosesQuestion: '雅各把孩子们交给家中的四位母亲后，自己走在队伍的哪里？',
        mythBrokenTag: '雅各一连七次俯伏，以扫跑来拥抱他',
        guidedInstruction:
          '依次为三队家眷排定前、中、后次序，再亲手引导雅各越众上前，一连七次俯伏迎见以扫（创 33:1–7）。',
        tasks: [
          {
            id: 't_ch33_arrange_family',
            label: '为家眷安排队列',
            mapPrompt: '两个使女和孩子在前，利亚和孩子随后，拉结与约瑟在最后（创 33:1–2）',
            ...plateUvToGrid('near_east', 0.3372, 0.4995),
            iconKind: 'family_ranks',
            unlockVerses: [1, 2],
            rewardToast: '家眷已列好队',
          },
          {
            id: 't_ch33_seven_bows_hug',
            label: '越众上前 · 七次俯伏',
            mapPrompt: '让雅各走在家眷前头，向以扫七次俯伏（创 33:3–7）',
            ...plateUvToGrid('near_east', 0.3448, 0.5022),
            iconKind: 'seven_bows',
            unlockVerses: [3, 7],
            rewardToast: '以扫跑来拥抱雅各，两人一起哭了',
          },
        ],
        study: {
          geoAndRelation: {
            title: '从雅博渡口到兄弟相见',
            body: '创 32:22–24 记载，雅各先让家人和所有的都过河，自己独自留下。天亮后，他经过毗努伊勒时大腿瘸了（创 32:31）。迎见以扫时，经文说「他自己在他们前头过去」（创 33:3）。',
          },
          scriptureDetail: {
            title: '以扫怎样迎接雅各？',
            body: '留意创 33:4 的动作：以扫跑来迎接，抱住雅各，搂着他的颈项，亲他，最后两人哭了。路加福音 15:20 描写父亲迎接回家的儿子时，也有类似的动作。',
          },
          hebrewAndRedemption: {
            title: '「一连七次俯伏在地」',
            body: '雅各七次俯伏，接着称哥哥为「我主」（创 33:8）。再读创 27:36，想一想他们这次相见时，雅各是怎样对待哥哥的。',
          },
          worldHistorySync: {
            title: '沙盘上的相见地点',
            body: '创 32:22 提到雅博渡口，创 33:16 记载以扫回往西珥。创 33 章没有指出兄弟相见的确切地点，沙盘把这一幕放在雅博河谷附近。',
          },
        },
      },
      {
        id: 'ch33_b1_gift_succoth',
        stepBadge: '第二幕 · 创世记 33:8–17 · 献礼与疏割',
        shortTab: '献礼 · 疏割搭棚',
        title: '献礼之后，带雅各一家和牧群去疏割',
        startVerse: 8,
        endVerse: 17,
        visualStage: 'ch33_reconcile',
        cameraZoom: 1.30,
        focusGrid: plateUvToGrid('near_east', 0.3448, 0.5022),
        mosesQuestion:
          '以扫愿意同行。雅各为什么请哥哥先走？',
        mythBrokenTag: '雅各按孩子和乳畜走得动的速度带领全队',
        guidedInstruction:
          '把礼物送给以扫。分别后，带家眷和牧群去疏割。全队到齐才能盖房搭棚。',
        tasks: [
          {
            id: 't_ch33_offer_blessing',
            label: '把牲畜礼物送给以扫',
            mapPrompt: '礼物经文列明 550 头牲畜，另有数目未记的驼驹（创 32:13–16；33:8–11）',
            ...plateUvToGrid('near_east', 0.3448, 0.5022),
            iconKind: 'blessing_flock',
            unlockVerses: [8, 11],
            rewardToast: '雅各再三恳求，以扫收下了礼物',
          },
          {
            id: 't_ch33_build_succoth',
            label: '带全队到疏割',
            mapPrompt: '② 带全队到疏割，再盖房搭棚（创 33:12–17）',
            ...plateUvToGrid('near_east', 0.326, 0.495),
            iconKind: 'succoth_booth',
            unlockVerses: [12, 17],
            rewardToast: '全队抵达疏割 · 房屋与牲畜草棚落成',
          },
        ],
        study: {
          geoAndRelation: {
            title: '以扫回西珥，雅各去疏割',
            body: '以扫提出同行，后来又提出留下几个随从。雅各请以扫先走，因为孩子们年幼，牛羊正在乳养，须按全队的脚力慢慢前行。以扫当天回了西珥，雅各去了疏割（创 33:12–17）。',
          },
          scriptureDetail: {
            title: '雅各送了多少牲畜？',
            body: '创 32:14–15 列明山羊 220 只、绵羊 220 只、正在喂奶的母骆驼 30 只、牛 50 头、驴 30 匹，合计 550 头牲畜，另有数目未记的驼驹。创 33:13–14 提到雅各还有正在乳养的牛羊，经文没有交代剩下的牧群一共有多少。',
          },
          hebrewAndRedemption: {
            title: '「礼物」在原文里用了两个词',
            body: '和合本在创 33:10–11 都译作「礼物」。第 10 节用的是 מִנְחָה（minḥāh，礼物），第 11 节用的是 בִּרְכָתִי（birkātî，我的祝福）。这个词也让人联想到兄弟先前为祝福发生的冲突（创 27:36）。',
          },
          worldHistorySync: {
            title: '疏割（Succoth）',
            body: '创 33:17 把疏割地名和雅各为牲畜搭棚连在一起。游戏用两条示意路线和画面中的人物、牲畜呈现护送。',
          },
        },
      },
      {
        id: 'ch33_b2_shechem_altar',
        stepBadge: '第三幕 · 创世记 33:18–20 · 到示剑买地筑坛',
        shortTab: '示剑买地筑坛',
        title: '雅各平安抵达示剑，在城东买地筑坛',
        startVerse: 18,
        endVerse: 20,
        visualStage: 'ch33_reconcile',
        cameraZoom: 0.78,
        focusGrid: plateUvToGrid('near_east', 0.322, 0.497),
        mosesQuestion: '雅各花了多少银子买地？他给祭坛起了什么名字？',
        mythBrokenTag: '雅各为祭坛起名叫伊利伊罗伊以色列',
        guidedInstruction:
          '沿沙盘示意路线前往示剑，用一百块银子向哈抹的子孙买下支帐棚的地，再在那里筑坛（创 33:18–20）。',
        tasks: [
          {
            id: 't_ch33_ford_jordan',
            label: '带全队前往示剑',
            mapPrompt: '沿沙盘示意路线前往迦南地的示剑城（创 33:18）',
            ...plateUvToGrid('near_east', 0.319, 0.495),
            iconKind: 'land_rise',
            unlockVerses: [18, 18],
            rewardToast: '雅各平安抵达示剑，在城东支搭帐棚',
          },
          {
            id: 't_ch33_shechem_altar',
            label: '用一百块银子买地筑坛',
            mapPrompt: '用一百块银子买下支帐棚的地，再筑一座坛（创 33:19–20）',
            ...plateUvToGrid('near_east', 0.307, 0.495),
            iconKind: 'silver_altar',
            unlockVerses: [19, 20],
            rewardToast: '地已买下，祭坛起名叫伊利伊罗伊以色列',
          },
        ],
        study: {
          geoAndRelation: {
            title: '亚伯兰、雅各和约瑟都与示剑有关',
            body: '亚伯兰曾在示剑筑坛（创 12:6–7），雅各也在这里筑坛（创 33:20）。后来，约瑟的骸骨葬在雅各所买的地里（书 24:32）。',
          },
          scriptureDetail: {
            title: '「平平安安的到了」',
            body: '雅各在伯特利许愿时提到「使我平平安安的回到我父亲的家」（创 28:21）。到了示剑，经文也用「平平安安」描写他从巴旦亚兰归来（创 33:18）。',
          },
          hebrewAndRedemption: {
            title: '祭坛名字里的「以色列」',
            body: '创 32:28 记载雅各得到「以色列」这个名字。创 33:20 祭坛的名字「伊利伊罗伊以色列」含有这个名字，和合本的注释是「神、以色列神的意思」。',
          },
          worldHistorySync: {
            title: '买地用的「一百块银子」',
            body: '和合本把创 33:19 的计价单位 קְשִׂיטָה（qesitah）译为「块银子」。这节经文没有说明它的形状或重量。',
          },
        },
      },
    ],
    review: {
      title: '创世记 第 33 章 · 回顾',
      subtitle: '回想雅各送出的礼物，以及他为什么带全队慢慢走。',
      fourDimTakeaways: [
        { badge: '① 兄弟相见', text: '雅各走在家眷前头，七次俯伏。以扫跑来抱住他，两人一起哭了。' },
        { badge: '② 以扫收礼', text: '礼物中有经文列明的 550 头牲畜，另有数目未记的驼驹。雅各再三恳求，以扫才收下。' },
        { badge: '③ 疏割搭棚', text: '因为孩子年幼、牛羊正在乳养，雅各请以扫先走。他到了疏割，为自己盖房、为牲畜搭棚。' },
        { badge: '④ 示剑筑坛', text: '雅各在示剑用一百块银子买地，筑坛起名叫伊利伊罗伊以色列。' },
      ],
      questions: [
        {
          id: 'ch33_q1',
          dimBadge: '经文中的数量',
          question: '从经文可以确定雅各有多少牲畜吗？',
          verseHint: '参创 32:14–15；33:13–14',
          options: [
            {
              label: '礼物列明 550 头牲畜，另有驼驹。雅各自己留下的牧群没有记载总数。',
              isCorrect: true,
              explanation: '创 32:14–15 列出礼物中的牲畜，驼驹的数目没有列出。创 33:13–14 还提到雅各的牛羊正在乳养。',
            },
            {
              label: '雅各的牲畜一共有 550 头，全都送给了以扫。',
              isCorrect: false,
              explanation: '读一读创 33:13，看看雅各送礼以后还要照顾哪些牲畜。',
            },
          ],
        },
        {
          id: 'ch33_q2',
          dimBadge: '留意队伍的脚力',
          question: '雅各为什么请以扫先走？',
          verseHint: '参创 33:13–14',
          options: [
            {
              label: '孩子们年幼，牛羊正在乳养，雅各要按他们的脚力慢慢走。',
              isCorrect: true,
              explanation: '雅各担心催赶会让群畜死去，所以要按群畜和孩子的力量前行。',
            },
            {
              label: '雅各想趁以扫先走，抓紧时间催赶牛羊。',
              isCorrect: false,
              explanation: '创 33:13 记载雅各担心催赶会害死群畜。',
            },
          ],
        },
      ],
      nextChapterButtonLabel: '盖印第 33 章 · 进入第 34 章（示剑城危机与洁净上伯特利）›',
    },
};

export const BEAT_TRANSITION_NARRATIVES: Record<string, BeatTransitionNarrative> = {
  ch1_b1_day1: {
    eyebrow: '何烈山荆棘中的呼召 · 创世异象开启',
    headline: '起初，神创造天地',
    bridge:
      '摩西脱下脚上的鞋，恭敬侍立在荆棘火焰显现的圣地前。神向他晓谕天地万物的起头——此时尚无穹苍、陆地、草木与日月，唯有空虚混沌、渊面黑暗，神的灵运行在水面上。',
  },
  ch1_b2_day2: {
    eyebrow: '有晚上，有早晨 · 这是头一日（创 1:5）',
    headline: '头一日礼成 · 黑暗中显出真光分开昼夜',
    bridge:
      '太初真光已在无边黑暗中按神的话语显现，光与暗各归其位。有晚上，有早晨——此时仍无陆地与植物，神的异象指向翻涌的深渊诸水，第二日的空气穹苍即将立定。',
  },
  ch1_b3_day3: {
    eyebrow: '有晚上，有早晨 · 是第二日（创 1:8）',
    headline: '第二日礼成 · 空气分开上下诸水',
    bridge:
      '空气以上的水与空气以下的水已经分开，神称空气为「天」。随着第三日到来，天下的水聚在一处——无人耕种的原始大陆即将露出，自然发生青草、结种子的菜蔬与结果子的树木。',
  },
  ch1_b4_day4: {
    eyebrow: '有晚上，有早晨 · 是第三日（创 1:13）',
    headline: '第三日礼成 · 旱地露出与野生草木各从其类',
    bridge:
      '原始大陆与海岸已经显露，嫩青草、野生结子谷草与包核果树铺满原野。前三日「光暗、水天、海陆」三大领域皆已齐备——第四日，神要在天空摆列大小二光与众星来管昼夜、定节令。',
  },
  ch1_b5_day5: {
    eyebrow: '有晚上，有早晨 · 是第四日（创 1:19）',
    headline: '第四日礼成 · 大小二光与众星各司其职',
    bridge:
      '大光管昼、小光与众星管夜，邻邦顶礼膜拜的日月星辰只是神摆列在天空定节令的受造光体。第五日清晨，浩瀚海洋与高天即将充满大鱼、游鱼与展翅的百鸟。',
  },
  ch1_b6_day6: {
    eyebrow: '有晚上，有早晨 · 是第五日（创 1:23）',
    headline: '第五日礼成 · 大鱼戏水与百鸟蒙福',
    bridge:
      '深海大鱼欢跃水中，飞鸟成群掠过天际，领受「滋生繁多」的赐福。第六日破晓，万有静候创世最高潮——神要造出地上走兽牲畜，并照着自己的形像造男造女！',
  },
  ch2_b0_sabbath: {
    eyebrow: '有晚上，有早晨 · 是第六日 · 神看着一切所造的都甚好（创 1:31）',
    headline: '天地万物都造齐了 · 第七日圣安息',
    bridge:
      '六日创造大工圆满落成，神看着一切所造的都甚好！进入第 2 章开头，神在第七日歇了祂一切创造的工，赐福给第七日，定为圣日。',
  },
  ch2_b1_adam_eden: {
    eyebrow: '创造天地的来历（Toledot · 创 2:4）',
    headline: '视角推近东方伊甸 · 尘土造人与生命气息',
    bridge:
      '从第 1 章宇宙全景推近至创 2:4 的人类家园特写：野地草木未长、无人耕地之时，有雾气从地上腾起滋润遍地。耶和华神用地上的尘土造人，将生气吹在他鼻孔里，并在东方的伊甸立了一座园子。',
  },
  ch2_b2_four_rivers: {
    eyebrow: '创世记 2:10–14 · 真实近东历史地理',
    headline: '有河从伊甸流出来滋润那园子，从那里分为四道',
    bridge:
      '生命树与分别善恶树屹立在园当中。一道河从伊甸流出来滋润园子，从那里分为比逊、基训、希底结与伯拉四道源头——比逊河环绕产天然好金、珍珠（香脂）与红玛瑙的哈腓拉全地。',
  },
  ch2_b3_covenant_trees: {
    eyebrow: '创世记 2:15–17 · 祭司职分与恩典圣约',
    headline: '修理看守的尊荣 · 随意吃与唯一界限',
    bridge:
      '耶和华神将那人安置在伊甸园，使他修理看守。在园中果树之间，神向亚当颁布吩咐——先是丰盛慷慨的「园中各样树上的果子，你可以随意吃」，后是唯独分别善恶树不可吃的保护边界。',
  },
  ch2_b4_eve: {
    eyebrow: '创世记 2:18–25 · 那人独居不好',
    headline: '百兽起名与神取肋骨建造女人',
    bridge:
      '在「甚好」的创造里，神指出唯一一件「不好」——那人独居不好。各样活物走过亚当面前领受名字，直到神使亚当沉睡，取下肋骨造成女人领到他跟前；当时夫妻二人赤身露体，并不羞耻。',
  },
  ch3_entry: {
    eyebrow: '创世记前两章镌刻完成 · 步入第 3–50 章救赎历史沙盘',
    headline: '从伊甸圣约走向挪亚方舟与列祖迁徙长卷',
    bridge:
      '创世与伊甸的美善根基已经立定。接下来，你将继续在这幅古近东历史地理沙盘上，经历第 3 章失乐园与皮衣恩典、第 6–8 章歌斐木方舟，以及亚伯拉罕、以撒、雅各、约瑟的圣约史诗！',
  },
  ch33_b1_gift_succoth: {
    eyebrow: '献礼与疏割 · 创世记 33:8–17',
    headline: '我见了你的面，如同见了神的面',
    bridge:
      '兄弟拥抱落泪。雅各请以扫收下礼物，随后按孩子和乳畜的脚力慢慢走，到了疏割为自己盖房、为牲畜搭棚。',
  },
  ch33_b2_shechem_altar: {
    eyebrow: '示剑买地筑坛 · 创世记 33:18–20',
    headline: '平平安安抵示剑 · 筑坛「伊利伊罗伊以色列」',
    bridge:
      '以扫回了西珥，雅各在疏割盖了房屋和牲畜棚。接下来，沿沙盘示意路线带全队去示剑，买下支帐棚的地，在那里筑坛。',
  },
  ch34_entry: {
    eyebrow: '创世记第 33 章圆满礼成 · 步入第 34 章',
    headline: '示剑城东的试炼与迈向伯特利的洁净呼召',
    bridge:
      '雅各平安回到迦南，在示剑筑起「伊利伊罗伊以色列」祭坛。下一章讲述他的女儿底拿和示剑城发生的事。',
  },
};
