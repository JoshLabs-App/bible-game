import './jabbokDawn.css';
import { JabbokNarration } from '../audio/jabbokNarration';
import { JABBOK_DAWN_VERSES, JABBOK_FIELD_NOTES } from '../data/jabbokDawnStudy';
import { JabbokDawn, type JabbokMoment } from '../game/jabbokDawn';
import { JabbokDawnRenderer } from '../engine/jabbokDawnRenderer';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const app = get('jabbok');
const canvas = get<HTMLCanvasElement>('dawn-world');
const action = get<HTMLButtonElement>('dawn-action');
const indicator = get('dawn-indicator');
const status = get('dawn-status');
const place = get('scene-place');
const reference = get('dawn-reference');
const verseText = get('dawn-verse');
const soundButton = get<HTMLButtonElement>('dawn-sound');
const soundStatus = get('dawn-sound-status');
const zoomButton = get<HTMLButtonElement>('dawn-zoom');
const dialog = get<HTMLDialogElement>('dawn-notes');
const studyButton = get<HTMLButtonElement>('dawn-study');
const renderer = JabbokDawnRenderer(canvas);
let game = new JabbokDawn();
let soundOn = true;
let soundStarted = false;
let soundFailed = false;
const narration = new JabbokNarration(failed => {
  soundFailed = failed;
  updateSoundButton();
});
let lastMoment: JabbokMoment | undefined;
let lastControls = '';
let liftDrag: { pointer: number; x: number; y: number; progress: number } | null = null;
let walkInput: { pointer: number } | { key: string } | null = null;
let walkClick = false;

const actionLabels = {
  lift: '扶起雅各', walk: '按住前进', replay: '再走一遍',
};

const progressLabels: Partial<Record<JabbokDawn['frame']['phase'], string>> = {
  rise: '雅各扶着杖站起来',
  run: '以扫跑向雅各',
  embrace: '兄弟相拥',
  done: '兄弟相拥',
};

function updateSoundButton(): void {
  soundButton.setAttribute('aria-pressed', String(soundOn && soundStarted && !soundFailed));
  const showRetry = soundOn && soundFailed;
  soundStatus.textContent = showRetry ? '点右上角「声音」重试朗读。' : '';
  soundStatus.hidden = !showRetry;
}

function syncNarration(retry = false): void {
  if (soundOn && soundStarted && !dialog.open && !document.hidden) narration.play(retry);
  else narration.pause();
}

function finishLift(): void {
  if (!game.finishLift()) return;
  soundStarted = true;
  updateSoundButton();
  syncNarration(true);
}

function updateVerse(): void {
  if (lastMoment === game.moment) return;
  lastMoment = game.moment;
  const verse = JABBOK_DAWN_VERSES.find(({ chapter, v }) => `${chapter}:${v}` === game.moment);
  if (!verse) return;
  app.dataset.verse = game.moment;
  reference.textContent = `创世记 ${game.moment}`;
  verseText.textContent = verse.t;
  narration.select(game.moment);
  syncNarration();
}

function updateControls(): void {
  const { phase, moving } = game.frame;
  const interaction = game.action;
  const key = `${phase}:${game.moment}:${interaction}`;
  app.dataset.position = game.frame.jacob.toFixed(2);
  app.dataset.bows = String(game.bows);
  app.dataset.moving = String(moving);
  if (key !== lastControls) {
    lastControls = key;
    app.dataset.phase = phase;
    app.dataset.action = interaction ?? '';
    if (phase === 'rise') place.textContent = '家人昨夜已渡河';
    else if (phase === 'cross') place.textContent = '走向家人';
    else if (phase === 'family') place.textContent = game.moment === '33:1' ? '以扫带着人来了' : '走到家人前面';
    else if (phase === 'approach') place.textContent = '雅各走在最前面';
    else place.textContent = '兄弟相见';

    const progress = progressLabels[phase] ?? '';
    action.setAttribute('aria-disabled', String(!interaction));
    if (interaction === 'walk') action.setAttribute('aria-describedby', 'dawn-walk-help');
    else action.removeAttribute('aria-describedby');
    action.textContent = interaction ? actionLabels[interaction] : progress;
    status.textContent = interaction ? '' : progress;
    indicator.hidden = interaction !== 'lift';
    if (interaction !== 'lift') canvas.removeAttribute('data-hover-lift');
  }
  action.toggleAttribute('data-held', interaction === 'walk' && walkInput !== null);
  if (!indicator.hidden) {
    const jacob = renderer.jacobOnScreen();
    indicator.style.left = `${Math.min(canvas.clientWidth - 80, jacob.x + Math.max(25, jacob.height * .4))}px`;
    indicator.style.top = `${jacob.y - jacob.height * .56}px`;
  }
}

function localPoint(event: PointerEvent): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function overJacob(point: { x: number; y: number }): boolean {
  const jacob = renderer.jacobOnScreen();
  return Math.abs(point.x - jacob.x) <= Math.max(26, jacob.height * .42)
    && point.y >= jacob.y - jacob.height - 12 && point.y <= jacob.y + 14;
}

