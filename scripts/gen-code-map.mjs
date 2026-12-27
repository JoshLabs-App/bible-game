#!/usr/bin/env node
/**
 * 自动扫描生成 docs/CODE_MAP.md（01圣经游戏 零盲搜全局代码导航地图）
 * 用法：
 *   npm run map         # 重新扫描真实文件与行号并写入 docs/CODE_MAP.md
 *   npm run map:check   # CI 校验 docs/CODE_MAP.md 是否与当前源码严格一致
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function readLines(rel) {
  const full = resolve(root, rel);
  return existsSync(full) ? readFileSync(full, 'utf8').split('\n') : [];
}

function findAnchors(rel, patterns) {
  const lines = readLines(rel);
  const items = [];
  for (const { label, re } of patterns) {
    const idx = lines.findIndex((l) => re.test(l));
    if (idx >= 0) items.push(`- ${label}（\`${re.source.slice(0, 48)}\`）`);
  }
  return { total: lines.length, items };
}

function findAnchorsInTree(facadeRel, dirRel, patterns) {
  const files = [facadeRel];
  const fullDir = resolve(root, dirRel);
  if (existsSync(fullDir)) {
    const sub = readdirSync(fullDir)
      .filter((f) => f.endsWith('.ts'))
      .sort((a, b) => a.localeCompare(b))
      .map((f) => `${dirRel}/${f}`);
    files.push(...sub);
  }
  const lineMap = new Map(files.map((f) => [f, readLines(f)]));
  const total = [...lineMap.values()].reduce((s, arr) => s + arr.length, 0);
  const items = [];
  for (const { label, re } of patterns) {
    for (const f of files) {
      const idx = lineMap.get(f).findIndex((l) => re.test(l));
      if (idx >= 0) {
        items.push(`- \`${f}\` — ${label}`);
        break;
      }
    }
  }
  return { facadeLines: lineMap.get(facadeRel)?.length ?? 0, fileCount: files.length, total, items };
}

function scanDirSummary(dirRel, extRe, descMap = {}) {
  const fullDir = resolve(root, dirRel);
  if (!existsSync(fullDir)) return [];
  const files = readdirSync(fullDir)
    .filter((f) => extRe.test(f))
    .sort((a, b) => a.localeCompare(b));
  return files.map((file) => {
    const rel = `${dirRel}/${file}`;
    const lines = readLines(rel);
    const exports = [];
    for (const line of lines) {
      const m = line.match(/^export\s+(?:async\s+)?(?:function|class|const|interface|type)\s+([A-Za-z0-9_]+)/);
      if (m && exports.length < 5) exports.push(`\`${m[1]}\``);
    }
    const desc = descMap[file] || (exports.length ? `导出 ${exports.join(', ')}` : '样式/模块分片');
    return `| \`${rel}\` | ${desc} |`;
  });
}

function scanHtmlEntries() {
  const entries = [
    { route: '`/`（创世记 1–50 章 2.5D 沙盘主站）', html: 'index.html', worker: '`wrangler.jsonc` (`genesis-sinai`)' },
    { route: '`/?ch=33` / 独立站 `/`（雅博渡口和解）', html: 'index.html', worker: '`wrangler.ch33.jsonc` (`genesis-ch33`)' },
    { route: '`/jabbok.html`（雅博天亮独立交互小品）', html: 'jabbok.html', worker: '`wrangler.jsonc` (`genesis-sinai`)' },
    { route: '`/bible.html`（全本圣经 66 卷文体与新约旅程）', html: 'bible.html', worker: '`wrangler.jsonc` (`genesis-sinai`)' },
  ];
  return entries.map((e) => {
    const htmlText = readLines(e.html).join('\n');
    const scriptMatch = htmlText.match(/<script[^>]*src=["']([^"']+)["']/);
    const scriptSrc = scriptMatch ? `\`${scriptMatch[1].replace(/^\//, '')}\`` : '-';
    return `| ${e.route} | \`${e.html}\` | ${scriptSrc} | ${e.worker} |`;
  });
}

const macroWorldAnchors = findAnchorsInTree('src/game/macroWorld.ts', 'src/game/macroWorld', [
  { label: '`Ch33ShowcasePhase` / `Ch33ShowcaseState` 第 33 章三幕状态定义', re: /export type Ch33ShowcasePhase\b|export interface Ch33ShowcaseState\b/ },
  { label: '`class MacroWorld` 全书 1–50 章核心沙盘世界状态机门面', re: /^export class MacroWorld\b/ },
  { label: '`enterChapter` 章节进入与单位/聚落初始化入口', re: /^\s*enterChapter\s*\(/ },
  { label: '第 33 章三队家眷、550 只礼物牲畜、自家牧群与以扫 400 人生成区', re: /if \(chapter === 33\)/ },
  { label: '`getCh33ShowcaseState` / `handleCh33CanvasClick` 第 33 章沙盘直点与推进', re: /\bgetCh33ShowcaseState\s*\(/ },
  { label: '`commandSuccothEscort` 疏割护牧路线、步速、等队尾与搭棚指令', re: /\bcommandSuccothEscort\s*\(/ },
  { label: '`updateCh33Showcase` 第 33 章实时和解演出与渡河状态机帧更新', re: /^\s*updateCh33Showcase\s*\(/ },
  { label: '`update` 每帧物理移动、视野、粒子与生态牧声主更新', re: /^\s*update\s*\(\s*this:\s*MacroWorld,\s*dt:\s*number\s*\)|^\s*update\s*\(\s*dt:\s*number\s*\)/ },
]);

const macroRendererAnchors = findAnchorsInTree('src/engine/macroRenderer.ts', 'src/engine/macroRenderer', [
  { label: '`class MacroRenderer` 45° 等轴测沙盘与太空圆地球统一渲染器门面', re: /^export class MacroRenderer\b/ },
  { label: '`renderMain` 主画布地形、聚落、单位、石碑与特效合成入口', re: /^\s*renderMain\s*\(/ },
  { label: '`resolveSiteSettlementSprawl` 聚落/部落黑帐/疏割草棚/所多玛连片城区渲染', re: /resolveSiteSettlementSprawl\(/ },
  { label: '创 3:21 前后衣冠时序分界核验点（门禁 1 强校验）', re: /currentChapter > 3 \|\| \(world\.currentChapter === 3 && world\.currentVerse >= 21\)/ },
  { label: '`renderMinimap` 右下角微缩古近东战术小地图渲染', re: /^\s*renderMinimap\s*\(/ },
]);

const procRendererAnchors = findAnchorsInTree('src/assets/proceduralRenderer.ts', 'src/assets/procedural', [
  { label: '`class ProceduralRenderer` 高清精灵图集与程序化单位/建筑绘制门面', re: /^export class ProceduralRenderer\b|^export class ProceduralAssetRenderer\b/ },
  { label: '`drawHumanOrAngel` 五阶段时代衣冠（兽皮衣/游牧袍/包头女眷/彩衣/埃及宰相）映射', re: /^\s*(?:private\s+)?drawHumanOrAngel\s*\(/ },
  { label: '`drawAnimal` 牛羊驼驴零弹跳平地交替迈步与低头吃草动画（门禁 5 强校验）', re: /^\s*(?:private\s+)?drawAnimal\s*\(/ },
  { label: '`drawMonument` 祭坛、方舟、巴别塔庙、城门楼与圣卷碑绘制', re: /^\s*(?:private\s+)?drawMonument\s*\(/ },
]);

const histAnchors = findAnchors('src/data/historicalConstraints.ts', [
  { label: '`resolveEraAttireRegime` 创 1–50 五阶段衣冠体制解析', re: /export function resolveEraAttireRegime\b/ },
  { label: '`resolveSiteSettlementSprawl` 创 4 初村 → 游牧营帐 → 所多玛大城与倾覆废墟演进', re: /export function resolveSiteSettlementSprawl\b/ },
]);

const mainAnchors = findAnchors('src/main.ts', [
  { label: '`initCh33StageDom` .. `initSilentAutoUpdate` 模块装配序列', re: /^initCh33StageDom\(\);/ },
  { label: 'URL 参数（`?ch=33` / `?play=succoth` / `?skipIntro=1`）启动路由解析', re: /const initParams = new URLSearchParams/ },
  { label: '`#ge-zoom-dock` 右侧 Google-Maps 无极缩放条与 3D 地球悬浮栏挂载', re: /const zoomDockEl = document\.createElement/ },
  { label: '`function frame` `requestAnimationFrame` 主游戏循环', re: /^function frame\(now: number\): void/ },
]);

const APP_MODULE_DESC = {
  'cameraAndVoice.ts': '镜头平滑聚焦、`Ch33VoicePlayer`、`NarrationPlayer` 与西奈山巅降火编排',
  'canvasControls.ts': '2.5D 画布点击/框选/拖拽、虚拟摇杆、触屏双指缩放、滚轮锚点缩放与快捷键',
  'ch33StageDom.ts': '第 33 章黎明金顶栏、底岛、高光经文浮卡与「左雅各/右以扫」剧场对话舞台',
  'chaptersAndControls.ts': '50 章切换、原典抉择弹窗、章末盖印复习、50 章目录与顶栏按钮事件',
  'cinemaAndSinai.ts': '纪元配乐切换、Veo 3.1 异象浮窗、史诗片头剧院、西奈四段语音与转场帷幕',
  'silentUpdate.ts': '后台静默无感更新（HEAD 比对 ETag，空闲时自动刷新，无任何 UI）',
  'mobileAndStele.ts': '手机竖屏拇指行动坞、抽屉书卷、支线圣卷碑有奖答题卡与 60 碑题库中心',
  'runtimeContext.ts': '核心单例（`world`/`renderer`/`sound`/`cam`）、共享状态 `rt` 与跨模块动作表 `actions`',
  'scriptureAndGuided.ts': '摩西羊皮书卷经文列表、分幕路线条、实时圣言横幅与历史年代时间线标尺',
  'succothAndCh33Ui.ts': '疏割护牧面板/行动条与第 33 章三幕交互浮岛状态刷新',
  'unifiedHud.ts': '全书 1–50 章统一《帝国时代》三栏战术与四维读经 HUD 刷新',
  'viewport.ts': '视口尺寸与画布局部坐标换算（`toAppCoords`）',
};

const MACRO_WORLD_DESC = {
  'types.ts': '沙盘进度存档、战争迷雾圆、西奈序幕与第 33 章三幕状态类型定义',
  'persistenceAndFog.ts': '本地存档读写、学者积分头衔升级、战争迷雾火把圆揭示与镜头震动',
  'ch33Spawn.ts': '第 33 章雅博渡口地理锚点、三队家眷、四类礼物牲畜、自家牧群与以扫 400 人生成',
  'guidedEnvironmentAndSpawn.ts': '第 1–2 章受造六日演化、伊甸园环境同步与全书引导章节单位生成',
  'ch33ShowcaseStateAndBows.ts': '第 33 章疏割护牧指令、三幕状态汇总、气泡管理与「一连七次俯伏」交互步进',
  'ch33ActionsAndCanvas.ts': '第 33 章主行动推进（差遣礼物/整编三队/疏割搭棚/示剑筑坛）与画布直点命中',
  'guidedTaskActions.ts': '引导任务分幕解锁、摩西追火派遣、任务结算与第 3–50 章圣地行军任务推进',
  'chapterAndUnits.ts': '50 章进入初始化（`enterChapter`）、天象切换与非引导章节列祖宗族单位部署',
  'checkpointsAndMarch.ts': '章节圣地建造结算、真实古商道里程寻路（`marchCaravanToSite`）与石碑拾取',
  'ch33Update.ts': '第 33 章专属每帧状态机（疏割护牧事件、礼物先遣、七次俯伏相拥、约旦河涉水）',
  'frameUpdate.ts': '全书主帧更新（`update`：迷雾外扩、受造波纹、单位移动、田园牧声与粒子物理）',
};

const MACRO_RENDERER_DESC = {
  'constantsAndState.ts': '古近东地名标签、伊甸四河、第 33 章水波粒子状态与空间地球过渡入口',
  'depthScenePass.ts': '`renderMain` 主场景合成与深度排序（圣地建筑群、支线圣卷碑、单位与创造异象）',
  'terrainAndWaters.ts': '等轴测视口裁剪、地形底板、海拔光影、波斯湾/红海海岸波浪与诺亚洪水层',
  'creationAndEdenOverlays.ts': '创 1–2 受造穹苍、旱地波纹、伊甸四河源头、生命树光晕与基路伯火焰剑特效',
  'ch33Overlays.ts': '第 33 章雅博浅滩涉水、三队家眷光环、七次俯伏计数环、沙地脚印与疏割搭棚预览',
  'trailsAndBeacons.ts': '战争迷雾遮罩、古商道驼队轨迹、圣言光柱信标、摩西追火引导线与框选矩形',
  'labelsEffectsAndMinimap.ts': '圣地古今双语铭牌、高空区域地名、浮动粒子/文字与右下角古近东战术小地图',
};

const PROCEDURAL_DESC = {
  'tilesAndNodes.ts': '等轴测地形菱形砖（草地/沙漠/水域/肥沃泥土）与野外资源节点绘制',
  'campBuildings.ts': '游牧黑山羊绒帐棚、泥砖居所、水井、青铜时代粮仓与木石祭坛绘制',
  'humanAndAttire.ts': '五阶段时代衣冠（伊甸无衣、兽皮衣、列祖条纹袍、包头女眷、彩衣、埃及宰相）人物绘制',
  'animalsAndUnits.ts': '人物/动物单位统一入口与牛、羊、骆驼、毛驴零弹跳平地迈步/低头吃草动画',
  'monumentsAndCities.ts': '挪亚方舟、巴别塔庙、两河金字形神塔、迦南城门、埃及金字塔与所多玛倾覆废墟绘制',
  'sinaiAndSteles.ts': '西奈山荆棘圣火异象、伊甸生命树、支线圣卷考据石碑与引路圣火特效绘制',
};

const STYLE_MODULE_DESC = {
  'tokens.css': '由 `src/theme/theme-palette.ts` 自动生成的深/浅双主题系统色彩变量真源',
  'base-and-navigation.css': '全局重置、`body` 容器声明、主画布、`#top-bar` 顶栏与左侧摩西书卷',
  'bottom-hud.css': '`#bottom-hud` 底部三栏战术与四维学圣经控制台',
  'modals-and-directory.css': '通用弹窗、全球同期文明全图、50 章目录矩阵与窄屏容器断点',
  'guided-study.css': '第 1–2 章分幕路线条、实时圣言横幅与「有晚上有早晨」叙事帷幕',
  'joystick-and-revelation.css': '左下虚拟摇杆与支线圣卷碑羊皮启示卡',
  'mobile-thumb.css': '手机竖屏（`<= 820px` 容器）无界沙盘与底部单手拇指行动坞',
  'stele-quests.css': '圣卷碑有奖问答选项、积分头衔横幅与待做题题库列表',
  'cinema-and-globe.css': 'Veo 3.1 片头剧院、圣迹异象浮窗、年代时间线标尺与右侧无极缩放坞',
  'ch33-showcase.css': '第 33 章独立黎明金顶栏、交互底岛与护牧状态条',
  'ch33-stage-cards.css': '第 33 章「左雅各/右以扫」剧场对话栏、高光经文浮卡与 `<= 820px` 适配',
};

const appRows = scanDirSummary('src/app', /\.ts$/, APP_MODULE_DESC);
const macroWorldRows = scanDirSummary('src/game/macroWorld', /\.ts$/, MACRO_WORLD_DESC);
const macroRendererRows = scanDirSummary('src/engine/macroRenderer', /\.ts$/, MACRO_RENDERER_DESC);
const proceduralRows = scanDirSummary('src/assets/procedural', /\.ts$/, PROCEDURAL_DESC);
const gameSubRows = [
  ...scanDirSummary('src/game/gameWorld', /\.ts$/),
  ...scanDirSummary('src/game/scenarios', /\.ts$/),
];
const dataSubRows = [
  ...scanDirSummary('src/data/geography', /\.ts$/),
  ...scanDirSummary('src/data/guided', /\.ts$/),
  ...scanDirSummary('src/data/plan', /\.ts$/),
];
const audioAndUiSubRows = [
  ...scanDirSummary('src/audio/narration', /\.ts$/),
  ...scanDirSummary('src/ui/atlas', /\.ts$/),
];
const styleRows = scanDirSummary('src/styles', /\.css$/, STYLE_MODULE_DESC);
const htmlRows = scanHtmlEntries();

const md = `# 01圣经游戏 全局代码导航地图（自动生成）

> 由 \`scripts/gen-code-map.mjs\` 自动扫描真实文件生成，不写行号/行数，避免每次编辑都产生改动（运行 \`npm run map\` 秒级刷新，\`pre-commit\` 自动同步）。
> **AI 使用铁律**：全仓源码单文件 \`<= 800\` 行（\`npm run check:boundaries\` 硬门禁）；先查本表定位文件，用 \`rg -n\` 找锚点后按 \`40–80\` 行切片读取，严禁盲搜。

---

## 1. 业务域直达路由表（改什么功能直接去哪）

| 业务域 | 世界状态与数据层（\`src/game/*\` · \`src/data/*\`） | 渲染、音频与交互层（\`src/engine/*\` · \`src/app/*\` · \`src/styles/*\`） | 门禁与校验脚本 |
| :--- | :--- | :--- | :--- |
| **创世记 1–50 章沙盘主线** | \`src/game/macroWorld.ts\`（\`macroWorld/*\`）<br>\`src/data/genesis50ChaptersPlan.ts\`（\`plan/*\`）<br>\`src/data/guidedCreationChapters.ts\`（\`guided/*\`）<br>\`src/data/genesisStoryContent.ts\` | 主入口：\`src/main.ts\`<br>顶栏/目录/复习：\`src/app/chaptersAndControls.ts\`<br>三栏 HUD：\`src/app/unifiedHud.ts\`<br>画布手势：\`src/app/canvasControls.ts\` | \`scripts/audit-story.mjs\`<br>\`scripts/verify-story-engine.mjs\` |
| **第 33 章（雅博和解·疏割护牧·示剑筑坛）** | \`src/game/macroWorld/ch33*.ts\`<br>\`src/game/succothEscort.ts\` · \`succothEscortLayout.ts\`<br>\`src/data/guided/chapter33AndTransitions.ts\` | 舞台 DOM：\`src/app/ch33StageDom.ts\`<br>底岛&护牧 UI：\`src/app/succothAndCh33Ui.ts\`<br>21 句角色语音：\`src/audio/ch33VoicePlayer.ts\`<br>样式：\`src/styles/ch33-showcase.css\` · \`src/styles/ch33-stage-cards.css\` | \`scripts/audit-fidelity.mjs\`<br>\`npm run build:ch33\` |
| **圣经考据、时代衣冠与城市演进** | \`src/data/historicalConstraints.ts\`<br>\`src/data/geography/middleEastSites.ts\` | 等轴测合成：\`src/engine/macroRenderer.ts\`（\`macroRenderer/*\`）<br>精灵与步态：\`src/assets/proceduralRenderer.ts\`（\`procedural/*\`）<br>WebP 图集：\`src/assets/hdSprites.ts\` | \`scripts/audit-fidelity.mjs\`（六道硬门禁） |
| **3D 圆地球、古商道与年代标尺** | \`src/data/geography/globalErasAndCivs.ts\`<br>\`src/data/ancientRoadsKm.ts\` | 地球渲染：\`src/engine/continuousGlobeRenderer.ts\` · \`src/engine/webglEarthGlobe.ts\`<br>对照弹窗：\`src/ui/globalAtlasView.ts\`（\`atlas/*\`）<br>标尺：\`src/app/scriptureAndGuided.ts\` | \`npm run typecheck\` |
| **摩西书卷、真人旁白与生态牧声** | \`src/data/genesisScriptureData.ts\`<br>\`src/data/sinaiPrologueAudio.ts\` | 书卷列表：\`src/app/scriptureAndGuided.ts\`<br>西奈语音：\`src/app/cinemaAndSinai.ts\`<br>朗读器：\`src/audio/narrationPlayer.ts\`（\`narration/*\`）<br>竖琴&牧声：\`src/audio/soundEngine.ts\` | \`scripts/audit-fidelity.mjs\`（Gate 5） |
| **支线圣卷碑 60 题有奖问答** | \`src/data/steleQuests.ts\` | 答题卡&题库：\`src/app/mobileAndStele.ts\`<br>样式：\`src/styles/stele-quests.css\` | \`scripts/audit-fidelity.mjs\`（Gate 2） |
| **全本圣经 66 卷文体工作台 & 雅博小品** | \`src/data/bibleCanon.ts\` · \`src/data/genreGuides.ts\`<br>\`src/data/lukeStory.ts\` · \`src/data/actsStory.ts\` · \`src/data/paulJourneys.ts\` | 66卷应用：\`src/bible.ts\` · \`src/genreExperience.ts\`<br>雅博天亮：\`src/ui/jabbokDawnView.ts\` · \`src/game/jabbokDawn.ts\` | \`scripts/audit-bible.mjs\` |
| **单一色彩总表** | \`src/theme/theme-palette.ts\` | 令牌同步：\`src/styles/tokens.css\`<br>静默更新：\`src/core/silentUpdate.ts\` | \`scripts/check-hardcoded-colors.mjs\`<br>\`scripts/sync-theme-tokens.mjs\` |

---

## 2. 核心子系统锚点（按文件 + 关键字 rg 直达）

### \`src/main.ts\`
${mainAnchors.items.join('\n')}

### \`src/game/macroWorld.ts\` + \`src/game/macroWorld/*\`
${macroWorldAnchors.items.join('\n')}

### \`src/engine/macroRenderer.ts\` + \`src/engine/macroRenderer/*\`
${macroRendererAnchors.items.join('\n')}

### \`src/assets/proceduralRenderer.ts\` + \`src/assets/procedural/*\`
${procRendererAnchors.items.join('\n')}

### \`src/data/historicalConstraints.ts\`
${histAnchors.items.join('\n')}

---

## 3. 全仓模块化子目录清单（单文件全部 \`<= 800\` 行）

### A. \`src/app/*.ts\` 应用交互子模块
| 文件路径 | 职责说明 |
| :--- | :--- |
${appRows.join('\n')}

### B. \`src/game/macroWorld/*.ts\` 沙盘世界与第 33 章状态机子模块
| 文件路径 | 职责说明 |
| :--- | :--- |
${macroWorldRows.join('\n')}

### C. \`src/engine/macroRenderer/*.ts\` 45° 等轴测沙盘渲染管线子模块
| 文件路径 | 职责说明 |
| :--- | :--- |
${macroRendererRows.join('\n')}

### D. \`src/assets/procedural/*.ts\` 高清精灵与程序化衣冠/建筑/动物子模块
| 文件路径 | 职责说明 |
| :--- | :--- |
${proceduralRows.join('\n')}

### E. \`src/game/gameWorld/*\` · \`src/game/scenarios/*\` · \`src/data/{geography,guided,plan}/*\` · \`src/audio/narration/*\` · \`src/ui/atlas/*\`
| 文件路径 | 职责说明 |
| :--- | :--- |
${[...gameSubRows, ...dataSubRows, ...audioAndUiSubRows].join('\n')}

### F. \`src/styles/*.css\` 样式子表（由 \`src/styles.css\` 按序加载）
| 文件路径 | 职责说明 |
| :--- | :--- |
${styleRows.join('\n')}

---

## 4. 多页入口与 Cloudflare Workers 发布路由表

| 访问路径 / 模式 | HTML 入口 | 前端脚本入口 | 部署配置 |
| :--- | :--- | :--- | :--- |
${htmlRows.join('\n')}

---

## 5. 高频同名易混概念防踩坑对照表

| 需求关键词 | 唯一真入口（改这里） | 严禁混淆的模块 |
| :--- | :--- | :--- |
| **第 33 章雅博和解（主沙盘三幕）** | \`src/game/macroWorld/ch33*.ts\` + \`src/app/ch33StageDom.ts\` + \`src/app/succothAndCh33Ui.ts\` | ≠ 独立晨光小品 \`jabbok.html\`（\`src/ui/jabbokDawnView.ts\`） |
| **系统配色 / 新增按钮与浮层颜色** | \`src/theme/theme-palette.ts\`（跑 \`npm run sync:theme\` 生成 \`src/styles/tokens.css\`） | ≠ 严禁在 \`src/app/*\` 或新样式表私写 \`#hex\` / \`rgb()\`（\`check:colors\` 0 容忍拦截） |
| **手机竖屏响应式** | \`body\` 容器查询 \`@container app-viewport (max-width: 820px)\` + \`src/app/viewport.ts\` | ≠ 移动端布局统一走容器查询，不在 \`#app\` 业务样式内新写 \`@media (max-width: 820px)\` |
| **可再生构建与归档目录** | \`dist\` / \`dist-ch33\` / \`.wrangler\` → \`../../TEMP/BibleGame-TEMP/*\`；孤本无损原图 \`artifacts\` → \`../01圣经游戏-本机留存/artifacts\` | ≠ 严禁在 \`.gitignore\` 给软链目录加尾斜杠 \`/\`，严禁误删 \`artifacts/*-2026-11-17\` 与根目录离线 \`.html\` |
`;

const outPath = resolve(root, 'docs/CODE_MAP.md');
if (process.argv.includes('--check')) {
  const cur = existsSync(outPath) ? readFileSync(outPath, 'utf8') : '';
  if (cur !== md) {
    console.error('❌ docs/CODE_MAP.md 已过期，与当前代码不一致，请运行 npm run map 刷新！');
    process.exit(1);
  }
  console.log(`✅ docs/CODE_MAP.md 与最新代码严格同步（${md.split('\n').length} 行）`);
} else {
  mkdirSync(resolve(root, 'docs'), { recursive: true });
  writeFileSync(outPath, md, 'utf8');
  console.log(`✅ 已更新 docs/CODE_MAP.md（${md.split('\n').length} 行）`);
}
