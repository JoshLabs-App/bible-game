import './ch33.css';
import '../chapterNav/chapterNav.css';
import { CH33_ACTS, CH33_DISCOVERIES, type DiscoveryId } from '../../data/ch33GameStudy';
import { Ch33GameAudio } from '../../audio/ch33GameAudio';
import { Ch33CanvasRenderer } from '../../engine/ch33/ch33CanvasRenderer';
import { Ch33GameEngine } from '../../game/ch33/ch33Engine';
import type { Ch33ActId, FamilyGroupId, PaceMode, RankSlotId, TenderUnitId } from '../../game/ch33/ch33Types';
import { mountChapterNav } from '../chapterNav/navSlot';
import { NAV_ICON_BOOK, NAV_ICON_SOUND_OFF, NAV_ICON_SOUND_ON } from '../chapterNav/navIcons';
import { getActHeading, renderDeckHtml, renderStudySheetBody } from './ch33Overlays';

const canvas = document.getElementById('ch33-canvas') as HTMLCanvasElement;
const headingEl = document.getElementById('ch33-act-heading') as HTMLElement;
const countEl = document.getElementById('val-discovery-count') as HTMLElement;
const dotsEl = document.getElementById('ch33-progress-dots') as HTMLElement;
const dialogueEl = document.getElementById('ch33-dialogue-layer') as HTMLElement;
const toastEl = document.getElementById('ch33-toast') as HTMLElement;
const discBannerEl = document.getElementById('ch33-discovery-banner') as HTMLElement;
const discBannerTitleEl = document.getElementById('ch33-disc-banner-title') as HTMLElement;
const discBannerSubEl = document.getElementById('ch33-disc-banner-sub') as HTMLElement;
const deckEl = document.getElementById('ch33-deck') as HTMLElement;
const sheetBackdropEl = document.getElementById('ch33-sheet-backdrop') as HTMLElement;
const sheetBodyEl = document.getElementById('ch33-sheet-body') as HTMLElement;
const btnOpenStudy = document.getElementById('btn-open-study') as HTMLButtonElement;
const btnCloseStudy = document.getElementById('btn-close-study') as HTMLButtonElement;
const btnToggleAudio = document.getElementById('btn-toggle-audio') as HTMLButtonElement;

(document.getElementById('icon-study') as HTMLElement).innerHTML = NAV_ICON_BOOK;
// 换章与全景：共用图标槽（embed=1 时不出现）；独立站构建里换章、全景一律跳完整站
mountChapterNav(document.getElementById('ch33-nav-slot') as HTMLElement, {
  chapter: 33,
  site: { site: import.meta.env.MODE === 'ch33only' || import.meta.env.VITE_ONLY_CH33 === '1' ? 'ch33only' : 'full' },
});

let activeSheetTab: 'discoveries' | 'scripture' | 'acts' = 'discoveries';
let focusDiscoveryId: DiscoveryId | null = null;
let discBannerTimer: number | null = null;

// 严格脏检查缓存：静帧 0 DOM 写入，彻底根除手机 60FPS 回流卡顿
let lastHeading = '';
let lastCount = '';
let lastAudioOn: boolean | null = null;
let lastDeckKey = '';
let lastDotsKey = '';
let lastDialogueKey = '';
let lastToastKey = '';
let lastLivePatchKey = '';

let activeHoldKind: 'dawn_lift' | 'walk' | 'bow' | 'ford' | null = null;
let holdStartMs = 0;
let dawnDragStartY: number | null = null;

const renderer = new Ch33CanvasRenderer(canvas);

const audio = new Ch33GameAudio((clipId) => {
  engine.notifyVoiceClipActive(clipId);
  syncDialogue();
});

const engine = new Ch33GameEngine({
  onPlayVoice: (clipId, queue) => audio.playVoice(clipId, queue ?? []),
  onStopVoice: () => audio.stopVoice(),
  onPlaySfx: (kind) => audio.playSfx(kind),
  onVibrate: (pattern) => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // ignore
    }
  },
  onDiscoveryUnlocked: (id) => showDiscoveryBanner(id),
  onDialogueChange: () => syncDialogue(),
});

