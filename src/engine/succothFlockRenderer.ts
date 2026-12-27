import { getAnimatedSheet, getHdSprite, resolveIsometricFacingBand } from '../assets/hdSprites';
import type { Unit } from '../types';
import { HALF_H } from './isometric';
import type { CameraState } from './isometric';

const CELL = 64;
const ATLAS_COLUMNS = 12;
export const SUCCOTH_FLOCK_CULL_MARGIN = 140;
const GRASS_FRAMES = [0, 1, 2, 1] as const;

const POSES = {
  sheepGrazeFront: 0,
  sheepGrazeBack: 3,
  sheepWalkFront: 6,
  sheepWalkBack: 8,
  cattleGraze: 10,
  cattleWalkFront: 12,
  cattleWalkBack: 14,
  cattleWalkNorth: 16,
  cattleWalkSouth: 17,
} as const;

interface FlockMember {
  x: number;
  y: number;
  size: number;
  phase: number;
  tempo: number;
  sinPhase: number;
  cosPhase: number;
  grazeLeft: boolean;
}

interface FlockDrawCommand {
  depth: number;
  draw(): void;
}

interface FlockFrame {
  ctx: CanvasRenderingContext2D;
  atlas: HTMLCanvasElement;
  x: number;
  y: number;
  zoom: number;
  width: number;
  height: number;
  time: number;
  walkMix: number;
  moving: boolean;
  cattle: boolean;
  back: boolean;
  left: boolean;
  vertical: boolean;
  travelX: number;
  travelY: number;
  spread: number;
  swaySin: number;
  swayCos: number;
  stride: number;
}

// Copy the existing frames once, including their horizontal reflections. The
// flock loop needs a single drawImage per animal, even when it turns around.
function buildFlockAtlas(): HTMLCanvasElement | null {
  const sheep = getAnimatedSheet('sheep');
  const cattle = getHdSprite('livestock_heading');
  const cattleGraze1 = getHdSprite('cattle_graze1');
  const cattleGraze2 = getHdSprite('cattle_graze2');
  const cattleWalk1 = getHdSprite('cattle_walk1');
  const cattleWalk2 = getHdSprite('cattle_walk2');
  if (!sheep || !cattle || !cattleGraze1 || !cattleGraze2 || !cattleWalk1 || !cattleWalk2) {
    return null;
  }

  const atlas = document.createElement('canvas');
  atlas.width = ATLAS_COLUMNS * CELL;
  atlas.height = Math.ceil((POSES.cattleWalkSouth + 1) * 2 / ATLAS_COLUMNS) * CELL;
  const ctx = atlas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingQuality = 'high';

  const copyPose = (pose: number, image: HTMLImageElement, col = 0, row = 0, sourceSize = image.naturalWidth) => {
    for (let flip = 0; flip < 2; flip++) {
      const tile = pose * 2 + flip;
      const left = (tile % ATLAS_COLUMNS) * CELL;
      const top = Math.floor(tile / ATLAS_COLUMNS) * CELL;
      ctx.save();
      ctx.translate(left + CELL * 0.5, top + CELL * 0.93);
      ctx.scale(1, 0.23);
      const shadow = ctx.createRadialGradient(0, 0, 1, 0, 0, CELL * 0.31);
      shadow.addColorStop(0, 'rgba(37, 27, 16, 0.27)');
      shadow.addColorStop(1, 'rgba(37, 27, 16, 0)');
      ctx.fillStyle = shadow;
      ctx.fillRect(-CELL * 0.32, -CELL * 0.32, CELL * 0.64, CELL * 0.64);
      ctx.restore();

      ctx.save();
      ctx.translate(left + (flip ? CELL : 0), top);
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(image, col * sourceSize, row * sourceSize, sourceSize, sourceSize, 0, 0, CELL, CELL);
      ctx.restore();
    }
  };

  const sheepCell = sheep.naturalWidth / 4;
  const cattleCell = cattle.naturalWidth / 4;
  for (let i = 0; i < 3; i++) {
    copyPose(POSES.sheepGrazeFront + i, sheep, i + 1, 0, sheepCell);
    copyPose(POSES.sheepGrazeBack + i, sheep, i + 1, 3, sheepCell);
  }
  for (let stride = 0; stride < 2; stride++) {
    // These sheep frames keep the hooves at ground level in both directions.
    const col = 1 + stride * 2;
    copyPose(POSES.sheepWalkFront + stride, sheep, col, 1, sheepCell);
    copyPose(POSES.sheepWalkBack + stride, sheep, col, 2, sheepCell);
    copyPose(POSES.cattleWalkBack + stride, cattle, stride, 0, cattleCell);
  }
  copyPose(POSES.cattleGraze, cattleGraze1);
  copyPose(POSES.cattleGraze + 1, cattleGraze2);
  copyPose(POSES.cattleWalkFront, cattleWalk1);
  copyPose(POSES.cattleWalkFront + 1, cattleWalk2);
  copyPose(POSES.cattleWalkNorth, cattle, 2, 0, cattleCell);
  copyPose(POSES.cattleWalkSouth, cattle, 3, 0, cattleCell);
  return atlas;
}

