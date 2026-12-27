import { gridToWorld } from '../../engine/isometric';
import type { GameWorld } from '../gameWorld';

export const gameWorldScenarioMethods = {
  updateScenarioLogic(this: GameWorld, dt: number): void {
    if (this.scenarioId === 'noah_ark') {
      const arkBuilt = this.buildings.filter((b) => b.kind === 'ark' && b.completed).length;
      const pairsBoarded = this.units.filter((u) => u.kind === 'ark_pair' && u.boarded).length;
      const altarsBuilt = this.buildings.filter((b) => b.kind === 'altar' && b.completed).length;

      if (this.stage === 1) {
        this.objectives = [
          {
            id: 'ark_1',
            label: '砍伐歌斐柏木与采集粮食，建造并完工【挪亚方舟】',
            verseRef: '创 6:14–22',
            current: arkBuilt,
            target: 1,
            completed: arkBuilt >= 1,
          },
          {
            id: 'ark_pairs_prep',
            label: '探索树林或施放挪亚【百兽鸣号】召集成对洁净活物登舟',
            verseRef: '创 7:2–9',
            current: Math.min(3, pairsBoarded),
            target: 3,
            completed: pairsBoarded >= 3,
          },
        ];
        if (arkBuilt >= 1 && pairsBoarded >= 3) {
          this.stage = 2;
          this.floodPhaseTimer = 10; // 10秒高光大洪水涨落与白鸽衔橄榄叶演出
          this.sound.playShofar();
          this.unlockScripture(
            '创世记 7:11–16; 8:11',
            '大渊裂开与白鸽衔回橄榄新叶',
            '当挪亚六百岁，二月十七日那一天，大渊的泉源都裂开了，天上的窗户也敞开了……耶和华就把他关在方舟里头。……到了晚上，鸽子回到他那里，嘴里叼着一个新拧下来的橄榄叶子，挪亚就知道地上的水退了。',
            '洪水泛滥之后渐退，方舟平安停靠亚拉腊山麓'
          );
          this.showBanner(
            '创世记 7–8 章 · 洪峰存留与橄榄新叶',
            '耶和华亲自关上方舟之门，洪水漫过低地后渐退，白鸽叼回新拧橄榄叶！',
            9
          );
        }
      } else if (this.stage === 2) {
        this.floodPhaseTimer -= dt;
        // 水位先涨到 0.85 再退回 0
        const progress = 1 - Math.max(0, this.floodPhaseTimer) / 10;
        this.floodLevel = progress < 0.55 ? (progress / 0.55) * 0.85 : ((1 - progress) / 0.45) * 0.85;
        this.objectives = [
          {
            id: 'ark_flood',
            label: '在方舟中安然度过洪峰，等候白鸽衔回橄榄叶水退',
            verseRef: '创 8:1–14',
            current: Math.min(10, Math.round(10 - this.floodPhaseTimer)),
            target: 10,
            completed: this.floodPhaseTimer <= 0,
          },
        ];
        if (this.floodPhaseTimer <= 0) {
          this.floodLevel = 0;
          this.stage = 3;
          this.resources.stone = Math.max(this.resources.stone, 45); // 确保石料足够筑坛
          this.showBanner(
            '创世记 8:20 – 9:13 · 出舟筑坛与彩虹之约',
            '大地已干！请用原石修筑一座【原石祭坛】献上感恩燔祭，迎接云中彩虹圣约',
            8
          );
        }
      } else if (this.stage === 3) {
        this.objectives = [
          {
            id: 'ark_altar',
            label: '水退之后修筑一座【原石祭坛】向耶和华献感恩燔祭',
            verseRef: '创 8:20; 9:13',
            current: altarsBuilt,
            target: 1,
            completed: altarsBuilt >= 1,
          },
        ];
        if (altarsBuilt >= 1) {
          this.showRainbow = true;
          this.markCompendiumUnlocked('gen-7-8');
          this.markCompendiumUnlocked('gen-9-10');
          this.unlockScripture(
            '创世记 8:20; 9:13',
            '云中彩虹：永世圣约记号',
            '挪亚为耶和华筑了一座坛，拿各类洁净的牲畜、飞鸟献在坛上为燔祭。……神说：“我把虹放在云彩中，这就可作我与地立约的记号了。”',
            '第一幕《方舟洪峰》圆满通关！'
          );
          this.completeScenario(
            '你已亲历《创世记》第 6–9 章完整历程：凭信心砍伐歌斐木建成三层方舟、招聚成对百兽避过洪峰，并在亚拉腊山麓筑坛迎来云彩中的彩虹之约！'
          );
        }
      }
      return;
    }

    if (this.scenarioId === 'abram_canaan') {
      const tentsBuilt = this.buildings.filter((b) => b.kind === 'tent' && b.completed).length;
      const altarsBuilt = this.buildings.filter((b) => b.kind === 'altar' && b.completed).length;
      const retainersCount = this.units.filter(
        (u) => u.faction === 'player' && u.kind === 'retainer'
      ).length;
      const enemiesLeft = this.units.filter((u) => u.faction === 'enemy' && u.hp > 0).length;

      if (this.stage === 1) {
        this.objectives = [
          {
            id: 'ab_tent',
            label: '在应许之地支搭至少 1 座【游牧黑帐棚】安顿家眷',
            verseRef: '创 12:8',
            current: Math.min(1, tentsBuilt),
            target: 1,
            completed: tentsBuilt >= 1,
          },
          {
            id: 'ab_altars',
            label: '开采原石修筑 2 座【原石祭坛】（摩利橡树与伯特利）求告神名',
            verseRef: '创 12:7–8',
            current: Math.min(2, altarsBuilt),
            target: 2,
            completed: altarsBuilt >= 2,
          },
        ];

        if (tentsBuilt >= 1 && altarsBuilt >= 2 && !this.activeChoiceModal) {
          this.triggerLotSeparationModal();
        }
      } else if (this.stage === 2) {
        this.objectives = [
          {
            id: 'ab_muster',
            label: '建造【壮丁营帐】并集结至少 4 名家里生养的精练壮丁',
            verseRef: '创 14:14',
            current: Math.min(4, retainersCount),
            target: 4,
            completed: retainersCount >= 4,
          },
          {
            id: 'ab_rescue',
            label: '率队突袭东北方【但城·四王营寨】，击败守军解救侄儿罗得',
            verseRef: '创 14:15–16',
            current: 3 - enemiesLeft,
            target: 3,
            completed: enemiesLeft === 0,
          },
        ];
      }
      return;
    }

    // 第三幕 joseph_egypt
    const wellsCount = this.buildings.filter((b) => b.kind === 'well' && b.completed).length;
    const farmsCount = this.buildings.filter((b) => b.kind === 'farm' && b.completed).length;
    const granariesCount = this.buildings.filter((b) => b.kind === 'granary' && b.completed).length;

    if (this.stage === 1) {
      const foodGoal = 420;
      this.objectives = [
        {
          id: 'jo_infra',
          label: '把握七个丰年：修筑至少 1 口【活水深井】与 2 座【王室粮仓】',
          verseRef: '创 41:35, 48',
          current: Math.min(1, wellsCount) + Math.min(2, granariesCount),
          target: 3,
          completed: wellsCount >= 1 && granariesCount >= 2,
        },
        {
          id: 'jo_farms',
          label: '在尼罗河黑土开垦至少 3 块【丰收麦田】全力耕收',
          verseRef: '创 41:47',
          current: Math.min(3, farmsCount),
          target: 3,
          completed: farmsCount >= 3,
        },
        {
          id: 'jo_food',
          label: `积蓄五谷如海边的沙（当前粮草储备达 ${foodGoal}）`,
          verseRef: '创 41:49',
          current: Math.min(foodGoal, Math.floor(this.resources.food)),
          target: foodGoal,
          completed: this.resources.food >= foodGoal,
        },
      ];

      if (wellsCount >= 1 && granariesCount >= 2 && farmsCount >= 3 && this.resources.food >= foodGoal) {
        this.stage = 2;
        this.isFamine = true;
        this.sound.playShofar();
        this.unlockScripture(
          '创世记 41:53–56',
          '七个丰年完结，七个荒年临到天下',
          '埃及地的七个丰年一完，七个荒年就来了，正如约瑟所说的。各地都有饥荒；惟独埃及全地有粮食。……约瑟开了各处的仓，粜粮给埃及人。',
          '现在请点击左下指挥台的【开仓赈济饥民】发放存粮救活百姓！'
        );
        this.showBanner(
          '创世记 41:54 – 42 章 · 七个大荒年降临',
          '田地干旱减产！请在指挥台执行 2 次【开仓赈济饥民】，迎接下埃及籴粮的十位兄长',
          9
        );
        this.onUiChange?.();
      }
    } else if (this.stage === 2) {
      this.objectives = [
        {
          id: 'jo_relief',
          label: '在左下指挥台点击执行 2 次【开仓赈济饥民】（每次消耗100粮草）',
          verseRef: '创 41:56; 42:6',
          current: Math.min(2, this.famineReliefCount),
          target: 2,
          completed: this.famineReliefCount >= 2,
        },
      ];
    } else if (this.stage === 3) {
      const goshen = this.landmarks.find((l) => l.id === 'lm_goshen')!;
      const goshenTent = this.buildings.filter(
        (b) =>
          b.kind === 'tent' &&
          b.completed &&
          Math.hypot(b.gx - goshen.gx, b.gy - goshen.gy) <= 9
      ).length;
      const goshenAltar = this.buildings.filter(
        (b) =>
          b.kind === 'altar' &&
          b.completed &&
          Math.hypot(b.gx - goshen.gx, b.gy - goshen.gy) <= 9
      ).length;

      this.objectives = [
        {
          id: 'jo_goshen_tent',
          label: '渡过浅滩前往东北方【歌珊肥美牧区】，修筑 1 座【游牧黑帐棚】安置雅各全家',
          verseRef: '创 47:11',
          current: Math.min(1, goshenTent),
          target: 1,
          completed: goshenTent >= 1,
        },
        {
          id: 'jo_goshen_altar',
          label: '在【歌珊肥美牧区】修筑 1 座【原石祭坛】敬拜看顾以色列的耶和华',
          verseRef: '创 46:1; 50:20',
          current: Math.min(1, goshenAltar),
          target: 1,
          completed: goshenAltar >= 1,
        },
      ];

      if (goshenTent >= 1 && goshenAltar >= 1) {
        this.markCompendiumUnlocked('gen-46-50');
        this.unlockScripture(
          '创世记 50:20',
          '全书荣耀总结：神的意思原是好的',
          '从前你们的意思是要害我，但神的意思原是好的，要保全许多人的生命，成就今日的光景。',
          '以色列全家七十人安居歌珊地，生养众多，极是强盛！'
        );
        this.completeScenario(
          '你已亲历《创世记》第 41–50 章收官史诗：在尼罗河七丰年未雨绸缪建仓积谷、七荒年开仓救活天下苍生、以恩典饶恕众兄长，并将父亲雅各全家七十人迎入歌珊美地！'
        );
      }
    }
  },

  triggerLotSeparationModal(this: GameWorld): void {
    this.activeChoiceModal = {
      id: 'lot_choice',
      chapterRef: '创世记 13:5–15',
      title: '牧人相争与约旦河平原抉择',
      scriptureQuote:
        '“亚伯兰的牧人和罗得的牧人相争。亚伯兰就对罗得说：‘你我不可相争，你的牧人和我的牧人也不可相争，因为我们是骨肉。遍地不都在你眼前吗？请你离开我：你向左，我就向右；你向右，我就向左。’”',
      situationDesc:
        '随着家族羊群与帐棚日益繁盛，高地草场紧缺，双方牧人在水源处发生争执。作为族长亚伯兰，你将如何决断？',
      options: [
        {
          id: 'yield_to_lot',
          label: '凭信心主动谦让：让侄儿罗得优先挑选滋润的约旦河平原',
          sublabel: '符合《创世记》13:8–9 原典见证',
          isBiblical: true,
          feedback:
            '罗得举目看见约旦河全平原滋润如同园子，便往东迁移渐渐挪移帐棚直到所多玛。罗得离别后，耶和华对亚伯兰说：“你举目向东西南北观看；凡你所看见的一切地，我都要赐给你和你的后裔，直到永远！”',
        },
        {
          id: 'seize_plain',
          label: '仗着长辈身份强占肥沃河谷，把罗得赶去干旱山地',
          sublabel: '违背列祖柔和谦卑之信',
          isBiblical: false,
          feedback:
            '《创世记》13章记载，亚伯兰并不凭血气争夺眼前的肥美草场，因为他的眼目仰望神所应许的那座有根基的城。请回到圣经原典的信心抉择。',
        },
      ],
    };
    this.onUiChange?.();
  },

  triggerMelchizedekModal(this: GameWorld): void {
    this.activeChoiceModal = {
      id: 'melchizedek_choice',
      chapterRef: '创世记 14:18–23',
      title: '沙微谷凯旋：麦基洗德的祝福与所多玛王的试探',
      scriptureQuote:
        '“又有撒冷王麦基洗德带着饼和酒出来迎接；他是至高神的祭司。他为亚伯兰祝福……所多玛王对亚伯兰说：‘你把人口给我，财物你自己拿去吧！’”',
      situationDesc:
        '你率领家里生养的精练壮丁大破北方四王，成功夺回侄儿罗得与一切被掳百姓！归途中，至高神的祭司麦基洗德献上饼酒祝福，而所多玛王提出把满车金银财物送给你。',
      options: [
        {
          id: 'tithe_and_refuse',
          label: '把所得拿出十分之一献给麦基洗德；对所多玛王宣告“一根线、一根鞋带我都不拿”！',
          sublabel: '符合《创世记》14:20–23 原典见证',
          isBiblical: true,
          feedback:
            '亚伯兰向至高的神举手起誓：“凡是你的东西，就是一根线、一根鞋带，我都不拿，免得你说：‘我使亚伯兰富足！’”——荣耀归于至高神！',
        },
        {
          id: 'keep_spoils',
          label: '收下所多玛王的全部金银战利品扩充私囊',
          sublabel: '违背圣经原典见证',
          isBiblical: false,
          feedback:
            '亚伯兰深知赐福与得胜全在乎天地的主、至高的神，绝不与败坏的所多玛有财利瓜葛。请作出合乎经文的宣告！',
        },
      ],
    };
    this.onUiChange?.();
  },

  triggerJosephBrothersModal(this: GameWorld): void {
    this.activeChoiceModal = {
      id: 'joseph_forgive',
      chapterRef: '创世记 44:33 – 45:8',
      title: '银杯辨心与弟兄放声相认',
      scriptureQuote:
        '“约瑟在左右站着的人面前情不自禁，吩咐一声说：‘人都要离开我出去！’约瑟和弟兄们相认的时候，并没有一人站在他面前……他说：‘我是你们的兄弟约瑟，就是你们所卖到埃及的。’”',
      situationDesc:
        '迦南连年饥荒，当年曾把你卖作奴隶的十位哥哥来到粮仓前俯伏籴粮。经过银杯试验，四哥犹大甘愿代小弟便雅悯作奴仆，免得老父雅各悲惨白发下阴间。此刻你将如何回应？',
      options: [
        {
          id: 'forgive_brothers',
          label: '放声大哭与弟兄相认：“不要自忧自恨，差我到这里来的不是你们，乃是神！”',
          sublabel: '符合《创世记》45:5–8 救赎高潮',
          isBiblical: true,
          feedback:
            '约瑟伏在兄弟便雅悯的颈项上哭，又与众弟兄亲嘴！法老听见后欢喜赐下车辆，命约瑟把父亲雅各和全家七十人都接到埃及最肥美的【歌珊地】居住！',
        },
        {
          id: 'avenge_brothers',
          label: '翻出多坍旧账，将十个哥哥全部关进埃及大牢报仇',
          sublabel: '违背《创世记》饶恕与神圣护理主旨',
          isBiblical: false,
          feedback:
            '约瑟在苦难中早已看见神超越人恶意的主权美意——为要给以色列家存留余种、大施拯救。请选择以恩典相认！',
        },
      ],
    };
    this.onUiChange?.();
  },

  resolveChoiceOption(this: GameWorld, optionId: string): { closed: boolean; feedback: string; isBiblical: boolean } {
    if (!this.activeChoiceModal) {
      return { closed: true, feedback: '', isBiblical: false };
    }
    const modal = this.activeChoiceModal;
    const opt = modal.options.find((o) => o.id === optionId);
    if (!opt) return { closed: false, feedback: '', isBiblical: false };

    if (!opt.isBiblical) {
      return { closed: false, feedback: opt.feedback, isBiblical: false };
    }

    // 选择了忠于圣经原典的道路！
    this.activeChoiceModal = null;
    this.sound.playScriptureChime();

    if (modal.id === 'lot_choice') {
      this.stage = 2;
      this.markCompendiumUnlocked('gen-13');
      this.resources.wood += 60;
      this.resources.food += 90;
      this.resources.faith += 30;
      // 驱散希伯仑与东北但城敌营视野，吹响军情警报！
      this.revealCircle(14, 33, 7);
      this.revealCircle(34, 8, 7);
      this.unlockScripture(
        '创世记 13:14–15; 14:14',
        '举目四望应许地 & 四王掳走罗得急报',
        '耶和华对亚伯兰说：“从你所在的地方，你举目向东西南北观看；凡你所看见的一切地，我都要赐给你和你的后裔……”不久逃出来的人报信：四王掳走了住在所多玛的罗得！',
        '请立即建造【壮丁营帐】集结精练壮丁，挥师东北角营救罗得！'
      );
      this.showBanner(
        '创世记 第 14 章 · 夜间奇袭救罗得',
        '侄儿罗得在东北方【但城营寨】被四王掳去！请修筑【壮丁营帐】召集至少4名精练壮丁前往解救',
        9
      );
    } else if (modal.id === 'melchizedek_choice') {
      this.markCompendiumUnlocked('gen-14');
      this.unlockScripture(
        '创世记 14:18–20, 22–23',
        '至高神的祭司麦基洗德祝福',
        '撒冷王麦基洗德带着饼和酒出来迎接……他为亚伯兰祝福，说：“愿天地的主、至高的神赐福与亚伯兰！至高的神把敌人交在你手里，是应当称颂的！”亚伯兰就把所得的拿出十分之一来，给麦基洗德。',
        '第二幕《信心之父与夜袭救罗得》荣耀通关！'
      );
      this.completeScenario(
        '你已亲历《创世记》第 12–14 章壮阔旅程：从哈兰踏入未知迦南、在摩利橡树与伯特利筑坛求告、以宽广信心谦让罗得，并率精练壮丁奇袭救回亲人、在麦基洗德面前守住圣约纯全！'
      );
    } else if (modal.id === 'joseph_forgive') {
      this.stage = 3;
      this.markCompendiumUnlocked('gen-42-45');
      this.resources.wood += 50;
      this.resources.stone += 50;
      // 照亮东北部歌珊地
      this.revealCircle(31, 11, 8);
      this.unlockScripture(
        '创世记 45:5, 7–8',
        '差我到这里来的不是你们，乃是神',
        '现在，不要因为把我卖到这里自忧自恨。这是神差我在你们以先来，为要保全生命。……差我到这里来的不是你们，乃是神。',
        '请越过河中浅滩前往东北方翠绿的【歌珊肥美牧区】修筑黑帐棚与石坛，迎接父亲雅各全家！'
      );
      this.showBanner(
        '创世记 46–50 章 · 迎接雅各全家安居歌珊地',
        '东北方【歌珊肥美牧区】已照亮！请派家丁渡过尼罗河浅滩，在歌珊修筑1座黑帐棚与1座原石祭坛',
        9
      );
    }

    this.onUiChange?.();
    return { closed: true, feedback: opt.feedback, isBiblical: true };
  },

  completeScenario(this: GameWorld, summary: string): void {
    this.victory = true;
    this.victorySummary = summary;
    if (!this.savedProgress.completedScenarios.includes(this.scenarioId)) {
      this.savedProgress.completedScenarios.push(this.scenarioId);
      this.saveProgress();
    }
    this.sound.playScriptureChime();
    this.onUiChange?.();
  },

  getWorldBoundsCenter(this: GameWorld, gx: number, gy: number): { wx: number; wy: number } {
    return gridToWorld(gx, gy);
  },
};