function hideDiscoveryBanner(): void {
  if (discBannerTimer !== null) {
    window.clearTimeout(discBannerTimer);
    discBannerTimer = null;
  }
  discBannerEl.classList.add('hidden');
  dialogueEl.classList.remove('is-yielded');
}

function showDiscoveryBanner(id: DiscoveryId): void {
  const item = CH33_DISCOVERIES.find((d) => d.id === id);
  if (!item) return;
  focusDiscoveryId = id;
  discBannerTitleEl.textContent = `${item.title}（${item.verses}）`;
  discBannerSubEl.textContent = `${item.oneLineInsight} · 点此查看完整查考`;
  discBannerEl.classList.remove('hidden');
  dialogueEl.classList.add('is-yielded');
  if (discBannerTimer !== null) window.clearTimeout(discBannerTimer);
  discBannerTimer = window.setTimeout(hideDiscoveryBanner, 3800);
}

function openStudySheet(tab: 'discoveries' | 'scripture' | 'acts', discId: DiscoveryId | null = null): void {
  activeSheetTab = tab;
  focusDiscoveryId = discId;
  hideDiscoveryBanner();
  sheetBackdropEl.classList.remove('hidden');
  sheetBackdropEl.querySelectorAll<HTMLElement>('.ch33-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === activeSheetTab);
  });
  sheetBodyEl.innerHTML = renderStudySheetBody(activeSheetTab, engine.state, audio.isEnabled(), focusDiscoveryId);
  if (focusDiscoveryId) {
    const target = sheetBodyEl.querySelector<HTMLElement>(`[data-disc="${focusDiscoveryId}"]`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } else {
    sheetBodyEl.scrollTop = 0;
  }
}

function closeStudySheet(): void {
  sheetBackdropEl.classList.add('hidden');
}

function syncDialogue(): void {
  const d = engine.state.dialogue;
  const key = d ? `${d.speaker}|${d.verseRef}|${d.text}` : '';
  if (key === lastDialogueKey) return;
  lastDialogueKey = key;
  if (!d) {
    dialogueEl.innerHTML = '';
    return;
  }
  const esc = (raw: string) => raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  dialogueEl.innerHTML = `<article class="ch33-dlg-card" data-side="${d.side}">
    <div class="ch33-dlg-meta">${esc(d.speaker)} · ${esc(d.verseRef)}</div>
    <p class="ch33-dlg-text">${esc(d.text)}</p>
  </article>`;
}

