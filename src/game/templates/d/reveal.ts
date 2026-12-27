/**
 * 出经文的两个小口子（模板 D 分步写法用）：
 *  - showVerse：让第 v 节出现；本幕里比它小、还没出现的节先按次序补上（外壳要求升序，不能先出大的再出小的）；
 *  - echoVerse：「摸到边」时的原句：没出现过就按首次出现处理，已经出现过就发一个回顾事件 { t: 'echo', verse }（界面层淡显回顾卡；外壳目前没接，见 docs/templates/d.md「外壳变更请求」）。
 * 不做任何别的：不弹提示、不改分。
 */
import type { ShellCtx } from '../../shell/types';

export function showVerse(ctx: ShellCtx, v: number): void {
  if (ctx.verses.includes(v)) return;
  for (const x of ctx.act.verses) if (x <= v && !ctx.verses.includes(x)) ctx.reveal(x);
}

export function echoVerse(ctx: ShellCtx, v: number): void {
  if (!ctx.act.verses.includes(v)) return;
  if (ctx.verses.includes(v)) ctx.emit({ t: 'echo', verse: v });
  else showVerse(ctx, v);
}
