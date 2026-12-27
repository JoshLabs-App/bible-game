// 由 scripts/gen-chapter-index.mjs 自动生成，请勿手改（新增一章 = 新增 src/data/chapters/genNN.ts，然后 npm run chapters）。
import type { ChapterDef } from './types';

export interface ChapterIndexEntry {
  id: number; file: string; dev: boolean; title: string; runtime: 'shell' | 'legacy'; region: string; verseRange: [number, number];
  acts: { id: string; template: string; verses: number[]; mustMove: string[]; minSec: number; uiAct: number | null }[];
  page: { url: string; canvas: string; button: string; actParam?: boolean } | null;
  legacy: { page: string; hook: string; flows: { full: string[]; chaos: string[]; facing: string[]; validate?: string[] } } | null;
}

/** 线上章的元数据。 */
export const CHAPTER_INDEX: ChapterIndexEntry[] = [
  {
    "id": 13,
    "file": "gen13",
    "dev": false,
    "title": "让出与举目",
    "runtime": "shell",
    "region": "canaan",
    "verseRange": [
      8,
      17
    ],
    "acts": [
      {
        "id": "give",
        "template": "D",
        "verses": [
          8,
          9
        ],
        "mustMove": [],
        "minSec": 8.4,
        "uiAct": 3
      },
      {
        "id": "look",
        "template": "I",
        "verses": [
          10,
          11,
          12,
          13
        ],
        "mustMove": [
          "lot",
          "lot-sheep-0",
          "lot-cattle-4",
          "lot-clansman-6"
        ],
        "minSec": 25,
        "uiAct": 4
      },
      {
        "id": "quad",
        "template": "I",
        "verses": [
          14,
          15
        ],
        "mustMove": [],
        "minSec": 5,
        "uiAct": 5
      },
      {
        "id": "dust",
        "template": "I",
        "verses": [
          16
        ],
        "mustMove": [],
        "minSec": 4.2,
        "uiAct": 5
      },
      {
        "id": "walk",
        "template": "A",
        "verses": [
          17
        ],
        "mustMove": [
          "abram"
        ],
        "minSec": 44,
        "uiAct": 5
      }
    ],
    "page": {
      "url": "/ch13.html",
      "canvas": "#ch13-canvas",
      "button": "#ch13-hint-btn",
      "actParam": true
    },
    "legacy": null
  }
];

/** 线上章的懒加载入口（按章号）。 */
export const CHAPTER_LOADERS: Record<number, () => Promise<{ default: ChapterDef }>> = {
  13: () => import('./gen13'),
};
