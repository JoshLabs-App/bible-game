import { Unit } from '../types';
import {
  APPROACH,
  CAMP_RADIUS,
  CROSSROADS,
  distance,
  FLOCK_MARGIN,
  FormationSlot,
  HERDER_SLOTS,
  LAG_DISTANCE,
  MemberState,
  placeSuccothSlot,
  Point,
  REJOIN_DISTANCE,
  remaining,
  Rescue,
  ROUTES,
  rowSlot,
  sampleRoute,
  StrainTier,
  SUCCOTH_CAMP,
  SUCCOTH_DEPARTURE,
  SUCCOTH_FLOCKS,
  SUCCOTH_ROLES,
  SuccothEscortAction,
  SuccothEscortPhase,
} from './succothEscortLayout';

export { placeSuccothSlot, SUCCOTH_CAMP, SUCCOTH_DEPARTURE, SUCCOTH_FLOCKS, SUCCOTH_ROLES };
export type { StrainTier, SuccothEscortAction, SuccothEscortPhase };

export class SuccothEscort {
  public phase: SuccothEscortPhase = 'choose';
  public slowPace = false;
  public pausedByUi = false;
  public strainHalted = false;
  public houseBuilt = false;
  public boothsBuilt = false;
  public warningText = '';
  public warningTimer = 0;
  public readonly members: Unit[];
  private readonly watched: Unit[];
  private readonly herders: Unit[];
  private readonly departure: Point;
  private readonly slots = new Map<Unit, FormationSlot>();
  private readonly paused = new Map<Unit, Point[]>();
  private readonly lagging = new Set<Unit>();
  private readonly rejoined = new Set<Unit>();
  private readonly strain = new Map<Unit, number>();
  private readonly companions = new Map<Unit, Unit>();
  private readonly rescues = new Map<Unit, Rescue>();
  private readonly responding = new Set<Unit>();
  private trail: Point[] = [];
  private selectedRoute: 'short' | 'wide' = 'wide';
  private esauChoiceResolved = false;
  private lastLeg = false;
  private travelled = 0;
  private leadPace = 0;
  private tenderPace = 0;

  constructor(
    public readonly leader: Unit,
    units: Unit[],
    public readonly camp: Point
  ) {
    const family = units.filter((u) => u.squadGroupKey === 'rank2');
    const herd = units.filter((u) => u.squadGroupKey === 'clan_herd');
    this.members = [leader, ...family, ...herd];
    this.watched = this.members.filter((u) => u.succothRole);
    this.watched.forEach((u) => this.strain.set(u, 0));
    this.slots.set(leader, { behind: 0, side: 0 });

    const groups: Record<NonNullable<Unit['succothFormation']>, Unit[]> = {
      family: [],
      baggage: [],
      herd: [],
      herder: [],
    };
    for (const u of this.members.slice(1)) {
      const group = u.succothFormation ?? (u.squadGroupKey === 'rank2' ? 'family' : 'herd');
      groups[group].push(u);
    }
    groups.family.forEach((u, i) => {
      const slot = rowSlot(i, 4, 1.1, 0.93, 1.32);
      if (u.succothRole === 'child') slot.side = 2.45;
      this.slots.set(u, slot);
    });
    groups.baggage.forEach((u, i) => this.slots.set(u, rowSlot(i, 4, 4.1, 0.93, 1.3)));
    const sheep = groups.herd.filter((u) => u.kind === 'sheep');
    const cattle = groups.herd.filter((u) => u.kind !== 'sheep');
    const placeHerd = (animals: Unit[], flockSlots: FormationSlot[]) => {
      const mother = animals.find((u) => u.succothRole);
      const adults = animals.filter((u) => !u.succothJuvenile);
      adults.forEach((u, i) => {
        this.slots.set(u, { ...flockSlots[i], pace: 0.90 + ((i * 7) % 11) * 0.024 });
      });
      const slot = mother && this.slots.get(mother);
      const young = animals.find((u) => u.succothJuvenile);
      if (mother && slot && young) {
        this.slots.set(young, { behind: slot.behind + 0.5, side: slot.side + 0.94, coversTail: true });
        this.companions.set(mother, young);
      }
    };
    placeHerd(sheep, SUCCOTH_FLOCKS.sheep);
    placeHerd(cattle, SUCCOTH_FLOCKS.cattle);
    // 包含全体牧人，确保近前的家眷与幼童约瑟也有就近牧人可照应！
    this.herders = [...groups.herder];
    groups.herder.forEach((u, i) => this.slots.set(u, HERDER_SLOTS[i] ?? HERDER_SLOTS[HERDER_SLOTS.length - 1]));

    const start = (this.departure = { x: leader.x, y: leader.y });
    for (const u of this.members) {
      const slot = this.slots.get(u)!;
      const position = placeSuccothSlot(start, slot.behind, slot.side);
      u.x = u.homeX = position.x;
      u.y = u.homeY = position.y;
      u.facing = Math.atan2(CROSSROADS.y - start.y, CROSSROADS.x - start.x);
      u.path = [];
      u.task = { type: 'idle' };
      u.startMoveDelay = 0;
      u.succothTravel = 0;
    }
  }

