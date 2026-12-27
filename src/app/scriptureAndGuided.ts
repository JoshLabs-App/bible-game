import { NarrationSourceMode, NarrationStatus } from '../audio/narrationPlayer';
import { GENESIS_50_PLANS } from '../data/genesis50ChaptersPlan';
import { GENESIS_CHAPTER_VERSES, GenesisVerseItem } from '../data/genesisScriptureData';
import { GENESIS_STORY_CONTENT } from '../data/genesisStoryContent';
import { BEAT_TRANSITION_NARRATIVES, GuidedBeat } from '../data/guidedCreationChapters';
import { getChapterChronology } from '../data/worldGeographyAndEras';
import { ICONS } from '../ui/icons';
import { actions, appEl, rt, sound, world } from './runtimeContext';

export function initScriptureAndGuided(): void {
function refreshAudioPlayerButtons(status: NarrationStatus, _source: NarrationSourceMode): void {
  const btn = document.getElementById('btn-play-narration')!;
  const iconEl = document.getElementById('icon-play-state')!;
  const lblEl = document.getElementById('label-play-state')!;
  const srcBtn = document.getElementById('btn-voice-source')!;

  btn.classList.remove('playing', 'checkpoint-wait');
  if (status === 'playing' || status === 'loading') {
    btn.classList.add('playing');
    iconEl.innerHTML = ICONS.pause;
    lblEl.textContent = status === 'loading' ? '缓冲中...' : '暂停朗读';
  } else if (status === 'checkpoint_wait') {
    btn.classList.add('checkpoint-wait');
    iconEl.innerHTML = ICONS.play;
    lblEl.textContent = '待下方互动';
  } else {
    iconEl.innerHTML = ICONS.play;
    lblEl.textContent = world.isGuidedChapter() ? '重听圣言' : '真人朗读';
  }

  srcBtn.textContent = rt.narration!.getActiveVoiceLabel();
}

function enterGuidedBeatAndSync(chapter: number, beatIndex: number, withBurst = false): void {
  actions.clearGuidedTransitionTimer();
  actions.stopSinaiVoice();
  rt.ch33Voice!.stop(true);
  rt.ch33FullReadActive = false;
  actions.hideCh33ScriptureCard(true);
  actions.closeRevelationCardModal(false);
  actions.closeMobileScrollSheet();
  appEl.classList.remove('ch33-scripture-open');
  world.setSuccothPausedByUi(false);
  rt.narration!.pause(false);
  const beat = world.enterGuidedBeat(chapter, beatIndex, false, withBurst);
  if (chapter === 1 && beatIndex === 0) {
    rt.sinaiClip01Done = world.completedTaskIds.has('t_ch1_sinai_foot');
    rt.sinaiRisingFireFired = world.completedTaskIds.has('t_ch1_sinai_bush');
  }
  if (beat) {
    actions.focusCameraOnGrid(beat.focusGrid.gx, beat.focusGrid.gy, withBurst, beat.cameraZoom);
    if (beat.id === 'ch1_b1_day1') {
      actions.playVeoEpiphany('/video/veo_day1_light.mp4', '创 1:1–5 · 头一日', '渊面黑暗中显现太初真光 · 分开光暗');
    } else if (beat.id === 'ch1_b3_day3') {
      actions.playVeoEpiphany('/video/veo_day3_flora.mp4', '创 1:9–13 · 第三日', '聚水露旱地 · 野生青草菜蔬果树各从其类');
    } else if (beat.id === 'ch1_b4_day4') {
      actions.playVeoEpiphany('/video/veo_day4_cosmos.mp4', '创 1:14–19 · 第四日', '大小二光与众星 · 分昼夜定节令');
    } else if (beat.id === 'ch2_b1_adam_eden') {
      actions.playVeoEpiphany('/video/veo_eden_paradise.mp4', '创 2:8–14 · 伊甸园', '有河从伊甸流出滋润园子 · 分为四道');
    }
  }
  actions.syncEraBgmTheme();
  renderVerseListForChapter(chapter);

  if (beat && beat.startVerse > 0) {
    const unlockedMax = world.unlockedVerseMax[chapter] ?? 0;
    if (unlockedMax >= beat.startVerse) {
      const readTo = Math.min(unlockedMax, beat.endVerse);
      rt.narration!.loadBeatRange(chapter, beat.startVerse, readTo, false);
      highlightActiveVerseInScroll(
        chapter,
        beat.startVerse,
        GENESIS_CHAPTER_VERSES[chapter]?.[beat.startVerse - 1]
      );
    } else {
      scrollBeatBannerIntoView(beat.id);
    }
  }
  actions.refreshUnifiedHud();
}

function advanceGuidedBeatOrReview(): void {
  const ch = world.currentChapter;
  const script = world.getGuidedScript(ch);
  if (!script) return;

  if (world.guidedBeatIndex < script.beats.length - 1) {
    const nextIdx = world.guidedBeatIndex + 1;
    const nextBeat = script.beats[nextIdx];
    const transitionMeta = BEAT_TRANSITION_NARRATIVES[nextBeat.id] ?? {
      eyebrow: nextBeat.stepBadge, headline: nextBeat.shortTab,
      bridge: GENESIS_STORY_CONTENT[ch].beats[nextIdx]?.observation ?? nextBeat.mosesQuestion,
    };

    actions.playNarrativeCurtain(
      transitionMeta,
      () => {
        enterGuidedBeatAndSync(ch, nextIdx, false);
      },
      2600,
      () => {
        if (rt.autoAdvanceMode) {
          window.setTimeout(() => dispatchNextIncompleteGuidedTask(), 900);
        }
      }
    );
  } else {
    world.completedChapters.add(ch);
    world.saveState();
    actions.refreshUnifiedHud();
    if (ch === 33) {
      actions.openChapterReview(33, { fromCompletion: true });
      return;
    }
    if (ch === 50) {
      rt.narration!.pause(false);
      const completeCount = world.completedChapters.size;
      document.querySelector('#finale-modal h2')!.textContent = completeCount === 50
        ? '创世记 50 章 · 全书见证完成'
        : '抵达创世记结尾 · 应许仍在延续';
      document.querySelector('#finale-modal .choice-desc')!.textContent =
        `约瑟一百一十岁去世，他的棺材仍停在埃及；关于将来眷顾与带回骸骨的嘱咐，把故事指向后来出埃及的盼望。你已完成 ${completeCount}/50 章，可从目录回看或继续未完成的章节。`;
      document.getElementById('finale-modal')!.classList.remove('hidden');
      return;
    }
    const nextCh = ch + 1;
    const story = GENESIS_STORY_CONTENT[nextCh];
    const curtainMeta = nextCh === 2 ? BEAT_TRANSITION_NARRATIVES.ch2_b0_sabbath : {
      eyebrow: `创世记 ${ch} → ${nextCh} 章`, headline: GENESIS_50_PLANS[nextCh].title,
      bridge: `${story.previous} ${story.time}`,
    };
    actions.playNarrativeCurtain(curtainMeta, () => {
      actions.switchChapter(nextCh, 1, false, true);
    }, 2400, () => {
      if (rt.autoAdvanceMode) dispatchNextIncompleteGuidedTask();
    });
  }
}

function dispatchNextIncompleteGuidedTask(): boolean {
  const nextTask = world.getNextIncompleteTask();
  if (!nextTask) return false;
  world.dispatchMosesToTask(nextTask.id);
  actions.refreshUnifiedHud();
  return true;
}

function scrollBeatBannerIntoView(beatId: string): void {
  const el = document.getElementById(`beat-banner-${beatId}`);
  if (el) {
    el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
}

// ================= 左侧摩西羊皮书卷经文列表渲染（全书 1–50 章统一） =================
function renderVerseListForChapter(chapter: number): void {
  const listEl = document.getElementById('verse-list')!;
  const verses = GENESIS_CHAPTER_VERSES[chapter] || [];
  const guidedScript = world.getGuidedScript(chapter);

  document.getElementById('dock-scroll-badge')!.textContent = guidedScript
    ? '摩西书卷'
    : '和合本原典';
  document.getElementById('dock-chapter-heading')!.textContent =
    `创世记 第 ${chapter} 章（共 ${verses.length} 节）`;

  if (guidedScript) {
    const unlockedMax = world.unlockedVerseMax[chapter] ?? 0;
    const curBeat = world.getCurrentGuidedBeat();
    const isCh33FreeScroll = chapter === 33;
    const totalChVerses = verses.length || 20;
    const htmlParts: string[] = [];

    for (const beat of guidedScript.beats) {
      if (beat.startVerse <= 0) continue;
      const doneInBeat = Math.max(
        0,
        Math.min(beat.endVerse, unlockedMax) - beat.startVerse + 1
      );
      const totalInBeat = beat.endVerse - beat.startVerse + 1;
      htmlParts.push(`
        <div class="beat-section-banner" id="beat-banner-${beat.id}">
          <span>${beat.shortTab}（${chapter}:${beat.startVerse}–${beat.endVerse}）</span>
          <span>${isCh33FreeScroll ? `${doneInBeat}/${totalInBeat} 节 · 可直读` : `${doneInBeat}/${totalInBeat} 节`}</span>
        </div>
      `);

      for (let v = beat.startVerse; v <= beat.endVerse; v++) {
        const item = verses[v - 1];
        if (!item) continue;
        const isUnlocked = v <= unlockedMax;
        const isReadable = isUnlocked || isCh33FreeScroll;
        const isCurrentBeat = curBeat?.id === beat.id;
        const beatCls = !isReadable
          ? 'locked-verse'
          : !isUnlocked && isCh33FreeScroll
            ? 'ch33-preview-verse'
            : isCurrentBeat
              ? 'current-beat'
              : 'past-beat';
        const divineHtml = isReadable && item.d ? `<span class="divine-badge">圣言</span>` : '';
        const textHtml = isReadable
          ? `<span>${item.t}</span>`
          : `<span>待完成沙盘见证后刻录...</span>`;

        htmlParts.push(`
          <div class="verse-row ${beatCls}" id="verse-row-${item.v}" data-verse="${item.v}" data-unlocked="${isReadable ? '1' : '0'}">
            <span class="verse-num">${item.v}</span>${divineHtml}${textHtml}
          </div>
        `);
      }
    }

    listEl.innerHTML = htmlParts.join('');

    listEl.querySelectorAll('.verse-row').forEach((row) => {
      row.addEventListener('click', () => {
        sound.unlock();
        const el = row as HTMLElement;
        const v = Number(el.dataset.verse);
        if (isCh33FreeScroll) {
          rt.ch33Voice!.stop(true);
          rt.ch33FullReadActive = true;
          rt.narration!.loadBeatRange(33, v, totalChVerses, true, v === 1);
          return;
        }
        if (el.dataset.unlocked === '1') {
          const maxV = world.unlockedVerseMax[chapter] ?? v;
          const b = guidedScript.beats.find((item) => v >= item.startVerse && v <= item.endVerse);
          const endV = b ? Math.min(maxV, b.endVerse) : v;
          rt.narration!.loadBeatRange(chapter, v, Math.max(v, endV), true);
        } else {
          // 点击尚未解锁的经文：自动提示并引导摩西前往当前待勘探目标！
          dispatchNextIncompleteGuidedTask();
        }
      });
    });
    return;
  }

  const plan = world.getPlan(chapter);
  const cpVerse = plan.checkpoint.afterVerse;

  listEl.innerHTML = verses
    .map((item) => {
      const divineHtml = item.d ? `<span class="divine-badge">圣言</span>` : '';
      const cpHtml =
        item.v === cpVerse
          ? `<span class="cp-marker-badge">${world.checkpointResolved ? '已见证' : '沙盘互动点'}</span>`
          : '';
      return `
        <div class="verse-row" id="verse-row-${item.v}" data-verse="${item.v}">
          <span class="verse-num">${item.v}</span>${divineHtml}<span>${item.t}</span>${cpHtml}
        </div>
      `;
    })
    .join('');

  listEl.querySelectorAll('.verse-row').forEach((row) => {
    row.addEventListener('click', () => {
      sound.unlock();
      const v = Number((row as HTMLElement).dataset.verse);
      if (v >= 1) {
        rt.narration!.jumpToVerse(v, true);
      }
    });
  });
}

function highlightActiveVerseInScroll(
  chapter: number,
  verse: number,
  item?: GenesisVerseItem
): void {
  const verses = GENESIS_CHAPTER_VERSES[chapter] || [];
  if (chapter === 33) {
    document.getElementById('val-verse-counter')!.textContent =
      `第 ${verse} / ${verses.length} 节 · 整章可听`;
  } else if (world.isGuidedChapter(chapter)) {
    const unlockedMax = world.unlockedVerseMax[chapter] ?? 0;
    document.getElementById('val-verse-counter')!.textContent =
      `已刻录 ${unlockedMax} / ${verses.length} 节`;
  } else {
    document.getElementById('val-verse-counter')!.textContent =
      `第 ${verse} / ${verses.length} 节`;
  }

  const listEl = document.getElementById('verse-list')!;
  listEl.querySelectorAll('.verse-row.active').forEach((el) => el.classList.remove('active'));
  const activeRow = document.getElementById(`verse-row-${verse}`);
  if (activeRow && !activeRow.classList.contains('locked-verse')) {
    activeRow.classList.add('active');
    activeRow.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  if (item) {
    document.getElementById('compact-verse-ref')!.textContent = `创 ${chapter}:${verse}`;
    document.getElementById('compact-verse-text')!.textContent = item.t;
  }
}

function getCumulativeVerseCountBefore(chapter: number): number {
  let sum = 0;
  for (let c = 1; c < chapter; c++) {
    sum += GENESIS_CHAPTER_VERSES[c]?.length || 0;
  }
  return sum;
}

// ================= 第 1–2 章顶部分幕路线条与悬浮圣言条 =================
function renderGuidedStepRibbon(ch: number, beat: GuidedBeat): void {
  const ribbon = document.getElementById('guided-step-ribbon')!;
  const script = world.getGuidedScript(ch);
  if (!script) return;

  const verses = GENESIS_CHAPTER_VERSES[ch] || [];
  const unlockedMax = world.unlockedVerseMax[ch] ?? 0;

  const pillsHtml = script.beats
    .map((b, idx) => {
      const allBeatDone = b.tasks.every((t) => world.completedTaskIds.has(t.id));
      const isCur = b.id === beat.id;
      const cls = ['step-pill-btn', isCur ? 'active' : allBeatDone ? 'done' : '']
        .filter(Boolean)
        .join(' ');
      const checkPrefix = allBeatDone && !isCur ? '✓ ' : '';
      const sep = idx < script.beats.length - 1 ? '<span class="step-arrow-sep">›</span>' : '';
      return `<button class="${cls}" data-beat-idx="${idx}" title="${b.title}">${checkPrefix}${b.shortTab}</button>${sep}`;
    })
    .join('');

  ribbon.innerHTML = `${pillsHtml}<span class="ribbon-inscribed-pill">已开启 ${unlockedMax} / ${verses.length} 节</span>`;

  ribbon.querySelectorAll('[data-beat-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.unlock();
      const targetIdx = Number((btn as HTMLElement).dataset.beatIdx);
      enterGuidedBeatAndSync(ch, targetIdx, true);
    });
  });
}

