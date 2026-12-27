import { GENESIS_50_PLANS, GenesisChapterPlan } from '../data/genesis50ChaptersPlan';
import { GENESIS_CHAPTER_VERSES } from '../data/genesisScriptureData';
import { GENESIS_STORY_CONTENT } from '../data/genesisStoryContent';
import { GUIDED_CHAPTER_SCRIPTS } from '../data/guidedCreationChapters';
import { STELE_BY_ID } from '../data/steleQuests';
import { EraId, GLOBAL_ERAS, MIDDLE_EAST_SITES } from '../data/worldGeographyAndEras';
import {
  MAX_CONTINUOUS_ZOOM,
  MIN_CONTINUOUS_ZOOM,
  ONLY_CH33_MODE,
  StudyDimKey,
  actions,
  appEl,
  btnSound,
  cam,
  isMobileViewport,
  refreshSoundIcons,
  renderer,
  rt,
  sound,
  steleStore,
  world,
} from './runtimeContext';

export function initChaptersAndControls(): void {
// ================= 章节切换与全书目录 =================
function switchChapter(chapter: number, verse = 1, autoPlay = false, insideCurtain = false): void {
  const ch = ONLY_CH33_MODE ? 33 : Math.max(1, Math.min(50, Math.floor(chapter)));
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    if (ONLY_CH33_MODE) {
      url.searchParams.delete('ch');
    } else {
      url.searchParams.set('ch', String(ch));
    }
    history.replaceState(null, '', url);
  }
  actions.clearGuidedTransitionTimer();
  actions.stopSinaiVoice();
  rt.ch33Voice!.stop(true);
  rt.ch33FullReadActive = false;
  actions.hideCh33ScriptureCard(true);
  actions.closeRevelationCardModal(false);
  actions.closeMobileScrollSheet();
  if (!insideCurtain) {
    actions.cancelNarrativeCurtain();
  }
  document.getElementById('choice-modal')!.classList.add('hidden');
  document.getElementById('chapter-review-modal')!.classList.add('hidden');

  if (world.isGuidedChapter(ch)) {
    rt.narration!.pause(false);
    rt.narration!.preloadChapter(ch);
    const openingSuccothPlaytest = rt.startSuccothPlaytest && ch === 33;
    if (openingSuccothPlaytest) {
      // The shareable playtest must establish the isolated playtest state before
      // any normal chapter-entry path can load or write the user's chapter save.
      world.openSuccothPlaytest();
      rt.startSuccothPlaytest = false;
    } else {
      world.enterChapter(ch, verse, false);
    }
    const beat = world.getCurrentGuidedBeat()!;
    if (ch === 1 && world.guidedBeatIndex === 0) {
      rt.sinaiClip01Done = world.completedTaskIds.has('t_ch1_sinai_foot');
      rt.sinaiRisingFireFired = world.completedTaskIds.has('t_ch1_sinai_bush');
    }
    if (!openingSuccothPlaytest) {
      actions.focusCameraOnGrid(beat.focusGrid.gx, beat.focusGrid.gy, false, beat.cameraZoom);
    }
    actions.renderVerseListForChapter(ch);

    const unlockedMax = world.unlockedVerseMax[ch] ?? 0;
    if (beat.startVerse > 0 && unlockedMax >= beat.startVerse) {
      rt.narration!.loadBeatRange(
        ch,
        beat.startVerse,
        Math.min(unlockedMax, beat.endVerse),
        ch === 33 ? false : autoPlay
      );
    }
    actions.syncEraBgmTheme();
    if (ch === 2 && beat.id === 'ch2_b1_adam_eden') {
      actions.playVeoEpiphany('/video/veo_eden_paradise.mp4', '创 2:8–14 · 伊甸园', '有河从伊甸流出滋润园子 · 分为四道');
    }
    actions.refreshUnifiedHud();
    if (autoPlay && rt.autoAdvanceMode) {
      actions.dispatchNextIncompleteGuidedTask();
    }
    return;
  }

  world.enterChapter(ch, verse, false);
  actions.syncEraBgmTheme();
  if (ch >= 6 && ch <= 9) {
    actions.playVeoEpiphany('/video/veo_noah_ark.mp4', '洪水与方舟 · 圣迹异象', '歌斐木方舟 · 白鸽衔橄榄叶');
  } else {
    actions.hideVeoEpiphany(true);
  }
  const startSite = MIDDLE_EAST_SITES[world.activeSiteId] || MIDDLE_EAST_SITES.eden;
  actions.focusCameraOnGrid(startSite.gx, startSite.gy, false, 0.92);
  actions.renderVerseListForChapter(ch);
  rt.narration!.loadChapter(ch, verse, autoPlay);
  actions.refreshUnifiedHud();
}

