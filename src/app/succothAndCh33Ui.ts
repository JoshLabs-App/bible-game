import { GENESIS_CHAPTER_VERSES } from '../data/genesisScriptureData';
import { GUIDED_CHAPTER_SCRIPTS } from '../data/guidedCreationChapters';
import { Ch33RankGroup, Ch33ShowcaseState, MacroWorld } from '../game/macroWorld';
import {
  ONLY_CH33_MODE,
  actions,
  appEl,
  isMobileViewport,
  refreshSoundIcons,
  resetCh33ManualCameraOverride,
  rt,
  sound,
  world,
} from './runtimeContext';

export function initSuccothAndCh33Ui(): void {
function getSuccothVerseText(verse: number | null): string {
  if (!verse) return '';
  const item = (GENESIS_CHAPTER_VERSES[33] || []).find((entry) => entry.v === verse);
  return item?.t || '';
}

function renderSuccothStatus(hud: NonNullable<ReturnType<MacroWorld['getSuccothEscortHud']>>): string {
  return hud.statuses
    .map((item) => `<span class="succoth-status-item" data-state="${item.state}"><b>${item.label}</b><em>${item.state}</em></span>`)
    .join('');
}

function getSuccothProgressLabel(hud: NonNullable<ReturnType<MacroWorld['getSuccothEscortHud']>>): string {
  if (hud.total > 0 && hud.arrived >= hud.total) return '全队到齐';
  if (hud.phase === 'choose') return '准备出发';
  if (hud.arrived > 0) return '队尾还没到';
  return '前往疏割';
}

function renderSuccothChoices(hud: NonNullable<ReturnType<MacroWorld['getSuccothEscortHud']>>): string {
  if (hud.phase === 'choose') {
    return `<div class="succoth-action-row" role="group" aria-label="选择前往疏割的路线">
      <button type="button" class="succoth-choice-btn" data-succoth-action="short"><strong>河谷捷径</strong><span>路程短 · 留意队尾</span><kbd>1</kbd></button>
      <button type="button" class="succoth-choice-btn" data-succoth-action="wide"><strong>缓行宽路</strong><span>绕开河岸 · 多花些时间</span><kbd>2</kbd></button>
    </div>`;
  }
  if (hud.phase === 'esau_escort_choice') {
    return `<div class="succoth-action-row" role="group" aria-label="创 33:15 回应以扫留护卫">
      <button type="button" class="succoth-choice-btn primary" data-succoth-action="decline_guards"><strong>婉谢护卫（创 33:15）</strong><span>何必呢？只要在我主眼前蒙恩就是了</span><kbd>1</kbd></button>
      <button type="button" class="succoth-choice-btn secondary" data-succoth-action="accept_guards"><strong>留护卫同行</strong><span>先看经文回应</span><kbd>2</kbd></button>
    </div>`;
  }
  const rescueButton = hud.canRescue ? '<button type="button" class="succoth-choice-btn primary" data-succoth-action="rescue" aria-keyshortcuts="R"><strong>派牧人接应</strong><kbd aria-hidden="true">R</kbd></button>' : '';
  if (hud.phase === 'walking') {
    return `<div class="succoth-action-row" role="group" aria-label="护送步速和队尾控制">
      ${rescueButton}
      <button type="button" class="succoth-choice-btn secondary succoth-pace-btn" data-succoth-action="pace" aria-pressed="${hud.slowPace}"><strong>${hud.slowPace ? '恢复步速' : '放慢脚步'}</strong><span>${hud.slowPace ? '照料者已放慢' : '让孩子和乳畜更从容'}</span><kbd>P</kbd></button>
      ${hud.canWait ? '<button type="button" class="succoth-choice-btn secondary" data-succoth-action="wait"><strong>等队尾</strong><span>暂停前队，等后队会合</span><kbd>W</kbd></button>' : ''}
    </div>`;
  }
  if (hud.phase === 'waiting') {
    return rescueButton ? `<div class="succoth-action-row">${rescueButton}</div>` : '';
  }
  if (hud.phase === 'onward') {
    return `<div class="succoth-action-row"><button type="button" class="succoth-choice-btn primary" data-succoth-action="onward"><strong>继续护送</strong><kbd>Enter</kbd></button></div>`;
  }
  if (hud.phase === 'ready_house') {
    return `<div class="succoth-action-row"><button type="button" class="succoth-choice-btn primary" data-succoth-action="build_house"><strong>为自己盖造房屋</strong><span>创世记 33:17（第一步）</span><kbd>Enter</kbd></button></div>`;
  }
  if (hud.phase === 'ready_booths') {
    return `<div class="succoth-action-row"><button type="button" class="succoth-choice-btn primary" data-succoth-action="build_booths"><strong>为牲畜搭棚 · 命名疏割</strong><span>创世记 33:17（第二步）</span><kbd>Enter</kbd></button></div>`;
  }
  if (hud.phase === 'done') return `<div class="succoth-complete-note">全队已在疏割安顿 · 创世记 33:17</div><div class="succoth-action-row"><button type="button" class="succoth-choice-btn primary" data-succoth-action="next"><strong>继续 · 前往示剑</strong><span>阅读创世记 33:18–20</span></button><button type="button" class="succoth-replay-btn" data-succoth-action="start">再玩一次护送</button></div>`;
  return '';
}

function renderSuccothEscortPanel(
  hud: NonNullable<ReturnType<MacroWorld['getSuccothEscortHud']>>
): string {
  const verseText = getSuccothVerseText(hud.verse);
  const progress = getSuccothProgressLabel(hud);
  return `<section class="succoth-escort-panel" aria-label="带全队到疏割">
    <div class="succoth-escort-heading"><span class="succoth-kicker">创世记 33:12–17</span><strong>带全队到疏割</strong><span class="succoth-progress">${progress}</span></div>
    <p class="succoth-prompt" id="succoth-live-prompt" role="status">${hud.prompt}</p>
    <div class="succoth-status-list" id="succoth-live-status" aria-live="polite">${renderSuccothStatus(hud)}</div>
    <blockquote class="succoth-verse" id="succoth-live-verse" ${verseText ? '' : 'hidden'}>${verseText ? `<b>创 33:${hud.verse}</b> ${verseText}` : ''}</blockquote>
    <div class="succoth-actions" id="succoth-live-actions" data-phase="${hud.phase}">${renderSuccothChoices(hud)}</div>
    <div class="succoth-key-hint">路线 1/2 · P 调步速 · W 等队尾 · R 派牧人 · Enter 继续</div>
  </section>`;
}

function renderSuccothMobileActions(hud: NonNullable<ReturnType<MacroWorld['getSuccothEscortHud']>>): string {
  const actionForPhase =
    hud.phase === 'choose'
      ? 'short'
      : hud.phase === 'esau_escort_choice'
        ? 'decline_guards'
        : hud.phase === 'onward'
          ? 'onward'
          : hud.phase === 'ready_house'
            ? 'build_house'
            : hud.phase === 'ready_booths'
              ? 'build_booths'
              : '';
  const label =
    hud.phase === 'choose'
      ? '选河谷捷径'
      : hud.phase === 'esau_escort_choice'
        ? '婉谢护卫'
        : hud.phase === 'onward'
          ? '继续护送'
          : hud.phase === 'ready_house'
            ? '盖造房屋'
            : '为牲畜搭棚';
  const mobileVerseText = hud.verse ? getSuccothVerseText(hud.verse) : '';
  const prompt = hud.prompt;
  const paceLabel = hud.slowPace ? '恢复步速' : '放慢脚步';
  return `<div class="succoth-mobile-summary"><b>带全队到疏割</b><span class="succoth-mobile-progress">${getSuccothProgressLabel(hud)}</span><small class="succoth-mobile-verse" ${mobileVerseText ? '' : 'hidden'}>${mobileVerseText ? `创 33:${hud.verse}　${mobileVerseText}` : ''}</small><small class="succoth-mobile-prompt" role="status" ${prompt ? '' : 'hidden'}>${prompt}</small><small class="succoth-mobile-status">${hud.statuses.map((item) => `<span>${item.label} ${item.state}</span>`).join('')}</small></div>
    ${hud.canRescue ? '<button class="mob-action-btn primary" type="button" data-succoth-action="rescue" aria-keyshortcuts="R"><span>派牧人接应</span></button>' : ''}
    ${hud.phase === 'walking' ? `<button class="mob-action-btn secondary succoth-mobile-pace" type="button" data-succoth-action="pace" aria-pressed="${hud.slowPace}"><span>${paceLabel}</span></button>` : ''}
    ${hud.phase === 'walking' && hud.canWait ? `<button class="mob-action-btn ${hud.canRescue ? 'secondary' : 'primary'}" type="button" data-succoth-action="wait"><span>等队尾</span></button>` : ''}
    ${actionForPhase ? `<button class="mob-action-btn primary" type="button" data-succoth-action="${actionForPhase}"><span>${label}</span></button>` : ''}
    ${hud.phase === 'done' ? '<button class="mob-action-btn primary" type="button" data-succoth-action="next"><span>继续 · 前往示剑</span></button>' : ''}
    ${hud.phase === 'done' ? '<button class="mob-action-btn secondary" type="button" data-succoth-action="start"><span>再玩一次</span></button>' : ''}
    ${hud.phase === 'choose' ? '<button class="mob-action-btn secondary" type="button" data-succoth-action="wide"><span>缓行宽路</span></button>' : ''}`;
}

function bindSuccothEscortActions(container: HTMLElement): void {
  container.querySelectorAll<HTMLElement>('[data-succoth-action]').forEach((button) => {
    button.addEventListener('click', () => {
      sound.unlock();
      const action = button.dataset.succothAction;
      if (action === 'start') {
        rt.startSuccothPlaytest = true;
        actions.switchChapter(33, 1, false);
      } else if (action === 'next') {
        actions.advanceGuidedBeatOrReview();
      } else if (
        action === 'short' ||
        action === 'wide' ||
        action === 'onward' ||
        action === 'wait' ||
        action === 'pace' ||
        action === 'build' ||
        action === 'build_house' ||
        action === 'build_booths' ||
        action === 'decline_guards' ||
        action === 'accept_guards' ||
        action === 'rescue'
      ) {
        if (
          action === 'short' ||
          action === 'wide' ||
          action === 'onward' ||
          action === 'decline_guards' ||
          action === 'build_house' ||
          action === 'build_booths' ||
          action === 'build'
        ) {
          resetCh33ManualCameraOverride();
        }
        world.commandSuccothEscort(action);
      }
      if (world.currentChapter === 33) {
        refreshCh33ShowcaseUi(true);
      } else {
        actions.refreshUnifiedHud();
      }
    });
  });
}

function setCh33ScriptureDrawerOpen(open: boolean): void {
  if (isMobileViewport()) {
    if (open) actions.openMobileScrollSheet();
    else actions.closeMobileScrollSheet();
  } else {
    appEl.classList.toggle('ch33-scripture-open', open);
    appEl.classList.toggle('succoth-scripture-open', open);
    const dock = document.getElementById('scripture-dock');
    if (dock) dock.classList.toggle('hidden', !open);
  }
  const dockToggle = document.getElementById('btn-toggle-dock');
  if (dockToggle) {
    dockToggle.textContent = open ? '收起经文' : '打开经文';
    dockToggle.title = open ? '收起创世记完整经文卷轴' : '打开创世记完整经文卷轴';
  }
  if (world.currentChapter === 33) {
    world.setSuccothPausedByUi(open);
    refreshCh33ShowcaseUi(true);
  }
}

function renderCh33ShowcaseActionsHtml(state: Ch33ShowcaseState): string {
  const hideKbd = isMobileViewport();
  const kbd = (key: string) => (hideKbd ? '' : `<kbd>${key}</kbd>`);
  switch (state.phase) {
    case 'act1_arrange': {
      const slotTags = ['前列', '中列', '尽后头'];
      const groups: Array<{ key: Ch33RankGroup; keyHint: string; label: string }> = [
        { key: 'rank1', keyHint: '1', label: '使女与孩子' },
        { key: 'rank2', keyHint: '2', label: '利亚与孩子' },
        { key: 'rank3', keyHint: '3', label: '拉结与约瑟' },
      ];
      const btns = groups
        .map((g) => {
          const assignedIdx = state.rankOrder.indexOf(g.key);
          const assigned = assignedIdx >= 0;
          return `<button type="button" class="ch33-btn ${assigned ? 'is-assigned' : ''}" data-ch33-act="rank:${g.key}" ${assigned ? 'disabled' : ''}>
            ${kbd(g.keyHint)}
            <span>${g.label}</span>
            ${assigned ? `<em>${slotTags[assignedIdx]}</em>` : ''}
          </button>`;
        })
        .join('');
      const resetBtn =
        state.rankOrder.length > 0 && state.rankOrder.length < 3
          ? `<button type="button" class="ch33-btn ghost" data-ch33-act="rank:reset"><span>重排</span></button>`
          : '';
      return btns + resetBtn;
    }
    case 'act1_bow':
      if (state.bowPhase !== 'idle') {
        return `<button type="button" class="ch33-btn primary is-busy" data-ch33-act="bow" disabled>
          <span>雅各正俯伏前行中（${state.bowTargetStep} / 7）…</span>
        </button>`;
      }
      return `<button type="button" class="ch33-btn primary" data-ch33-act="bow">
        <span>俯伏在地（${state.bowCount} / 7）</span>
        ${kbd('Space')}
      </button>
      ${hideKbd ? '' : '<span class="ch33-inline-hint">或按 B / 点击沙盘上的脚印步步前行</span>'}`;
    case 'act1_embrace':
      return `<span class="ch33-inline-status">兄弟久别重逢，家眷正依次上前行礼……（创 33:4–7）</span>`;
    case 'act1_done':
      return `<button type="button" class="ch33-btn primary" data-ch33-act="next_act">
        <span>进入第二幕 · 献礼与疏割 ›</span>
        ${kbd('Enter')}
      </button>`;
    case 'act2_gift_herd':
      return `<button type="button" class="ch33-btn primary" data-ch33-act="gift_herd">
        <span>驱赶五群牲畜礼物上前</span>
        ${kbd('Enter')}
      </button>`;
    case 'act2_gift_word':
      return `<button type="button" class="ch33-btn" data-ch33-act="gift_word:minhah">
        ${kbd('1')}<span>「请收下我的礼物（minḥāh）」</span>
      </button>
      <button type="button" class="ch33-btn primary" data-ch33-act="gift_word:birkati">
        ${kbd('2')}<span>「请收下我带来给你的祝福（birkātî）」</span>
      </button>`;
    case 'act2_escort_intro':
      return `<button type="button" class="ch33-btn primary" data-ch33-act="start_escort">
        <span>请哥哥先回西珥 · 按孩童与乳畜的步履起行</span>
        ${kbd('Enter')}
      </button>`;
    case 'act2_escort_active': {
      const hud = state.escortHud;
      if (!hud) return '';
      if (hud.phase === 'choose') {
        return `<button type="button" class="ch33-btn primary" data-succoth-action="short">
          ${kbd('1')}<span>河谷捷径<em>路近 · 须照应队尾</em></span>
        </button>
        <button type="button" class="ch33-btn" data-succoth-action="wide">
          ${kbd('2')}<span>缓行宽路<em>平缓绕行 · 牧群从容</em></span>
        </button>`;
      }
      if (hud.phase === 'esau_escort_choice') {
        return `<button type="button" class="ch33-btn primary" data-succoth-action="decline_guards">
          ${kbd('1')}<span>婉谢护卫（创 33:15）</span>
        </button>
        <button type="button" class="ch33-btn" data-succoth-action="accept_guards">
          ${kbd('2')}<span>留护卫同行</span>
        </button>`;
      }
      if (hud.phase === 'walking') {
        const paceLabel = hud.strainHalted ? '放慢恢复前行' : hud.slowPace ? '恢复步速' : '放慢脚步';
        return `${hud.canRescue ? `<button type="button" class="ch33-btn primary" data-succoth-action="rescue">${kbd('R')}<span>派牧人照应掉队者</span></button>` : ''}
          <button type="button" class="ch33-btn ${hud.slowPace && !hud.strainHalted ? 'is-toggled' : ''}" data-succoth-action="pace" aria-pressed="${hud.slowPace}">
            ${kbd('P')}<span>${paceLabel}</span>
          </button>
          ${hud.canWait ? `<button type="button" class="ch33-btn" data-succoth-action="wait">${kbd('W')}<span>停步等队尾</span></button>` : ''}`;
      }
      if (hud.phase === 'waiting') {
        return hud.canRescue
          ? `<button type="button" class="ch33-btn primary" data-succoth-action="rescue">${kbd('R')}<span>派牧人照应掉队者</span></button>`
          : '<span class="ch33-inline-status">前队已停步，正等候后队与幼童会合……</span>';
      }
      if (hud.phase === 'onward') {
        return `<button type="button" class="ch33-btn primary" data-succoth-action="onward">
          <span>全队齐聚 · 继续徐行</span>${kbd('Enter')}
        </button>`;
      }
      if (hud.phase === 'ready_house') {
        return `<button type="button" class="ch33-btn primary" data-succoth-action="build_house">
          <span>为自己盖造房屋（创 33:17）</span>${kbd('Enter')}
        </button>`;
      }
      if (hud.phase === 'ready_booths') {
        return `<button type="button" class="ch33-btn primary" data-succoth-action="build_booths">
          <span>为牲畜搭棚 · 命名疏割（创 33:17）</span>${kbd('Enter')}
        </button>`;
      }
      if (hud.phase === 'done') {
        return `<button type="button" class="ch33-btn primary" data-ch33-act="next_act">
          <span>进入第三幕 · 渡河示剑筑坛 ›</span>${kbd('Enter')}
        </button>`;
      }
      return '';
    }
    case 'act2_done':
      return `<button type="button" class="ch33-btn primary" data-ch33-act="next_act">
        <span>进入第三幕 · 渡河示剑筑坛 ›</span>${kbd('Enter')}
      </button>
      <button type="button" class="ch33-btn ghost" data-ch33-act="replay_escort"><span>重玩疏割护送</span></button>`;
    case 'act3_ford':
      return state.fordWading
        ? '<span class="ch33-inline-status">全队正涉渡约旦河，水波映着迦南暮色……</span>'
        : `<button type="button" class="ch33-btn primary" data-ch33-act="ford">
            <span>涉渡约旦河 · 平安入迦南（创 33:18）</span>${kbd('Enter')}
          </button>`;
    case 'act3_silver':
      return `<button type="button" class="ch33-btn primary" data-ch33-act="silver">
        <span>称付古银（${state.silverPaid} / 100 块）</span>${kbd('Enter')}
      </button>`;
    case 'act3_altar_stones':
      return `<button type="button" class="ch33-btn primary" data-ch33-act="altar_stone">
        <span>垒起未凿原石（${state.altarStoneStep} / 3 层）</span>${kbd('Enter')}
      </button>`;
    case 'act3_altar_name':
      return `<button type="button" class="ch33-btn" data-ch33-act="altar_name:peniel">${kbd('1')}<span>毗努伊勒</span></button>
        <button type="button" class="ch33-btn primary" data-ch33-act="altar_name:el_elohe_israel">${kbd('2')}<span>伊利伊罗伊以色列</span></button>
        <button type="button" class="ch33-btn" data-ch33-act="altar_name:el_bethel">${kbd('3')}<span>伊勒伯特利</span></button>`;
    case 'act3_done':
      return `<button type="button" class="ch33-btn primary" data-ch33-act="open_review">
        <span>完成第 33 章 · 圣言回顾 ›</span>${kbd('Enter')}
      </button>
      ${
        ONLY_CH33_MODE
          ? '<button type="button" class="ch33-btn ghost" data-ch33-act="replay_ch33"><span>重玩第 33 章</span></button>'
          : '<button type="button" class="ch33-btn ghost" data-ch33-act="next_chapter"><span>进入第 34 章 ›</span></button>'
      }`;
  }
}

function handleCh33ShowcaseAction(act: string): void {
  sound.unlock();
  resetCh33ManualCameraOverride();
  if (act === 'rank:rank1' || act === 'rank:rank2' || act === 'rank:rank3') {
    world.assignCh33FamilyRank(act.slice(5) as Ch33RankGroup);
  } else if (act === 'rank:reset') {
    world.resetCh33FamilyRanks();
  } else if (act === 'bow') {
    world.triggerCh33ManualBowStep();
  } else if (act === 'next_act') {
    actions.advanceGuidedBeatOrReview();
    return;
  } else if (act === 'gift_herd') {
    world.triggerCh33GiftHerd();
  } else if (act === 'gift_word:minhah') {
    world.chooseCh33GiftWord('minhah');
  } else if (act === 'gift_word:birkati') {
    world.chooseCh33GiftWord('birkati');
  } else if (act === 'start_escort') {
    world.startCh33SuccothEscort();
  } else if (act === 'replay_escort') {
    rt.startSuccothPlaytest = true;
    actions.switchChapter(33, 1, false);
    return;
  } else if (act === 'ford') {
    world.triggerCh33JordanFord();
  } else if (act === 'silver') {
    world.triggerCh33SilverWeighStep();
  } else if (act === 'altar_stone') {
    world.triggerCh33AltarStoneStep();
  } else if (act === 'altar_name:peniel' || act === 'altar_name:el_elohe_israel' || act === 'altar_name:el_bethel') {
    world.chooseCh33AltarName(act.slice(11) as 'peniel' | 'el_elohe_israel' | 'el_bethel');
  } else if (act === 'open_review') {
    actions.openChapterReview(33, { fromCompletion: true });
    return;
  } else if (act === 'replay_ch33') {
    world.completedChapters.delete(33);
    world.resetGuidedChapterProgress(33);
    actions.switchChapter(33, 1, false);
    return;
  } else if (act === 'next_chapter') {
    if (ONLY_CH33_MODE) return;
    actions.switchChapter(34, 1, false);
    return;
  }
  refreshCh33ShowcaseUi(true);
}

function refreshCh33ShowcaseUi(force = false): void {
  if (world.currentChapter !== 33) {
    rt.lastCh33ShowcaseUiKey = null;
    rt.lastCh33ActionsUiKey = null;
    return;
  }
  const state = world.getCh33ShowcaseState();
  if (!state) return;

  const scriptureOpen = isMobileViewport()
    ? appEl.classList.contains('mobile-scroll-open')
    : appEl.classList.contains('ch33-scripture-open');
  const hud = state.escortHud;
  const reviewVisible = world.completedChapters.has(33) || state.phase === 'act3_done';
  const isMob = isMobileViewport();
  const statusSig = hud
    ? hud.statuses.map((s) => `${s.label}:${s.state}:${s.strainTier}`).join('|')
    : '';
  appEl.classList.toggle('ch33-embrace-closeup', state.phase === 'act1_embrace');
  const actionsKey = [
    state.phase,
    state.rankOrder.join(','),
    state.bowCount,
    state.bowPhase,
    state.bowTargetStep,
    state.fordWading ? 1 : 0,
    state.silverStep,
    state.altarStoneStep,
    hud?.phase ?? '',
    hud?.canRescue ? 1 : 0,
    hud?.canWait ? 1 : 0,
    hud?.slowPace ? 1 : 0,
    hud?.strainHalted ? 1 : 0,
    isMob ? 1 : 0,
  ].join('|');
  const effectiveSubtitle = rt.ch33NarratorSubtitle ?? state.subtitle;
  const fullKey = `${actionsKey}#${state.actIndex}#${state.verseRef}#${effectiveSubtitle}#${state.warningText}#${statusSig}#${scriptureOpen ? 1 : 0}#${reviewVisible ? 1 : 0}`;
  if (!force && fullKey === rt.lastCh33ShowcaseUiKey) return;
  rt.lastCh33ShowcaseUiKey = fullKey;

  const titleEl = document.getElementById('ch33-act-title');
  if (titleEl) titleEl.textContent = `创世记 33 章 · ${state.actTitle}`;

  const scBtn = document.getElementById('ch33-btn-scripture');
  if (scBtn) {
    scBtn.textContent = scriptureOpen ? '收起经文' : '经文卷轴';
    scBtn.classList.toggle('active', scriptureOpen);
  }

  const reviewBtn = document.getElementById('ch33-btn-review');
  if (reviewBtn) {
    reviewBtn.classList.toggle('hidden', !reviewVisible);
  }

  rt.ch33TopBarEl!.querySelectorAll<HTMLElement>('[data-ch33-beat]').forEach((dot) => {
    const idx = Number(dot.dataset.ch33Beat);
    dot.classList.toggle('active', idx === state.actIndex);
    const beatObj = GUIDED_CHAPTER_SCRIPTS[33]?.beats[idx];
    const done = beatObj ? beatObj.tasks.every((t) => world.completedTaskIds.has(t.id)) : false;
    dot.classList.toggle('done', done && idx !== state.actIndex);
  });

  const verseRefEl = document.getElementById('ch33-verse-ref');
  if (verseRefEl) verseRefEl.textContent = state.verseRef;

  const metaEl = document.getElementById('ch33-phase-meta');
  if (metaEl) {
    metaEl.textContent =
      state.phase === 'act1_bow'
        ? `七次俯伏 ${state.bowCount}/7`
        : state.phase === 'act2_escort_active' && hud
          ? getSuccothProgressLabel(hud)
          : state.phase === 'act3_silver'
            ? `古银 ${state.silverPaid}/100`
            : state.phase === 'act3_altar_stones'
              ? `原石 ${state.altarStoneStep}/3`
              : state.actTitle;
  }

  const subEl = document.getElementById('ch33-subtitle');
  if (subEl) subEl.textContent = effectiveSubtitle;

  const stripEl = document.getElementById('ch33-escort-strip');
  if (stripEl) {
    const showStrip = state.phase === 'act2_escort_active' && Boolean(hud && hud.statuses.length > 0);
    stripEl.classList.toggle('hidden', !showStrip);
    if (showStrip && hud) {
      const nextStripHtml = hud.statuses
        .map((item) => {
          const showTier = item.state !== '已到营地';
          const chipTone = showTier ? item.strainTier : item.state;
          const tierHtml = showTier
            ? `<i class="ch33-strain-tag" data-tier="${item.strainTier}">${item.strainTier}</i>`
            : '';
          return `<span class="ch33-status-chip" data-state="${chipTone}"><b>${item.label}</b><em>${item.state}</em>${tierHtml}</span>`;
        })
        .join('');
      if (stripEl.innerHTML !== nextStripHtml) stripEl.innerHTML = nextStripHtml;
    }
  }

  const warnEl = document.getElementById('ch33-warning-bar');
  if (warnEl) {
    const hasWarn = Boolean(state.warningText);
    warnEl.classList.toggle('hidden', !hasWarn);
    if (hasWarn && warnEl.textContent !== state.warningText) {
      warnEl.textContent = state.warningText;
    }
  }

  if (force || actionsKey !== rt.lastCh33ActionsUiKey) {
    rt.lastCh33ActionsUiKey = actionsKey;
    const actionsRow = document.getElementById('ch33-actions-row');
    if (actionsRow) {
      actionsRow.innerHTML = renderCh33ShowcaseActionsHtml(state);
      actionsRow.querySelectorAll<HTMLElement>('[data-ch33-act]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const act = btn.dataset.ch33Act;
          if (act) handleCh33ShowcaseAction(act);
        });
      });
      bindSuccothEscortActions(actionsRow);
    }
  }

  if (rt.ch33ScriptureCardEl!.classList.contains('is-visible')) {
    window.requestAnimationFrame(() => actions.positionCh33ScriptureCard());
  }
  if (rt.ch33DialogueStageEl!.classList.contains('is-visible')) {
    window.requestAnimationFrame(() => actions.positionCh33DialogueStage());
  }
}

