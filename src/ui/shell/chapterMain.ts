/**
 * chapter.html 入口（B0-6a）：所有外壳章的唯一线上入口。
 *   chapter.html?ch=N            从第 1 幕玩第 N 章
 *   chapter.html?ch=N&act=K      从第 K 幕开头起玩，之前的幕按「已完成」摆好（有 uiAct 的章 K 是界面幕号）
 *   chapter.html?ch=N&verse=V    按经文深链：由各幕声明的节号反推所在幕，再按 act 处理
 *   chapter.html?ch=N&qa=1       装 window.__game
 * 旧页面章（第 1、2、33 章等）按章名表 / 路由表（src/data/chapterNav.ts）跳它的现有入口；章号不存在回章列表；非法 act / verse 回第 1 幕，都不抛错。
 * 章数据（CHAPTER_LOADERS）与模板（TEMPLATE_LOADERS）都按需动态载入，首屏只带外壳与当前章要用的那一份。嵌入读经页（embed=1 的小条、预览态、bibgame: 消息）是 B0-6b。
 */
import './chapterPage.css';
import { chapterHref } from '../../data/chapterNav';
import { CHAPTER_LOADERS } from '../../data/chapters/index.gen';
import type { ChapterDef } from '../../data/chapters/types';
import { planChapter } from '../../game/shell/entryPlan';
import type { TemplateLoaders } from '../../game/shell/types';
import { TEMPLATE_LOADERS } from '../../game/templates/loaders';
import { mountChapterNav } from '../chapterNav/navSlot';
import { startShellApp } from './shellApp';

type ChapterLoaders = Record<number, () => Promise<{ default: ChapterDef }>>;

async function main(): Promise<void> {
  let loaders: ChapterLoaders = CHAPTER_LOADERS;
  let templateLoaders: TemplateLoaders = TEMPLATE_LOADERS;
  if (import.meta.env.DEV) {
    // 开发服里多一个假章（?ch=0）和 dev 模板；构建产物里这一支整个被去掉
    const dev = await import('./chapterDev');
    loaders = { ...loaders, ...dev.DEV_CHAPTER_LOADERS };
    templateLoaders = { ...templateLoaders, ...dev.DEV_TEMPLATE_LOADERS };
  }
  const plan = planChapter(location.search, (n) => Object.prototype.hasOwnProperty.call(loaders, n));
  if (plan.kind === 'leave') { location.replace(plan.href); return; }

  // 顶栏图标（全景、目录）：共用换章组件的图标槽；embed=1 时它自己什么都不放
  const slot = document.getElementById('shell-actions');
  if (slot) mountChapterNav(slot, { chapter: plan.ch, site: { site: 'full', runtimeOf: (n) => (Object.prototype.hasOwnProperty.call(loaders, n) ? 'shell' : undefined) } });

  const app = await startShellApp({ loaders, templates: {}, templateLoaders, chapter: plan.ch, legacyHref: (n) => chapterHref(n, { site: 'full' }) });
  if (app) document.title = `创世记第 ${app.def.id} 章 · ${app.def.title}`;
}

void main().catch((e) => { console.error('[chapter.html]', e); });