function openChoiceModal(plan: GenesisChapterPlan): void {
  const cp = plan.checkpoint;
  if (cp.type !== 'choice' || !cp.choiceOptions) return;

  const modal = document.getElementById('choice-modal')!;
  document.getElementById('choice-ref')!.textContent = `创世记 第 ${plan.chapter} 章 · 圣经原典印证`;
  document.getElementById('choice-title')!.textContent = cp.actionTitle;
  document.getElementById('choice-quote')!.textContent = cp.choiceQuote || '';
  document.getElementById('choice-desc')!.textContent = cp.actionPrompt;

  const fb = document.getElementById('choice-feedback')!;
  fb.className = 'choice-feedback hidden';
  fb.textContent = '';

  const optsEl = document.getElementById('choice-options')!;
  optsEl.innerHTML = cp.choiceOptions
    .map(
      (opt, idx) => `
      <button class="choice-opt-btn" data-idx="${idx}">
        <strong>${opt.label}</strong>
        <span>${opt.sub}</span>
      </button>
    `
    )
    .join('');

  optsEl.querySelectorAll('.choice-opt-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number((btn as HTMLElement).dataset.idx);
      const chosen = cp.choiceOptions![idx];
      if (!chosen) return;

      fb.classList.remove('hidden', 'good', 'retry');
      fb.classList.add(chosen.isBiblical ? 'good' : 'retry');
      fb.textContent = chosen.feedback;

      if (chosen.isBiblical) {
        sound.playScriptureChime();
        window.setTimeout(() => {
          modal.classList.add('hidden');
          world.completeCurrentCheckpoint(`圣约印证达成：第 ${plan.chapter} 章`);
        }, 1150);
      } else {
        sound.playCommand();
      }
    });
  });

  modal.classList.remove('hidden');
}

function openChapterReview(chapter: number, opts?: { fromCompletion?: boolean }): void {
  const review = GUIDED_CHAPTER_SCRIPTS[chapter]?.review;
  if (!review) return;
  rt.narration!.pause(false);
  const fromCompletion = Boolean(opts?.fromCompletion);
  document.getElementById('review-eyebrow')!.textContent = fromCompletion
    ? `创世记 ${chapter} 章 · 圣言回顾`
    : `创世记 ${chapter} 章 · 自选温习`;
  document.getElementById('review-title')!.textContent = review.title;
  document.getElementById('review-sub')!.textContent = review.subtitle;
  const takeaways = document.getElementById('review-takeaways')!;
  takeaways.replaceChildren();
  review.fourDimTakeaways.forEach(item => {
    const card = document.createElement('div');
    card.className = 'takeaway-card';
    const badge = document.createElement('strong');
    badge.className = 'takeaway-badge';
    badge.textContent = item.badge;
    const text = document.createElement('p');
    text.textContent = item.text;
    card.append(badge, text);
    takeaways.append(card);
  });
  const questions = document.getElementById('review-questions')!;
  questions.replaceChildren();
  review.questions.forEach((question, questionIndex) => {
    const block = document.createElement('section');
    block.className = 'quiz-block';
    const title = document.createElement('h3');
    title.className = 'quiz-q-title';
    title.textContent = question.question;
    const options = document.createElement('div');
    options.className = 'quiz-opts-list';
    const feedback = document.createElement('p');
    feedback.className = 'quiz-q-hint';
    feedback.setAttribute('aria-live', 'polite');
    feedback.textContent = question.verseHint;
    const ordered = question.options.map((option, i) => ({ option, order: (i + chapter + questionIndex) % question.options.length })).sort((a, b) => a.order - b.order);
    ordered.forEach(({ option }) => {
      const button = document.createElement('button');
      button.className = 'quiz-opt-btn';
      button.textContent = option.label;
      button.addEventListener('click', () => {
        block.classList.toggle('solved', option.isCorrect);
        feedback.textContent = `${option.isCorrect ? '回答正确。' : '再对照经文想一想。'}${option.explanation}`;
      });
      options.append(button);
    });
    block.append(title, options, feedback);
    questions.append(block);
  });
  document.getElementById('review-progress-tip')!.textContent = fromCompletion
    ? ONLY_CH33_MODE
      ? '第 33 章已完成，可自选温习经文要点或重玩本章。'
      : `第 ${chapter} 章已完成，可自选温习经文要点或直接步入下一章。`
    : '温习随时可退出，不影响主线进度。';
  const close = document.getElementById('btn-finish-chapter-next') as HTMLButtonElement;
  close.disabled = false;
  if (fromCompletion && ONLY_CH33_MODE) {
    close.textContent = '重玩第 33 章 ›';
    close.onclick = () => {
      document.getElementById('chapter-review-modal')!.classList.add('hidden');
      world.completedChapters.delete(33);
      world.resetGuidedChapterProgress(33);
      switchChapter(33, 1, false);
    };
  } else if (fromCompletion && chapter < 50) {
    close.textContent = `完成第 ${chapter} 章 · 进入第 ${chapter + 1} 章 ›`;
    close.onclick = () => {
      document.getElementById('chapter-review-modal')!.classList.add('hidden');
      switchChapter(chapter + 1, 1, false);
    };
  } else {
    close.textContent = '返回本幕';
    close.onclick = () => document.getElementById('chapter-review-modal')!.classList.add('hidden');
  }
  document.getElementById('chapter-review-modal')!.classList.remove('hidden');
}

