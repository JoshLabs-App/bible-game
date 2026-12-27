import './genreExperience.css';
import type { BibleGenre } from './data/bibleCanon';

export interface GenreDimension { key: string; label: string; hint: string }
export interface GenreExperience { title: string; instruction: string; dimensions: GenreDimension[] }

/** Categories are prompts for observation, not claims about what a passage must contain. */
export const GENRE_EXPERIENCES: Record<BibleGenre, GenreExperience> = {
  narrative: { title: '追踪故事', instruction: '按叙事顺序寻找人物、行动与变化；不必每一项都有。', dimensions: [
    { key: 'people', label: '人物与处境', hint: '谁在场，身处什么境况？' }, { key: 'action', label: '行动与选择', hint: '谁做了什么？' }, { key: 'turn', label: '转折', hint: '事情在哪里改变？' }, { key: 'outcome', label: '结果或评价', hint: '文字记下什么后果或评价？' },
  ] },
  law: { title: '梳理吩咐', instruction: '留意吩咐的对象、条件与理由；按文字标记，不推定未写出的条件。', dimensions: [
    { key: 'recipient', label: '对象', hint: '吩咐给谁？' }, { key: 'condition', label: '条件与处境', hint: '什么情况下适用？' }, { key: 'requirement', label: '要求', hint: '要求或禁止什么？' }, { key: 'reason', label: '理由', hint: '经文给出什么缘由？' }, { key: 'consequence', label: '结果或应许', hint: '经文是否说明结果？' },
  ] },
  wisdom: { title: '比较智慧话语', instruction: '标记说话者与观察，再比较例子、反问或不同的回应。', dimensions: [
    { key: 'speaker', label: '说话者', hint: '谁在表达观点？' }, { key: 'observation', label: '观察或格言', hint: '文字提出什么观察？' }, { key: 'comparison', label: '比较或例子', hint: '什么事物形成对照？' }, { key: 'question', label: '疑问或反问', hint: '什么问题值得继续追问？' }, { key: 'response', label: '回应', hint: '其他话语怎样回应？' },
  ] },
  poetry: { title: '聆听诗句', instruction: '慢读相邻诗句，标记意象与呼应，也留意声音和语气的变化。', dimensions: [
    { key: 'voice', label: '声音与对象', hint: '谁向谁说话？' }, { key: 'image', label: '意象', hint: '诗中出现什么图像？' }, { key: 'parallel', label: '呼应或对照', hint: '哪些诗句彼此呼应？' }, { key: 'turn', label: '语气转折', hint: '语气在哪里改变？' }, { key: 'appeal', label: '呼求或赞美', hint: '诗人怎样呼求或赞美？' },
  ] },
  prophecy: { title: '辨认先知话语', instruction: '先找发言者与对象，再观察控诉、呼召和经文明说的前景。', dimensions: [
    { key: 'address', label: '发言者与对象', hint: '谁向谁说话？' }, { key: 'charge', label: '控诉与处境', hint: '指出什么行为或处境？' }, { key: 'call', label: '呼召', hint: '要求听众如何回应？' }, { key: 'warning', label: '警告', hint: '经文警告什么？' }, { key: 'promise', label: '应许', hint: '经文应许什么？' },
  ] },
  gospel: { title: '跟随福音叙述', instruction: '分辨事件、教导与人的回应；比喻中的情节也放回讲述的处境。', dimensions: [
    { key: 'setting', label: '处境与听众', hint: '事情发生在谁面前？' }, { key: 'action', label: '耶稣的行动', hint: '耶稣做了什么？' }, { key: 'teaching', label: '话语与比喻', hint: '他说了什么？' }, { key: 'response', label: '人的回应', hint: '听见或看见的人怎样回应？' },
  ] },
  acts: { title: '追踪见证', instruction: '沿经文明载的地点、差遣和见证前行；没有写明的路线保持空白。', dimensions: [
    { key: 'place', label: '地点与行程', hint: '经文提到哪里？' }, { key: 'sending', label: '差遣与带领', hint: '谁被差遣或带领？' }, { key: 'witness', label: '见证内容', hint: '见证人说了什么？' }, { key: 'response', label: '听众回应', hint: '不同的人如何回应？' }, { key: 'change', label: '下一步', hint: '接下来发生什么变化？' },
  ] },
  letter: { title: '展开书信的思路', instruction: '把论点、理由与劝勉连起来，也可留意祷告、问安和具体安排。', dimensions: [
    { key: 'audience', label: '写信人与听众', hint: '谁写给谁？' }, { key: 'claim', label: '论点', hint: '这段提出什么？' }, { key: 'reason', label: '理由或依据', hint: '用什么理由支持？' }, { key: 'response', label: '劝勉与回应', hint: '听众被劝勉做什么？' }, { key: 'greeting', label: '问安或安排', hint: '有什么个人消息或安排？' },
  ] },
  apocalyptic: { title: '观察异象', instruction: '先记所见所闻，再寻找经文自己的解释；未解释的象征可保留疑问。', dimensions: [
    { key: 'vision', label: '所见', hint: '异象里看见什么？' }, { key: 'hearing', label: '所闻', hint: '听见了什么话或声音？' }, { key: 'symbol', label: '重复的意象', hint: '哪些图像再次出现？' }, { key: 'explanation', label: '经文的解释', hint: '哪里解释了异象？' }, { key: 'exhortation', label: '给听众的话', hint: '经文如何劝勉听众？' },
  ] },
};

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const normalize = (verses: number[]) => [...new Set(verses.filter(n => Number.isInteger(n) && n > 0))].sort((a, b) => a - b);