function makeMembers(unit: Unit, count: number, keepCenter: boolean): FlockMember[] {
  let seed = 2166136261;
  for (let i = 0; i < unit.id.length; i++) {
    seed = Math.imul(seed ^ unit.id.charCodeAt(i), 16777619);
  }
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const cattle = unit.animalSpecies === 'cattle';
  const baseSize = cattle ? 41 : 35;
  const makeMember = (x: number, y: number, size: number): FlockMember => {
    const phase = random() * Math.PI * 2;
    return {
      x, y, size, phase,
      tempo: 0.88 + random() * 0.24,
      sinPhase: Math.sin(phase),
      cosPhase: Math.cos(phase),
      grazeLeft: random() < 0.5,
    };
  };
  if (count === 1) {
    return [makeMember(0, 0, baseSize * (unit.succothJuvenile ? 0.64 : 1))];
  }

  const area = Math.sqrt(count / 62);
  const width = (72 + 26 * random()) * area;
  const depth = (33 + 12 * random()) * area;
  const rotation = (random() - 0.5) * 0.56;
  const sinRotation = Math.sin(rotation);
  const cosRotation = Math.cos(rotation);
  const edgeShape = random() * Math.PI * 2;
  const tails = [edgeShape + 0.2, edgeShape + 3.1];
  const fringeStart = count - Math.round(count * (0.065 + random() * 0.06));
  const members = keepCenter ? [makeMember(0, 0, baseSize * 1.16)] : [];
  for (let i = 0; i < count; i++) {
    if (keepCenter && i === 0) continue;
    const fringe = i >= fringeStart;
    // Pick among a few nearby candidates to break up straight lines without
    // letting several livestock occupy the same patch of ground.
    let x = 0;
    let y = 0;
    let best = -1;
    for (let candidate = 0; candidate < 8; candidate++) {
      const angle = fringe ? tails[i % 2] + (random() - 0.5) * 2.8 : random() * Math.PI * 2;
      const outline = 0.85 + 0.13 * Math.sin(angle * 3 + edgeShape) + 0.1 * Math.cos(angle * 2 - edgeShape);
      const radius = fringe ? 0.99 + random() * 0.22 : Math.sqrt(random()) * outline;
      const localX = Math.cos(angle) * radius * width;
      const localY = Math.sin(angle) * radius * depth;
      const px = Math.max(-108, Math.min(108, localX * cosRotation - localY * sinRotation));
      const py = Math.max(-42, Math.min(42, localX * sinRotation + localY * cosRotation));
      let spacing = Infinity;
      for (const member of members) {
        const dx = px - member.x;
        const dy = py - member.y;
        const clearance = keepCenter && member === members[0] ? 11 : 0;
        spacing = Math.min(spacing, Math.max(0, dx * dx + dy * dy * 1.5 - clearance * clearance));
      }
      spacing *= 0.78 + random() * 0.44;
      if (spacing <= best) continue;
      best = spacing;
      x = px;
      y = py;
    }
    members.push(makeMember(x, y, baseSize * (0.76 + random() * 0.39)));
  }
  return members.sort((a, b) => a.y - b.y);
}

class FlockBand implements FlockDrawCommand {
  public depth = 0;

  constructor(
    private readonly frame: FlockFrame,
    private readonly members: FlockMember[],
    private readonly offset: number,
  ) {}

  updateDepth(anchorDepth: number): void {
    this.depth = anchorDepth + this.offset / HALF_H;
  }