  public advanceMember(u: Unit, dt: number): void {
    if (this.pausedByUi || this.strainHalted) return;
    const delay = u.startMoveDelay ?? 0;
    u.startMoveDelay = Math.max(0, delay - dt);
    const moveTime = dt - delay;
    if (moveTime <= 0) return;
    if (!u.path.length) {
      if (u.task.type === 'move') u.task = { type: 'idle' };
      if (u.kind === 'sheep' || u.kind === 'ark_pair') u.isGrazing = true;
      return;
    }

    const startX = u.x;
    const startY = u.y;
    u.isGrazing = false;
    const budget = u.speed * moveTime;
    let left = budget;
    while (left > 0 && u.path.length) {
      const next = u.path[0];
      const segment = distance(u, next);
      if (segment <= left) {
        u.x = next.x;
        u.y = next.y;
        u.path.shift();
        left -= segment;
      } else {
        const fraction = left / segment;
        u.x += (next.x - u.x) * fraction;
        u.y += (next.y - u.y) * fraction;
        left = 0;
      }
    }
    u.succothTravel = (u.succothTravel ?? 0) + (budget - left);
    if (u.x !== startX || u.y !== startY) {
      const turn = Math.atan2(u.y - startY, u.x - startX) - u.facing;
      const shortest = Math.atan2(Math.sin(turn), Math.cos(turn));
      u.facing += shortest * (1 - Math.exp(-9 * moveTime));
    }
  }

  private atCamp(u: Unit): boolean {
    return (
      this.lastLeg &&
      u.path.length === 0 &&
      !this.paused.has(u) &&
      distance(u, { x: u.homeX ?? u.x, y: u.homeY ?? u.y }) < 0.1 &&
      distance(u, this.camp) + (u.succothFlock ? FLOCK_MARGIN : 0) <= CAMP_RADIUS
    );
  }

  private startLeg(waypoints: Point[], pace: number, tenderPace: number): void {
    this.phase = 'walking';
    this.travelled = 0;
    this.leadPace = pace;
    this.tenderPace = tenderPace;
    const origin = this.lastLeg ? { x: this.leader.x, y: this.leader.y } : this.departure;
    const route = sampleRoute(origin, waypoints);
    const finalStretchLength = Math.max(0.5, distance(waypoints[Math.max(0, waypoints.length - 2)], this.camp));
    this.trail = [{ x: this.leader.x, y: this.leader.y }];
    this.members.forEach((u, i) => {
      const slot = this.slots.get(u)!;
      u.path = route.map((step, index) => {
        const t = this.lastLeg
          ? Math.max(0, 1 - distance(step, this.camp) / finalStretchLength)
          : 0;
        const drift =
          u.succothFormation === 'herd'
            ? Math.sin(index * 0.27 + (slot.behind - (u.succothJuvenile ? 0.5 : 0)) * 0.5) * 0.38
            : 0;
        return placeSuccothSlot(step, slot.behind * (1 - t * 0.13) - 6.5 * t, slot.side + drift);
      });
      if (u === this.leader) this.trail.push(...u.path);
      const end = u.path[u.path.length - 1];
      u.homeX = end.x;
      u.homeY = end.y;
      u.startMoveDelay = i ? (i % 5) * 0.08 : 0;
      u.task = { type: 'move', tx: end.x, ty: end.y };
    });
    this.updatePace();
  }

