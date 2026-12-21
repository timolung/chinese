export type Sentence = {
  id: string;
  zh: string;
  py: string;
  en: string;
  lvl: number; // 1–6, 7 = combined 7–9 band
  tok: string[]; // ordered word tokens covering the Han chars of zh
  g: string[]; // grammar point ids
};

export type SentenceCorpusFile = {
  v: 1;
  src_ref: string;
  sentences: Sentence[];
};

export type GrammarPoint = {
  id: string;
  level: number;
  label: string;
  label_zh: string;
  cat_en: string;
  count: number;
};
