import { GUIDED_CHAPTER_SCRIPTS } from '../data/guidedCreationChapters';
import {
  ALL_STELE_QUESTS,
  STELE_BY_ID,
  SteleQuestItem,
} from '../data/steleQuests';
import { GLOBAL_ERAS, MIDDLE_EAST_SITES } from '../data/worldGeographyAndEras';
import { DARK_THEME_TOKENS } from '../theme/theme-palette';
import { ICONS } from '../ui/icons';
import {
  actions,
  appEl,
  isMobileViewport,
  rt,
  sound,
  steleStore,
  world,
} from './runtimeContext';

export function initMobileAndStele(): void {
  actions.getCurrentSceneStele = getCurrentSceneStele;
  actions.refreshSteleTopBadge = refreshSteleTopBadge;
  actions.refreshMobileThumbBar = refreshMobileThumbBar;
  actions.openMobileScrollSheet = openMobileScrollSheet;
  actions.closeMobileScrollSheet = closeMobileScrollSheet;
  actions.refreshRevelationCardContent = refreshRevelationCardContent;
  actions.openSteleCardModal = openSteleCardModal;
  actions.closeRevelationCardModal = closeRevelationCardModal;
  actions.teleportToStele = teleportToStele;
  actions.refreshSteleHubModal = refreshSteleHubModal;
  actions.openSteleHubModal = openSteleHubModal;
  actions.closeSteleHubModal = closeSteleHubModal;
function getCurrentSceneStele(): SteleQuestItem | undefined {
  return steleStore.getSteleForScene(world.currentChapter, world.guidedBeatIndex);
}

function refreshSteleTopBadge(): void {
  const pts = steleStore.points;
  const unans = steleStore.getUnansweredCount();
  const el = document.getElementById('val-stele-points');
  if (el) {
    el.textContent = isMobileViewport()
      ? `${pts}分 · 选做${unans}`
      : `${pts} 分 · 选做题 ${unans}`;
  }
}
refreshSteleTopBadge();



function refreshMobileThumbBar(): void {
  const wrap = document.getElementById('mobile-primary-actions');
  if (!wrap) return;

  const sceneStele = getCurrentSceneStele();
  const steleSolved = sceneStele ? steleStore.isSolved(sceneStele.id) : false;
  const mobSteleBtnHtml = sceneStele
    ? `<button class="mob-action-btn mob-stele-pill-btn ${steleSolved ? 'solved' : ''}" type="button" id="mob-btn-scene-stele">
        <span class="svg-icon">${ICONS.stele}</span>
        <span>${steleSolved ? '已得奖' : '选做+50'}</span>
      </button>`
    : '';
  const bindMobSteleBtn = () => {
    document.getElementById('mob-btn-scene-stele')?.addEventListener('click', () => {
      sound.unlock();
      if (sceneStele) openSteleCardModal(sceneStele.id);
    });
  };

  const ch = world.currentChapter;
  if (world.isGuidedChapter(ch)) {
    const script = world.getGuidedScript(ch)!;
    const beat = world.getCurrentGuidedBeat()!;
    const escortHud = ch === 33 ? world.getSuccothEscortHud() : null;
    if (escortHud) {
      wrap.innerHTML = actions.renderSuccothMobileActions(escortHud);
      actions.bindSuccothEscortActions(wrap);
      return;
    }
    const visibleTasks = beat.tasks.filter((t) => world.isTaskVisibleInCurrentState(t));
    const incompleteVisible = visibleTasks.filter((t) => !world.completedTaskIds.has(t.id));
    const allDone = beat.tasks.every((t) => world.completedTaskIds.has(t.id));
    const isLastBeat = world.guidedBeatIndex >= script.beats.length - 1;
    const audioStillReading =
      rt.isSinaiVoicePlaying ||
      rt.narration!.getStatus() === 'playing' ||
      rt.narration!.getStatus() === 'loading';

    if (!allDone && incompleteVisible.length === 0) {
      wrap.innerHTML = `
        ${mobSteleBtnHtml}
        <button class="mob-action-btn listening" type="button" id="mob-btn-wait-sinai">
          <span class="svg-icon">${ICONS.flame}</span>
          <span>旁白进行中 · 静候降火（点此快进）</span>
        </button>
      `;
      bindMobSteleBtn();
      document.getElementById('mob-btn-wait-sinai')?.addEventListener('click', () => {
        sound.unlock();
        actions.skipCurrentSinaiClipIfAny();
      });
      return;
    }

    if (!allDone) {
      const primaryTasksHtml = incompleteVisible
        .slice(0, 1)
        .map((t) => {
          const iconSvg =
            t.iconKind === 'family_ranks'
              ? ICONS.ranks
              : t.iconKind === 'seven_bows'
                ? ICONS.bowEmbrace
                : t.iconKind === 'succoth_booth'
                  ? ICONS.tent
                  : t.iconKind === 'silver_altar'
                    ? ICONS.silverAltar
                    : t.id.includes('sinai_bush') ||
                        t.iconKind === 'burning_bush' ||
                        t.iconKind === 'light_divide' ||
                        t.iconKind === 'sabbath_fire'
                      ? ICONS.flame
                      : ICONS.compass;
          const vSuffix =
            t.unlockVerses[0] > 0
              ? t.unlockVerses[0] === t.unlockVerses[1]
                ? ` (${ch}:${t.unlockVerses[0]})`
                : ` (${ch}:${t.unlockVerses[0]}–${t.unlockVerses[1]})`
              : '';
          return `
            <button class="mob-action-btn primary" type="button" data-mob-task="${t.id}">
              <span class="svg-icon">${iconSvg}</span>
              <span>${t.label}${vSuffix}</span>
            </button>
          `;
        })
        .join('');

      wrap.innerHTML = mobSteleBtnHtml + primaryTasksHtml;
      bindMobSteleBtn();
      actions.bindSuccothEscortActions(wrap);
      wrap.querySelectorAll('[data-mob-task]').forEach((btn) => {
        btn.addEventListener('click', () => {
          sound.unlock();
          const tid = (btn as HTMLElement).dataset.mobTask!;
          world.dispatchMosesToTask(tid);
          actions.refreshUnifiedHud();
        });
      });
      return;
    }

    if (audioStillReading || !world.beatNarrationDone) {
      wrap.innerHTML = `
        ${mobSteleBtnHtml}
        <button class="mob-action-btn listening" type="button" id="mob-btn-listening">
          <span class="svg-icon">${ICONS.flame}</span>
          <span>${
            rt.isSinaiVoicePlaying
              ? '荆棘中呼召旁白 · 点此快进继续 ›'
              : '圣言诵读中 · 点此跳过朗读继续 ›'
          }</span>
        </button>
      `;
      bindMobSteleBtn();
      document.getElementById('mob-btn-listening')?.addEventListener('click', () => {
        sound.unlock();
        if (rt.isSinaiVoicePlaying) {
          actions.skipCurrentSinaiClipIfAny();
        } else {
          rt.narration!.pause(false);
          world.beatNarrationDone = true;
          actions.refreshUnifiedHud();
        }
      });
      return;
    }

    const nextLabel =
      beat.visualStage === 'sinai_prologue'
        ? '步入创世 (创1:1) ›'
        : isLastBeat
          ? (ch === 50 ? '抵达全书结尾 ›' : `进入第 ${ch + 1} 章 ›`)
          : '继续 · 下一幕 ›';

    wrap.innerHTML = `
      ${mobSteleBtnHtml}
      <button class="mob-action-btn primary" type="button" id="mob-btn-next-beat">
        <span class="svg-icon">${ICONS.flame}</span>
        <span>${nextLabel}</span>
      </button>
    `;
    bindMobSteleBtn();
    document.getElementById('mob-btn-next-beat')?.addEventListener('click', () => {
      sound.unlock();
      actions.advanceGuidedBeatOrReview();
    });
    return;
  }

  // 第 3–50 章手机底部单手行动坞（含支线圣卷碑按钮 + 朗读 + 见证行动）
  const plan = world.getPlan(ch);
  const cp = plan.checkpoint;
  const isPlaying = rt.narration!.getStatus() === 'playing' || rt.narration!.getStatus() === 'loading';
  const cpLabel = world.checkpointResolved ? '巡礼已见证圣地' : cp.buttonLabel;

  wrap.innerHTML = `
    ${mobSteleBtnHtml}
    <button class="mob-action-btn secondary" type="button" id="mob-btn-ch-play" style="flex:0 0 auto;padding:0 11px;">
      <span class="svg-icon">${isPlaying ? ICONS.pause : ICONS.play}</span>
      <span>${isPlaying ? '暂停' : '朗读'}</span>
    </button>
    <button class="mob-action-btn ${world.checkpointResolved ? 'secondary' : 'primary'}" type="button" id="mob-btn-ch-cp">
      <span class="svg-icon">${ICONS.compass}</span>
      <span>${cpLabel}</span>
    </button>
  `;
  bindMobSteleBtn();
  document.getElementById('mob-btn-ch-play')?.addEventListener('click', () => {
    sound.unlock();
    document.getElementById('btn-play-narration')?.click();
    refreshMobileThumbBar();
  });
  document.getElementById('mob-btn-ch-cp')?.addEventListener('click', () => {
    sound.unlock();
    if (world.checkpointResolved) {
      const cpSite = MIDDLE_EAST_SITES[plan.checkpoint.siteId];
      if (cpSite) actions.focusCameraOnGrid(cpSite.gx, cpSite.gy, true);
      return;
    }
    world.executeCheckpointAction(false);
  });
}

// ================= 手机端抽屉式摩西书卷 & 支线「圣卷碑」有奖问答/未做题题库 =================
function openMobileScrollSheet(): void {
  if (!isMobileViewport()) return;
  appEl.classList.add('mobile-scroll-open');
  if (appEl.classList.contains('succoth-escort-active')) appEl.classList.add('succoth-scripture-open');
  document.getElementById('mobile-scroll-backdrop')?.classList.remove('hidden');
  if (world.currentChapter === 33) {
    world.setSuccothPausedByUi(true);
    actions.refreshCh33ShowcaseUi(true);
  } else if (appEl.classList.contains('succoth-escort-active')) {
    actions.refreshUnifiedHud();
  }
}

function closeMobileScrollSheet(): void {
  appEl.classList.remove('mobile-scroll-open');
  appEl.classList.remove('succoth-scripture-open');
  document.getElementById('mobile-scroll-backdrop')?.classList.add('hidden');
  if (world.currentChapter === 33) {
    world.setSuccothPausedByUi(false);
    actions.refreshCh33ShowcaseUi(true);
  } else if (appEl.classList.contains('succoth-escort-active')) {
    actions.refreshUnifiedHud();
  }
}

function spawnSteleRewardBurst(stele: SteleQuestItem, pointsAwarded: number): void {
  world.effects.push({
    id: `stele_txt_${performance.now()}`,
    x: stele.gx,
    y: stele.gy,
    z: 36,
    vx: 0,
    vy: 0,
    vz: 18,
    life: 2.2,
    maxLife: 2.2,
    color: DARK_THEME_TOKENS['--gold-bright'],
    size: 16,
    text: `+${pointsAwarded} 圣言积分！`,
    kind: 'text',
  });
  for (let i = 0; i < 14; i++) {
    const ang = (Math.PI * 2 * i) / 14;
    world.effects.push({
      id: `stele_pt_${performance.now()}_${i}`,
      x: stele.gx,
      y: stele.gy,
      z: 18,
      vx: Math.cos(ang) * 1.6,
      vy: Math.sin(ang) * 1.6,
      vz: 22 + (i % 4) * 6,
      life: 1.3,
      maxLife: 1.3,
      color: i % 2 === 0 ? DARK_THEME_TOKENS['--gold-bright'] : DARK_THEME_TOKENS['--gov-probe-stroke'],
      size: 3.4,
      kind: 'particle',
    });
  }
}

function refreshRevelationCardContent(): void {
  const stele =
    (rt.activeModalSteleId && STELE_BY_ID[rt.activeModalSteleId]) ||
    getCurrentSceneStele() ||
    ALL_STELE_QUESTS[0];
  rt.activeModalSteleId = stele.id;

  const ch = stele.chapter;
  const solved = steleStore.isSolved(stele.id);
  const rank = steleStore.getCurrentRank();

  const eyebrowEl = document.getElementById('rev-card-eyebrow')!;
  const rewardPillEl = document.getElementById('rev-stele-reward-pill')!;
  const titleEl = document.getElementById('rev-card-title')!;
  const refEl = document.getElementById('rev-scripture-ref')!;
  const quoteEl = document.getElementById('rev-scripture-quote')!;
  const quizStatusEl = document.getElementById('rev-quiz-status-tag')!;
  const quizPtsEl = document.getElementById('rev-quiz-points-now')!;
  const quizQuestionEl = document.getElementById('rev-quiz-question')!;
  const quizOptsEl = document.getElementById('rev-quiz-options')!;
  const quizFbEl = document.getElementById('rev-quiz-feedback')!;
  const studyTitleEl = document.getElementById('rev-card-study-title')!;
  const studyBodyEl = document.getElementById('rev-card-study-body')!;
  const continueBtn = document.getElementById('btn-rev-card-continue')!;

  eyebrowEl.textContent = `支线圣卷碑 · 第 ${ch} 章`;
  titleEl.textContent = stele.steleName;
  refEl.textContent = `${stele.verseRef} · 圣言铭刻`;
  quoteEl.textContent = stele.verseQuote;

  rewardPillEl.classList.toggle('solved', solved);
  rewardPillEl.textContent = solved
    ? '✓ 本碑已盖印领奖'
    : `+${stele.basePoints} 分（首答零错 +70 分）`;

  quizStatusEl.textContent = solved
    ? '✓ 已盖印圣卷碑 · 可随时温习经文辨析'
    : '✦ 有奖读经辨析 · 答对立得圣言积分与头衔奖励';
  quizPtsEl.textContent = `${steleStore.points} 分 · ${rank.title}`;
  quizQuestionEl.textContent = stele.question;

  quizOptsEl.innerHTML = stele.options
    .map(
      (opt, idx) => `
      <button class="stele-opt-btn ${solved && opt.isCorrect ? 'correct' : ''}" type="button" data-stele-opt="${idx}">
        <strong>${opt.label}</strong>
        ${opt.sub ? `<span>${opt.sub}</span>` : ''}
      </button>
    `
    )
    .join('');

  if (solved) {
    const rightOpt = stele.options.find((o) => o.isCorrect);
    quizFbEl.className = 'rev-quiz-feedback ok';
    quizFbEl.textContent = rightOpt ? `✓ 已盖印：${rightOpt.feedback}` : '✓ 本座圣卷碑已完成印证！';
  } else {
    quizFbEl.className = 'rev-quiz-feedback hidden';
    quizFbEl.textContent = '';
  }

  quizOptsEl.querySelectorAll('[data-stele-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.unlock();
      const idx = Number((btn as HTMLElement).dataset.steleOpt);
      const outcome = steleStore.answerStele(stele.id, idx);

      quizOptsEl.querySelectorAll('.stele-opt-btn').forEach((b) => b.classList.remove('wrong'));
      if (outcome.isCorrect) {
        sound.playScriptureChime();
        (btn as HTMLElement).classList.add('correct');
        world.scholarRankId = steleStore.getCurrentRank().id;

        if (outcome.newlySolved) {
          spawnSteleRewardBurst(stele, outcome.pointsAwarded);
          if (outcome.newRankUnlocked) {
            actions.showBanner(
              `晋升圣约头衔：【${outcome.newRankUnlocked.title}】！`,
              `已解锁沙盘角色视觉特效：${outcome.newRankUnlocked.rewardName}（${outcome.newRankUnlocked.rewardDesc}）`,
              4600
            );
          }
        }

        const bonusNote = outcome.newlySolved
          ? `✦ 恭喜答对！获得 +${outcome.pointsAwarded} 圣言积分${outcome.firstTryBonus > 0 ? '（含首答零错 +20 奖励）' : ''}！`
          : '✓ 温习完成：';
        quizFbEl.className = 'rev-quiz-feedback ok';
        quizFbEl.textContent = `${bonusNote} ${outcome.feedback}`;

        rewardPillEl.classList.add('solved');
        rewardPillEl.textContent = '✓ 本碑已盖印领奖';
        quizStatusEl.textContent = '✓ 已盖印圣卷碑 · 积分已入账';
        quizPtsEl.textContent = `${steleStore.points} 分 · ${steleStore.getCurrentRank().title}`;
        continueBtn.textContent = '完成领奖 · 返回继续游戏 ›';
        const topSkip = document.getElementById('btn-rev-top-skip');
        if (topSkip) topSkip.textContent = '返回继续游戏 ›';
        refreshSteleTopBadge();
        actions.refreshUnifiedHud();
      } else {
        sound.playCommand();
        (btn as HTMLElement).classList.add('wrong');
        quizFbEl.className = 'rev-quiz-feedback err';
        quizFbEl.textContent = `再细察经文：${outcome.feedback}（重选正确项仍可得 +${stele.basePoints} 积分）`;
      }
    });
  });

  document.querySelectorAll('#rev-card-dim-tabs .rev-dim-btn').forEach((btn) => {
    btn.classList.toggle('active', (btn as HTMLElement).dataset.revDim === rt.activeStudyDim);
  });

  // 四维精读内容（对齐该圣卷碑所属章节与分幕）
  if (GUIDED_CHAPTER_SCRIPTS[ch]) {
    const script = GUIDED_CHAPTER_SCRIPTS[ch];
    const beat = script.beats[stele.beatIndex ?? 0] || script.beats[0];
    const curStudy = beat.study[rt.activeStudyDim];
    studyTitleEl.textContent = curStudy.title;
    studyBodyEl.textContent = curStudy.body;
  } else {
    const plan = world.getPlan(ch);
    const era = GLOBAL_ERAS[plan.eraId];
    const firstAnchor = plan.anchors[0];
    const lastAnchor = plan.anchors[plan.anchors.length - 1] || firstAnchor;
    if (rt.activeStudyDim === 'geoAndRelation') {
      const site = MIDDLE_EAST_SITES[plan.checkpoint.siteId];
      studyTitleEl.textContent = firstAnchor
        ? `${firstAnchor.tag} · ${firstAnchor.title}`
        : site?.name || plan.title;
      studyBodyEl.textContent = firstAnchor
        ? firstAnchor.note
        : site?.geoNote || plan.subtitle;
    } else if (rt.activeStudyDim === 'scriptureDetail') {
      studyTitleEl.textContent = plan.checkpoint.actionTitle;
      studyBodyEl.textContent = `${plan.subtitle} —— ${plan.checkpoint.actionPrompt}`;
    } else if (rt.activeStudyDim === 'hebrewAndRedemption') {
      studyTitleEl.textContent = lastAnchor
        ? `${lastAnchor.tag} · ${lastAnchor.title}`
        : '圣约救恩脉络';
      studyBodyEl.textContent = lastAnchor ? lastAnchor.note : plan.subtitle;
    } else {
      studyTitleEl.textContent = `${era.name}（${era.historicalRefLabel}）`;
      studyBodyEl.textContent = era.worldSummary;
    }
  }

  const remaining = steleStore.getUnansweredSteles().filter((s) => s.id !== stele.id);
  const nextQuizBtn = document.getElementById('btn-rev-card-dismiss') as HTMLButtonElement | null;
  if (nextQuizBtn) {
    nextQuizBtn.style.display = remaining.length > 0 ? '' : 'none';
    nextQuizBtn.textContent = `做下一题 (剩 ${remaining.length}) ›`;
  }
  const topSkipBtn = document.getElementById('btn-rev-top-skip');
  if (topSkipBtn) {
    topSkipBtn.textContent = solved ? '返回继续游戏 ›' : '直接跳过答题 ›';
  }
  continueBtn.textContent = solved
    ? '完成领奖 · 返回继续游戏 ›'
    : '直接跳过答题 · 继续游戏 ›';
}

