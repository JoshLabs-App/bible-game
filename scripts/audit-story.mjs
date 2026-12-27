#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const { outputFiles } = await build({
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  stdin: {
    contents: `
      export { GUIDED_CHAPTER_SCRIPTS } from './src/data/guidedCreationChapters';
      export { GENESIS_STORY_CONTENT } from './src/data/genesisStoryContent';
      export { GENESIS_CHAPTER_VERSES } from './src/data/genesisScriptureData';
      export { MIDDLE_EAST_SITES } from './src/data/worldGeographyAndEras';
    `,
    resolveDir: root,
  },
});

const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64');
const {
  GUIDED_CHAPTER_SCRIPTS: scripts,
  GENESIS_STORY_CONTENT: content,
  GENESIS_CHAPTER_VERSES: scripture,
  MIDDLE_EAST_SITES: sites,
} = await import(moduleUrl);

const errors = [];
const chapters = Array.from({ length: 50 }, (_, index) => index + 1);

function check(condition, message) {
  if (!condition) errors.push(message);
}

function validRange(start, end, minimum, maximum) {
  return Number.isInteger(start) && Number.isInteger(end) &&
    minimum <= start && start <= end && end <= maximum;
}

function checkCoverage(ranges, verseCount, label) {
  let expected = 1;
  for (const [start, end] of ranges) {
    check(validRange(start, end, 1, verseCount), `${label} 经节范围无效: ${start}–${end}`);
    check(start === expected, `${label} 经节不连续: 应从第 ${expected} 节开始，实际从第 ${start} 节开始`);
    expected = end + 1;
  }
  check(expected === verseCount + 1, `${label} 覆盖至第 ${expected - 1} 节，本章共 ${verseCount} 节`);
}

function sameGrid(grid, site) {
  return grid?.gx === site.gx && grid?.gy === site.gy;
}

for (const [name, record] of [['引导剧本', scripts], ['故事内容', content], ['经文', scripture]]) {
  check(Object.keys(record).length === chapters.length, `${name}应有 50 章`);
}

let guidedBeatCount = 0;
let storyBeatCount = 0;
let taskCount = 0;
let questionCount = 0;

for (const chapter of chapters) {
  const label = `创世记 ${chapter} 章`;
  const verses = scripture[chapter];
  const story = content[chapter];
  const script = scripts[chapter];
  check(verses?.length && verses.every((verse, index) => verse.v === index + 1), `${label}经文缺失或节号无效`);
  check(story?.chapter === chapter, `${label}故事内容缺失或章号不符`);
  check(script?.chapter === chapter, `${label}引导剧本缺失或章号不符`);
  if (!verses?.length || !story || !script) continue;

  storyBeatCount += story.beats.length;
  checkCoverage(story.beats.map(beat => beat.verses), verses.length, `${label}故事`);
  for (const beat of story.beats) {
    check(Object.hasOwn(sites, beat.site), `${label}故事地点不存在: ${beat.site}`);
  }

  const guidedRanges = [];
  for (const [index, beat] of script.beats.entries()) {
    const beatLabel = `${label}第 ${index + 1} 幕（${beat.id}）`;
    const isPrologue = chapter === 1 && index === 0 && beat.visualStage === 'sinai_prologue' &&
      beat.startVerse === 0 && beat.endVerse === 0;
    if (!isPrologue) guidedRanges.push([beat.startVerse, beat.endVerse]);
    guidedBeatCount += 1;

    const storyBeat = story.beats[index];
    const site = storyBeat && Object.hasOwn(sites, storyBeat.site) ? sites[storyBeat.site] : undefined;
    if (beat.visualStage === 'scripture_journey') {
      check(storyBeat?.verses[0] === beat.startVerse && storyBeat?.verses[1] === beat.endVerse,
        `${beatLabel}引导未对应故事经节`);
      check(site && sameGrid(beat.focusGrid, site), `${beatLabel}镜头坐标未对齐故事地点 ${storyBeat?.site}`);
    }

    check(beat.tasks.length > 0, `${beatLabel}没有任务`);
    for (const task of beat.tasks) {
      taskCount += 1;
      const [start, end] = task.unlockVerses;
      check(validRange(start, end, beat.startVerse, beat.endVerse),
        `${beatLabel}任务 ${task.id} 解锁范围无效: ${start}–${end}`);
      if (beat.visualStage === 'scripture_journey') {
        check(site && sameGrid(task, site), `${beatLabel}任务 ${task.id} 坐标未对齐故事地点 ${storyBeat?.site}`);
      }
    }
  }
  checkCoverage(guidedRanges, verses.length, `${label}引导`);

  check(script.review.questions.length > 0, `${label}没有复习题`);
  for (const question of script.review.questions) {
    questionCount += 1;
    check(question.options.length >= 2 && question.options.filter(option => option.isCorrect === true).length === 1,
      `${label}复习题 ${question.id} 必须只有一个正确选项`);
  }
}

if (errors.length) {
  console.error(`创世记故事审计失败（${errors.length} 项）\n${errors.map(error => '  ' + error).join('\n')}`);
  process.exitCode = 1;
} else {
  console.log(`创世记故事审计通过：50 章，${storyBeatCount} 个故事幕，${guidedBeatCount} 个引导幕，${taskCount} 个任务，${questionCount} 道复习题。`);
}
