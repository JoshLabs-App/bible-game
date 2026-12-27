import { GuidedBeat } from '../../data/guidedCreationChapters';
import { Unit } from '../../types';
import { placeSuccothSlot, SUCCOTH_CAMP, SUCCOTH_DEPARTURE, SUCCOTH_FLOCKS } from '../succothEscort';
import type { MacroWorld } from '../macroWorld';

export const macroCh33SpawnMethods = {
  spawnCh33ShowcaseUnits(this: MacroWorld, chapter: number, beat: GuidedBeat): void {
    // 第 33 章用画面单位表现家眷、牲畜和以扫的随从。雅各留下的牲畜总数未见于经文。
    if (chapter === 33) {
      const { jabbokPt, meetPt, esauCampPt, fordPt, shechemPt } = this.getCh33Layout();
      const faceTowardEsau = Math.atan2(esauCampPt.gy - jabbokPt.gy, esauCampPt.gx - jabbokPt.gx);
      const faceTowardJacob = Math.atan2(jabbokPt.gy - esauCampPt.gy, jabbokPt.gx - esauCampPt.gx);
      this.activeCaravanRoute = null;

      if (this.completedTaskIds.has('t_ch33_build_succoth')) {
        this.builtSites['succoth'] = 'camp_tent';
      }

      const addStock = (
        species: 'sheep_pair' | 'camel' | 'cattle' | 'donkey',
        name: string,
        gx: number,
        gy: number,
        spd: number,
        showTag: boolean,
        groupKey: Unit['squadGroupKey'],
        facing = 0.65
      ) => {
        const u = this.makeWalkableUnit(species === 'sheep_pair' ? 'sheep' : 'ark_pair', name, gx, gy, spd);
        if (species !== 'sheep_pair') u.animalSpecies = species;
        u.isMateCompanion = !showTag;
        u.squadGroupKey = groupKey;
        u.facing = facing;
        u.isGrazing = Math.random() < 0.82;
        u.wanderTimer = 1.8 + Math.random() * 3.5;
        this.units.push(u);
        return u;
      };

      const addPerson = (
        kind: Unit['kind'],
        name: string,
        gx: number,
        gy: number,
        spd: number,
        showTag: boolean,
        groupKey: Unit['squadGroupKey'],
        isFemale = false,
        facing = faceTowardEsau,
        visualRole?: Unit['ch33VisualRole']
      ) => {
        const u = this.makeWalkableUnit(kind, name, gx, gy, spd);
        u.isFemale = isFemale;
        u.isMateCompanion = !showTag;
        u.squadGroupKey = groupKey;
        u.facing = facing;
        if (visualRole) u.ch33VisualRole = visualRole;
        this.units.push(u);
        return u;
      };

      if (beat.id === 'ch33_b0_ranks') {
        const hugged = this.completedTaskIds.has('t_ch33_seven_bows_hug');
        const arranged = this.completedTaskIds.has('t_ch33_arrange_family');

        // 0. 族长雅各（毗努伊勒微跛步态，全部站立于雅博河南岸纯干地草坡）
        const jacobPos = hugged
          ? { gx: meetPt.gx - 0.65, gy: meetPt.gy - 0.15 }
          : arranged
            ? { gx: jabbokPt.gx + 3.4, gy: jabbokPt.gy + 0.2 }
            : { gx: jabbokPt.gx + 2.4, gy: jabbokPt.gy + 0.4 };
        const jacob = this.makeWalkableUnit(
          'patriarch',
          hugged ? '雅各（与兄相拥而哭）' : '雅各（以色列）',
          jacobPos.gx,
          jacobPos.gy,
          8.0
        );
        jacob.hasPenielLimp = true;
        jacob.facing = faceTowardEsau;
        this.units.push(jacob);
        this.selectedUnitIds.add(jacob.id);

        // 创 33:2 家眷在南岸干地上的三组横向梯队（使女 maid / 利亚 matriarch / 拉结 rachel / 非约瑟孩童 child / 幼童约瑟 joseph_child）
        const r1Base = arranged ? { gx: jabbokPt.gx + 1.4, gy: jabbokPt.gy + 0.8 } : { gx: jabbokPt.gx + 0.9, gy: jabbokPt.gy + 1.6 };
        addPerson('villager', '使女和她们的孩子', r1Base.gx, r1Base.gy, 8.6, !hugged, 'rank1', true, faceTowardEsau, 'maid');
        addPerson('villager', '使女悉帕', r1Base.gx - 0.85, r1Base.gy + 0.35, 8.5, false, 'rank1', true, faceTowardEsau, 'maid');
        addPerson('villager', '但与拿弗他利', r1Base.gx + 0.75, r1Base.gy + 0.3, 8.7, false, 'rank1', false, faceTowardEsau, 'child');
        addPerson('villager', '迦得与亚设', r1Base.gx - 0.35, r1Base.gy + 0.8, 8.4, false, 'rank1', false, faceTowardEsau, 'child');
        addPerson('villager', '前队随行仆婢', r1Base.gx + 0.5, r1Base.gy + 0.85, 8.3, false, 'rank1', true, faceTowardEsau, 'maid');

        const r2Base = arranged ? { gx: jabbokPt.gx - 0.3, gy: jabbokPt.gy + 1.25 } : { gx: jabbokPt.gx - 0.55, gy: jabbokPt.gy + 2.1 };
        addPerson('villager', '利亚和她的孩子', r2Base.gx, r2Base.gy, 8.0, !hugged, 'rank2', true, faceTowardEsau, 'leah');
        addPerson('villager', '长子流便与犹大', r2Base.gx + 0.75, r2Base.gy + 0.3, 8.1, false, 'rank2', false, faceTowardEsau, 'child');
        addPerson('villager', '西缅与利未', r2Base.gx - 0.8, r2Base.gy + 0.35, 8.0, false, 'rank2', false, faceTowardEsau, 'child');
        addPerson('villager', '以萨迦与西布伦', r2Base.gx - 0.3, r2Base.gy + 0.85, 7.9, false, 'rank2', false, faceTowardEsau, 'child');
        addPerson('villager', '随行家眷', r2Base.gx + 0.5, r2Base.gy + 0.85, 7.8, false, 'rank2', true, faceTowardEsau, 'maid');

        const r3Base = arranged ? { gx: jabbokPt.gx - 2.0, gy: jabbokPt.gy + 1.7 } : { gx: jabbokPt.gx - 2.0, gy: jabbokPt.gy + 2.55 };
        addPerson('villager', '拉结和约瑟', r3Base.gx, r3Base.gy, 7.4, true, 'rank3', true, faceTowardEsau, 'rachel');
        const josephAct1 = addPerson('villager', '幼童约瑟', r3Base.gx + 0.72, r3Base.gy + 0.25, 7.3, false, 'rank3', false, faceTowardEsau, 'joseph');
        josephAct1.isJosephChild = true;
        addPerson('villager', '随行仆人', r3Base.gx - 0.78, r3Base.gy + 0.45, 7.5, false, 'rank3', false, faceTowardEsau);
        addPerson('villager', '随行仆婢', r3Base.gx + 0.15, r3Base.gy + 0.82, 7.2, false, 'rank3', true, faceTowardEsau, 'maid');

        // 创 32:14–16 献礼牲畜群稳妥置于雅博河南岸宽阔草坡侧翼（100% 旱地，彻底远离北侧河道）
        const giftBaseX = jabbokPt.gx + 6.2;
        const giftBaseY = jabbokPt.gy + 4.8;
        addPerson('villager', '送礼的仆人', giftBaseX - 0.6, giftBaseY + 0.8, 7.6, !hugged, 'esau_gift');
        addPerson('villager', '牧驼仆人', giftBaseX + 2.2, giftBaseY + 1.5, 7.5, false, 'esau_gift');
        for (let s = 0; s < 6; s++) {
          addStock(
            'sheep_pair',
            s < 3 ? '献礼的山羊' : '献礼的绵羊',
            giftBaseX + (s % 3) * 1.15,
            giftBaseY - 0.4 + Math.floor(s / 3) * 1.05,
            4.2,
            false,
            'esau_gift',
            0.8
          );
        }
        for (let c = 0; c < 3; c++) {
          addStock(
            'camel',
            c === 0 ? '献礼的母骆驼与驼驹' : '献礼的骆驼',
            giftBaseX + 3.4 + c * 1.35,
            giftBaseY + 0.3 + (c % 2) * 0.95,
            4.6,
            c === 0 && !hugged,
            'esau_gift',
            0.75
          );
        }
        for (let b = 0; b < 3; b++) {
          addStock(
            'cattle',
            '献礼的牛',
            giftBaseX + 0.8 + b * 1.3,
            giftBaseY + 2.1 + (b % 2) * 0.75,
            3.9,
            false,
            'esau_gift',
            0.85
          );
        }
        for (let d = 0; d < 2; d++) {
          addStock(
            'donkey',
            '献礼的母驴与驴驹',
            giftBaseX + 4.2 + d * 1.25,
            giftBaseY + 2.3 + d * 0.65,
            4.3,
            false,
            'esau_gift',
            0.7
          );
        }

        // 雅各家中的牧群与牧人（置于南岸西南草甸，避开雅博河与七拜通道）
        const herdX = jabbokPt.gx - 1.2;
        const herdY = jabbokPt.gy + 5.6;
        addPerson('villager', '看护牧群的仆人', herdX - 0.5, herdY + 0.4, 7.4, false, 'clan_herd');
        addPerson('villager', '赶牛仆人', herdX + 3.0, herdY + 0.2, 7.2, false, 'clan_herd');
        for (let i = 0; i < 6; i++) {
          addStock(
            'sheep_pair',
            i === 0 ? '乳养母羊群（创 33:13）' : '斑点绵羊山羊群',
            herdX + (i % 3) * 1.2,
            herdY + Math.floor(i / 3) * 1.05,
            3.6,
            i === 0,
            'clan_herd',
            0.4
          );
        }
        for (let i = 0; i < 3; i++) {
          addStock(
            'camel',
            '雅各家的骆驼',
            herdX - 2.8 - i * 1.3,
            herdY + 0.2 + (i % 2) * 0.8,
            4.2,
            i === 0,
            'clan_herd',
            0.5
          );
        }
        for (let i = 0; i < 3; i++) {
          addStock(
            'cattle',
            '乳养母牛群',
            herdX + 3.4 + i * 1.2,
            herdY + 0.4 + (i % 2) * 0.8,
            3.6,
            false,
            'clan_herd',
            0.55
          );
        }
        for (let i = 0; i < 2; i++) {
          addStock(
            'donkey',
            '雅各家的驴',
            herdX - 1.4 - i * 1.15,
            herdY + 1.85,
            4.0,
            false,
            'clan_herd',
            0.5
          );
        }

        // 创 33:1 记载以扫后头跟着四百人，画面用随行人员表现。
        const esauPos = hugged
          ? { gx: meetPt.gx + 0.65, gy: meetPt.gy + 0.45 }
          : { gx: esauCampPt.gx, gy: esauCampPt.gy };
        const esau = this.makeWalkableUnit(
          'raider',
          hugged ? '以扫（与弟弟相拥而哭）' : '以扫（后头跟着四百人）',
          esauPos.gx,
          esauPos.gy,
          10.8
        );
        esau.faction = hugged ? 'ally' : 'neutral';
        esau.facing = faceTowardJacob;
        esau.squadGroupKey = 'esau_army';
        if (hugged) {
          jacob.isEmbracing = true;
          esau.isHiddenInEmbrace = true;
        }
        this.units.push(esau);

        for (let i = 0; i < 15; i++) {
          const row = Math.floor(i / 5);
          const col = (i % 5) - 2;
          const guard = this.makeWalkableUnit(
            'retainer',
            '以扫的随从',
            esauCampPt.gx + 1.5 + row * 1.28 + col * 0.44 + (row % 2) * 0.24,
            esauCampPt.gy + 0.55 + row * 0.32 + col * 1.12 + Math.abs(col) * 0.14,
            9.2
          );
          guard.faction = hugged ? 'ally' : 'neutral';
          guard.isMateCompanion = !(i === 2 && !hugged);
          guard.squadGroupKey = 'esau_army';
          guard.facing = faceTowardJacob;
          this.units.push(guard);
        }
      } else if (beat.id === 'ch33_b1_gift_succoth') {
        const atSuccoth = this.completedTaskIds.has('t_ch33_build_succoth');
        const offered = this.completedTaskIds.has('t_ch33_offer_blessing');
        const location = atSuccoth ? SUCCOTH_CAMP : SUCCOTH_DEPARTURE;
        const base = { gx: location.x, gy: location.y };

        const jacob = this.makeWalkableUnit(
          'patriarch',
          '雅各（以色列）',
          base.gx,
          base.gy + 0.8,
          8.0
        );
        jacob.hasPenielLimp = true;
        jacob.succothFormation = 'family';
        this.units.push(jacob);
        this.selectedUnitIds.add(jacob.id);

        const family = [
          ['利亚', true, true, 'leah'],
          ['拉结', true, false, 'rachel'],
          ['辟拉', true, false, 'maid'],
          ['悉帕', true, false, 'maid'],
          ['流便', false, false, 'child'],
          ['犹大', false, false, 'child'],
          ['底拿', true, false, 'child'],
          ['西缅', false, false, 'child'],
        ] as const;
        family.forEach(([name, female, showTag, role], idx) => {
          const ox = ((idx % 4) - 1.5) * 1.35;
          const oy = -0.8 - Math.floor(idx / 4) * 1.15;
          const relative = addPerson('villager', name, base.gx + ox, base.gy + oy, 7.3, showTag, 'rank2', female, faceTowardEsau, role);
          relative.succothFormation = 'family';
        });
        const joseph = addPerson('villager', '约瑟', base.gx - 0.8, base.gy - 2.8, 4.2, true, 'rank2', false, faceTowardEsau, 'joseph');
        joseph.succothFormation = 'family';
        joseph.succothRole = 'child';
        joseph.succothJuvenile = true;
        joseph.isJosephChild = true;

        // 创 31:17 记载家眷离开巴旦亚兰时骑骆驼，这里用一位骑驼家眷表现。
        const rider = addStock('camel', '骑骆驼的家眷', base.gx - 2, base.gy - 2.8, 4.2, false, 'rank2');
        rider.succothFormation = 'family';
        rider.succothMounted = true;

        const herders = [
          ['照看孩子的仆人', 1.8, 0.6],
          ['牵驼的仆人', 1.2, -2.8],
          ['牧群左侧的牧人', -4.2, 2.2],
          ['牧群右侧的牧人', 4.2, 2.2],
          ['看护牛群的牧人', 3.0, 3.8],
          ['队尾牧人', -2.4, 5.0],
          ['队尾牧人', 2.4, 5.0],
        ] as const;
        herders.forEach(([name, x, y]) => {
          const herder = addPerson('villager', name, base.gx + x, base.gy + y, 6.8, false, 'clan_herd');
          herder.succothFormation = 'herder';
        });

        // 以扫的礼物单独编组，不计入前往疏割的队伍。
        if (!atSuccoth) {
          const gx0 = offered ? meetPt.gx + 1.8 : meetPt.gx - 2.6;
          const gy0 = offered ? meetPt.gy + 2.2 : meetPt.gy - 0.8;
          for (let i = 0; i < 6; i++) {
            addStock(
              'sheep_pair',
              i === 0
                ? offered ? '以扫已收下礼物' : '礼物 · 550 头，另有驼驹'
                : i < 3 ? '献礼的山羊' : '献礼的绵羊',
              gx0 + (i % 3) * 1.1,
              gy0 + Math.floor(i / 3) * 0.95,
              4.4,
              i === 0,
              'esau_gift'
            );
          }
          addStock('camel', '献礼的母骆驼与驼驹', gx0 + 3.4, gy0 + 0.4, 4.6, false, 'esau_gift');
          addStock('camel', '献礼的骆驼', gx0 + 4.5, gy0 + 1.1, 4.5, false, 'esau_gift');
          addStock('cattle', '献礼的公牛', gx0 + 2.4, gy0 + 1.8, 4.0, false, 'esau_gift');
          addStock('cattle', '献礼的母牛', gx0 + 3.6, gy0 + 2.1, 4.0, false, 'esau_gift');
          addStock('donkey', '献礼的母驴与驴驹', gx0 + 1.2, gy0 + 2.2, 4.3, false, 'esau_gift');
        }

        // 创 33:13 提到乳养的牛羊。以下动物用于表现牧群，数量只供画面使用。
        for (const group of ['sheep', 'cattle'] as const) {
          const sheep = group === 'sheep';
          const species = sheep ? 'sheep_pair' : 'cattle';
          const flocks = SUCCOTH_FLOCKS[group];
          flocks.forEach((slot, index) => {
            const watchesYoung = index === flocks.length - 1;
            const pos = placeSuccothSlot(location, slot.behind - (atSuccoth ? 6.5 : 0), slot.side);
            const name = watchesYoung ? (sheep ? '母羊与羊羔' : '乳牛') : (sheep ? '雅各家的羊群' : '雅各家的牛群');
            const flock = addStock(species, name, pos.x, pos.y, 3.5, watchesYoung, 'clan_herd');
            flock.succothFormation = 'herd';
            flock.succothFlock = slot.count;
            if (watchesYoung) flock.succothRole = group;
          });
          const slot = flocks[flocks.length - 1];
          const pos = placeSuccothSlot(location, slot.behind + 0.5 - (atSuccoth ? 6.5 : 0), slot.side + 0.94);
          const young = addStock(species, sheep ? '羊羔' : '小牛', pos.x, pos.y, 3.4, false, 'clan_herd');
          young.succothFormation = 'herd';
          young.succothJuvenile = true;
        }
        for (let i = 0; i < 5; i++) {
          const camel = addStock(
            'camel',
            '驮运行李的骆驼',
            base.gx - 3.2 + i * 1.45,
            base.gy - 4.1,
            4.2,
            i === 0,
            'clan_herd'
          );
          camel.succothFormation = 'baggage';
        }
        for (let i = 0; i < 4; i++) {
          const donkey = addStock('donkey', '驮运行李的驴', base.gx - 2.4 + i * 1.2, base.gy - 5.3, 4.0, false, 'clan_herd');
          donkey.succothFormation = 'baggage';
        }

        if (!atSuccoth) {
          const esau = this.makeWalkableUnit('raider', '以扫', meetPt.gx + 2.4, meetPt.gy + 1.4, 9.8);
          esau.faction = 'ally';
          esau.facing = faceTowardJacob;
          esau.squadGroupKey = 'esau_army';
          this.units.push(esau);
          for (let i = 0; i < 8; i++) {
            const g = this.makeWalkableUnit(
              'retainer',
              '以扫的随从',
              meetPt.gx + 3.6 + Math.floor(i / 4) * 1.2 + ((i % 4) - 1.5) * 0.45,
              meetPt.gy + 1.8 + ((i % 4) - 1.5) * 1.05,
              9.4
            );
            g.faction = 'ally';
            g.facing = faceTowardJacob;
            g.isMateCompanion = true;
            g.squadGroupKey = 'esau_army';
            this.units.push(g);
          }
        }
      } else {
        // 经沙盘示意路线到示剑，在城东买地筑坛（创 33:18–20）。
        const doneAltar = this.completedTaskIds.has('t_ch33_shechem_altar');
        const doneFord = this.completedTaskIds.has('t_ch33_ford_jordan');
        const startPos = doneAltar
          ? { gx: shechemPt.gx + 0.6, gy: shechemPt.gy + 1.6 }
          : doneFord
            ? { gx: fordPt.gx - 0.8, gy: fordPt.gy + 0.8 }
            : { gx: SUCCOTH_CAMP.x + 0.6, gy: SUCCOTH_CAMP.y + 1.6 };

        const jacob = this.makeWalkableUnit(
          'patriarch',
          '雅各（以色列）',
          startPos.gx,
          startPos.gy,
          8.6
        );
        jacob.hasPenielLimp = true;
        this.units.push(jacob);
        this.selectedUnitIds.add(jacob.id);

        const shechemClan = [
          ['拉结与幼子约瑟', true, true, 'rachel'],
          ['利亚与众子', true, true, 'leah'],
          ['辟拉与悉帕母子', true, false, 'maid'],
          ['长子流便与犹大', false, false, 'child'],
          ['西缅与利未', false, false, 'child'],
          ['底拿与婢女', true, false, 'maid'],
          ['支帐男仆', false, false, undefined],
          ['采石筑坛仆人', false, false, undefined],
          ['牧驼仆人', false, false, undefined],
          ['牧牛羊仆人', false, false, undefined],
        ] as const;
        shechemClan.forEach(([nm, fem, tag, role], idx) => {
          const ox = ((idx % 5) - 2) * 1.35;
          const oy = 1.1 + Math.floor(idx / 5) * 1.15;
          addPerson('villager', nm, startPos.gx + ox, startPos.gy + oy, 7.6 + (idx % 3) * 0.25, tag, 'rank2', fem, Math.PI * 0.45, role);
        });
        const josephAct3 = addPerson('villager', '幼童约瑟', startPos.gx - 1.5, startPos.gy + 1.45, 7.3, false, 'rank2', false, Math.PI * 0.45, 'joseph');
        josephAct3.isJosephChild = true;

        for (let i = 0; i < 6; i++) {
          addStock(
            'sheep_pair',
            i === 0 ? '雅各家的羊群' : '雅各家的羊',
            startPos.gx - 3.2 + (i % 3) * 1.2,
            startPos.gy + 3.2 + Math.floor(i / 3) * 1.05,
            3.9,
            i === 0,
            'clan_herd'
          );
        }
        for (let i = 0; i < 4; i++) {
          addStock(
            'camel',
            '雅各家的骆驼',
            startPos.gx + 2.4 + (i % 2) * 1.45,
            startPos.gy + 2.8 + Math.floor(i / 2) * 1.15,
            4.4,
            i === 0,
            'clan_herd'
          );
        }
        for (let i = 0; i < 3; i++) {
          addStock(
            'cattle',
            '雅各家的牛',
            startPos.gx - 0.4 + i * 1.35,
            startPos.gy + 4.4,
            3.8,
            i === 0,
            'clan_herd'
          );
        }
        for (let i = 0; i < 3; i++) {
          addStock(
            'donkey',
            '雅各家的驴',
            startPos.gx - 3.8 + i * 1.2,
            startPos.gy + 1.8,
            4.2,
            false,
            'clan_herd'
          );
        }
      }
    }
  },
};
