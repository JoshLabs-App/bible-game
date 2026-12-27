/**
 * 圣经真实地理沙盘 · UI 与交互（通用多章，当前启用：出埃及记 19 章 · 西奈山）
 *
 * 数据：src/data/geography/cartridges/*.json
 * 渲染：src/engine/atlasRenderer.ts（Canvas 2.5D 等轴测）
 */

import './geoAtlas.css';
import {
  CARTRIDGES,
  CERTAINTY_COLOR,
  CERTAINTY_LABEL,
  ERA_LABEL,
  getCartridge,
  type Cartridge,
} from '../data/geography/atlasChapters';
import { AtlasRenderer, type RenderState } from '../engine/atlasRenderer';
import { Atlas3dPanel, type Map3dMarker } from '../engine/atlas/atlas3d';
import { getContinentDem, loadDem } from '../engine/atlas/levantDem';

// 启动期诊断：把未捕获错误显示到页头，避免白屏无提示
function showFatal(msg: string): void {
  const el = document.getElementById('a-sub');
  if (el) {
    el.textContent = `启动失败：${msg}`;
    el.style.color = 'var(--status-danger)';
  }
}
window.addEventListener('error', (e) => showFatal(e.message));
window.addEventListener('unhandledrejection', (e) => showFatal(String(e.reason)));

const canvas = document.getElementById('atlas-canvas') as HTMLCanvasElement;
const mapCanvas = document.getElementById('a-map3d') as HTMLCanvasElement;
const mapWrap = document.getElementById('a-map3d-wrap') as HTMLElement;
const toggle3d = document.getElementById('a-toggle-3d') as HTMLButtonElement;
const actsEl = document.getElementById('a-acts') as HTMLElement;
const actTitleEl = document.getElementById('a-act-title') as HTMLElement;
const actVerseEl = document.getElementById('a-act-verse') as HTMLElement;
const actTagEl = document.getElementById('a-act-tag') as HTMLElement;
const interactiveEl = document.getElementById('a-interactive') as HTMLElement;
const sitesEl = document.getElementById('a-sites') as HTMLElement;
const cardsEl = document.getElementById('a-cards') as HTMLElement;
const toggleRoutes = document.getElementById('a-toggle-routes') as HTMLButtonElement;
const toggleElev = document.getElementById('a-toggle-elev') as HTMLButtonElement;
const chapterSel = document.getElementById('a-chapter') as HTMLSelectElement;
const titleEl = document.getElementById('a-title') as HTMLElement;
const subEl = document.getElementById('a-sub') as HTMLElement;
const ideaEl = document.getElementById('a-idea') as HTMLElement;
const eraEl = document.getElementById('a-era') as HTMLElement;
const badgeEl = document.getElementById('a-badge') as HTMLElement;
const verseEl = document.getElementById('a-verse') as HTMLElement;
const playBtn = document.getElementById('a-play') as HTMLButtonElement;
const progressEl = document.getElementById('a-progress') as HTMLInputElement;

const state: RenderState = {
  activeAct: 0,
  selectedSiteId: null,
  hoverSiteId: null,
  showRoutes: true,
  showElevation: false,
  routeProgress: 0,
  time: 0,
};

const renderer = new AtlasRenderer(canvas);
const map3d = new Atlas3dPanel(mapCanvas);
map3d.onSelect((id) => {
  // 3D 地图点标记 → 沙盘选中同一地标
  state.selectedSiteId = id;
  const act = cartridge.acts.find((a) => a.landmarkId === id);
  if (act) state.activeAct = act.index;
  renderAll();
});

/** 从 URL 查询参数读取章节 id（?scene=galilee），便于分享直达某章。 */
function sceneFromUrl(): string {
  const raw = new URLSearchParams(window.location.search).get('scene');
  return raw && getCartridge(raw) ? raw : 'exodus';
}

let cartridge: Cartridge = getCartridge(sceneFromUrl()) ?? CARTRIDGES[0];

/* ------------------------------------------------------------ 章节切换 */

function initChapterSelect(): void {
  chapterSel.innerHTML = CARTRIDGES.map(
    (c) => `<option value="${c.id}"${c.id === cartridge.id ? ' selected' : ''}>${c.chapterTitle}</option>`,
  ).join('');
  chapterSel.addEventListener('change', () => {
    const next = getCartridge(chapterSel.value);
    if (!next) return;
    cartridge = next;
    state.activeAct = 0;
    state.selectedSiteId = next.acts[0]?.landmarkId ?? null;
    state.routeProgress = 0;
    renderer.setCartridge(cartridge);
    renderAll();
    stopAudio();
    // 同步 URL，保证可分享直达当前章节
    const url = new URL(window.location.href);
    url.searchParams.set('scene', cartridge.id);
    window.history.replaceState({}, '', url);
  });
}

/* ------------------------------------------------------------ 侧栏渲染 */

