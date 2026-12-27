export type BibleTestament = 'ot' | 'nt';
export type BibleGenre = 'narrative' | 'law' | 'wisdom' | 'poetry' | 'prophecy' | 'gospel' | 'acts' | 'letter' | 'apocalyptic';
export type BibleCanonStatus = 'playable' | 'planned';

export interface BibleCanonBook {
  id: string;
  slug: string;
  name: string;
  english: string;
  number: number;
  chapters: number;
  testament: BibleTestament;
  genre: BibleGenre;
  experience: string;
  status: BibleCanonStatus;
}

export const BIBLE_GENRE_EXPERIENCES: Record<BibleGenre, string> = {
  narrative: '沿事件次序追踪人物、地点与抉择，再回读经文核对线索。',
  law: '从条文、适用处境和经文说明入手，观察会幕、献祭、节期或群体生活。',
  wisdom: '先读处境和说话者，再比较观点、原则与例外。',
  poetry: '循诗节停留，观察呼求、意象、平行句和语气转折。',
  prophecy: '从时代、听众与先知信息入手，分辨警告、应许与异象。',
  gospel: '循耶稣行迹读叙事、比喻与讲论，观察人物的回应。',
  acts: '跟随见证人与教会跨城行进，对照经文与地图上的路线。',
  letter: '回到寄信人与收信群体的处境，循段落追踪论证、劝勉与问安。',
  apocalyptic: '循异象阅读图像与象征，对照经文自身的解释与呼应。',
};

type BookRow = [usfm: string, slug: string, name: string, english: string, chapters: number, genre: BibleGenre];

const oldTestament: BookRow[] = [
  ['GEN', 'genesis', '创世记', 'Genesis', 50, 'narrative'],
  ['EXO', 'exodus', '出埃及记', 'Exodus', 40, 'narrative'],
  ['LEV', 'leviticus', '利未记', 'Leviticus', 27, 'law'],
  ['NUM', 'numbers', '民数记', 'Numbers', 36, 'narrative'],
  ['DEU', 'deuteronomy', '申命记', 'Deuteronomy', 34, 'law'],
  ['JOS', 'joshua', '约书亚记', 'Joshua', 24, 'narrative'],
  ['JDG', 'judges', '士师记', 'Judges', 21, 'narrative'],
  ['RUT', 'ruth', '路得记', 'Ruth', 4, 'narrative'],
  ['1SA', '1-samuel', '撒母耳记上', '1 Samuel', 31, 'narrative'],
  ['2SA', '2-samuel', '撒母耳记下', '2 Samuel', 24, 'narrative'],
  ['1KI', '1-kings', '列王纪上', '1 Kings', 22, 'narrative'],
  ['2KI', '2-kings', '列王纪下', '2 Kings', 25, 'narrative'],
  ['1CH', '1-chronicles', '历代志上', '1 Chronicles', 29, 'narrative'],
  ['2CH', '2-chronicles', '历代志下', '2 Chronicles', 36, 'narrative'],
  ['EZR', 'ezra', '以斯拉记', 'Ezra', 10, 'narrative'],
  ['NEH', 'nehemiah', '尼希米记', 'Nehemiah', 13, 'narrative'],
  ['EST', 'esther', '以斯帖记', 'Esther', 10, 'narrative'],
  ['JOB', 'job', '约伯记', 'Job', 42, 'wisdom'],
  ['PSA', 'psalms', '诗篇', 'Psalms', 150, 'poetry'],
  ['PRO', 'proverbs', '箴言', 'Proverbs', 31, 'wisdom'],
  ['ECC', 'ecclesiastes', '传道书', 'Ecclesiastes', 12, 'wisdom'],
  ['SNG', 'song-of-songs', '雅歌', 'Song of Songs', 8, 'poetry'],
  ['ISA', 'isaiah', '以赛亚书', 'Isaiah', 66, 'prophecy'],
  ['JER', 'jeremiah', '耶利米书', 'Jeremiah', 52, 'prophecy'],
  ['LAM', 'lamentations', '耶利米哀歌', 'Lamentations', 5, 'poetry'],
  ['EZK', 'ezekiel', '以西结书', 'Ezekiel', 48, 'prophecy'],
  ['DAN', 'daniel', '但以理书', 'Daniel', 12, 'apocalyptic'],
  ['HOS', 'hosea', '何西阿书', 'Hosea', 14, 'prophecy'],
  ['JOL', 'joel', '约珥书', 'Joel', 3, 'prophecy'],
  ['AMO', 'amos', '阿摩司书', 'Amos', 9, 'prophecy'],
  ['OBA', 'obadiah', '俄巴底亚书', 'Obadiah', 1, 'prophecy'],
  ['JON', 'jonah', '约拿书', 'Jonah', 4, 'prophecy'],
  ['MIC', 'micah', '弥迦书', 'Micah', 7, 'prophecy'],
  ['NAM', 'nahum', '那鸿书', 'Nahum', 3, 'prophecy'],
  ['HAB', 'habakkuk', '哈巴谷书', 'Habakkuk', 3, 'prophecy'],
  ['ZEP', 'zephaniah', '西番雅书', 'Zephaniah', 3, 'prophecy'],
  ['HAG', 'haggai', '哈该书', 'Haggai', 2, 'prophecy'],
  ['ZEC', 'zechariah', '撒迦利亚书', 'Zechariah', 14, 'prophecy'],
  ['MAL', 'malachi', '玛拉基书', 'Malachi', 4, 'prophecy'],
];