function openChaptersDirectory(): void {
  if (ONLY_CH33_MODE) return;
  const modal = document.getElementById('chapters-modal')!;
  const container = document.getElementById('chapters-era-sections')!;

  const erasOrder: EraId[] = ['era_primeval', 'era_abraham', 'era_isaac_jacob', 'era_joseph'];
  container.innerHTML = erasOrder
    .map((eid) => {
      const em = GLOBAL_ERAS[eid];
      const [startCh, endCh] = em.chapterRange;
      const cards: string[] = [];
      for (let c = startCh; c <= endCh; c++) {
        const p = GENESIS_50_PLANS[c];
        const vCount = GENESIS_CHAPTER_VERSES[c]?.length || 0;
        const isCur = c === world.currentChapter ? 'current' : '';
        const isDone = world.completedChapters.has(c) ? 'done' : '';
        const modeBadge = world.isGuidedChapter(c)
          ? `<span class="ch-done-tag">${GUIDED_CHAPTER_SCRIPTS[c].beats.length} 幕${isDone ? ' · 已完成' : ''}</span>`
          : isDone
            ? '<span class="ch-done-tag">已学成</span>'
            : '';
        cards.push(`
          <button class="ch-card-btn ${isCur} ${isDone}" data-ch="${c}">
            <div class="ch-card-top">
              <span>第 ${c} 章（${vCount} 节）</span>
              ${modeBadge}
            </div>
            <div class="ch-card-title">${p.title}</div>
            <div class="ch-card-time">${GENESIS_STORY_CONTENT[c].time}</div>
          </button>
        `);
      }
      return `
        <section class="era-section-block">
          <div class="era-sec-head">
            <h3>${em.name}（${em.chaptersLabel}）</h3>
            <span>${em.historicalRefLabel}</span>
          </div>
          <div class="chapter-cards-grid">${cards.join('')}</div>
        </section>
      `;
    })
    .join('');

  container.querySelectorAll('[data-ch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.unlock();
      const c = Number((btn as HTMLElement).dataset.ch);
      modal.classList.add('hidden');
      switchChapter(c, 1, !world.isGuidedChapter(c));
    });
  });

  modal.classList.remove('hidden');
}

// ================= 顶部与左侧卷轴按钮事件 =================
document.querySelectorAll('#guided-study-tabs .dim-tab-btn').forEach((tab) => {
  tab.addEventListener('click', () => {
    const dim = (tab as HTMLElement).dataset.studyDim as StudyDimKey | undefined;
    if (dim) {
      rt.activeStudyDim = dim;
      actions.refreshUnifiedHud();
    }
  });
});

