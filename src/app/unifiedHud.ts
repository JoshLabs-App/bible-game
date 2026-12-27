import { GENESIS_50_PLANS } from '../data/genesis50ChaptersPlan';
import { GENESIS_CHAPTER_VERSES, GENESIS_TOTAL_VERSES } from '../data/genesisScriptureData';
import { MIDDLE_EAST_SITES, getChapterChronology } from '../data/worldGeographyAndEras';
import { ICONS } from '../ui/icons';
import {
  STUDY_DIM_LABELS,
  actions,
  appEl,
  dawnLink,
  isMobileViewport,
  resetCh33ManualCameraOverride,
  rt,
  sound,
  steleStore,
  world,
} from './runtimeContext';

export function initUnifiedHud(): void {
// ================= 全书 1–50 章统一《帝国时代》界面刷新 =================
function refreshUnifiedHud(): void {
  actions.refreshSteleTopBadge();
  const ch = world.currentChapter;
  const isGuided = world.isGuidedChapter(ch);
  const escortHud = ch === 33 ? world.getSuccothEscortHud() : null;
  const focusedEscortButton = escortHud && document.activeElement instanceof HTMLButtonElement &&
    document.activeElement.dataset.succothAction ? document.activeElement : null;
  const isCh33Showcase = ch === 33;
  appEl.classList.toggle('ch33-showcase', isCh33Showcase);
  appEl.classList.toggle('succoth-escort-active', Boolean(escortHud));
  appEl.classList.toggle('guided-mode', isGuided);
  if (!isCh33Showcase) {
    appEl.classList.remove('ch33-scripture-open', 'ch33-embrace-closeup');
    resetCh33ManualCameraOverride();
    rt.lastCh33ShowcaseUiKey = null;
    rt.lastCh33ActionsUiKey = null;
  }
  const dockToggle = document.getElementById('btn-toggle-dock');
  if (dockToggle && (isCh33Showcase || escortHud)) {
    const scriptureOpen = isMobileViewport()
      ? appEl.classList.contains('mobile-scroll-open')
      : appEl.classList.contains('ch33-scripture-open') || appEl.classList.contains('succoth-scripture-open');
    dockToggle.textContent = scriptureOpen ? '收起经文' : '打开经文';
    dockToggle.title = scriptureOpen ? '收起创世记完整经文卷轴' : '打开创世记完整经文卷轴';
  } else if (dockToggle) {
    dockToggle.textContent = '收起卷轴';
    dockToggle.title = '折叠或展开摩西羊皮书卷';
  }

  const chrono = getChapterChronology(ch);
  const plan = world.getPlan(ch);
  const verses = GENESIS_CHAPTER_VERSES[ch] || [];

  // 全书 1–50 章全程开放【3D 地球与时间线】及顶部当前年代徽章！
  document.getElementById('btn-global-atlas')!.classList.remove('hidden');
  document.getElementById('btn-era-sync')!.classList.remove('hidden');

  const quickCh33Btn = document.getElementById('btn-quick-ch33');
  dawnLink?.classList.toggle('hidden', location.protocol === 'file:' || (ch !== 32 && ch !== 33));
  if (quickCh33Btn) {
    const atCh33 = ch === 33;
    quickCh33Btn.classList.toggle('is-active-ch33', atCh33);
    quickCh33Btn.classList.toggle('hidden', !atCh33 && ch !== 32);
    quickCh33Btn.textContent = atCh33 ? '★ 第33章' : '直达33章 ›';
    quickCh33Btn.title = atCh33
      ? '当前正在第 33 章（雅各与以扫和解 · 疏割 · 示剑）'
      : '一键跳过当前序幕/章节，直达第 33 章';
  }

  const curVForProgress = isGuided ? Math.max(1, world.unlockedVerseMax[ch] ?? 0) : rt.narration!.getVerse();
  const globalVerseIdx = actions.getCumulativeVerseCountBefore(ch) + curVForProgress;
  document.getElementById('val-book-progress')!.textContent =
    `第 ${ch}/50 章 · 全书第 ${globalVerseIdx}/${GENESIS_TOTAL_VERSES} 节 · 已学成 ${world.completedChapters.size} 章`;

  document.getElementById('val-era-sync')!.textContent =
    `${chrono.eraBadge} · ${chrono.approxDateLabel}`;
  actions.renderChronologyTimelineRibbon(ch);

  // ---------------- 第 1–2 章：西奈山摩西追随燃烧圣火模式 ----------------
  if (isGuided) {
    const script = world.getGuidedScript(ch)!;
    const beat = world.getCurrentGuidedBeat()!;

    actions.renderGuidedStepRibbon(ch, beat);
    actions.refreshLiveVisionBanner(ch, beat);

    document.getElementById('hud-toledot-label')!.textContent = beat.stepBadge;
    document.getElementById('hud-chapter-title')!.textContent =
      `第 ${ch} 章 · ${beat.shortTab} ▾`;
    document.getElementById('val-verse-counter')!.textContent =
      ch === 33
        ? `第 ${world.currentVerse || 1} / ${verses.length} 节 · 整章可听`
        : `已刻录 ${world.unlockedVerseMax[ch] ?? 0} / ${verses.length} 节`;

    // 左栏：所在圣地与历史追问（兼容第 1 章、第 2 章与第 33 章雅博渡口/示剑深度互动剧本）
    const isSinai = beat.visualStage === 'sinai_prologue';
    document.getElementById('hud-site-region')!.textContent = isSinai
      ? '西奈旷野 · 神的山（出 3:1）'
      : ch === 1
        ? '摩西太初异象 · 天地海陆沙盘'
        : ch === 2
          ? '东方伊甸圣境 · 四河源头'
          : `${chrono.eraBadge} · ${chrono.approxDateLabel}`;
    document.getElementById('hud-site-name')!.textContent = isSinai
      ? '何烈山 · 烧着荆棘的火（出 3:2）'
      : ch === 1
        ? `创世启示见证 · ${beat.shortTab}`
        : ch === 2
          ? `伊甸四河与始祖 · ${beat.shortTab}`
          : `${MIDDLE_EAST_SITES[world.activeSiteId]?.name ?? plan.title} · ${beat.shortTab}`;
    document.getElementById('hud-site-sub')!.textContent = beat.mythBrokenTag;
    document.getElementById('hud-site-note')!.textContent = beat.mosesQuestion;
    document.getElementById('btn-focus-retinue')!.textContent = ch >= 3 ? '定位同行者' : '定位摩西';
    document.getElementById('hud-microtip')!.textContent =
      ch === 33
        ? 'Shift+左键拖框编队 · 右键微操走位 · [1-2] 快捷战术派遣 · 滚轮无极看圆地球 [G]'
        : '点目标/推左下摇杆走位 · [1-4] 快捷派遣 · 滚轮缩小可看 3D 圆地球 [G]';

    const chipsContainer = document.getElementById('hud-journey-chips')!;
    chipsContainer.innerHTML = [ch - 1, ch, ch + 1].filter(c => c >= 1 && c <= 50).map(c =>
      `<button class="journey-chip ${c === ch ? 'active' : ''}" data-quick-ch="${c}">${c < ch ? '‹ ' : ''}创${c} · ${GENESIS_50_PLANS[c].title}${c > ch ? ' ›' : ''}</button>`
    ).join('');
    chipsContainer.querySelectorAll('[data-quick-ch]').forEach((b) => {
      b.addEventListener('click', () => {
        sound.unlock();
        const targetCh = Number((b as HTMLElement).dataset.quickCh);
        if (targetCh !== world.currentChapter) {
          actions.switchChapter(targetCh, 1, false);
        }
      });
    });

    // 中左栏：四维学圣经深度标签页
    const curStudy = beat.study[rt.activeStudyDim];
    document.getElementById('hud-study-eyebrow')!.textContent = `经文细读 · ${beat.shortTab}`;
    document.getElementById('hud-insight-tag')!.textContent = STUDY_DIM_LABELS[rt.activeStudyDim];
    document.getElementById('hud-insight-title')!.textContent = curStudy.title;
    document.getElementById('hud-insight-body')!.textContent = curStudy.body;

    document.querySelectorAll('#guided-study-tabs .dim-tab-btn').forEach((tab) => {
      tab.classList.toggle(
        'active',
        (tab as HTMLElement).dataset.studyDim === rt.activeStudyDim
      );
    });

    // 中右栏：《帝国时代》摩西战术指令槽（未降山巅火前不提前暴露登顶按钮）
    const doneTasks = beat.tasks.filter((t) => world.completedTaskIds.has(t.id)).length;
    const visibleTasks = beat.tasks.filter((t) => world.isTaskVisibleInCurrentState(t));
    const allDone = doneTasks >= beat.tasks.length;
    const nextTask = world.getNextIncompleteTask();
    const isLastBeat = world.guidedBeatIndex >= script.beats.length - 1;

    document.getElementById('hud-cp-eyebrow')!.textContent = '圣言启示见证 · 沙盘行动指令';
    document.getElementById('hud-checkpoint-status')!.textContent =
      `已完成 ${doneTasks}/${beat.tasks.length} 项`;
    document.getElementById('hud-cp-title')!.textContent = beat.title;
    document.getElementById('hud-cp-prompt')!.textContent = beat.guidedInstruction;
    document
      .getElementById('hud-checkpoint-pane')!
      .classList.toggle('pending-glow', !allDone);

    const actionsEl = document.getElementById('hud-cp-actions')!;
    const taskBtnsHtml = visibleTasks
      .map((t, idx) => {
        const done = world.completedTaskIds.has(t.id);
        const isPrimary = !done && nextTask?.id === t.id;
        const cls = ['sinai-task-btn', done ? 'done' : isPrimary ? 'primary-next' : '']
          .filter(Boolean)
          .join(' ');
        const vTag =
          t.unlockVerses[0] > 0
            ? t.unlockVerses[0] === t.unlockVerses[1]
              ? ` (${ch}:${t.unlockVerses[0]})`
              : ` (${ch}:${t.unlockVerses[0]}–${t.unlockVerses[1]})`
            : '';
        const rtsIconSvg =
          t.iconKind === 'family_ranks'
            ? ICONS.ranks
            : t.iconKind === 'seven_bows'
              ? ICONS.bowEmbrace
              : t.iconKind === 'blessing_flock'
                ? ICONS.pop
                : t.iconKind === 'succoth_booth'
                  ? ICONS.tent
                  : t.iconKind === 'silver_altar'
                    ? ICONS.silverAltar
                    : '';
        const iconSpanHtml = rtsIconSvg
          ? `<span class="svg-icon" style="width:15px;height:15px;display:inline-flex;vertical-align:-2px;margin-right:3px;">${rtsIconSvg}</span>`
          : '';
        return `
          <button class="${cls}" data-task-id="${t.id}" title="${t.mapPrompt}">
            <span class="sinai-hotkey">${idx + 1}</span>
            <span>${done ? '✓ ' : iconSpanHtml}${t.label}${vTag}</span>
          </button>
        `;
      })
      .join('');

    const audioStillReading =
      rt.narration!.getStatus() === 'playing' || rt.narration!.getStatus() === 'loading';
    const waitingForSinaiFire =
      beat.visualStage === 'sinai_prologue' &&
      !allDone &&
      visibleTasks.every((t) => world.completedTaskIds.has(t.id));

    let nextBeatBtnHtml = '';
    if (beat.visualStage === 'sinai_prologue') {
      if (rt.isSinaiVoicePlaying || waitingForSinaiFire) {
        nextBeatBtnHtml = `<button class="sinai-task-btn" id="btn-hud-skip-sinai" type="button"><span>✦ 何烈山旁白中 · 点此快进 ›</span></button>`;
      } else if (allDone && world.sinaiPhase === 'prologue_done') {
        nextBeatBtnHtml = `<button class="sinai-next-beat-btn" id="btn-guided-next-beat">领受创世异象 · 步入头一日 (创1:1) ›</button>`;
      }
    } else if (allDone) {
      nextBeatBtnHtml =
        audioStillReading || !world.beatNarrationDone
          ? `<button class="sinai-task-btn" id="btn-hud-skip-reading" type="button"><span>✦ 圣言诵读中 · 点此跳过继续 ›</span></button>`
          : `<button class="sinai-next-beat-btn" id="btn-guided-next-beat">
              ${isLastBeat ? (ch === 50 ? '抵达全书结尾 ›' : `继续 · 步入第 ${ch + 1} 章 ›`) : '继续见证 · 下一幕 ›'}
            </button>`;
    }

    const sceneStele = actions.getCurrentSceneStele();
    const steleSolved = sceneStele ? steleStore.isSolved(sceneStele.id) : false;
    const steleBtnHtml = sceneStele
      ? `<button class="sinai-task-btn ${steleSolved ? 'done' : ''}" id="btn-hud-scene-stele" title="选做有奖问答（不挡主线，不想做可跳过）">
          <span>${steleSolved ? '✓ 选做已得奖' : '✦ 选做答题 (+50分)'}</span>
        </button>`
      : '';

    if (escortHud) {
      actionsEl.innerHTML = actions.renderSuccothEscortPanel(escortHud);
      actions.bindSuccothEscortActions(actionsEl);
    } else {
      actionsEl.innerHTML = taskBtnsHtml + steleBtnHtml + `<button class="sinai-task-btn" id="btn-chapter-review" type="button">本章温习</button>` + nextBeatBtnHtml;
      document.getElementById('btn-chapter-review')?.addEventListener('click', () => actions.openChapterReview(ch));
      actions.bindSuccothEscortActions(actionsEl);
    }

    document.getElementById('btn-hud-scene-stele')?.addEventListener('click', () => {
      sound.unlock();
      if (sceneStele) actions.openSteleCardModal(sceneStele.id);
    });

    document.getElementById('btn-hud-skip-reading')?.addEventListener('click', () => {
      sound.unlock();
      rt.narration!.pause(false);
      world.beatNarrationDone = true;
      refreshUnifiedHud();
    });

    document.getElementById('btn-hud-skip-sinai')?.addEventListener('click', () => {
      sound.unlock();
      if (rt.isSinaiVoicePlaying) {
        actions.skipCurrentSinaiClipIfAny();
      } else if (!rt.sinaiClip01Done && world.completedTaskIds.has('t_ch1_sinai_foot')) {
        rt.sinaiClip01Done = true;
        world.igniteSinaiSummitFire();
        actions.playSinaiVoiceClip('sinai_02');
        refreshUnifiedHud();
      }
    });

    actionsEl.querySelectorAll('[data-task-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.unlock();
        const tid = (btn as HTMLElement).dataset.taskId!;
        world.dispatchMosesToTask(tid);
        refreshUnifiedHud();
      });
    });

    const nextBeatBtn = document.getElementById('btn-guided-next-beat');
    if (nextBeatBtn) {
      nextBeatBtn.addEventListener('click', () => {
        sound.unlock();
        actions.advanceGuidedBeatOrReview();
      });
    }

    actions.refreshMobileThumbBar();
    if (focusedEscortButton) {
      const scope = isMobileViewport() ? '#mobile-primary-actions' : '#succoth-live-actions';
      const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(`${scope} button[data-succoth-action]:enabled`));
      const nextFocus = buttons.find((button) => button.dataset.succothAction === focusedEscortButton.dataset.succothAction) ??
        buttons.find((button) => button.dataset.succothAction === 'pace') ?? buttons[0];
      nextFocus?.focus({ preventScroll: true });
    }
    if (isCh33Showcase) {
      actions.refreshCh33ShowcaseUi(true);
    }
    if (!document.getElementById('revelation-card-modal')!.classList.contains('hidden')) {
      actions.refreshRevelationCardContent();
    }
    return;
  }

  // ---------------- 第 3–50 章：先祖迁徙与列国沙盘模式 ----------------
  document.getElementById('hud-toledot-label')!.textContent = plan.toledotGroup;
  document.getElementById('hud-chapter-title')!.textContent = `第 ${ch} 章 · ${plan.title} ▾`;
  document.getElementById('btn-focus-retinue')!.textContent = '定位人物';
  document.getElementById('hud-microtip')!.textContent =
    '点击沙盘地标或下方按钮推进事件 · 右键/左下摇杆派遣车队';

  const site = MIDDLE_EAST_SITES[world.activeSiteId] || MIDDLE_EAST_SITES.eden;
  document.getElementById('hud-site-region')!.textContent = site.regionLabel;
  document.getElementById('hud-site-name')!.textContent = site.name;
  document.getElementById('hud-site-sub')!.textContent =
    world.builtSites[site.id] && site.builtLabel ? site.builtLabel : site.ancientSub;
  document.getElementById('hud-site-note')!.textContent = site.geoNote;

  const chipsContainer = document.getElementById('hud-journey-chips')!;
  const uniqueSites = Array.from(new Set(plan.journeySites));
  chipsContainer.innerHTML = uniqueSites
    .map((sid) => {
      const s = MIDDLE_EAST_SITES[sid];
      if (!s) return '';
      const active = sid === world.activeSiteId ? 'active' : '';
      return `<button class="journey-chip ${active}" data-site="${sid}">${s.name}</button>`;
    })
    .join('');

  chipsContainer.querySelectorAll('[data-site]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = (btn as HTMLElement).dataset.site;
      if (sid && MIDDLE_EAST_SITES[sid]) {
        world.activeSiteId = sid;
        actions.focusCameraOnGrid(MIDDLE_EAST_SITES[sid].gx, MIDDLE_EAST_SITES[sid].gy, true);
        refreshUnifiedHud();
      }
    });
  });

  document.getElementById('hud-study-eyebrow')!.textContent = '伴读有料 · 历史地理与原义考据';
  const anchor = world.activeAnchor || plan.anchors[0];
  if (anchor) {
    document.getElementById('hud-insight-tag')!.textContent = anchor.tag;
    document.getElementById('hud-insight-title')!.textContent = anchor.title;
    document.getElementById('hud-insight-body')!.textContent = anchor.note;
  }

  const cp = plan.checkpoint;
  const cpPane = document.getElementById('hud-checkpoint-pane')!;
  const cpStatus = document.getElementById('hud-checkpoint-status')!;
  document.getElementById('hud-cp-eyebrow')!.textContent = '本章圣经沙盘互动';
  document.getElementById('hud-cp-title')!.textContent = cp.actionTitle;
  document.getElementById('hud-cp-prompt')!.textContent = cp.actionPrompt;
  cpPane.classList.toggle('pending-glow', world.checkpointPending && !world.checkpointResolved);

  let btnLabel = cp.buttonLabel;
  let btnDone = false;
  if (world.checkpointResolved) {
    cpStatus.textContent = '本章圣约见证已达成';
    btnLabel = '已完成 · 点击可再次巡礼该地';
    btnDone = true;
  } else if (world.activeBuildSiteId) {
    cpStatus.textContent = `修筑中 ${Math.round(world.activeBuildProgress)}%`;
    btnLabel = '工匠正在修筑...';
  } else if (world.activeMarchTargetSiteId) {
    cpStatus.textContent = '车队行军途中...';
    btnLabel = '先祖车队正在疾行...';
  } else {
    cpStatus.textContent = world.checkpointPending
      ? '请点击执行行动后继续朗读'
      : `读完第 ${cp.afterVerse} 节触发（亦可提前执行）`;
  }

  const sceneStele = actions.getCurrentSceneStele();
  const steleSolved = sceneStele ? steleStore.isSolved(sceneStele.id) : false;
  const actionsEl = document.getElementById('hud-cp-actions')!;
  actionsEl.innerHTML = `
    <button id="btn-exec-checkpoint" class="primary-gold-btn cp-btn ${btnDone ? 'done-btn' : ''}">
      ${btnLabel}
    </button>
    ${
      sceneStele
        ? `<button id="btn-ch-scene-stele" class="sinai-task-btn ${steleSolved ? 'done' : ''}">
            <span>${steleSolved ? '✓ 本章圣卷碑已答' : '✦ 本章圣卷碑 (+50分)'}</span>
          </button>`
        : ''
    }
  `;
  document.getElementById('btn-exec-checkpoint')!.addEventListener('click', () => {
    sound.unlock();
    if (world.checkpointResolved) {
      const cpSite = MIDDLE_EAST_SITES[world.getPlan().checkpoint.siteId];
      if (cpSite) actions.focusCameraOnGrid(cpSite.gx, cpSite.gy, true);
      return;
    }
    world.executeCheckpointAction(false);
  });
  document.getElementById('btn-ch-scene-stele')?.addEventListener('click', () => {
    sound.unlock();
    if (sceneStele) actions.openSteleCardModal(sceneStele.id);
  });

  actions.refreshMobileThumbBar();
  if (!document.getElementById('revelation-card-modal')!.classList.contains('hidden')) {
    actions.refreshRevelationCardContent();
  }
}

  actions.refreshUnifiedHud = refreshUnifiedHud;
}
