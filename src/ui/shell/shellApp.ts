/**
 * 外壳页面装配：读地址参数 → 载章数据 → 起 ShellEngine + ShellRenderer → 输入、界面同步、主循环；?qa=1 时安装 window.__game。
 * 入口文件决定「载哪些章、用哪些模板」（线上入口只给线上章与线上模板；开发入口 devMain.ts 才给假章和 dev 模板），也可以接声音等界面层的钩子。
 * 界面只有这几样，各章共用一个组件：顶栏（章名 + 幕标题）、经文卡、提示条（文字 / 方向小圆点 / 按钮）、章末卡（再玩一次）。
 * 页面 DOM 的 id / 类名沿用第 13 章旧页面的前缀 ch13-（既有剧本按它找元素）；B0-6 做 chapter.html 时统一改名。
 */
import './shell.css';
import type { ChapterDef, TemplateId } from '../../data/chapters/types';
import type { GroundMode } from '../../engine/shell/ground';
import { ShellRenderer } from '../../engine/shell/renderer';
import { resolveStartAct } from '../../game/shell/entry';
import { ShellEngine } from '../../game/shell/shell';
import type { ShellEvent, ShellView, TemplateLoaders, TemplateTable } from '../../game/shell/types';

export interface ShellAppOptions {
  loaders: Record<number, () => Promise<{ default: ChapterDef }>>;
  templates: TemplateTable;
  /** 按需载入的模板（可选）：?qa=1 时全部先取齐，QA 脚本可以任意跳幕。 */
  templateLoaders?: TemplateLoaders;
  /** 章数据直接给（线上专用页面静态引入，少一次往返）；不给就走 loaders。 */
  chapterDef?: ChapterDef;
  /** 页面固定载这一章（线上页面 ch13.html）；不给就读 ?ch=。 */
  chapter?: number;
  /** 经文来源与署名：不给就取 src/data/scripture（外壳通用来源）；第 13 章页面用自己内联的小表，免得首屏多取一个文件。 */
  verses?: { text(n: number): string; speaker?(n: number): string };
  /** 离散事件（声音等）；第一次触碰画面时的回调（声音层此时开始取）。 */
  onEvent?: (e: ShellEvent) => void;
  onFirstTouch?: () => void;
  /** 每个动画帧（真实秒数）。 */
  onFrame?: (dtReal: number) => void;
  onResize?: (w: number, h: number) => void;
  /** 章数据是旧页面章（runtime 'legacy'）时跳哪里：chapter.html 传章名表 / 路由表的地址；不给就用章数据里登记的旧页面。 */
  legacyHref?: (chapter: number) => string;
}

export interface ShellApp {
  engine: ShellEngine;
  renderer: ShellRenderer;
  canvas: HTMLCanvasElement;
  def: ChapterDef;
  qa: boolean;
}

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

async function verseTexts(def: ChapterDef): Promise<Record<number, string>> {
  if (def.devVerses) return def.devVerses;
  const data = await (await import('../../data/scripture/verses')).loadChapter(def.id);
  const out: Record<number, string> = {};
  for (const v of data.verses) out[v.v] = v.t;
  return out;
}