document.getElementById('btn-close-review')!.addEventListener('click', () => {
  document.getElementById('chapter-review-modal')!.classList.add('hidden');
});

document.getElementById('btn-prev-chapter')!.addEventListener('click', () => {
  sound.unlock();
  if (world.currentChapter > 1) {
    const prev = world.currentChapter - 1;
    switchChapter(prev, 1, !world.isGuidedChapter(prev) && rt.narration!.getStatus() === 'playing');
  }
});

document.getElementById('btn-next-chapter')!.addEventListener('click', () => {
  sound.unlock();
  if (world.currentChapter < 50) {
    const next = world.currentChapter + 1;
    switchChapter(next, 1, !world.isGuidedChapter(next) && rt.narration!.getStatus() === 'playing');
  }
});

document.getElementById('btn-open-chapters')!.addEventListener('click', openChaptersDirectory);
document.getElementById('btn-chapter-grid')!.addEventListener('click', openChaptersDirectory);
document.getElementById('btn-progress-overview')!.addEventListener('click', openChaptersDirectory);
document.getElementById('btn-close-chapters')!.addEventListener('click', () => {
  document.getElementById('chapters-modal')!.classList.add('hidden');
});

document.getElementById('btn-restart-ch1')!.addEventListener('click', () => {
  sound.unlock();
  document.getElementById('chapters-modal')!.classList.add('hidden');
  rt.sinaiClip01Done = false;
  rt.sinaiRisingFireFired = false;
  world.resetGuidedChapterProgress(1);
  world.resetGuidedChapterProgress(2);
  world.resetGuidedChapterProgress(33);
  world.guidedBeatIndex = 0;
  switchChapter(1, 1, false);
});

// Google-Earth 丝滑无极缩放：不再弹出割裂弹窗，直接在主画布顺滑拉远成太空 3D 圆地球，或俯冲拉近回人物身旁！
function flyToZoomPreset(targetZ: number, centerHero = false): void {
  sound.unlock();
  rt.globalAtlas!.close();
  const clamped = Math.max(MIN_CONTINUOUS_ZOOM, Math.min(MAX_CONTINUOUS_ZOOM, targetZ));
  if (centerHero) {
    const hero =
      world.units.find((u) => u.kind === 'moses') ||
      world.units.find((u) => u.kind === 'patriarch') ||
      world.units[0];
    if (hero) {
      actions.focusCameraOnGrid(hero.x, hero.y, true, clamped);
      return;
    }
  }
  rt.smoothZoomGoal = clamped;
  rt.zoomCursorAnchor = null;
  if (clamped <= 0.008) {
    const neCenter = renderer.globe.getNearEastWorldCenter();
    rt.camTarget = { x: neCenter.wx, y: neCenter.wy, zoom: clamped };
  } else if (rt.camTarget) {
    rt.camTarget.zoom = clamped;
  }
}

const openGlobalMapForCurrentEra = () => {
  sound.unlock();
  rt.globalAtlas!.close();
  // 若当前已在太空圆地球视角，再次点击则丝滑俯冲回地面人物近景；否则从地面丝滑拉升至太空 3D 圆地球！
  if (renderer.globe.isGlobeInteractiveMode(cam.zoom)) {
    flyToZoomPreset(1.02, true);
  } else {
    flyToZoomPreset(0.0022, false);
  }
};
document.getElementById('btn-global-atlas')!.addEventListener('click', openGlobalMapForCurrentEra);
document.getElementById('btn-era-sync')!.addEventListener('click', openGlobalMapForCurrentEra);

const btnAutoMode = document.getElementById('btn-auto-mode')!;
btnAutoMode.addEventListener('click', () => {
  sound.unlock();
  rt.autoAdvanceMode = !rt.autoAdvanceMode;
  btnAutoMode.classList.toggle('active-mode', rt.autoAdvanceMode);
  btnAutoMode.textContent = rt.autoAdvanceMode ? '模式：自动连播' : '模式：互动勘探';

  if (rt.autoAdvanceMode) {
    if (world.isGuidedChapter()) {
      if (!actions.dispatchNextIncompleteGuidedTask()) {
        actions.advanceGuidedBeatOrReview();
      }
    } else if (rt.narration!.getStatus() === 'checkpoint_wait') {
      world.executeCheckpointAction(true);
      rt.narration!.resumeFromCheckpoint();
    } else if (rt.narration!.getStatus() === 'paused' || rt.narration!.getStatus() === 'idle') {
      rt.narration!.play();
    }
  }
});

