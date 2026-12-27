import { HdSpriteId } from '../assets/hdSprites';
import { MIDDLE_EAST_SITES } from './worldGeographyAndEras';

/**
 * 创世记 1–50 章「聚落演进、城市街区与时代衣冠」考据约束引擎
 *
 * 严格遵循圣经原典时序与古近东青铜时代考古事实：
 *   Stage 0 [创 1:1–3:20 · 太初与未堕落伊甸]：
 *     - 零人工建筑、零帐棚、零城邑、零纺织裁剪服饰；始祖仅以晨光/园中枝叶含蓄遮映。
 *   Stage 1 [创 3:21–4:16 · 出伊甸早期农牧与兽皮衣期]：
 *     - 神用皮子做衣服给亚当和妻子穿（`skins_garment` / `skins_woman`）；尚未建城。
 *   Stage 2 [创 4:17–9:29 · 洪水前早期村落与帐棚起源 & 方舟重建初期]：
 *     - 创 4:17 该隐建造人类最早的小土石垣村落（以诺聚落 `proto_stone_hut` + `mudbrick_homestead`），
 *       创 4:20 雅八作「住帐棚、牧养牲畜之人的祖师」（`nomad_tent_black` / `shepherd_tent_side`）；
 *     - 此时绝无创 10–11 章才出现的帝国大塔庙、金字塔或死海五城大都会！
 *   Stage 3 [创 10:1–11:32 · 列国分散、宁录筑城与示拿巴别塔纪]：
 *     - 创 10:10–12 宁录在示拿与亚述建造巴别、尼尼微等大城，创 10:19 迦南境界延及所多玛、蛾摩拉，
 *       创 11:3 烧砖拿石漆筑城与塔；各大泥砖城邦群落正式兴起！
 *   Stage 4 [创 12:1–50:26 · 列祖圣约迁徙与青铜时代城邦都会 / 部落营寨并存期]：
 *     - 城市不是孤零零一个图标！所多玛、吾珥、哈兰、大马色、尼尼微、示剑、基拉耳、孟菲斯等均拥有
 *       由城门楼（`city_gatehouse`）、主城堡/神庙/大塔庙、双层商铺（`mudbrick_market`）、内院平顶民居
 *       （`mudbrick_courtyard`）、泥砖面包炉农舍（`mudbrick_homestead`）及城门市民组成的**立体城市群落**！
 *     - 同时列祖在希伯仑幔利橡树、别是巴、伯特利、基列、疏割、歌珊地支搭的是**多顶黑山羊绒部落帐棚营寨**
 *       （主帐 `nomad_tent_black` + 侧帐 `shepherd_tent_side` + 疏割牲畜草棚 `succoth_booth`）！
 *     - 创 19:24 之后，所多玛整片城区连同外围街巷全部化为焦黑硫磺断壁残垣群（`sodom_ruins` + 多座 `burnt_ruin_house`），绝不再恢复完好民居！
 */

export type EraAttireRegime =
  | 'eden_innocence'      // 创 1:26–3:20：未堕落，零裁剪服饰
  | 'antediluvian_skins'  // 创 3:21–9:29：早期兽皮衣与粗朴毛皮时期（禁后期华丽条纹织锦与帝国军甲）
  | 'post_babel_nations'  // 创 10–11：列国初分，早期美索不达米亚粗麻/羊毛织袍
  | 'patriarchal_canaan'  // 创 12–36, 38：列祖半游牧条纹羊毛袍、包头巾、城邦市民流苏袍
  | 'joseph_egypt';       // 创 37, 39–50：彩衣少年 -> 埃及细麻衣金链宰相、埃及折褶白麻裙侍卫与歌珊牧族并存

export function resolveEraAttireRegime(chapter: number, verse: number): EraAttireRegime {
  if (chapter < 3 || (chapter === 3 && verse < 21)) {
    return 'eden_innocence';
  }
  if (chapter <= 9) {
    return 'antediluvian_skins';
  }
  if (chapter <= 11) {
    return 'post_babel_nations';
  }
  if (chapter === 37 || chapter >= 39) {
    return 'joseph_egypt';
  }
  return 'patriarchal_canaan';
}

