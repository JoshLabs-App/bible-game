/**
 * 《创世记》第 33 章 · 沉浸画卷伴读主控
 *
 * - 全屏无界三维透视微缩剧场 + 底部融合原典经文叙事台 + 可选同屏全章书卷对照
 * - 真人朗读 (AskBible CUV) 与静音平滑时钟双驱，支持点击六幕、拖拽二十节刻度或点选任意经节即刻跳演
 */

import '../../styles/tokens.css';
import '../../styles/immerse.css';
import { initSilentAutoUpdate } from '../../core/silentUpdate';
import {
  CH33_AUDIO_URL,
  CH33_DIRECTIONS,
  CH33_DURATION_SEC,
  CH33_FIRST_VERSE_SEC,
  CH33_MOVEMENTS,
  formatCh33VerseHtml,
  getCh33FrameAtTime,
} from '../../data/immerseCh33Director';
import { Ch33MasterpieceRenderer } from '../../engine/immerse/paintCh33Masterpiece';
import { IMMERSE_ICONS } from './immerseIcons';

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function bootCh33Immerse(): void {
  initSilentAutoUpdate();

  const root = document.getElementById('immerse-app');
  if (!root) return;

  const sp = new URLSearchParams(window.location.search);
  const initialVerse = Number(sp.get('v'));
  const matchedStart =
    initialVerse >= 1 && initialVerse <= 20
      ? CH33_DIRECTIONS[initialVerse - 1].start
      : CH33_FIRST_VERSE_SEC;

  let timeSec = matchedStart;
  let isPlaying = false;
  let isMuted = sp.get('mute') === '1';
  let hasStartedOnce = false;
  let playbackRate = 1.0;
  let scrollOpen = sp.get('scroll') === '1' || (window.innerWidth >= 1220 && sp.get('scroll') !== '0');
  let audioDrivenReady = false;
  let animTime = 0;
  let lastFrameMs = performance.now();
  let lastRenderedVerseIdx = -1;

  const audio = new Audio();
  audio.preload = 'auto';
  audio.src = CH33_AUDIO_URL;

  const renderer = new Ch33MasterpieceRenderer();

  // 生成 20 节时间刻度线百分比
  const tickMarksHtml = CH33_DIRECTIONS.map((d) => {
    const pct = ((d.start / CH33_DURATION_SEC) * 100).toFixed(2);
    return `<span class="im-tick" style="left:${pct}%"></span>`;
  }).join('');

  root.innerHTML = `
    <div class="im-cinema-col">
      <header class="im-float-top" aria-label="章节方位与工具">
        <div class="im-loc-pill">
          <span class="im-loc-dot"></span>
          <span class="im-loc-book">创世记 第三十三章</span>
          <span class="im-loc-sep"></span>
          <span class="im-loc-place" id="im-loc-place">雅博渡口南岸</span>
        </div>
        <div class="im-top-actions">
          <button type="button" class="im-chip-btn" id="btn-rate" title="切换语速">1.0x</button>
          <button type="button" class="im-chip-btn" id="btn-mute" aria-label="切换朗读或静音演绎"></button>
          <button type="button" class="im-chip-btn" id="btn-scroll-toggle" aria-label="展开或收起全章书卷">
            ${IMMERSE_ICONS.modeScroll}
            <span>全章书卷</span>
          </button>
        </div>
      </header>

      <section class="im-canvas-stage">
        <canvas class="im-canvas" id="im-canvas"></canvas>
        <div class="im-start-gate" id="im-start-gate">
          <button type="button" class="im-start-cta" id="btn-hero-start">
            ${IMMERSE_ICONS.play}
            <span>开始沉浸伴读 · 全章二十节自动演绎</span>
          </button>
        </div>
      </section>

      <section class="im-narrative-deck" aria-live="polite">
        <div class="im-deck-inner">
          <div class="im-fact-bar">
            <span class="im-fact-text" id="im-fact-text"></span>
            <span class="im-fact-ref" id="im-fact-ref">创 33:1 / 20</span>
          </div>

          <div class="im-scripture-focus">
            <p class="im-verse-main" id="im-verse-main"></p>
          </div>

          <nav class="im-movements-bar" id="im-movements-bar" aria-label="六幕叙事跳转">
            ${CH33_MOVEMENTS.map(
              (m) =>
                `<button type="button" class="im-move-pill" data-midx="${m.index}">${m.startVerse} ${m.shortTitle}</button>`
            ).join('')}
          </nav>

          <div class="im-transport-row">
            <div class="im-ctrl-group">
              <button type="button" class="im-step-circle" id="btn-prev" aria-label="上一节">${IMMERSE_ICONS.prev}</button>
              <button type="button" class="im-play-circle" id="btn-play" aria-label="播放或暂停">${IMMERSE_ICONS.play}</button>
              <button type="button" class="im-step-circle" id="btn-next" aria-label="下一节">${IMMERSE_ICONS.next}</button>
              <button type="button" class="im-step-circle" id="btn-replay" aria-label="从头重播">${IMMERSE_ICONS.replay}</button>
            </div>

            <div class="im-timeline-wrap">
              <div class="im-track-box" id="im-track-box" role="slider" aria-label="全章时间进度">
                <div class="im-track-bg">
                  <div class="im-track-fill" id="im-track-fill"></div>
                </div>
                <div class="im-track-ticks">${tickMarksHtml}</div>
              </div>
              <span class="im-time-readout" id="im-time-readout">00:05 / 03:20</span>
            </div>
          </div>
        </div>
      </section>
    </div>

    <aside class="im-scroll-drawer ${scrollOpen ? '' : 'is-closed'}" id="im-scroll-drawer" aria-label="创世记第33章和合本全文">
      <div class="im-drawer-head">
        <h2 class="im-drawer-title">创世记 第三十三章（1–20节）</h2>
        <button type="button" class="im-drawer-close" id="btn-drawer-close">收起</button>
      </div>
      <div class="im-drawer-list" id="im-drawer-list">
        ${CH33_DIRECTIONS.map(
          (d, idx) => `
            <div class="im-drawer-verse" data-vidx="${idx}">
              <span class="im-drawer-vnum">${d.verse}</span>
              <span>${d.text}</span>
            </div>
          `
        ).join('')}
      </div>
    </aside>
  `;

  const canvas = document.getElementById('im-canvas') as HTMLCanvasElement;
  const locPlaceEl = document.getElementById('im-loc-place') as HTMLElement;
  const startGateEl = document.getElementById('im-start-gate') as HTMLElement;
  const heroStartBtn = document.getElementById('btn-hero-start') as HTMLButtonElement;
  const rateBtn = document.getElementById('btn-rate') as HTMLButtonElement;
  const muteBtn = document.getElementById('btn-mute') as HTMLButtonElement;
  const scrollToggleBtn = document.getElementById('btn-scroll-toggle') as HTMLButtonElement;

  const factTextEl = document.getElementById('im-fact-text') as HTMLElement;
  const factRefEl = document.getElementById('im-fact-ref') as HTMLElement;
  const verseMainEl = document.getElementById('im-verse-main') as HTMLElement;
  const movementsBarEl = document.getElementById('im-movements-bar') as HTMLElement;

  const prevBtn = document.getElementById('btn-prev') as HTMLButtonElement;
  const playBtn = document.getElementById('btn-play') as HTMLButtonElement;
  const nextBtn = document.getElementById('btn-next') as HTMLButtonElement;
  const replayBtn = document.getElementById('btn-replay') as HTMLButtonElement;
  const trackBoxEl = document.getElementById('im-track-box') as HTMLElement;
  const trackFillEl = document.getElementById('im-track-fill') as HTMLElement;
  const timeReadoutEl = document.getElementById('im-time-readout') as HTMLElement;

  const scrollDrawerEl = document.getElementById('im-scroll-drawer') as HTMLElement;
  const drawerCloseBtn = document.getElementById('btn-drawer-close') as HTMLButtonElement;
  const drawerListEl = document.getElementById('im-drawer-list') as HTMLElement;

  function syncToolbarState(): void {
    muteBtn.innerHTML = `${isMuted ? IMMERSE_ICONS.speakerMute : IMMERSE_ICONS.speakerOn}<span>${isMuted ? '静音演' : '真人声'}</span>`;
    playBtn.innerHTML = isPlaying ? IMMERSE_ICONS.pause : IMMERSE_ICONS.play;
    rateBtn.textContent = `${playbackRate}x`;
    scrollToggleBtn.classList.toggle('is-active', scrollOpen);
    scrollDrawerEl.classList.toggle('is-closed', !scrollOpen);
    startGateEl.classList.toggle('is-hidden', hasStartedOnce || isPlaying);
  }

  function startPlayback(): void {
    hasStartedOnce = true;
    isPlaying = true;
    syncToolbarState();
    if (!isMuted) {
      audio.muted = false;
      audio.playbackRate = playbackRate;
      if (Math.abs(audio.currentTime - timeSec) > 0.5) {
        try {
          audio.currentTime = timeSec;
        } catch {
          // wait for metadata
        }
      }
      audio
        .play()
        .then(() => {
          audioDrivenReady = true;
        })
        .catch(() => {
          audioDrivenReady = false;
        });
    } else {
      audio.pause();
      audioDrivenReady = false;
    }
  }

  function pausePlayback(): void {
    isPlaying = false;
    audio.pause();
    audioDrivenReady = false;
    syncToolbarState();
  }

  function seekTo(sec: number): void {
    timeSec = Math.max(0, Math.min(CH33_DURATION_SEC - 0.1, sec));
    if (audio.readyState >= 1) {
      try {
        audio.currentTime = timeSec;
      } catch {
        // ignore
      }
    }
    refreshNarrativeDom(true);
  }

  function refreshNarrativeDom(forceScroll = false): void {
    const frame = getCh33FrameAtTime(timeSec);
    const pct = Math.max(0, Math.min(100, (timeSec / CH33_DURATION_SEC) * 100));
    trackFillEl.style.width = `${pct.toFixed(2)}%`;
    timeReadoutEl.textContent = `${formatClock(timeSec)} / ${formatClock(CH33_DURATION_SEC)}`;

    if (frame.verseIndex !== lastRenderedVerseIdx || forceScroll) {
      locPlaceEl.textContent = frame.verse.location;
      factTextEl.textContent = frame.verse.sceneFact;
      factRefEl.textContent = `创 33:${frame.verse.verse} / 20`;
      verseMainEl.innerHTML = formatCh33VerseHtml(frame.verse.verse, frame.verse.text);

      const movePills = movementsBarEl.querySelectorAll<HTMLElement>('.im-move-pill');
      movePills.forEach((pill, idx) => {
        pill.classList.toggle('is-active', idx === frame.movement.index);
        pill.classList.toggle('is-done', idx < frame.movement.index);
      });

      const verseRows = drawerListEl.querySelectorAll<HTMLElement>('.im-drawer-verse');
      verseRows.forEach((row, idx) => {
        const active = idx === frame.verseIndex;
        row.classList.toggle('is-active', active);
        if (active && scrollOpen && (frame.verseIndex !== lastRenderedVerseIdx || forceScroll)) {
          const listRect = drawerListEl.getBoundingClientRect();
          const rowRect = row.getBoundingClientRect();
          const delta = rowRect.top - listRect.top - listRect.height * 0.34;
          drawerListEl.scrollBy({ top: delta, behavior: forceScroll ? 'auto' : 'smooth' });
        }
      });

      lastRenderedVerseIdx = frame.verseIndex;
    }
  }

  // 音频生命周期绑定
  audio.addEventListener('loadedmetadata', () => {
    if (Math.abs(audio.currentTime - timeSec) > 0.5) {
      try {
        audio.currentTime = timeSec;
      } catch {
        // ignore
      }
    }
  });
  audio.addEventListener('playing', () => {
    if (!isMuted && isPlaying) audioDrivenReady = true;
  });
  audio.addEventListener('ended', () => pausePlayback());

  heroStartBtn.addEventListener('click', () => startPlayback());
  playBtn.addEventListener('click', () => {
    if (isPlaying) {
      pausePlayback();
    } else {
      if (timeSec >= CH33_DURATION_SEC - 0.6) timeSec = CH33_FIRST_VERSE_SEC;
      startPlayback();
    }
  });
  replayBtn.addEventListener('click', () => {
    seekTo(CH33_FIRST_VERSE_SEC);
    startPlayback();
  });
  prevBtn.addEventListener('click', () => {
    const f = getCh33FrameAtTime(timeSec);
    const prevIdx = Math.max(0, f.verseIndex - 1);
    seekTo(CH33_DIRECTIONS[prevIdx].start);
  });
  nextBtn.addEventListener('click', () => {
    const f = getCh33FrameAtTime(timeSec);
    const nextIdx = Math.min(CH33_DIRECTIONS.length - 1, f.verseIndex + 1);
    seekTo(CH33_DIRECTIONS[nextIdx].start);
  });

  rateBtn.addEventListener('click', () => {
    const rates = [1.0, 1.25, 0.9];
    playbackRate = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
    audio.playbackRate = playbackRate;
    syncToolbarState();
  });

  muteBtn.addEventListener('click', () => {
    isMuted = !isMuted;
    audio.muted = isMuted;
    if (isMuted) {
      audio.pause();
      audioDrivenReady = false;
    } else if (isPlaying) {
      startPlayback();
    }
    syncToolbarState();
  });

  scrollToggleBtn.addEventListener('click', () => {
    scrollOpen = !scrollOpen;
    syncToolbarState();
    if (scrollOpen) refreshNarrativeDom(true);
  });

  drawerCloseBtn.addEventListener('click', () => {
    scrollOpen = false;
    syncToolbarState();
  });

  movementsBarEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-midx]');
    if (!btn) return;
    const m = CH33_MOVEMENTS[Number(btn.dataset.midx)];
    if (!m) return;
    const first = CH33_DIRECTIONS.find((d) => d.verse === m.startVerse);
    if (first) {
      seekTo(first.start);
      if (!isPlaying) startPlayback();
    }
  });

  drawerListEl.addEventListener('click', (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('[data-vidx]');
    if (!row) return;
    const d = CH33_DIRECTIONS[Number(row.dataset.vidx)];
    if (!d) return;
    seekTo(d.start);
    if (!isPlaying) startPlayback();
    if (window.innerWidth < 768) {
      scrollOpen = false;
      syncToolbarState();
    }
  });

  // 拖拽或点按进度条
  let draggingTrack = false;
  const scrubFromPointer = (clientX: number) => {
    const r = trackBoxEl.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - r.left) / Math.max(1, r.width)));
    seekTo(ratio * CH33_DURATION_SEC);
  };
  trackBoxEl.addEventListener('pointerdown', (e) => {
    draggingTrack = true;
    trackBoxEl.setPointerCapture(e.pointerId);
    scrubFromPointer(e.clientX);
  });
  trackBoxEl.addEventListener('pointermove', (e) => {
    if (draggingTrack) scrubFromPointer(e.clientX);
  });
  trackBoxEl.addEventListener('pointerup', () => {
    draggingTrack = false;
  });

  // 暴露只读测试跳秒钩子便于无头验收逐节截图核对
  (window as unknown as { __seekCh33?: (s: number) => void }).__seekCh33 = (s: number) => {
    hasStartedOnce = true;
    pausePlayback();
    seekTo(s);
  };

  syncToolbarState();
  refreshNarrativeDom(true);

  function tick(nowMs: number): void {
    const dt = Math.min(0.1, Math.max(0, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;
    animTime += dt;

    if (isPlaying) {
      if (!isMuted && audioDrivenReady && !audio.paused && !audio.seeking) {
        timeSec = audio.currentTime;
      } else {
        timeSec += dt * playbackRate;
      }
      if (timeSec >= CH33_DURATION_SEC - 0.15) {
        timeSec = CH33_DURATION_SEC - 0.15;
        pausePlayback();
      }
      refreshNarrativeDom(false);
    }

    const frame = getCh33FrameAtTime(timeSec);
    renderer.render(canvas, frame, animTime);
    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

bootCh33Immerse();
