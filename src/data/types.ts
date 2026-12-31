export type Vocab = {
  id: string;
  simplified: string;
  pinyin: string;
  english: string[];
  hsk_level: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  section?: string;
  // Short POS tag. See scripts/enrich-vocab.mjs for the mapping.
  // Known values: n, v, adj, adv, pron, num, m, prep, conj, part,
  // det, idiom, abbr, excl, onom, pref, suff.
  pos?: string;
  // Preferred measure word, e.g. 白天 → { simplified: "个", pinyin: "ge4" }.
  classifier?: { simplified: string; pinyin: string };
  // 1-based rank in jieba's frequency dict. Lower = more common.
  freq_rank?: number;
};

export type BreakdownComponent =
  | { role: "meaning"; glyph: string; gloss: string }
  | {
      role: "sound";
      glyph: string;
      pinyin: string;
      match: "exact" | "approx" | "lost";
    };

export type Breakdown = {
  kind: "picto" | "compound-meaning" | "compound-sound" | "uncertain";
  components?: BreakdownComponent[];
  hook?: string;
  note?: string;
};

export type Enrichment = {
  id: string;
  breakdown: Breakdown | null;
  example_zh: string | null;
  example_pinyin: string | null;
  example_en: string | null;
  updated_at: string;
};

export type ReviewStatus = "new" | "learning" | "learned";

export type ProgressRow = {
  id: string;
  starred: boolean;
  status: ReviewStatus;
  ease: number;
  interval_days: number;
  reps: number;
  due: string;
  last_reviewed: string;
  review_count: number;
  correct_count: number;
  // ISO timestamp of the most recent write. Optional because pre-
  // migration sheet rows don't carry it. Used for newest-wins reconcile.
  updated_at?: string;
  // Number of distinct stories the owner has marked read that contain
  // this word. Drives the summary page's new/familiar classification.
  // Optional — pre-migration rows hydrate as undefined (not 0) so
  // existing vocab isn't falsely bucketed as "seen zero times".
  story_seen_count?: number;
  // ISO timestamp of the most recent story read that contributed to
  // story_seen_count for this word.
  story_last_seen?: string;
  // Daily activity counts, only on "day:YYYY-MM-DD" rows (blank on
  // every other row). See src/data/activity.ts.
  cards_done?: number;
  sentences_done?: number;
  // JSON, on "lesson:", "reading:", "game:", "profile:", "mixups" and "extras" rows only. See
  // rowData.ts.
  data?: string;
};

export type Progress = Record<string, ProgressRow>;
