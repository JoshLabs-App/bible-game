import { GENESIS_CHAPTER_VERSES } from './genesisScriptureData';

export const JABBOK_DAWN_VERSES = [
  ...GENESIS_CHAPTER_VERSES[32].filter(({ v }) => v === 30 || v === 31).map(verse => ({ ...verse, chapter: 32 })),
  ...GENESIS_CHAPTER_VERSES[33].filter(({ v }) => v <= 4).map(verse => ({ ...verse, chapter: 33 })),
];

// Adapted from the two local 查到 group handouts, especially the contrasts
// between Gen 27 and 32 and the observations on Gen 33:1–4, 10.
export const JABBOK_FIELD_NOTES = {
  naming: {
    title: '雅各如何回答自己的名字？',
    entries: [
      ['回看创世记 27:18–19、32:27–28', '父亲问他是谁时，他回答自己是长子以扫。雅博夜里，同样被问到名字，他回答「我名雅各」。接着，他领受了以色列这个名字。'],
      ['看看天亮的雅各 · 创世记 32:30–31', '雅各说自己面对面见了神，性命仍得保全。天亮后，他瘸着腿继续走。'],
    ],
  },
  meeting: {
    title: '是谁先跑向对方？',
    entries: [
      ['回看创世记 33:1–4', '雅各见以扫和四百人过来，把家人排在自己身后，自己走在前头。留意他怎样接近哥哥，又是谁先跑起来。'],
    ],
  },
  faces: ['接着读创世记 33:10', '雅各说，见到以扫的面「如同见了神的面」。把这句话和雅博夜里「我面对面见了神」放在一起读。'],
} as const;
