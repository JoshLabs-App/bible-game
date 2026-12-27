/**
 * 牧群与 Mover 登记簿：会动的东西只能经这里创建（章数据 movers / herds 声明 → 外壳 spawn），
 * 所以 QA 钩子 motion() 枚举登记簿就等于枚举了全部会动的东西，朝向检查不会漏。
 * 牧群来自第 13 章 HERD_LAYOUT 的做法：成员各自追随领头的 Mover，偏移 = 精灵像素，起步有错峰。
 */
import { facingFromWorldDelta } from '../../core/facing';
import { Mover, type MoverSpecies, type MoverView } from './mover';

export interface HerdMember { m: Mover; ox: number; oy: number; delay: number }

export class Herd {
  readonly members: HerdMember[] = [];
  /** 偏移换算（每个精灵像素对应多少世界单位）；null = 每帧按当前镜头换算（sprite / zoom）。模板可在运行中改。 */
  unit: number | null = null;
  constructor(readonly id: string, readonly leader: Mover) {}

  /** 每帧在 sense 之前调：成员追随领头者。偏移按精灵像素换成世界单位（随镜头缩放变化）。 */
  follow(dt: number, view: MoverView): void {
    const u = this.unit ?? view.sprite / Math.max(view.zoom, 1e-6);
    for (const h of this.members) {
      const sp = h.m.spec;
      h.m.follow(this.leader, h.ox * u, h.oy * u, h.delay, dt, (sp.natural * sp.bodyH * view.sprite * 1.3) / view.zoom);
    }
  }
}

export class MoverRegistry {
  private list: Mover[] = [];
  private herds: Herd[] = [];

  /** 唯一的创建入口；编号不得重复。 */
  spawn(id: string, species: MoverSpecies, x: number, y: number, seed = 0, facing?: number): Mover {
    if (this.list.some((m) => m.id === id)) throw new Error(`会动的东西编号重复：${id}`);
    const m = new Mover(id, species, x, y, seed);
    if (facing !== undefined) m.snap(x, y, facing);
    this.list.push(m);
    return m;
  }

  spawnHerd(id: string, leader: Mover, members: { species: MoverSpecies; ox: number; oy: number; delay: number; faceVec?: readonly [number, number] }[], view: MoverView, unit?: number): Herd {
    const herd = new Herd(id, leader);
    herd.unit = unit ?? null;
    const u = unit ?? view.sprite / Math.max(view.zoom, 1e-6);
    members.forEach((s, i) => {
      const m = this.spawn(`${id}-${s.species}-${i}`, s.species, leader.x + s.ox * u, leader.y + s.oy * u, i * 2.1 + 3, s.faceVec ? facingFromWorldDelta(s.faceVec[0], s.faceVec[1]) : undefined);
      herd.members.push({ m, ox: s.ox, oy: s.oy, delay: s.delay });
    });
    this.herds.push(herd);
    return herd;
  }

  all(): readonly Mover[] { return this.list; }
  get(id: string): Mover | undefined { return this.list.find((m) => m.id === id); }
  clear(): void { this.list = []; this.herds = []; }

  /** 每帧收尾：牧群追随，然后所有 Mover 由位置差分算速度、朝向、步态（dt 必须 > 0 才 sense）。 */
  step(dt: number, view: MoverView): void {
    for (const h of this.herds) h.follow(dt, view);
    if (dt <= 0) return;
    for (const m of this.list) m.sense(dt, view);
  }
}
