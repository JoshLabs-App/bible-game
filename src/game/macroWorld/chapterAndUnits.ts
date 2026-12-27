import { plateUvToGrid, worldToPlateUv } from '../../assets/terrainPlates';
import { ChapterVerseAnchor, GenesisChapterPlan } from '../../data/genesis50ChaptersPlan';
import { GUIDED_CHAPTER_SCRIPTS, SandtableTask } from '../../data/guidedCreationChapters';
import { MIDDLE_EAST_SITES, MiddleEastSite } from '../../data/worldGeographyAndEras';
import { findGridPath, findNearestWalkable, gridToWorld } from '../../engine/isometric';
import { Unit } from '../../types';
import type { MacroWorld } from '../macroWorld';

export const macroChapterAndUnitsMethods = {
  enterChapter(this: MacroWorld, chapter: number, verse = 1, focusCam = true): void {
    this.succothEscort = null;
    const ch = Math.max(1, Math.min(50, Math.floor(chapter)));
    this.currentChapter = ch;
    this.currentVerse = verse;
    this.checkpointPending = false;
    this.checkpointResolved = this.completedChapters.has(ch);
    this.activeBuildSiteId = null;
    this.activeBuildProgress = 0;
    this.activeMarchTargetSiteId = null;
    this.weather = 'clear';
    this.floodLevel = ch === 7 ? 0.65 : 0;

    const guided = GUIDED_CHAPTER_SCRIPTS[ch];
    if (guided) {
      let targetBeatIdx = 0;
      if (verse > 1) {
        for (let i = 0; i < guided.beats.length; i++) {
          const b = guided.beats[i];
          if (b.startVerse > 0 && verse >= b.startVerse) {
            targetBeatIdx = i;
          }
        }
      } else if (ch === 1 && (this.unlockedVerseMax[1] ?? 0) > 0 && this.guidedBeatIndex > 0) {
        targetBeatIdx = Math.min(guided.beats.length - 1, this.guidedBeatIndex);
      }
      this.enterGuidedBeat(ch, targetBeatIdx, focusCam, false);
      return;
    }

    this.creationStage = null;
    this.landRevealProgress = 1;
    this.ch1FloraStage = 3;
    this.revealedFogZones = [];
    this.syncHistoricalMonumentsUpTo(ch);

    const plan = this.getPlan(ch);
    this.activeSiteId = plan.startSiteId;
    this.activeAnchor = plan.anchors[0] || null;
    if (this.activeAnchor?.weatherEffect) {
      this.weather = this.activeAnchor.weatherEffect;
    }

    const startSite = MIDDLE_EAST_SITES[plan.startSiteId] || MIDDLE_EAST_SITES.hebron;
    this.spawnChapterRetinue(plan, startSite);

    this.applyVerseChoreography(ch, verse, focusCam);
    this.saveState();
  },

  getWitnessGround(this: MacroWorld, task: SandtableTask): { gx: number; gy: number } | null {
    return findNearestWalkable(
      Math.floor(task.gx), Math.floor(task.gy), this.mapSize,
      (gx, gy) => this.isWalkable(gx, gy), 8
    );
  },

  findWitnessApproach(this: MacroWorld, task: SandtableTask): { x: number; y: number } | undefined {
    const walkable = (gx: number, gy: number) => this.isWalkable(gx, gy);
    const target = this.getWitnessGround(task);
    if (!target) return;
    const tx = target.gx + 0.5;
    const ty = target.gy + 0.5;
    for (const distance of [4, 3, 2]) {
      for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
        const x = tx + dx * distance;
        const y = ty + dy * distance;
        if (!walkable(Math.floor(x), Math.floor(y))) continue;
        const end = findGridPath(x, y, tx, ty, this.mapSize, walkable, 100).at(-1);
        if (end?.x === tx && end?.y === ty) return { x, y };
      }
    }
    return { x: tx, y: ty };
  },

  spawnChapterRetinue(
    this: MacroWorld,
    plan: GenesisChapterPlan,
    site: MiddleEastSite,
    approach?: { x: number; y: number }
  ): void {
    this.units = [];
    this.selectedUnitIds.clear();
    const cx = approach?.x ?? site.gx + 0.5;
    const cy = approach?.y ?? site.gy + 1.4;
    const ch = plan.chapter;
    const placeCompanion = (
      kind: Unit['kind'], name: string, x: number, y: number, speed: number
    ): Unit => {
      if (approach && kind !== 'patriarch') {
        x = cx + Math.max(-2, Math.min(2, x - cx));
        y = cy + Math.max(-2, Math.min(2, y - cy));
        if (site.id === 'sodom') {
          const { wx, wy } = gridToWorld(x, y);
          const { u, v } = worldToPlateUv('near_east', wx, wy);
          // 沿同一纬向移向内陆，给盐海底图的岸线及动物漫步留出余量。
          if (u < 0.336) {
            const inland = plateUvToGrid('near_east', 0.336, v);
            x = inland.gx;
            y = inland.gy;
          }
        }
      }
      return this.makeWalkableUnit(kind, name, x, y, speed, approach);
    };

    // 第 3 章伊甸园：精确呈现亚当（男）与夏娃（女）两人并立，不混入仆从也不少人
    if (ch === 3) {
      const adam = placeCompanion('patriarch', '亚当 · 男', cx - 0.72, cy + 0.72, 8.0);
      adam.isAdam = true;
      const eve = placeCompanion('villager', '夏娃 · 女', cx + 0.72, cy - 0.72, 8.0);
      eve.isFemale = true;
      this.units.push(adam, eve);
      this.syncEdenAttire(this.currentVerse);
      this.selectedUnitIds.add(adam.id);
      return;
    }

    const observingInCanaan = approach !== undefined && site.id === 'hebron' && ch >= 42 && ch <= 45;
    const followingJudah = approach !== undefined && ch === 44 && this.currentVerse >= 18;
    const jacobReceivesCoat = ch === 37 && this.currentVerse >= 29;
    const familyBoarded = this.isNoahsFamilyBoarded(ch, this.currentVerse);
    const heroName = familyBoarded
      ? '见证者'
      : observingInCanaan || jacobReceivesCoat ? '雅各' : followingJudah ? '犹大' : plan.patriarchLabel;
    const hero = placeCompanion('patriarch', heroName, cx, cy, 8.2);
    if (ch === 41) hero.name = this.currentVerse >= 42 ? '埃及宰相约瑟' : '约瑟';
    if (ch === 50) hero.name = site.id === 'hebron' ? '约瑟 · 送葬队伍' : '约瑟';
    const egyptianCourt = ch >= 41 && ch <= 45 && !observingInCanaan && !followingJudah;
    if (ch >= 4 && ch <= 9) {
      hero.costumeOverride = 'skins_male';
    } else if (ch === 37 && this.currentVerse < 23) {
      hero.costumeOverride = 'joseph_coat';
    } else if (egyptianCourt) {
      hero.costumeOverride = ch === 41 && this.currentVerse < 42 ? 'townsman' : 'joseph_vizier';
    } else if (ch === 50) {
      hero.costumeOverride = 'joseph_vizier';
    }
    this.units.push(hero);
    this.selectedUnitIds.add(hero.id);

    if (ch === 14) {
      for (let i = 0; i < 5; i++) {
        this.units.push(
          placeCompanion(
            'retainer',
            '精练壮丁',
            cx + (i - 2) * 0.95,
            cy + 1.0 + (i % 2) * 0.65,
            7.4 + (i % 3) * 0.85
          )
        );
      }
    } else if (ch >= 6 && ch <= 8) {
      const shem = placeCompanion('villager', '闪与家眷', cx - 1.15, cy + 0.75, 8.1);
      shem.costumeOverride = 'skins_male';
      const noahWife = placeCompanion('villager', '挪亚之妻与儿妇', cx + 1.35, cy + 1.15, 6.4);
      noahWife.isFemale = true;
      noahWife.costumeOverride = 'skins_female';
      this.units.push(shem, noahWife);
      // 动物初始散落在远处的林间与草坡自在吃草，绝不紧贴在挪亚脚跟后当跟屁虫！
      const lion1 = placeCompanion('ark_pair', '雄狮（公）', cx - 4.2, cy + 2.8, 4.6);
      lion1.animalSpecies = 'lion';
      lion1.facing = 0.4;
      const lion2 = placeCompanion('ark_pair', '母狮（母）', cx - 2.9, cy + 3.9, 3.8);
      lion2.animalSpecies = 'lion';
      lion2.isMateCompanion = true;
      lion2.facing = 1.9;
      lion2.isGrazing = true;
      const deer1 = placeCompanion('ark_pair', '林鹿（公）', cx + 3.8, cy + 2.6, 5.2);
      deer1.animalSpecies = 'deer';
      deer1.facing = -0.6;
      const sheep1 = placeCompanion('sheep', '洁净绵羊', cx + 2.6, cy + 3.8, 3.3);
      sheep1.facing = 1.3;
      sheep1.isGrazing = true;
      this.units.push(lion1, lion2, deer1, sheep1);
      this.syncNoahRetinue(ch, this.currentVerse);
    } else if (ch === 4 || ch === 5 || ch === 9) {
      const kinMale = placeCompanion('villager', ch === 4 ? '牧羊人亚伯' : '先祖后裔', cx - 1.1, cy + 0.78, 7.6);
      kinMale.costumeOverride = 'skins_male';
      const kinFemale = placeCompanion('villager', '先祖女眷', cx + 1.25, cy + 1.15, 6.6);
      kinFemale.isFemale = true;
      kinFemale.costumeOverride = 'skins_female';
      const s1 = placeCompanion('sheep', '头生绵羊群', cx - 3.1, cy + 2.8, 1.2);
      s1.isGrazing = true;
      this.units.push(kinMale, kinFemale, s1);
    } else if (ch === 39 || ch === 40) {
      hero.costumeOverride = 'townsman';
      // 创 39–40 约瑟在埃及波提乏家与王室护卫长监里：配古埃及折褶白麻裙侍卫，绝不用游牧女眷顶替！
      const guard1 = placeCompanion('retainer', '埃及法老护卫', cx - 1.2, cy + 0.85, 7.8);
      guard1.costumeOverride = 'egypt_guard';
      const steward = placeCompanion('villager', '埃及家宰仆役', cx + 1.25, cy + 1.1, 7.2);
      steward.costumeOverride = 'townsman';
      this.units.push(guard1, steward);
    } else if (ch === 50 && approach && site.id === 'hebron') {
      const guard = placeCompanion('retainer', '法老送葬护卫', cx - 1.05, cy + 0.72, 8.2);
      guard.costumeOverride = 'egypt_guard';
      const elder = placeCompanion('villager', '埃及长老', cx + 1.35, cy + 1.18, 6.3);
      elder.costumeOverride = 'townsman';
      this.units.push(guard, elder);
    } else {
      const servant = placeCompanion('villager', egyptianCourt ? '埃及司粮书吏' : '家族仆人', cx - 1.05, cy + 0.72, 8.2);
      if (egyptianCourt) {
        servant.costumeOverride = 'townsman';
      } else if (ch === 50 && (!approach || this.currentVerse === 7)) {
        servant.costumeOverride = 'egypt_guard';
        servant.name = '法老送葬车辆马兵护卫';
      }
      this.units.push(servant);
      const kin = placeCompanion('villager', ch >= 42 && ch <= 45 ? '下埃及籴粮兄长' : '同行家眷', cx + 1.35, cy + 1.18, 6.3);
      if (ch >= 12 && ch !== 37 && !(ch >= 41 && ch <= 45)) {
        kin.isFemale = true;
      }
      this.units.push(kin);
      if (ch >= 12) {
        const s1 = placeCompanion('sheep', '牧场羊群', cx - 3.4, cy + 2.9, 1.25);
        s1.isGrazing = true;
        s1.wanderTimer = 2.8;
        const s2 = placeCompanion('sheep', '旷野牧群', cx + 3.2, cy + 3.4, 1.15);
        s2.facing = 1.6;
        s2.isGrazing = true;
        s2.isMateCompanion = true;
        s2.wanderTimer = 3.6;
        const c1 = placeCompanion('ark_pair', '家族牛群', cx + 2.2, cy - 2.6, 1.1);
        c1.animalSpecies = 'cattle';
        c1.isGrazing = true;
        c1.isMateCompanion = true;
        c1.wanderTimer = 4.1;
        this.units.push(s1, s2, c1);
        if (ch === 13 || ch === 24 || ch === 29 || ch === 30 || ch === 31 || ch === 32 || ch === 37 || ch === 45 || ch === 46) {
          const cam1 = placeCompanion('ark_pair', '商旅辎重骆驼', cx - 2.8, cy - 2.4, 1.2);
          cam1.animalSpecies = 'camel';
          cam1.isGrazing = true;
          cam1.isMateCompanion = true;
          cam1.wanderTimer = 3.4;
          this.units.push(cam1);
        }
      }
    }
  },

  makeRawUnit(
    this: MacroWorld,
    kind: Unit['kind'],
    name: string,
    x: number,
    y: number,
    speed: number
  ): Unit {
    return {
      id: `mu_${this.uidSeq++}`,
      kind,
      name,
      faction: 'player',
      x,
      y,
      hp: 120,
      maxHp: 120,
      speed,
      attack: 12,
      attackRange: 1.5,
      attackCooldown: 0,
      vision: 10,
      path: [],
      task: { type: 'idle' },
      carryType: null,
      carryAmount: 0,
      carryCap: 20,
      workProgress: 0,
      animTime: Math.random() * 6,
      facing: 0,
      homeX: x,
      homeY: y,
      wanderTimer: 0.9 + Math.random() * 2.4,
      isGrazing: false,
    };
  },

  makeGuidedWalkableUnit(
    this: MacroWorld,
    kind: Unit['kind'],
    name: string,
    x: number,
    y: number,
    speed: number
  ): Unit {
    return this.makeRawUnit(kind, name, x, y, speed);
  },

  makeWalkableUnit(
    this: MacroWorld,
    kind: Unit['kind'],
    name: string,
    x: number,
    y: number,
    speed: number,
    dryLandFallback?: { x: number; y: number }
  ): Unit {
    const safe = findNearestWalkable(
      Math.floor(x),
      Math.floor(y),
      this.mapSize,
      (gx, gy) => this.isWalkable(gx, gy),
      5
    );
    const ux = safe ? safe.gx + 0.5 : (dryLandFallback?.x ?? x);
    const uy = safe ? safe.gy + 0.5 : (dryLandFallback?.y ?? y);
    return this.makeRawUnit(kind, name, ux, uy, speed);
  },

  /**
   * 手机端左下角虚拟摇杆连续推杆走位：将屏幕平面方向 (jx, jy) 实时映射为 2.5D 等轴测移动向量
   */
  driveHeroByScreenVector(this: MacroWorld, jx: number, jy: number, dt: number): { gx: number; gy: number } | null {
    if (this.succothEscort) return null;
    const mag = Math.min(1, Math.hypot(jx, jy));
    if (mag < 0.08) return null;

    const lead =
      this.units.find((u) => u.kind === 'moses') ||
      this.units.find((u) => u.kind === 'patriarch') ||
      this.units[0];
    if (!lead) return null;

    const baseSpeed = this.creationStage === 'sinai_prologue' ? 3.1 : 4.2;
    const dgx = (jx * 0.56 + jy * 0.92) * baseSpeed * dt;
    const dgy = (-jx * 0.56 + jy * 0.92) * baseSpeed * dt;

    let nx = Math.max(2, Math.min(this.mapSize - 2, lead.x + dgx));
    let ny = Math.max(2, Math.min(this.mapSize - 2, lead.y + dgy));

    if (this.creationStage === 'sinai_prologue') {
      const { wx, wy } = gridToWorld(nx, ny);
      const uv = worldToPlateUv('sinai', wx, wy);
      // 山顶未降火前最多走到山脚石阶口；降火后可顺着 3D 山体一路推杆爬上山顶！
      const minV = this.sinaiFireTarget > 0 ? 0.18 : 0.56;
      if (uv.v < minV) {
        const clamped = plateUvToGrid('sinai', Math.max(0.18, Math.min(0.84, uv.u)), minV);
        nx = clamped.gx;
        ny = clamped.gy;
      }
    } else if (!this.isWalkable(Math.floor(nx), Math.floor(ny))) {
      // 尝试沿单轴贴边滑行，避免碰到海岸线卡死
      if (this.isWalkable(Math.floor(lead.x + dgx), Math.floor(lead.y))) {
        nx = lead.x + dgx;
        ny = lead.y;
      } else if (this.isWalkable(Math.floor(lead.x), Math.floor(lead.y + dgy))) {
        nx = lead.x;
        ny = lead.y + dgy;
      } else {
        return { gx: lead.x, gy: lead.y };
      }
    }

    lead.path = [];
    lead.x = nx;
    lead.y = ny;
    lead.facing = Math.atan2(dgy, dgx);
    lead.animTime += dt * 1.6;
    lead.task = { type: 'move', tx: nx, ty: ny };

    const partner = this.units.find((u) => u.isFemale && u.id !== lead.id);
    if (partner) {
      const targetX = nx + 0.68;
      const targetY = ny - 0.68;
      const pdx = targetX - partner.x;
      const pdy = targetY - partner.y;
      const pdist = Math.hypot(pdx, pdy);
      if (pdist > 0.08) {
        const pstep = Math.min(pdist, baseSpeed * 1.05 * dt);
        partner.path = [];
        partner.x += (pdx / pdist) * pstep;
        partner.y += (pdy / pdist) * pstep;
        partner.facing = lead.facing;
        partner.animTime += dt * 1.6;
        partner.task = { type: 'move', tx: targetX, ty: targetY };
      }
    }

    if (this.isGuidedChapter()) {
      this.revealFogAt(nx, ny, 9.5);
    }

    return { gx: nx, gy: ny };
  },

  isWalkable(this: MacroWorld, gx: number, gy: number): boolean {
    if (gx < 1 || gy < 1 || gx >= this.mapSize - 1 || gy >= this.mapSize - 1) return false;
    // 西奈、受造及疏割使用带自定义路线的场景板。
    if (this.isGuidedChapter() && !this.usesScriptureJourney()) return true;
    const { wx, wy } = gridToWorld(gx, gy);
    const { u, v } = worldToPlateUv('near_east', wx, wy);
    // 阻隔地中海、红海深水与波斯湾海域，保持大陆商道畅通无阻
    if (u < 0.255 && v > 0.23 && v < 0.56) return false; // 地中海
    if (u > 0.22 && u < 0.44 && v > 0.76) return false; // 红海主海槽
    if (u > 0.86 && v > 0.62) return false; // 波斯湾
    if (this.usesScriptureJourney()) {
      // 对齐地表渲染的加利利湖与盐海轮廓，以地格中心判断。
      const center = gridToWorld(gx + 0.5, gy + 0.5);
      const uv = worldToPlateUv('near_east', center.wx, center.wy);
      if (Math.hypot((uv.u - 0.323) / 0.0045, (uv.v - 0.455) / 0.0078) < 1.05) return false;
      if (Math.hypot((uv.u - 0.320) / 0.0056, (uv.v - 0.556) / 0.0235) < 1.04) return false;
    }
    return true;
  },

  syncEdenAttire(this: MacroWorld, verse: number): void {
    for (const unit of this.units) {
      if (unit.isAdam) unit.costumeOverride = verse >= 21 ? 'skins_male' : undefined;
      if (unit.isFemale) unit.costumeOverride = verse >= 21 ? 'skins_female' : undefined;
    }
  },

  isNoahsFamilyBoarded(this: MacroWorld, chapter: number, verse: number): boolean {
    return (chapter === 7 && verse >= 16) || (chapter === 8 && verse < 18);
  },

  syncNoahRetinue(this: MacroWorld, chapter: number, verse: number): void {
    const boarded = this.isNoahsFamilyBoarded(chapter, verse);
    for (const unit of this.units) {
      if (unit.kind === 'patriarch') {
        unit.name = boarded ? '见证者' : this.getPlan(chapter).patriarchLabel;
      }
      unit.boarded = boarded;
    }
  },

  syncScriptureJourneyVerse(this: MacroWorld, plan: GenesisChapterPlan, verse: number): void {
    let anchor: ChapterVerseAnchor | null = null;
    let weather: MacroWorld['weather'] = 'clear';
    for (const entry of plan.anchors) {
      if (entry.verse <= verse) {
        anchor = entry;
        if (entry.weatherEffect) weather = entry.weatherEffect;
      }
    }

    // 正文明确给出这些灾情的叙事起点，旧注解的出现位置不决定天气。
    const chapter = plan.chapter;
    if (chapter === 7) weather = verse >= 10 ? 'flood' : 'clear';
    if (chapter === 19) weather = verse >= 24 && verse <= 29 ? 'sodom_fire' : 'clear';
    if (chapter === 41) weather = verse >= 54 ? 'famine' : 'clear';
    if (chapter >= 42 && chapter <= 46) weather = 'famine';
    if (chapter === 47) weather = verse >= 13 && verse <= 26 ? 'famine' : 'clear';
    this.activeAnchor = anchor;
    this.weather = weather;

    if (chapter === 3) this.syncEdenAttire(verse);
    if ((chapter === 7 || chapter === 8) && this.units.length) {
      this.syncNoahRetinue(chapter, verse);
    }
    if (chapter === 37 || chapter === 41) {
      const hero = this.units.find((u) => u.kind === 'patriarch' && u.faction === 'player');
      if (hero && chapter === 37) {
        hero.costumeOverride = verse < 23 ? 'joseph_coat' : undefined;
      }
      if (hero && chapter === 41) {
        hero.name = verse >= 42 ? '埃及宰相约瑟' : '约瑟';
        hero.costumeOverride = verse >= 42 ? 'joseph_vizier' : 'townsman';
      }
    }

    const checkpoint = plan.checkpoint;
    this.checkpointResolved = verse >= checkpoint.afterVerse;
    if (checkpoint.type === 'build' && checkpoint.monumentKind && this.checkpointResolved) {
      this.builtSites[checkpoint.siteId] = checkpoint.monumentKind;
    }
  },

  applyVerseChoreography(this: MacroWorld, chapter: number, verse: number, allowCameraFollow = true): void {
    this.currentChapter = chapter;
    this.currentVerse = verse;
    if (this.usesScriptureJourney(chapter)) {
      this.syncScriptureJourneyVerse(this.getPlan(chapter), verse);
    }
    this.saveState();

    if (this.isGuidedChapter(chapter)) {
      return;
    }

    const plan = this.getPlan(chapter);
    let matchedAnchor = plan.anchors[0] || null;
    for (const a of plan.anchors) {
      if (a.verse <= verse) {
        matchedAnchor = a;
      }
    }

    if (matchedAnchor) {
      const prevSite = this.activeSiteId;
      this.activeAnchor = matchedAnchor;
      if (matchedAnchor.weatherEffect) {
        this.weather = matchedAnchor.weatherEffect;
      }
      if (matchedAnchor.siteId !== prevSite && !this.activeMarchTargetSiteId) {
        this.activeSiteId = matchedAnchor.siteId;
        const target = MIDDLE_EAST_SITES[matchedAnchor.siteId];
        if (target) {
          this.marchAllUnitsTo(target.gx + 0.5, target.gy + 1.5, false, true);
          if (allowCameraFollow && this.onFocusCameraToGrid) {
            this.onFocusCameraToGrid(target.gx, target.gy, true);
          }
        }
      } else if (verse === 1 && allowCameraFollow && this.onFocusCameraToGrid) {
        const s = MIDDLE_EAST_SITES[this.activeSiteId];
        if (s) this.onFocusCameraToGrid(s.gx, s.gy, true);
      }
    }
  },

};