function renderActs(): void {
  actsEl.innerHTML = cartridge.acts.map(
    (a) => `<button class="a-act${a.index === state.activeAct ? ' active' : ''}" data-act="${a.index}">${a.shortLabel}</button>`,
  ).join('');
  actsEl.querySelectorAll<HTMLElement>('.a-act').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeAct = Number(btn.dataset.act);
      const act = cartridge.acts[state.activeAct];
      if (act) state.selectedSiteId = act.landmarkId;
      renderAll();
    });
  });
}

function renderActDetail(): void {
  const a = cartridge.acts[state.activeAct];
  if (!a) return;
  actTitleEl.textContent = a.title;
  actVerseEl.textContent = a.versesLabel;
  actTagEl.textContent = a.tagline;
  if (a.interactive) {
    interactiveEl.innerHTML = `<b>微互动 · ${a.interactive.promptTitle}</b><span>${a.interactive.promptHint}</span>`;
    interactiveEl.style.display = 'block';
  } else {
    interactiveEl.style.display = 'none';
  }
}

function renderSites(): void {
  sitesEl.innerHTML = cartridge.landmarks.map((s) => {
    const sel = state.selectedSiteId === s.id;
    const c = CERTAINTY_COLOR[s.certainty];
    return `<div class="a-site${sel ? ' selected' : ''}" data-site="${s.id}">
      <div class="a-site-head">
        <span class="a-dot" style="background:${c}"></span>
        <span class="a-site-name">${s.name}</span>
        <span class="a-cert" style="color:${c};border:1px solid ${c}55">${CERTAINTY_LABEL[s.certainty]}</span>
      </div>
      <div class="a-site-meta">
        <span>海拔 <em>${s.elevationMeters >= 0 ? '+' : ''}${s.elevationMeters}m</em></span>
        <span>${s.hebrewSub.split(' · ')[0]}</span>
      </div>
      <div class="a-site-detail">
        ${s.summary}
        <div class="a-site-anchor">${s.biblicalAnchor} · ${s.modernSite}</div>
      </div>
    </div>`;
  }).join('');
  sitesEl.querySelectorAll<HTMLElement>('.a-site').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.dataset.site ?? null;
      state.selectedSiteId = id;
      const act = cartridge.acts.find((a) => a.landmarkId === id);
      if (act) state.activeAct = act.index;
      renderAll();
    });
  });
}

function renderCards(): void {
  const focus = state.selectedSiteId;
  const relevant = focus ? cartridge.studyCards.filter((c) => c.focusLandmarkId === focus) : [];
  const list = relevant.length ? relevant : cartridge.studyCards;
  cardsEl.innerHTML = list.map((c) => `<div class="a-card">
    <div class="a-card-cat">${c.categoryLabel} · ${c.verses}</div>
    <div class="a-card-title">${c.title}</div>
    ${c.hebrewTerm ? `<div class="a-card-heb">${c.hebrewTerm}</div><div class="a-card-trans">${c.hebrewTranslit ?? ''} · ${c.hebrewMeaning ?? ''}</div>` : ''}
    <div class="a-card-insight">${c.oneLineInsight}</div>
    <div class="a-card-ref">${c.crossRef}</div>
  </div>`).join('');
}

/** 把当前章节的真实地标同步到 3D 地图面板（带经纬度），并把视野对到该章。 */
function syncMap3d(): void {
  const markers: Map3dMarker[] = cartridge.landmarks
    .filter((l) => l.lat !== null && l.lon !== null)
    .map((l) => ({
      id: l.id,
      lat: l.lat as number,
      lon: l.lon as number,
      label: l.name.split(' · ')[0],
      active: l.id === state.selectedSiteId,
    }));
  map3d.setMarkers(markers);

  // 视野对到本章地标群的外接框
  const pts = cartridge.landmarks.filter((l) => l.lat !== null && l.lon !== null);
  if (pts.length > 0) {
    const lats = pts.map((l) => l.lat as number);
    const lons = pts.map((l) => l.lon as number);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLon = Math.min(...lons);
    const maxLon = Math.max(...lons);
    const centerLat = (minLat + maxLat) / 2;
    const centerLon = (minLon + maxLon) / 2;
    // 视野跨度：覆盖地标外接框，并留 60% 余量；单点章节给固定跨度
    // 视野放宽：给 3D 面板留出地理上下文，而非紧贴地标
    const span = pts.length > 1
      ? Math.max(0.9, Math.max(maxLon - minLon, (maxLat - minLat) / 0.62) * 3.2)
      : 1.6;
    map3d.focus(centerLat, centerLon, span);
  }
}

function renderHeader(): void {
  titleEl.textContent = cartridge.chapterTitle;
  subEl.textContent = `${cartridge.bookName} ${cartridge.chapter} 章 · ${cartridge.subtitle}`;
  ideaEl.textContent = cartridge.bigIdea;
  eraEl.textContent = ERA_LABEL[cartridge.eraStage];
  badgeEl.innerHTML = `真实地理数据已接入 · <b>${cartridge.landmarks.length} 地点 / ${cartridge.acts.length} 幕 / ${cartridge.studyCards.length} 考据卡</b>`;
}

