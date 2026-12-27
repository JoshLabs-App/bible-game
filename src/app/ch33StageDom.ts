import {
  CH33_SCRIPTURE_CARDS,
  CH33_VOICE_CLIPS,
  Ch33ScriptureCardId,
  Ch33VoiceClipId,
} from '../audio/ch33VoicePlayer';
import { mountChapterNav } from '../ui/chapterNav/navSlot';
import {
  ONLY_CH33_MODE,
  actions,
  appEl,
  refreshSoundIcons,
  rt,
  sound,
  world,
} from './runtimeContext';

export function initCh33StageDom(): void {
// ================= 第 33 章独立游戏级极简黎明金 HUD（动态挂载，不干扰其余 49 章） =================
rt.ch33TopBarEl = document.createElement('header');
rt.ch33TopBarEl!.id = 'ch33-top-bar';
rt.ch33TopBarEl!.setAttribute('aria-label', '创世记第 33 章导航栏');
rt.ch33TopBarEl!.innerHTML = `
  <div class="ch33-top-left">
    <span class="ch33-nav-slot" id="ch33-nav-slot"></span>
    <button type="button" class="ch33-chip-btn" id="ch33-btn-scripture" title="展开或收起创世记第 33 章经文卷轴">经文卷轴</button>
  </div>
  <div class="ch33-top-center">
    <strong class="ch33-act-title" id="ch33-act-title">创世记 33 章 · 雅博渡口和解</strong>
    <div class="ch33-act-stepper" id="ch33-act-stepper" role="tablist" aria-label="第 33 章三幕进度">
      <button type="button" class="ch33-step-dot" data-ch33-beat="0"><span>①</span><em>雅博</em></button>
      <span class="ch33-step-sep">·</span>
      <button type="button" class="ch33-step-dot" data-ch33-beat="1"><span>②</span><em>疏割</em></button>
      <span class="ch33-step-sep">·</span>
      <button type="button" class="ch33-step-dot" data-ch33-beat="2"><span>③</span><em>示剑</em></button>
    </div>
  </div>
  <div class="ch33-top-right">
    <button type="button" class="ch33-chip-btn hidden" id="ch33-btn-review" title="创世记第 33 章圣言温习">温习</button>
    <button type="button" class="ch33-icon-btn" id="ch33-btn-sound" title="开关音乐与音效" aria-label="开关音乐与音效"></button>
  </div>
`;
appEl.appendChild(rt.ch33TopBarEl!);
// 换章与全景：和各章节页共用的两个图标与抽屉（embed=1 时不出现）
mountChapterNav(rt.ch33TopBarEl!.querySelector('#ch33-nav-slot') as HTMLElement, {
  chapter: 33,
  site: { site: ONLY_CH33_MODE ? 'ch33only' : 'full' },
});

rt.ch33BottomIslandEl = document.createElement('section');
rt.ch33BottomIslandEl!.id = 'ch33-bottom-island';
rt.ch33BottomIslandEl!.setAttribute('aria-label', '第 33 章交互浮岛');
rt.ch33BottomIslandEl!.innerHTML = `
  <div class="ch33-island-head">
    <span class="ch33-verse-pill" id="ch33-verse-ref">创 33:1–2</span>
    <span class="ch33-phase-meta" id="ch33-phase-meta"></span>
  </div>
  <p class="ch33-subtitle" id="ch33-subtitle"></p>
  <div class="ch33-escort-strip hidden" id="ch33-escort-strip" aria-live="polite"></div>
  <div class="ch33-warning-bar hidden" id="ch33-warning-bar" role="status"></div>
  <div class="ch33-actions-row" id="ch33-actions-row"></div>
`;
appEl.appendChild(rt.ch33BottomIslandEl!);

// 第 33 章高光经文独立浮现卡（挂于 #app 顶层，绝不放入受 max-height 限制的 #ch33-bottom-island 内）
rt.ch33ScriptureCardEl = document.createElement('aside');
rt.ch33ScriptureCardEl!.id = 'ch33-scripture-card';
rt.ch33ScriptureCardEl!.setAttribute('aria-live', 'polite');
rt.ch33ScriptureCardEl!.innerHTML = `
  <div class="ch33-sc-ref" id="ch33-sc-ref"></div>
  <p class="ch33-sc-text" id="ch33-sc-text"></p>
`;
appEl.appendChild(rt.ch33ScriptureCardEl!);

// 第 33 章原典「左一句（雅各）· 右一句（以扫）」独立剧场对话舞台（挂于 #app，紧贴底岛上方）
rt.ch33DialogueStageEl = document.createElement('section');
rt.ch33DialogueStageEl!.id = 'ch33-dialogue-stage';
rt.ch33DialogueStageEl!.setAttribute('aria-live', 'polite');
rt.ch33DialogueStageEl!.setAttribute('aria-label', '创世记第 33 章原典对话');
rt.ch33DialogueStageEl!.innerHTML = `<div class="ch33-dlg-stack" id="ch33-dlg-stack"></div>`;
appEl.appendChild(rt.ch33DialogueStageEl!);

interface Ch33DialogueEntry {
  uid: number;
  clipId: Ch33VoiceClipId;
  side: 'left' | 'right';
  speaker: string;
  verseRef: string;
  group: string;
  text: string;
  state: 'active' | 'retained';
}

let ch33DialogueSeq = 1;
let ch33DialogueEntries: Ch33DialogueEntry[] = [];
let ch33DialogueFadeTimer: number | null = null;
let ch33DialogueCleanupTimer: number | null = null;
let ch33ScriptureCardTimer: number | null = null;
let ch33ScriptureCardShownAt = 0;

function escapeCh33Html(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function positionCh33DialogueStage(): void {
  if (world.currentChapter !== 33) return;
  const appRect = appEl.getBoundingClientRect();
  const scale = appRect.height > 0 && appEl.clientHeight > 0 ? appRect.height / appEl.clientHeight : 1;
  const islandRect = rt.ch33BottomIslandEl!.getBoundingClientRect();
  const baseBottom =
    islandRect.height > 0 ? Math.max(16, Math.round((appRect.bottom - islandRect.top) / scale + 8)) : 96;
  const topBarRect = rt.ch33TopBarEl!.getBoundingClientRect();
  const stageHeight = rt.ch33DialogueStageEl!.offsetHeight || 96;
  const maxSafeBottom = Math.max(
    16,
    Math.floor((appRect.bottom - topBarRect.bottom) / scale - 8 - stageHeight)
  );
  rt.ch33DialogueStageEl!.style.bottom = `${Math.min(baseBottom, maxSafeBottom)}px`;
}

function renderCh33DialogueStage(): void {
  const stackEl = document.getElementById('ch33-dlg-stack');
  if (!stackEl) return;
  stackEl.innerHTML = ch33DialogueEntries
    .map((entry) => {
      const cls = entry.state === 'retained' ? 'ch33-dlg-line is-retained' : 'ch33-dlg-line is-active';
      return `<article class="${cls}" data-side="${entry.side}" data-clip="${entry.clipId}" data-uid="${entry.uid}">
        <div class="ch33-dlg-meta"><span class="ch33-dlg-speaker">${escapeCh33Html(entry.speaker)}</span><span class="ch33-dlg-sep">·</span><span class="ch33-dlg-verse">${escapeCh33Html(entry.verseRef)}</span></div>
        <p class="ch33-dlg-text">${escapeCh33Html(entry.text)}</p>
      </article>`;
    })
    .join('');
}

function clearCh33DialogueStage(fast = true): void {
  if (ch33DialogueFadeTimer !== null) {
    window.clearTimeout(ch33DialogueFadeTimer);
    ch33DialogueFadeTimer = null;
  }
  if (ch33DialogueCleanupTimer !== null) {
    window.clearTimeout(ch33DialogueCleanupTimer);
    ch33DialogueCleanupTimer = null;
  }
  rt.ch33DialogueStageEl!.classList.toggle('is-fast-exit', fast);
  rt.ch33DialogueStageEl!.classList.remove('is-visible');
  const finishClear = () => {
    ch33DialogueCleanupTimer = null;
    if (!rt.ch33DialogueStageEl!.classList.contains('is-visible')) {
      ch33DialogueEntries = [];
      renderCh33DialogueStage();
    }
  };
  if (fast) {
    ch33DialogueEntries = [];
    renderCh33DialogueStage();
  } else {
    ch33DialogueCleanupTimer = window.setTimeout(finishClear, 180);
  }
}

function scheduleCh33DialogueFade(delayMs = 2600): void {
  if (ch33DialogueFadeTimer !== null) {
    window.clearTimeout(ch33DialogueFadeTimer);
    ch33DialogueFadeTimer = null;
  }
  if (ch33DialogueEntries.length === 0) return;
  ch33DialogueFadeTimer = window.setTimeout(() => {
    ch33DialogueFadeTimer = null;
    clearCh33DialogueStage(false);
  }, delayMs);
}

function showCh33DialogueClip(clipId: Ch33VoiceClipId): void {
  if (world.currentChapter !== 33) return;
  const meta = CH33_VOICE_CLIPS[clipId];
  if (!meta || meta.kind !== 'dialogue' || !meta.side) return;

  if (ch33DialogueFadeTimer !== null) {
    window.clearTimeout(ch33DialogueFadeTimer);
    ch33DialogueFadeTimer = null;
  }
  if (ch33DialogueCleanupTimer !== null) {
    window.clearTimeout(ch33DialogueCleanupTimer);
    ch33DialogueCleanupTimer = null;
  }

  const group = meta.dialogueGroup ?? clipId;
  const currentGroup = ch33DialogueEntries[0]?.group;
  if (currentGroup && currentGroup !== group) {
    ch33DialogueEntries = [];
  }

  const last = ch33DialogueEntries[ch33DialogueEntries.length - 1];
  if (last && last.clipId === clipId && last.state === 'active') {
    last.uid = ch33DialogueSeq++;
  } else {
    const retained = last
      ? [{ ...last, state: 'retained' as const }]
      : [];
    ch33DialogueEntries = [
      ...retained,
      {
        uid: ch33DialogueSeq++,
        clipId,
        side: meta.side,
        speaker: meta.speaker,
        verseRef: meta.verseLabel ?? meta.verseRef ?? '创 33',
        group,
        text: meta.text,
        state: 'active',
      },
    ];
  }

  renderCh33DialogueStage();
  rt.ch33DialogueStageEl!.classList.remove('is-fast-exit');
  rt.ch33DialogueStageEl!.classList.toggle(
    'is-yielded',
    rt.ch33ScriptureCardEl!.classList.contains('is-visible')
  );
  positionCh33DialogueStage();
  rt.ch33DialogueStageEl!.classList.add('is-visible');
  window.requestAnimationFrame(() => positionCh33DialogueStage());
}

function positionCh33ScriptureCard(): void {
  if (world.currentChapter !== 33) return;
  const appRect = appEl.getBoundingClientRect();
  const scale = appRect.height > 0 && appEl.clientHeight > 0 ? appRect.height / appEl.clientHeight : 1;
  const islandRect = rt.ch33BottomIslandEl!.getBoundingClientRect();
  const baseBottom =
    islandRect.height > 0 ? Math.max(16, Math.round((appRect.bottom - islandRect.top) / scale + 10)) : 96;
  const topBarRect = rt.ch33TopBarEl!.getBoundingClientRect();
  const cardHeight = rt.ch33ScriptureCardEl!.offsetHeight || 72;
  const maxSafeBottom = Math.max(
    16,
    Math.floor((appRect.bottom - topBarRect.bottom) / scale - 8 - cardHeight)
  );
  const finalBottom = Math.min(baseBottom, maxSafeBottom);
  rt.ch33ScriptureCardEl!.style.bottom = `${finalBottom}px`;
}

function hideCh33ScriptureCard(fast = true): void {
  if (ch33ScriptureCardTimer !== null) {
    window.clearTimeout(ch33ScriptureCardTimer);
    ch33ScriptureCardTimer = null;
  }
  rt.ch33ScriptureCardEl!.classList.toggle('is-fast-exit', fast);
  rt.ch33ScriptureCardEl!.classList.remove('is-visible');
  rt.ch33DialogueStageEl!.classList.remove('is-yielded');
}

function showCh33ScriptureCard(cardId: Ch33ScriptureCardId): void {
  if (world.currentChapter !== 33) return;
  const card = CH33_SCRIPTURE_CARDS[cardId];
  if (!card) return;
  if (ch33ScriptureCardTimer !== null) {
    window.clearTimeout(ch33ScriptureCardTimer);
    ch33ScriptureCardTimer = null;
  }
  const refEl = document.getElementById('ch33-sc-ref');
  const textEl = document.getElementById('ch33-sc-text');
  if (refEl) refEl.textContent = card.refLabel;
  if (textEl) textEl.textContent = card.text;

  // 经文卡浮现期间，对话栏同步 150ms 淡隐让位，确保单时刻仅一个阅读焦点
  rt.ch33DialogueStageEl!.classList.add('is-yielded');
  rt.ch33ScriptureCardEl!.classList.remove('is-fast-exit');
  positionCh33ScriptureCard();
  // 强制重排确保连续换卡也能平滑上浮淡入
  void rt.ch33ScriptureCardEl!.offsetWidth;
  rt.ch33ScriptureCardEl!.classList.add('is-visible');
  ch33ScriptureCardShownAt = performance.now();
  sound.playScriptureCardChime();

  window.requestAnimationFrame(() => positionCh33ScriptureCard());
  ch33ScriptureCardTimer = window.setTimeout(() => {
    ch33ScriptureCardTimer = null;
    hideCh33ScriptureCard(false);
  }, 3000);
}

window.addEventListener('resize', () => {
  if (rt.ch33ScriptureCardEl!.classList.contains('is-visible')) {
    positionCh33ScriptureCard();
  }
  if (rt.ch33DialogueStageEl!.classList.contains('is-visible')) {
    positionCh33DialogueStage();
  }
});

// 玩家任意点击操作时 150ms 内淡出让位（不拦截事件、不锁操作）
window.addEventListener(
  'pointerdown',
  (ev) => {
    if (world.currentChapter !== 33) return;
    if (
      rt.ch33ScriptureCardEl!.classList.contains('is-visible') &&
      performance.now() - ch33ScriptureCardShownAt > 180
    ) {
      hideCh33ScriptureCard(true);
    }
    const target = ev.target as HTMLElement | null;
    if (target && !target.closest('button, a, input, [data-ch33-act], [data-succoth-action]')) {
      sound.unlock();
      rt.ch33Voice!.tryResumeBlockedAutoplay();
    }
  },
  { passive: true }
);

refreshSoundIcons();

  actions.positionCh33DialogueStage = positionCh33DialogueStage;
  actions.clearCh33DialogueStage = clearCh33DialogueStage;
  actions.scheduleCh33DialogueFade = scheduleCh33DialogueFade;
  actions.showCh33DialogueClip = showCh33DialogueClip;
  actions.positionCh33ScriptureCard = positionCh33ScriptureCard;
  actions.hideCh33ScriptureCard = hideCh33ScriptureCard;
  actions.showCh33ScriptureCard = showCh33ScriptureCard;
}
