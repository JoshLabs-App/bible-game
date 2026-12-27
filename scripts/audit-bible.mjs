#!/usr/bin/env node
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';

const chapterCounts = {
  GEN: 50, EXO: 40, LEV: 27, NUM: 36, DEU: 34, JOS: 24, JDG: 21, RUT: 4,
  '1SA': 31, '2SA': 24, '1KI': 22, '2KI': 25, '1CH': 29, '2CH': 36, EZR: 10,
  NEH: 13, EST: 10, JOB: 42, PSA: 150, PRO: 31, ECC: 12, SNG: 8, ISA: 66,
  JER: 52, LAM: 5, EZK: 48, DAN: 12, HOS: 14, JOL: 3, AMO: 9, OBA: 1,
  JON: 4, MIC: 7, NAM: 3, HAB: 3, ZEP: 3, HAG: 2, ZEC: 14, MAL: 4,
  MAT: 28, MRK: 16, LUK: 24, JHN: 21, ACT: 28, ROM: 16, '1CO': 16, '2CO': 13,
  GAL: 6, EPH: 6, PHP: 4, COL: 4, '1TH': 5, '2TH': 3, '1TI': 6, '2TI': 4,
  TIT: 3, PHM: 1, HEB: 13, JAS: 5, '1PE': 5, '2PE': 3, '1JN': 5, '2JN': 1,
  '3JN': 1, JUD: 1, REV: 22,
};

const chapterText = JSON.parse(readFileSync(new URL('../public/scripture/bible.json', import.meta.url), 'utf8'));
const { outputFiles } = await build({
  bundle: true,
  format: 'esm',
  platform: 'node',
  loader: { '.css': 'empty' },
  write: false,
  stdin: {
    contents: `
      export { LUKE_STORY } from './src/data/lukeStory';
      export { ACTS_STORY } from './src/data/actsStory';
      export { BIBLE_CANON } from './src/data/bibleCanon';
      export { BOOK_GUIDES, GENRE_GUIDES } from './src/data/genreGuides';
      export { PAUL_JOURNEYS } from './src/data/paulJourneys';
      export { GENRE_EXPERIENCES } from './src/genreExperience';
    `,
    resolveDir: fileURLToPath(new URL('../', import.meta.url)),
  },
});
const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64');
const { ACTS_STORY, BIBLE_CANON, BOOK_GUIDES, GENRE_GUIDES, GENRE_EXPERIENCES, LUKE_STORY, PAUL_JOURNEYS } = await import(moduleUrl);

function assertText(value, message) {
  assert.ok(typeof value === 'string' && value.trim(), message);
}

function verifyGuides(canon, bookGuides, genreGuides) {
  const genres = ['acts', 'apocalyptic', 'gospel', 'law', 'letter', 'narrative', 'poetry', 'prophecy', 'wisdom'];
  assert.deepEqual(Object.keys(genreGuides).sort(), genres, '须有九类文体导读');
  assert.deepEqual([...new Set(canon.map(book => book.genre))].sort(), genres, '书卷目录须用到九类文体');
  assert.deepEqual(Object.keys(bookGuides).sort(), canon.map(book => book.id).sort(), '每卷书须有独立导读');
  for (const { id } of canon) {
    for (const field of ['context', 'focus', 'pitfall']) {
      assertText(bookGuides[id][field], `${id} 书卷导读缺少 ${field}`);
    }
  }
  const images = new Set();
  for (const genre of genres) {
    const guide = genreGuides[genre];
    for (const field of ['label', 'intro', 'practice', 'boundary']) {
      assertText(guide[field], `${genre} 文体导读缺少 ${field}`);
    }
    assert.ok(Array.isArray(guide.questions) && guide.questions.length === 3, `${genre} 须有三个观察问题`);
    for (const question of guide.questions) {
      assertText(question, `${genre} 缺少观察问题内容`);
    }
    assert.equal(new Set(guide.questions.map(question => question.trim())).size, 3, `${genre} 观察问题重复`);
    assert.match(guide.image, /^[a-z0-9-]+\.webp$/, `${genre} 文体图片文件名不符`);
    const image = statSync(new URL(`../public/newtestament/${guide.image}`, import.meta.url), { throwIfNoEntry: false });
    assert.ok(image?.isFile() && image.size > 0, `${genre} 缺少文体图片 ${guide.image}`);
    images.add(guide.image);
  }
  return images.size;
}

