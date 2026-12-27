#!/usr/bin/env node
/**
 * 卡带通用转换器：把「看到3D圣经世界」的章节卡带（TypeScript 源）批量导出为本项目可消费的 JSON 快照。
 *
 * 用法：
 *   node scripts/convert-cartridges.mjs            # 转换全部卡带
 *   node scripts/convert-cartridges.mjs --scene ch33
 *
 * 设计要点：
 * - 卡带是纯数据（只 `import type`），用 esbuild 内联打包后取默认导出的对象。
 * - 产物落在 src/data/geography/cartridges/，属门禁白名单目录（纯数据 + 类型）。
 * - 源项目缺失时优雅降级：保留既有 JSON 快照并跳过，不阻断构建。
 * - 不做数据改写，只做「结构归一 + 字段裁剪」，保证考据结论原样搬运。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'src/data/geography/cartridges');

/** 源项目（看到·圣经世界）根目录；可用环境变量覆盖以适配不同机器路径。 */
const SOURCE_ROOT =
  process.env.SEEBIBLE_ROOT ??
  path.resolve(ROOT, '..', '看到3D圣经世界');

/** 卡带清单：key 为本项目内部 id，value 为源项目相对路径与展示名。 */
const CARTRIDGES = [
  { id: 'creation', file: 'src/cartridges/gen/creation.ts', title: '创世记 1 章 · 太初与六日受造' },
  { id: 'ch27', file: 'src/cartridges/gen/ch27.ts', title: '创世记 27 章 · 暗室求福与北奔哈兰' },
  { id: 'ch33', file: 'src/cartridges/gen/ch33.ts', title: '创世记 33 章 · 雅各与以扫相拥' },
  { id: 'moriah', file: 'src/cartridges/gen/moriah.ts', title: '创世记 22 章 · 摩利亚山献以撒' },
  { id: 'exodus', file: 'src/cartridges/exodus/sinai.ts', title: '出埃及记 19 章 · 西奈山与十诫' },
  { id: 'temple', file: 'src/cartridges/kingdom/temple.ts', title: '列王纪上 8 章 · 所罗门圣殿落成' },
  { id: 'carmel', file: 'src/cartridges/kingdom/carmel.ts', title: '列王纪上 18 章 · 迦密山烈火' },
  { id: 'galilee', file: 'src/cartridges/gospels/galilee.ts', title: '马可福音 4 章 · 加利利海风浪' },
  { id: 'calvary', file: 'src/cartridges/gospels/calvary.ts', title: '路加福音 24 章 · 各各他与空坟墓' },
  { id: 'athens', file: 'src/cartridges/acts/athens.ts', title: '使徒行传 17 章 · 雅典宣讲' },
  { id: 'patmos', file: 'src/cartridges/revelation/patmos.ts', title: '启示录 1 章 · 拔摩海岛启示' },
];

/**
 * 显式水域地标表。
 *
 * 不能用「海拔 < 0 即水域」判断：创 33 章约旦河谷（-282m）是旱地河谷，
 * 只有真正的湖海才是水域。此表是语义真源，新增卡带时在此登记。
 */
const WATER_LANDMARK_IDS = new Set(['galilee_midlake']);

/**
 * 零海拔海域地标：海拔恰为 0m 且名称含「海」的地标是海平线/海面本体
 * （如启示录 1 章「爱琴海东晓」），同样按水域处理，
 * 让海岛章呈现「四面环海」而非一整块草地。
 */
function isWaterLandmark(l) {
  if (WATER_LANDMARK_IDS.has(l.id)) return true;
  if (l.elevationMeters !== 0) return false;
  return /海|湖|水域|sea|lake/i.test(`${l.name} ${l.hebrewSub}`);
}

/**
 * 卡带地标 → 真实经纬度表（见 src/data/geography/landmarkGeo.ts）。
 * 这里内联一份最小副本以便脚本独立运行；TS 侧有权威版本。
 */