btnSound.addEventListener('click', () => {
  sound.setEnabled(!sound.isEnabled());
  if (!sound.isEnabled()) rt.ch33Voice!.stop(true);
  refreshSoundIcons();
});

document.getElementById('btn-play-narration')!.addEventListener('click', () => {
  sound.unlock();
  if (world.isGuidedChapter()) {
    const ch = world.currentChapter;
    if (ch === 33) {
      if (rt.narration!.getStatus() === 'playing' || rt.narration!.getStatus() === 'loading') {
        rt.narration!.pause(false);
      } else {
        rt.ch33Voice!.stop(true);
        const totalV = (GENESIS_CHAPTER_VERSES[33] || []).length || 20;
        if (rt.ch33FullReadActive && rt.narration!.getStatus() === 'paused') {
          rt.narration!.play();
        } else {
          rt.ch33FullReadActive = true;
          const startV =
            world.currentVerse >= 1 && world.currentVerse < totalV ? world.currentVerse : 1;
          rt.narration!.loadBeatRange(33, startV, totalV, true, startV === 1);
        }
      }
      return;
    }

    const unlockedMax = world.unlockedVerseMax[ch] ?? 0;
    if (unlockedMax <= 0) {
      actions.dispatchNextIncompleteGuidedTask();
      return;
    }
    if (rt.narration!.getStatus() === 'playing' || rt.narration!.getStatus() === 'loading') {
      rt.narration!.pause(true);
      if (world.areAllCurrentBeatTasksDone()) {
        world.beatNarrationDone = true;
        actions.refreshUnifiedHud();
      }
    } else {
      const beat = world.getCurrentGuidedBeat();
      const sV = beat && beat.startVerse > 0 && beat.startVerse <= unlockedMax ? beat.startVerse : 1;
      const eV = beat && beat.endVerse > 0 ? Math.min(unlockedMax, beat.endVerse) : unlockedMax;
      rt.narration!.loadBeatRange(ch, sV, Math.max(sV, eV), true);
    }
    return;
  }

  if (rt.narration!.getStatus() === 'checkpoint_wait') {
    world.executeCheckpointAction(true);
    rt.narration!.resumeFromCheckpoint();
    return;
  }
  rt.narration!.togglePlay();
});

document.getElementById('btn-prev-verse')!.addEventListener('click', () => {
  sound.unlock();
  if (world.isGuidedChapter()) {
    const ch = world.currentChapter;
    if (ch === 33) {
      rt.ch33Voice!.stop(true);
      rt.ch33FullReadActive = true;
      const totalV = (GENESIS_CHAPTER_VERSES[33] || []).length || 20;
      const prevV = Math.max(1, Math.min(totalV, (world.currentVerse || 1) - 1));
      rt.narration!.loadBeatRange(33, prevV, totalV, true, prevV === 1);
      return;
    }
    const maxV = world.unlockedVerseMax[ch] ?? 0;
    if (maxV >= 1) {
      const prevV = Math.max(1, world.currentVerse - 1);
      rt.narration!.loadBeatRange(ch, prevV, prevV, true);
    }
    return;
  }
  rt.narration!.stepVerse(-1);
});

document.getElementById('btn-next-verse')!.addEventListener('click', () => {
  sound.unlock();
  if (world.isGuidedChapter()) {
    const ch = world.currentChapter;
    if (ch === 33) {
      rt.ch33Voice!.stop(true);
      rt.ch33FullReadActive = true;
      const totalV = (GENESIS_CHAPTER_VERSES[33] || []).length || 20;
      const nextV = Math.min(totalV, (world.currentVerse || 1) + 1);
      rt.narration!.loadBeatRange(33, nextV, totalV, true, false);
      return;
    }
    const maxV = world.unlockedVerseMax[ch] ?? 0;
    if (world.currentVerse < maxV) {
      const nextV = world.currentVerse + 1;
      rt.narration!.loadBeatRange(ch, nextV, maxV, true);
    } else {
      actions.dispatchNextIncompleteGuidedTask();
    }
    return;
  }
  rt.narration!.stepVerse(1);
});

