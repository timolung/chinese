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
  hsk_level: 1 | 2 | 3;
  section: string;
  source: "graded-readers";
  source_ref: string;
  word_count: number;
  out_of_level_pct: number;
};

export type Story = StoryIndexEntry & {
  coverage: {
    totalTokens: number;
    resolvedVocab: number;
    resolvedCedict: number;
    unresolved: number;
  };
  title_tokens?: CaptionToken[];
  paragraphs: StoryParagraph[];
};