function refreshLiveVisionBanner(ch: number, beat: GuidedBeat): void {
  const verses = GENESIS_CHAPTER_VERSES[ch] || [];
  const unlockedMax = world.unlockedVerseMax[ch] ?? 0;
  const curV = world.currentVerse;

  const badgeEl = document.getElementById('lvb-badge')!;
  const mythEl = document.getElementById('lvb-myth-tag')!;
  const lineEl = document.getElementById('lvb-main-line')!;

  mythEl.textContent = beat.mythBrokenTag;

  if (beat.visualStage === 'sinai_prologue') {
    if (world.sinaiSubtitle) {
      badgeEl.textContent = world.sinaiSpeaker || '西奈圣山旁白';
      lineEl.textContent = `「${world.sinaiSubtitle}」`;
    } else {
      badgeEl.textContent = '西奈旷野 · 神的山何烈（出 3:1）';
      lineEl.textContent =
        '摩西牧放羊群来到干旱嶙峋的花岗岩何烈山下——点击下方按钮或推左下角摇杆走近山谷，观看荆棘被火烧着却没有烧毁的大异象！';
    }
    return;
  }

  const hasUnlockedInBeat =
    beat.startVerse > 0 && unlockedMax >= beat.startVerse && curV >= beat.startVerse;

  if (hasUnlockedInBeat && verses[curV - 1]) {
    badgeEl.textContent = `圣言刻录 · 创世记 ${ch}:${curV}（${beat.shortTab}）`;
    lineEl.textContent = `「${verses[curV - 1].t}」`;
  } else {
    badgeEl.textContent = beat.stepBadge;
    lineEl.textContent = `${beat.visualStage === 'scripture_journey' ? '本幕观察' : '摩西追问'}：${beat.mosesQuestion}`;
  }
}

