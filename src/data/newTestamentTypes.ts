export type NTBook = 'luke' | 'acts';
export type NTScene = 'village' | 'lake' | 'city' | 'temple' | 'wilderness' | 'house' | 'road' | 'prison' | 'harbor' | 'sea' | 'tomb';
export interface NTTarget { label: string; x: number; y: number }
export interface NTBeat {
  id: string; title: string; verses: [number, number]; place: string; site: string;
  action: string; observation: string; meaning: string; scene: NTScene; cast: string[];
  targets: NTTarget[]; caution?: string;
}
export interface NTChapter {
  book: NTBook; chapter: number; title: string; summary: string; time: string; timeNote: string;
  scene: NTScene; beats: NTBeat[];
  review: { question: string; answer: string; distractors: [string, string]; explanation: string };
}
export interface NTJourney {
  id: string; title: string; subtitle: string; reference: string; kind: 'mission' | 'rome';
  summary: string; caution: string;
  stops: { site: string; label: string; reference: string; note: string; chapter: number;
    verses: [number, number]; mode: 'land' | 'sea'; coordinates: [number, number] }[];
}