function verifyScripture(books) {
  assert.deepEqual(Object.keys(books).sort(), Object.keys(chapterCounts).sort(), '经文数据需要完整的 66 卷');
  let chapters = 0;
  for (const [book, count] of Object.entries(chapterCounts)) {
    const bookChapters = books[book];
    assert.equal(Object.keys(bookChapters).length, count, `${book} 章数不符`);
    for (let chapter = 1; chapter <= count; chapter++) {
      const verses = bookChapters[chapter];
      assert.ok(Array.isArray(verses) && verses.length, `${book} ${chapter} 缺少经节`);
      for (const [index, verse] of verses.entries()) {
        assertText(verse, `${book} ${chapter}:${index + 1} 经文为空`);
      }
      chapters++;
    }
  }
  return chapters;
}

const beatIds = new Set();

function verifyStory(story, book, bookId, scripture) {
  assert.equal(story.length, chapterCounts[book], `${book} 故事章数不符`);
  let versesCovered = 0;
  let beatsCovered = 0;
  for (const [index, chapter] of story.entries()) {
    const chapterNumber = index + 1;
    const location = `${book} ${chapterNumber}`;
    assert.equal(chapter.book, bookId, `${location} 故事卷名不符`);
    assert.equal(chapter.chapter, chapterNumber, `${location} 故事章序不符`);
    assert.ok(chapter.beats.length >= 3 && chapter.beats.length <= 7, `${location} 须有 3 至 7 幕`);
    const { question, answer, distractors, explanation } = chapter.review;
    for (const field of [question, answer, explanation, ...distractors]) {
      assertText(field, `${location} 复习题缺少内容`);
    }
    assert.equal(distractors.length, 2, `${location} 复习题须有两个错误选项`);
    assert.equal(new Set([answer, ...distractors].map(option => option.trim())).size, 3, `${location} 复习题选项重复`);

    let nextVerse = 1;
    const verseCount = scripture[chapterNumber].length;
    for (const [beatIndex, beat] of chapter.beats.entries()) {
      const context = `${location} 第 ${beatIndex + 1} 幕`;
      for (const field of ['id', 'title', 'place', 'site', 'scene', 'observation', 'meaning', 'action']) {
        assertText(beat[field], `${context} 缺少 ${field}`);
      }
      assert.ok(!beatIds.has(beat.id), `${context} 场景标识重复 ${beat.id}`);
      beatIds.add(beat.id);
      assert.equal(beat.verses.length, 2, `${context} 经节范围应有首末两节`);
      const [from, to] = beat.verses;
      assert.equal(from, nextVerse, `${context} 起始经节断档或重叠`);
      assert.ok(Number.isInteger(to) && to >= from && to <= verseCount, `${context} 末节越界`);
      assert.ok(beat.targets.length >= 1 && beat.targets.length <= 3, `${context} 须有 1 至 3 个观察点`);
      for (const target of beat.targets) {
        assertText(target.label, `${context} 缺少观察点名`);
        assert.ok([target.x, target.y].every(coordinate => Number.isFinite(coordinate) && coordinate >= 0 && coordinate <= 1),
          `${context} 观察点坐标必须落在 0 到 1`);
      }
      nextVerse = to + 1;
      beatsCovered++;
    }
    assert.equal(nextVerse, verseCount + 1, `${location} 末尾经节未覆盖`);
    versesCovered += verseCount;
  }
  return { beatsCovered, versesCovered };
}

