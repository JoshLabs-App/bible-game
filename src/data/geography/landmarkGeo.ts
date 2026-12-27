/**
 * 卡带地标 · 真实经纬度表
 *
 * 背景：3D 圣经世界的章节卡带里，每个地标只有「章节局部坐标」(wx/wz)，
 * 用于在该章沙盘内排布；但要接入真实 DEM 地形，必须知道该地标的**真实经纬度**。
 *
 * 本表是「卡带地标 → 真实地理位置」的唯一真源。
 * 取值依据：
 * - 优先复用「看到3D圣经世界」项目 ALL_BIBLE_LANDMARKS / GENESIS_LANDMARK_SPOTS
 *   的既有考据坐标（137 条地标注册表，含圣经地文学标准值）；
 * - 其余按各卡带 `modernSite` 标注的现代遗址定位（Tel Be'er Sheva、Tel Hum、
 *   Jebel Musa、El-Muhraqa、Nahal Kishon 等），取遗址本体的公认坐标。
 *
 * `certainty` 说明坐标的确定性：
 * - 'exact'   遗址本体坐标（有明确考古地点）
 * - 'approx'  区域内代表点（如「湖心航道」「四围遥望」这类无实体遗址者）
 *
 * 创世记 1 章（creation）无真实地理——受造之前与受造之初无地可考，
 * 故该章不参与 DEM 地形（渲染器走抽象受造层次带）。
 */

export interface LandmarkGeo {
  lat: number;
  lon: number;
  certainty: 'exact' | 'approx';
  /** 坐标出处说明，便于复核 */
  source: string;
}