document.getElementById('btn-rate')!.addEventListener('click', (e) => {
  const r = rt.narration!.cycleRate();
  (e.currentTarget as HTMLElement).textContent = `${r}x`;
});

document.getElementById('btn-voice-source')!.addEventListener('click', () => {
  sound.unlock();
  rt.narration!.toggleSourceMode();
});

document.getElementById('audio-progress-track')!.addEventListener('click', (ev) => {
  const rect = (ev.currentTarget as HTMLElement).getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
  const ch = world.currentChapter;
  const verses = GENESIS_CHAPTER_VERSES[ch] || [];
  if (verses.length === 0) return;

  if (ch === 33) {
    const totalV = verses.length || 20;
    const pick = Math.max(1, Math.min(totalV, Math.ceil(ratio * totalV)));
    sound.unlock();
    rt.ch33Voice!.stop(true);
    rt.ch33FullReadActive = true;
    rt.narration!.loadBeatRange(33, pick, totalV, true, pick === 1);
    return;
  }

  if (world.isGuidedChapter(ch)) {
    const maxV = world.unlockedVerseMax[ch] ?? 0;
    if (maxV <= 0) return;
    const pick = Math.max(1, Math.min(maxV, Math.ceil(ratio * maxV)));
    sound.unlock();
    rt.narration!.loadBeatRange(ch, pick, maxV, true);
    return;
  }

  const dur = rt.narration!.getEstimatedChapterDuration(ch);
  const targetSec = ratio * dur;
  let pick = verses[0].v;
  for (const v of verses) {
    if (v.s <= targetSec) pick = v.v;
  }
  sound.unlock();
  rt.narration!.jumpToVerse(pick, true);
});

document.getElementById('btn-toggle-dock')!.addEventListener('click', () => {
  if (world.currentChapter === 33) {
    actions.setCh33ScriptureDrawerOpen(false);
    return;
  }
  if (isMobileViewport()) {
    actions.closeMobileScrollSheet();
    return;
  }
  if (appEl.classList.contains('succoth-escort-active')) {
    appEl.classList.toggle('succoth-scripture-open');
    actions.refreshUnifiedHud();
    return;
  }
  document.getElementById('scripture-dock')!.classList.add('hidden');
  document.getElementById('compact-subtitle-bar')!.classList.remove('hidden');
  appEl.classList.add('dock-collapsed');
});

document.getElementById('btn-expand-dock')!.addEventListener('click', () => {
  if (isMobileViewport()) {
    actions.openMobileScrollSheet();
    return;
  }
  document.getElementById('compact-subtitle-bar')!.classList.add('hidden');
  document.getElementById('scripture-dock')!.classList.remove('hidden');
  appEl.classList.remove('dock-collapsed');
});

// 手机竖屏抽屉式摩西书卷与「启示羊皮卡片」事件绑定
document.getElementById('btn-mobile-scroll')!.addEventListener('click', () => {
  sound.unlock();
  if (appEl.classList.contains('mobile-scroll-open')) {
    actions.closeMobileScrollSheet();
  } else {
    actions.openMobileScrollSheet();
  }
});
document.getElementById('mobile-scroll-backdrop')!.addEventListener('click', () => {
  actions.closeMobileScrollSheet();
});
document.getElementById('live-vision-banner')!.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  if (target.closest('#btn-skip-sinai-voice')) return;
  if (isMobileViewport()) {
    sound.unlock();
    actions.openMobileScrollSheet();
  }
});

document.getElementById('btn-stele-hub')!.addEventListener('click', () => {
  sound.unlock();
  actions.openSteleHubModal('unanswered');
});
document.getElementById('btn-close-stele-hub')!.addEventListener('click', () => {
  actions.closeSteleHubModal();
});
document.getElementById('stele-hub-modal')!.addEventListener('click', (e) => {
  if (e.target === e.currentTarget) {
    actions.closeSteleHubModal();
  }
});
document.querySelectorAll('#stele-hub-tabs .stele-tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.unlock();
    const f = (btn as HTMLElement).dataset.steleFilter as 'unanswered' | 'current' | 'solved' | undefined;
    if (f) {
      rt.activeSteleHubFilter = f;
      actions.refreshSteleHubModal();
    }
  });
});
document.getElementById('btn-rev-open-hub')!.addEventListener('click', () => {
  sound.unlock();
  actions.openSteleHubModal('unanswered');
});

