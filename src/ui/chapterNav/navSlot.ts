/**
 * 章节导航图标槽（所有章节页共用这一个）：页面在顶栏右侧放一个容器，这里往里放「全景」「目录」两个圆图标。
 * - 全景：location.assign(chapterPanoramaHref)；目录：第一次点才动态加载抽屉（navDrawer）。
 * - 网址带 embed=1：整体不出现（由宿主提供导航）。
 * - src/ui 不引 src/app：站点类型由页面传入。
 */
import './chapterNav.css';
import { chapterPanoramaHref, type NavSite } from '../../data/chapterNav';
import { NAV_ICON_GLOBE, NAV_ICON_LIST } from './navIcons';

export interface ChapterNavOptions {
  chapter: number;
  site: NavSite;
  /** 页面当前开着的东西要先收起时用（可选） */
  onBeforeNavigate?: () => void;
}

export function isEmbedMode(search: string = location.search): boolean {
  return new URLSearchParams(search).get('embed') === '1';
}

export function navIconButton(id: string, label: string, svg: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.id = id;
  b.className = 'nav-ib';
  b.setAttribute('aria-label', label);
  b.title = label;
  b.innerHTML = svg;
  return b;
}

/** 往容器里放两个图标；embed=1 时什么都不放，返回 null。 */
export function mountChapterNav(slot: HTMLElement, opts: ChapterNavOptions): { openDrawer: () => void } | null {
  if (isEmbedMode()) return null;
  const globe = navIconButton('nav-btn-panorama', '全景', NAV_ICON_GLOBE);
  const list = navIconButton('nav-btn-toc', '目录', NAV_ICON_LIST);
  list.setAttribute('aria-haspopup', 'dialog');
  slot.append(globe, list);

  globe.addEventListener('click', () => {
    opts.onBeforeNavigate?.();
    location.assign(chapterPanoramaHref(opts.chapter, opts.site));
  });
  let opening = false;
  const openDrawer = (): void => {
    if (opening) return;
    opening = true;
    void import('./navDrawer')
      .then((m) => m.openChapterDrawer({ chapter: opts.chapter, site: opts.site, opener: list, onBeforeNavigate: opts.onBeforeNavigate }))
      .finally(() => { opening = false; });
  };
  list.addEventListener('click', openDrawer);
  return { openDrawer };
}
