import './bible.css';
import { BIBLE_CANON, type BibleCanonBook } from './data/bibleCanon';
import { LUKE_STORY } from './data/lukeStory';
import { ACTS_STORY } from './data/actsStory';
import { PAUL_JOURNEYS } from './data/paulJourneys';
import { GENRE_GUIDES, BOOK_GUIDES } from './data/genreGuides';
import { renderGenreExperience, bindGenreExperience } from './genreExperience';
import type { NTChapter, NTBeat } from './data/newTestamentTypes';

type Scripture = Record<string, Record<string, string[]>>;
type AudioManifest = Record<string, { src: string; textSha256: string; seconds: number; bytes: number; voice: string }>;
type Saved = { book: string; chapter: number; beat: number; completed: string[]; read: string[]; notes: Record<string, { verses: number[]; text: string }>; annotations: Record<string, Record<string, number[]>>; zoom: number };
declare global { interface Window { __BIBLE_TEXT__?: Scripture; __BIBLE_IMAGES__?: Record<string, string>; __BIBLE_AUDIO__?: AudioManifest; __BIBLE_LAND__?: { features: { geometry: { type: string; coordinates: number[][][][] | number[][][] } }[] } } }
const STORE = 'bible-road-v1';
const init: Saved = { book: 'LUK', chapter: 1, beat: 0, completed: [], read: [], notes: {}, annotations: {}, zoom: 1.2 };
let saved: Saved = structuredClone(init);
try {
  const s = JSON.parse(localStorage.getItem(STORE) || 'null');
  if (s && BIBLE_CANON.some(b => b.id === s.book)) {
    const numbers = (values: unknown): number[] => Array.isArray(values) ? values.filter(n => Number.isInteger(n) && n > 0) : [];
    saved.book = s.book;
    saved.chapter = Number.isInteger(s.chapter) ? s.chapter : 1;
    saved.beat = Number.isInteger(s.beat) ? s.beat : 0;
    saved.zoom = Number.isFinite(s.zoom) ? Math.max(1, Math.min(1.8, s.zoom)) : 1.2;
    for (const field of ['completed', 'read'] as const) saved[field] = Array.isArray(s[field]) ? s[field].filter((v: unknown) => typeof v === 'string') : [];
    if (s.notes && typeof s.notes === 'object') for (const [k, value] of Object.entries(s.notes)) {
      const n = value as { text?: unknown; verses?: unknown } | null;
      if (n && typeof n.text === 'string') saved.notes[k] = { text: n.text, verses: numbers(n.verses) };
    }
    if (s.annotations && typeof s.annotations === 'object') for (const [k, value] of Object.entries(s.annotations)) {
      if (value && typeof value === 'object') saved.annotations[k] = Object.fromEntries(Object.entries(value).map(([dimension, verses]) => [dimension, numbers(verses)]));
    }
  }
} catch { /* keep a usable reading session */ }
let scripture: Scripture;
let audioManifest: AudioManifest = {};
let narration: HTMLAudioElement | undefined;
let page: 'reading' | 'journeys' = 'reading';
let journeyIndex = 0; let stopIndex = 0;
let readingRange: [number, number] | undefined;
let found = false; let selected = new Set<number>(); let quizAnswer: string | null = null;
let speechRun = 0; let speaking = false;
let moveTimer: ReturnType<typeof setTimeout> | undefined;
const app = document.querySelector<HTMLDivElement>('#bible-app')!;
const esc = (v: string) => v.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const asset = (name: string) => { const path = `/newtestament/${name}`; return window.__BIBLE_IMAGES__?.[path] || path; };
const book = () => BIBLE_CANON.find(b => b.id === saved.book)!;
const authored = (): NTChapter | undefined => (saved.book === 'LUK' ? LUKE_STORY : saved.book === 'ACT' ? ACTS_STORY : []).find(c => c.chapter === saved.chapter);
const beat = (): NTBeat | undefined => authored()?.beats[saved.beat];
const key = () => `${saved.book}-${saved.chapter}`;
function persist(): boolean { try { localStorage.setItem(STORE, JSON.stringify(saved)); return true; } catch { toast('浏览器无法保存，请导出学习记录。'); return false; } }
function toast(message: string) { const t = document.querySelector<HTMLDivElement>('#toast'); if (t) { t.textContent = message; t.hidden = false; setTimeout(() => { t.hidden = true; }, 3500); } }
function loadSelection() { selected = new Set(saved.notes[key()]?.verses || []); }
function stopSpeech() { speechRun++; speaking = false; if (narration) { narration.pause(); narration.removeAttribute('src'); narration.load(); narration = undefined; } if ('speechSynthesis' in window) speechSynthesis.cancel(); document.querySelector('#speak')?.setAttribute('aria-pressed', 'false'); const b = document.querySelector('#speak'); if (b) b.textContent = '朗读经文'; }
function choose(id: string, chapter = 1, verse?: number, toVerse?: number) {
  stopSpeech(); clearTimeout(moveTimer); readingRange = verse && toVerse ? [verse, toVerse] : undefined; saved.book = id; saved.chapter = Math.max(1, Math.min(chapter, book().chapters));
  const c = authored(); saved.beat = verse && c ? Math.max(0, c.beats.findIndex(b => b.verses[0] <= verse && b.verses[1] >= verse)) : 0;
  found = !!beat() && saved.completed.includes(beat()!.id); quizAnswer = null; page = 'reading'; loadSelection(); persist(); render();
}
function sceneImage(b: NTBeat) {
  if (saved.book === 'ACT' && saved.chapter === 28 && b.verses[0] === 1) return 'malta-fire';
  if (saved.book === 'ACT' && saved.chapter === 27 && b.site === 'adriatic-sea' && b.scene === 'sea') return 'storm-sea';
  if (saved.book === 'LUK' && saved.chapter === 2 && b.verses[0] === 1) return 'manger';
  if (saved.book === 'LUK' && b.scene === 'lake') return 'lake';
  if (saved.book === 'LUK' && b.scene === 'tomb') return 'tomb';
  if (saved.book === 'LUK' && b.site === 'jericho' && b.scene === 'city') return 'jericho';
  if (saved.book === 'LUK' && b.site === 'emmaus' && b.scene === 'road') return 'emmaus';
  if (saved.book === 'ACT' && saved.chapter === 16 && b.site === 'philippi' && b.verses[0] === 13) return 'philippi';
  if (saved.book === 'ACT' && b.site === 'miletus' && b.scene === 'harbor') return 'miletus';
  if (b.scene === 'temple') return 'temple';
  if (b.scene === 'sea') return b.site === 'malta' ? 'malta' : 'neutral-sea';
  if (b.scene === 'harbor') return 'neutral-harbor';
  if (b.scene === 'prison') return 'neutral-prison';
  if (b.scene === 'road' || b.scene === 'wilderness') return 'neutral-wilderness';
  if (b.scene === 'house') return 'neutral-house';
  return 'neutral-city';
}
const casts: Record<string, string> = { '耶稣': 'jesus', '马利亚': 'mary', '约瑟': 'joseph', '施洗约翰': 'john-baptist', '彼得': 'peter', '西门彼得': 'peter', '约翰': 'john', '保罗': 'paul', '扫罗': 'paul', '巴拿巴': 'barnabas', '西拉': 'silas', '提摩太': 'timothy', '吕底亚': 'lydia', '百基拉': 'priscilla' };
function scenePortraits(b: NTBeat) { return ['sea', 'lake', 'harbor'].includes(b.scene) || sceneImage(b) === 'philippi'; }
function sceneTarget(b: NTBeat, target: NTBeat['targets'][number]) {
  if (sceneImage(b) === 'storm-sea') return { ...target, x: 0.67, y: 0.3 };
  if (sceneImage(b) === 'philippi') return { ...target, x: 0.6, y: 0.62 };
  return target;
}
function castImages(b: NTBeat) {
  return b.cast.filter(n => casts[n] && !(n === '马利亚' && saved.book === 'LUK' && saved.chapter === 10) && !(n === '约翰' && saved.book === 'LUK' && saved.chapter === 1)).slice(0, 4).map((n, i, ns) => `<div class="cast" style="left:${24 + i * 52 / Math.max(1, ns.length - 1)}%;top:${45 + i % 2 * 5}%"><img src="${asset(`cast-${casts[n]}.webp`)}" alt="${esc(n)}复原形象" onerror="this.hidden=true"><span>${esc(n)}</span></div>`).join('');
}
function header() { return `<header class="site-header"><a class="brand" href="./bible.html"><span class="brand-mark">卷</span><span>圣经之路<small>循经文，走入故事</small></span></a><nav aria-label="主导航"><button id="catalog">66 卷书架</button><button id="routes" class="${page === 'journeys' ? 'active' : ''}">保罗行程</button><a href="${location.protocol === 'file:' ? './点击直接试玩.html' : '/'}">创世记沙盘 ↗</a></nav><button id="records" class="quiet">学习记录</button></header>`; }
function render() {
  const b = book();
  saved.chapter = Math.max(1, Math.min(saved.chapter, b.chapters));
  if (authored()) saved.beat = Math.max(0, Math.min(saved.beat, authored()!.beats.length - 1));
  app.innerHTML = `${header()}<main>${page === 'journeys' ? journeyView() : readingView(b)}</main><div id="toast" role="status" hidden></div><dialog id="modal"></dialog><footer class="site-footer">和合本 · 经文为依据，复原图仅为阅读辅助 <a href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noreferrer">地图底图：Natural Earth</a></footer>`;
  bindGlobal();
  if (page === 'reading') bindReading(); else bindJourneys();
}
function chapterPicker(b: BibleCanonBook) { return `<div class="chapter-picker"><button id="prev-chapter" aria-label="上一章" ${saved.chapter <= 1 ? 'disabled' : ''}>‹</button><label><span class="sr-only">选择章节</span><select id="chapter-select">${Array.from({ length: b.chapters }, (_, i) => `<option value="${i + 1}" ${saved.chapter === i + 1 ? 'selected' : ''}>第 ${i + 1} 章</option>`).join('')}</select></label><button id="next-chapter" aria-label="下一章" ${saved.chapter >= b.chapters ? 'disabled' : ''}>›</button></div>`; }
function readingView(b: BibleCanonBook) {
  const chapter = authored(); const current = beat(); const textRange = readingRange ? { verses: readingRange } : current; const guide = GENRE_GUIDES[b.genre]; const bookGuide = BOOK_GUIDES[b.id];
  return `<section class="reading-heading"><div><span class="eyebrow">${b.testament === 'nt' ? '新约' : '旧约'} / ${esc(guide.label)}</span><h1>${esc(b.name)} <span>${chapter ? esc(chapter.title) : `第 ${saved.chapter} 章`}</span></h1><p>${esc(chapter?.summary || bookGuide.focus)}</p></div>${chapterPicker(b)}</section>
  <div class="reading-grid"><section class="experience-pane">${current && chapter ? storyView(chapter, current) : genreView(b)}
  ${current && chapter ? `<section class="context-panel"><div class="eyebrow">时间与处境</div><p><strong>${esc(chapter.time)}</strong> · ${esc(chapter.timeNote)}</p>${current.caution ? `<p class="boundary">${esc(current.caution)}</p>` : ''}<p class="muted">场景按经文关系复原，未具名地点与人物总数不由画面推定。人物为局部示意。</p></section>` : ''}</section>
  <aside class="scripture-pane"><div class="scripture-toolbar"><div><span class="eyebrow">回到原文</span><h2>${esc(b.name)} ${saved.chapter}${textRange ? `:${textRange.verses[0]}–${textRange.verses[1]}` : ''}</h2></div><button id="speak" aria-pressed="${speaking}">${speaking ? '停止朗读' : '朗读经文'}</button></div><p class="text-help">点节号选取观察依据</p><div id="scripture-text" class="scripture-text">${versesView(textRange)}</div><details class="observation-workbench" ${chapter ? '' : 'open'}><summary>整理本章线索</summary><div id="genre-workbench">${renderGenreExperience(b.genre, saved.annotations[key()] || {}, [...selected])}</div></details>${noteView()}<div class="chapter-finish"><button id="finish-chapter" class="primary">${saved.read.includes(key()) ? '本章已留足迹 ✓' : '完成本章阅读'}</button><span>${saved.read.length} 章已有足迹</span></div></aside></div>`;
}
function storyView(c: NTChapter, b: NTBeat) {
  const complete = saved.completed.includes(b.id); found = complete || found;
  const portraits = scenePortraits(b);
  const action = portraits ? `点选「${esc(b.targets[0].label)}」，观察这段经文。` : esc(b.action);
  return `<div class="beat-strip" aria-label="本章分幕">${c.beats.map((s, i) => `<button data-beat="${i}" class="${saved.beat === i ? 'current' : ''} ${saved.completed.includes(s.id) ? 'done' : ''}" aria-current="${saved.beat === i ? 'step' : 'false'}"><small>${i + 1 < 10 ? '0' : ''}${i + 1}</small>${esc(s.title)}${saved.completed.includes(s.id) ? ' ✓' : ''}</button>`).join('')}</div>
  <div class="scene-title"><div><span class="eyebrow">第 ${saved.beat + 1} 幕 / 共 ${c.beats.length} 幕</span><h2>${esc(b.title)}</h2></div><span class="place">⌖ ${esc(b.place)}</span></div>
  <div class="stage" id="stage" role="group" aria-label="${esc(b.place)}互动复原场景"><div class="scene-world" style="--scene-zoom:${saved.zoom}"><img class="scene-bg" src="${asset(`${sceneImage(b)}.webp`)}" alt="${esc(b.scene)}环境意象，不据此推定确切地点形制">${portraits ? '' : castImages(b)}${portraits ? '' : '<span id="walker" class="walker" style="left:20%;top:75%" aria-label="你的探索位置"></span>'}${b.targets.map(t => sceneTarget(b, t)).map((t, i) => `<button class="target ${complete ? 'visited' : ''}" data-target="${i}" style="left:${t.x * 100}%;top:${t.y * 100}%" aria-label="前往${esc(t.label)}"><b>${complete ? '✓' : '+'}</b><span>${esc(t.label)}</span></button>`).join('')}</div><span class="stage-caption">环境意象 · ${portraits ? '点标记观察经文' : '点地面移动，点标记观察'}</span><div class="zoom"><button id="zoom-out" aria-label="缩小场景">−</button><span>${saved.zoom.toFixed(1)}×</span><button id="zoom-in" aria-label="放大场景">＋</button></div></div>
  ${portraits ? `<div class="cast-strip" aria-label="本幕人物形象">${castImages(b)}</div>` : ''}<p class="cast-list">本幕人物：${esc(b.cast.length ? b.cast.join('、') : '本段以叙述为主')}</p><div class="story-reading" aria-live="polite"><span class="eyebrow">${found ? '观察所得' : '走近经文'}</span><p>${found ? esc(b.observation) : action}</p>${found ? `<p class="meaning">${esc(b.meaning)}</p>` : ''}<div class="story-actions"><button id="observe" class="${found ? 'quiet' : 'primary'}">${found ? '再看一次' : portraits ? '观察经文' : '走到观察点'}</button><button id="next-beat" class="${found ? 'primary' : 'quiet'}">${saved.beat === c.beats.length - 1 ? '本章回顾' : '下一幕 →'}</button></div></div>`;
}
function genreView(b: BibleCanonBook) {
  const g = GENRE_GUIDES[b.genre]; const bg = BOOK_GUIDES[b.id];
  return `<div class="genre-art"><img src="${asset(g.image)}" alt="${esc(g.label)}阅读意象"><div><span class="eyebrow">${esc(g.label)} · 细读这一章</span><h2>${esc(g.intro)}</h2></div></div><section class="genre-guide"><span class="eyebrow">${esc(b.name)}的读法</span><p>${esc(bg.context)}</p><h3>带着三个问题读</h3><ol>${g.questions.map(q => `<li>${esc(q)}</li>`).join('')}</ol><p class="practice">${esc(g.practice)}</p><p class="boundary">${esc(bg.pitfall)}</p><p class="muted">${esc(g.boundary)}</p>${b.id === 'GEN' ? `<a class="primary button" href="${location.protocol === 'file:' ? './点击直接试玩.html' : '/'}">进入创世记 50 章沙盘 →</a>` : ''}</section>`;
}
const MERGED_VERSE_MARKER_RE = /^[\s]*(?:[并並併][于於]上[节節][。.]?|[（(][见見]上[节節][）)][。.]?)[\s]*$/;
function versesView(current?: Pick<NTBeat, 'verses'>) {
  const verses = scripture[saved.book][String(saved.chapter)];
  let from = current?.verses[0] || 1; const to = current?.verses[1] || verses.length;
  while (from > 1 && MERGED_VERSE_MARKER_RE.test(verses[from - 1] || '')) from -= 1;
  const groups: Array<{ start: number; end: number; text: string }> = [];
  for (let v = from; v <= to; v++) {
    const t = verses[v - 1] || '';
    if (MERGED_VERSE_MARKER_RE.test(t) && groups.length) {
      groups[groups.length - 1]!.end = v;
      continue;
    }
    groups.push({ start: v, end: v, text: t });
  }
  if (groups.length) {
    let next = to + 1;
    while (next <= verses.length && MERGED_VERSE_MARKER_RE.test(verses[next - 1] || '')) {
      groups[groups.length - 1]!.end = next;
      next += 1;
    }
  }
  return groups.map(({ start, end, text }) => {
    const label = end > start ? `${start}-${end}` : String(start);
    return `<p class="verse ${selected.has(start) ? 'selected' : ''}" id="verse-${start}"><button class="verse-num" data-verse="${start}" aria-pressed="${selected.has(start)}" aria-label="选择第${label}节">${label}</button><span>${esc(text)}</span></p>`;
  }).join('');
}
function noteView() { return `<section class="note-panel"><label for="observation-note">我的经文观察</label><p id="selected-label">${selected.size ? `依据：${[...selected].sort((a, b) => a - b).join('、')} 节` : '选几节经文，记下你从文字中看见的线索。'}</p><textarea id="observation-note" rows="3" placeholder="谁在说话？发生了什么转折？哪些词支持你的观察？">${esc(saved.notes[key()]?.text || '')}</textarea><div class="note-actions"><button id="save-note">保存观察</button><small id="note-status" role="status"></small></div></section>`; }
function bindGlobal() {
  document.querySelector('#catalog')?.addEventListener('click', openCatalog);
  document.querySelector('#routes')?.addEventListener('click', () => { stopSpeech(); page = 'journeys'; render(); });
  document.querySelector('#records')?.addEventListener('click', openRecords);
  const modal = document.querySelector<HTMLDialogElement>('#modal')!;
  modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });
}
function saveNote(silent = false) {
  const text = document.querySelector<HTMLTextAreaElement>('#observation-note')?.value || '';
  saved.notes[key()] = { verses: [...selected].sort((a, b) => a - b), text }; const success = persist();
  if (!silent) { const s = document.querySelector('#note-status'); if (s) s.textContent = success ? '已保存在此浏览器' : '保存未成功，请导出学习记录'; }
}
function bindReading() {
  const workbench = document.querySelector<HTMLElement>('#genre-workbench')!;
  bindGenreExperience(workbench, book().genre, () => [...selected], saved.annotations[key()] || {}, next => { saved.annotations[key()] = next; persist(); });
  document.querySelector('#chapter-select')?.addEventListener('change', e => choose(saved.book, Number((e.target as HTMLSelectElement).value)));
  document.querySelector('#prev-chapter')?.addEventListener('click', () => choose(saved.book, saved.chapter - 1));
  document.querySelector('#next-chapter')?.addEventListener('click', () => choose(saved.book, saved.chapter + 1));
  document.querySelectorAll<HTMLElement>('[data-beat]').forEach(el => el.onclick = () => {
    stopSpeech(); clearTimeout(moveTimer); readingRange = undefined; saved.beat = Number(el.dataset.beat); found = saved.completed.includes(beat()!.id); persist(); render();
  });
  document.querySelectorAll<HTMLElement>('[data-target]').forEach(el => el.onclick = e => { e.stopPropagation(); observe(Number(el.dataset.target)); });
  document.querySelector('#observe')?.addEventListener('click', () => observe(0));
  document.querySelector('#next-beat')?.addEventListener('click', () => {
    if (!saved.completed.includes(beat()!.id)) { toast('先走近观察点，读完这一幕。'); return; }
    if (saved.beat < authored()!.beats.length - 1) { stopSpeech(); readingRange = undefined; saved.beat++; found = saved.completed.includes(beat()!.id); persist(); render(); } else openQuiz();
  });
  document.querySelector('#stage')?.addEventListener('click', e => {
    if ((e.target as HTMLElement).closest('button')) return;
    const world = document.querySelector<HTMLElement>('.scene-world')!; const rect = world.getBoundingClientRect();
    const x = Math.max(5, Math.min(95, ((e as MouseEvent).clientX - rect.left) / rect.width * 100));
    const y = Math.max(20, Math.min(90, ((e as MouseEvent).clientY - rect.top) / rect.height * 100)); move(x, y);
  });
  for (const [id, delta] of [['zoom-in', 0.2], ['zoom-out', -0.2]] as const) document.querySelector(`#${id}`)?.addEventListener('click', () => { saved.zoom = Math.max(1, Math.min(1.8, Math.round((saved.zoom + delta) * 10) / 10)); persist(); render(); });
  document.querySelectorAll<HTMLButtonElement>('[data-verse]').forEach(el => el.onclick = () => {
    const n = Number(el.dataset.verse); if (selected.has(n)) selected.delete(n); else selected.add(n);
    el.setAttribute('aria-pressed', String(selected.has(n))); el.closest('.verse')?.classList.toggle('selected', selected.has(n));
    document.querySelector('#selected-label')!.textContent = selected.size ? `依据：${[...selected].sort((a, b) => a - b).join('、')} 节` : '选几节经文，记下观察依据。'; saveNote(true);
    const selection = workbench.querySelector('[data-genre-selection]'); if (selection) selection.textContent = selected.size ? `已选 ${[...selected].sort((a, b) => a - b).join('、')} 节` : '先点经文节号';
  });
  document.querySelector('#save-note')?.addEventListener('click', () => saveNote());
  document.querySelector('#observation-note')?.addEventListener('input', () => saveNote(true));
  document.querySelector('#speak')?.addEventListener('click', readAloud);
  document.querySelector('#finish-chapter')?.addEventListener('click', () => {
    if (authored()) { openQuiz(); return; }
    saveNote(true); if (!selected.size || !saved.notes[key()]?.text.trim()) { toast('选取经文并记下一条观察，再为本章留下足迹。'); return; }
    if (!saved.read.includes(key())) saved.read.push(key()); persist(); render(); toast('已留下本章阅读足迹。');
  });
}
function move(x: number, y: number) { clearTimeout(moveTimer); const walker = document.querySelector<HTMLElement>('#walker'); if (walker) { walker.style.left = `${x}%`; walker.style.top = `${y}%`; } }
function observe(i: number) {
  const b = beat()!; const target = b.targets[i]; const currentKey = b.id; move(target.x * 100, target.y * 100 + 5); clearTimeout(moveTimer);
  moveTimer = setTimeout(() => { if (beat()?.id !== currentKey || page !== 'reading') return; if (!saved.completed.includes(currentKey)) saved.completed.push(currentKey); found = true; persist(); updateObservation(b); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 550);
}
function updateObservation(b: NTBeat) {
  const panel = document.querySelector('.story-reading');
  if (!panel) return;
  panel.querySelector('.eyebrow')!.textContent = '观察所得';
  panel.querySelector('p')!.textContent = b.observation;
  let meaning = panel.querySelector<HTMLParagraphElement>('.meaning');
  if (!meaning) { meaning = document.createElement('p'); meaning.className = 'meaning'; panel.querySelector('p')!.after(meaning); }
  meaning.textContent = b.meaning;
  const observeButton = document.querySelector('#observe')!; observeButton.textContent = '再看一次'; observeButton.className = 'quiet';
  document.querySelector('#next-beat')!.className = 'primary';
  document.querySelectorAll('.target').forEach(t => { t.classList.add('visited'); t.querySelector('b')!.textContent = '✓'; });
  document.querySelector(`[data-beat="${saved.beat}"]`)?.classList.add('done');
}
function openQuiz() {
  const c = authored()!;
  if (!c.beats.every(b => saved.completed.includes(b.id))) { toast('读完本章每一幕，再进入回顾。'); return; }
  const modal = document.querySelector<HTMLDialogElement>('#modal')!;
  const answers = [c.review.distractors[0], c.review.answer, c.review.distractors[1]];
  modal.innerHTML = `<div class="dialog-heading"><span class="eyebrow">${esc(book().name)} ${saved.chapter} 章 · 回顾</span><button id="close-modal" aria-label="关闭">×</button></div><h2>${esc(c.review.question)}</h2><div class="quiz-answers">${answers.map(a => `<button data-answer="${esc(a)}">${esc(a)}</button>`).join('')}</div><p id="quiz-result" role="status"></p><button id="continue-chapter" class="primary" hidden>${saved.chapter < book().chapters ? '下一章 →' : '返回书架'}</button>`;
  modal.showModal(); modal.querySelector('#close-modal')!.addEventListener('click', () => modal.close());
  modal.querySelectorAll<HTMLButtonElement>('[data-answer]').forEach(el => el.onclick = () => {
    quizAnswer = el.dataset.answer!; const correct = quizAnswer === c.review.answer;
    modal.querySelector('#quiz-result')!.textContent = correct ? `✓ ${c.review.explanation}` : `再回看经文。${c.review.explanation}`;
    el.classList.toggle('correct', correct);
    if (correct) { if (!saved.read.includes(key())) saved.read.push(key()); persist(); (modal.querySelector('#continue-chapter') as HTMLButtonElement).hidden = false; }
  });
  modal.querySelector('#continue-chapter')!.addEventListener('click', () => { modal.close(); if (saved.chapter < book().chapters) choose(saved.book, saved.chapter + 1); else openCatalog(); });
}
function openCatalog() { clearTimeout(moveTimer);
  const modal = document.querySelector<HTMLDialogElement>('#modal')!;
  modal.className = 'catalog-dialog';
  modal.innerHTML = `<div class="dialog-heading"><div><span class="eyebrow">一部圣经 · 多种文体</span><h2>展开 66 卷书架</h2></div><button id="close-modal" aria-label="关闭书架">×</button></div><p>每卷均有完整经文、文体导读和观察记录。路加福音、使徒行传另有逐幕探索；创世记进入原有沙盘。</p><input id="book-search" type="search" placeholder="查找书卷，例如：路加、诗篇、Romans" aria-label="查找书卷"><div class="catalog-groups">${(['ot', 'nt'] as const).map(testament => `<section><h3>${testament === 'ot' ? '旧约 · 39 卷' : '新约 · 27 卷'}</h3><div class="book-grid">${BIBLE_CANON.filter(b => b.testament === testament).map(b => `<button data-book="${b.id}" data-search="${esc(`${b.name} ${b.english} ${b.slug}`.toLowerCase())}"><span>${esc(b.name)}</span><small>${GENRE_GUIDES[b.genre].label} · ${b.chapters} 章</small>${b.id === 'GEN' || b.id === 'LUK' || b.id === 'ACT' ? '<i>含场景探索</i>' : ''}</button>`).join('')}</div></section>`).join('')}</div><p id="search-empty" hidden>没有找到这卷书。可用中文书名或英文名查找。</p>`;
  modal.showModal(); modal.querySelector('#close-modal')!.addEventListener('click', () => modal.close());
  modal.querySelectorAll<HTMLButtonElement>('[data-book]').forEach(el => el.onclick = () => { modal.close(); choose(el.dataset.book!); });
  modal.querySelector('#book-search')!.addEventListener('input', e => {
    const query = (e.target as HTMLInputElement).value.trim().toLowerCase(); let count = 0;
    modal.querySelectorAll<HTMLButtonElement>('[data-book]').forEach(el => { el.hidden = !el.dataset.search!.includes(query); if (!el.hidden) count++; });
    (modal.querySelector('#search-empty') as HTMLElement).hidden = count > 0;
  });
}
function openRecords() { clearTimeout(moveTimer);
  const modal = document.querySelector<HTMLDialogElement>('#modal')!; modal.className = '';
  const notes = Object.entries(saved.notes).filter(([, n]) => n.text.trim());
  modal.innerHTML = `<div class="dialog-heading"><h2>我的学习足迹</h2><button id="close-modal" aria-label="关闭">×</button></div><p>已完成 ${saved.read.length} 章阅读 · 观察 ${saved.completed.length} 幕 · 保存 ${notes.length} 条记录</p><p>记录保存在当前浏览器，导出可以保留独立副本。</p><div class="records-list">${notes.length ? notes.map(([k, n]) => { const [id, chapter] = k.split('-'); return `<button data-record="${k}"><strong>${esc(BIBLE_CANON.find(b => b.id === id)?.name || id)} ${chapter} 章</strong><span>${esc(n.text.slice(0, 100))}</span></button>`; }).join('') : '<p>选择经文并写下观察，你的足迹会出现在这里。</p>'}</div><button id="export-records" class="primary">导出学习记录</button>`;
  modal.showModal(); modal.querySelector('#close-modal')!.addEventListener('click', () => modal.close());
  modal.querySelectorAll<HTMLButtonElement>('[data-record]').forEach(el => el.onclick = () => { const [id, n] = el.dataset.record!.split('-'); modal.close(); choose(id, Number(n)); });
  modal.querySelector('#export-records')!.addEventListener('click', () => { const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), ...saved }, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = '圣经之路-学习记录.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); });
}
function readAloud() {
  if (speaking) { stopSpeech(); return; }
  const track = !readingRange && beat() ? audioManifest[beat()!.id] : undefined;
  if (track) {
    const run = ++speechRun; speaking = true;
    const button = document.querySelector('#speak')!; button.textContent = '停止朗读'; button.setAttribute('aria-pressed', 'true');
    const media = new Audio(track.src); narration = media;
    media.onended = () => { if (run === speechRun) stopSpeech(); };
    let failed = false;
    const fallback = () => { if (failed || run !== speechRun) return; failed = true; stopSpeech(); speakText(); };
    media.onerror = fallback;
    void media.play().catch(fallback);
    return;
  }
  speakText();
}
function speakText() {
  if (!('speechSynthesis' in window)) { toast('朗读暂不可用，可直接阅读经文。'); return; }
  const b = readingRange ? { verses: readingRange } : beat(); const verses = scripture[saved.book][String(saved.chapter)];
  const text = verses.slice((b?.verses[0] || 1) - 1, b?.verses[1] || verses.length).filter(v => !/^（?并于上节[。.]?）?$/.test(v.trim())).join('。');
  const chunks = text.match(/[^。！？]{1,130}[。！？]?/g) || [text]; const run = ++speechRun;
  speaking = true; document.querySelector('#speak')!.textContent = '停止朗读'; document.querySelector('#speak')!.setAttribute('aria-pressed', 'true');
  const speak = (i: number) => {
    if (run !== speechRun) return;
    if (i >= chunks.length) { stopSpeech(); return; }
    const u = new SpeechSynthesisUtterance(chunks[i]); u.lang = 'zh-CN'; u.rate = 0.9;
    const voice = speechSynthesis.getVoices().find(v => /zh[-_]CN/i.test(v.lang)) || speechSynthesis.getVoices().find(v => /^zh/i.test(v.lang)); if (voice) u.voice = voice;
    u.onend = () => speak(i + 1); u.onerror = () => { if (run !== speechRun) return; stopSpeech(); toast('朗读暂不可用，请检查设备中文语音。'); }; speechSynthesis.speak(u);
  }; speak(0);
}
const projection = ([lon, lat]: number[]) => [(lon - 9) / 29 * 1000, (44.5 - lat) / 15.5 * 600];
let landPaths = '';
function setLand(geo: NonNullable<Window['__BIBLE_LAND__']>) {
  const paths: string[] = [];
  for (const feature of geo.features) {
    const polygons = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates as number[][][]] : feature.geometry.coordinates as number[][][][];
    for (const polygon of polygons) for (const ring of polygon) {
      if (!ring.some(([lon, lat]) => lon > 8 && lon < 39 && lat > 28 && lat < 46)) continue;
      paths.push(ring.map((point, i) => `${i ? 'L' : 'M'}${projection(point).map(n => n.toFixed(1)).join(',')}`).join(' ') + 'Z');
    }
  } landPaths = paths.map(d => `<path d="${d}"/>`).join('');
}
function journeyView() {
  const j = PAUL_JOURNEYS[journeyIndex]; stopIndex = Math.max(0, Math.min(stopIndex, j.stops.length - 1)); const stop = j.stops[stopIndex];
  const coords = j.stops.map(s => projection(s.coordinates));
  const path = coords.map((p, i) => `${i ? 'L' : 'M'}${p.join(',')}`).join(' ');
  const current = coords[stopIndex];
  return `<section class="journey-heading"><span class="eyebrow">从安提阿到罗马 · 经文与地理</span><h1>保罗的行程</h1><p>三次宣教旅程，以及被囚赴罗马之行。停靠顺序依据《使徒行传》；连线示意经文次序。</p></section><div class="journey-tabs">${PAUL_JOURNEYS.map((route, i) => `<button data-journey="${i}" class="${i === journeyIndex ? 'active' : ''}">${esc(route.title)}<small>${esc(route.reference)}</small></button>`).join('')}</div><div class="journey-grid"><section><div class="map-wrap"><svg class="route-map" viewBox="0 0 1000 600" role="img" aria-label="${esc(j.title)}地理路线"><defs><clipPath id="map-clip"><rect width="1000" height="600"/></clipPath></defs><rect width="1000" height="600" fill="#9ab9bb"/><g clip-path="url(#map-clip)"><g class="map-land">${landPaths}</g>${[15, 20, 25, 30, 35].map(lon => `<path class="graticule" d="M${projection([lon, 44.5])[0]},0V600"/>`).join('')}<text class="sea-label" x="500" y="440">地 中 海</text><path class="route-shadow" d="${path}"/><path class="route-line" d="${path}"/>${j.stops.map((s, i) => { const p = coords[i]; return `<g><circle class="map-dot ${i === stopIndex ? 'chosen' : ''}" cx="${p[0]}" cy="${p[1]}" r="${i === stopIndex ? 10 : 4}"/><title>${i + 1}. ${esc(s.label)} · ${esc(s.reference)}</title></g>`; }).join('')}<circle class="map-pulse" cx="${current[0]}" cy="${current[1]}" r="17"/></g></svg><div class="map-legend"><span>● 经文站点</span><span>─ 次序示意线</span><span>海陆间距不代表实际航迹</span></div></div><div class="context-panel"><h2>${esc(j.subtitle)}</h2><p>${esc(j.summary)}</p><p class="boundary">${esc(j.caution)}</p><p class="muted">底图 Natural Earth；经纬度用于定位古城区域。经文未载的道路和船只航线不据连线推定。</p></div></section><aside class="route-stops"><div class="stop-detail"><span class="eyebrow">第 ${stopIndex + 1} 站 / ${j.stops.length}</span><h2>${esc(stop.label)}</h2><p class="reference">${esc(stop.reference)} · ${stop.mode === 'sea' ? '海上行程' : '陆上行程'}</p><p>${esc(stop.note)}</p><button id="read-stop" class="primary">打开这段经文 →</button></div><ol>${j.stops.map((s, i) => `<li><button data-stop="${i}" class="${i === stopIndex ? 'selected' : ''}"><small>${i + 1}</small><span>${esc(s.label)}<em>${esc(s.reference)}</em></span></button></li>`).join('')}</ol></aside></div>`;
}
function bindJourneys() {
  document.querySelectorAll<HTMLButtonElement>('[data-journey]').forEach(el => el.onclick = () => { journeyIndex = Number(el.dataset.journey); stopIndex = 0; render(); });
  document.querySelectorAll<HTMLButtonElement>('[data-stop]').forEach(el => el.onclick = () => { stopIndex = Number(el.dataset.stop); const scroll = document.querySelector('.route-stops ol')?.scrollTop || 0; render(); const list = document.querySelector('.route-stops ol'); if (list) list.scrollTop = scroll; });
  document.querySelector('#read-stop')?.addEventListener('click', () => { const stop = PAUL_JOURNEYS[journeyIndex].stops[stopIndex]; choose('ACT', stop.chapter, stop.verses[0], stop.verses[1]); });
}
async function boot() {
  try {
    scripture = window.__BIBLE_TEXT__ || await fetch('/scripture/bible.json').then(r => { if (!r.ok) throw Error('经文读取失败'); return r.json(); });
    if (window.__BIBLE_AUDIO__) audioManifest = window.__BIBLE_AUDIO__; else { try { const response = await fetch('/newtestament/audio-published.json'); if (response.ok) audioManifest = await response.json(); } catch { /* device speech remains available */ } }
    if (window.__BIBLE_LAND__) setLand(window.__BIBLE_LAND__); else { try { const response = await fetch('/newtestament/land.geojson'); if (response.ok) setLand(await response.json()); } catch { /* route points remain navigable */ } }
    loadSelection(); found = !!beat() && saved.completed.includes(beat()!.id); render();
  } catch { app.innerHTML = '<main class="loading-error"><h1>书卷暂时没有展开</h1><p>请检查网络后重试；离线可使用完整单文件版本。</p><button onclick="location.reload()">重新载入</button><a href="/">返回创世记</a></main>'; }
}
window.addEventListener('pagehide', stopSpeech);
void boot();