  draw(): void {
    const { ctx, atlas, x, y, zoom, width, height, walkMix, moving, cattle, back, left, vertical,
      travelX, travelY, spread, swaySin, swayCos, stride } = this.frame;
    for (const member of this.members) {
      const forward = (swaySin * member.cosPhase + swayCos * member.sinPhase) * (2.1 + walkMix * 3);
      const lateral = (swayCos * member.cosPhase - swaySin * member.sinPhase) * 2.7;
      const sx = x + (member.x * spread + forward * travelX - lateral * travelY) * zoom;
      const sy = y + (member.y / spread + forward * travelY + lateral * travelX) * zoom;
      const size = member.size * zoom;
      if (sx < -size || sx > width + size || sy < -size || sy > height + size) continue;

      const phase = Math.floor(stride * member.tempo + member.phase);
      let flip = moving ? left : member.grazeLeft;
      let pose: number;
      if (cattle) {
        if (moving && vertical) {
          pose = back ? POSES.cattleWalkNorth : POSES.cattleWalkSouth;
          flip = phase % 2 === 1;
        } else {
          pose = (moving ? (back ? POSES.cattleWalkBack : POSES.cattleWalkFront) : POSES.cattleGraze) + phase % 2;
        }
      } else {
        pose = moving
          ? (back ? POSES.sheepWalkBack : POSES.sheepWalkFront) + phase % 2
          : (back ? POSES.sheepGrazeBack : POSES.sheepGrazeFront) + GRASS_FRAMES[phase % GRASS_FRAMES.length];
      }
      const tile = pose * 2 + Number(flip);
      ctx.drawImage(
        atlas, (tile % ATLAS_COLUMNS) * CELL, Math.floor(tile / ATLAS_COLUMNS) * CELL, CELL, CELL,
        sx - size * 0.5, sy - size * 0.945, size, size,
      );
    }
  }
}

interface Flock {
  frame: FlockFrame;
  bands: FlockBand[];
}

export class SuccothFlockRenderer {
  private atlas: HTMLCanvasElement | null = null;
  private readonly flocks = new WeakMap<Unit, Flock>();

  append(
    ctx: CanvasRenderingContext2D,
    unit: Unit,
    sx: number,
    sy: number,
    cam: CameraState,
    time: number,
    drawList: FlockDrawCommand[],
  ): boolean {
    const youngStock = unit.succothJuvenile && (unit.kind === 'sheep' || unit.animalSpecies === 'cattle');
    const count = unit.succothFlock ?? Number(Boolean(youngStock));
    if (!count || unit.boarded) return false;
    const margin = SUCCOTH_FLOCK_CULL_MARGIN * cam.zoom;
    if (sx < -margin || sx > cam.viewportW + margin || sy < -margin || sy > cam.viewportH + margin) return true;
    const atlas = this.atlas ??= buildFlockAtlas();
    if (!atlas) return false;

    let flock = this.flocks.get(unit);
    if (!flock) {
      const frame: FlockFrame = {
        ctx, atlas, x: sx, y: sy, zoom: cam.zoom, width: cam.viewportW, height: cam.viewportH,
        time, walkMix: 0, moving: false, cattle: unit.animalSpecies === 'cattle', back: false,
        left: false, vertical: false, travelX: 1, travelY: 0, spread: 1, swaySin: 0, swayCos: 1, stride: 0,
      };
      // Preserve a small clearing around the labelled mother and her young.
      const members = makeMembers(unit, count, Boolean(unit.succothRole));
      const bands = [
        new FlockBand(frame, members.filter((u) => u.y < -10), -22),
        new FlockBand(frame, members.filter((u) => u.y >= -10 && u.y < 10), 0),
        new FlockBand(frame, members.filter((u) => u.y >= 10), 22),
      ];
      flock = { frame, bands };
      this.flocks.set(unit, flock);
    }

    const { frame } = flock;
    const heading = resolveIsometricFacingBand(unit.facing);
    const moving = (unit.startMoveDelay ?? 0) <= 0 && unit.path.length > 0;
    const gx = Math.cos(unit.facing);
    const gy = Math.sin(unit.facing);
    const dx = (gx - gy) * 2;
    const dy = gx + gy;
    const magnitude = Math.hypot(dx, dy);
    frame.ctx = ctx;
    frame.x = sx;
    frame.y = sy;
    frame.zoom = cam.zoom;
    frame.width = cam.viewportW;
    frame.height = cam.viewportH;
    frame.walkMix += (Number(moving) - frame.walkMix) * Math.min(1, Math.max(0, time - frame.time) * 3);
    frame.time = time;
    frame.moving = moving;
    frame.back = heading.band === 'back';
    frame.left = heading.flipX;
    frame.vertical = heading.vertical;
    frame.travelX = dx / magnitude;
    frame.travelY = dy / magnitude;
    frame.spread = 1 + Math.sin(time * 0.44 + unit.animTime) * 0.034 + frame.walkMix * 0.024;
    const sway = time * 0.71 + unit.animTime;
    frame.swaySin = Math.sin(sway);
    frame.swayCos = Math.cos(sway);
    frame.stride = time * (moving ? (frame.cattle ? 3.8 : 5.6) : 1.45);
    const anchorDepth = unit.x + unit.y + 0.84;
    for (const band of flock.bands) {
      band.updateDepth(anchorDepth);
      drawList.push(band);
    }
    return true;
  }
}