  private updatePace(): void {
    const gathering = this.rescues.size > 0;
    this.members.forEach((u) => {
      if (this.responding.has(u)) return;
      if (u.succothRole || this.slots.get(u)?.coversTail) {
        u.speed = this.tenderPace;
      } else if (u.succothFlock) {
        u.speed = Math.max(this.tenderPace, this.leadPace * 0.78) * (this.slots.get(u)?.pace ?? 1);
      } else if (gathering || this.slowPace) {
        u.speed = this.tenderPace * (gathering ? 0.76 : 0.88);
      } else {
        u.speed = this.leadPace;
      }
    });
    for (const [target, rescue] of this.rescues) {
      if (rescue.stage !== 'return') continue;
      target.speed = this.tenderPace + 0.26;
      const comp = this.companions.get(target);
      if (comp) comp.speed = target.speed;
    }
  }

  private closestHerder(target: Unit): Unit | undefined {
    let closest: Unit | undefined;
    let best = Infinity;
    for (const herder of this.herders) {
      if (this.responding.has(herder) || this.paused.has(herder)) continue;
      const separation = distance(herder, target);
      if (separation < best) {
        best = separation;
        closest = herder;
      }
    }
    return closest;
  }

  private clearStrainHalt(): void {
    if (!this.strainHalted) return;
    this.strainHalted = false;
    this.warningText = '';
    this.warningTimer = 0;
    for (const u of this.watched) {
      this.strain.set(u, Math.min(this.strain.get(u) ?? 0, 56));
    }
  }

  /** 支持直接点击掉队的幼童约瑟、乳牛或母羊，就近派遣牧人照应归队 */
  public rescueUnit(target: Unit): boolean {
    if (this.phase !== 'walking' && this.phase !== 'waiting') return false;
    if (!this.lagging.has(target) || this.rescues.has(target)) return false;
    const herder = this.closestHerder(target);
    if (!herder) return false;
    this.clearStrainHalt();
    this.rescues.set(target, { herder, route: herder.path, stage: 'approach' });
    this.responding.add(herder);
    herder.path = [];
    herder.startMoveDelay = 0;
    this.updatePace();
    this.updateRescues();
    return true;
  }

  private sendHerders(): boolean {
    let dispatched = false;
    for (const target of this.lagging) {
      if (this.rescues.has(target)) continue;
      if (this.rescueUnit(target)) {
        dispatched = true;
      }
    }
    return dispatched;
  }

  private updateRescues(): void {
    for (const [target, rescue] of this.rescues) {
      const { herder, route } = rescue;
      if (!this.lagging.has(target)) {
        const home = { x: herder.homeX ?? herder.x, y: herder.homeY ?? herder.y };
        let nearest = route.length;
        let best = distance(herder, home);
        route.forEach((p, i) => {
          const gap = distance(herder, p);
          if (gap < best) {
            best = gap;
            nearest = i;
          }
        });
        herder.path = nearest < route.length ? route.slice(nearest) : [home];
        herder.task = { type: 'move', tx: home.x, ty: home.y };
        this.rescues.delete(target);
        this.responding.delete(herder);
        this.updatePace();
        continue;
      }
      const sideOffset = target.succothRole === 'child' ? 1.15 : 1.95;
      const approach = placeSuccothSlot(target, 0.35, sideOffset);
      if (rescue.stage === 'approach' && distance(herder, approach) < 0.78) {
        rescue.stage = 'return';
        this.updatePace();
      }
      const step = rescue.stage === 'approach' ? approach : placeSuccothSlot(target, -0.9, sideOffset);
      const waypoint = herder.path[0];
      if (waypoint) {
        waypoint.x = step.x;
        waypoint.y = step.y;
      } else if (distance(herder, step) > 1e-6) {
        herder.path = [step];
        herder.task = { type: 'move', tx: step.x, ty: step.y };
      }
      herder.speed = rescue.stage === 'approach' ? 2.05 : target.speed + 0.3;
    }
  }