export async function startShellApp(o: ShellAppOptions): Promise<ShellApp | null> {
  const params = new URLSearchParams(location.search);
  const qa = params.get('qa') === '1';
  const chNum = o.chapter ?? Number(params.get('ch') ?? '0');
  const loader = o.loaders[chNum];
  const root = $('ch13-root'), titleEl = $('ch13-act-title'), kickerEl = $('ch13-kicker'), cardEl = $('ch13-card'), cardListEl = $('ch13-card-list');
  const hintEl = $('ch13-hint'), hintTextEl = $('ch13-hint-text'), chipsEl = $('ch13-chips'), btn = $<HTMLButtonElement>('ch13-hint-btn');
  const closingEl = $('ch13-closing'), closingTextEl = $('ch13-closing-text'), restartBtn = $<HTMLButtonElement>('ch13-restart-btn');
  const canvas = $<HTMLCanvasElement>('ch13-canvas');
  if (!loader && !o.chapterDef) { hintEl.classList.remove('hidden'); hintTextEl.textContent = `没有第 ${chNum} 章`; return null; }
  const def = o.chapterDef ?? (await loader!()).default;
  if (def.runtime === 'legacy') { location.replace(o.legacyHref ? o.legacyHref(def.id) : (def.legacy?.page ?? '/') + location.search); return null; }
  const texts: Record<number, string> | null = o.verses ? null : await verseTexts(def);
  const text = (n: number) => (o.verses ? o.verses.text(n) : texts![n] ?? '');
  const startAct = resolveStartAct(def, params);
  // 模板按需载入：engine 拿着同一张表，后补进来的模板它立刻能用
  const table: TemplateTable = o.templates;
  const loadTpl = async (id: TemplateId): Promise<void> => { const l = o.templateLoaders?.[id]; if (!table[id] && l) table[id] = await l(); };
  await loadTpl(def.acts[startAct]!.template);
  const restTpls = [...new Set(def.acts.map((a) => a.template))];
  const loadRest = () => Promise.all(restTpls.map(loadTpl));
  if (qa) await loadRest();
  else if (o.templateLoaders) { const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o: { timeout: number }) => void }).requestIdleCallback; if (ric) ric(() => void loadRest(), { timeout: 3000 }); else setTimeout(() => void loadRest(), 1500); }
  const groundMode: GroundMode = params.get('ground') === 'mid' ? 'mid' : 'near';

  const engine = new ShellEngine({
    def, templates: o.templates, startAct, onEvent: o.onEvent, zoomCap: groundMode === 'mid' ? 0.1 : 0,
    onVibrate: (ms) => {
      // 没有用户激活（还没真正点按过页面）时浏览器会拦截并在控制台报 Blocked：这时不调用
      const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
      if (ua && !ua.hasBeenActive) return;
      try { if (typeof navigator.vibrate === 'function') navigator.vibrate(ms); } catch { /* 不支持震动就算了 */ }
    },
  });
  const renderer = new ShellRenderer(canvas, engine, groundMode);
  if (qa) renderer.bank.qa = true; // 绘制记录只在 ?qa=1 打开

  const resize = () => { renderer.resize(); o.onResize?.(canvas.clientWidth, canvas.clientHeight); };
  resize();
  window.addEventListener('resize', resize);
  new ResizeObserver(resize).observe(canvas);

  // ---------- 输入：全程单指 ----------
  const pos = (ev: PointerEvent) => { const r = canvas.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
  canvas.addEventListener('pointerdown', (ev) => {
    const p = pos(ev);
    try { canvas.setPointerCapture(ev.pointerId); } catch { /* 合成事件没有真实指针，捕获不了也照样玩 */ }
    o.onFirstTouch?.(); // 声音：第一次碰画面就开始取（抬手时要能解锁）
    renderer.bank.warmLate(); // 玩家第一次碰画面：后面几幕的图（城区、橡树、牛的走动图）现在就开始取
    engine.pointerEvent('down', ev.pointerId, p.x, p.y);
  });
  canvas.addEventListener('pointermove', (ev) => { const p = pos(ev); engine.pointerEvent('move', ev.pointerId, p.x, p.y); });
  canvas.addEventListener('pointerup', (ev) => { const p = pos(ev); engine.pointerEvent('up', ev.pointerId, p.x, p.y); });
  canvas.addEventListener('pointercancel', (ev) => { const p = pos(ev); engine.pointerEvent('cancel', ev.pointerId, p.x, p.y); });
  btn.addEventListener('click', () => {
    // 点「继续」进下一幕：它的模板还没取回（网很慢）就先等它，不抛错
    const nx = engine.phase === 'between' ? engine.def.acts[engine.actIndex + 1] : null;
    if (nx && !table[nx.template]) void loadTpl(nx.template).then(() => engine.action());
    else engine.action();
  });
  restartBtn.addEventListener('click', () => engine.restart(0));
  cardEl.addEventListener('click', () => cardEl.classList.toggle('expanded'));
  // 切后台：放掉手指，免得回来还当手指按着
  document.addEventListener('visibilitychange', () => { if (document.hidden && engine.pointer !== null) engine.pointerEvent('cancel', engine.pointer, 0, 0); });

  // ---------- 界面同步（脏检查：没变就不写 DOM） ----------
  let lastKey = '', lastLockTries = 0, lastVerseKey = '';
  kickerEl.textContent = `创世记 ${def.id} 章`;
  const sync = (v: ShellView) => {
    const hint = v.hint;
    const showCard = v.verses.length > 0;
    const closing = v.phase === 'end';
    const key = JSON.stringify([v.uiAct, v.actTitle, hint, v.verses, showCard, closing]);
    if (key !== lastKey) {
      lastKey = key;
      titleEl.textContent = v.actTitle;
      // 经文卡
      const verseKey = v.uiAct + ':' + v.verses.join(',');
      if (verseKey !== lastVerseKey) {
        lastVerseKey = verseKey;
        cardListEl.textContent = '';
        for (const n of v.verses) {
          const wrap = document.createElement('div');
          wrap.className = 'ch13-verse';
          const ref = document.createElement('span');
          ref.className = 'ch13-verse-ref';
          const sp = o.verses?.speaker?.(n) ?? '';
          ref.textContent = (sp ? sp + ' · ' : '') + `创世记 ${def.id}:${n}`;
          const t = document.createElement('p');
          t.className = 'ch13-verse-text';
          t.textContent = text(n);
          wrap.append(ref, t);
          cardListEl.append(wrap);
        }
        cardEl.classList.remove('expanded');
        cardEl.style.animation = 'none';
        void cardEl.offsetWidth;
        cardEl.style.animation = '';
        cardEl.scrollTop = 0;
      }
      cardEl.classList.toggle('hidden', !showCard);
      // 提示条
      const showHint = !!hint && (hint.text !== '' || hint.button !== null) && !closing;
      hintEl.classList.toggle('hidden', !showHint);
      if (!hint) {
        // 没有提示了：旧句子也一起清掉（读屏软件会读到 DOM 里残留的文字）
        hintTextEl.textContent = '';
        chipsEl.textContent = '';
        btn.textContent = '';
      } else {
        hintEl.classList.toggle('locked', hint.tone === 'locked');
        hintEl.classList.toggle('strain', hint.tone === 'strain');
        hintTextEl.textContent = hint.text;
        hintTextEl.classList.toggle('hidden', hint.text === '');
        chipsEl.classList.toggle('hidden', !hint.chips);
        chipsEl.textContent = '';
        // 四个方向是「看过没有」的状态提示（不是按钮）：小圆点 + 方向字，看过的亮起
        for (const c of hint.chips ?? []) {
          const chip = document.createElement('span');
          chip.className = 'ch13-seen' + (c.on ? ' on' : '');
          chip.textContent = c.label;
          chip.setAttribute('aria-label', c.label + (c.on ? '，已看过' : '，还没看'));
          chipsEl.append(chip);
        }
        btn.classList.toggle('hidden', hint.button === null);
        if (hint.button !== null) btn.textContent = hint.button;
      }
      closingEl.classList.toggle('hidden', !closing);
      closingTextEl.textContent = `创世记 ${def.id}:${v.verseRange[0]}–${v.verseRange[1]} 到这里。`;
      root.dataset.act = String(v.uiAct);
      root.dataset.phase = v.phase;
      root.dataset.verses = v.verses.join(',');
    }
    if (v.lockTries !== lastLockTries) {
      lastLockTries = v.lockTries;
      hintEl.classList.remove('flash');
      void hintEl.offsetWidth;
      hintEl.classList.add('flash');
    }
  };

  const app: ShellApp = { engine, renderer, canvas, def, qa };
  if (qa) {
    const qaMod = await import('../../game/shell/qa');
    qaMod.installGameHook(engine, renderer);
  }
  // ---------- 主循环 ----------
  let last = performance.now();
  const frame = (now: number) => {
    // 地面还没合成好、没淡入（慢网络 / 超宽屏开场）时游戏时钟先不走：玩家没看见的东西不该已经演了起来
    const dtReal = (now - last) / 1000;
    if (renderer.groundRevealed() >= 1) engine.update(dtReal);
    last = now;
    renderer.render();
    o.onFrame?.(dtReal);
    sync(engine.getView());
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return app;
}
