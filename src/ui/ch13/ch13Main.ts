/**
 * 第 13 章页面入口（B0-5b）：用外壳加载第 13 章的章数据（src/data/chapters/gen13.ts）与线上模板 D / I / A，页面行为与迁移前一致。
 * 这里只做第 13 章特有的界面层：经文署名与内联小表、声音（声音库与声音层不进首屏，页面空闲或第一次碰画面才加载）、旧名字的检查钩子。
 */
import { ch13VerseSpeaker, ch13VerseText } from '../../data/ch13/ch13Scripture';
import { AUDIO_STORAGE_KEY } from '../../audio/game/audioState';
import gen13 from '../../data/chapters/gen13';
import { templateDLite } from '../../game/templates/dLite';
import { TEMPLATE_LOADERS } from '../../game/templates/loaders';
import type { ShellEvent } from '../../game/shell/types';
import type { Ch13Compat } from './ch13Compat';
import type { Ch13Sound } from './ch13Sound';
import { startShellApp, type ShellApp } from '../shell/shellApp';

let sound: Ch13Sound | null = null;
let appUp: (a: ShellApp) => void = () => undefined;
/** 外壳起好之后才有值：页面空闲时外壳可能还没起好（机器忙时），声音层要等它，不能当场放弃。 */
const appReady = new Promise<ShellApp>((ok) => { appUp = ok; });

// 声音：声音库与声音层（约 14KB gzip）不进首屏，页面空闲后或玩家第一次碰画面时才取；
// 音频上下文只在第一次触摸抬起之后才创建（声音库自己守这条）；静音状态存 localStorage（沿用声音库的键）。
const soundBtn = document.getElementById('ch13-sound-btn') as HTMLButtonElement;
function paintSoundBtn(on: boolean): void {
  soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  soundBtn.setAttribute('aria-label', on ? '声音：开，点一下关闭' : '声音：关，点一下开启');
  soundBtn.dataset.sound = on ? 'on' : 'off';
}
try { paintSoundBtn(JSON.parse(localStorage.getItem(AUDIO_STORAGE_KEY) ?? '{}').enabled !== false); } catch { paintSoundBtn(true); }
let soundLoading: Promise<void> | null = null;
function loadSound(): Promise<void> {
  return (soundLoading ??= Promise.all([import('./ch13Sound'), import('./ch13Compat'), appReady]).then(([m, c, a]) => {
    const s = new m.Ch13Sound(a.qa, new c.Ch13Compat(a.engine));
    s.setBiome((x, y) => a.renderer.groundBiome(x, y));
    s.setView(a.canvas.clientWidth, a.canvas.clientHeight);
    s.bindButton(soundBtn);
    sound = s;
    s.onEvent({ t: 'act', act: a.engine.uiAct as 3 | 4 | 5 });
  }).catch(() => { soundLoading = null; /* 声音取不到就没有声音，游戏照玩 */ }));
}
soundBtn.addEventListener('click', () => { void loadSound().then(() => sound?.toggle()); });
const idle = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
window.addEventListener('load', () => { if (idle) idle(() => void loadSound(), { timeout: 2500 }); else setTimeout(() => void loadSound(), 1200); }, { once: true });

void startShellApp({
  loaders: {}, chapterDef: gen13, templates: { D: templateDLite }, templateLoaders: TEMPLATE_LOADERS, chapter: 13,
  verses: { text: ch13VerseText, speaker: (n) => (ch13VerseSpeaker(n) === 'abram' ? '亚伯兰' : '') },
  onEvent: (e: ShellEvent) => sound?.onEvent(e as never),
  onFirstTouch: () => { void loadSound(); },
  onFrame: (dt) => sound?.update(dt),
  onResize: (w, h) => sound?.setView(w, h),
}).then(async (a) => {
  if (!a) return;
  appUp(a);
  if (a.qa) {
    const [q, c] = await Promise.all([import('./ch13Qa'), import('./ch13Compat')]);
    q.installCh13Hook(a, new c.Ch13Compat(a.engine) as Ch13Compat, () => sound);
  }
});