  public command(action: SuccothEscortAction): { warningTriggered?: boolean } {
    if (this.phase === 'choose' && (action === 'short' || action === 'wide')) {
      this.selectedRoute = action;
      this.esauChoiceResolved = false;
      this.lastLeg = false;
      this.strainHalted = false;
      this.slowPace = action === 'wide';
      // 捷径速度更快、更易拉开脚力差距；宽缓草谷更平稳
      this.startLeg(
        ROUTES[action],
        action === 'short' ? 1.18 : 0.88,
        action === 'short' ? 0.56 : 0.74
      );
      return {};
    }

    if (this.phase === 'walking' && action === 'pace') {
      if (this.strainHalted) {
        this.slowPace = true;
        this.clearStrainHalt();
      } else {
        this.slowPace = !this.slowPace;
      }
      this.updatePace();
      return {};
    }

    if ((this.phase === 'walking' || this.phase === 'waiting') && action === 'rescue') {
      const dispatched = this.sendHerders();
      if (dispatched || this.strainHalted) {
        this.clearStrainHalt();
        this.updatePace();
      }
      return {};
    }

    if (this.phase === 'walking' && action === 'wait' && this.lagging.size > 0) {
      this.clearStrainHalt();
      const leadDistance = remaining(this.leader);
      for (const u of this.members) {
        const keepingUp = [...this.companions].some(
          ([mother, young]) => young === u && this.lagging.has(mother)
        );
        if (
          u.path.length &&
          !this.responding.has(u) &&
          !this.lagging.has(u) &&
          !keepingUp &&
          remaining(u) < leadDistance + REJOIN_DISTANCE
        ) {
          this.paused.set(u, u.path);
          u.path = [];
          u.task = { type: 'idle' };
        }
      }
      this.phase = 'waiting';
      return {};
    }

    if (this.phase === 'esau_escort_choice') {
      if (action === 'decline_guards') {
        this.esauChoiceResolved = true;
        this.warningText = '';
        this.warningTimer = 0;
        this.lastLeg = true;
        this.startLeg([...APPROACH, this.camp], 0.84, 0.74);
        return {};
      }
      if (action === 'accept_guards') {
        this.warningText =
          '「何必呢？只要在我主眼前蒙恩就是了。」以扫随从行军过急，雅各婉谢留人，按孩童与群畜的脚力徐行（创 33:15）';
        this.warningTimer = 3.2;
        return { warningTriggered: true };
      }
    }

    if (this.phase === 'onward' && action === 'onward') {
      if (this.paused.size) {
        for (const [u, path] of this.paused) {
          u.path = path;
          const end = path[path.length - 1];
          u.task = { type: 'move', tx: end.x, ty: end.y };
        }
        this.paused.clear();
        this.phase = 'walking';
      } else if (!this.lastLeg) {
        this.lastLeg = true;
        this.startLeg([...APPROACH, this.camp], 0.84, 0.74);
      }
      return {};
    }

    if ((action === 'build_house' || action === 'build') && this.phase === 'ready_house') {
      this.houseBuilt = true;
      this.phase = 'ready_booths';
      return {};
    }

    if ((action === 'build_booths' || action === 'build') && this.phase === 'ready_booths') {
      this.boothsBuilt = true;
      this.phase = 'done';
      return {};
    }

    return {};
  }