document.getElementById('btn-rev-card-close')!.addEventListener('click', () => {
  actions.closeRevelationCardModal(true);
});
document.getElementById('btn-rev-top-skip')!.addEventListener('click', () => {
  sound.unlock();
  actions.closeRevelationCardModal(true);
});
document.getElementById('btn-rev-card-dismiss')!.addEventListener('click', () => {
  sound.unlock();
  const nextUnanswered = steleStore
    .getUnansweredSteles()
    .find((s) => s.id !== rt.activeModalSteleId);
  if (nextUnanswered) {
    actions.openSteleCardModal(nextUnanswered.id);
    return;
  }
  actions.closeRevelationCardModal(true);
});
document.getElementById('revelation-card-modal')!.addEventListener('click', (e) => {
  if (e.target === e.currentTarget) {
    actions.closeRevelationCardModal(true);
  }
});
document.querySelectorAll('#rev-card-dim-tabs .rev-dim-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const dim = (btn as HTMLElement).dataset.revDim as StudyDimKey | undefined;
    if (dim) {
      rt.activeStudyDim = dim;
      actions.refreshRevelationCardContent();
    }
  });
});
document.getElementById('btn-rev-card-replay')!.addEventListener('click', () => {
  sound.unlock();
  const modalStele = rt.activeModalSteleId ? STELE_BY_ID[rt.activeModalSteleId] : actions.getCurrentSceneStele();
  if (modalStele && modalStele.chapter !== world.currentChapter) {
    actions.teleportToStele(modalStele);
  }
  const ch = world.currentChapter;
  if (world.isGuidedChapter(ch)) {
    const script = GUIDED_CHAPTER_SCRIPTS[ch];
    const bIdx = modalStele?.beatIndex ?? world.guidedBeatIndex;
    const beat = script?.beats[bIdx] || world.getCurrentGuidedBeat()!;
    if (beat.visualStage === 'sinai_prologue') {
      actions.playSinaiVoiceClip('sinai_04');
      return;
    }
    const sV = Math.max(1, beat.startVerse);
    const eV = Math.max(sV, beat.endVerse);
    rt.narration!.loadBeatRange(ch, sV, eV, true);
    return;
  }
  const cpV = world.getPlan(ch).checkpoint.afterVerse;
  rt.narration!.jumpToVerse(Math.max(1, cpV), true);
});
document.getElementById('btn-rev-card-continue')!.addEventListener('click', () => {
  sound.unlock();
  actions.closeRevelationCardModal(true);
});

document.getElementById('btn-focus-retinue')!.addEventListener('click', () => {
  const mosesOrHero =
    world.units.find((u) => u.kind === 'moses') ||
    world.units.find((u) => u.kind === 'patriarch') ||
    world.units[0];
  if (mosesOrHero) {
    actions.focusCameraOnGrid(mosesOrHero.x, mosesOrHero.y, true);
  }
});

document.getElementById('btn-finale-atlas')!.addEventListener('click', () => {
  document.getElementById('finale-modal')!.classList.add('hidden');
  openGlobalMapForCurrentEra();
});
document.getElementById('btn-finale-chapters')!.addEventListener('click', () => {
  document.getElementById('finale-modal')!.classList.add('hidden');
  openChaptersDirectory();
});
document.getElementById('btn-finale-close')!.addEventListener('click', () => {
  document.getElementById('finale-modal')!.classList.add('hidden');
});

  actions.switchChapter = switchChapter;
  actions.openChoiceModal = openChoiceModal;
  actions.openChapterReview = openChapterReview;
  actions.openChaptersDirectory = openChaptersDirectory;
  actions.flyToZoomPreset = flyToZoomPreset;
  actions.openGlobalMapForCurrentEra = openGlobalMapForCurrentEra;
}