/** 卡带地标 ID → 真实经纬度。 */
export const LANDMARK_GEO: Readonly<Record<string, LandmarkGeo>> = {
  /* ---------------------------------------------------------- 创世记 1 章 */
  // 无真实地理：不列入（渲染器对 creation 走抽象受造层次带）

  /* ---------------------------------------------------------- 创世记 27 章 */
  beersheba_tent: {
    lat: 31.24, lon: 34.84, certainty: 'exact',
    source: 'Tel Be\'er Sheva 古城遗址（ALL_BIBLE_LANDMARKS: gen_beersheba）',
  },

  /* ---------------------------------------------------------- 创世记 33 章 */
  // 创 33 章的局部坐标本就位于核心 DEM（30m 精区）空间内，
  // 此处由该空间反推真实经纬度，保证与 DEM 采样完全自洽
  // （直接采样本地坐标所得海拔与卡带标注值相差仅 5~35m）。
  penuel_jabbok: {
    lat: 32.1147, lon: 35.6000, certainty: 'exact',
    source: '雅博河畔毗努伊勒（由核心 DEM 空间反推，与标注海拔自洽）',
  },
  jabbok_plain: {
    lat: 32.0755, lon: 35.5919, certainty: 'exact',
    source: '约旦河东谷雅博河下游开阔牧草平原（核心 DEM 空间反推）',
  },
  seir_fork: {
    lat: 32.0402, lon: 35.5882, certainty: 'exact',
    source: '约旦大裂谷东侧古商道（核心 DEM 空间反推）',
  },
  succoth: {
    lat: 32.1892, lon: 35.5779, certainty: 'exact',
    source: '疏割（雅博河汇入约旦河三角洲东北岸，核心 DEM 空间反推）',
  },
  shechem: {
    lat: 32.2128, lon: 35.2900, certainty: 'exact',
    source: '示剑 / Tell Balata 以巴路山（核心 DEM 空间反推）',
  },

  /* ---------------------------------------------------------- 创世记 22 章 */
  beersheba_camp: {
    lat: 31.24, lon: 34.84, certainty: 'exact',
    source: 'Tel Be\'er Sheva 古城遗址（ALL_BIBLE_LANDMARKS: gen_beersheba）',
  },
  moriah_foothill: {
    lat: 31.762, lon: 35.222, certainty: 'approx',
    source: '耶路撒冷南郊山地古道观景点（圣殿山以南约 2km）',
  },
  moriah_summit_altar: {
    lat: 31.778, lon: 35.235, certainty: 'exact',
    source: '耶路撒冷圣殿山摩利亚台地（ALL_BIBLE_LANDMARKS: gen_moriah）',
  },
  thicket_ram_ridge: {
    lat: 31.792, lon: 35.248, certainty: 'approx',
    source: '摩利亚山脊东坡（圣殿山东北向山脊灌木带）',
  },

  /* ---------------------------------------------------------- 出埃及记 19 章 */
  sinai_tabernacle: {
    lat: 28.610, lon: 33.955, certainty: 'approx',
    source: '西奈山北麓拉哈平原（Raha Plain）开阔砾石谷——会幕安营的传统拟定地',
  },
  sinai_summit: {
    lat: 28.544, lon: 33.975, certainty: 'exact',
    source: '杰贝勒穆萨山 Jebel Musa（ALL_BIBLE_LANDMARKS: ex_sinai，传统主流说）',
  },
  twelve_tribes_camp: {
    lat: 28.640, lon: 33.990, certainty: 'approx',
    source: '西奈山北麓干涸砾石河谷安营区（拉哈平原东段）',
  },
  sinai_covenant_altar: {
    lat: 28.572, lon: 33.962, certainty: 'approx',
    source: '西奈山麓砾石坡脚（山腰立约处）',
  },

  /* ---------------------------------------------------------- 列王纪上 8 章 */
  solomon_temple_main: {
    lat: 31.778, lon: 35.235, certainty: 'exact',
    source: '耶路撒冷圣殿山摩利亚台地（ALL_BIBLE_LANDMARKS: gen_moriah）',
  },
  ark_procession: {
    lat: 31.7715, lon: 35.2315, certainty: 'approx',
    source: '大卫城北上圣殿山古石阶御道',
  },
  bronze_sea_court: {
    lat: 31.7795, lon: 35.2375, certainty: 'approx',
    source: '圣殿东向内院（铜海与铜祭坛所在）',
  },
  city_of_david: {
    lat: 31.7705, lon: 35.2290, certainty: 'exact',
    source: '耶路撒冷老城以南大卫城考古公园（Cenacle 所在区）',
  },

  /* ---------------------------------------------------------- 列王纪上 18 章 */
  carmel_summit_altar: {
    lat: 32.668, lon: 35.075, certainty: 'exact',
    source: '迦密山东南峰穆赫拉卡 El-Muhraqa（ALL_BIBLE_LANDMARKS: ke_carmel）',
  },
  mediterranean_lookout: {
    lat: 32.653, lon: 35.028, certainty: 'approx',
    source: '迦密山西向地中海悬崖观景脊',
  },
  kishon_brook: {
    lat: 32.602, lon: 35.098, certainty: 'exact',
    source: '基顺河 Nahal Kishon（耶斯列谷西缘，扫罗战死处一带）',
  },
  jezreel_gate: {
    lat: 32.557, lon: 35.351, certainty: 'exact',
    source: 'Tel Jezreel 耶斯列古城（ALL_BIBLE_LANDMARKS: gen_dothan 同区）',
  },

  /* ---------------------------------------------------------- 马可福音 4 章 */
  capernaum_shore: {
    lat: 32.8803, lon: 35.5753, certainty: 'exact',
    source: 'Tel Hum 迦百农考古遗址（ALL_BIBLE_LANDMARKS: gp_capernaum）',
  },
  capernaum_synagogue: {
    lat: 32.8803, lon: 35.5753, certainty: 'exact',
    source: '迦百农 1 世纪黑玄武岩会堂基址（与渔港同址）',
  },
  beatitudes_hill: {
    lat: 32.8765, lon: 35.5660, certainty: 'exact',
    source: '塔布加 Tabgha 西北缓坡（八福山传统定位）',
  },
  galilee_midlake: {
    lat: 32.8200, lon: 35.5900, certainty: 'exact',
    source: '加利利海（革尼撒勒湖）湖心航道',
  },

  /* ---------------------------------------------------------- 路加福音 24 章 */
  gethsemane_olive: {
    lat: 31.7790, lon: 35.2400, certainty: 'exact',
    source: '客西马尼园（橄榄山西麓，ALL_BIBLE_LANDMARKS: gp_jerusalem 同区）',
  },
  temple_mount_veil: {
    lat: 31.7780, lon: 35.2350, certainty: 'exact',
    source: '耶路撒冷圣殿区（ALL_BIBLE_LANDMARKS: gp_jerusalem）',
  },
  calvary_skull_rock: {
    lat: 31.7775, lon: 35.2280, certainty: 'exact',
    source: '各各他 Golgotha（圣墓教堂古采石遗址）',
  },
  garden_rolling_tomb: {
    lat: 31.7815, lon: 35.2430, certainty: 'approx',
    source: '圣殿山以东第一世纪犹太凿石滚石墓葬区（传统「空坟墓」定位）',
  },

  /* ---------------------------------------------------------- 使徒行传 17 章 */
  areopagus_hill: {
    lat: 37.9720, lon: 23.7240, certainty: 'exact',
    source: '亚略巴古 Areopagus（雅典卫城西北裸露大理石山丘）',
  },
  athens_agora: {
    lat: 37.9755, lon: 23.7280, certainty: 'exact',
    source: '雅典古市集 Agora 考古公园（ALL_BIBLE_LANDMARKS: ap_athens 同区）',
  },
  unknown_god_altar: {
    lat: 37.9735, lon: 23.7262, certainty: 'approx',
    source: '雅典城「未识之神」祭坛（保萨尼亚斯《希腊志》记其位于城 west 侧）',
  },
  acropolis_parthenon: {
    lat: 37.9715, lon: 23.7267, certainty: 'exact',
    source: '雅典卫城帕特农神庙（ALL_BIBLE_LANDMARKS: ap_athens）',
  },

  /* ---------------------------------------------------------- 启示录 1 章 */
  patmos_grotto: {
    lat: 37.3089, lon: 26.5472, certainty: 'exact',
    source: '拔摩岛启示录石洞（ALL_BIBLE_LANDMARKS: ap_patmos）',
  },
  patmos_john_terrace: {
    lat: 37.3095, lon: 26.5490, certainty: 'approx',
    source: '拔摩岛面向东北小亚细亚海岸的石台',
  },
  seven_lampstands: {
    lat: 37.3200, lon: 26.5600, certainty: 'approx',
    source: '拔摩岛东北向遥望亚细亚七教会方向（每逢灯台代表一教会）',
  },
  new_jerusalem_horizon: {
    lat: 37.3100, lon: 26.6000, certainty: 'exact',
    source: '拔摩岛以东爱琴海面（多德卡尼斯海域）',
  },
};

/** 取某地标的真实经纬度；缺失返回 null（例如创世记 1 章无真实地理）。 */
export function getLandmarkGeo(id: string): LandmarkGeo | null {
  return LANDMARK_GEO[id] ?? null;
}