  /** Run after world movement, so the gate always uses real actor positions. */
  public update(dt: number): { newLag: boolean; strainTriggered: boolean } {
    if (this.warningTimer > 0 && !this.strainHalted) {
      this.warningTimer = Math.max(0, this.warningTimer - dt);
      if (this.warningTimer === 0) this.warningText = '';
    }
    if (this.pausedByUi || this.strainHalted) return { newLag: false, strainTriggered: false };
    if (this.phase !== 'walking' && this.phase !== 'waiting') {
      return { newLag: false, strainTriggered: false };
    }

    this.travelled += dt;
    const leadDistance = remaining(this.leader, this.paused.get(this.leader));
    let newLag = false;
    let strainTriggered = false;

    for (const u of this.watched) {
      const previous = this.lagging.has(u);
      const uDistance = remaining(u, this.paused.get(u));
      const gap = uDistance - leadDistance;
      if (previous && (gap <= REJOIN_DISTANCE || this.atCamp(u))) {
        this.lagging.delete(u);
        this.rejoined.add(u);
      } else if (!previous && this.travelled > 2.2 && gap > LAG_DISTANCE) {
        this.lagging.add(u);
        this.rejoined.delete(u);
        newLag = true;
      }

      // 创 33:13 牲畜与孩童劳累值演算（定性展示为「从容 / 吃力 / 濒危」）
      const curStrain = this.strain.get(u) ?? 0;
      const isLaggingNow = this.lagging.has(u);
      const isRescuedNow = this.rescues.has(u);
      let nextStrain = curStrain;
      if (this.phase === 'waiting') {
        nextStrain = Math.max(0, curStrain - dt * 18);
      } else if (isLaggingNow && !isRescuedNow) {
        const rate = this.slowPace ? 3.2 : this.selectedRoute === 'short' ? 14.5 : 8.5;
        nextStrain = Math.min(100, curStrain + dt * rate);
      } else {
        nextStrain = Math.max(0, curStrain - dt * (isRescuedNow ? 14 : 9));
      }
      this.strain.set(u, nextStrain);

      if (nextStrain >= 100 && !strainTriggered) {
        strainTriggered = true;
      }
    }

    if (strainTriggered) {
      // 严禁替挂机玩家自动派牧人通关：前队停步喘息，等待玩家亲手点击掉队者或按 R/P/W 照料后继续前行
      this.strainHalted = true;
      this.warningText =
        '「若是催赶一天，群畜都必死了」（创 33:13）——队伍已停步喘息，请亲手点击掉队者，或选择派牧人 / 放慢脚步 / 停等队尾！';
      this.warningTimer = 999;
      for (const u of this.watched) {
        this.strain.set(u, Math.min(this.strain.get(u) ?? 0, 88));
      }
      return { newLag, strainTriggered: true };
    }

    this.updateRescues();

    if (this.phase === 'waiting' && this.lagging.size === 0 && this.paused.size > 0) {
      this.phase = 'onward';
    } else if (this.members.every((u) => u.path.length === 0) && this.paused.size === 0) {
      if (this.lastLeg && this.members.every((u) => this.atCamp(u))) {
        this.phase = this.houseBuilt ? (this.boothsBuilt ? 'done' : 'ready_booths') : 'ready_house';
      } else if (!this.lastLeg) {
        if (!this.esauChoiceResolved) {
          // 无论捷径或宽谷，抵岔路口均触发创 33:15 以扫留人抉择与原典对话
          this.phase = 'esau_escort_choice';
        } else {
          // 捷径或已婉谢随从：无缝续走进入疏割营地！
          this.lastLeg = true;
          this.startLeg([...APPROACH, this.camp], 0.84, 0.74);
        }
      }
    }

    return { newLag, strainTriggered };
  }

  public getRescueLinks(): Array<{ from: Unit; to: Unit; stage: 'approach' | 'return' }> {
    return [...this.rescues.entries()].map(([to, r]) => ({
      from: r.herder,
      to,
      stage: r.stage,
    }));
  }