canvas.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0 || dialog.open || action.disabled || game.action !== 'lift') return;
  const point = localPoint(event);
  if (!overJacob(point)) return;
  canvas.setPointerCapture(event.pointerId);
  canvas.setAttribute('data-hover-lift', '');
  liftDrag = { pointer: event.pointerId, x: point.x, y: point.y, progress: game.frame.rise };
});

canvas.addEventListener('pointermove', (event) => {
  if (game.action !== 'lift') return;
  const point = localPoint(event);
  if (liftDrag?.pointer === event.pointerId) {
    const distance = liftDrag.y - point.y;
    game.holdLift(liftDrag.progress + distance / 88);
  } else canvas.toggleAttribute('data-hover-lift', overJacob(point));
});

canvas.addEventListener('pointerup', (event) => {
  if (liftDrag?.pointer === event.pointerId) {
    const point = localPoint(event);
    const distance = Math.hypot(liftDrag.x - point.x, liftDrag.y - point.y);
    if (game.frame.rise >= .35 || distance < 12) finishLift();
    else game.holdLift(0);
    liftDrag = null;
  }
});

canvas.addEventListener('lostpointercapture', (event) => {
  if (liftDrag?.pointer === event.pointerId) {
    game.holdLift(0);
    liftDrag = null;
    canvas.removeAttribute('data-hover-lift');
  }
});

canvas.addEventListener('pointerleave', () => canvas.removeAttribute('data-hover-lift'));

function stopWalking(): void {
  const input = walkInput;
  walkInput = null;
  action.removeAttribute('data-held');
  if (input && 'pointer' in input && action.hasPointerCapture(input.pointer)) action.releasePointerCapture(input.pointer);
}

action.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  walkClick = game.action === 'walk';
  if (!walkClick || dialog.open || walkInput) return;
  action.setPointerCapture(event.pointerId);
  walkInput = { pointer: event.pointerId };
  syncNarration(true);
});

function stopPointerWalk(event: PointerEvent): void {
  if (walkInput && 'pointer' in walkInput && walkInput.pointer === event.pointerId) stopWalking();
}
action.addEventListener('pointerup', stopPointerWalk);
action.addEventListener('pointercancel', stopPointerWalk);
action.addEventListener('lostpointercapture', stopPointerWalk);
action.addEventListener('contextmenu', (event) => {
  if (walkInput && 'pointer' in walkInput) event.preventDefault();
});

action.addEventListener('keydown', (event) => {
  if (event.key !== ' ' && event.key !== 'Enter') return;
  if (event.repeat || game.action === 'walk') event.preventDefault();
  if (game.action !== 'walk' || event.repeat || dialog.open || walkInput) return;
  walkInput = { key: event.key };
  syncNarration(true);
});
action.addEventListener('keyup', (event) => {
  if (walkInput && 'key' in walkInput && walkInput.key === event.key) {
    event.preventDefault();
    stopWalking();
  }
});
action.addEventListener('blur', () => {
  if (walkInput && 'key' in walkInput) stopWalking();
});
window.addEventListener('blur', stopWalking);

action.addEventListener('click', (event) => {
  // Releasing the old walk press must not activate the replay button.
  if (walkClick && event.detail > 0) return;
  const interaction = game.action;
  if (interaction === 'lift') finishLift();
  else if (interaction === 'replay') {
    stopWalking();
    narration.pause();
    soundStarted = false;
    updateSoundButton();
    const zoom = game.frame.zoom;
    game = new JabbokDawn();
    game.frame.zoom = zoom;
  }
});

soundButton.addEventListener('click', () => {
  soundOn = !soundStarted || soundFailed || !soundOn;
  soundStarted = true;
  updateSoundButton();
  syncNarration(true);
});

zoomButton.addEventListener('click', () => {
  game.frame.zoom = game.frame.zoom === 1 ? 1.28 : 1;
  zoomButton.setAttribute('aria-pressed', String(game.frame.zoom > 1));
});

function addNote(label: string, text: string): void {
  const block = document.createElement('section');
  const head = document.createElement('h3');
  const body = document.createElement('p');
  head.textContent = label;
  body.textContent = text;
  block.append(head, body);
  get('study-content').append(block);
}

studyButton.addEventListener('click', () => {
  stopWalking();
  get('study-content').replaceChildren();
  const notes = game.moment.startsWith('32:') ? JABBOK_FIELD_NOTES.naming : JABBOK_FIELD_NOTES.meeting;
  get('study-title').textContent = notes.title;
  for (const [label, text] of notes.entries) addNote(label, text);
  if (game.moment === '33:4') addNote(...JABBOK_FIELD_NOTES.faces);
  dialog.showModal();
  syncNarration();
});

dialog.addEventListener('close', () => syncNarration());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopWalking();
  syncNarration();
});
window.addEventListener('pagehide', () => {
  stopWalking();
  narration.pause();
});
window.addEventListener('pageshow', () => syncNarration());

updateVerse();

let previous = 0;
function draw(now: number): void {
  if (!dialog.open && !document.hidden) game.step(Math.min(.08, (now - previous) / 1000), walkInput !== null);
  previous = now;
  updateVerse();
  renderer.render(game.frame);
  updateControls();
  requestAnimationFrame(draw);
}
void renderer.ready.then(() => {
  app.removeAttribute('aria-busy');
  action.disabled = false;
  previous = performance.now();
  requestAnimationFrame(draw);
});