const journeyEndpoints = [
  { id: 'mission-1', kind: 'mission', sites: ['syrian-antioch', 'syrian-antioch'], start: [13, 1], end: [14, 28], origin: [36.16, 36.2], destination: [36.16, 36.2] },
  { id: 'mission-2', kind: 'mission', sites: ['syrian-antioch', 'syrian-antioch'], start: [15, 36], end: [18, 22], origin: [36.16, 36.2], destination: [36.16, 36.2] },
  { id: 'mission-3', kind: 'mission', sites: ['syrian-antioch', 'jerusalem'], start: [18, 23], end: [21, 17], origin: [36.16, 36.2], destination: [35.24, 31.78] },
  { id: 'rome', kind: 'rome', sites: ['caesarea-maritima', 'rome'], start: [27, 1], end: [28, 31], origin: [34.89, 32.5], destination: [12.49, 41.89] },
];

function verifyEndpoint(stop, coordinate, point, location) {
  const [longitude, latitude] = stop.coordinates;
  assert.ok(Math.hypot(longitude - coordinate[0], latitude - coordinate[1]) <= 0.35,
    `${location} ${point}偏离经文所述城市`);
}

function verifyJourneys(journeys, scripture) {
  assert.equal(journeys.length, journeyEndpoints.length, '须有三次宣教旅程和一次押送罗马行程');
  const siteCoordinates = new Map();
  let stopsCovered = 0;
  for (const [index, journey] of journeys.entries()) {
    const location = `保罗旅程 ${index + 1}`;
    const endpoints = journeyEndpoints[index];
    for (const field of ['id', 'title', 'subtitle', 'reference', 'summary', 'caution']) {
      assertText(journey[field], `${location} 缺少 ${field}`);
    }
    assert.equal(journey.id, endpoints.id, `${location} 标识或顺序不符`);
    assert.equal(journey.kind, endpoints.kind, `${location} 类型不符`);
    assert.ok(journey.stops.length >= 2, `${location} 缺少停靠点`);

    let lastReference = -1;
    for (const [stopIndex, stop] of journey.stops.entries()) {
      const context = `${location} 第 ${stopIndex + 1} 站`;
      for (const field of ['site', 'label', 'reference', 'note']) {
        assertText(stop[field], `${context} 缺少 ${field}`);
      }
      assert.ok(stop.mode === 'land' || stop.mode === 'sea', `${context} 行进类型不符`);
      assert.ok(Number.isInteger(stop.chapter) && scripture[stop.chapter], `${context} 使徒行传章数越界`);
      assert.equal(stop.verses.length, 2, `${context} 经节范围应有首末两节`);
      const [start, end] = stop.verses;
      assert.ok(Number.isInteger(start) && Number.isInteger(end) && start >= 1 && start <= end
        && end <= scripture[stop.chapter].length, `${context} 经节越界`);
      const referenceStart = stop.chapter * 100 + start;
      const referenceEnd = stop.chapter * 100 + end;
      const [firstChapter, firstVerse] = endpoints.start;
      const [lastChapter, lastVerse] = endpoints.end;
      assert.ok(referenceStart >= firstChapter * 100 + firstVerse && referenceEnd <= lastChapter * 100 + lastVerse,
        `${context} 经节超出这趟旅程的叙事范围`);
      assert.ok(referenceStart >= lastReference, `${context} 经节顺序倒置`);
      lastReference = referenceStart;

      assert.equal(stop.coordinates.length, 2, `${context} 应提供经度和纬度`);
      const [longitude, latitude] = stop.coordinates;
      assert.ok(Number.isFinite(longitude) && longitude >= 12 && longitude <= 37
        && Number.isFinite(latitude) && latitude >= 30 && latitude <= 43, `${context} 坐标超出东地中海行程区域`);
      if (siteCoordinates.has(stop.site)) {
        assert.deepEqual(stop.coordinates, siteCoordinates.get(stop.site), `${context} 同一地点的坐标不一致`);
      } else {
        siteCoordinates.set(stop.site, stop.coordinates);
      }
      stopsCovered++;
    }
    const firstStop = journey.stops[0];
    const lastStop = journey.stops.at(-1);
    assert.deepEqual([firstStop.site, lastStop.site], endpoints.sites, `${location} 起终点城市不符`);
    verifyEndpoint(firstStop, endpoints.origin, '起点', location);
    verifyEndpoint(lastStop, endpoints.destination, '终点', location);
    assert.deepEqual([firstStop.chapter, firstStop.verses[0]], endpoints.start, `${location} 起点经节不符`);
    assert.deepEqual([lastStop.chapter, lastStop.verses[1]], endpoints.end, `${location} 终点经节不符`);
  }
  return stopsCovered;
}