/** 仅原地更新高频进度文字/按钮状态，绝不重建 innerHTML 吞掉手机触控！ */
function patchLiveDeckInPlace(atBowSpot: boolean): void {
  const s = engine.state;
  if (s.act === 'dawn' && s.dawnPhase === 'crouch') {
    const pct = Math.round(s.liftProgress * 100);
    const key = `dawn:${pct}`;
    if (key === lastLivePatchKey) return;
    lastLivePatchKey = key;
    const fill = deckEl.querySelector<HTMLElement>('.ch33-hold-fill');
    if (fill) fill.style.width = `${pct}%`;
    return;
  }

  if (s.act === 'bows' && s.bowsPhase === 'approach') {
    const bowPct = Math.round(s.bowHoldProgress * 100);
    const key = `bows:${s.bowCount}:${atBowSpot ? 1 : 0}:${bowPct}`;
    if (key === lastLivePatchKey) return;
    lastLivePatchKey = key;
    const fill = deckEl.querySelector<HTMLElement>('.ch33-hold-fill');
    if (fill) fill.style.width = `${bowPct}%`;
    const meta = document.getElementById('ch33-bow-meta');
    if (meta) meta.textContent = `已俯伏 ${s.bowCount} / 7 次`;
    const lead = document.getElementById('ch33-bow-lead');
    if (lead) {
      lead.textContent = atBowSpot
        ? `已抵第 ${s.bowCount + 1} 处印记——轻按或继续按住，俯伏在地`
        : '按住或轻点下方按钮，瘸步走向哥哥并一连七次俯伏';
    }
    const title = document.getElementById('ch33-bow-btn-title');
    if (title) {
      title.textContent = atBowSpot
        ? `俯伏在地（第 ${s.bowCount + 1} / 7 拜）`
        : `按住或轻点 · 瘸步上前（${s.bowCount}/7）`;
    }
    return;
  }

  if (s.act === 'pace' && s.pacePhase === 'herding') {
    const pct = Math.round(s.caravanProgress);
    const needUnit = s.tenders.find((t) => t.needsCare || t.stamina < 55);
    const key = `pace:${pct}:${s.paceMode}:${s.haltedByStrain ? 1 : 0}:${needUnit?.id ?? ''}`;
    if (key === lastLivePatchKey) return;
    lastLivePatchKey = key;
    const pctEl = document.getElementById('ch33-pace-pct');
    if (pctEl) pctEl.textContent = `路程 ${pct}% · 遇陡坡浅溪须放慢`;
    const subEl = document.getElementById('ch33-pace-sub');
    if (subEl) {
      subEl.textContent = s.haltedByStrain
        ? '队伍已停步喘息！请点「照应掉队」或切到「停步休整」恢复活力。'
        : needUnit
          ? `${needUnit.label}有些吃力——轻点画布光圈或下方「照应」安抚！`
          : '切勿盲目追赶以扫的快步，稳住稚童与母羊的节奏抵达岔路口。';
    }
    deckEl.querySelectorAll<HTMLElement>('[data-act^="pace:"]').forEach((btn) => {
      const m = btn.dataset.act?.slice(5);
      btn.classList.toggle('selected', m === s.paceMode && m !== 'rush');
      btn.classList.toggle('warn', m === 'rush' && s.paceMode === 'rush');
    });
    const sootheRow = document.getElementById('ch33-soothe-row');
    if (sootheRow) sootheRow.classList.toggle('hidden', !needUnit);
    const sootheLabel = document.getElementById('ch33-soothe-label');
    if (sootheLabel && needUnit) sootheLabel.textContent = `🔔 俯身照应 · ${needUnit.label}`;
    return;
  }

  if (s.act === 'crossroads' && s.crossroadsPhase === 'ford') {
    const pct = Math.round(s.fordProgress * 100);
    const key = `ford:${pct}`;
    if (key === lastLivePatchKey) return;
    lastLivePatchKey = key;
    const fill = deckEl.querySelector<HTMLElement>('.ch33-hold-fill');
    if (fill) fill.style.width = `${pct}%`;
    const pctEl = document.getElementById('ch33-ford-pct');
    if (pctEl) pctEl.textContent = `渡河进度 ${pct}%`;
  }
}

