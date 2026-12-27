import { BeatTransitionNarrative } from '../data/guidedCreationChapters';
import { SINAI_PROLOGUE_CLIPS, SinaiVoiceClip } from '../data/sinaiPrologueAudio';
import { GlobalAtlasView } from '../ui/globalAtlasView';
import { ONLY_CH33_MODE, actions, cam, rt, sound, world } from './runtimeContext';

export function initCinemaAndSinai(): void {
  let curtainInTimer: number | null = null;
  let curtainHoldTimer: number | null = null;
  let curtainOutTimer: number | null = null;
  let pendingCurtainMidSwap: (() => void) | null = null;
  let pendingCurtainAfterClose: (() => void) | null = null;
// ================= 三大纪元录音室配乐自动匹配 + Google Veo 3.1 圣迹异象与片头剧院 =================
function syncEraBgmTheme(): void {
  const ch = world.currentChapter;
  if (ch === 1 && world.guidedBeatIndex <= 2) {
    sound.setEraTheme('sinai');
  } else if (ch <= 4) {
    sound.setEraTheme('eden');
  } else {
    sound.setEraTheme('covenant');
  }
}

const veoCardEl = document.getElementById('veo-epiphany-card')!;
const veoVideoEl = document.getElementById('veo-epiphany-video') as HTMLVideoElement;
let veoHideTimer: number | null = null;
let lastVeoClipShown = '';

function hideVeoEpiphany(immediate = false): void {
  if (veoHideTimer !== null) {
    window.clearTimeout(veoHideTimer);
    veoHideTimer = null;
  }
  if (immediate) {
    veoCardEl.classList.remove('fading-out');
    veoCardEl.classList.add('hidden');
    try {
      veoVideoEl.pause();
    } catch {
      // ignore
    }
    return;
  }
  veoCardEl.classList.add('fading-out');
  veoHideTimer = window.setTimeout(() => {
    veoCardEl.classList.add('hidden');
    veoCardEl.classList.remove('fading-out');
    try {
      veoVideoEl.pause();
    } catch {
      // ignore
    }
  }, 460);
}

function playVeoEpiphany(clipUrl: string, tag: string, caption: string, force = false): void {
  if (!force && lastVeoClipShown === `${world.currentChapter}:${world.guidedBeatIndex}:${clipUrl}`) {
    return;
  }
  lastVeoClipShown = `${world.currentChapter}:${world.guidedBeatIndex}:${clipUrl}`;
  if (veoHideTimer !== null) {
    window.clearTimeout(veoHideTimer);
    veoHideTimer = null;
  }
  document.getElementById('veo-epiphany-tag')!.textContent = tag;
  document.getElementById('veo-epiphany-caption')!.textContent = caption;
  veoCardEl.classList.remove('hidden', 'fading-out');
  veoVideoEl.muted = true;
  veoVideoEl.src = clipUrl;
  veoVideoEl.currentTime = 0;
  veoVideoEl.onended = () => {
    veoHideTimer = window.setTimeout(() => hideVeoEpiphany(false), 950);
  };
  veoVideoEl.onerror = () => {
    hideVeoEpiphany(true);
  };
  veoVideoEl.play().catch(() => {
    hideVeoEpiphany(true);
  });
}

document.getElementById('btn-close-veo-epiphany')!.addEventListener('click', (e) => {
  e.stopPropagation();
  hideVeoEpiphany(true);
});

const introModalEl = document.getElementById('intro-cinema-modal')!;
const introVideoEl = document.getElementById('intro-cinema-video') as HTMLVideoElement;
const introUnmuteBtn = document.getElementById('btn-unmute-intro')!;

function isIntroCinemaOpen(): boolean {
  return !introModalEl.classList.contains('hidden');
}

function closeIntroCinema(): void {
  if (!isIntroCinemaOpen()) return;
  introModalEl.classList.add('hidden');
  introUnmuteBtn.classList.add('hidden');
  try {
    introVideoEl.pause();
  } catch {
    // ignore
  }
  try {
    localStorage.setItem('genesis_intro_seen_v3', '1');
  } catch {
    // ignore
  }
  sound.setCinemaPlaying(false);
  sound.unlock();
  syncEraBgmTheme();
}

function openIntroCinema(withSoundPreferred: boolean): void {
  if (ONLY_CH33_MODE) return;
  hideVeoEpiphany(true);
  stopSinaiVoice();
  rt.narration!.pause(false);
  sound.setCinemaPlaying(true);
  introModalEl.classList.remove('hidden');
  introVideoEl.currentTime = 0;
  introVideoEl.muted = !withSoundPreferred;
  introUnmuteBtn.classList.toggle('hidden', withSoundPreferred);

  introVideoEl.onended = () => {
    closeIntroCinema();
  };
  introVideoEl.onerror = () => {
    closeIntroCinema();
  };

  const p = introVideoEl.play();
  if (p && typeof p.catch === 'function') {
    p.catch(() => {
      introVideoEl.muted = true;
      introUnmuteBtn.classList.remove('hidden');
      introVideoEl.play().catch(() => {});
    });
  }
}

document.getElementById('btn-watch-intro')!.addEventListener('click', () => {
  openIntroCinema(true);
});
document.getElementById('btn-skip-intro-cinema')!.addEventListener('click', () => {
  closeIntroCinema();
});
document.getElementById('btn-enter-from-intro')!.addEventListener('click', () => {
  closeIntroCinema();
});

function skipDirectlyToChapter33(): void {
  sound.unlock();
  hideVeoEpiphany(true);
  closeIntroCinema();
  rt.globalAtlas!.close();
  actions.closeSteleHubModal();
  actions.closeRevelationCardModal(false);
  actions.closeMobileScrollSheet();
  document.getElementById('chapters-modal')?.classList.add('hidden');
  document.getElementById('choice-modal')?.classList.add('hidden');
  document.getElementById('chapter-review-modal')?.classList.add('hidden');
  document.getElementById('finale-modal')?.classList.add('hidden');

  // 若第 33 章此前已跑完停在末幕，跳过直达时若已在 33 章则重置到第 1 幕便于重新体验；若从外章跳入则直接进入第 33 章！
  if (world.currentChapter === 33 && world.areAllCurrentBeatTasksDone() && world.guidedBeatIndex >= 2) {
    world.resetGuidedChapterProgress(33);
    world.guidedBeatIndex = 0;
  }
  actions.switchChapter(33, 1, false);
}

document.getElementById('btn-intro-jump-ch33')?.addEventListener('click', skipDirectlyToChapter33);
document.getElementById('btn-footer-jump-ch33')?.addEventListener('click', skipDirectlyToChapter33);
document.getElementById('btn-quick-ch33')?.addEventListener('click', skipDirectlyToChapter33);
document.getElementById('btn-dir-jump-ch33')?.addEventListener('click', skipDirectlyToChapter33);
introModalEl.addEventListener('click', (e) => {
  if (e.target === introModalEl) {
    closeIntroCinema();
  }
});
introUnmuteBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  introVideoEl.muted = false;
  introVideoEl.volume = 0.92;
  introUnmuteBtn.classList.add('hidden');
  introVideoEl.play().catch(() => {});
});


