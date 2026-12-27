/**
 * 创世记 33 章 · 真实地理沙盘 UI 与交互
 * 数据来自 3D 圣经世界卡带，渲染为本项目 Canvas 2.5D 等轴测风格。
 */
import './geo33.css';
import {
  ACTS, CERTAINTY_COLOR, CERTAINTY_LABEL, SITES, STUDY_CARDS,
} from '../data/geography/geo33Atlas';
import { Geo33Renderer, type RenderState } from '../engine/geo33Renderer';

const canvas = document.getElementById('geo-canvas') as HTMLCanvasElement;
const actsEl = document.getElementById('g-acts') as HTMLElement;
const actTitleEl = document.getElementById('g-act-title') as HTMLElement;
const actVerseEl = document.getElementById('g-act-verse') as HTMLElement;
const actTagEl = document.getElementById('g-act-tag') as HTMLElement;
const interactiveEl = document.getElementById('g-interactive') as HTMLElement;
const sitesEl = document.getElementById('g-sites') as HTMLElement;
const cardsEl = document.getElementById('g-cards') as HTMLElement;
const toggleRoutes = document.getElementById('g-toggle-routes') as HTMLButtonElement;
const toggleElev = document.getElementById('g-toggle-elev') as HTMLButtonElement;

const state: RenderState = {
  activeAct: 0,
  selectedSiteId: null,
  hoverSiteId: null,
  showRoutes: true,
  showElevation: false,
  time: 0,
};

const renderer = new Geo33Renderer(canvas);

function renderActs(): void {
  actsEl.innerHTML = ACTS.map(
    (a) => `<button class="g-act${a.index === state.activeAct ? ' active' : ''}" data-act="${a.index}">${a.shortLabel}</button>`,
  ).join('');
  actsEl.querySelectorAll<HTMLElement>('.g-act').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeAct = Number(btn.dataset.act);
      const act = ACTS[state.activeAct];
      state.selectedSiteId = act.landmarkId;
      renderAll();
    });
  });
}

function renderActDetail(): void {
  const a = ACTS[state.activeAct];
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
  sitesEl.innerHTML = SITES.map((s) => {
    const sel = state.selectedSiteId === s.id;
    const c = CERTAINTY_COLOR[s.certainty];
    return `<div class="g-site${sel ? ' selected' : ''}" data-site="${s.id}">
      <div class="g-site-head">
        <span class="g-dot" style="background:${c}"></span>
        <span class="g-site-name">${s.name}</span>
        <span class="g-cert" style="color:${c};border:1px solid ${c}55">${CERTAINTY_LABEL[s.certainty]}</span>
      </div>
      <div class="g-site-meta">
        <span>海拔 <em>${s.elevationMeters >= 0 ? '+' : ''}${s.elevationMeters}m</em></span>
        <span>${s.hebrewSub.split(' · ')[0]}</span>
      </div>
      <div class="g-site-detail">
        ${s.summary}
        <div class="g-site-anchor">${s.biblicalAnchor} · ${s.modernSite}</div>
      </div>
    </div>`;
  }).join('');
  sitesEl.querySelectorAll<HTMLElement>('.g-site').forEach((el) => {
    el.addEventListener('click', () => {
      state.selectedSiteId = el.dataset.site ?? null;
      const idx = SITES.findIndex((s) => s.id === state.selectedSiteId);
      if (idx >= 0) state.activeAct = SITES[idx].actIndex;
      renderAll();
    });
  });
}

function renderCards(): void {
  const focus = state.selectedSiteId;
  const relevant = focus ? STUDY_CARDS.filter((c) => c.focusLandmarkId === focus) : STUDY_CARDS;
  const list = relevant.length ? relevant : STUDY_CARDS;
  cardsEl.innerHTML = list.map((c) => `<div class="g-card">
    <div class="g-card-cat">${c.categoryLabel} · ${c.verses}</div>
    <div class="g-card-title">${c.title}</div>
    ${c.hebrewTerm ? `<div class="g-card-heb">${c.hebrewTerm}</div><div class="g-card-trans">${c.hebrewTranslit ?? ''} · ${c.hebrewMeaning ?? ''}</div>` : ''}
    <div class="g-card-insight">${c.oneLineInsight}</div>
    <div class="g-card-ref">${c.crossRef}</div>
  </div>`).join('');
}

function renderAll(): void {
  renderActs();
  renderActDetail();
  renderSites();
  renderCards();
}

canvas.addEventListener('click', (e) => {
  const h = renderer.hitTest(e.clientX, e.clientY);
  if (h && h.kind === 'site') {
    state.selectedSiteId = h.id;
    const idx = SITES.findIndex((s) => s.id === h.id);
    if (idx >= 0) state.activeAct = SITES[idx].actIndex;
    renderAll();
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
  requestAnimationFrame(loop);
}

// 初始选中第一幕地标
state.selectedSiteId = ACTS[0].landmarkId;
toggleRoutes.classList.add('on');
renderAll();
requestAnimationFrame(loop);
