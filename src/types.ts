export type ResourceType = 'wood' | 'food' | 'stone' | 'faith';

export interface Resources {
  wood: number;
  food: number;
  stone: number;
  faith: number;
}

export type TileTerrain =
  | 'grass'
  | 'fertile'
  | 'sand'
  | 'water'
  | 'shallows'
  | 'rock';

export type FogState = 0 | 1 | 2; // 0: 未探索黑雾, 1: 已探索迷雾, 2: 当前视野可见

export type ResourceNodeKind =
  | 'gopher_tree'
  | 'oak_tree'
  | 'palm_tree'
  | 'stone_outcrop'
  | 'berry_bush';

export interface ResourceNode {
  id: string;
  kind: ResourceNodeKind;
  gx: number;
  gy: number;
  amount: number;
  maxAmount: number;
  resourceType: 'wood' | 'stone' | 'food';
  shakeTimer: number;
}

export type UnitKind =
  | 'moses'
  | 'holy_fire'
  | 'patriarch'
  | 'villager'
  | 'retainer'
  | 'sheep'
  | 'ark_pair'
  | 'raider'
  | 'captive_lot';

export type Faction = 'player' | 'neutral' | 'enemy' | 'ally';

export type UnitTask =
  | { type: 'idle' }
  | { type: 'move'; tx: number; ty: number }
  | { type: 'gather_node'; nodeId: string }
  | { type: 'farm'; buildingId: string }
  | { type: 'pray'; buildingId: string }
  | { type: 'build'; buildingId: string }
  | { type: 'return_cargo'; dropBuildingId: string; resumeTask?: UnitTask }
  | { type: 'attack'; targetUnitId?: string; tx: number; ty: number }
  | { type: 'board_ark'; arkId: string };

export interface Unit {
  id: string;
  kind: UnitKind;
  name: string;
  title?: string;
  faction: Faction;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  attack: number;
  attackRange: number;
  attackCooldown: number;
  vision: number;
  path: Array<{ x: number; y: number }>;
  task: UnitTask;
  carryType: ResourceType | null;
  carryAmount: number;
  carryCap: number;
  workProgress: number;
  animTime: number;
  facing: number; // 弧度或8方向
  animalSpecies?: 'lion' | 'deer' | 'dove' | 'sheep_pair' | 'camel' | 'cattle' | 'donkey';
  isFemale?: boolean;
  isAdam?: boolean;
  /** 创 33 章幼童约瑟专用标记（使用 joseph_child_sheet.webp，严禁穿创 37 章彩衣！） */
  isJosephChild?: boolean;
  /** 第 33 章近景差异化贴图角色（使女 maid / 利亚 leah / 拉结 rachel / 非约瑟孩童 child / 幼童约瑟 joseph） */
  ch33VisualRole?: 'maid' | 'leah' | 'rachel' | 'child' | 'joseph';
  /** 创 33:4 雅各与以扫相拥而哭双人贴合精灵状态 */
  isEmbracing?: boolean;
  /** 相拥合体期间隐藏以扫独立身躯，避免与双人相拥精灵重叠 */
  isHiddenInEmbrace?: boolean;
  boarded?: boolean;
  homeX?: number;
  homeY?: number;
  wanderTimer?: number;
  isGrazing?: boolean;
  /** 错峰起步延迟（秒）：避免仆人或随行活物在同一帧机械齐步出发，形成有前有后、有快有慢的自然跟随 */
  startMoveDelay?: number;
  /** 成对物种中的伴侣个体（平时各自独立散步吃草，避免死板粘连；渲染时仅主标注单位挂名字铭牌） */
  isMateCompanion?: boolean;
  /** 创 32:31–33 章专属：雅各在毗努伊勒大腿窝扭脱后的微跛步态标记 */
  hasPenielLimp?: boolean;
  succothRole?: 'child' | 'cattle' | 'sheep';
  succothFormation?: 'family' | 'baggage' | 'herd' | 'herder';
  succothMounted?: boolean;
  succothJuvenile?: boolean;
  succothFlock?: number;
  /** Distance walked during the Succoth escort, in grid units. */
  succothTravel?: number;
  /** 当前正在俯伏行礼的倾斜度 (0..1)，用于创 33:3 七次俯伏微操演出 */
  bowTilt?: number;
  /** 第 33 章大场面编组键：如 rank1/rank2/rank3（三组家眷）、esau_gift（送给以扫的礼物）、clan_herd（雅各自家的牧群） */
  squadGroupKey?: 'rank1' | 'rank2' | 'rank3' | 'esau_gift' | 'clan_herd' | 'esau_army';
  /** 时代与地域衣冠覆盖键：严格按圣经章节年代约束人物穿着（如兽皮衣、彩衣、埃及细麻衣、迦南市民服） */
  costumeOverride?:
    | 'skins_male'
    | 'skins_female'
    | 'joseph_coat'
    | 'joseph_vizier'
    | 'townsman'
    | 'townswoman'
    | 'egypt_guard';
}

export type BuildingKind =
  | 'main_tent'
  | 'tent'
  | 'altar'
  | 'well'
  | 'farm'
  | 'granary'
  | 'barracks'
  | 'ark';

export interface Building {
  id: string;
  kind: BuildingKind;
  name: string;
  faction: Faction;
  gx: number;
  gy: number;
  size: number; // 占地 size x size 瓦片
  hp: number;
  maxHp: number;
  progress: number; // 0 ~ 100
  completed: boolean;
  trainQueue: Array<{ unitKind: 'villager' | 'retainer'; progress: number; duration: number }>;
  rallyX: number;
  rallyY: number;
  foodRemaining?: number; // 麦田剩余可收割粮草
}

export interface Landmark {
  id: string;
  name: string;
  hebrewNote: string;
  gx: number;
  gy: number;
  radius: number;
  discovered: boolean;
  verseRef: string;
  verseText: string;
  visualKind: 'sacred_oak' | 'bethel_hill' | 'ark_site' | 'sodom_plain' | 'goshen_land' | 'enemy_camp';
}

export interface UnlockedScripture {
  id: string;
  ref: string;
  title: string;
  text: string;
  contextNote: string;
  timestamp: number;
}

export interface QuestObjective {
  id: string;
  label: string;
  verseRef: string;
  current: number;
  target: number;
  completed: boolean;
}

export interface ScriptureChoiceOption {
  id: string;
  label: string;
  sublabel: string;
  isBiblical: boolean;
  feedback: string;
}

export interface ScriptureChoiceModalData {
  id: string;
  chapterRef: string;
  title: string;
  scriptureQuote: string;
  situationDesc: string;
  options: ScriptureChoiceOption[];
}

export interface FloatingEffect {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  text?: string;
  kind:
    | 'particle'
    | 'smoke'
    | 'flame'
    | 'text'
    | 'click_ring'
    | 'golden_ripple'
    | 'dust_puff'
    | 'water_ripple'
    | 'altar_ember';
}

export type ScenarioId = 'noah_ark' | 'abram_canaan' | 'joseph_egypt';

export interface ScenarioMeta {
  id: ScenarioId;
  actLabel: string;
  chapters: string;
  title: string;
  subtitle: string;
  patriarchName: string;
  patriarchSkillName: string;
  patriarchSkillDesc: string;
  keyVerseRef: string;
  keyVerseText: string;
  gameplayTags: string[];
  estimatedMinutes: string;
}