// ================= 西奈山序幕四段剧情语音播放器 =================
const sinaiAudio = new Audio();
sinaiAudio.preload = 'auto';
let sinaiPlayToken = 0;
let sinaiFallbackTimer: number | null = null;
let sinaiPendingEndFn: (() => void) | null = null;

function stopSinaiVoice(): void {
  sinaiPlayToken++;
  rt.isSinaiVoicePlaying = false;
  sinaiPendingEndFn = null;
  if (sinaiFallbackTimer !== null) {
    window.clearTimeout(sinaiFallbackTimer);
    sinaiFallbackTimer = null;
  }
  sinaiAudio.onended = null;
  sinaiAudio.ontimeupdate = null;
  sinaiAudio.onerror = null;
  try {
    sinaiAudio.pause();
  } catch {
    // ignore
  }
  sound.setDucking(false);
  document.getElementById('btn-skip-sinai-voice')?.classList.add('hidden');
}

function playSinaiVoiceClip(
  clipId: SinaiVoiceClip['id'],
  onComplete?: () => void,
  onMidTime?: (curSec: number) => void
): void {
  stopSinaiVoice();
  rt.narration!.pause(false);

  const clip = SINAI_PROLOGUE_CLIPS[clipId];
  const token = ++sinaiPlayToken;
  rt.isSinaiVoicePlaying = true;
  world.sinaiSpeaker = clip.speaker;
  world.sinaiSubtitle = clip.subtitle;
  sound.setDucking(true);
  document.getElementById('btn-skip-sinai-voice')?.classList.remove('hidden');
  actions.refreshUnifiedHud();

  const finishOnce = () => {
    if (token !== sinaiPlayToken) return;
    rt.isSinaiVoicePlaying = false;
    sinaiPendingEndFn = null;
    if (sinaiFallbackTimer !== null) {
      window.clearTimeout(sinaiFallbackTimer);
      sinaiFallbackTimer = null;
    }
    sound.setDucking(false);
    document.getElementById('btn-skip-sinai-voice')?.classList.add('hidden');
    actions.refreshUnifiedHud();
    if (onComplete) onComplete();
  };

  sinaiPendingEndFn = finishOnce;
  sinaiAudio.src = clip.dataUri;
  sinaiAudio.currentTime = 0;

  sinaiAudio.ontimeupdate = () => {
    if (token !== sinaiPlayToken) return;
    const cur = sinaiAudio.currentTime || 0;
    const dur = clip.duration || 16;
    const ratio = Math.min(100, Math.max(0, (cur / dur) * 100));
    document.getElementById('audio-progress-fill')!.style.width = `${ratio.toFixed(1)}%`;
    document.getElementById('val-audio-time')!.textContent = `${actions.formatSec(cur)} / ${actions.formatSec(dur)}`;
    if (onMidTime) onMidTime(cur);
  };

  sinaiAudio.onended = () => finishOnce();
  sinaiAudio.onerror = () => finishOnce();

  const playPromise = sinaiAudio.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => {
      // 若浏览器静音策略拦截播放，按自然阅读时长兜底推进，绝不卡死剧情
      if (token !== sinaiPlayToken) return;
      if (onMidTime) {
        window.setTimeout(() => {
          if (token === sinaiPlayToken) onMidTime(8.0);
        }, 2200);
      }
      sinaiFallbackTimer = window.setTimeout(() => finishOnce(), 4800);
    });
  }
}