assert.deepEqual(BIBLE_CANON.map(book => book.id), Object.keys(chapterCounts), '书卷目录须遵循 66 卷顺序');
for (const book of BIBLE_CANON) {
  assert.equal(book.chapters, chapterCounts[book.id], `${book.id} 目录章数与经文不符`);
}
const bibleChapters = verifyScripture(chapterText);
const guideImages = verifyGuides(BIBLE_CANON, BOOK_GUIDES, GENRE_GUIDES);
const luke = verifyStory(LUKE_STORY, 'LUK', 'luke', chapterText.LUK);
const acts = verifyStory(ACTS_STORY, 'ACT', 'acts', chapterText.ACT);
const stopsCovered = verifyJourneys(PAUL_JOURNEYS, chapterText.ACT);
assert.deepEqual(Object.keys(GENRE_EXPERIENCES).sort(), Object.keys(GENRE_GUIDES).sort(), '每类文体须有观察工作台');
let dimensions = 0;
for (const [genre, guide] of Object.entries(GENRE_EXPERIENCES)) {
  assertText(guide.title, `${genre} 工作台标题`); assertText(guide.instruction, `${genre} 工作台操作提示`);
  assert.ok(guide.dimensions.length >= 3 && guide.dimensions.length <= 5, `${genre} 观察维度数量`);
  assert.equal(new Set(guide.dimensions.map(d => d.key)).size, guide.dimensions.length, `${genre} 维度标识重复`);
  for (const dimension of guide.dimensions) for (const field of ['key', 'label', 'hint']) assertText(dimension[field], `${genre} 维度缺少 ${field}`);
  dimensions += guide.dimensions.length;
}
const audio = JSON.parse(readFileSync(new URL('../public/newtestament/audio-published.json', import.meta.url), 'utf8'));
assert.deepEqual(Object.keys(audio).sort(), [...beatIds].sort(), '所有分幕须有已发布配音');
const localAudioDir = new URL('../public/newtestament/audio/', import.meta.url);
const hasLocalAudioDir = existsSync(localAudioDir);
for (const [story, id] of [[LUKE_STORY, 'LUK'], [ACTS_STORY, 'ACT']]) for (const chapter of story) for (const beat of chapter.beats) {
  const text = chapterText[id][chapter.chapter].slice(beat.verses[0] - 1, beat.verses[1]).filter(s => s.trim() !== '并于上节').join('');
  const item = audio[beat.id];
  assert.equal(item.textSha256, createHash('sha256').update(text).digest('hex'), `${beat.id} 配音经文已变化`);
  assert.match(item.sha256, /^[0-9a-f]{64}$/, `${beat.id} 配音哈希格式不符`);
  assert.ok(Number.isInteger(item.bytes) && item.bytes > 0, `${beat.id} 配音字节数无效`);
  if (hasLocalAudioDir) {
    const data = readFileSync(new URL(`./${beat.id}.mp3`, localAudioDir));
    const hash = createHash('sha256').update(data).digest('hex');
    assert.equal(hash, item.sha256, `${beat.id} 配音内容哈希`); assert.equal(data.length, item.bytes, `${beat.id} 配音字节数`);
  }
  assert.equal(item.src, `https://bible-game-media.askbible.me/newtestament/audio/${beat.id}-${item.sha256}.mp3`, `${beat.id} 配音托管地址`);
  assert.ok(item.seconds > 0 && item.voice === 'zh-CN-YunyangNeural', `${beat.id} 配音元数据`);
}
console.log(`圣经审计通过：66 卷 ${bibleChapters} 章及逐卷导读，九类文体、${dimensions} 个观察维度与 ${guideImages} 张导读图，路加和使徒行传共 52 章、${luke.beatsCovered + acts.beatsCovered} 幕、${luke.versesCovered + acts.versesCovered} 节及 ${Object.keys(audio).length} 段配音，保罗四趟旅程共 ${stopsCovered} 站。`);
