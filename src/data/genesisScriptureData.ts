// Empty stub in the open-source snapshot: real content data is excluded.
// Supply your own licensed content with this shape at runtime.
export interface GenesisVerseItem { v: number; t: string; d?: boolean; s: number; e: number; [k: string]: any }
export const GENESIS_CHAPTER_VERSES: Record<number, GenesisVerseItem[]> = {};
export const GENESIS_TOTAL_VERSES = 0;
export function getAskBibleGenesisAudioUrl(_chapter: number): string { return ''; }
