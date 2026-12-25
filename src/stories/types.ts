// Shape of one story JSON on disk (data/stories/<id>.json) and its
// condensed index entry (data/stories.index.json).

import type { CaptionToken } from "../video/types.ts";

export type StoryParagraph = {
  tokens: CaptionToken[];
};

export type StoryIndexEntry = {
  id: string;
  title_zh: string;
  title_en: string | null;
  book_id: string;
  book_title_zh: string;
  book_title_en: string | null;
  // HSK 3.0 levels. 7 represents the combined "7+" tier (formerly
  // split into 7, 8, 9). Stories at that tier are tagged with 7.
  hsk_level: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  section: string;
  source: "graded-readers" | "wikisource" | "original";
  source_ref: string;
  word_count: number;
  out_of_level_pct: number;
};

export type Story = StoryIndexEntry & {
  coverage?: {
    totalTokens: number;
    resolvedVocab: number;
    resolvedCedict: number;
    unresolved: number;
  };
  // Legacy (pre-tokenized): used by stories imported before the
  // dynamic reader. The reader reconstructs raw text from these
  // tokens if paragraphs_raw is missing.
  title_tokens?: CaptionToken[];
  paragraphs?: StoryParagraph[];
  // New shape — author just drops raw text and the client segments
  // + looks up gloss at open time. Tokenization is forward-longest-
  // match over the live vocab + CEDICT dictionaries.
  title_raw?: string;
  paragraphs_raw?: string[];
};
