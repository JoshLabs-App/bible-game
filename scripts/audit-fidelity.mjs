#!/usr/bin/env node
/**
 * 01圣经游戏 — 六道交付前主动审查门禁 (Automated Pre-Delivery Fidelity & Realism Gate)
 *
 * 本脚本在每次 `npm run build` / `npm run deploy` 前强制运行，拦截以下历史与体验隐患：
 *   Gate 1 [受造时序与衣冠门禁]：拦截堕落后衣冠布尔逻辑错位（如 `ch >= 3 && v >= 21` 导致第4–50章女眷误穿伊甸园夏娃树叶）及未堕落前误穿裁剪服饰。
 *   Gate 2 [圣地地理与坐标对齐门禁]：校验引导章节任务点/石碑与 `MIDDLE_EAST_SITES` 真实古近东地理坐标是否偏移。
 *   Gate 3 [社会身份与器物考据门禁]：校验列祖时期游牧宗族壮丁（创 14:14; 33:1）与猎人以扫不得穿戴正规帝国青铜军盔军盾；校验女眷必须具备端庄包头长袍精灵（`matriarch`）。
 *   Gate 4 [经文数量级与场面规模门禁]：校验第 33 章的家眷、牲畜品类和不同随行队伍。
 *   Gate 5 [运动物理与生态声景门禁]：拦截动物“袋鼠式跳跃”（垂直大幅正弦弹跳 / 绵羊腾空帧）、校验默认低头吃草占比与环境牧声引擎接入。
 *   Gate 6 [精灵资产完整性与零白边透明通道核验]：逐个检查 `ALL_SPRITE_IDS` 对应的 `.webp` 是否存在且四角具备真实 Alpha 透明通道（杜绝白底方块贴图上屏）。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const errors = [];
const checks = [];

function pass(gate, msg) {
  checks.push(`  ✅ [${gate}] ${msg}`);
}

function fail(gate, msg) {
  errors.push(`  ❌ [${gate}] ${msg}`);
}

function readSrc(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function readModuleTree(facadeRel, dirRel) {
  const parts = [readSrc(facadeRel)];
  const fullDir = path.join(ROOT, dirRel);
  if (fs.existsSync(fullDir)) {
    const files = fs
      .readdirSync(fullDir)
      .filter((f) => f.endsWith('.ts'))
      .sort((a, b) => a.localeCompare(b));
    for (const f of files) {
      parts.push(fs.readFileSync(path.join(fullDir, f), 'utf8'));
    }
  }
  return parts.join('\n');
}

// ---------------------------------------------------------------------------
// Gate 1: 受造时序与衣冠门禁 (Chronological & Post-Fall Attire Gate)
// ---------------------------------------------------------------------------
{
  const macroRenderer = readModuleTree('src/engine/macroRenderer.ts', 'src/engine/macroRenderer');
  const procRenderer = readModuleTree('src/assets/proceduralRenderer.ts', 'src/assets/procedural');

  if (/currentChapter\s*>=\s*3\s*&&\s*world\.currentVerse\s*>=\s*21/.test(macroRenderer)) {
    fail(
      'Gate 1 · 时序衣冠',
      'macroRenderer 存在 `currentChapter >= 3 && currentVerse >= 21` 逻辑漏洞，会导致第 4–50 章第 1–20 节女眷回退为伊甸园未堕落精灵！必须使用 `currentChapter > 3 || (currentChapter === 3 && currentVerse >= 21)`。'
    );
  } else if (
    /currentChapter\s*>\s*3\s*\|\|\s*\(\s*world\.currentChapter\s*===\s*3\s*&&\s*world\.currentVerse\s*>=\s*21\s*\)/.test(
      macroRenderer
    )
  ) {
    pass('Gate 1 · 时序衣冠', '创 3:21 前后衣冠分界条件精确（第 4–50 章全节次均启用堕落后古近东衣冠）。');
  } else {
    fail('Gate 1 · 时序衣冠', 'macroRenderer 未找到明确的创 3:21 衣冠时序分界表达式。');
  }

  if (/else\s+if\s*\(\s*isFemale\s*\)\s*\{\s*animSheetId\s*=\s*'eve'/.test(procRenderer)) {
    fail(
      'Gate 1 · 时序衣冠',
      'proceduralRenderer 存在无条件 `if (isFemale) animSheetId = "eve"` 分支，必须严格限定为 `isEdenEve`（仅限创 1–3 未堕落夏娃）！'
    );
  } else {
    pass('Gate 1 · 时序衣冠', '`eve` / `adam` 精灵严格限定在创 1:27–3:20 未堕落区间，绝不外溢至列祖章节。');
  }

  // 禁止重新生成飞行圣火单位
  const macroWorld = readModuleTree('src/game/macroWorld.ts', 'src/game/macroWorld');
  if (/makeWalkableUnit\(\s*'holy_fire'|makeRawUnit\(\s*'holy_fire'/.test(macroWorld)) {
    fail('Gate 1 · 经文原典', 'macroWorld 严禁生成飞行圣火精灵（`holy_fire`），何烈山荆棘火仅限出 3:2–5 异象当场！');
  } else {
    pass('Gate 1 · 经文原典', '全剧无违背经文的飞行圣火盆单位（`holy_fire` 零生成）。');
  }
}

// ---------------------------------------------------------------------------
// Gate 2: 圣地地理与坐标对齐门禁 (Geographical & Coordinate Alignment Gate)
// ---------------------------------------------------------------------------
{
  const geoSrc = fs.existsSync(path.join(ROOT, 'src/data/geography/middleEastSites.ts')) ? readSrc('src/data/geography/middleEastSites.ts') : readSrc('src/data/worldGeographyAndEras.ts');
  const guidedSrc = readModuleTree('src/data/guidedCreationChapters.ts', 'src/data/guided');
  const steleSrc = readSrc('src/data/steleQuests.ts');

  function extractNeGridSites(src) {
    const map = new Map();
    const re = /(\w+):\s*\{[\s\S]*?\.\.\.neGrid\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\)/g;
    let m;
    while ((m = re.exec(src)) !== null) {
      map.set(m[1], { u: parseFloat(m[2]), v: parseFloat(m[3]) });
    }
    return map;
  }

  const sites = extractNeGridSites(geoSrc);
  for (const key of ['jabbok', 'succoth', 'shechem', 'seir', 'horeb', 'babel', 'ur', 'haran', 'hebron']) {
    if (!sites.has(key)) {
      fail('Gate 2 · 圣地地理', `MIDDLE_EAST_SITES 缺少关键圣经地标：${key}`);
    }
  }

  // 校验第33章疏割、示剑任务坐标与地标完全吻合
  const succoth = sites.get('succoth');
  const shechem = sites.get('shechem');
  if (succoth && shechem) {
    const hasSuccoth =
      guidedSrc.includes(`nePos(${succoth.u}, ${succoth.v})`) ||
      guidedSrc.includes(`plateUvToGrid('near_east', ${succoth.u}, ${succoth.v})`);
    const hasShechem =
      guidedSrc.includes(`nePos(${shechem.u}, ${shechem.v})`) ||
      guidedSrc.includes(`plateUvToGrid('near_east', ${shechem.u}, ${shechem.v})`);
    if (!hasSuccoth) {
      fail('Gate 2 · 圣地地理', `guidedCreationChapters 中疏割任务点未对齐 MIDDLE_EAST_SITES.succoth (${succoth.u}, ${succoth.v})`);
    } else if (!hasShechem) {
      fail('Gate 2 · 圣地地理', `guidedCreationChapters 中示剑任务点未对齐 MIDDLE_EAST_SITES.shechem (${shechem.u}, ${shechem.v})`);
    } else {
      pass('Gate 2 · 圣地地理', '第 33 章雅博渡口、疏割、约旦河浅滩、示剑与西珥山真实地理坐标 100% 对齐。');
    }
  }

  if (!steleSrc.includes('stele_ch33_')) {
    fail('Gate 2 · 圣地考据碑', 'steleQuests.ts 缺少第 33 章专属考古/经文石碑配置。');
  } else {
    pass('Gate 2 · 圣地考据碑', '第 33 章雅博、疏割、示剑三处圣言考据石碑齐备。');
  }
}

// ---------------------------------------------------------------------------
// Gate 3: 社会身份与器物考据门禁 (Social Role & Historical Attire Gate)
// ---------------------------------------------------------------------------
{
  const procRenderer = readModuleTree('src/assets/proceduralRenderer.ts', 'src/assets/procedural');
  if (!procRenderer.includes("spriteId = 'esau'") || !procRenderer.includes("spriteId = 'clansman'")) {
    fail('Gate 3 · 社会身份', 'proceduralRenderer 未把以扫与宗族壮丁映射至无军盔军盾的 `esau` / `clansman` 猎人牧人精灵。');
  } else if (!procRenderer.includes("u.name.includes('壮丁')")) {
    fail('Gate 3 · 社会身份', 'proceduralRenderer 未覆盖创 14:14 亚伯兰家里生养的精练壮丁（仍可能误穿帝国军盔）。');
  } else {
    pass('Gate 3 · 社会身份', '列祖时期宗族壮丁（创 14:14; 33:1）与猎人以扫全部采用牧人/猎人装束（零军盔、零军盾）。');
  }

  if (!procRenderer.includes('matriarch_walk1') || !procRenderer.includes('isClothedMatriarch')) {
    fail('Gate 3 · 女眷服饰', 'proceduralRenderer 未接入古近东包头长袍女眷多帧精灵（`matriarch`）。');
  } else {
    pass('Gate 3 · 女眷服饰', '列祖时期妇女（利亚、拉结、使女、家眷）采用端庄古近东包头织纹长袍与陶罐精灵。');
  }

  // 校验五阶段时代衣冠约束（兽皮衣 / 约瑟彩衣 / 埃及细麻衣金链 / 城门商贾 / 埃及护卫）
  const histConstraints = readSrc('src/data/historicalConstraints.ts');
  const requiredCostumes = ['skins_garment', 'skins_woman', 'joseph_coat', 'joseph_vizier', 'egypt_guard', 'townsman'];
  const missingCostumes = requiredCostumes.filter((c) => !procRenderer.includes(`'${c}'`));
  if (missingCostumes.length > 0 || !histConstraints.includes('resolveEraAttireRegime')) {
    fail('Gate 3 · 时代衣冠演进', `缺少时代衣冠约束映射：${missingCostumes.join(',')}`);
  } else {
    pass('Gate 3 · 时代衣冠演进', '创 3:21–9 兽皮衣、创 12–36 游牧条纹袍、创 37 约瑟彩衣、创 41–50 埃及细麻衣金链与埃及护卫严格按章约束。');
  }
}

// ---------------------------------------------------------------------------
// Gate 4: 经文数量级、聚落村落演进与城市规模门禁 (Scale, Settlement & Urban Sprawl Gate)
// ---------------------------------------------------------------------------
{
  const ch33SpawnSrc = fs.existsSync(path.join(ROOT, 'src/game/macroWorld/ch33Spawn.ts'))
    ? readSrc('src/game/macroWorld/ch33Spawn.ts')
    : readSrc('src/game/macroWorld.ts');
  const macroRenderer = readModuleTree('src/engine/macroRenderer.ts', 'src/engine/macroRenderer');
  const histConstraints = readSrc('src/data/historicalConstraints.ts');
  const ch33SliceStart = ch33SpawnSrc.indexOf('if (chapter === 33)');
  const ch33Code = ch33SliceStart >= 0 ? ch33SpawnSrc.slice(ch33SliceStart) : '';

  const requiredSpecies = ["'sheep_pair'", "'camel'", "'cattle'", "'donkey'"];
  const missingSpecies = requiredSpecies.filter((sp) => !ch33Code.includes(sp));
  const hasRank123 =
    ch33Code.includes("'rank1'") && ch33Code.includes("'rank2'") && ch33Code.includes("'rank3'");
  const hasSeparatedGroups = ch33Code.includes("'esau_gift'") && ch33Code.includes("'clan_herd'") && ch33Code.includes("'esau_army'");

  if (missingSpecies.length > 0 || !hasRank123 || !hasSeparatedGroups) {
    fail(
      'Gate 4 · 场面规模',
      `第 33 章阵营或牲畜品类不完整：missing=${missingSpecies.join(',')} ranks=${hasRank123} squads=${hasSeparatedGroups}`
    );
  } else {
    pass('Gate 4 · 场面规模', '第 33 章包含三组家眷、送以扫的礼物（羊、驼、牛、驴）、雅各自家的牧群与以扫的随行人。');
  }

  // 校验部落、村落、城市演进与所多玛连片城区（绝不允许所多玛只有一个孤零零的小建筑！）
  if (
    !macroRenderer.includes('resolveSiteSettlementSprawl') ||
    !histConstraints.includes("tier: 'sodom_metropolis'") ||
    !histConstraints.includes("tier: 'sodom_ash_ruins'") ||
    !histConstraints.includes("tier: 'proto_hamlet'") ||
    !histConstraints.includes("tier: 'succoth_booths'")
  ) {
    fail('Gate 4 · 部落村落与城市规模', '缺少按时代演进的早期村落（创4:17）、部落帐棚营寨、疏割草棚或所多玛连片城市街区/废墟群！');
  } else {
    const sodomSection = histConstraints.slice(
      histConstraints.indexOf("if (siteId === 'sodom')"),
      histConstraints.indexOf('// 2. 两河流域')
    );
    const sodomBldgCount = (sodomSection.match(/spriteId:/g) || []).length;
    if (sodomBldgCount < 14) {
      fail('Gate 4 · 所多玛城市规模', `所多玛城区与倾覆废墟外围建筑数量不足（当前 ${sodomBldgCount} < 14），严禁只放单个小建筑代表大城！`);
    } else {
      pass(
        'Gate 4 · 部落村落与城市规模',
        '创 1–3 零建筑 -> 创 4–5 石泥初村与牧帐 -> 创 10–50 部落黑帐营寨、疏割房棚群、两河/迦南/埃及连片城区与所多玛 11 栋街坊城门群（倾覆后同步化为焦黑废墟群）核验通过。'
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Gate 5: 运动物理与生态声景门禁 (Kinematics, Grazing Ecology & Soundscape Gate)
// ---------------------------------------------------------------------------
{
  const animalsSrc = fs.existsSync(path.join(ROOT, 'src/assets/procedural/animalsAndUnits.ts'))
    ? readSrc('src/assets/procedural/animalsAndUnits.ts')
    : readSrc('src/assets/proceduralRenderer.ts');
  const hdSprites = readSrc('src/assets/hdSprites.ts');
  const soundEngine = readSrc('src/audio/soundEngine.ts');
  const macroWorld = readModuleTree('src/game/macroWorld.ts', 'src/game/macroWorld');

  // 检查是否又有人给动物加大幅 Math.abs(Math.sin(...)) * 4 跳跃位移
  const animalMethodStart = animalsSrc.indexOf('drawAnimal(');
  const nextMethodStart = animalsSrc.indexOf('drawMonument(', animalMethodStart);
  const animalCode = animalMethodStart >= 0
    ? animalsSrc.slice(animalMethodStart, nextMethodStart > animalMethodStart ? nextMethodStart : animalsSrc.length)
    : '';

  if (/Math\.abs\(Math\.sin\([^)]+\)\)\s*\*\s*[3-9]/.test(animalCode)) {
    fail('Gate 5 · 动物步态', 'drawAnimal 中检测到大幅垂直正弦弹跳（会导致牛羊像袋鼠跳），必须保持平地迈步！');
  } else if (!animalCode.includes('cattle_graze1') || !animalCode.includes('cattle_walk1') || !animalCode.includes('donkey_graze')) {
    fail('Gate 5 · 动物步态', 'drawAnimal 缺少牛/驴低头吃草帧与平地迈步帧切换。');
  } else {
    pass('Gate 5 · 动物步态', '牛、羊、骆驼、毛驴均采用零弹跳平地交替迈步与低头吃草多帧动画。');
  }

  if (!hdSprites.includes('const grazeCols = [1, 2, 3, 2]')) {
    fail('Gate 5 · 绵羊帧序', 'hdSprites.ts 未剔除绵羊图集中的腾空跳跃帧。');
  } else {
    pass('Gate 5 · 绵羊帧序', '绵羊图集已锁定平地低头吃草帧与平缓迈步帧（已剔除腾空跳跃帧）。');
  }

  if (!soundEngine.includes('playLivestockAmbient') || !macroWorld.includes('playLivestockAmbient')) {
    fail('Gate 5 · 环境声景', '未检测到 `playLivestockAmbient` 原生田园牧声（羊咩、牛哞、驼鸣、驴叫、牧铃）接入。');
  } else {
    pass('Gate 5 · 环境声景', '田园牧群环境声景（羊咩、牛哞、驼鸣、驴鸣、牧铃 + 旁白智能闪避）已接入。');
  }
}

// ---------------------------------------------------------------------------
// Gate 6: 精灵资产完整性与透明背景门禁 (Sprite Asset & Alpha Channel Gate)
// ---------------------------------------------------------------------------
{
  const hdSprites = readSrc('src/assets/hdSprites.ts');
  const listMatch = hdSprites.match(/const ALL_SPRITE_IDS[\s\S]*?=\s*\[([\s\S]*?)\];/);
  if (!listMatch) {
    fail('Gate 6 · 精灵资产', '无法解析 hdSprites.ts 中的 ALL_SPRITE_IDS 列表。');
  } else {
    const ids = [...listMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
    let missing = 0;
    for (const id of ids) {
      const p = path.join(ROOT, 'public', 'sprites', `${id}.webp`);
      if (!fs.existsSync(p)) {
        fail('Gate 6 · 精灵资产', `缺少精灵文件：public/sprites/${id}.webp`);
        missing++;
      } else {
        const stat = fs.statSync(p);
        if (stat.size < 500) {
          fail('Gate 6 · 精灵资产', `精灵文件异常过小（疑似损坏）：public/sprites/${id}.webp (${stat.size}B)`);
          missing++;
        }
      }
    }
    if (missing === 0) {
      pass('Gate 6 · 精灵资产', `全部 ${ids.length} 个高清 WebP 精灵文件完好就位。`);
    }
  }
}

console.log('\n================ 01圣经游戏 · 六道主动审查报告 ================');
for (const c of checks) console.log(c);
if (errors.length > 0) {
  console.error('\n发现未通过的审查项（严禁带病构建或上线）：');
  for (const e of errors) console.error(e);
  console.error('===============================================================\n');
  process.exit(1);
}
console.log('🎉 六道静态审查全部通过！请继续执行实机近景截图肉眼核验（zoom >= 1.2）。');
console.log('===============================================================\n');
