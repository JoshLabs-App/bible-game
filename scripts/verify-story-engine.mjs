#!/usr/bin/env node
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const { outputFiles } = await build({
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  stdin: {
    contents: `
      export { MacroWorld } from './src/game/macroWorld';
      export { GENESIS_STORY_CONTENT } from './src/data/genesisStoryContent';
    `,
    resolveDir: fileURLToPath(new URL('../', import.meta.url)),
  },
});

const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64');
const { MacroWorld, GENESIS_STORY_CONTENT } = await import(moduleUrl);

globalThis.window = globalThis;
const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
};

const sound = new Proxy({}, { get: () => () => {} });
const world = new MacroWorld(sound);
const bespokeChapters = new Set([1, 2, 33]);
const tick = 0.05;
const allottedTicks = 180;
let chapters = 0;
let beats = 0;
const failures = [];

function verifyBeat(chapter, index, witness) {
  const beat = world.enterGuidedBeat(chapter, index, false);
  assert.ok(beat, '缺少引导幕');
  assert.equal(beat.visualStage, 'scripture_journey');
  assert.equal(world.activeSiteId, witness.site);
  assert.equal(beat.tasks.length, 1);
  const [task] = beat.tasks;
  assert.deepEqual(task.unlockVerses, witness.verses);
  const hero = world.units.find(unit => unit.kind === 'patriarch' && unit.faction === 'player');
  assert.ok(hero, '缺少玩家见证角色');
  assert.ok(world.isWalkable(Math.round(hero.x), Math.round(hero.y)), '玩家生成点不可行走');
  const origin = { x: hero.x, y: hero.y };

  for (let frame = 0; frame < allottedTicks; frame++) world.update(tick);
  assert.equal(world.completedTaskIds.has(task.id), false, '未派遣即完成');

  world.dispatchMosesToTask(task.id);
  assert.equal(world.completedTaskIds.has(task.id), false, '派遣即完成，未等待抵达');
  assert.ok(hero.path.length > 0, '没有可行走路线');
  assert.ok(hero.path.every(point => world.isWalkable(Math.round(point.x), Math.round(point.y))), '路线经过不可行走地块');
  const arrival = hero.path.at(-1);
  for (let frame = 0; frame < allottedTicks && !world.completedTaskIds.has(task.id); frame++) {
    world.update(tick);
  }
  assert.ok(world.completedTaskIds.has(task.id), '派遣后未完成');
  assert.ok(Math.hypot(hero.x - origin.x, hero.y - origin.y) >= 2, '玩家未实际走到任务附近');
  assert.ok(Math.hypot(hero.x - arrival.x, hero.y - arrival.y) <= 0.8, '任务在玩家抵达前完成');
  assert.equal(world.unlockedVerseMax[chapter], witness.verses[1]);

  for (let verse = witness.verses[0]; verse <= witness.verses[1]; verse++) {
    world.applyVerseChoreography(chapter, verse, false);
    assert.equal(world.currentVerse, verse);
    assert.equal(world.activeSiteId, witness.site, '同一幕内读经时地点被切换');
  }
}

for (let chapter = 1; chapter <= 50; chapter++) {
  if (bespokeChapters.has(chapter)) continue;
  const story = GENESIS_STORY_CONTENT[chapter];
  if (!story?.beats.length) {
    failures.push(`创 ${chapter} 缺少故事内容`);
    continue;
  }
  world.resetGuidedChapterProgress(chapter);
  for (const [index, witness] of story.beats.entries()) {
    try {
      verifyBeat(chapter, index, witness);
      beats++;
    } catch (error) {
      failures.push(`创 ${chapter} 第 ${index + 1} 幕 (${witness.site}) — ${error.message}`);
    }
  }
  chapters++;
}

if (failures.length) {
  console.error(`创世记通用引擎回归失败（${failures.length} 项）\n${failures.join('\n')}`);
  process.exitCode = 1;
} else {
  console.log(`创世记通用引擎回归通过，覆盖 ${chapters} 章共 ${beats} 幕。`);
}
