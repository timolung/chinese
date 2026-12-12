export type CaptionChar = {
  ch: string;
  t_start: number;
};

export type CedictEntry = {
  pinyin: string;
  english: string[];
};

// `chars` is optional so non-video callers (stories) can reuse the
// token shape for the WordPopup without supplying per-character
// timing. Video continues to always set it from the whisper pipeline.
export type CaptionToken = {
  text: string;
  vocab_id: string | null;
  chars?: CaptionChar[];
  cedict?: CedictEntry;
};

export type Cue = {
  t_start: number;
  t_end: number;
  tokens: CaptionToken[];
};

export type Captions = {
  video_id: string;
  source: "whisper-local" | "youtube-cc" | "manual";
  cues: Cue[];
};