export interface SettlementBuildingPlacement {
  /** 相对于地标中心 (site.gx + 0.5, site.gy + 0.5) 的网格偏移 */
  dgx: number;
  dgy: number;
  spriteId: HdSpriteId;
  /** 在 zoom = 1.0 时的基准像素尺寸 */
  baseSizePx: number;
  minPx: number;
  maxPx: number;
  flipX?: boolean;
}

export type SettlementTier =
  | 'none'
  | 'proto_hamlet'       // 创 4:17–9 早期石泥圆屋 + 牧帐原始村落
  | 'nomad_camp'         // 游牧宗族多帐棚部落营地（希伯仑、别是巴、基列、歌珊前期等）
  | 'succoth_booths'     // 创 33:17 疏割盖房与牲畜草棚群
  | 'fortified_town'     // 迦南与边疆设防城邑（示剑、基拉耳、但城）
  | 'sodom_metropolis'   // 创 10–19:23 所多玛死海平原繁华大城群（创 13:10 滋润如耶和华的园子、城门广场、连片街坊）
  | 'sodom_ash_ruins'    // 创 19:24–50 所多玛连片焦黑硫磺倾覆废墟群
  | 'mesopotamian_city'  // 吾珥、巴别、尼尼微、哈兰、大马色等两河/亚兰泥砖大都会
  | 'egyptian_capital';  // 埃及孟菲斯/安城王室金字塔 + 粮仓 + 街坊大都会

/**
 * 根据当前章节与节次，严格判定某座地标周边的聚落/村庄/城市街区演进形态：
 * - 创 1–3：全地零村落、零城市（`'none'`）
 * - 创 4–5：仅示拿/东方原野出现人类最早的新石器土石圆屋村落与雅八牧帐（创 4:17–20）
 * - 创 6–9：大洪水淹没旧世界，方舟停亚拉腊山，地面无旧城池
 * - 创 10–50：按真实圣经地理与考古规模展开部落帐棚营寨、农业村镇与宏大设防城市街区！
 */