const LANDMARK_GEO = {
  beersheba_tent: [31.24, 34.84],
  penuel_jabbok: [32.1147, 35.6000],
  jabbok_plain: [32.0755, 35.5919],
  seir_fork: [32.0402, 35.5882],
  succoth: [32.1892, 35.5779],
  shechem: [32.2128, 35.2900],
  beersheba_camp: [31.24, 34.84],
  moriah_foothill: [31.762, 35.222],
  moriah_summit_altar: [31.778, 35.235],
  thicket_ram_ridge: [31.792, 35.248],
  sinai_tabernacle: [28.610, 33.955],
  sinai_summit: [28.544, 33.975],
  twelve_tribes_camp: [28.640, 33.990],
  sinai_covenant_altar: [28.572, 33.962],
  solomon_temple_main: [31.778, 35.235],
  ark_procession: [31.7715, 35.2315],
  bronze_sea_court: [31.7795, 35.2375],
  city_of_david: [31.7705, 35.2290],
  carmel_summit_altar: [32.668, 35.075],
  mediterranean_lookout: [32.653, 35.028],
  kishon_brook: [32.602, 35.098],
  jezreel_gate: [32.557, 35.351],
  capernaum_shore: [32.8803, 35.5753],
  capernaum_synagogue: [32.8803, 35.5753],
  beatitudes_hill: [32.8765, 35.5660],
  galilee_midlake: [32.8200, 35.5900],
  gethsemane_olive: [31.7790, 35.2400],
  temple_mount_veil: [31.7780, 35.2350],
  calvary_skull_rock: [31.7775, 35.2280],
  garden_rolling_tomb: [31.7815, 35.2430],
  areopagus_hill: [37.9720, 23.7240],
  athens_agora: [37.9755, 23.7280],
  unknown_god_altar: [37.9735, 23.7262],
  acropolis_parthenon: [37.9715, 23.7267],
  patmos_grotto: [37.3089, 26.5472],
  patmos_john_terrace: [37.3095, 26.5490],
  seven_lampstands: [37.3200, 26.5600],
  new_jerusalem_horizon: [37.3100, 26.6000],
};

const args = process.argv.slice(2);
const sceneFilter = args.includes('--scene')
  ? args[args.indexOf('--scene') + 1]
  : null;

function log(msg) {
  process.stdout.write(`${msg}\n`);
}

function fail(msg) {
  process.stderr.write(`[convert-cartridges] ✗ ${msg}\n`);
  process.exitCode = 1;
}

if (!fs.existsSync(SOURCE_ROOT)) {
  log(`[convert-cartridges] 源项目不存在：${SOURCE_ROOT}`);
  log('[convert-cartridges] 保留既有 JSON 快照，跳过转换。');
  log('[convert-cartridges] 如需转换，请设置 SEEBIBLE_ROOT 环境变量指向「看到3D圣经世界」项目根目录。');
  process.exit(0);
}

let esbuild;
try {
  const require = createRequire(import.meta.url);
  esbuild = require('esbuild');
} catch {
  try {
    esbuild = await import(path.join(SOURCE_ROOT, 'node_modules/esbuild/lib/main.js'));
  } catch {
    fail('找不到 esbuild，无法编译卡带 TypeScript 源。');
    process.exit(1);
  }
}

fs.mkdirSync(OUT_DIR, { recursive: true });

