import { SINAI_3D_LANDMARKS } from '../assets/terrainPlates';
import { CH33_VOICE_CLIPS, Ch33VoicePlayer } from '../audio/ch33VoicePlayer';
import { NarrationPlayer } from '../audio/narrationPlayer';
import { GENESIS_50_PLANS } from '../data/genesis50ChaptersPlan';
import { GENESIS_CHAPTER_VERSES } from '../data/genesisScriptureData';
import { gridToWorld } from '../engine/isometric';
import {
  actions,
  appEl,
  cam,
  dawnLink,
  isMobileViewport,
  resetCh33ManualCameraOverride,
  rt,
  sound,
  world,
} from './runtimeContext';

export function initCameraAndVoice(): void {
function formatSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function showBanner(title: string, sub: string, durationMs = 3400): void {
  const el = document.getElementById('story-banner')!;
  document.getElementById('banner-title')!.textContent = title;
  document.getElementById('banner-sub')!.textContent = sub;
  el.classList.remove('hidden');
  if (rt.bannerTimer !== null) window.clearTimeout(rt.bannerTimer);
  rt.bannerTimer = window.setTimeout(() => {
    el.classList.add('hidden');
  }, durationMs);
}

function getGridCameraTarget(gx: number, gy: number, z: number, mobile: boolean) {
  const { wx, wy } = gridToWorld(gx + 0.5, gy + 0.5);
  const dockEl = document.getElementById('scripture-dock')!;
  const dockOpen =
    world.currentChapter === 33
      ? appEl.classList.contains('ch33-scripture-open')
      : world.hasSuccothEscort
        ? appEl.classList.contains('succoth-scripture-open')
        : !dockEl.classList.contains('hidden');
  const leftOffsetWorld = mobile || !dockOpen ? 0 : -148 / z;
  let vertBiasPx = mobile ? -8 : 18;
  if (world.creationStage === 'sinai_prologue') {
    vertBiasPx = mobile ? -24 : -18;
  } else if (world.hasSuccothEscort && mobile) {
    const overviewBias = Math.min(108, Math.max(0, (cam.viewportH - 480) * 0.295));
    const overview = Math.max(0, Math.min(1, (0.60 - z) / 0.20));
    vertBiasPx += (overviewBias - vertBiasPx) * overview * overview * (3 - 2 * overview);
  }
  // 第 33 章近景（zoom >= 1.35）安全区垂直偏置：桌面脚底落 48%–56%（目标 52%），手机竖屏常规近景落 40%–46%（目标 43%），
  // 相拥特写态手机底栏已收窄为单行透明字幕，脚底略下移至 ~54% 为头顶双人对话气泡留出充裕净空。
  if (world.currentChapter === 33 && z > 1.15) {
    const closeT = Math.max(0, Math.min(1, (z - 1.15) / 0.20));
    const smoothClose = closeT * closeT * (3 - 2 * closeT);
    const isEmbraceClose = world.ch33EmbraceSeqPhase === 'embracing';
    const closeBias = mobile
      ? isEmbraceClose
        ? -cam.viewportH * 0.04
        : cam.viewportH * 0.07
      : isEmbraceClose
        ? -cam.viewportH * 0.045
        : -cam.viewportH * 0.02;
    vertBiasPx += (closeBias - vertBiasPx) * smoothClose;
  }
  return { x: wx + leftOffsetWorld, y: wy + vertBiasPx / z };
}

function focusCameraOnGrid(
  gx: number,
  gy: number,
  smooth = true,
  targetZoom?: number,
  isContinuousFollow = false
): void {
  if (world.currentChapter === 33) {
    if (isContinuousFollow && rt.ch33ManualCameraOverride) return;
    if (!isContinuousFollow) {
      resetCh33ManualCameraOverride();
    }
  }
  const mobile = isMobileViewport();
  const baseZ = targetZoom ?? (cam.zoom < 0.04 ? 0.92 : cam.zoom);
  let z = baseZ;
  if (targetZoom !== undefined) {
    const escortHud = world.getSuccothEscortHud();
    const isEscortMarch = Boolean(
      escortHud &&
        escortHud.phase !== 'ready_house' &&
        escortHud.phase !== 'ready_booths' &&
        escortHud.phase !== 'done'
    );
    if (isEscortMarch) {
      const fitZ = (cam.viewportW - (mobile ? 56 : 172)) / 1660;
      z = mobile ? Math.max(0.68, Math.min(z, Math.max(0.68, fitZ))) : Math.min(z, Math.max(0.68, fitZ));
    } else if (mobile) {
      if (world.currentChapter === 33) {
        if (baseZ <= 0.72) {
          // 手机竖屏开场远景按视口宽度自适应，确保雅博渡口家眷与远端以扫四百人阵营完整同框
          const fitWideZ = (cam.viewportW - 36) / 920;
          z = Math.max(0.36, Math.min(baseZ, fitWideZ));
        } else if (baseZ <= 0.90) {
          // 铺开七拜长路全景时同步按宽适配，保证整条步点与以扫前沿清晰可见
          const fitRoadZ = (cam.viewportW - 36) / 560;
          z = Math.max(0.56, Math.min(baseZ, fitRoadZ));
        } else if (
          baseZ >= 1.48 &&
          world.guidedBeatIndex === 0 &&
          !world.completedTaskIds.has('t_ch33_arrange_family')
        ) {
          // 手机竖屏整队近景：略作宽度自适应（390px 下约 1.35x），保证左端拉结/后列与右端雅各完整入画
          const fitArrangeZ = (cam.viewportW - 28) / 268;
          z = Math.max(1.24, Math.min(baseZ * 0.97, fitArrangeZ));
        } else {
          z = Math.max(0.58, baseZ * 0.97);
        }
      } else {
        z = Math.max(0.52, baseZ * 0.94);
      }
    }
  }
  const target = getGridCameraTarget(gx, gy, z, mobile);
  if (smooth) {
    rt.camTarget = { ...target, zoom: targetZoom !== undefined || cam.zoom < 0.04 ? z : undefined };
    if (rt.camTarget.zoom !== undefined) {
      rt.smoothZoomGoal = rt.camTarget.zoom;
      rt.zoomCursorAnchor = null;
    }
  } else {
    if (targetZoom !== undefined) cam.zoom = z;
    rt.smoothZoomGoal = null;
    rt.zoomCursorAnchor = null;
    cam.x = target.x;
    cam.y = target.y;
    rt.camTarget = null;
  }
}

world.onFocusCameraToGrid = (gx, gy, smooth, zoom, isContinuousFollow) =>
  focusCameraOnGrid(gx, gy, smooth, zoom, isContinuousFollow);
world.onBannerToast = (t, s) => showBanner(t, s);


function syncAllVoiceDucking(): void {
  const narrationPlaying =
    rt.narration !== null &&
    (rt.narration.getStatus() === 'playing' || rt.narration.getStatus() === 'loading');
  sound.setDucking(rt.ch33VoiceDucked || narrationPlaying || rt.isSinaiVoicePlaying);
}

rt.ch33Voice = new Ch33VoicePlayer({
  isSoundEnabled: () => sound.isEnabled(),
  onDuckingChange: (ducked) => {
    rt.ch33VoiceDucked = ducked;
    syncAllVoiceDucking();
  },
  onBeforePlay: () => {
    if (
      rt.narration !== null &&
      (rt.narration.getStatus() === 'playing' || rt.narration.getStatus() === 'loading')
    ) {
      rt.narration!.pause(false);
    }
  },
  onNarratorSubtitle: (text) => {
    if (text) {
      actions.clearCh33DialogueStage(false);
    }
    if (rt.ch33NarratorSubtitle === text) return;
    rt.ch33NarratorSubtitle = text;
    if (world.currentChapter === 33) {
      actions.refreshCh33ShowcaseUi(true);
    }
  },
  onClipStart: (clipId) => {
    const meta = CH33_VOICE_CLIPS[clipId];
    if (meta?.kind === 'dialogue') {
      actions.showCh33DialogueClip(clipId);
    }
    world.handleCh33VoiceClipStarted(clipId);
  },
  onDialogueEnd: () => {
    actions.scheduleCh33DialogueFade(2600);
  },
  onStop: (immediate) => {
    actions.clearCh33DialogueStage(immediate);
  },
});

world.onCh33VoiceEvent = (clipId, opts) => {
  if (world.currentChapter !== 33) return;
  rt.ch33Voice!.play(clipId, opts);
};

world.onCh33VoiceStop = (immediate = false) => {
  rt.ch33Voice!.stop(immediate);
};

world.onCh33ScriptureCard = (cardId) => {
  if (world.currentChapter !== 33) return;
  actions.showCh33ScriptureCard(cardId);
};

world.isCh33VoiceClipActive = (clipId) => rt.ch33Voice!.isClipActive(clipId);

rt.narration = new NarrationPlayer({
  onVerseChange: (ch, v, item) => {
    world.currentChapter = ch;
    world.currentVerse = v;
    world.saveState();

    world.applyVerseChoreography(ch, v, true);
    actions.highlightActiveVerseInScroll(ch, v, item);
    actions.refreshUnifiedHud();
  },
  onStatusChange: (status, source) => {
    syncAllVoiceDucking();
    actions.refreshAudioPlayerButtons(status, source);
    actions.refreshUnifiedHud();
  },
  onTimeProgress: (cur, dur) => {
    const ratio = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;
    document.getElementById('audio-progress-fill')!.style.width = `${ratio.toFixed(1)}%`;
    document.getElementById('val-audio-time')!.textContent = `${formatSec(cur)} / ${formatSec(dur)}`;
  },
  shouldPauseAtCheckpoint: (ch, verse) => {
    if (world.isGuidedChapter(ch)) return false;
    const plan = world.getPlan(ch);
    if (verse !== plan.checkpoint.afterVerse || world.checkpointResolved) {
      return false;
    }
    return world.triggerChapterCheckpoint(rt.autoAdvanceMode);
  },
  onBeatRangeComplete: (ch, _startV, _endV) => {
    if (ch === 33) rt.ch33FullReadActive = false;
    if (!world.isGuidedChapter(ch)) return;
    const script = world.getGuidedScript(ch);
    const beat = world.getCurrentGuidedBeat();
    if (!script || !beat) return;

    // 主线 100% 畅通无阻：真人朗读完毕后浮现「进入下一幕」按钮，绝不强弹答题窗打断沉浸！
    actions.clearGuidedTransitionTimer();
    rt.guidedTransitionTimer = window.setTimeout(() => {
      if (world.areAllCurrentBeatTasksDone()) {
        world.beatNarrationDone = true;
      }
      actions.refreshUnifiedHud();

      if (world.areAllCurrentBeatTasksDone() && rt.autoAdvanceMode) {
        rt.guidedTransitionTimer = window.setTimeout(() => {
          actions.advanceGuidedBeatOrReview();
        }, 1450);
      }
    }, 850);
  },
  onChapterComplete: (ch) => {
    if (world.isGuidedChapter(ch)) {
      world.completedChapters.add(ch);
      world.saveState();
      actions.refreshUnifiedHud();
      return;
    }
    if (!world.checkpointResolved && rt.autoAdvanceMode) {
      world.completeCurrentCheckpoint();
    }
    world.completedChapters.add(ch);
    world.saveState();

    if (ch < 50) {
      const nextCh = ch + 1;
      showBanner(
        `第 ${ch} 章读经圆满 · 自动进入第 ${nextCh} 章`,
        GENESIS_50_PLANS[nextCh].title
      );
      actions.switchChapter(nextCh, 1, true);
    } else {
      actions.refreshUnifiedHud();
      document.getElementById('finale-modal')!.classList.remove('hidden');
    }
  },
});

let pausedForDawn = false;
function quietSandboxForDawn(): void {
  pausedForDawn = true;
  rt.narration!.pause();
  sound.setCinemaPlaying(true);
}
dawnLink?.addEventListener('click', quietSandboxForDawn);
dawnLink?.addEventListener('auxclick', (event) => {
  if (event.button === 1) quietSandboxForDawn();
});
function resumeSandboxAmbience(): void {
  if (document.hidden || !pausedForDawn) return;
  pausedForDawn = false;
  sound.setCinemaPlaying(false);
}
document.addEventListener('visibilitychange', resumeSandboxAmbience);
window.addEventListener('pageshow', resumeSandboxAmbience);


// ================= 西奈山山巅延时降火与四段剧情对白编排 =================
function triggerSinaiSummitFireIfReady(): void {
  if (world.currentChapter !== 1 || world.guidedBeatIndex !== 0) return;
  if (!world.completedTaskIds.has('t_ch1_sinai_foot') || !rt.sinaiClip01Done) return;
  if (world.sinaiFireTarget > 0) return;

  world.igniteSinaiSummitFire();
  actions.playVeoEpiphany('/video/veo_sinai_bush.mp4', '出埃及记 3:2–3 · 何烈山', '荆棘被火烧着 · 却没有烧毁', true);
  focusCameraOnGrid(
    SINAI_3D_LANDMARKS.cameraFocusSummit.gx,
    SINAI_3D_LANDMARKS.cameraFocusSummit.gy,
    true,
    0.96
  );
  showBanner(
    '看哪，荆棘被火烧着，却没有烧毁！',
    '耶和华的使者从荆棘里火焰中向摩西显现——现在可派摩西沿花岗岩山径上前观看这大异象！',
    3800
  );
  actions.refreshUnifiedHud();

  actions.playSinaiVoiceClip('sinai_02', () => {
    if (rt.autoAdvanceMode && world.currentChapter === 1 && world.guidedBeatIndex === 0) {
      world.dispatchMosesToTask('t_ch1_sinai_bush');
      actions.refreshUnifiedHud();
    }
  });
}

world.onTaskDispatched = (_ch, task) => {
  if (task.id === 't_ch1_sinai_foot' && world.sinaiPhase === 'unlit_foot') {
    world.sinaiPhase = 'foot_narrating';
    rt.sinaiClip01Done = false;
    actions.playSinaiVoiceClip('sinai_01', () => {
      rt.sinaiClip01Done = true;
      triggerSinaiSummitFireIfReady();
    });
  }
};

// ================= 第 1–2 章：摩西完成沙盘勘探动作时的实时刻录与朗读 =================
world.onTaskCompleted = (ch, task) => {
  actions.renderVerseListForChapter(ch);

  // 西奈山第 1 步：摩西牧羊抵达何烈山脚（若通过摇杆直接走到山脚而尚未播 sinai_01，在此补播并在播毕后降下山巅圣火）
  if (task.id === 't_ch1_sinai_foot') {
    if (world.sinaiPhase === 'unlit_foot') {
      world.sinaiPhase = 'foot_narrating';
      rt.sinaiClip01Done = false;
      actions.playSinaiVoiceClip('sinai_01', () => {
        rt.sinaiClip01Done = true;
        triggerSinaiSummitFireIfReady();
      });
    } else if (rt.sinaiClip01Done) {
      triggerSinaiSummitFireIfReady();
    }
    actions.refreshUnifiedHud();
    return;
  }

  // 西奈山第 2 步：摩西沿盘山石阶爬上何烈山巅，站在烧着却不毁坏的荆棘火前，聆听神呼召并引出《创世记》！
  if (task.id === 't_ch1_sinai_bush') {
    world.sinaiPhase = 'summit_dialogue';
    world.sinaiHolyGround = true;
    world.beatNarrationDone = false;
    rt.sinaiRisingFireFired = false;
    const moses = world.units.find((u) => u.kind === 'moses');
    if (moses) moses.name = '摩西（脱鞋侍立何烈圣地）';

    showBanner(
      '摩西脱鞋侍立于何烈山荆棘火焰前',
      '「摩西！摩西！当把你脚上的鞋脱下来，因为你所站之地是圣地。」',
      3800
    );
    actions.refreshUnifiedHud();

    actions.playSinaiVoiceClip('sinai_03', () => {
      if (world.currentChapter !== 1 || world.guidedBeatIndex !== 0) return;
      actions.clearGuidedTransitionTimer();
      rt.guidedTransitionTimer = window.setTimeout(() => {
        if (world.currentChapter !== 1 || world.guidedBeatIndex !== 0) return;
        actions.playSinaiVoiceClip(
          'sinai_04',
          () => {
            if (!rt.sinaiRisingFireFired) {
              rt.sinaiRisingFireFired = true;
              world.spawnRisingSinaiGuideFire();
            }
            world.sinaiPhase = 'prologue_done';
            world.beatNarrationDone = true;
            actions.refreshUnifiedHud();

            if (rt.autoAdvanceMode) {
              rt.guidedTransitionTimer = window.setTimeout(() => {
                actions.advanceGuidedBeatOrReview();
              }, 1400);
            }
          },
          (curSec) => {
            if (!rt.sinaiRisingFireFired && curSec >= 7.6) {
              rt.sinaiRisingFireFired = true;
              world.spawnRisingSinaiGuideFire();
            }
          }
        );
      }, 550);
    });
    return;
  }

  const [sV, eV] = task.unlockVerses;
  if (sV > 0 && eV >= sV) {
    if (ch !== 33) {
      rt.narration!.unlockAndPlayVerseRange(ch, sV, eV);
    }
    const vItem = GENESIS_CHAPTER_VERSES[ch]?.[sV - 1];
    actions.highlightActiveVerseInScroll(ch, sV, vItem);
  }

  actions.refreshUnifiedHud();

  // 自动连播模式下：等待当前节段朗读留白后再从容派遣前往本幕下一个任务点
  if (rt.autoAdvanceMode) {
    const nextTask = world.getNextIncompleteTask();
    if (nextTask) {
      const verseSpan = Math.max(1, eV - sV + 1);
      const calmDelayMs = Math.min(9500, 3800 + verseSpan * 2200);
      actions.clearGuidedTransitionTimer();
      rt.guidedTransitionTimer = window.setTimeout(() => {
        if (rt.autoAdvanceMode) {
          world.dispatchMosesToTask(nextTask.id);
        }
      }, calmDelayMs);
    }
  }
};

world.onCheckpointCompleted = (ch) => {
  actions.refreshUnifiedHud();
  actions.renderVerseListForChapter(world.currentChapter);
  actions.highlightActiveVerseInScroll(
    world.currentChapter,
    rt.narration!.getVerse(),
    GENESIS_CHAPTER_VERSES[world.currentChapter]?.[rt.narration!.getVerse() - 1]
  );
  if (ch === 10 || ch === 11) {
    showBanner(
      '已解锁【全球同期文明全图】！',
      '人类宗族从示拿分散全地——点击右上角按钮即可对照两河、埃及、黄河龙山/夏代等全球文明'
    );
  }
  if (rt.narration!.getStatus() === 'checkpoint_wait') {
    window.setTimeout(() => {
      rt.narration!.resumeFromCheckpoint();
    }, 450);
  }
};

world.onOpenChoiceModal = (plan) => actions.openChoiceModal(plan);

  actions.formatSec = formatSec;
  actions.showBanner = showBanner;
  actions.getGridCameraTarget = getGridCameraTarget;
  actions.focusCameraOnGrid = focusCameraOnGrid;
  actions.syncAllVoiceDucking = syncAllVoiceDucking;
  actions.triggerSinaiSummitFireIfReady = triggerSinaiSummitFireIfReady;
}
