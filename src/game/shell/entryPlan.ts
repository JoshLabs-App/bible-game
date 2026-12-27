/**
 * chapter.html 的「去哪一章」（B0-6a）：纯函数，不碰 DOM。外壳章在本页玩；旧页面章（第 1、2、33 章等）跳章名表 / 路由表
 * （src/data/chapterNav.ts，不另写一份）给的现有入口；章号不存在 / 不是数 → 章列表；都不抛错。起始幕的解析在 entry.ts。
 */
import { chapterHref, CHAPTER_NAV_COUNT } from '../../data/chapterNav';
import { asInt } from './entry';

/** 章列表（没有这一章时回这里）：主页自带 1–50 章目录。 */
export const CHAPTER_LIST_HREF = '/';

export type EntryPlan =
  | { kind: 'play'; ch: number }
  | { kind: 'leave'; href: string; why: 'legacy' | 'unknown' };

/** 先定去哪：外壳章在本页玩；有主沙盘 / 专属页面的章跳它的现有入口（用 chapterNav 路由表，不另写一份）；其余回章列表。 */
export function planChapter(search: string, isShellChapter: (n: number) => boolean): EntryPlan {
  const n = asInt(new URLSearchParams(search).get('ch'));
  if (n === null) return { kind: 'leave', href: CHAPTER_LIST_HREF, why: 'unknown' };
  if (isShellChapter(n)) return { kind: 'play', ch: n };
  if (n >= 1 && n <= CHAPTER_NAV_COUNT) return { kind: 'leave', href: chapterHref(n, { site: 'full' }), why: 'legacy' };
  return { kind: 'leave', href: CHAPTER_LIST_HREF, why: 'unknown' };
}