function renderChronologyTimelineRibbon(ch: number): void {
  const ribbon = document.getElementById('chrono-timeline-ribbon');
  if (!ribbon) return;
  const chrono = getChapterChronology(ch);
  const milestones = [
    { ch: 1, name: '创1–2 创造与伊甸', era: '太初创造' },
    { ch: 3, name: '创3–5 失落与塞特十代', era: '无塔庙期' },
    { ch: 6, name: '创6–9 挪亚与洪水', era: '挪亚600岁洪水' },
    { ch: 10, name: '创10–11 列国与巴别', era: '家谱与叙事回顾' },
    { ch: 12, name: '创12–25 亚伯拉罕', era: '75岁出发 · 100岁生以撒' },
    { ch: 26, name: '创26–36 以撒与雅各', era: '寄居 · 二十年 · 归回' },
    { ch: 37, name: '创37–50 约瑟与歌珊', era: '约瑟17岁 → 110岁' },
  ];

  const stepsHtml = milestones
    .map((m, idx) => {
      const active =
        idx === milestones.length - 1
          ? ch >= 37
          : ch >= m.ch && ch < milestones[idx + 1].ch;
      return `<button class="chrono-step-btn ${active ? 'active' : ''}" data-tl-ch="${m.ch}" type="button" title="点击跳转至第 ${m.ch} 章">
        <span class="cs-dot"></span>
        <span class="cs-name">${m.name}</span>
        <small class="cs-era">${m.era}</small>
      </button>`;
    })
    .join('');

  ribbon.innerHTML = `
    <div class="chrono-now-pill" id="btn-chrono-open-globe" title="打开地理与章节时间线 [G]">
      <span class="chrono-badge">${chrono.eraBadge}</span>
      <strong>${chrono.approxDateLabel}</strong>
    </div>
    <div class="chrono-steps-track">${stepsHtml}</div>
    <button class="chrono-globe-trigger" id="btn-ribbon-globe" type="button" title="缩小查看地球与叙事地图">
      🌍 缩小看圆地球
    </button>
  `;

  ribbon.querySelectorAll('[data-tl-ch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.unlock();
      const targetCh = Number((btn as HTMLElement).dataset.tlCh);
      if (targetCh >= 1) {
        actions.switchChapter(targetCh, 1, false);
      }
    });
  });

  ribbon.querySelector('#btn-chrono-open-globe')?.addEventListener('click', actions.openGlobalMapForCurrentEra);
  ribbon.querySelector('#btn-ribbon-globe')?.addEventListener('click', actions.openGlobalMapForCurrentEra);
}

  actions.refreshAudioPlayerButtons = refreshAudioPlayerButtons;
  actions.enterGuidedBeatAndSync = enterGuidedBeatAndSync;
  actions.advanceGuidedBeatOrReview = advanceGuidedBeatOrReview;
  actions.dispatchNextIncompleteGuidedTask = dispatchNextIncompleteGuidedTask;
  actions.scrollBeatBannerIntoView = scrollBeatBannerIntoView;
  actions.renderVerseListForChapter = renderVerseListForChapter;
  actions.highlightActiveVerseInScroll = highlightActiveVerseInScroll;
  actions.getCumulativeVerseCountBefore = getCumulativeVerseCountBefore;
  actions.renderGuidedStepRibbon = renderGuidedStepRibbon;
  actions.refreshLiveVisionBanner = refreshLiveVisionBanner;
  actions.renderChronologyTimelineRibbon = renderChronologyTimelineRibbon;
}