function syncUi(force = false): void {
  const s = engine.state;
  const atBowSpot = engine.isAtNextBowMarker();

  const nextHeading = getActHeading(s.act);
  if (nextHeading !== lastHeading) {
    lastHeading = nextHeading;
    headingEl.textContent = nextHeading;
  }

  const nextCount = `${s.discoveries.size}/6`;
  if (nextCount !== lastCount) {
    lastCount = nextCount;
    countEl.textContent = nextCount;
  }

  const audioOn = audio.isEnabled();
  if (audioOn !== lastAudioOn) {
    lastAudioOn = audioOn;
    btnToggleAudio.innerHTML = audioOn ? NAV_ICON_SOUND_ON : NAV_ICON_SOUND_OFF;
    btnToggleAudio.setAttribute('aria-pressed', String(audioOn));
  }

  const dotsKey = `${s.act}|${s.discoveries.size}`;
  if (force || dotsKey !== lastDotsKey) {
    lastDotsKey = dotsKey;
    const actOrder = CH33_ACTS.map((a) => a.id);
    const curIdx = s.act === 'epilogue' ? actOrder.length : actOrder.indexOf(s.act);
    dotsEl.innerHTML = CH33_ACTS.map((a, idx) => {
      const cls = idx === curIdx ? 'is-active' : idx < curIdx ? 'is-done' : '';
      return `<button type="button" class="ch33-dot-btn ${cls}" data-jump="${a.id}">${a.shortLabel}</button>`;
    }).join('');
  }

  const toastKey = `${s.toastText}|${s.toastTone}`;
  if (toastKey !== lastToastKey) {
    lastToastKey = toastKey;
    if (s.toastText) {
      toastEl.textContent = s.toastText;
      toastEl.dataset.tone = s.toastTone;
      toastEl.classList.remove('hidden');
    } else {
      toastEl.classList.add('hidden');
    }
  }

  syncDialogue();

  // 结构级 key（剔除所有高频进度/血条/步点变量，保证按住与点击期间 DOM 100% 稳定不重建！）
  const deckKey = [
    s.act,
    s.dawnPhase,
    s.ranksPhase,
    s.rankSlots.front,
    s.rankSlots.mid,
    s.rankSlots.back,
    s.selectedGroup,
    s.bowsPhase,
    s.bowsPhase === 'embrace' ? s.countedVerbs.join(',') : '',
    s.bowsPhase === 'family_bow' ? s.familyBowIndex : '',
    s.blessingPhase,
    s.gen27Peeked ? 1 : 0,
    s.minhahTried ? 1 : 0,
    s.pacePhase,
    s.guardsTriedAccept ? 1 : 0,
    s.crossroadsPhase,
    s.examinedSeir ? 1 : 0,
    s.examinedBethel ? 1 : 0,
    s.succothHouse ? 1 : 0,
    s.succothBooths,
    s.silverCount,
    s.altarStones,
    s.altarNameWrong,
    s.reflectionIndex,
    s.act === 'epilogue' ? s.discoveries.size : '',
  ].join('|');

  if (force || deckKey !== lastDeckKey) {
    lastDeckKey = deckKey;
    lastLivePatchKey = '';
    deckEl.classList.toggle('is-epilogue', s.act === 'epilogue');
    deckEl.innerHTML = renderDeckHtml(s, atBowSpot);
  } else {
    patchLiveDeckInPlace(atBowSpot);
  }
}

function releaseAllHolds(): void {
  const held = activeHoldKind;
  const elapsed = performance.now() - holdStartMs;
  const isQuickTap = elapsed < 260;

  activeHoldKind = null;
  dawnDragStartY = null;
  engine.setHoldingWalk(false);
  engine.setHoldingBow(false);
  engine.setHoldingFord(false);

  if (held === 'dawn_lift') {
    engine.releaseDawnLift(isQuickTap);
    syncUi(false);
  } else if (held === 'walk' && isQuickTap) {
    engine.triggerQuickStepOrBow();
    syncUi(false);
  } else if (held === 'ford' && isQuickTap) {
    engine.advanceFordStep();
    syncUi(false);
  }
}