rt.ch33TopBarEl!.querySelector('#ch33-btn-scripture')?.addEventListener('click', () => {
  sound.unlock();
  const isOpen = isMobileViewport()
    ? appEl.classList.contains('mobile-scroll-open')
    : appEl.classList.contains('ch33-scripture-open');
  setCh33ScriptureDrawerOpen(!isOpen);
});
rt.ch33TopBarEl!.querySelector('#ch33-btn-review')?.addEventListener('click', () => {
  sound.unlock();
  actions.openChapterReview(33);
});
rt.ch33TopBarEl!.querySelector('#ch33-btn-sound')?.addEventListener('click', () => {
  sound.setEnabled(!sound.isEnabled());
  if (!sound.isEnabled()) rt.ch33Voice!.stop(true);
  refreshSoundIcons();
});
rt.ch33TopBarEl!.querySelectorAll<HTMLElement>('[data-ch33-beat]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.unlock();
    const idx = Number(btn.dataset.ch33Beat);
    if (Number.isInteger(idx) && idx >= 0 && idx <= 2) {
      actions.enterGuidedBeatAndSync(33, idx, true);
    }
  });
});

function refreshSuccothEscortLiveStatus(): void {
  if (world.currentChapter === 33) {
    refreshCh33ShowcaseUi(false);
    return;
  }
  const hud = world.getSuccothEscortHud();
  if (!hud) {
    rt.lastSuccothEscortUiKey = null;
    return;
  }
  const uiKey = `${hud.phase}|${hud.canWait}|${hud.canRescue}|${hud.slowPace}`;
  if (rt.lastSuccothEscortUiKey !== uiKey) {
    rt.lastSuccothEscortUiKey = uiKey;
    actions.refreshUnifiedHud();
  }
}

  actions.renderSuccothEscortPanel = renderSuccothEscortPanel;
  actions.renderSuccothMobileActions = renderSuccothMobileActions;
  actions.bindSuccothEscortActions = bindSuccothEscortActions;
  actions.setCh33ScriptureDrawerOpen = setCh33ScriptureDrawerOpen;
  actions.renderCh33ShowcaseActionsHtml = renderCh33ShowcaseActionsHtml;
  actions.handleCh33ShowcaseAction = handleCh33ShowcaseAction;
  actions.refreshCh33ShowcaseUi = refreshCh33ShowcaseUi;
  actions.refreshSuccothEscortLiveStatus = refreshSuccothEscortLiveStatus;
}
