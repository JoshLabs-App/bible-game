/**
 * 「回到第 N 章」小钮（全景视图用，所有章节页共用这一个）。
 * 位置只由 CSS 变量 --nav-back-left / --nav-back-top 控制（见 chapterNav.css），样式随 JOSHUA 选的样稿可只改 CSS。
 * src/ui 不引 src/app：地址由调用方算好传进来。
 */
import './chapterNav.css';

const ARROW =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6 4 11l5 5"/><path d="M4 11h9a6 6 0 0 1 6 6v1"/></svg>';

export function mountPanoramaBack(parent: HTMLElement, chapter: number, href: string): HTMLAnchorElement {
  const a = document.createElement('a');
  a.id = 'nav-panorama-back';
  a.className = 'nav-back-pill';
  a.href = href;
  a.setAttribute('aria-label', `回到第 ${chapter} 章`);
  a.innerHTML = `${ARROW}<span>回到第 ${chapter} 章</span>`;
  parent.appendChild(a);
  return a;
}
