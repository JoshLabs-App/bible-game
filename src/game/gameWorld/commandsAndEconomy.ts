import { GENESIS_50_COMPENDIUM } from '../../data/genesisCompendium';
import { findAdjacentWorkTile, findGridPath, findNearestWalkable } from '../../engine/isometric';
import { Building, BuildingKind, ResourceNode, Resources, Unit } from '../../types';
import { BUILDING_SPECS, genId } from '../scenarios';
import type { GameWorld } from '../gameWorld';

export const gameWorldCommandMethods = {
  showBanner(this: GameWorld, title: string, subtitle: string, duration = 6.5): void {
    this.bannerNotice = { title, subtitle, timer: duration };
  },

  unlockScripture(
    this: GameWorld,
    ref: string,
    title: string,
    text: string,
    contextNote: string
  ): void {
    if (this.scriptures.some((s) => s.ref === ref && s.title === title)) return;
    this.scriptures.unshift({
      id: genId('scr'),
      ref,
      title,
      text,
      contextNote,
      timestamp: this.timeSec,
    });
    // 同步点亮创世记50章总卷中匹配的词条
    for (const item of GENESIS_50_COMPENDIUM) {
      if (item.playableInDemo === this.scenarioId && ref.includes(item.verseRef.slice(0, 5))) {
        this.markCompendiumUnlocked(item.id);
      }
    }
    this.sound.playScriptureChime();
    this.onUiChange?.();
  },

  getPopulation(this: GameWorld): { current: number; max: number } {
    const current = this.units.filter(
      (u) =>
        u.faction === 'player' &&
        (u.kind === 'patriarch' || u.kind === 'villager' || u.kind === 'retainer')
    ).length;
    let max = 4;
    for (const b of this.buildings) {
      if (b.faction === 'player' && b.completed) {
        max += BUILDING_SPECS[b.kind].popBonus ?? 0;
      }
    }
    return { current, max };
  },

  getIdleVillagers(this: GameWorld): Unit[] {
    return this.units.filter(
      (u) => u.faction === 'player' && u.kind === 'villager' && u.task.type === 'idle' && !u.boarded
    );
  },

  canAfford(this: GameWorld, cost: Partial<Resources>): boolean {
    return (
      this.resources.wood >= (cost.wood ?? 0) &&
      this.resources.food >= (cost.food ?? 0) &&
      this.resources.stone >= (cost.stone ?? 0) &&
      this.resources.faith >= (cost.faith ?? 0)
    );
  },

  spendResources(this: GameWorld, cost: Partial<Resources>): boolean {
    if (!this.canAfford(cost)) return false;
    this.resources.wood -= cost.wood ?? 0;
    this.resources.food -= cost.food ?? 0;
    this.resources.stone -= cost.stone ?? 0;
    this.resources.faith -= cost.faith ?? 0;
    return true;
  },

  isTileWalkable(this: GameWorld, gx: number, gy: number, ignoreBuildingId?: string): boolean {
    if (gx < 0 || gy < 0 || gx >= this.mapSize || gy >= this.mapSize) return false;
    const t = this.terrains[gy][gx];
    if (t === 'water') return false;

    for (const n of this.nodes) {
      if (n.gx === gx && n.gy === gy) return false;
    }

    for (const b of this.buildings) {
      if (b.id === ignoreBuildingId) continue;
      if (b.kind === 'farm') continue; // 农田允许家丁走上去耕作
      if (gx >= b.gx && gx < b.gx + b.size && gy >= b.gy && gy < b.gy + b.size) {
        return false;
      }
    }
    return true;
  },

  canPlaceBuilding(this: GameWorld, kind: BuildingKind, gx: number, gy: number): boolean {
    const size = BUILDING_SPECS[kind].size;
    if (gx < 1 || gy < 1 || gx + size >= this.mapSize - 1 || gy + size >= this.mapSize - 1) {
      return false;
    }
    for (let y = gy; y < gy + size; y++) {
      for (let x = gx; x < gx + size; x++) {
        const t = this.terrains[y][x];
        if (t === 'water' || t === 'shallows') return false;
        if (kind === 'farm' && t === 'rock') return false;
        for (const n of this.nodes) {
          if (n.gx === x && n.gy === y) return false;
        }
        for (const b of this.buildings) {
          if (x >= b.gx && x < b.gx + b.size && y >= b.gy && y < b.gy + b.size) {
            return false;
          }
        }
      }
    }
    return true;
  },

  placeBuilding(this: GameWorld, kind: BuildingKind, gx: number, gy: number): Building | null {
    const spec = BUILDING_SPECS[kind];
    if (!this.canPlaceBuilding(kind, gx, gy)) return null;
    if (!this.spendResources(spec.cost)) return null;

    const nb: Building = {
      id: genId('b'),
      kind,
      name: spec.name,
      faction: 'player',
      gx,
      gy,
      size: spec.size,
      hp: Math.round(spec.maxHp * 0.25),
      maxHp: spec.maxHp,
      progress: 2,
      completed: false,
      trainQueue: [],
      rallyX: gx + spec.size + 0.5,
      rallyY: gy + spec.size * 0.5,
      foodRemaining: kind === 'farm' ? 650 : undefined,
    };
    this.buildings.push(nb);

    // 自动派遣当前选中的家丁（若无选中家丁则自动就近唤起最多2名闲置家丁）前往修筑
    let builders = this.getSelectedPlayerUnits().filter((u) => u.kind === 'villager');
    if (builders.length === 0) {
      builders = this.getIdleVillagers().slice(0, 2);
    }
    for (const v of builders) {
      this.commandBuild(v, nb);
    }

    this.sound.playCommand();
    this.placementKind = null;
    this.onUiChange?.();
    return nb;
  },

  trainUnit(this: GameWorld, buildingId: string, unitKind: 'villager' | 'retainer'): boolean {
    const b = this.buildings.find((item) => item.id === buildingId);
    if (!b || !b.completed || b.faction !== 'player') return false;

    const pop = this.getPopulation();
    if (pop.current + b.trainQueue.length >= pop.max) {
      this.spawnFloatingText(b.gx + 1, b.gy + 1, '需支搭黑帐棚增加人口上限!', '#f87171');
      return false;
    }

    const cost: Partial<Resources> =
      unitKind === 'villager' ? { food: 45 } : { food: 45, wood: 15 };
    if (!this.spendResources(cost)) {
      this.spawnFloatingText(b.gx + 1, b.gy + 1, '粮草或木材不足', '#f87171');
      return false;
    }

    b.trainQueue.push({
      unitKind,
      progress: 0,
      duration: unitKind === 'villager' ? 5.5 : 6.5,
    });
    this.sound.playCommand();
    this.onUiChange?.();
    return true;
  },

  /** 施放族长专属圣约行动技能 */
  castPatriarchSkill(this: GameWorld): boolean {
    if (this.heroSkillCooldown > 0) return false;
    const hero = this.units.find((u) => u.faction === 'player' && u.kind === 'patriarch' && !u.boarded);
    if (!hero) return false;

    this.heroSkillCooldown = 18;
    this.heroBuffTimer = 14;
    this.sound.playShofar();

    if (this.scenarioId === 'noah_ark') {
      // 挪亚【百兽鸣号】：全图成对洁净动物归顺并走向方舟或挪亚身边
      const ark = this.buildings.find((b) => b.kind === 'ark');
      let gathered = 0;
      let gatherIdx = 0;
      for (const u of this.units) {
        if (u.kind === 'ark_pair' && !u.boarded) {
          u.faction = 'player';
          u.startMoveDelay = 0.6 + gatherIdx * 0.75 + Math.random() * 0.55;
          u.speed = 2.0 + (gatherIdx % 3) * 0.55 + Math.random() * 0.4;
          gathered++;
          gatherIdx++;
          if (ark && ark.completed) {
            this.commandBoardArk(u, ark);
          } else {
            this.commandMove(u, hero.x + (Math.random() - 0.5) * 4.2, hero.y + (Math.random() - 0.5) * 4.2);
          }
        }
      }
      // 同时照亮所有成对百兽周围迷雾
      for (const u of this.units) {
        if (u.kind === 'ark_pair') {
          this.revealCircle(Math.floor(u.x), Math.floor(u.y), 5);
        }
      }
      this.spawnFloatingText(hero.x, hero.y, `百兽鸣号！${gathered}对活物闻声聚拢`, '#fde047');
    } else if (this.scenarioId === 'abram_canaan') {
      // 亚伯兰【筑坛远眺】：驱散大片迷雾
      this.revealCircle(Math.floor(hero.x), Math.floor(hero.y), 14);
      for (const lm of this.landmarks) {
        if (lm.id !== 'lm_dan_camp') {
          this.revealCircle(lm.gx, lm.gy, 6);
        }
      }
      this.resources.faith += 15;
      this.spawnFloatingText(hero.x, hero.y, '举目向东西南北观看！视野大开', '#fde047');
    } else {
      // 约瑟【通达治理】：全农田丰产加速 + 立刻获得一批王室征粮
      this.resources.food += 60;
      this.spawnFloatingText(hero.x, hero.y, '通达治理！五谷加速聚敛 +60粮', '#fde047');
    }

    this.onUiChange?.();
    return true;
  },

  /** 第三幕荒年特殊行动：开仓放粮赈济埃及与四方饥民 */
  performFamineRelief(this: GameWorld): boolean {
    if (this.scenarioId !== 'joseph_egypt' || !this.isFamine) return false;
    if (!this.spendResources({ food: 100 })) {
      const hero = this.units.find((u) => u.kind === 'patriarch');
      if (hero) this.spawnFloatingText(hero.x, hero.y, '开仓赈灾需要 100 粮草!', '#f87171');
      return false;
    }

    this.famineReliefCount++;
    this.resources.faith += 25;
    this.sound.playScriptureChime();
    const hero = this.units.find((u) => u.kind === 'patriarch');
    if (hero) {
      this.spawnFloatingText(hero.x, hero.y, '开仓放粮！全地百姓得存活 (+25信心)', '#fde047');
    }

    if (this.famineReliefCount >= 2 && this.stage === 2 && !this.activeChoiceModal) {
      this.triggerJosephBrothersModal();
    }
    this.onUiChange?.();
    return true;
  },

  getSelectedPlayerUnits(this: GameWorld): Unit[] {
    return this.units.filter((u) => this.selectedUnitIds.has(u.id) && u.faction === 'player' && !u.boarded);
  },

  commandMove(this: GameWorld, u: Unit, tx: number, ty: number): void {
    u.task = { type: 'move', tx, ty };
    u.path = findGridPath(u.x, u.y, tx, ty, this.mapSize, (gx, gy) => this.isTileWalkable(gx, gy));
  },

  commandGatherNode(this: GameWorld, u: Unit, node: ResourceNode): void {
    const adj = findAdjacentWorkTile(
      node.gx,
      node.gy,
      1,
      u.x,
      u.y,
      this.mapSize,
      (gx, gy) => this.isTileWalkable(gx, gy)
    );
    u.task = { type: 'gather_node', nodeId: node.id };
    if (adj) {
      u.path = findGridPath(u.x, u.y, adj.gx + 0.5, adj.gy + 0.5, this.mapSize, (gx, gy) =>
        this.isTileWalkable(gx, gy)
      );
    }
  },

  commandBuild(this: GameWorld, u: Unit, b: Building): void {
    const adj = findAdjacentWorkTile(
      b.gx,
      b.gy,
      b.size,
      u.x,
      u.y,
      this.mapSize,
      (gx, gy) => this.isTileWalkable(gx, gy)
    );
    u.task = { type: 'build', buildingId: b.id };
    if (adj) {
      u.path = findGridPath(u.x, u.y, adj.gx + 0.5, adj.gy + 0.5, this.mapSize, (gx, gy) =>
        this.isTileWalkable(gx, gy)
      );
    }
  },

  commandFarm(this: GameWorld, u: Unit, b: Building): void {
    u.task = { type: 'farm', buildingId: b.id };
    u.path = findGridPath(
      u.x,
      u.y,
      b.gx + b.size * 0.5,
      b.gy + b.size * 0.5,
      this.mapSize,
      (gx, gy) => this.isTileWalkable(gx, gy)
    );
  },

  commandPray(this: GameWorld, u: Unit, b: Building): void {
    const adj = findAdjacentWorkTile(
      b.gx,
      b.gy,
      b.size,
      u.x,
      u.y,
      this.mapSize,
      (gx, gy) => this.isTileWalkable(gx, gy)
    );
    u.task = { type: 'pray', buildingId: b.id };
    if (adj) {
      u.path = findGridPath(u.x, u.y, adj.gx + 0.5, adj.gy + 0.5, this.mapSize, (gx, gy) =>
        this.isTileWalkable(gx, gy)
      );
    }
  },

  commandBoardArk(this: GameWorld, u: Unit, ark: Building): void {
    const adj = findAdjacentWorkTile(
      ark.gx,
      ark.gy,
      ark.size,
      u.x,
      u.y,
      this.mapSize,
      (gx, gy) => this.isTileWalkable(gx, gy)
    );
    u.task = { type: 'board_ark', arkId: ark.id };
    if (adj) {
      u.path = findGridPath(u.x, u.y, adj.gx + 0.5, adj.gy + 0.5, this.mapSize, (gx, gy) =>
        this.isTileWalkable(gx, gy)
      );
    }
  },

  commandAttack(this: GameWorld, u: Unit, target: Unit): void {
    u.task = { type: 'attack', targetUnitId: target.id, tx: target.x, ty: target.y };
    u.path = findGridPath(u.x, u.y, target.x, target.y, this.mapSize, (gx, gy) =>
      this.isTileWalkable(gx, gy)
    );
  },

  /** 对选中的一组我方单位智能下达右键/目标点击命令 */
  issueSmartRightClick(this: GameWorld, gxFloat: number, gyFloat: number): void {
    const selected = this.getSelectedPlayerUnits();
    if (selected.length === 0) return;

    const gx = Math.floor(gxFloat);
    const gy = Math.floor(gyFloat);

    // 1. 是否点中敌方单位？
    const enemy = this.units.find(
      (e) => e.faction === 'enemy' && Math.hypot(e.x - gxFloat, e.y - gyFloat) < 1.35
    );
    if (enemy) {
      for (const u of selected) {
        if (u.attack > 0) this.commandAttack(u, enemy);
        else this.commandMove(u, gxFloat, gyFloat);
      }
      this.spawnClickMarker(gxFloat, gyFloat, '#ef4444');
      this.sound.playCommand();
      return;
    }

    // 2. 是否点中建筑（未完工修筑 / 麦田耕作 / 祭坛求告 / 挪亚方舟登船）？
    const bld = this.buildings.find(
      (b) => gx >= b.gx && gx < b.gx + b.size && gy >= b.gy && gy < b.gy + b.size
    );
    if (bld && bld.faction === 'player') {
      if (!bld.completed) {
        for (const u of selected) {
          if (u.kind === 'villager') this.commandBuild(u, bld);
          else this.commandMove(u, bld.gx - 0.5, bld.gy + 1);
        }
        this.spawnClickMarker(gxFloat, gyFloat, '#fbbf24');
        this.sound.playCommand();
        return;
      }
      if (bld.kind === 'ark' && bld.completed) {
        for (const u of selected) {
          if (u.kind === 'ark_pair') this.commandBoardArk(u, bld);
          else this.commandMove(u, bld.gx + bld.size + 0.5, bld.gy + 2);
        }
        this.spawnClickMarker(gxFloat, gyFloat, '#38bdf8');
        this.sound.playCommand();
        return;
      }
      if (bld.kind === 'farm') {
        for (const u of selected) {
          if (u.kind === 'villager') this.commandFarm(u, bld);
        }
        this.spawnClickMarker(gxFloat, gyFloat, '#facc15');
        this.sound.playCommand();
        return;
      }
      if (bld.kind === 'altar') {
        for (const u of selected) {
          if (u.kind === 'villager' || u.kind === 'patriarch') this.commandPray(u, bld);
        }
        this.spawnClickMarker(gxFloat, gyFloat, '#fde047');
        this.sound.playCommand();
        return;
      }
      if (bld.kind === 'main_tent' || bld.kind === 'granary') {
        for (const u of selected) {
          if (u.carryAmount > 0) {
            u.task = { type: 'return_cargo', dropBuildingId: bld.id };
            const adj = findAdjacentWorkTile(bld.gx, bld.gy, bld.size, u.x, u.y, this.mapSize, (x, y) =>
              this.isTileWalkable(x, y)
            );
            if (adj) {
              u.path = findGridPath(u.x, u.y, adj.gx + 0.5, adj.gy + 0.5, this.mapSize, (x, y) =>
                this.isTileWalkable(x, y)
              );
            }
          } else {
            this.commandMove(u, gxFloat, gyFloat);
          }
        }
        this.sound.playCommand();
        return;
      }
    }

    // 3. 是否点中资源节点（树木 / 石矿 / 野果丛）？
    const node = this.nodes.find(
      (n) => Math.hypot(n.gx + 0.5 - gxFloat, n.gy + 0.5 - gyFloat) < 1.25
    );
    if (node) {
      for (const u of selected) {
        if (u.kind === 'villager') {
          this.commandGatherNode(u, node);
        } else {
          this.commandMove(u, node.gx + 0.5, node.gy + 1.2);
        }
      }
      this.spawnClickMarker(node.gx + 0.5, node.gy + 0.5, '#4ade80');
      this.sound.playCommand();
      return;
    }

    // 4. 默认编队错峰移动（仆人/动物有快有慢、先后出发，绝不同帧机械齐步；若同时框选了人类和动物，日常走位不让动物贴身紧跟）
    const hasHumanSelected = selected.some((u) => u.kind !== 'sheep' && u.kind !== 'ark_pair');
    const moveGroup = hasHumanSelected
      ? selected.filter((u) => u.kind !== 'sheep' && u.kind !== 'ark_pair')
      : selected;
    const cols = Math.ceil(Math.sqrt(moveGroup.length));
    moveGroup.forEach((u, idx) => {
      const ox = ((idx % cols) - (cols - 1) * 0.5) * 0.95 + (Math.random() - 0.5) * 0.25;
      const oy = (Math.floor(idx / cols) - (cols - 1) * 0.5) * 0.95 + (Math.random() - 0.5) * 0.25;
      const target = findNearestWalkable(
        Math.round(gxFloat + ox),
        Math.round(gyFloat + oy),
        this.mapSize,
        (x, y) => this.isTileWalkable(x, y),
        4
      );
      if (target) {
        u.startMoveDelay = idx === 0 ? 0 : 0.22 + idx * 0.34 + Math.random() * 0.22;
        const baseSpd =
          u.kind === 'patriarch' ? 3.8 : u.kind === 'retainer' ? 4.1 : u.kind === 'villager' ? 3.2 : 2.5;
        u.speed = baseSpd * (idx === 0 ? 1.04 : idx % 2 === 1 ? 0.84 : 1.08) * (0.95 + Math.random() * 0.1);
        this.commandMove(u, target.gx + 0.5, target.gy + 0.5);
      }
    });
    this.spawnClickMarker(gxFloat, gyFloat, '#4ade80');
    this.sound.playCommand();
  },

  spawnClickMarker(this: GameWorld, gx: number, gy: number, color: string): void {
    this.effects.push({
      id: genId('fx'),
      x: gx,
      y: gy,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0.45,
      maxLife: 0.45,
      color,
      size: 16,
      kind: 'click_ring',
    });
  },

  spawnFloatingText(this: GameWorld, gx: number, gy: number, text: string, color = '#fde68a'): void {
    this.effects.push({
      id: genId('fx'),
      x: gx,
      y: gy,
      z: 22,
      vx: 0,
      vy: 0,
      vz: 18,
      life: 1.9,
      maxLife: 1.9,
      color,
      size: 13,
      text,
      kind: 'text',
    });
  },

};
