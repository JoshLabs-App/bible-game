/**
 * 《创世记》第 33 章（1–20 节）沉浸画卷总编导数据
 *
 * 100% 依据和合本《创世记》第 33 章原典与创 32:14–16 前文礼物清单，
 * 精确对齐 AskBible 逐节真人朗读时间轴（GENESIS_CHAPTER_VERSES[33]）。
 */

import {
  GENESIS_CHAPTER_VERSES,
  getAskBibleGenesisAudioUrl,
  type GenesisVerseItem,
} from './genesisScriptureData';

export type Ch33MovementId =
  | 'm1_four_hundred'
  | 'm2_seven_bows'
  | 'm3_family_bows'
  | 'm4_five_droves'
  | 'm5_nursing_pace'
  | 'm6_succoth_shechem';

export interface Ch33MovementSpec {
  id: Ch33MovementId;
  index: number;
  shortTitle: string;
  fullTitle: string;
  startVerse: number;
  endVerse: number;
  location: string;
}

export interface Ch33VerseDirection {
  verse: number;
  start: number;
  end: number;
  text: string;
  movementId: Ch33MovementId;
  location: string;
  /** 画面与圣经实况一一核对说明（不写空泛说教，只摆经文事实与场面规模） */
  sceneFact: string;
}

export const CH33_MOVEMENTS: readonly Ch33MovementSpec[] = [
  {
    id: 'm1_four_hundred',
    index: 0,
    shortTitle: '四百人与三列',
    fullTitle: '第一幕 · 四百人压境与分排三列',
    startVerse: 1,
    endVerse: 2,
    location: '雅博渡口南岸',
  },
  {
    id: 'm2_seven_bows',
    index: 1,
    shortTitle: '七拜与相拥',
    fullTitle: '第二幕 · 越众七拜与飞奔相拥',
    startVerse: 3,
    endVerse: 4,
    location: '雅博平原迎面处',
  },
  {
    id: 'm3_family_bows',
    index: 2,
    shortTitle: '儿女依次下拜',
    fullTitle: '第三幕 · 引见妇孺与三队下拜',
    startVerse: 5,
    endVerse: 7,
    location: '雅博平原',
  },
  {
    id: 'm4_five_droves',
    index: 3,
    shortTitle: '五群五百八十畜',
    fullTitle: '第四幕 · 五群礼物与见兄如见神面',
    startVerse: 8,
    endVerse: 11,
    location: '雅博草坡牧场',
  },
  {
    id: 'm5_nursing_pace',
    index: 4,
    shortTitle: '量力慢行与分道',
    fullTitle: '第五幕 · 体恤乳畜慢行与以扫返西珥',
    startVerse: 12,
    endVerse: 16,
    location: '溪谷牧道 · 西珥岔口',
  },
  {
    id: 'm6_succoth_shechem',
    index: 5,
    shortTitle: '疏割与示剑筑坛',
    fullTitle: '第六幕 · 疏割房棚、百银买地与示剑筑坛',
    startVerse: 17,
    endVerse: 20,
    location: '疏割草场 · 示剑城东',
  },
] as const;