const newTestament: BookRow[] = [
  ['MAT', 'matthew', '马太福音', 'Matthew', 28, 'gospel'],
  ['MRK', 'mark', '马可福音', 'Mark', 16, 'gospel'],
  ['LUK', 'luke', '路加福音', 'Luke', 24, 'gospel'],
  ['JHN', 'john', '约翰福音', 'John', 21, 'gospel'],
  ['ACT', 'acts', '使徒行传', 'Acts', 28, 'acts'],
  ['ROM', 'romans', '罗马书', 'Romans', 16, 'letter'],
  ['1CO', '1-corinthians', '哥林多前书', '1 Corinthians', 16, 'letter'],
  ['2CO', '2-corinthians', '哥林多后书', '2 Corinthians', 13, 'letter'],
  ['GAL', 'galatians', '加拉太书', 'Galatians', 6, 'letter'],
  ['EPH', 'ephesians', '以弗所书', 'Ephesians', 6, 'letter'],
  ['PHP', 'philippians', '腓立比书', 'Philippians', 4, 'letter'],
  ['COL', 'colossians', '歌罗西书', 'Colossians', 4, 'letter'],
  ['1TH', '1-thessalonians', '帖撒罗尼迦前书', '1 Thessalonians', 5, 'letter'],
  ['2TH', '2-thessalonians', '帖撒罗尼迦后书', '2 Thessalonians', 3, 'letter'],
  ['1TI', '1-timothy', '提摩太前书', '1 Timothy', 6, 'letter'],
  ['2TI', '2-timothy', '提摩太后书', '2 Timothy', 4, 'letter'],
  ['TIT', 'titus', '提多书', 'Titus', 3, 'letter'],
  ['PHM', 'philemon', '腓利门书', 'Philemon', 1, 'letter'],
  ['HEB', 'hebrews', '希伯来书', 'Hebrews', 13, 'letter'],
  ['JAS', 'james', '雅各书', 'James', 5, 'letter'],
  ['1PE', '1-peter', '彼得前书', '1 Peter', 5, 'letter'],
  ['2PE', '2-peter', '彼得后书', '2 Peter', 3, 'letter'],
  ['1JN', '1-john', '约翰一书', '1 John', 5, 'letter'],
  ['2JN', '2-john', '约翰二书', '2 John', 1, 'letter'],
  ['3JN', '3-john', '约翰三书', '3 John', 1, 'letter'],
  ['JUD', 'jude', '犹大书', 'Jude', 1, 'letter'],
  ['REV', 'revelation', '启示录', 'Revelation', 22, 'apocalyptic'],
];

export const BIBLE_CANON: BibleCanonBook[] = [...oldTestament, ...newTestament].map(
  ([id, slug, name, english, chapters, genre], index) => ({
    id, slug, name, english, chapters, genre,
    number: index + 1,
    testament: index < oldTestament.length ? 'ot' : 'nt',
    experience: BIBLE_GENRE_EXPERIENCES[genre],
    status: ['GEN', 'LUK', 'ACT'].includes(id) ? 'playable' : 'planned',
  }),
);