export function renderGenreExperience(genre: BibleGenre, assignments: Record<string, number[]>, selected: number[]): string {
  const guide = GENRE_EXPERIENCES[genre];
  const selection = normalize(selected);
  return `<section class="genre-workbench" aria-label="${escapeHtml(guide.title)}"><div class="genre-workbench-heading"><div><span class="genre-workbench-kicker">经文观察</span><h3>${escapeHtml(guide.title)}</h3></div><span class="genre-workbench-selection" data-genre-selection>${selection.length ? `已选 ${selection.join('、')} 节` : '先点经文节号'}</span></div><p>${escapeHtml(guide.instruction)}</p><p class="genre-workbench-help">选择经节后点分类标记；再次点击可移除。一个经节可以属于多个分类，空项可以留空。</p><div class="genre-dimensions">${guide.dimensions.map(d => {
    const verses = normalize(assignments[d.key] || []);
    return `<div class="genre-dimension"><div class="genre-dimension-top"><button type="button" class="genre-tag" data-genre-toggle="${d.key}" title="${escapeHtml(d.hint)}">${escapeHtml(d.label)}</button><span>${escapeHtml(d.hint)}</span></div><div class="genre-verses" aria-label="${escapeHtml(d.label)}已标记经节">${verses.length ? verses.map(n => `<button type="button" data-genre-remove="${d.key}" data-genre-verse="${n}" aria-label="移除${escapeHtml(d.label)}的第 ${n} 节">${n} 节 ×</button>`).join('') + `<button type="button" class="genre-clear" data-genre-clear="${d.key}">清除</button>` : '<span class="genre-empty">尚未标记</span>'}</div></div>`;
  }).join('')}</div><p class="genre-workbench-foot">在经文旁的「我的经文观察」写下你的发现；标记是阅读线索，不设标准答案。</p><span class="genre-workbench-status" data-genre-status role="status" aria-live="polite"></span></section>`;
}

export function bindGenreExperience(root: HTMLElement, genre: BibleGenre, getSelected: () => number[], assignments: Record<string, number[]>, onChange: (next: Record<string, number[]>) => void): void {
  let current = Object.fromEntries(Object.entries(assignments).map(([k, v]) => [k, normalize(v)]));
  const valid = new Set(GENRE_EXPERIENCES[genre].dimensions.map(d => d.key));
  root.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button') : null;
    if (!target || !root.contains(target)) return;
    const toggle = target.dataset.genreToggle; const remove = target.dataset.genreRemove; const clear = target.dataset.genreClear;
    const dimension = toggle || remove || clear;
    if (!dimension || !valid.has(dimension)) return;
    const existing = current[dimension] || [];
    if (toggle) {
      const selected = normalize(getSelected());
      if (!selected.length) { const status = root.querySelector('[data-genre-status]'); if (status) status.textContent = '请先点击经文的节号。'; return; }
      const allMarked = selected.every(n => existing.includes(n));
      current = { ...current, [dimension]: allMarked ? existing.filter(n => !selected.includes(n)) : normalize([...existing, ...selected]) };
    } else if (remove) current = { ...current, [dimension]: existing.filter(n => n !== Number(target.dataset.genreVerse)) };
    else current = { ...current, [dimension]: [] };
    onChange(current);
    root.innerHTML = renderGenreExperience(genre, current, getSelected());
  });
}