export function resolveSiteSettlementSprawl(
  siteId: string,
  chapter: number,
  verse: number,
  isBuilt: boolean,
  isSodomBurning: boolean
): { tier: SettlementTier; buildings: SettlementBuildingPlacement[] } {
  // 门禁约束：创 1–3 章尚未有任何人类村落、部落营寨或城市！
  if (chapter <= 3) {
    return { tier: 'none', buildings: [] };
  }

  // 门禁约束：创 6–9 章大洪水审判与刚出方舟期，平原城邑尚未重建
  if (chapter >= 6 && chapter <= 9) {
    if (siteId === 'ararat' && chapter >= 8) {
      return {
        tier: 'nomad_camp',
        buildings: [
          { dgx: -2.4, dgy: 1.9, spriteId: 'nomad_tent_black', baseSizePx: 118, minPx: 54, maxPx: 168 },
          { dgx: 2.2, dgy: 2.1, spriteId: 'shepherd_tent_side', baseSizePx: 102, minPx: 46, maxPx: 146, flipX: true },
        ],
      };
    }
    return { tier: 'none', buildings: [] };
  }

  // 创 4–5 章：洪水前早期人类——创 4:17 该隐建首座小邑（以诺村落）与 4:20 雅八住帐棚牧畜（全数布设在幼发拉底河东北侧冲积草地，避开河道水面！）
  if (chapter === 4 || chapter === 5) {
    if (siteId === 'babel') {
      return {
        tier: 'proto_hamlet',
        buildings: [
          { dgx: 2.3, dgy: -2.1, spriteId: 'proto_stone_hut', baseSizePx: 122, minPx: 58, maxPx: 174 },
          { dgx: 4.4, dgy: -1.2, spriteId: 'proto_stone_hut', baseSizePx: 114, minPx: 54, maxPx: 162, flipX: true },
          { dgx: 2.6, dgy: -4.0, spriteId: 'mudbrick_homestead', baseSizePx: 126, minPx: 60, maxPx: 178 },
          { dgx: 0.4, dgy: -2.6, spriteId: 'nomad_tent_black', baseSizePx: 116, minPx: 52, maxPx: 164 },
          { dgx: 4.1, dgy: -3.2, spriteId: 'shepherd_tent_side', baseSizePx: 98, minPx: 46, maxPx: 140 },
        ],
      };
    }
    return { tier: 'none', buildings: [] };
  }

  // ===================== 创 10–50 章：洪水后列国城邦、村庄与游牧宗族部落 =====================

  // 1. 所多玛与平原城邑（创 10:19; 13:10–12; 14:2; 18:20; 19:1–28）
  // 绝不能只放一个小方框建筑！创 19:1–4 记载有城门广场、街道、四围合城老少住宅与商铺（全部排布在死海东岸陆地平原 dgx >= -0.8，严禁下海）！
  if (siteId === 'sodom') {
    const isDestroyed = (chapter === 19 && (verse >= 24 || isSodomBurning)) || chapter >= 20;
    if (isDestroyed) {
      return {
        tier: 'sodom_ash_ruins',
        buildings: [
          { dgx: 2.6, dgy: -2.4, spriteId: 'burnt_ruin_house', baseSizePx: 138, minPx: 62, maxPx: 196 },
          { dgx: 4.8, dgy: -1.3, spriteId: 'burnt_ruin_house', baseSizePx: 132, minPx: 60, maxPx: 188, flipX: true },
          { dgx: 2.8, dgy: 1.6, spriteId: 'burnt_ruin_house', baseSizePx: 142, minPx: 64, maxPx: 202, flipX: true },
          { dgx: 5.0, dgy: 1.8, spriteId: 'burnt_ruin_house', baseSizePx: 136, minPx: 62, maxPx: 192 },
          { dgx: 0.6, dgy: 3.1, spriteId: 'burnt_ruin_house', baseSizePx: 126, minPx: 56, maxPx: 178 },
          { dgx: 3.2, dgy: 3.6, spriteId: 'burnt_ruin_house', baseSizePx: 122, minPx: 54, maxPx: 174, flipX: true },
          { dgx: 0.4, dgy: -3.2, spriteId: 'burnt_ruin_house', baseSizePx: 128, minPx: 58, maxPx: 182 },
        ],
      };
    }
    return {
      tier: 'sodom_metropolis',
      buildings: [
        // 创 19:1「罗得正坐在所多玛城门口」：东南大道宏伟泥砖石基城门楼
        { dgx: 0.8, dgy: 3.1, spriteId: 'city_gatehouse', baseSizePx: 164, minPx: 76, maxPx: 232 },
        // 城内与环城繁华商铺、双层泥砖楼宇、平顶内院住宅与外郭村坊（沿死海东岸滋润平原层层铺开！）
        { dgx: 2.7, dgy: -2.2, spriteId: 'mudbrick_courtyard', baseSizePx: 144, minPx: 66, maxPx: 204 },
        { dgx: 4.8, dgy: -1.4, spriteId: 'mudbrick_market', baseSizePx: 142, minPx: 64, maxPx: 200 },
        { dgx: 2.8, dgy: 1.4, spriteId: 'mudbrick_market', baseSizePx: 138, minPx: 62, maxPx: 196, flipX: true },
        { dgx: 5.1, dgy: 1.3, spriteId: 'mudbrick_courtyard', baseSizePx: 146, minPx: 66, maxPx: 206, flipX: true },
        { dgx: 3.1, dgy: 3.4, spriteId: 'mudbrick_homestead', baseSizePx: 134, minPx: 60, maxPx: 188 },
        { dgx: 5.4, dgy: 3.2, spriteId: 'mudbrick_homestead', baseSizePx: 132, minPx: 60, maxPx: 186, flipX: true },
        { dgx: 0.4, dgy: -3.1, spriteId: 'mudbrick_courtyard', baseSizePx: 138, minPx: 62, maxPx: 194 },
        { dgx: 3.4, dgy: -4.2, spriteId: 'mudbrick_homestead', baseSizePx: 122, minPx: 54, maxPx: 172, flipX: true },
        { dgx: 6.8, dgy: -0.2, spriteId: 'proto_stone_hut', baseSizePx: 112, minPx: 50, maxPx: 158 },
        // 创 13:12「罗得渐渐挪移帐棚，直到所多玛」：城郊牧人帐棚
        { dgx: 1.2, dgy: -5.0, spriteId: 'nomad_tent_black', baseSizePx: 112, minPx: 50, maxPx: 158 },
      ],
    };
  }

  // 2. 两河流域与叙利亚大都会：迦勒底的吾珥、巴别（创 10–11）、尼尼微、哈兰、大马色
  if (siteId === 'ur' || siteId === 'nineveh' || siteId === 'haran' || siteId === 'damascus') {
    return {
      tier: 'mesopotamian_city',
      buildings: [
        { dgx: 0.4, dgy: 3.2, spriteId: 'city_gatehouse', baseSizePx: 158, minPx: 72, maxPx: 224 },
        { dgx: -3.2, dgy: -1.9, spriteId: 'mudbrick_courtyard', baseSizePx: 142, minPx: 64, maxPx: 198 },
        { dgx: 3.2, dgy: -1.8, spriteId: 'mudbrick_market', baseSizePx: 140, minPx: 64, maxPx: 196, flipX: true },
        { dgx: -3.6, dgy: 1.4, spriteId: 'mudbrick_market', baseSizePx: 136, minPx: 60, maxPx: 190 },
        { dgx: 3.5, dgy: 1.5, spriteId: 'mudbrick_courtyard', baseSizePx: 138, minPx: 62, maxPx: 194, flipX: true },
        { dgx: -2.2, dgy: 3.1, spriteId: 'mudbrick_homestead', baseSizePx: 128, minPx: 56, maxPx: 180 },
        { dgx: 2.6, dgy: 3.0, spriteId: 'mudbrick_homestead', baseSizePx: 126, minPx: 56, maxPx: 178, flipX: true },
        // 哈兰城外水井与牧人帐棚（创 24:11; 29:2）
        ...(siteId === 'haran'
          ? [{ dgx: -4.8, dgy: 3.2, spriteId: 'nomad_tent_black' as HdSpriteId, baseSizePx: 114, minPx: 50, maxPx: 160 }]
          : []),
      ],
    };
  }

  if (siteId === 'babel') {
    if (chapter === 10 || (chapter === 11 && verse < 8)) {
      return {
        tier: 'mesopotamian_city',
        buildings: [
          { dgx: -3.4, dgy: -2.0, spriteId: 'mudbrick_courtyard', baseSizePx: 140, minPx: 62, maxPx: 196 },
          { dgx: 3.4, dgy: -1.8, spriteId: 'mudbrick_market', baseSizePx: 138, minPx: 62, maxPx: 194 },
          { dgx: -3.6, dgy: 1.8, spriteId: 'mudbrick_homestead', baseSizePx: 132, minPx: 58, maxPx: 186, flipX: true },
          { dgx: 3.5, dgy: 1.9, spriteId: 'mudbrick_courtyard', baseSizePx: 136, minPx: 60, maxPx: 190, flipX: true },
          { dgx: 0.2, dgy: 3.5, spriteId: 'city_gatehouse', baseSizePx: 154, minPx: 70, maxPx: 218 },
        ],
      };
    }
    // 创 11:8「他们就止工，不造那城了」：半荒废泥砖残垣
    return {
      tier: 'sodom_ash_ruins',
      buildings: [
        { dgx: -3.2, dgy: 1.8, spriteId: 'burnt_ruin_house', baseSizePx: 124, minPx: 54, maxPx: 174 },
        { dgx: 3.1, dgy: 1.6, spriteId: 'mudbrick_homestead', baseSizePx: 118, minPx: 52, maxPx: 166, flipX: true },
      ],
    };
  }

  // 3. 迦南重镇设防城邑：示剑（创 12:6; 33:18–19; 34）、摩利亚/撒冷（创 14:18）、基拉耳（创 20; 26）、但/拉亿（创 14:14）
  if (siteId === 'shechem' || siteId === 'moriah' || siteId === 'gerar' || siteId === 'dan') {
    const isShechem = siteId === 'shechem';
    return {
      tier: 'fortified_town',
      buildings: [
        // 示剑西侧立起哈抹坚固城门与泥砖城邑，东侧平原则支搭雅各买地帐棚（创 33:18「在城东支搭帐棚」）！
        { dgx: -2.8, dgy: -1.8, spriteId: 'city_gatehouse', baseSizePx: 148, minPx: 68, maxPx: 208 },
        { dgx: -4.2, dgy: -0.2, spriteId: 'mudbrick_courtyard', baseSizePx: 134, minPx: 60, maxPx: 188 },
        { dgx: -2.4, dgy: -3.2, spriteId: 'mudbrick_market', baseSizePx: 132, minPx: 58, maxPx: 184, flipX: true },
        { dgx: -4.4, dgy: -2.1, spriteId: 'mudbrick_homestead', baseSizePx: 124, minPx: 56, maxPx: 174 },
        ...(isShechem && chapter >= 33
          ? [
              { dgx: 2.7, dgy: 1.8, spriteId: 'nomad_tent_black' as HdSpriteId, baseSizePx: 124, minPx: 56, maxPx: 174 },
              { dgx: 4.1, dgy: 0.9, spriteId: 'shepherd_tent_side' as HdSpriteId, baseSizePx: 106, minPx: 48, maxPx: 148, flipX: true },
            ]
          : [
              { dgx: 2.8, dgy: 1.5, spriteId: 'mudbrick_homestead' as HdSpriteId, baseSizePx: 126, minPx: 56, maxPx: 176, flipX: true },
            ]),
      ],
    };
  }

  // 4. 埃及王城孟菲斯/安城（创 12:14–15; 39–50）
  if (siteId === 'memphis') {
    return {
      tier: 'egyptian_capital',
      buildings: [
        { dgx: -3.4, dgy: 1.6, spriteId: 'city_gatehouse', baseSizePx: 156, minPx: 72, maxPx: 220 },
        { dgx: 3.5, dgy: 1.4, spriteId: 'mudbrick_courtyard', baseSizePx: 142, minPx: 64, maxPx: 198 },
        { dgx: -2.8, dgy: -2.3, spriteId: 'mudbrick_market', baseSizePx: 138, minPx: 62, maxPx: 194, flipX: true },
        { dgx: 3.2, dgy: -2.1, spriteId: 'mudbrick_courtyard', baseSizePx: 138, minPx: 62, maxPx: 194, flipX: true },
        ...(chapter >= 41
          ? [{ dgx: 0.4, dgy: 3.4, spriteId: 'royal_granary' as HdSpriteId, baseSizePx: 162, minPx: 74, maxPx: 228 }]
          : []),
      ],
    };
  }

  // 5. 创 33:17 疏割（Succoth）：雅各在那里为自己盖造房屋（mudbrick_homestead），又为牲畜搭棚（succoth_booth）！
  if (siteId === 'succoth' && (isBuilt || chapter >= 34)) {
    return {
      tier: 'succoth_booths',
      buildings: [
        { dgx: -2.2, dgy: -1.4, spriteId: 'mudbrick_homestead', baseSizePx: 134, minPx: 62, maxPx: 188 },
        { dgx: 2.1, dgy: -1.1, spriteId: 'succoth_booth', baseSizePx: 126, minPx: 58, maxPx: 176 },
        { dgx: -2.5, dgy: 1.7, spriteId: 'succoth_booth', baseSizePx: 122, minPx: 56, maxPx: 172, flipX: true },
        { dgx: 2.4, dgy: 1.9, spriteId: 'succoth_booth', baseSizePx: 120, minPx: 54, maxPx: 168 },
      ],
    };
  }

  // 6. 列祖常驻游牧宗族大本营与牧区村落：希伯仑幔利橡树、别是巴七井、伯特利、歌珊地、西珥山
  if (
    (siteId === 'hebron' && chapter >= 13) ||
    (siteId === 'beersheba' && chapter >= 21) ||
    (siteId === 'bethel' && (isBuilt || chapter >= 12)) ||
    (siteId === 'goshen' && chapter >= 45) ||
    (siteId === 'seir' && chapter >= 32)
  ) {
    const isGoshen = siteId === 'goshen';
    return {
      tier: 'nomad_camp',
      buildings: [
        { dgx: -2.6, dgy: 1.5, spriteId: 'nomad_tent_black', baseSizePx: 126, minPx: 56, maxPx: 176 },
        { dgx: 2.5, dgy: 1.6, spriteId: 'nomad_tent_black', baseSizePx: 120, minPx: 54, maxPx: 168, flipX: true },
        { dgx: -1.8, dgy: -2.0, spriteId: 'shepherd_tent_side', baseSizePx: 106, minPx: 48, maxPx: 148 },
        { dgx: 2.2, dgy: -1.8, spriteId: 'shepherd_tent_side', baseSizePx: 104, minPx: 48, maxPx: 146, flipX: true },
        ...(isGoshen
          ? [
              { dgx: -4.0, dgy: 0.2, spriteId: 'mudbrick_homestead' as HdSpriteId, baseSizePx: 128, minPx: 58, maxPx: 180 },
              { dgx: 3.9, dgy: 0.3, spriteId: 'succoth_booth' as HdSpriteId, baseSizePx: 118, minPx: 54, maxPx: 166 },
            ]
          : []),
      ],
    };
  }

  return { tier: 'none', buildings: [] };
}