const SCENE_FACTS: Record<number, { movementId: Ch33MovementId; location: string; fact: string }> = {
  1: {
    movementId: 'm1_four_hundred',
    location: '雅博渡口南岸 · 远眺东方山隘',
    fact: '东方山隘：以扫领四百人沿谷道列阵而来 ｜ 西侧营地：雅各将十一个儿子与幼女分开交给利亚、拉结和两个使女',
  },
  2: {
    movementId: 'm1_four_hundred',
    location: '雅博渡口南岸 · 三列纵深阵位',
    fact: '按经文排成三列面朝东方：最前头辟拉、悉帕与四子 ｜ 中列利亚与六子一女 ｜ 尽后头拉结与年幼约瑟',
  },
  3: {
    movementId: 'm2_seven_bows',
    location: '雅博平原 · 越众迎兄',
    fact: '雅各不再躲在妇孺身后，微跛越过三列家眷走到最前头，面朝东方哥哥以扫一连七次俯伏在地',
  },
  4: {
    movementId: 'm2_seven_bows',
    location: '雅博平原中央 · 兄弟相拥',
    fact: '以扫脱离四百人阵列飞奔相迎，一连四个动作：跑来迎接、将他抱住、搂着颈项、与他亲嘴，二人同哭',
  },
  5: {
    movementId: 'm3_family_bows',
    location: '雅博平原 · 询问同行家眷',
    fact: '以扫望向后方三列妇人与十一个孩子发问；雅各称儿女是神施恩给仆人的',
  },
  6: {
    movementId: 'm3_family_bows',
    location: '雅博平原 · 第一梯队下拜',
    fact: '第一列：两个使女（辟拉、悉帕）领着四个孩子上前，面朝以扫恭敬下拜',
  },
  7: {
    movementId: 'm3_family_bows',
    location: '雅博平原 · 第二、三梯队下拜',
    fact: '利亚领众子下拜；随后经文次序变为「约瑟和拉结」——年幼约瑟走在前侧与母亲拉结一同下拜',
  },
  8: {
    movementId: 'm4_five_droves',
    location: '雅博草坡 · 五群礼物相离陈列',
    fact: '呼应创 32:14–16 五群礼物（群群相离）：山羊220 · 绵羊220 · 奶崽母驼30连驹 · 牛50 · 驴30，共约五百八十头',
  },
  9: {
    movementId: 'm4_five_droves',
    location: '雅博草坡 · 兄长宽厚推辞',
    fact: '以扫已不再计较昔日长子名分与家产，向雅各摆手推辞五群牲畜',
  },
  10: {
    movementId: 'm4_five_droves',
    location: '雅博草坡 · 晨光满谷',
    fact: '呼应毗努伊勒之夜（32:30 面对面见神）：雅各在哥哥接纳的脸上看见神恩典的印证',
  },
  11: {
    movementId: 'm4_five_droves',
    location: '雅博草坡 · 五群牲畜归入兄营',
    fact: '第11节「礼物」原文即「祝福（berakah）」——雅各再三恳求把祝福奉还，五群牲畜由仆人赶往以扫营队',
  },
  12: {
    movementId: 'm5_nursing_pace',
    location: '雅博溪谷牧道',
    fact: '以扫四百人轻装疾行，提议在前面引路与雅各全家同行',
  },
  13: {
    movementId: 'm5_nursing_pace',
    location: '溪谷牧道 · 乳养母畜与幼童',
    fact: '雅各全队带着年幼孩童与正在哺乳的母羊羊羔、母牛牛犊，不可按四百猎人的脚力强行催赶',
  },
  14: {
    movementId: 'm5_nursing_pace',
    location: '溪谷牧道 · 按力量慢慢前行',
    fact: '雅各请兄长先行，自己量着眼前浩大牧群和孩子的力量慢慢前行（口头说往南去西珥）',
  },
  15: {
    movementId: 'm5_nursing_pace',
    location: '南下岔道口 · 婉拒留人护送',
    fact: '以扫欲分出几名随从留作护卫，雅各温和婉拒，两队在此分道',
  },
  16: {
    movementId: 'm5_nursing_pace',
    location: '往西珥南道 · 四百人远去',
    fact: '以扫当日领四百随从转身沿东南山道起行，回往西珥山去了',
  },
  17: {
    movementId: 'm6_succoth_shechem',
    location: '约旦河东 · 疏割草场',
    fact: '雅各并未南下西珥，而是折向西北疏割，为自己盖造泥砖院落房屋，又为群畜搭起多座牧棚',
  },
  18: {
    movementId: 'm6_succoth_shechem',
    location: '涉渡约旦河 · 迦南地示剑城东',
    fact: '全家与群畜渡过约旦河抵达迦南地示剑城，在远方城邑东侧草地支搭游牧帐棚群',
  },
  19: {
    movementId: 'm6_succoth_shechem',
    location: '示剑城门外 · 称银买地',
    fact: '在示剑城门楼前，用一百块银子（qesitah）向哈抹的子孙称银买下城东支帐棚的那块地',
  },
  20: {
    movementId: 'm6_succoth_shechem',
    location: '示剑城东 · 暮色石坛',
    fact: '暮色降临，雅各在帐棚旁垒起原石祭坛，起名叫「伊利伊罗伊以色列」（神、以色列神）',
  },
};

