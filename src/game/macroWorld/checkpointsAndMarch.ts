import { SandtableTask } from '../../data/guidedCreationChapters';
import { buildHistoricalCaravanRoute, computeGridDistanceKm } from '../../data/ancientRoadsKm';
import { MIDDLE_EAST_SITES, MiddleEastSite } from '../../data/worldGeographyAndEras';
import { findGridPath, findNearestWalkable } from '../../engine/isometric';
import type { MacroWorld } from '../macroWorld';

export const macroCheckpointsAndMarchMethods = {
  triggerChapterCheckpoint(this: MacroWorld, _autoExecute: boolean): boolean {
    if (this.checkpointResolved) return false;
    const plan = this.getPlan(this.currentChapter);
    const cp = plan.checkpoint;

    const targetSite = MIDDLE_EAST_SITES[cp.siteId];
    if (targetSite && this.onFocusCameraToGrid) {
      this.onFocusCameraToGrid(targetSite.gx, targetSite.gy, true);
    }

    // 统一无卡点模式：主线自动触发筑坛/行军/圣约烟花，绝不中断真人朗读或强弹考题（深度考题移至路旁发光「圣卷碑」）
    this.executeCheckpointAction(true);
    if (this.onBannerToast) {
      this.onBannerToast(cp.actionTitle, `${cp.actionPrompt}（点击路旁发光【圣卷碑】可参与有奖答题）`);
    }
    return false;
  },

  executeCheckpointAction(this: MacroWorld, _isAuto = false): void {
    const plan = this.getPlan(this.currentChapter);
    const cp = plan.checkpoint;
    const site = MIDDLE_EAST_SITES[cp.siteId] || MIDDLE_EAST_SITES[this.activeSiteId];

    if (cp.type === 'choice') {
      this.completeCurrentCheckpoint(`圣约见证：${cp.actionTitle}`);
      return;
    }

    if (cp.type === 'build') {
      this.activeSiteId = site.id;
      this.activeBuildSiteId = site.id;
      this.activeBuildProgress = 8;
      this.teleportOrCloseMarchForBuild(site);
      this.sound.playCommand();
      if (this.onFocusCameraToGrid) {
        this.onFocusCameraToGrid(site.gx, site.gy, true);
      }
      return;
    }

    if (cp.type === 'march') {
      this.activeSiteId = site.id;
      this.activeMarchTargetSiteId = site.id;
      this.sound.playShofar();
      this.marchAllUnitsTo(site.gx + 0.5, site.gy + 1.4, true, true);
      if (this.onFocusCameraToGrid) {
        this.onFocusCameraToGrid(site.gx, site.gy, true);
      }
    }
  },

  teleportOrCloseMarchForBuild(this: MacroWorld, site: MiddleEastSite): void {
    const offsets = [
      [-1.4, 1.2],
      [1.4, 1.2],
      [0, 1.9],
      [-1.8, 2.0],
      [1.8, 2.0],
    ];
    let humanIdx = 0;
    let animalIdx = 0;
    const isArkChapter = this.currentChapter >= 6 && this.currentChapter <= 8;

    this.units.forEach((u) => {
      const isAnimal = u.kind === 'sheep' || u.kind === 'ark_pair';
      if (isAnimal) {
        // 平时筑坛/建塔动物绝不跟着去当苦力；唯独挪亚造方舟时，活物在挪亚先去工地后，才一前一后、有快有慢地远远缓步聚向方舟草坡！
        if (!isArkChapter) return;
        const aAng = (animalIdx * 1.45) % (Math.PI * 2);
        const goalX = site.gx + Math.cos(aAng) * 2.6;
        const goalY = site.gy + 2.2 + Math.sin(aAng) * 1.6;
        if (Math.hypot(u.x - site.gx, u.y - site.gy) > 14) {
          u.x = site.gx + Math.cos(aAng) * 6.5;
          u.y = site.gy + 3.5 + Math.sin(aAng) * 4.5;
        }
        u.homeX = goalX;
        u.homeY = goalY;
        u.startMoveDelay = 1.1 + animalIdx * 0.85 + Math.random() * 0.6;
        u.speed = 2.6 + (animalIdx % 3) * 0.75 + Math.random() * 0.5;
        u.path = [{ x: goalX, y: goalY }];
        u.task = { type: 'move', tx: goalX, ty: goalY };
        animalIdx++;
        return;
      }

      const [ox, oy] = offsets[humanIdx % offsets.length];
      const dist = Math.hypot(u.x - site.gx, u.y - site.gy);
      if (dist > 10) {
        u.x = site.gx + ox * 2.2;
        u.y = site.gy + oy * 2.2;
      }
      u.startMoveDelay = humanIdx === 0 ? 0 : 0.25 + humanIdx * 0.35 + Math.random() * 0.25;
      u.speed = humanIdx === 0 ? 8.2 : 6.2 + (humanIdx % 2) * 1.25 + Math.random() * 0.6;
      u.path = [{ x: site.gx + ox, y: site.gy + oy }];
      u.task = { type: 'build', buildingId: site.id };
      humanIdx++;
    });
  },

  /**
   * 沙盘行军与日常走位：
   * - `includeAnimals = false`（默认日常点击走位）：动物绝不死板跟着挪亚/先祖到处跑！仅在挪亚/先祖走出较远距离（> 5.8 格）迁移营地时，动物才过一会儿慢悠悠、有快有慢地远远跟向新草场；近处走动时动物完全留在原地自在吃草散步！
   * - 仆人/家眷跟随：绝不与族长同帧同速机械齐步！族长先动身，仆人各自错开 `0.28s ~ 1.1s` 反应延迟，步伐有快有慢（如壮丁快、老仆/家眷慢），落点自然错落。
   */
  marchAllUnitsTo(this: MacroWorld, tx: number, ty: number, boostSpeed = false, includeAnimals = false): void {
    let followerIdx = 0;
    let animalIdx = 0;

    const leadUnit =
      this.units.find((u) => u.faction === 'player' && (u.kind === 'patriarch' || u.kind === 'moses')) ||
      this.units.find((u) => u.faction === 'player');

    const marchKm = leadUnit ? computeGridDistanceKm(leadUnit.x, leadUnit.y, tx, ty) : 0;
    const useRoadRoute = this.currentChapter >= 3 && marchKm >= 6;
    const roadRoute =
      useRoadRoute && leadUnit
        ? buildHistoricalCaravanRoute(leadUnit.x, leadUnit.y, tx, ty)
        : null;
    this.activeCaravanRoute = roadRoute && roadRoute.totalKm >= 8 ? roadRoute : null;

    // 按实际公里数智能匹配跋涉步速：
    // - 短途走位（< 5km）：正常人步行速度 8.5 tiles/s
    // - 城际山谷跋涉（15–70km，如疏割->示剑 41km）：约 2.8–3.8 秒走完全程并实时跳动公里里程表
    // - 洲际商道远征（200–1000km，如吾珥->哈兰 980km）：约 5.5 秒沿幼发拉底河谷巡航抵达！
    const rawTiles = leadUnit ? Math.hypot(tx - leadUnit.x, ty - leadUnit.y) : 10;
    const targetDurationSec = Math.min(5.8, Math.max(1.2, 1.5 + Math.sqrt(Math.max(0, marchKm)) * 0.14));
    const adaptiveHeroSpeed =
      marchKm >= 6
        ? Math.max(9.5, Math.min(260, (rawTiles / targetDurationSec) * (boostSpeed ? 1.65 : 1.0)))
        : boostSpeed
          ? 14.5
          : 8.6;

    this.units.forEach((u) => {
      if (u.faction !== 'player') return;
      const isHero = u.kind === 'patriarch' || u.kind === 'moses';
      const isAnimal = u.kind === 'sheep' || u.kind === 'ark_pair';

      if (isAnimal) {
        const distToNewArea = Math.hypot((u.homeX ?? u.x) - tx, (u.homeY ?? u.y) - ty);
        if (!includeAnimals && distToNewArea < 8.5) {
          return;
        }
        const spreadAng = animalIdx * 1.65 + (Math.random() - 0.5) * 0.5;
        const spreadR = 1.8 + (animalIdx % 3) * 0.75;
        const goalX = Math.max(2.5, Math.min(this.mapSize - 2.5, tx + Math.cos(spreadAng) * spreadR));
        const goalY = Math.max(2.5, Math.min(this.mapSize - 2.5, ty + 1.1 + Math.sin(spreadAng) * spreadR));
        const path = roadRoute
          ? roadRoute.waypoints.map((w, i) =>
              i === roadRoute.waypoints.length - 1
                ? { x: goalX, y: goalY }
                : { x: w.x + Math.cos(spreadAng) * 0.7, y: w.y + Math.sin(spreadAng) * 0.7 }
            )
          : findGridPath(u.x, u.y, goalX, goalY, this.mapSize, (gx, gy) => this.isWalkable(gx, gy), 1800);
        u.path = path.length > 0 ? path : [{ x: goalX, y: goalY }];
        u.homeX = goalX;
        u.homeY = goalY;
        u.isGrazing = false;
        u.startMoveDelay = 0.85 + animalIdx * 0.55 + Math.random() * 0.5;
        const speciesFast = u.animalSpecies === 'deer' ? 1.22 : u.animalSpecies === 'lion' ? 1.1 : 0.86;
        const baseAnimalSpd = marchKm >= 6 ? adaptiveHeroSpeed * 0.88 : boostSpeed ? 9.2 : 4.3;
        u.speed = baseAnimalSpd * speciesFast * (0.86 + (animalIdx % 3) * 0.12);
        u.wanderTimer = 2.4 + Math.random() * 2.6;
        u.task = { type: 'move', tx: goalX, ty: goalY };
        animalIdx++;
        return;
      }

      if (isHero) {
        const path = roadRoute
          ? roadRoute.waypoints.map((w) => ({ x: w.x, y: w.y }))
          : findGridPath(u.x, u.y, tx, ty, this.mapSize, (gx, gy) => this.isWalkable(gx, gy), 2200);
        u.path = path.length > 0 ? path : [{ x: tx, y: ty }];
        u.homeX = tx;
        u.homeY = ty;
        u.startMoveDelay = 0;
        u.isGrazing = false;
        u.speed = adaptiveHeroSpeed;
        u.task = { type: 'move', tx, ty };
        return;
      }

      const side = followerIdx % 2 === 0 ? -1 : 1;
      const rank = Math.floor(followerIdx / 2) + 1;
      const ox = side * (0.85 + rank * 0.32) + (Math.random() - 0.5) * 0.35;
      const oy = 0.75 + rank * 0.65 + (followerIdx % 2) * 0.38;
      const goalX = Math.max(2.5, Math.min(this.mapSize - 2.5, tx + ox));
      const goalY = Math.max(2.5, Math.min(this.mapSize - 2.5, ty + oy));
      const path = roadRoute
        ? roadRoute.waypoints.map((w, i) =>
            i === roadRoute.waypoints.length - 1 ? { x: goalX, y: goalY } : { x: w.x + ox * 0.5, y: w.y + oy * 0.5 }
          )
        : findGridPath(u.x, u.y, goalX, goalY, this.mapSize, (gx, gy) => this.isWalkable(gx, gy), 2200);
      u.path = path.length > 0 ? path : [{ x: goalX, y: goalY }];
      u.homeX = goalX;
      u.homeY = goalY;
      u.isGrazing = false;
      u.startMoveDelay = 0.24 + followerIdx * 0.38 + Math.random() * 0.18;
      const speedProfile = followerIdx % 2 === 0 ? 1.05 : 0.86;
      const baseHumanSpd = marchKm >= 6 ? adaptiveHeroSpeed * 0.96 : boostSpeed ? 13.4 : 7.6;
      u.speed = baseHumanSpd * speedProfile * (0.95 + Math.random() * 0.1);
      u.wanderTimer = 2.6 + Math.random() * 2.4;
      u.task = { type: 'move', tx: goalX, ty: goalY };
      followerIdx++;
    });

    this.spawnRingEffect(tx, ty, '#fbbf24');
  },

  commandRightClickOnMap(this: MacroWorld, gx: number, gy: number): void {
    if (this.isGuidedChapter()) {
      this.sound.playCommand();
      this.moveGuidedHeroesTo(gx, gy, false);
      return;
    }

    const clickedSite = this.findNearestSiteWithin(gx, gy, 3.6);
    const plan = this.getPlan(this.currentChapter);

    if (
      !this.checkpointResolved &&
      clickedSite &&
      clickedSite.id === plan.checkpoint.siteId &&
      (plan.checkpoint.type === 'march' || plan.checkpoint.type === 'build')
    ) {
      this.executeCheckpointAction(false);
      return;
    }

    if (this.units.length === 0) return;
    const walk = findNearestWalkable(
      Math.floor(gx),
      Math.floor(gy),
      this.mapSize,
      (x, y) => this.isWalkable(x, y),
      5
    );
    if (!walk) return;
    this.sound.playCommand();
    this.marchAllUnitsTo(walk.gx + 0.5, walk.gy + 0.5, false);
  },

  findNearestSiteWithin(this: MacroWorld, gx: number, gy: number, maxDist: number): MiddleEastSite | null {
    let best: MiddleEastSite | null = null;
    let bestD = maxDist;
    for (const s of Object.values(MIDDLE_EAST_SITES)) {
      const d = Math.hypot(s.gx - gx, s.gy - gy);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  },

  findNearestBeatTaskWithin(this: MacroWorld, gx: number, gy: number, maxDist: number): SandtableTask | null {
    const beat = this.getCurrentGuidedBeat();
    if (!beat) return null;
    let best: SandtableTask | null = null;
    let bestD = maxDist;
    for (const t of beat.tasks) {
      const d = Math.hypot(t.gx - gx, t.gy - gy);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  },

  completeCurrentCheckpoint(this: MacroWorld, toastTitle?: string): void {
    if (this.checkpointResolved) return;
    const plan = this.getPlan(this.currentChapter);
    const cp = plan.checkpoint;

    if (cp.type === 'build' && cp.monumentKind) {
      this.builtSites[cp.siteId] = cp.monumentKind;
    } else if (this.currentChapter === 12 && cp.siteId === 'shechem') {
      this.builtSites['shechem'] = 'altar';
    } else if (this.currentChapter === 22 && cp.siteId === 'moriah') {
      this.builtSites['moriah'] = 'altar';
    } else if (this.currentChapter === 33 && cp.siteId === 'shechem') {
      this.builtSites['shechem'] = 'altar';
    }

    this.checkpointPending = false;
    this.checkpointResolved = true;
    this.activeBuildSiteId = null;
    this.activeMarchTargetSiteId = null;
    this.completedChapters.add(this.currentChapter);
    this.saveState();

    const site = MIDDLE_EAST_SITES[cp.siteId] || MIDDLE_EAST_SITES[this.activeSiteId];
    if (site) {
      this.spawnCelebrationSparks(site.gx, site.gy, cp.monumentName || site.name);
    }
    this.sound.playScriptureChime();

    if (toastTitle && this.onBannerToast) {
      this.onBannerToast(toastTitle, `创世记第 ${this.currentChapter} 章圣约见证已镌刻于中东沙盘`);
    }

    if (this.onCheckpointCompleted) {
      this.onCheckpointCompleted(this.currentChapter);
    }
  },

  spawnRingEffect(this: MacroWorld, gx: number, gy: number, color: string): void {
    this.effects.push({
      id: `fx_${this.uidSeq++}`,
      x: gx,
      y: gy,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0.65,
      maxLife: 0.65,
      color,
      size: 16,
      kind: 'click_ring',
    });
  },

  spawnCelebrationSparks(this: MacroWorld, gx: number, gy: number, label: string): void {
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18;
      this.effects.push({
        id: `fx_${this.uidSeq++}`,
        x: gx + Math.cos(ang) * 0.4,
        y: gy + Math.sin(ang) * 0.4,
        z: 8,
        vx: Math.cos(ang) * 1.6,
        vy: Math.sin(ang) * 1.6,
        vz: 24 + Math.random() * 18,
        life: 1.15,
        maxLife: 1.15,
        color: i % 2 === 0 ? '#fde047' : '#38bdf8',
        size: 3.4,
        kind: 'particle',
      });
    }
    this.effects.push({
      id: `fx_${this.uidSeq++}`,
      x: gx,
      y: gy,
      z: 28,
      vx: 0,
      vy: 0,
      vz: 14,
      life: 2.15,
      maxLife: 2.15,
      color: '#fef08a',
      size: 13.5,
      text: `✦ ${label}`,
      kind: 'text',
    });
  },

};