document.getElementById('btn-skip-sinai-voice')!.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.unlock();
  if (sinaiPendingEndFn) {
    if (
      world.sinaiPhase === 'summit_dialogue' &&
      world.sinaiSpeaker.includes('差遣') &&
      !rt.sinaiRisingFireFired
    ) {
      rt.sinaiRisingFireFired = true;
      world.spawnRisingSinaiGuideFire();
    }
    const fn = sinaiPendingEndFn;
    stopSinaiVoice();
    fn();
  }
});

const globalAtlasModal = document.getElementById('global-atlas-modal')!;
rt.globalAtlas = new GlobalAtlasView(
  globalAtlasModal,
  () => {
    if (cam.zoom < 0.55) cam.zoom = 0.88;
  },
  (targetCh) => {
    sound.unlock();
    actions.switchChapter(targetCh, 1, false);
  }
);

function clearGuidedTransitionTimer(): void {
  if (rt.guidedTransitionTimer !== null) {
    window.clearTimeout(rt.guidedTransitionTimer);
    rt.guidedTransitionTimer = null;
  }
}

function cancelNarrativeCurtain(): void {
  if (curtainInTimer !== null) {
    window.clearTimeout(curtainInTimer);
    curtainInTimer = null;
  }
  if (curtainHoldTimer !== null) {
    window.clearTimeout(curtainHoldTimer);
    curtainHoldTimer = null;
  }
  if (curtainOutTimer !== null) {
    window.clearTimeout(curtainOutTimer);
    curtainOutTimer = null;
  }
  pendingCurtainMidSwap = null;
  pendingCurtainAfterClose = null;
  rt.isCurtainActive = false;
  const el = document.getElementById('narrative-curtain');
  if (el) {
    el.classList.remove('visible');
    el.classList.add('hidden');
  }
}

/**
 * 丝滑承上启下叙事转场帷幕：
 * 先以 0.76s 柔光渐暗浮现「有晚上，有早晨……」圣经叙事桥段，在帷幕全遮挡瞬间无感切换底层场景与镜头，
 * 静候品读（或点击任意处 / 按空格立即轻柔揭幕），彻底告别生硬跳切！
 */