/** 获取指定城市在当前章节应有的城门市民活动（让所多玛、吾珥、哈兰、示剑、孟菲斯真正像活生生的城邑，而非死寂空城） */
export function getAmbientUrbanTownsfolk(
  chapter: number,
  verse: number
): Array<{
  siteId: string;
  dgx: number;
  dgy: number;
  spriteId: HdSpriteId;
  flipX?: boolean;
  label?: string;
}> {
  if (chapter < 10) return [];
  const list: Array<{
    siteId: string;
    dgx: number;
    dgy: number;
    spriteId: HdSpriteId;
    flipX?: boolean;
    label?: string;
  }> = [];

  // 所多玛未倾覆前（创 10–19:23）：城门广场商贾市民往来（创 19:1 罗得坐在所多玛城门口）
  if (chapter < 19 || (chapter === 19 && verse < 24)) {
    const s = MIDDLE_EAST_SITES.sodom;
    if (s) {
      list.push(
        { siteId: 'sodom', dgx: 0.6, dgy: 4.1, spriteId: 'townsman', label: '所多玛城门商贾' },
        { siteId: 'sodom', dgx: 2.1, dgy: 3.9, spriteId: 'townswoman', flipX: true },
        { siteId: 'sodom', dgx: 3.9, dgy: 0.2, spriteId: 'townsman', flipX: true },
        { siteId: 'sodom', dgx: 1.8, dgy: -0.9, spriteId: 'townswoman' }
      );
    }
  }

  // 吾珥、哈兰、示剑常驻商旅市民
  for (const cityId of ['ur', 'haran', 'shechem'] as const) {
    list.push(
      { siteId: cityId, dgx: -1.4, dgy: 2.6, spriteId: 'townsman' },
      { siteId: cityId, dgx: 1.6, dgy: 2.4, spriteId: 'townswoman', flipX: true }
    );
  }

  // 埃及孟菲斯王城（创 12, 37, 39–50）：王室折褶白麻裙护卫与市民
  list.push(
    { siteId: 'memphis', dgx: -2.1, dgy: 2.5, spriteId: 'egypt_guard', label: '法老王城护卫' },
    { siteId: 'memphis', dgx: 1.9, dgy: 2.6, spriteId: 'egypt_guard', flipX: true },
    { siteId: 'memphis', dgx: 0.2, dgy: -1.8, spriteId: 'townswoman' }
  );

  return list;
}