function openSteleCardModal(steleId?: string): void {
  closeMobileScrollSheet();
  document.getElementById('stele-hub-modal')?.classList.add('hidden');
  if (steleId && STELE_BY_ID[steleId]) {
    rt.activeModalSteleId = steleId;
  } else {
    const cur = getCurrentSceneStele();
    rt.activeModalSteleId = cur ? cur.id : ALL_STELE_QUESTS[0].id;
  }
  refreshRevelationCardContent();
  document.getElementById('revelation-card-modal')!.classList.remove('hidden');
}

function closeRevelationCardModal(resumeIfWaiting = true): void {
  const modal = document.getElementById('revelation-card-modal');
  if (!modal || modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  if (resumeIfWaiting && !world.isGuidedChapter() && rt.narration!.getStatus() === 'checkpoint_wait') {
    rt.narration!.resumeFromCheckpoint();
  }
}

function teleportToStele(stele: SteleQuestItem): void {
  document.getElementById('stele-hub-modal')?.classList.add('hidden');
  closeRevelationCardModal(false);
  if (world.isGuidedChapter(stele.chapter)) {
    if (world.currentChapter !== stele.chapter) {
      actions.switchChapter(stele.chapter, 1, false);
    }
    if (stele.beatIndex !== undefined && world.guidedBeatIndex !== stele.beatIndex) {
      actions.enterGuidedBeatAndSync(stele.chapter, stele.beatIndex, false);
    }
    actions.focusCameraOnGrid(stele.gx, stele.gy, true, 0.96);
    world.moveGuidedHeroesTo(stele.gx, stele.gy, false);
  } else {
    if (world.currentChapter !== stele.chapter) {
      actions.switchChapter(stele.chapter, 1, false);
    }
    actions.focusCameraOnGrid(stele.gx, stele.gy, true, 0.98);
    world.commandRightClickOnMap(stele.gx, stele.gy);
  }
  actions.showBanner(
    `已寻访至【${stele.steleName}】`,
    '点击路旁发光的 3D 圣卷碑即可阅览四维精读并答题赢取圣言积分！',
    3200
  );
}

function refreshSteleHubModal(): void {
  const rank = steleStore.getCurrentRank();
  const nextRank = steleStore.getNextRank();
  const unanswered = steleStore.getUnansweredSteles();
  const solvedList = steleStore.getSolvedSteles();
  const curSceneStele = getCurrentSceneStele();

  document.getElementById('stele-hub-points')!.textContent = `${steleStore.points} 圣言积分`;
  document.getElementById('stele-hub-rank-title')!.textContent = `头衔：${rank.title}`;
  document.getElementById('stele-hub-reward-desc')!.textContent =
    `当前已装备奖励：【${rank.rewardName}】——${rank.rewardDesc}`;

  const tipEl = document.getElementById('stele-hub-next-tip')!;
  const fillEl = document.getElementById('stele-hub-progress-fill')!;
  if (nextRank) {
    const need = Math.max(0, nextRank.minPoints - steleStore.points);
    const ratio = Math.min(100, Math.round((steleStore.points / nextRank.minPoints) * 100));
    tipEl.textContent = `再得 ${need} 分晋升【${nextRank.title}】解锁「${nextRank.rewardName}」`;
    fillEl.style.width = `${ratio}%`;
  } else {
    tipEl.textContent = '已登顶最高圣约博学者头衔 · 全套荣耀光环已激活！';
    fillEl.style.width = '100%';
  }

  document.getElementById('tab-stele-unanswered')!.textContent = `待做题 (${unanswered.length})`;
  document.getElementById('tab-stele-solved')!.textContent = `已盖印 (${solvedList.length})`;

  document.querySelectorAll('#stele-hub-tabs .stele-tab-btn').forEach((b) => {
    b.classList.toggle(
      'active',
      (b as HTMLElement).dataset.steleFilter === rt.activeSteleHubFilter
    );
  });

  let items: SteleQuestItem[] = [];
  if (rt.activeSteleHubFilter === 'unanswered') {
    items = unanswered;
  } else if (rt.activeSteleHubFilter === 'current') {
    items = curSceneStele ? [curSceneStele] : ALL_STELE_QUESTS.slice(0, 3);
  } else {
    items = solvedList;
  }

  const listEl = document.getElementById('stele-hub-list')!;
  if (items.length === 0) {
    listEl.innerHTML = `
      <div class="stele-quest-card solved" style="grid-column: 1 / -1; text-align: center; padding: 26px;">
        <div class="sqc-title">✦ 当前分类下暂无石碑条目</div>
        <p class="sqc-question">可切换上方标签页查看其他章节的圣卷碑，或返回沙盘自由探索。</p>
      </div>
    `;
    return;
  }

  listEl.innerHTML = items
    .map((s) => {
      const isDone = steleStore.isSolved(s.id);
      return `
        <div class="stele-quest-card ${isDone ? 'solved' : ''}">
          <div>
            <div class="sqc-top">
              <span class="sqc-ref">${s.verseRef}</span>
              <span class="sqc-pts">${isDone ? '✓ 已得奖盖印' : `+${s.basePoints}~70 分`}</span>
            </div>
            <div class="sqc-title">${s.steleName}</div>
            <p class="sqc-question">${s.question}</p>
          </div>
          <div class="sqc-actions">
            <button class="sqc-btn-quiz" type="button" data-hub-quiz="${s.id}">
              ${isDone ? '重温解析' : '立即答题 +50分'}
            </button>
            <button class="sqc-btn-jump" type="button" data-hub-jump="${s.id}">
              传送至石碑
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  listEl.querySelectorAll('[data-hub-quiz]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.unlock();
      const sid = (btn as HTMLElement).dataset.hubQuiz!;
      openSteleCardModal(sid);
    });
  });

  listEl.querySelectorAll('[data-hub-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.unlock();
      const sid = (btn as HTMLElement).dataset.hubJump!;
      const target = STELE_BY_ID[sid];
      if (target) teleportToStele(target);
    });
  });
}

function openSteleHubModal(filter: 'unanswered' | 'current' | 'solved' = 'unanswered'): void {
  closeMobileScrollSheet();
  closeRevelationCardModal(false);
  rt.activeSteleHubFilter = filter;
  refreshSteleHubModal();
  document.getElementById('stele-hub-modal')!.classList.remove('hidden');
}

function closeSteleHubModal(): void {
  document.getElementById('stele-hub-modal')?.classList.add('hidden');
}

}
