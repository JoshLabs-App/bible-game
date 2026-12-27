import type { GenesisStoryChapter } from './genesisStoryTypes';
import { GENESIS_STORY_3_16 } from './genesisStory3to16';
import { GENESIS_STORY_17_32 } from './genesisStory17to32';
import { GENESIS_STORY_34_50 } from './genesisStory34to50';

const bookends: GenesisStoryChapter[] = [
  {
    chapter: 1, time: '起初：六日创造的叙事次序',
    timeBasis: '创 1:1–31 依次记光、穹苍、旱地植物、光体、鱼鸟、走兽与人；日期不换算为公元前年份。',
    previous: '全书从神创造天地开始。何烈山序幕取自出 3，是游戏的导入框架，不是创 1 的事件。',
    next: '第 2 章先记第七日安息，再聚焦园中人的受造与托付。',
    caution: '在日月受造之前不可把光画成太阳。章序不能用来证明现代大陆板块史。',
    beats: [
      { title: '光暗分开', verses: [1,5], site: 'eden', action: '观察先有光，后有光体的次序。', observation: '神说要有光，称光为昼，称暗为夜。', meaning: '光暗各得其名。' },
      { title: '穹苍分水', verses: [6,8], site: 'eden', action: '找出第二日所分开的水。', observation: '穹苍把水分为上下。', meaning: '这一幕尚未有旱地与草木。' },
      { title: '旱地与植物', verses: [9,13], site: 'eden', action: '依次观察聚水、露地和植物。', observation: '青草、结种子的菜蔬和结果子的树木各从其类。', meaning: '此时没有人的耕作。' },
      { title: '大小二光', verses: [14,19], site: 'eden', action: '查看光体的用途。', observation: '光体分昼夜、作记号、定节令日子年岁。', meaning: '大小二光与星辰都是受造之物。' },
      { title: '鱼与飞鸟', verses: [20,23], site: 'eden', action: '观察水中与空中的生命。', observation: '神赐福使它们繁多。', meaning: '生命按各类充满各自的空间。' },
      { title: '走兽与人', verses: [24,31], site: 'eden', action: '比较人和动物的受造记述。', observation: '神照自己的形像造男造女，赐福并托付治理。', meaning: '神看所造的一切都甚好。' },
    ], question: '日月星辰出现在第几日？', answer: '第四日。', distractors: ['头一日。','第二日。'], explanation: '创 1:14–19 记第四日的光体，头一日记光。',
  },
  {
    chapter: 2, time: '第七日安息；回看园中人的起源',
    timeBasis: '创 2:1–3 续前章，第 4 节以后聚焦造人、园子与婚姻，不是另造第二批人。',
    previous: '第 1 章完成六日创造的全景。', next: '第 3 章围绕已经赐下的吩咐，记诱惑、违命与离园。',
    caution: '四河名称取自经文，伊甸的现代准确位置未定；游戏地图是导航示意。',
    beats: [
      { title: '第七日', verses: [1,3], site: 'eden', action: '找出神赐福并分别为圣的日子。', observation: '天地万物造齐，神歇了所作的工。', meaning: '第七日承接前六日。' },
      { title: '尘土与园子', verses: [4,9], site: 'eden', action: '比较尘土、生命气息与园中树木。', observation: '神用地上的尘土造人，吹入生气，把人安置在园子。', meaning: '人的生命与所居之处都领受于神。' },
      { title: '一河四道', verses: [10,14], site: 'eden', action: '读出四河的名字。', observation: '比逊、基训、希底结和伯拉由园中河水分出。', meaning: '经文记下地名，不足以确定现代坐标。' },
      { title: '托付与吩咐', verses: [15,17], site: 'eden', action: '找出可以吃与不可吃的范围。', observation: '人被安置修理看守园子，并领受不可吃分别善恶树果子的吩咐。', meaning: '托付同时包含自由和界限。' },
      { title: '相配的帮助者', verses: [18,25], site: 'eden', action: '观察独居、命名、沉睡与婚姻的先后。', observation: '神造女人领到男人面前，二人成为一体，赤身而不羞耻。', meaning: '独居不好的问题在关系中得到回应。' },
    ], question: '神把人放在园中做什么？', answer: '修理看守。', distractors: ['建造城墙。','制造兵器。'], explanation: '创 2:15 明记修理看守伊甸园。',
  },
  {
    chapter: 33, time: '雅博之夜以后：和解、疏割、示剑',
    timeBasis: '创 32–33 的次序明确；雅各当时的年龄与三处停留时长未在本章记明。',
    previous: '第 32 章记两队、礼物、四百人消息和雅博摔跤。', next: '第 34 章继续记示剑区域底拿与城中发生的事。',
    caution: '礼物明列 550 头牲畜，另有未记数的驼驹；礼物不能当作雅各全部牧群数量。',
    beats: [
      { title: '迎面与拥抱', verses: [1,7], site: 'jabbok', action: '观察家眷排列与七次下拜，再看兄弟如何相见。', observation: '以扫带四百人，雅各在家眷前下拜，以扫跑来拥抱，二人哭泣。', meaning: '原先惧怕的相遇出现了接纳。' },
      { title: '礼物与疏割', verses: [8,17], site: 'succoth', action: '带队按孩子与乳畜的脚力前进，在疏割安顿。', observation: '以扫收下礼物后回西珥，雅各在疏割盖房并为牲畜搭棚。', meaning: '和解没有要求两家同行或忽略弱小者的脚力。' },
      { title: '示剑买地筑坛', verses: [18,20], site: 'shechem', action: '来到示剑观察买地与祭坛。', observation: '雅各用一百块银子买地，筑坛称伊利伊罗伊以色列。', meaning: '回到迦南与敬拜在章末相连。' },
    ], question: '雅各在疏割为牲畜做了什么？', answer: '搭棚。', distractors: ['造石城。','筑金字塔。'], explanation: '创 33:17 明记雅各为自己盖造房屋，为牲畜搭棚。',
  },
];

export const GENESIS_STORY_CONTENT: Record<number, GenesisStoryChapter> = Object.fromEntries(
  [...bookends, ...GENESIS_STORY_3_16, ...GENESIS_STORY_17_32, ...GENESIS_STORY_34_50]
    .map(chapter => [chapter.chapter, chapter])
);
