import { findAdjacentWorkTile, findGridPath, findNearestWalkable } from '../../engine/isometric';
import { Building, ResourceNode, ResourceType, Unit } from '../../types';
import { BUILDING_SPECS, genId, makeUnit } from '../scenarios';
import type { GameWorld } from '../gameWorld';

export const gameWorldSimulationMethods = {
  update(this: GameWorld, rawDt: number): void {
    if (this.paused || this.activeChoiceModal || this.victory) return;
    const dt = Math.min(0.1, rawDt) * this.speedMultiplier;
    this.timeSec += dt;

    if (this.heroSkillCooldown > 0) this.heroSkillCooldown = Math.max(0, this.heroSkillCooldown - dt);
    if (this.heroBuffTimer > 0) this.heroBuffTimer = Math.max(0, this.heroBuffTimer - dt);
    if (this.bannerNotice) {
      this.bannerNotice.timer -= rawDt;
      if (this.bannerNotice.timer <= 0) this.bannerNotice = null;
    }

    for (const n of this.nodes) {
      if (n.shakeTimer > 0) n.shakeTimer = Math.max(0, n.shakeTimer - dt);
    }

    this.updateBuildings(dt);
    this.updateUnits(dt);
    this.updateEffects(dt);
    this.refreshFog();
    this.checkLandmarksAndCaptives();
    this.updateScenarioLogic(dt);
  },

  updateBuildings(this: GameWorld, dt: number): void {
    for (const b of this.buildings) {
      if (!b.completed) continue;

      // 祭坛持续升起青烟并缓慢积累信心见证
      if (b.kind === 'altar' && b.faction === 'player') {
        this.resources.faith += dt * 0.45;
        if (Math.random() < dt * 3.5) {
          this.effects.push({
            id: genId('smoke'),
            x: b.gx + 1,
            y: b.gy + 1,
            z: 24,
            vx: (Math.random() - 0.5) * 0.25,
            vy: (Math.random() - 0.5) * 0.25,
            vz: 14,
            life: 1.5,
            maxLife: 1.5,
            color: 'rgba(226, 232, 240, 0.45)',
            size: 5,
            kind: 'smoke',
          });
        }
      }

      // 招募训练队列
      if (b.trainQueue.length > 0) {
        const cur = b.trainQueue[0];
        cur.progress += dt;
        if (cur.progress >= cur.duration) {
          b.trainQueue.shift();
          const spawnSpot = findNearestWalkable(
            Math.floor(b.rallyX),
            Math.floor(b.rallyY),
            this.mapSize,
            (x, y) => this.isTileWalkable(x, y),
            5
          ) ?? { gx: b.gx + b.size, gy: b.gy };
          const unitName = cur.unitKind === 'villager' ? '新募家丁' : '精练壮丁';
          const nu = makeUnit(cur.unitKind, unitName, spawnSpot.gx + 0.5, spawnSpot.gy + 0.5, 'player');
          this.units.push(nu);
          this.spawnFloatingText(nu.x, nu.y, `${unitName}就位`, '#86efac');
          this.onUiChange?.();
        }
      }
    }
  },

  updateUnits(this: GameWorld, dt: number): void {
    const buffMult = this.heroBuffTimer > 0 ? 1.4 : 1.0;

    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (u.boarded) continue;
      if (u.hp <= 0) {
        this.selectedUnitIds.delete(u.id);
        this.units.splice(i, 1);
        this.onUiChange?.();
        continue;
      }

      if (u.attackCooldown > 0) u.attackCooldown = Math.max(0, u.attackCooldown - dt);

      // 中立绵羊或成对百兽靠近我方人员自动温驯归附
      if ((u.kind === 'sheep' || u.kind === 'ark_pair') && u.faction === 'neutral') {
        const nearPlayer = this.units.find(
          (p) => p.faction === 'player' && !p.boarded && Math.hypot(p.x - u.x, p.y - u.y) < 3.4
        );
        if (nearPlayer) {
          u.faction = 'player';
          this.spawnFloatingText(u.x, u.y, `${u.name}已归拢!`, '#fde047');
          const ark = this.buildings.find((b) => b.kind === 'ark' && b.completed);
          if (u.kind === 'ark_pair' && ark) {
            this.commandBoardArk(u, ark);
          }
          this.onUiChange?.();
        }
      }

      // 敌方四王哨兵警戒逻辑（守卫营地，见到我方单位进入 5.5 格范围迎击）
      if (u.faction === 'enemy') {
        const target = this.units.find(
          (p) =>
            p.faction === 'player' &&
            !p.boarded &&
            Math.hypot(p.x - u.x, p.y - u.y) < 5.5
        );
        if (target) {
          if (Math.hypot(target.x - u.x, target.y - u.y) <= u.attackRange) {
            u.path = [];
            if (u.attackCooldown <= 0) {
              target.hp -= u.attack;
              u.attackCooldown = 1.15;
              this.sound.playWorkHit('stone');
            }
          } else if (u.path.length === 0) {
            this.commandAttack(u, target);
          }
        }
      }

      // 我方壮丁/族长在闲置时自动迎击身旁近处敌人
      if (u.faction === 'player' && u.attack > 8 && u.task.type === 'idle') {
        const nearEnemy = this.units.find(
          (e) => e.faction === 'enemy' && Math.hypot(e.x - u.x, e.y - u.y) < 4.5
        );
        if (nearEnemy) {
          this.commandAttack(u, nearEnemy);
        }
      }

      // 错峰起步延迟
      if ((u.startMoveDelay ?? 0) > 0) {
        u.startMoveDelay = Math.max(0, (u.startMoveDelay ?? 0) - dt);
        continue;
      }

      // 沿路径移动
      if (u.path.length > 0) {
        const nextPt = u.path[0];
        const dx = nextPt.x - u.x;
        const dy = nextPt.y - u.y;
        const dist = Math.hypot(dx, dy);
        const step = u.speed * (this.heroBuffTimer > 0 && u.faction === 'player' ? 1.25 : 1.0) * dt;
        if (dist > 0) u.facing = Math.atan2(dy, dx);
        if (dist <= step) {
          u.x = nextPt.x;
          u.y = nextPt.y;
          u.path.shift();
        } else {
          u.x += (dx / dist) * step;
          u.y += (dy / dist) * step;
        }
        continue;
      }

      // 到达终点后执行任务状态机
      this.executeUnitTask(u, dt, buffMult);
    }
  },

  executeUnitTask(this: GameWorld, u: Unit, dt: number, buffMult: number): void {
    switch (u.task.type) {
      case 'move': {
        u.task = { type: 'idle' };
        break;
      }

      case 'gather_node': {
        const node = this.nodes.find((n) => n.id === (u.task as { nodeId: string }).nodeId);
        if (!node || node.amount <= 0) {
          // 自动寻找附近同类资源继续采！
          const nextNode = this.findNearestNode(u.x, u.y, node?.resourceType);
          if (nextNode) {
            this.commandGatherNode(u, nextNode);
          } else if (u.carryAmount > 0) {
            this.sendToDropoff(u);
          } else {
            u.task = { type: 'idle' };
          }
          return;
        }

        const dist = Math.hypot(node.gx + 0.5 - u.x, node.gy + 0.5 - u.y);
        if (dist > 1.85) {
          this.commandGatherNode(u, node);
          return;
        }

        if (u.carryType && u.carryType !== node.resourceType) {
          u.carryAmount = 0;
        }
        u.carryType = node.resourceType;
        u.workProgress += dt * 4.8 * buffMult;
        node.shakeTimer = 0.15;

        if (u.workProgress >= 1) {
          const take = Math.min(2, node.amount, u.carryCap - u.carryAmount);
          u.workProgress = 0;
          node.amount -= take;
          u.carryAmount += take;
          this.sound.playWorkHit(node.resourceType === 'stone' ? 'stone' : 'wood');

          if (node.amount <= 0) {
            this.nodes = this.nodes.filter((n) => n.id !== node.id);
          }
          if (u.carryAmount >= u.carryCap) {
            this.sendToDropoff(u, { type: 'gather_node', nodeId: node.id });
          }
        }
        break;
      }

      case 'return_cargo': {
        const drop = this.buildings.find(
          (b) => b.id === (u.task as { dropBuildingId: string }).dropBuildingId && b.completed
        );
        if (!drop) {
          u.task = { type: 'idle' };
          return;
        }
        const dist = Math.hypot(drop.gx + drop.size * 0.5 - u.x, drop.gy + drop.size * 0.5 - u.y);
        if (dist <= drop.size * 0.9 + 1.4) {
          if (u.carryType && u.carryAmount > 0) {
            this.resources[u.carryType] += u.carryAmount;
            const labelMap: Record<ResourceType, string> = {
              wood: '木',
              food: '粮',
              stone: '石',
              faith: '信',
            };
            this.spawnFloatingText(u.x, u.y, `+${u.carryAmount}${labelMap[u.carryType]}`, '#fde68a');
            u.carryAmount = 0;
          }
          const resume = u.task.resumeTask;
          if (resume && resume.type === 'gather_node') {
            const gatherRes =
              u.carryType && u.carryType !== 'faith' ? u.carryType : undefined;
            const targetNode =
              this.nodes.find((n) => n.id === resume.nodeId) ??
              this.findNearestNode(u.x, u.y, gatherRes);
            u.carryType = null;
            if (targetNode) this.commandGatherNode(u, targetNode);
            else u.task = { type: 'idle' };
          } else if (resume && resume.type === 'farm') {
            u.carryType = null;
            const farm = this.buildings.find((b) => b.id === resume.buildingId);
            if (farm) this.commandFarm(u, farm);
            else u.task = { type: 'idle' };
          } else {
            u.carryType = null;
            u.task = { type: 'idle' };
          }
          this.onUiChange?.();
        } else {
          const adj = findAdjacentWorkTile(drop.gx, drop.gy, drop.size, u.x, u.y, this.mapSize, (x, y) =>
            this.isTileWalkable(x, y)
          );
          if (adj) {
            u.path = findGridPath(u.x, u.y, adj.gx + 0.5, adj.gy + 0.5, this.mapSize, (x, y) =>
              this.isTileWalkable(x, y)
            );
          }
        }
        break;
      }

      case 'build': {
        const b = this.buildings.find((item) => item.id === (u.task as { buildingId: string }).buildingId);
        if (!b) {
          u.task = { type: 'idle' };
          return;
        }
        if (b.completed) {
          // 经典AoE手感：修完农田直接开始种田，修完祭坛直接祷告，否则找旁边未完工建筑！
          if (b.kind === 'farm') {
            this.commandFarm(u, b);
          } else {
            const nextSite = this.buildings.find(
              (other) =>
                !other.completed &&
                other.faction === 'player' &&
                Math.hypot(other.gx - u.x, other.gy - u.y) < 9
            );
            if (nextSite) this.commandBuild(u, nextSite);
            else u.task = { type: 'idle' };
          }
          return;
        }

        const dist = Math.hypot(b.gx + b.size * 0.5 - u.x, b.gy + b.size * 0.5 - u.y);
        if (dist > b.size * 0.85 + 1.5) {
          this.commandBuild(u, b);
          return;
        }

        const spec = BUILDING_SPECS[b.kind];
        const rate = (100 / spec.buildTime) * dt * buffMult;
        b.progress = Math.min(100, b.progress + rate);
        b.hp = Math.min(b.maxHp, Math.round(b.maxHp * (0.25 + 0.75 * (b.progress / 100))));

        if (Math.random() < dt * 4) {
          this.sound.playWorkHit('build');
        }

        if (b.progress >= 100) {
          b.completed = true;
          b.hp = b.maxHp;
          this.onBuildingCompleted(b);
        }
        break;
      }

      case 'farm': {
        const farm = this.buildings.find(
          (item) => item.id === (u.task as { buildingId: string }).buildingId && item.completed
        );
        if (!farm || (farm.foodRemaining ?? 0) <= 0) {
          u.task = { type: 'idle' };
          return;
        }

        // 检查附近是否有活水深井提供灌溉加成，以及丰年/荒年修正
        const hasWellBoost = this.buildings.some(
          (w) =>
            w.kind === 'well' &&
            w.completed &&
            Math.hypot(w.gx - farm.gx, w.gy - farm.gy) <= 7.5
        );
        const seasonMult =
          this.scenarioId === 'joseph_egypt' ? (this.isFamine ? 0.35 : 1.85) : 1.15;
        const wellMult = hasWellBoost ? 1.4 : 1.0;

        u.carryType = 'food';
        u.workProgress += dt * 4.5 * seasonMult * wellMult * buffMult;
        if (u.workProgress >= 1) {
          u.workProgress = 0;
          const gain = Math.min(2, u.carryCap - u.carryAmount);
          u.carryAmount += gain;
          farm.foodRemaining = Math.max(0, (farm.foodRemaining ?? 500) - gain);
          if (u.carryAmount >= u.carryCap) {
            this.sendToDropoff(u, { type: 'farm', buildingId: farm.id });
          }
        }
        break;
      }

      case 'pray': {
        const altar = this.buildings.find(
          (item) => item.id === (u.task as { buildingId: string }).buildingId && item.completed
        );
        if (!altar) {
          u.task = { type: 'idle' };
          return;
        }
        u.workProgress += dt * (u.kind === 'patriarch' ? 2.4 : 1.4);
        if (u.workProgress >= 1) {
          u.workProgress = 0;
          this.resources.faith += 2;
          this.spawnFloatingText(altar.gx + 1, altar.gy + 1, '+2 信心见证', '#fde047');
        }
        break;
      }

      case 'board_ark': {
        const ark = this.buildings.find(
          (item) => item.id === (u.task as { arkId: string }).arkId && item.completed
        );
        if (!ark) {
          u.task = { type: 'idle' };
          return;
        }
        const dist = Math.hypot(ark.gx + ark.size * 0.5 - u.x, ark.gy + ark.size * 0.5 - u.y);
        if (dist <= ark.size * 0.9 + 1.6) {
          u.boarded = true;
          this.selectedUnitIds.delete(u.id);
          this.sound.playScriptureChime();
          this.spawnFloatingText(ark.gx + 2, ark.gy + 2, `${u.name} 已进入方舟!`, '#38bdf8');
          this.onUiChange?.();
        } else {
          this.commandBoardArk(u, ark);
        }
        break;
      }

      case 'attack': {
        const tId = u.task.targetUnitId;
        const target =
          this.units.find((e) => e.id === tId && e.hp > 0) ??
          this.units.find(
            (e) => e.faction === 'enemy' && e.hp > 0 && Math.hypot(e.x - u.x, e.y - u.y) < 6
          );
        if (!target) {
          u.task = { type: 'idle' };
          return;
        }
        const dist = Math.hypot(target.x - u.x, target.y - u.y);
        if (dist <= u.attackRange + 0.25) {
          if (u.attackCooldown <= 0) {
            target.hp -= u.attack * buffMult;
            u.attackCooldown = 0.95;
            this.sound.playWorkHit('stone');
          }
        } else {
          this.commandAttack(u, target);
        }
        break;
      }
    }
  },

  findNearestNode(
    this: GameWorld,
    x: number,
    y: number,
    resourceType?: 'wood' | 'stone' | 'food'
  ): ResourceNode | null {
    let best: { node: ResourceNode; d: number } | null = null;
    for (const n of this.nodes) {
      if (resourceType && n.resourceType !== resourceType) continue;
      const d = Math.hypot(n.gx + 0.5 - x, n.gy + 0.5 - y);
      if (d <= 8 && (!best || d < best.d)) {
        best = { node: n, d };
      }
    }
    return best ? best.node : null;
  },

  sendToDropoff(this: GameWorld, u: Unit, resumeTask?: Unit['task']): void {
    let best: { b: Building; d: number } | null = null;
    for (const b of this.buildings) {
      if (b.faction !== 'player' || !b.completed) continue;
      if (b.kind !== 'main_tent' && b.kind !== 'granary') continue;
      const d = Math.hypot(b.gx + b.size * 0.5 - u.x, b.gy + b.size * 0.5 - u.y);
      if (!best || d < best.d) {
        best = { b, d };
      }
    }
    if (!best) {
      u.task = { type: 'idle' };
      return;
    }
    u.task = { type: 'return_cargo', dropBuildingId: best.b.id, resumeTask };
    const adj = findAdjacentWorkTile(
      best.b.gx,
      best.b.gy,
      best.b.size,
      u.x,
      u.y,
      this.mapSize,
      (x, y) => this.isTileWalkable(x, y)
    );
    if (adj) {
      u.path = findGridPath(u.x, u.y, adj.gx + 0.5, adj.gy + 0.5, this.mapSize, (x, y) =>
        this.isTileWalkable(x, y)
      );
    }
  },

  onBuildingCompleted(this: GameWorld, b: Building): void {
    this.sound.playScriptureChime();
    this.spawnFloatingText(b.gx + b.size * 0.5, b.gy + b.size * 0.5, `${b.name} 落成!`, '#86efac');

    if (b.kind === 'ark') {
      this.unlockScripture(
        '创世记 6:22',
        '歌斐木三层方舟完工',
        '挪亚就这样行。凡神所吩咐他的，他都照样行了。',
        '方舟已建成！现在吹响【百兽鸣号】或引导成对百兽登上方舟侧门'
      );
      // 自动把已归顺的成对动物引向方舟
      for (const u of this.units) {
        if (u.kind === 'ark_pair' && u.faction === 'player' && !u.boarded) {
          this.commandBoardArk(u, b);
        }
      }
    } else if (b.kind === 'altar') {
      this.resources.faith += 20;
      if (this.scenarioId === 'abram_canaan') {
        const altarsCount = this.buildings.filter((x) => x.kind === 'altar' && x.completed).length;
        if (altarsCount === 1) {
          this.unlockScripture(
            '创世记 12:7',
            '第一座祭坛：承受应许',
            '耶和华向亚伯兰显现，说：“我要把这地赐给你的后裔。”亚伯兰就在那里为向他显现的耶和华筑了一座坛。',
            '求告神名，全地蒙光照亮'
          );
        } else if (altarsCount === 2) {
          this.unlockScripture(
            '创世记 12:8',
            '伯特利筑坛求告耶和华的名',
            '从那里他又迁到伯特利东边的山，支搭帐棚；西边是伯特利，东边是艾。他在那里又为耶和华筑了一座坛，求告耶和华的名。',
            '支搭帐棚与筑坛见证了列祖在地上寄居的信心生活'
          );
        }
      }
    } else if (b.kind === 'well') {
      this.unlockScripture(
        '创世记 26:19, 22',
        '掘得活水泉井',
        '仆人在谷中挖井，得了一口活水井。……耶和华现在给我们宽阔之地，我们在这地必昌盛。',
        '活水井滋润周边农田，收成提升 40%'
      );
    }
    this.onUiChange?.();
  },

  updateEffects(this: GameWorld, dt: number): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        this.effects.splice(i, 1);
        continue;
      }
      fx.x += fx.vx * dt;
      fx.y += fx.vy * dt;
      fx.z += fx.vz * dt;
    }
  },

  revealCircle(this: GameWorld, cx: number, cy: number, radius: number): void {
    const r2 = radius * radius;
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(this.mapSize - 1, Math.ceil(cy + radius));
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(this.mapSize - 1, Math.ceil(cx + radius));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2) {
          this.fog[y][x] = 2;
        }
      }
    }
  },

  refreshFog(this: GameWorld): void {
    // 已可见降为已探索迷雾(1)
    for (let y = 0; y < this.mapSize; y++) {
      for (let x = 0; x < this.mapSize; x++) {
        if (this.fog[y][x] === 2) this.fog[y][x] = 1;
      }
    }

    for (const u of this.units) {
      if (u.faction === 'player' && !u.boarded) {
        this.revealCircle(u.x, u.y, u.vision);
      }
    }
    for (const b of this.buildings) {
      if (b.faction === 'player') {
        const vision = b.kind === 'altar' ? 10 : b.kind === 'main_tent' ? 9 : 6;
        this.revealCircle(b.gx + b.size * 0.5, b.gy + b.size * 0.5, vision);
      }
    }
  },

  checkLandmarksAndCaptives(this: GameWorld): void {
    for (const lm of this.landmarks) {
      if (!lm.discovered && this.fog[lm.gy]?.[lm.gx] === 2) {
        lm.discovered = true;
        this.unlockScripture(lm.verseRef, `寻得圣经地标：${lm.name}`, lm.verseText, lm.hebrewNote);
        this.spawnFloatingText(lm.gx, lm.gy, `发现地标：${lm.name}`, '#fde047');
      }
    }

    // 检查第二幕被困罗得是否已肃清敌卫并靠近获救
    if (this.scenarioId === 'abram_canaan') {
      const lot = this.units.find((u) => u.kind === 'captive_lot' && u.faction !== 'player');
      const enemiesLeft = this.units.filter((u) => u.faction === 'enemy' && u.hp > 0).length;
      if (lot && enemiesLeft === 0) {
        const rescuer = this.units.find(
          (u) => u.faction === 'player' && Math.hypot(u.x - lot.x, u.y - lot.y) < 5.5
        );
        if (rescuer) {
          lot.faction = 'player';
          this.spawnFloatingText(lot.x, lot.y, '侄儿罗得成功获救!', '#4ade80');
          this.triggerMelchizedekModal();
        }
      }
    }
  },

  /** 三大圣经战役阶段推进与胜利判定 */
};
