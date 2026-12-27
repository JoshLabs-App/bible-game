/** Editorial content follows chapter order; dates remain relative to Scripture. */
export interface GenesisStoryBeat {
  title: string;
  verses: [number, number];
  site: string;
  action: string;
  observation: string;
  meaning: string;
}

export interface GenesisStoryChapter {
  chapter: number;
  time: string;
  timeBasis: string;
  previous: string;
  next: string;
  caution: string;
  beats: GenesisStoryBeat[];
  question: string;
  answer: string;
  distractors: [string, string];
  explanation: string;
}