function handleAction(act: string): void {
  audio.unlock();
  if (act === 'dawn_next') {
    engine.enterRanksFromDawn();
  } else if (act.startsWith('pick_group:')) {
    const g = act.slice(11) as FamilyGroupId;
    engine.selectFamilyGroup(g);
  } else if (act === 'confirm_ranks') {
    engine.confirmRanks();
  } else if (act === 'ranks_continue') {
    engine.applyBiblicalRanksAndContinue();
  } else if (act === 'bow_stride') {
    // 兼容键盘/自动化直接 click() 触发；真实触摸由 pointerup 的 isQuickTap 统一驱动，避免双触发
    return;
  } else if (act === 'ford_step') {
    return;
  } else if (act.startsWith('verb:')) {
    engine.tapEsauVerb(Number(act.slice(5)));
  } else if (act === 'start_family_bow') {
    engine.beginFamilyBowSequence();
  } else if (act.startsWith('goto:')) {
    engine.jumpToAct(act.slice(5) as Ch33ActId);
  } else if (act === 'apply_panim') {
    engine.applyPanimLens();
  } else if (act === 'peek_gen27') {
    engine.toggleGen27Peek();
  } else if (act === 'seal:minhah' || act === 'seal:berakah') {
    engine.chooseBlessingSeal(act.slice(5) as 'minhah' | 'berakah');
  } else if (act === 'start_herding') {
    engine.startHerding();
  } else if (act.startsWith('pace:')) {
    engine.setPaceMode(act.slice(5) as PaceMode);
  } else if (act === 'soothe_tender') {
    engine.sootheTender();
  } else if (act === 'guards:accept' || act === 'guards:decline') {
    engine.chooseEsauGuards(act.slice(7) as 'accept' | 'decline');
  } else if (act.startsWith('compass:')) {
    engine.examineCompassTarget(act.slice(8) as 'seir' | 'bethel' | 'succoth');
  } else if (act === 'succoth:house' || act === 'succoth:booth') {
    engine.buildSuccothItem(act.slice(8) as 'house' | 'booth');
  } else if (act === 'goto_ford') {
    engine.proceedToJordanFord();
  } else if (act === 'scale:silver') {
    engine.dropSilverWeight();
  } else if (act === 'goto_altar') {
    engine.proceedToAltar();
  } else if (act === 'altar:stone') {
    engine.placeAltarStone();
  } else if (act.startsWith('altar_name:')) {
    engine.chooseAltarName(act.slice(11) as 'peniel' | 'el_elohe_israel' | 'el_bethel');
  } else if (act === 'next_reflection') {
    engine.setReflectionIndex(engine.state.reflectionIndex + 1);
  } else if (act === 'open_study_discoveries') {
    openStudySheet('discoveries');
  } else if (act === 'replay_all') {
    engine.restartAll();
  }
  syncUi(false);
}

// 底部甲板事件委托
deckEl.addEventListener('click', (ev) => {
  const target = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-act], [data-open-discovery]');
  if (!target) return;
  if (target.dataset.openDiscovery) {
    const discId = target.dataset.openDiscovery as DiscoveryId;
    engine.unlockDiscovery(discId);
    openStudySheet('discoveries', discId);
    syncUi(false);
    return;
  }
  if (target.dataset.act) {
    handleAction(target.dataset.act);
  }
});

deckEl.addEventListener('pointerdown', (ev) => {
  audio.unlock();
  const holdBtn = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-hold]');
  if (!holdBtn) return;
  ev.preventDefault();
  const kind = holdBtn.dataset.hold as typeof activeHoldKind;
  activeHoldKind = kind;
  holdStartMs = performance.now();
  if (kind === 'walk') engine.setHoldingWalk(true);
  else if (kind === 'bow') engine.setHoldingBow(true);
  else if (kind === 'ford') engine.setHoldingFord(true);
});

window.addEventListener('pointerup', releaseAllHolds);
window.addEventListener('pointercancel', releaseAllHolds);