/** 从卡带对象抽取本项目需要的字段，结构归一但不改写考据文本。 */
function normalize(cartridge, meta) {
  const landmarks = cartridge.landmarks.map((l) => ({
    id: l.id,
    name: l.name,
    hebrewSub: l.hebrewSub,
    wx: l.wx,
    wz: l.wz,
    elevationMeters: l.elevationMeters,
    certainty: l.certainty,
    modernSite: l.modernSite,
    summary: l.summary,
    biblicalAnchor: l.biblicalAnchor,
    isWater: isWaterLandmark(l),
    // 真实经纬度：用于接入真实 DEM 地形与 3D 地图同源数据
    lat: LANDMARK_GEO[l.id] ? LANDMARK_GEO[l.id][0] : null,
    lon: LANDMARK_GEO[l.id] ? LANDMARK_GEO[l.id][1] : null,
  }));

  const acts = cartridge.acts.map((a) => ({
    id: a.id,
    index: a.index,
    shortLabel: a.shortLabel,
    title: a.title,
    versesLabel: a.versesLabel,
    startVerse: a.startVerse,
    endVerse: a.endVerse,
    landmarkId: a.landmarkId,
    tagline: a.tagline,
    interactive: a.interactive
      ? { kind: a.interactive.kind, promptTitle: a.interactive.promptTitle, promptHint: a.interactive.promptHint }
      : null,
  }));

  const verses = cartridge.verses.map((v) => ({
    verse: v.verse,
    startSec: v.startSec,
    endSec: v.endSec,
    text: v.text,
    actId: v.actId,
    landmarkId: v.landmarkId,
    sceneFact: v.sceneFact,
    routeProgress: v.routeProgress,
  }));

  const studyCards = cartridge.studyCards.map((c) => ({
    id: c.id,
    category: c.category,
    categoryLabel: c.categoryLabel,
    title: c.title,
    verses: c.verses,
    certainty: c.certainty,
    hebrewTerm: c.hebrewTerm ?? null,
    hebrewTranslit: c.hebrewTranslit ?? null,
    hebrewMeaning: c.hebrewMeaning ?? null,
    oneLineInsight: c.oneLineInsight,
    detail: c.detail,
    crossRef: c.crossRef,
    focusLandmarkId: c.focusLandmarkId,
  }));

  const stage = cartridge.stage
    ? {
        id: cartridge.stage.id,
        actors: cartridge.stage.actors.map((a) => ({
          id: a.id,
          label: a.label,
          personId: a.personId ?? null,
          lifeStage: a.lifeStage ?? null,
          spriteUrl: a.spriteUrl,
          x: a.x,
          z: a.z,
          size: a.size,
          visible: a.visible !== false,
          flipX: a.flipX === true,
        })),
        props: cartridge.stage.props.map((p) => ({
          id: p.id,
          kind: p.kind,
          spriteUrl: p.spriteUrl ?? null,
          x: p.x,
          z: p.z,
          size: p.size,
        })),
        herds: (cartridge.stage.herds ?? []).map((h) => ({
          spriteUrl: h.spriteUrl,
          cx: h.cx,
          cz: h.cz,
          rx: h.rx,
          rz: h.rz,
          count: h.count,
          size: h.size,
        })),
      }
    : null;

  return {
    id: meta.id,
    sceneId: cartridge.sceneId,
    bookId: cartridge.bookId,
    bookName: cartridge.bookName,
    chapter: cartridge.chapter,
    title: cartridge.title,
    subtitle: cartridge.subtitle,
    chapterTitle: meta.title,
    eraStage: cartridge.eraStage,
    bigIdea: cartridge.bigIdea,
    audioUrl: cartridge.audioUrl,
    durationSec: cartridge.durationSec,
    returnLatLon: cartridge.returnLatLon,
    landmarks,
    acts,
    verses,
    studyCards,
    stage,
    routes: {
      // 源卡带用「雅各主线/以扫回程」两个字段承载任意章节的行进路线，
      // 在本项目统一抽象为「主线 / 支线」。
      main: cartridge.jacobRoutePoints.map((p) => [p[0], p[1]]),
      secondary: cartridge.esauSeirRoutePoints.map((p) => [p[0], p[1]]),
    },
  };
}

let converted = 0;
let skipped = 0;

for (const meta of CARTRIDGES) {
  if (sceneFilter && meta.id !== sceneFilter) continue;

  const abs = path.join(SOURCE_ROOT, meta.file);
  if (!fs.existsSync(abs)) {
    log(`[convert-cartridges] ⚠ 缺少源文件，跳过：${meta.file}`);
    skipped++;
    continue;
  }

  try {
    const result = await esbuild.build({
      entryPoints: [abs],
      bundle: true,
      format: 'esm',
      write: false,
      platform: 'node',
      logLevel: 'silent',
    });
    const code = result.outputFiles[0].text;
    const tmpFile = path.join(OUT_DIR, `.tmp-${meta.id}.mjs`);
    fs.writeFileSync(tmpFile, code);
    const mod = await import(`file://${tmpFile}?t=${Date.now()}`);
    fs.rmSync(tmpFile, { force: true });

    const cartridge = Object.values(mod)[0];
    if (!cartridge || !cartridge.landmarks) {
      fail(`卡带 ${meta.id} 结构异常，未取到 landmarks`);
      continue;
    }

    const normalized = normalize(cartridge, meta);
    const outFile = path.join(OUT_DIR, `${meta.id}.json`);
    fs.writeFileSync(outFile, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');
    converted++;
    log(
      `[convert-cartridges] ✓ ${meta.id.padEnd(9)} 地标${String(normalized.landmarks.length).padStart(2)} 幕${String(normalized.acts.length).padStart(2)} 经文${String(normalized.verses.length).padStart(2)} 考据卡${String(normalized.studyCards.length).padStart(2)} → ${path.relative(ROOT, outFile)}`,
    );
  } catch (err) {
    fail(`转换 ${meta.id} 失败：${err.message}`);
  }
}

log(`[convert-cartridges] 完成：成功 ${converted} 章，跳过 ${skipped} 章。`);