const rawVerses: GenesisVerseItem[] = GENESIS_CHAPTER_VERSES[33] ?? [];

export const CH33_AUDIO_URL = getAskBibleGenesisAudioUrl(33);
export const CH33_FIRST_VERSE_SEC = rawVerses[0]?.s ?? 5.02;
export const CH33_DURATION_SEC = (rawVerses[rawVerses.length - 1]?.e ?? 198.88) + 1.6;

export const CH33_DIRECTIONS: readonly Ch33VerseDirection[] = rawVerses.map((item) => {
  const meta = SCENE_FACTS[item.v] ?? SCENE_FACTS[1];
  return {
    verse: item.v,
    start: item.s,
    end: item.e,
    text: item.t,
    movementId: meta.movementId,
    location: meta.location,
    sceneFact: meta.fact,
  };
});

export interface Ch33PlaybackFrame {
  timeSec: number;
  durationSec: number;
  chapterProgress: number;
  verseIndex: number;
  verse: Ch33VerseDirection;
  prevVerse: Ch33VerseDirection | null;
  nextVerse: Ch33VerseDirection | null;
  verseProgress: number;
  movement: Ch33MovementSpec;
  movementProgress: number;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

export function getCh33FrameAtTime(rawTimeSec: number): Ch33PlaybackFrame {
  const timeSec = Math.max(0, Math.min(CH33_DURATION_SEC, rawTimeSec));
  let verseIndex = CH33_DIRECTIONS.length - 1;
  for (let i = 0; i < CH33_DIRECTIONS.length; i++) {
    if (timeSec < CH33_DIRECTIONS[i].end) {
      verseIndex = i;
      break;
    }
  }
  const verse = CH33_DIRECTIONS[verseIndex];
  const verseProgress =
    timeSec < verse.start
      ? clamp01(timeSec / Math.max(0.2, verse.start)) * 0.1
      : clamp01((timeSec - verse.start) / Math.max(0.1, verse.end - verse.start));

  const movement =
    CH33_MOVEMENTS.find((m) => m.id === verse.movementId) ?? CH33_MOVEMENTS[0];
  const mFirst = CH33_DIRECTIONS.find((d) => d.verse === movement.startVerse) ?? verse;
  const mLast = CH33_DIRECTIONS.find((d) => d.verse === movement.endVerse) ?? verse;
  const movementProgress = clamp01((timeSec - mFirst.start) / Math.max(0.2, mLast.end - mFirst.start));
  const lastEnd = CH33_DIRECTIONS[CH33_DIRECTIONS.length - 1]?.end ?? CH33_DURATION_SEC;

  return {
    timeSec,
    durationSec: CH33_DURATION_SEC,
    chapterProgress: clamp01(timeSec / lastEnd),
    verseIndex,
    verse,
    prevVerse: verseIndex > 0 ? CH33_DIRECTIONS[verseIndex - 1] : null,
    nextVerse: verseIndex + 1 < CH33_DIRECTIONS.length ? CH33_DIRECTIONS[verseIndex + 1] : null,
    verseProgress,
    movement,
    movementProgress,
  };
}

/**
 * 将经文原句中的「以扫说 / 雅各说」原典引语做温和排印标注（一字不改和合本原文）
 */
export function formatCh33VerseHtml(verseNum: number, text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const highlighted = escaped
    .replace(/(以扫(?:举目看见妇人孩子，就)?说：)/g, '<span class="im-spk im-spk-esau">$1</span>')
    .replace(/(雅各(?:对他说|说)：)/g, '<span class="im-spk im-spk-jacob">$1</span>');
  return `<span class="im-vnum">${verseNum}</span>${highlighted}`;
}