  public getHud() {
    const arrived =
      this.phase === 'done'
        ? this.members.length
        : this.members.filter((u) => this.atCamp(u)).length;
    const verse: 13 | 14 | 15 | 17 | null =
      this.phase === 'done' || this.phase === 'ready_house' || this.phase === 'ready_booths'
        ? 17
        : this.phase === 'esau_escort_choice'
          ? 15
          : this.strainHalted || this.lagging.size > 0
            ? 13
            : this.lastLeg || this.rejoined.size > 0 || this.phase === 'onward'
              ? 14
              : null;

    const rescueStage = [...this.rescues.values()].some((r) => r.stage === 'approach')
      ? ('approach' as const)
      : this.rescues.size
        ? ('return' as const)
        : null;

    const canRescue =
      (this.phase === 'walking' || this.phase === 'waiting') &&
      [...this.lagging].some((u) => !this.rescues.has(u) && Boolean(this.closestHerder(u)));

    const prompts: Record<SuccothEscortPhase, string> = {
      choose: '以扫回往西珥，请选定前往疏割的路线（创 33:13–14）。',
      walking:
        this.strainHalted
          ? '「若是催赶一天，群畜都必死了」——前队已停步喘息，请亲手点击掉队者或派牧人/放慢/停等！'
          : rescueStage === 'approach'
          ? '牧人正赶往照应掉队的成员与乳畜。'
          : rescueStage === 'return'
            ? '牧人正伴随掉队成员徐徐归队。'
            : canRescue
              ? '有孩童或乳畜掉队！可直接点选沙盘上的掉队者，或派牧人照应。'
              : this.lagging.size
                ? '前队可放慢或稍作停候，体恤孩童与乳畜的脚力。'
                : arrived
                  ? '前队已入疏割谷地，正等候后方牧群会合。'
                  : this.slowPace
                    ? '前队放慢步调，全队平稳行往疏割。'
                    : '照着群畜与孩童的脚力稳步前行。',
      waiting: '前队驻足守候，后方家眷与乳畜正缓步跟上。',
      esau_escort_choice: '岔路口，以扫提议留几个随从护送同行——雅各该如何回应？（创 33:15）',
      onward: '全队已重新会合，可继续往疏割前行。',
      ready_house: '家眷与牧群均已安抵疏割！先为自己盖造房屋（创 33:17）。',
      ready_booths: '房屋已立！再为群畜搭造草棚，因此那地方名叫疏割（创 33:17）。',
      done: '「雅各就往疏割去，在那里为自己盖造房屋，又为牲畜搭棚。」（创 33:17）',
    };

    const statuses = this.watched.map((u) => {
      const val = this.strain.get(u) ?? 0;
      const strainTier: StrainTier = val >= 68 ? '濒危' : val >= 30 ? '吃力' : '从容';
      const state: MemberState =
        this.phase === 'done' || this.atCamp(u)
          ? '已到营地'
          : this.lagging.has(u)
            ? '落后'
            : this.rejoined.has(u) || this.phase === 'onward'
              ? '已会合'
              : '跟随中';
      return {
        unitId: u.id,
        label: SUCCOTH_ROLES[u.succothRole!],
        state,
        strainTier,
        strainRatio: val / 100,
        isLagging: this.lagging.has(u),
      };
    });

    return {
      phase: this.phase,
      prompt: prompts[this.phase],
      statuses,
      arrived,
      total: this.members.length,
      canWait: this.phase === 'walking' && this.lagging.size > 0,
      canRescue,
      rescueStage,
      slowPace: this.slowPace,
      strainHalted: this.strainHalted,
      houseBuilt: this.houseBuilt,
      boothsBuilt: this.boothsBuilt,
      warningText: this.warningText,
      verse,
    };
  }

  public getMap() {
    return {
      choices: this.phase === 'choose' ? ROUTES : null,
      trail: this.phase === 'done' ? [] : this.trail,
      lagging: this.lagging,
      responding: this.responding,
      rescueLinks: this.getRescueLinks(),
      camp: this.camp,
      campRadius: CAMP_RADIUS,
      showCamp: this.lastLeg && this.phase !== 'done',
      houseBuilt: this.houseBuilt,
      boothsBuilt: this.boothsBuilt,
    };
  }

  public getFocus(): Point {
    let left = this.leader.x - this.leader.y;
    let right = left;
    let top = this.leader.x + this.leader.y;
    let bottom = top;
    for (const u of this.members) {
      left = Math.min(left, u.x - u.y);
      right = Math.max(right, u.x - u.y);
      top = Math.min(top, u.x + u.y);
      bottom = Math.max(bottom, u.x + u.y);
    }
    const centerX = (left + right) / 2 - 1.1;
    const centerY = (top + bottom) / 2;
    return { x: (centerY + centerX) / 2, y: (centerY - centerX) / 2 };
  }
}
