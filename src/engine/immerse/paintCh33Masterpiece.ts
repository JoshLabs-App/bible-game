/**
 * 《创世记》第 33 章（1–20 节）全画幅三维透视电影级连续渲染器
 */

import type { Ch33PlaybackFrame } from '../../data/immerseCh33Director';
import {
  enqueueEsau400Host,
  enqueueFiveGiftDroves,
  enqueueJacobThreeFamilyRanks,
  enqueueNursingCaravan,
} from './ch33CrowdAndFlocks';
import {
  createPerspectiveProjector,
  DepthDrawQueue,
  drawValleyBackdrop,
  ImmerseSpriteBank,
} from './immerseSpriteBank';

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / Math.max(0.0001, b - a));
  return t * t * (3 - 2 * t);
};

export class Ch33MasterpieceRenderer {
  private sprites = new ImmerseSpriteBank();
  private queue = new DepthDrawQueue();

  public render(canvas: HTMLCanvasElement, frame: Ch33PlaybackFrame, animTime: number): void {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const t = frame.timeSec;
    const v = frame.verse.verse;
    const vp = frame.verseProgress;

    // 镜头推拉：第 4 节兄弟相拥时平滑推近镜头（地面背景与人物同比放大，杜绝巨人贴图失真）
    const embraceZoomIn =
      v === 4 && vp >= 0.26
        ? smooth(0.26, 0.48, vp)
        : v === 5 && vp < 0.22
          ? 1 - smooth(0, 0.22, vp)
          : 0;
    const cameraZoom = 1.06 + embraceZoomIn * 0.38;
    const proj = createPerspectiveProjector(w, h, 1 + embraceZoomIn * 0.36);

    // 1. 晨昏天色与地形画布（破晓 -> 雅博暖晨 -> 正午牧场 -> 疏割暖阳 -> 示剑暮色星空）
    const isTwilight = v >= 20;
    const isLateAfternoon = v === 18 || v === 19;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    if (isTwilight) {
      sky.addColorStop(0, '#121b2c');
      sky.addColorStop(0.42, '#4a3f54');
      sky.addColorStop(1, '#2b241d');
    } else if (isLateAfternoon) {
      sky.addColorStop(0, '#273c54');
      sky.addColorStop(0.48, '#cc8e56');
      sky.addColorStop(1, '#4a3a2a');
    } else {
      sky.addColorStop(0, v <= 1 ? '#1e3148' : '#2d4b66');
      sky.addColorStop(0.48, '#d9a466');
      sky.addColorStop(1, '#52412f');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const panX =
      v <= 2 ? 0.62 :
      v <= 7 ? 0.56 :
      v <= 11 ? 0.48 :
      v <= 16 ? 0.34 + frame.movementProgress * 0.34 :
      v === 17 ? 0.38 :
      0.24;

    drawValleyBackdrop(
      ctx,
      this.sprites.getTerrain('jabbok'),
      w,
      h,
      panX,
      cameraZoom,
      0.45 - embraceZoomIn * 0.08,
      isTwilight ? 0.64 : 0.96
    );

    // 疏割草场（33:17）叠入柔和河东水草绿意
    if (v === 17) {
      ctx.save();
      const lush = ctx.createLinearGradient(0, h * 0.48, 0, h);
      lush.addColorStop(0, 'rgba(66, 98, 58, 0.16)');
      lush.addColorStop(1, 'rgba(54, 78, 44, 0.24)');
      ctx.fillStyle = lush;
      ctx.fillRect(0, h * 0.48, w, h * 0.52);
      ctx.restore();
    }

    // 暮色调光与初现星辰（33:20 示剑筑坛）
    if (isTwilight) {
      ctx.fillStyle = 'rgba(12, 18, 30, 0.42)';
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      for (let s = 0; s < 18; s++) {
        const sx = (((s * 149) % 970) / 970) * w;
        const sy = (((s * 83) % 280) / 280) * (h * 0.28);
        const tw = 0.3 + 0.45 * Math.sin(animTime * 2 + s);
        ctx.fillStyle = `rgba(252, 244, 218, ${tw * smooth(0.1, 0.7, vp)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s % 3 === 0 ? 1.5 : 1.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else {
      // 东方日出金辉
      const sunGlow = ctx.createRadialGradient(w * 0.84, h * 0.20, 8, w * 0.80, h * 0.24, w * 0.62);
      sunGlow.addColorStop(0, `rgba(255, 228, 162, ${v >= 4 && v <= 11 ? 0.34 : 0.20})`);
      sunGlow.addColorStop(1, 'rgba(255, 228, 162, 0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, w, h);
    }

    const q = this.queue;
    const walkCol = Math.floor(animTime * 5.6) % 6;

    // ==================== 第一幕：33:1–2 四百人压境与三列排阵 ====================
    if (v <= 2) {
      const marchIn = smooth(5.1, 14.8, t);
      const formation = smooth(15.2, 25.4, t);

      // 雅博河浅溪水带（横卧北侧山脚）
      ctx.save();
      const creekGrad = ctx.createLinearGradient(0, h * 0.50, 0, h * 0.535);
      creekGrad.addColorStop(0, 'rgba(96, 148, 178, 0)');
      creekGrad.addColorStop(0.5, 'rgba(116, 172, 202, 0.28)');
      creekGrad.addColorStop(1, 'rgba(96, 148, 178, 0)');
      ctx.fillStyle = creekGrad;
      ctx.fillRect(0, h * 0.50, w, h * 0.038);
      ctx.restore();

      // 东方山隘至平原：以扫身后的 400 人大队
      enqueueEsau400Host(ctx, this.sprites, proj, q, animTime, {
        marchIn,
        departSeir: 0,
      });

      // 以扫立于四百人阵列最前锋（面朝西方雅各 faceRight = false，真实身高 1.78m）
      if (marchIn > 0.05) {
        const esauWx = 0.725 + (1 - marchIn) * 0.12;
        const esauWy = 0.718;
        q.push(esauWy, () => {
          const moving = marchIn < 0.96;
          this.sprites.drawPerson(
            ctx,
            'esau',
            moving ? 2 : 0,
            moving ? walkCol : Math.floor(animTime * 2) % 6,
            esauWx * w,
            esauWy * h,
            proj.humanPx(esauWy, 1.78),
            false,
            Math.min(1, marchIn * 1.3)
          );
        });
      }

      // 西侧后方随营驮畜
      q.push(0.66, () => {
        this.sprites.drawLivestock(ctx, 'camel', w * 0.05, h * 0.66, proj.pxPerMeter(0.66), true, false, false, animTime, 2);
        this.sprites.drawLivestock(ctx, 'donkey', w * 0.09, h * 0.69, proj.pxPerMeter(0.69), true, false, false, animTime, 5);
      });

      // 雅各四母十一子一女排成三列纵深
      enqueueJacobThreeFamilyRanks(ctx, this.sprites, proj, q, animTime, {
        formation,
        bowingGroup: 'none',
        bowStepProgress: 0,
      });

      // 雅各：第 1 节后半转身向西分排儿女，第 2 节末转身向东站到队伍前侧
      const leadOut = smooth(22.2, 26.6, t);
      const jacobWx = 0.33 + leadOut * 0.085;
      const jacobWy = 0.730;
      const arranging = t >= 10.5 && t < 21.5;
      q.push(jacobWy, () => {
        const moving = leadOut > 0.04 && leadOut < 0.96;
        this.sprites.drawPerson(
          ctx,
          'patriarch',
          moving ? 2 : 0,
          moving ? walkCol : Math.floor(animTime * 2.2) % 6,
          jacobWx * w,
          jacobWy * h,
          proj.humanPx(jacobWy, 1.72),
          !arranging, // 分队时回身面向家眷(西)，排定后毅然面向以扫(东)
          1
        );
      });
    }

    // ==================== 第二幕：33:3–4 越众七次俯伏与飞奔相拥 ====================
    else if (v === 3 || v === 4) {
      const closeupFade = embraceZoomIn;

      // 远端守护的家眷与四百人在相拥推镜时轻柔退向画框两侧
      enqueueEsau400Host(ctx, this.sprites, proj, q, animTime, {
        marchIn: 1,
        departSeir: 0,
        offsetX: closeupFade * 0.14,
        alpha: 1 - closeupFade * 0.55,
      });

      enqueueJacobThreeFamilyRanks(ctx, this.sprites, proj, q, animTime, {
        formation: 1,
        bowingGroup: 'none',
        bowStepProgress: 0,
        offsetX: -closeupFade * 0.16,
        alpha: 1 - closeupFade * 0.55,
      });

      if (v === 3) {
        const cycleFloat = vp * 7;
        const bowIdx = Math.min(6, Math.floor(cycleFloat));
        const inCycle = cycleFloat - bowIdx;
        const walkFrac = clamp01(inCycle / 0.52);
        const progress = (bowIdx + walkFrac) / 7;
        const jacobWx = 0.415 + progress * 0.215;
        const jacobWy = 0.732;
        const isBowing = inCycle >= 0.52;

        // 沿途留下的微跛脚印与七处俯伏沙印
        q.push(0.728, () => {
          ctx.save();
          for (let k = 0; k <= bowIdx; k++) {
            const bx = (0.415 + ((k + 0.85) / 7) * 0.215) * w;
            if (bx <= jacobWx * w + 4) {
              ctx.fillStyle = 'rgba(54, 38, 22, 0.28)';
              ctx.beginPath();
              ctx.ellipse(bx, jacobWy * h + 2, 7, 2.3, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
        });

        q.push(jacobWy, () => {
          const jh = proj.humanPx(jacobWy, 1.72);
          if (isBowing) {
            // 头手严格朝右（东方哥哥以扫），体量 0.58 * jh 与站姿完全一致！
            this.sprites.drawJacobBow(ctx, jacobWx * w + 4, jacobWy * h, jh, true, 1);
          } else {
            const limpDip = Math.max(0, -Math.sin(animTime * 9.5)) * (jh * 0.045);
            this.sprites.drawPerson(ctx, 'patriarch', 2, walkCol, jacobWx * w, jacobWy * h + limpDip, jh, true, 1);
          }
        });

        const esauWy = 0.724;
        q.push(esauWy, () => {
          this.sprites.drawPerson(
            ctx,
            'esau',
            0,
            Math.floor(animTime * 2.1) % 6,
            0.725 * w,
            esauWy * h,
            proj.humanPx(esauWy, 1.78),
            false, // 面朝西方雅各
            1
          );
        });
      } else {
        // v === 4：前 28% 以扫脱离四百人飞奔向西迎接；后 72% 镜头平滑推近，两人相拥而泣
        if (vp < 0.28) {
          const runP = vp / 0.28;
          const runCol = Math.floor(animTime * 11.5) % 6;
          const esauWx = 0.725 - runP * 0.145;
          const meetWy = 0.732;

          // 飞奔扬起的沙尘微粒
          q.push(meetWy - 0.004, () => {
            ctx.save();
            for (let d = 0; d < 4; d++) {
              const dx = (esauWx + 0.02 + d * 0.018) * w;
              const dy = meetWy * h - 3 - d * 2;
              ctx.fillStyle = `rgba(214, 178, 132, ${0.34 * (1 - d * 0.22)})`;
              ctx.beginPath();
              ctx.arc(dx, dy, 4 + d * 2.5, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          });

          q.push(meetWy, () => {
            this.sprites.drawPerson(ctx, 'patriarch', 0, 1, 0.545 * w, meetWy * h, proj.humanPx(meetWy, 1.72), true, 1);
            this.sprites.drawPerson(ctx, 'esau', 2, runCol, esauWx * w, meetWy * h, proj.humanPx(meetWy, 1.78), false, 1);
          });
        } else {
          const embraceWy = 0.765;
          q.push(embraceWy, () => {
            // 按推镜后的真实地面比例尺绘制相拥（1.86m 含外框留白），彻底告别山谷巨人失真！
            const embraceH = proj.humanPx(embraceWy, 1.96);
            const glow = ctx.createRadialGradient(w * 0.52, embraceWy * h - embraceH * 0.5, 6, w * 0.52, embraceWy * h - embraceH * 0.5, embraceH * 1.1);
            glow.addColorStop(0, 'rgba(255, 228, 162, 0.30)');
            glow.addColorStop(1, 'rgba(255, 228, 162, 0)');
            ctx.fillStyle = glow;
            ctx.fillRect(w * 0.2, h * 0.3, w * 0.65, h * 0.55);

            this.sprites.drawStatic(ctx, 'embrace_hd', w * 0.52, embraceWy * h, embraceH, false, 1, true);
          });
        }
      }
    }

    // ==================== 第三幕：33:5–7 询问妇孺与三队依次上前向东下拜 ====================
    else if (v >= 5 && v <= 7) {
      enqueueEsau400Host(ctx, this.sprites, proj, q, animTime, {
        marchIn: 1,
        departSeir: 0,
        offsetX: 0.03,
      });

      const bowingGroup =
        v === 6 ? 'maids' :
        v === 7 && vp < 0.5 ? 'leah' :
        v === 7 ? 'rachel_joseph' :
        'none';
      const bowStepProgress =
        v === 6 ? vp :
        v === 7 && vp < 0.5 ? vp * 2 :
        v === 7 ? (vp - 0.5) * 2 :
        0;

      enqueueJacobThreeFamilyRanks(ctx, this.sprites, proj, q, animTime, {
        formation: 1,
        bowingGroup,
        bowStepProgress,
      });

      const meetWy = 0.728;
      q.push(meetWy, () => {
        const col = Math.floor(animTime * 1.9) % 6;
        // 雅各站在兄长身侧引见家眷，以扫面朝西方望向妇孺
        this.sprites.drawPerson(ctx, 'patriarch', 0, col, 0.565 * w, meetWy * h, proj.humanPx(meetWy, 1.72), true, 1);
        this.sprites.drawPerson(ctx, 'esau', 0, (col + 2) % 6, 0.635 * w, meetWy * h, proj.humanPx(meetWy, 1.78), false, 1);
      });
    }

    // ==================== 第四幕：33:8–11 五群 550 只（另有驼驹）礼物群群相离与归入兄营 ====================
    else if (v >= 8 && v <= 11) {
      const transfer = v === 11 ? smooth(0.30, 0.96, vp) : 0;

      // 远东侧以扫随从等候接应群畜
      enqueueEsau400Host(ctx, this.sprites, proj, q, animTime, {
        marchIn: 1,
        departSeir: 0,
        offsetX: 0.14,
      });

      // 中远景铺满草场的五群礼物（山羊、绵羊、母驼连驹、牛、驴，共 146 只分层个体 + 5 名仆人）
      enqueueFiveGiftDroves(ctx, this.sprites, proj, q, animTime, transfer);

      // 近景中央：雅各恳切求兄收下祝福（33:10-11），以扫由推辞转为悦纳
      const fgWy = 0.775;
      q.push(fgWy, () => {
        const col = Math.floor(animTime * 2.0) % 6;
        const imploreBow = v === 10 || (v === 11 && vp < 0.45) ? 0.18 + Math.sin(animTime * 2.4) * 0.06 : 0;
        this.sprites.drawPerson(
          ctx,
          'patriarch',
          0,
          col,
          0.45 * w,
          fgWy * h,
          proj.humanPx(fgWy, 1.72),
          true,
          1,
          imploreBow
        );
        this.sprites.drawPerson(
          ctx,
          'esau',
          0,
          (col + 2) % 6,
          0.55 * w,
          fgWy * h,
          proj.humanPx(fgWy, 1.78),
          false,
          1
        );
      });
    }

    // ==================== 第五幕：33:12–16 体恤幼童乳畜慢慢前行 & 四百人南返西珥 ====================
    else if (v >= 12 && v <= 16) {
      const pausedAtFork = v >= 15;
      const departSeir = v === 16 ? smooth(0.04, 0.96, vp) : 0;
      const driftWx = v <= 14 ? frame.movementProgress * 0.08 : 0.06;

      // 雅各自家浩大乳养牧群（108 只母羊小羊羔、母牛小牛犊、驮驼毛驴与牧人）
      enqueueNursingCaravan(ctx, this.sprites, proj, q, animTime, !pausedAtFork, driftWx);

      // 雅各家眷随牧群缓步前行（拉结牵着六岁约瑟）
      const slowCol = Math.floor(animTime * 3.8) % 6;
      const famRow = pausedAtFork ? 0 : 2;
      q.push(0.725, () => {
        this.sprites.drawPerson(ctx, 'matriarch', famRow, slowCol, (0.36 + driftWx) * w, 0.720 * h, proj.humanPx(0.720, 1.60), true, 1);
        this.sprites.drawPerson(ctx, 'child', famRow, (slowCol + 2) % 6, (0.39 + driftWx) * w, 0.730 * h, proj.humanPx(0.730, 1.24), true, 1);
        this.sprites.drawPerson(ctx, 'rachel', famRow, (slowCol + 1) % 6, (0.48 + driftWx) * w, 0.734 * h, proj.humanPx(0.734, 1.59), true, 1);
        this.sprites.drawPerson(ctx, 'joseph_child', famRow, (slowCol + 3) % 6, (0.51 + driftWx) * w, 0.742 * h, proj.humanPx(0.742, 1.04), true, 1);
      });

      // 雅各在岔道口与以扫话别、目送兄长南行
      q.push(0.738, () => {
        this.sprites.drawPerson(
          ctx,
          'patriarch',
          pausedAtFork ? 0 : 2,
          slowCol,
          (0.58 + driftWx) * w,
          0.738 * h,
          proj.humanPx(0.738, 1.72),
          true,
          1,
          v === 15 && vp > 0.55 ? 0.22 : 0
        );
      });

      // 以扫与四百人：12-15 在东侧引路/拟留护卫；第 16 节全队转身（Row 3 背影）向东南西珥山道远去！
      enqueueEsau400Host(ctx, this.sprites, proj, q, animTime, {
        marchIn: 1,
        departSeir,
        offsetX: 0.04,
      });

      const esauWx = 0.695 + departSeir * 0.19;
      const esauWy = 0.732 - departSeir * 0.065;
      q.push(esauWy, () => {
        const row = departSeir > 0.02 ? 3 : pausedAtFork ? 0 : 2;
        const col = Math.floor(animTime * (departSeir > 0.02 ? 5.6 : 3.8)) % 6;
        this.sprites.drawPerson(
          ctx,
          'esau',
          row,
          col,
          esauWx * w,
          esauWy * h,
          proj.humanPx(esauWy, 1.78),
          departSeir > 0.02 || !pausedAtFork, // 交谈时面向雅各(西)，起行回西珥时转身面向东南山道
          1 - departSeir * 0.42
        );
      });
    }

    // ==================== 第六幕 A：33:17 疏割盖造院落房屋与多座牲畜棚 ====================
    else if (v === 17) {
      const houseReveal = smooth(0.05, 0.38, vp);
      const boothsReveal = smooth(0.30, 0.82, vp);

      // 1) 雅各为自己盖造的泥砖院落房屋（真实比例 3.15 × 同景深人高，门洞与人高严丝合缝！）
      const houseWy = 0.685;
      q.push(houseWy, () => {
        const houseH = proj.humanPx(houseWy, 1.72) * 3.15;
        this.sprites.drawStatic(ctx, 'mudbrick_homestead', 0.24 * w, houseWy * h, houseH, false, houseReveal, true);
      });

      // 雅各与拉结、约瑟立于自家院门前（人高恰好齐门楣）
      q.push(0.715, () => {
        const col = Math.floor(animTime * 1.8) % 6;
        this.sprites.drawPerson(ctx, 'patriarch', 0, col, 0.365 * w, 0.715 * h, proj.humanPx(0.715, 1.72), true, 1);
        this.sprites.drawPerson(ctx, 'rachel', 0, (col + 2) % 6, 0.325 * w, 0.722 * h, proj.humanPx(0.722, 1.59), true, 1);
        this.sprites.drawPerson(ctx, 'joseph_child', 0, (col + 1) % 6, 0.345 * w, 0.730 * h, proj.humanPx(0.730, 1.04), true, 1);
      });

      // 2) 四座疏割牲畜棚（真实比例 1.68 × 人高）+ 数十只安卧棚下与周边的牛羊
      const boothSites = [
        { wx: 0.53, wy: 0.625, delay: 0.0 },
        { wx: 0.72, wy: 0.618, delay: 0.18 },
        { wx: 0.87, wy: 0.648, delay: 0.32 },
        { wx: 0.64, wy: 0.710, delay: 0.45 },
      ];
      boothSites.forEach((b, idx) => {
        const a = clamp01((boothsReveal - b.delay) / 0.45);
        if (a <= 0.02) return;
        q.push(b.wy, () => {
          const boothH = proj.humanPx(b.wy, 1.72) * 1.68;
          this.sprites.drawStatic(ctx, 'succoth_booth', b.wx * w, b.wy * h, boothH, idx % 2 === 1, a, true);
        });
        // 棚内与棚前休憩的牛羊群
        const ppm = proj.pxPerMeter(b.wy + 0.012);
        q.push(b.wy + 0.012, () => {
          if (idx % 2 === 0) {
            this.sprites.drawLivestock(ctx, 'cattle', (b.wx - 0.022) * w, (b.wy + 0.012) * h, ppm, true, false, false, animTime, idx * 3, 0.95, a);
            this.sprites.drawLivestock(ctx, 'cattle', (b.wx + 0.028) * w, (b.wy + 0.018) * h, ppm, false, false, false, animTime, idx * 3 + 1, 0.60, a);
          } else {
            for (let s = 0; s < 5; s++) {
              this.sprites.drawLivestock(
                ctx,
                'sheep',
                (b.wx - 0.04 + s * 0.021) * w,
                (b.wy + 0.010 + (s % 2) * 0.010) * h,
                ppm,
                s % 2 === 0,
                false,
                false,
                animTime,
                idx * 5 + s,
                s === 2 ? 0.55 : 0.94,
                a
              );
            }
          }
        });
      });

      // 草坡散牧羊群衬托疏割牧场丰盛
      for (let i = 0; i < 18; i++) {
        const sx = 0.44 + (i / 18) * 0.48;
        const sy = 0.555 + (i % 4) * 0.014;
        q.push(sy, () => {
          this.sprites.drawLivestock(ctx, i % 3 === 0 ? 'goat' : 'sheep', sx * w, sy * h, proj.pxPerMeter(sy), true, false, false, animTime, i, 0.92, 0.92);
        });
      }
    }

    // ==================== 第六幕 B：33:18 涉渡约旦河抵迦南示剑城东支帐 ====================
    else if (v === 18) {
      const wadeP = smooth(0.02, 0.62, vp);
      const campReveal = smooth(0.45, 0.92, vp);

      // 远景西侧高坡：迦南设防城邑示剑城（远山透视 + 薄雾，绝不画成贴脸玩具屋）
      q.push(0.495, () => {
        const cityH = proj.humanPx(0.51, 1.72) * 4.2;
        this.sprites.drawStatic(ctx, 'walled_city', 0.17 * w, 0.515 * h, cityH, false, 0.84, false);
      });

      // 东侧约旦河浅滩波光带
      ctx.save();
      const riverGrad = ctx.createLinearGradient(w * 0.72, 0, w * 0.98, 0);
      riverGrad.addColorStop(0, 'rgba(68, 134, 168, 0)');
      riverGrad.addColorStop(0.45, 'rgba(74, 144, 180, 0.46)');
      riverGrad.addColorStop(1, 'rgba(52, 112, 146, 0.32)');
      ctx.fillStyle = riverGrad;
      ctx.fillRect(w * 0.70, h * 0.52, w * 0.30, h * 0.28);
      ctx.restore();

      // 示剑城东（中央偏右开阔平地）支搭宗族多座帐棚群
      if (campReveal > 0.02) {
        const tents: Array<{ key: 'bedouin_tent' | 'nomad_tent_black'; wx: number; wy: number; flip: boolean }> = [
          { key: 'bedouin_tent', wx: 0.48, wy: 0.665, flip: false },
          { key: 'nomad_tent_black', wx: 0.64, wy: 0.642, flip: true },
          { key: 'nomad_tent_black', wx: 0.36, wy: 0.635, flip: false },
        ];
        for (const tn of tents) {
          q.push(tn.wy, () => {
            const tentH = proj.humanPx(tn.wy, 1.72) * 1.54;
            this.sprites.drawStatic(ctx, tn.key, tn.wx * w, tn.wy * h, tentH, tn.flip, campReveal, true);
          });
        }
      }

      // 雅各率家眷与牧群自东（右）涉水向西抵达示剑城东（面朝西 faceRight = false！）
      const leadWx = 0.80 - wadeP * 0.28;
      const moving = wadeP < 0.96;
      q.push(0.725, () => {
        this.sprites.drawPerson(ctx, 'patriarch', moving ? 2 : 0, walkCol, leadWx * w, 0.725 * h, proj.humanPx(0.725, 1.72), false, 1);
        this.sprites.drawPerson(ctx, 'rachel', moving ? 2 : 0, (walkCol + 2) % 6, (leadWx + 0.045) * w, 0.732 * h, proj.humanPx(0.732, 1.59), false, 1);
        this.sprites.drawPerson(ctx, 'joseph_child', moving ? 2 : 0, (walkCol + 3) % 6, (leadWx + 0.025) * w, 0.738 * h, proj.humanPx(0.738, 1.04), false, 1);
        this.sprites.drawPerson(ctx, 'matriarch', moving ? 2 : 0, (walkCol + 4) % 6, (leadWx + 0.085) * w, 0.720 * h, proj.humanPx(0.720, 1.60), false, 1);
      });

      for (let s = 0; s < 16; s++) {
        const swx = leadWx + 0.11 + (s / 16) * 0.22;
        const swy = 0.68 + (s % 4) * 0.018;
        if (swx > 1.02) continue;
        q.push(swy, () => {
          this.sprites.drawLivestock(ctx, s % 4 === 0 ? 'camel' : 'sheep', swx * w, swy * h, proj.pxPerMeter(swy), false, moving, false, animTime, s, 0.94, 1);
        });
      }
    }

    // ==================== 第六幕 C：33:19 示剑城门外手持天平称一百块银子买地 ====================
    else if (v === 19) {
      const silverP = smooth(0.10, 0.82, vp);

      // 左侧巍峨示剑城门双塔楼（真实比例 3.45 × 同景深人高）
      const gateWy = 0.665;
      q.push(gateWy, () => {
        const gateH = proj.humanPx(gateWy, 1.72) * 3.45;
        this.sprites.drawStatic(ctx, 'city_gatehouse', 0.19 * w, gateWy * h, gateH, false, 0.96, true);
      });

      // 东侧远端雅各已支搭的帐棚群
      q.push(0.625, () => {
        this.sprites.drawStatic(ctx, 'bedouin_tent', 0.83 * w, 0.625 * h, proj.humanPx(0.625, 1.72) * 1.52, true, 0.92, true);
        this.sprites.drawStatic(ctx, 'nomad_tent_black', 0.93 * w, 0.605 * h, proj.humanPx(0.605, 1.72) * 1.48, false, 0.85, true);
      });

      // 城门前立约双方：哈抹的子孙与手持青铜天平的迦南城邑长老（townsman.webp 原生手持天平面朝右！）
      const dealWy = 0.735;
      q.push(dealWy, () => {
        const hMan = proj.humanPx(dealWy, 1.72);
        // 示剑城门长老与手持天平称银官（面朝东侧雅各）
        this.sprites.drawPerson(ctx, 'clansman', 0, 1, 0.34 * w, (dealWy - 0.012) * h, proj.humanPx(dealWy - 0.012, 1.70), true, 0.95);
        this.sprites.drawStatic(ctx, 'townsman', 0.425 * w, dealWy * h, hMan * 0.98, false, 1, true);

        // 中央及腰高度的契约石案与四叠共 100 块古银锭（qesitah，独立圆润银锭包）
        const tableX = 0.508 * w;
        const tableBotY = (dealWy + 0.005) * h;
        const tableH = hMan * 0.32;
        const tableW = hMan * 0.58;
        this.sprites.drawShadow(ctx, tableX, tableBotY, tableW * 0.55, 0.25);
        ctx.save();
        ctx.fillStyle = '#6f5b44';
        ctx.fillRect(tableX - tableW * 0.45, tableBotY - tableH, tableW * 0.90, tableH);
        ctx.fillStyle = '#967d60';
        ctx.fillRect(tableX - tableW * 0.50, tableBotY - tableH - 4, tableW, 4.5);
        const stacks = Math.max(1, Math.round(silverP * 4));
        for (let st = 0; st < stacks; st++) {
          const sx = tableX - tableW * 0.30 + st * (tableW * 0.20);
          const sy = tableBotY - tableH - 6.5;
          ctx.fillStyle = '#e2e8f0';
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(sx, sy, 3.6, 2.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();

        // 雅各与随行仆人面朝西侧城门交付银价（faceRight = false！）
        this.sprites.drawPerson(ctx, 'patriarch', 0, Math.floor(animTime * 1.8) % 6, 0.59 * w, dealWy * h, hMan, false, 1);
        this.sprites.drawPerson(ctx, 'villager', 0, 2, 0.655 * w, (dealWy - 0.008) * h, proj.humanPx(dealWy - 0.008, 1.68), false, 0.96);
      });
    }

    // ==================== 第六幕 D：33:20 暮色示剑城东筑坛「伊利伊罗伊以色列」 ====================
    else {
      const altarBuild = smooth(0.05, 0.50, vp);
      const emberGlow = smooth(0.38, 0.92, vp);

      // 西侧远山上的示剑城暮色剪影
      q.push(0.495, () => {
        const cityH = proj.humanPx(0.505, 1.72) * 4.0;
        this.sprites.drawStatic(ctx, 'walled_city', 0.15 * w, 0.51 * h, cityH, false, 0.68, false);
      });

      // 城东帐棚营地与安歇羊群
      q.push(0.645, () => {
        this.sprites.drawStatic(ctx, 'bedouin_tent', 0.76 * w, 0.655 * h, proj.humanPx(0.655, 1.72) * 1.54, true, 0.94, true);
        this.sprites.drawStatic(ctx, 'nomad_tent_black', 0.89 * w, 0.630 * h, proj.humanPx(0.630, 1.72) * 1.48, false, 0.88, true);
      });
      for (let s = 0; s < 10; s++) {
        const sy = 0.605 + (s % 3) * 0.015;
        q.push(sy, () => {
          this.sprites.drawLivestock(ctx, 'sheep', (0.62 + s * 0.026) * w, sy * h, proj.pxPerMeter(sy), false, false, false, animTime, s, 0.9, 0.85);
        });
      }

      // 中央原石祭坛（真实及胸高度 0.86 × 人高）+ 暖红炭火与袅袅直上的轻烟
      const altarWy = 0.748;
      q.push(altarWy, () => {
        const hMan = proj.humanPx(altarWy, 1.72);
        const altarH = hMan * 0.88;
        const ax = 0.51 * w;
        const ay = altarWy * h;

        if (emberGlow > 0.02) {
          const g = ctx.createRadialGradient(ax, ay - altarH * 0.72, 3, ax, ay - altarH * 0.72, hMan * 1.45);
          g.addColorStop(0, `rgba(255, 176, 88, ${0.52 * emberGlow})`);
          g.addColorStop(0.45, `rgba(232, 124, 56, ${0.20 * emberGlow})`);
          g.addColorStop(1, 'rgba(232, 124, 56, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(ax - hMan * 1.6, ay - hMan * 2.0, hMan * 3.2, hMan * 2.4);

          // 暮色中笔直升起的馨香细烟
          ctx.save();
          for (let p = 0; p < 6; p++) {
            const rise = ((animTime * 0.22 + p / 6) % 1);
            const py = ay - altarH * 0.82 - rise * hMan * 1.25;
            const px = ax + Math.sin(animTime * 1.4 + p) * (3 + rise * 8);
            ctx.fillStyle = `rgba(236, 228, 214, ${(1 - rise) * 0.22 * emberGlow})`;
            ctx.beginPath();
            ctx.arc(px, py, 3 + rise * 9, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        this.sprites.drawStatic(ctx, 'stone_altar', ax, ay, altarH, false, Math.max(0.25, altarBuild), true);

        // 雅各立于坛前敬拜（面朝祭坛 faceRight = true），利亚、拉结与众子静立身后
        this.sprites.drawPerson(ctx, 'patriarch', 0, 0, 0.425 * w, (altarWy + 0.005) * h, hMan, true, 1, emberGlow * 0.16);
        this.sprites.drawPerson(ctx, 'rachel', 0, 1, 0.355 * w, (altarWy + 0.010) * h, proj.humanPx(altarWy + 0.01, 1.59), true, 0.96);
        this.sprites.drawPerson(ctx, 'joseph_child', 0, 2, 0.378 * w, (altarWy + 0.016) * h, proj.humanPx(altarWy + 0.016, 1.04), true, 0.96);
        this.sprites.drawPerson(ctx, 'matriarch', 0, 3, 0.312 * w, (altarWy - 0.004) * h, proj.humanPx(altarWy - 0.004, 1.60), true, 0.94);
        this.sprites.drawPerson(ctx, 'child', 0, 0, 0.285 * w, (altarWy + 0.006) * h, proj.humanPx(altarWy + 0.006, 1.32), true, 0.92);
      });
    }

    // 统一按地面 y 坐标由远及近绘制所有单位与建筑
    q.flush();

    // 顶部微遮罩与底部无缝过渡到叙事字幕台的渐变暗场（消除生硬切块感！）
    const topScrim = ctx.createLinearGradient(0, 0, 0, Math.min(96, h * 0.16));
    topScrim.addColorStop(0, 'rgba(8, 12, 18, 0.56)');
    topScrim.addColorStop(1, 'rgba(8, 12, 18, 0)');
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, w, Math.min(96, h * 0.16));

    const botScrim = ctx.createLinearGradient(0, h * 0.72, 0, h);
    botScrim.addColorStop(0, 'rgba(17, 25, 35, 0)');
    botScrim.addColorStop(1, 'rgba(17, 25, 35, 0.94)');
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
  }
}