// 画布直接手势与热区交互
canvas.addEventListener('pointerdown', (ev) => {
  audio.unlock();
  const s = engine.state;
  const hit = renderer.hitTest(ev.clientX, ev.clientY);

  if (s.act === 'dawn' && s.dawnPhase === 'crouch') {
    dawnDragStartY = ev.clientY;
    activeHoldKind = 'dawn_lift';
    holdStartMs = performance.now();
    return;
  }

  if (!hit) {
    if (s.act === 'bows' && s.bowsPhase === 'approach') {
      engine.triggerQuickStepOrBow();
      syncUi(false);
    } else if (s.act === 'crossroads' && s.crossroadsPhase === 'ford') {
      engine.advanceFordStep();
      syncUi(false);
    }
    return;
  }

  if (hit.id.startsWith('slot:')) {
    engine.tapSlotInRanks(hit.id.slice(5) as RankSlotId);
  } else if (hit.id === 'bows_spot') {
    engine.triggerQuickStepOrBow();
  } else if (hit.id === 'blessing_panim_face') {
    engine.applyPanimLens();
  } else if (hit.id.startsWith('care:')) {
    engine.sootheTender(hit.id.slice(5) as TenderUnitId);
  } else if (hit.id.startsWith('compass:')) {
    engine.examineCompassTarget(hit.id.slice(8) as 'seir' | 'bethel' | 'succoth');
  } else if (hit.id === 'succoth:house' || hit.id === 'succoth:booth') {
    engine.buildSuccothItem(hit.id.slice(8) as 'house' | 'booth');
  } else if (hit.id === 'scale:silver') {
    engine.dropSilverWeight();
  } else if (hit.id === 'altar:stone') {
    engine.placeAltarStone();
  }
  syncUi(false);
});

canvas.addEventListener('pointermove', (ev) => {
  if (dawnDragStartY !== null && engine.state.act === 'dawn' && engine.state.dawnPhase === 'crouch') {
    const dy = dawnDragStartY - ev.clientY;
    if (dy > 10) {
      engine.setDawnLiftProgress(Math.max(engine.state.liftProgress, Math.min(1, dy / 95)));
    }
  }
});

// 顶栏与抽屉交互
dotsEl.addEventListener('click', (ev) => {
  audio.unlock();
  const btn = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-jump]');
  if (!btn?.dataset.jump) return;
  engine.jumpToAct(btn.dataset.jump as Ch33ActId);
  syncUi(true);
});

btnOpenStudy.addEventListener('click', () => {
  audio.unlock();
  openStudySheet('discoveries');
});

btnCloseStudy.addEventListener('click', closeStudySheet);

sheetBackdropEl.addEventListener('click', (ev) => {
  if (ev.target === sheetBackdropEl) {
    closeStudySheet();
    return;
  }
  const tabBtn = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-tab]');
  if (tabBtn?.dataset.tab) {
    openStudySheet(tabBtn.dataset.tab as 'discoveries' | 'scripture' | 'acts');
    return;
  }
  const jumpBtn = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-jump-act]');
  if (jumpBtn?.dataset.jumpAct) {
    engine.jumpToAct(jumpBtn.dataset.jumpAct as Ch33ActId);
    closeStudySheet();
    syncUi(true);
    return;
  }
  const setBtn = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-setting]');
  if (setBtn?.dataset.setting === 'toggle_sound') {
    audio.setEnabled(!audio.isEnabled());
    openStudySheet('acts');
    syncUi(false);
  } else if (setBtn?.dataset.setting === 'restart') {
    engine.restartAll();
    closeStudySheet();
    syncUi(true);
  }
});

btnToggleAudio.addEventListener('click', () => {
  audio.setEnabled(!audio.isEnabled());
  syncUi(false);
});

discBannerEl.addEventListener('click', () => {
  openStudySheet('discoveries', focusDiscoveryId);
});

// 支持 URL 参数 ?act=ranks 方便直达任意幕
try {
  const params = new URLSearchParams(window.location.search);
  const startAct = params.get('act') as Ch33ActId | null;
  if (startAct && ['dawn', 'ranks', 'bows', 'blessing', 'pace', 'crossroads', 'epilogue'].includes(startAct)) {
    engine.jumpToAct(startAct);
  }
} catch {
  // ignore
}

// 60FPS 零回流主循环
let lastTs = performance.now();
function loop(now: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;

  if (activeHoldKind === 'dawn_lift' && engine.state.act === 'dawn' && engine.state.dawnPhase === 'crouch') {
    engine.setDawnLiftProgress(engine.state.liftProgress + dt * 1.45);
  }

  engine.update(dt);
  renderer.render(engine.state);
  syncUi(false);
  window.requestAnimationFrame(loop);
}

syncUi(true);
window.requestAnimationFrame(loop);