function playNarrativeCurtain(
  meta: BeatTransitionNarrative | undefined,
  onMidpointSwap: () => void,
  holdMs = 2700,
  onAfterClose?: () => void
): void {
  if (!meta) {
    onMidpointSwap();
    if (onAfterClose) onAfterClose();
    return;
  }

  cancelNarrativeCurtain();
  rt.isCurtainActive = true;
  pendingCurtainMidSwap = onMidpointSwap;
  pendingCurtainAfterClose = onAfterClose || null;

  const curtainEl = document.getElementById('narrative-curtain')!;
  document.getElementById('nc-eyebrow')!.textContent = meta.eyebrow;
  document.getElementById('nc-title')!.textContent = meta.headline;
  document.getElementById('nc-bridge')!.textContent = meta.bridge;

  curtainEl.classList.remove('hidden');
  void curtainEl.offsetWidth;
  curtainEl.classList.add('visible');

  curtainInTimer = window.setTimeout(() => {
    curtainInTimer = null;
    if (pendingCurtainMidSwap) {
      const fn = pendingCurtainMidSwap;
      pendingCurtainMidSwap = null;
      fn();
    }
    curtainHoldTimer = window.setTimeout(() => {
      dismissNarrativeCurtainSmoothly();
    }, holdMs);
  }, 760);
}

function dismissNarrativeCurtainSmoothly(): void {
  if (!rt.isCurtainActive) return;
  if (curtainInTimer !== null) {
    window.clearTimeout(curtainInTimer);
    curtainInTimer = null;
  }
  if (curtainHoldTimer !== null) {
    window.clearTimeout(curtainHoldTimer);
    curtainHoldTimer = null;
  }
  // 若玩家在渐入途中提前点击跳过，确保底层场景切换依然执行
  if (pendingCurtainMidSwap) {
    const fn = pendingCurtainMidSwap;
    pendingCurtainMidSwap = null;
    fn();
  }

  const curtainEl = document.getElementById('narrative-curtain')!;
  curtainEl.classList.remove('visible');
  rt.isCurtainActive = false;

  const afterFn = pendingCurtainAfterClose;
  pendingCurtainAfterClose = null;

  if (curtainOutTimer !== null) window.clearTimeout(curtainOutTimer);
  curtainOutTimer = window.setTimeout(() => {
    curtainOutTimer = null;
    curtainEl.classList.add('hidden');
    if (afterFn) afterFn();
  }, 780);
}

document.getElementById('narrative-curtain')!.addEventListener('click', () => {
  sound.unlock();
  if (rt.isCurtainActive) {
    dismissNarrativeCurtainSmoothly();
  }
});


function skipCurrentSinaiClipIfAny(): void {
  if (sinaiPendingEndFn) {
    if (
      world.sinaiPhase === 'summit_dialogue' &&
      world.sinaiSpeaker.includes('差遣') &&
      !rt.sinaiRisingFireFired
    ) {
      rt.sinaiRisingFireFired = true;
      world.spawnRisingSinaiGuideFire();
    }
    const fn = sinaiPendingEndFn;
    stopSinaiVoice();
    fn();
  }
}
  actions.syncEraBgmTheme = syncEraBgmTheme;
  actions.hideVeoEpiphany = hideVeoEpiphany;
  actions.playVeoEpiphany = playVeoEpiphany;
  actions.isIntroCinemaOpen = isIntroCinemaOpen;
  actions.closeIntroCinema = closeIntroCinema;
  actions.openIntroCinema = openIntroCinema;
  actions.skipDirectlyToChapter33 = skipDirectlyToChapter33;
  actions.stopSinaiVoice = stopSinaiVoice;
  actions.playSinaiVoiceClip = playSinaiVoiceClip;
  actions.clearGuidedTransitionTimer = clearGuidedTransitionTimer;
  actions.cancelNarrativeCurtain = cancelNarrativeCurtain;
  actions.playNarrativeCurtain = playNarrativeCurtain;
  actions.dismissNarrativeCurtainSmoothly = dismissNarrativeCurtainSmoothly;
  actions.skipCurrentSinaiClipIfAny = skipCurrentSinaiClipIfAny;
}