function renderVerse(): void {
  const act = cartridge.acts[state.activeAct];
  if (!act) return;
  const inAct = cartridge.verses.filter((v) => v.actId === act.id);
  verseEl.innerHTML = inAct
    .map((v) => `<div class="a-verse-item"><b>${cartridge.bookName} ${cartridge.chapter}:${v.verse}</b><span>${v.text}</span></div>`)
    .join('');
}

function renderAll(): void {
  renderHeader();
  renderActs();
  renderActDetail();
  renderSites();
  renderCards();
  renderVerse();
  syncMap3d();
}

/* ------------------------------------------------------------ 音频 */

let audio: HTMLAudioElement | null = null;
let playing = false;

function stopAudio(): void {
  if (audio) {
    audio.pause();
    audio.currentTime = 0;
  }
  audio = null;
  playing = false;
  playBtn.textContent = '▶ 朗读本章经文';
  playBtn.classList.remove('on');
  state.routeProgress = 0;
  progressEl.value = '0';
  verseEl.innerHTML = '';
}

playBtn.addEventListener('click', () => {
  if (playing && audio) {
    audio.pause();
    playing = false;
    playBtn.textContent = '▶ 继续朗读';
    playBtn.classList.remove('on');
    return;
  }
  audio = new Audio(cartridge.audioUrl);
  audio.addEventListener('timeupdate', () => {
    if (!audio) return;
    const t = audio.currentTime;
    progressEl.value = String(Math.min(100, (t / cartridge.durationSec) * 100));
    // 依经文时间轴推进：找到当前节并同步幕次与路线进度
    const cue = cartridge.verses.find((v) => t >= v.startSec && t < v.endSec);
    if (cue) {
      state.routeProgress = cue.routeProgress;
      const act = cartridge.acts.find((a) => a.id === cue.actId);
      if (act && act.index !== state.activeAct) {
        state.activeAct = act.index;
        state.selectedSiteId = act.landmarkId;
        renderActs();
        renderActDetail();
        renderSites();
        renderCards();
      }
    }
  });
  audio.addEventListener('ended', () => {
    playing = false;
    playBtn.textContent = '▶ 朗读本章经文';
    playBtn.classList.remove('on');
  });
  void audio.play();
  playing = true;
  playBtn.textContent = '⏸ 暂停';
  playBtn.classList.add('on');
});

progressEl.addEventListener('input', () => {
  if (!audio) return;
  audio.currentTime = (Number(progressEl.value) / 100) * cartridge.durationSec;
});

/* ------------------------------------------------------------ 交互 */

canvas.addEventListener('click', (e) => {
  const h = renderer.hitTest(e.clientX, e.clientY);
  if (h && h.kind === 'site') {
    state.selectedSiteId = h.id;
    const act = cartridge.acts.find((a) => a.landmarkId === h.id);
    if (act) state.activeAct = act.index;
    renderAll();
    // 沙盘点地标 → 3D 地图飞向同一处
    const lm = cartridge.landmarks.find((l) => l.id === h.id);
    if (lm && lm.lat !== null && lm.lon !== null) {
      const cam = map3d.getCamera();
      map3d.focus(lm.lat, lm.lon, Math.min(cam.spanLon, 0.6));
    }
  }
});

canvas.addEventListener('mousemove', (e) => {
  const h = renderer.hitTest(e.clientX, e.clientY);
  const next = h && h.kind === 'site' ? h.id : null;
  if (next !== state.hoverSiteId) {
    state.hoverSiteId = next;
    canvas.style.cursor = next ? 'pointer' : 'default';
  }
});

toggle3d.addEventListener('click', () => {
  const collapsed = mapWrap.classList.toggle('collapsed');
  toggle3d.classList.toggle('on', !collapsed);
});

toggleRoutes.addEventListener('click', () => {
  state.showRoutes = !state.showRoutes;
  toggleRoutes.classList.toggle('on', state.showRoutes);
});

toggleElev.addEventListener('click', () => {
  state.showElevation = !state.showElevation;
  toggleElev.classList.toggle('on', state.showElevation);
});

function loop(ts: number): void {
  state.time = ts;
  renderer.render(state);
  map3d.render();
  requestAnimationFrame(loop);
}

/* ------------------------------------------------------------ 启动 */

initChapterSelect();
renderer.setCartridge(cartridge);

// 真实高程与古地貌贴图：与沙盘共用，加载完成后 3D 面板即刻呈现真地形
void loadDem().then(() => {
  map3d.setDem(getContinentDem());
  syncMap3d();
});
const tex = new Image();
tex.onload = () => map3d.setTexture(tex);
tex.src = '/dem/genesis_atlas_4k.webp';
state.selectedSiteId = cartridge.acts[0]?.landmarkId ?? null;
toggleRoutes.classList.add('on');
renderAll();
requestAnimationFrame(loop);
