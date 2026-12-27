/**
 * 换章抽屉（样稿 A 第二张）：底部升起，顶部拖条；1–50 五列方格，当前章金框；当前章名与范围；上一章 / 下一章。
 * 点方格跳 chapterHref；点外面、Esc、向下划都关；打开时背景不滚动；role=dialog + 焦点管理。
 * 第一次点「目录」才动态加载本文件与 navDrawer.css。
 */
import './navDrawer.css';
import {
  CHAPTER_NAV,
  chapterHref,
  chapterNavEntry,
  nextChapter,
  prevChapter,
  type NavSite,
} from '../../data/chapterNav';
import { NAV_ICON_NEXT, NAV_ICON_PREV } from './navIcons';

export interface DrawerOptions {
  chapter: number;
  site: NavSite;
  opener?: HTMLElement;
  onBeforeNavigate?: () => void;
}

let current: { close: () => void } | null = null;

export function openChapterDrawer(opts: DrawerOptions): void {
  if (current) return;
  const { chapter, site } = opts;
  const root = document.createElement('div');
  root.className = 'nav-drawer-root';
  root.innerHTML = `
    <div class="nav-drawer-scrim"></div>
    <section class="nav-drawer" role="dialog" aria-modal="true" aria-labelledby="nav-drawer-title">
      <div class="nav-drawer-grab" aria-hidden="true"><i></i></div>
      <div class="nav-drawer-head"><b id="nav-drawer-title">切换章节</b><span>创世记 1–50 章</span></div>
      <div class="nav-drawer-grid" role="list"></div>
      <div class="nav-drawer-info"><span class="nav-drawer-cur"></span><small class="nav-drawer-range"></small></div>
      <div class="nav-drawer-pn">
        <button type="button" class="nav-drawer-pill" data-dir="prev">${NAV_ICON_PREV}<span></span></button>
        <button type="button" class="nav-drawer-pill" data-dir="next"><span></span>${NAV_ICON_NEXT}</button>
      </div>
    </section>`;
  const sheet = root.querySelector('.nav-drawer') as HTMLElement;
  const grid = root.querySelector('.nav-drawer-grid') as HTMLElement;
  const curEl = root.querySelector('.nav-drawer-cur') as HTMLElement;
  const rangeEl = root.querySelector('.nav-drawer-range') as HTMLElement;
  const entry = chapterNavEntry(chapter);
  curEl.textContent = entry ? `第 ${chapter} 章 · ${entry.title}` : `第 ${chapter} 章`;
  rangeEl.textContent = entry ? `创 ${entry.range.split(/[，；]/)[0]}` : '';

  const go = (n: number): void => {
    if (n === chapter) { close(); return; }
    opts.onBeforeNavigate?.();
    location.assign(chapterHref(n, site));
  };

  for (const e of CHAPTER_NAV) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'nav-drawer-cell' + (e.n === chapter ? ' is-current' : '');
    b.textContent = String(e.n);
    b.setAttribute('role', 'listitem');
    b.setAttribute('aria-label', `第 ${e.n} 章 ${e.title}`);
    if (e.n === chapter) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => go(e.n));
    grid.appendChild(b);
  }
  const prev = prevChapter(chapter);
  const next = nextChapter(chapter);
  const pBtn = root.querySelector('[data-dir="prev"]') as HTMLButtonElement;
  const nBtn = root.querySelector('[data-dir="next"]') as HTMLButtonElement;
  (pBtn.querySelector('span') as HTMLElement).textContent = prev ? `第 ${prev} 章` : '上一章';
  (nBtn.querySelector('span') as HTMLElement).textContent = next ? `第 ${next} 章` : '下一章';
  pBtn.disabled = prev === null;
  nBtn.disabled = next === null;
  pBtn.addEventListener('click', () => prev !== null && go(prev));
  nBtn.addEventListener('click', () => next !== null && go(next));

  // 背景不滚动
  const html = document.documentElement;
  const prevOverflow = html.style.overflow;
  html.style.overflow = 'hidden';

  const onKey = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); return; }
    if (ev.key !== 'Tab') return;
    const f = [...sheet.querySelectorAll<HTMLButtonElement>('button:not([disabled])')];
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  };
  document.addEventListener('keydown', onKey, true);
  (root.querySelector('.nav-drawer-scrim') as HTMLElement).addEventListener('click', () => close());

  // 向下划关闭：拖条与标题区跟手；内容区在滚到顶时再往下拉也算
  let startY: number | null = null;
  let dy = 0;
  const begin = (y: number): void => { startY = y; dy = 0; sheet.classList.add('is-dragging'); };
  const move = (y: number): void => {
    if (startY === null) return;
    dy = Math.max(0, y - startY);
    sheet.style.transform = `translateY(${dy}px)`;
  };
  const end = (): void => {
    if (startY === null) return;
    startY = null;
    sheet.classList.remove('is-dragging');
    if (dy > 70) close();
    else sheet.style.transform = '';
  };
  const grab = root.querySelectorAll<HTMLElement>('.nav-drawer-grab, .nav-drawer-head');
  grab.forEach((el) => {
    el.addEventListener('pointerdown', (ev) => { el.setPointerCapture(ev.pointerId); begin(ev.clientY); });
    el.addEventListener('pointermove', (ev) => move(ev.clientY));
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  });
  sheet.addEventListener('touchstart', (ev) => {
    if (sheet.scrollTop <= 0 && !(ev.target as HTMLElement).closest('.nav-drawer-grab, .nav-drawer-head')) begin(ev.touches[0].clientY);
  }, { passive: true });
  sheet.addEventListener('touchmove', (ev) => move(ev.touches[0].clientY), { passive: true });
  sheet.addEventListener('touchend', end);
  sheet.addEventListener('touchcancel', end);

  function close(): void {
    if (!current) return;
    current = null;
    document.removeEventListener('keydown', onKey, true);
    html.style.overflow = prevOverflow;
    root.remove();
    opts.opener?.focus();
  }
  current = { close };
  document.body.appendChild(root);
  requestAnimationFrame(() => root.classList.add('is-open'));
  (grid.querySelector('.is-current') as HTMLElement | null)?.focus({ preventScroll: true });
}

export function closeChapterDrawer(): void {
  current?.close();
}
