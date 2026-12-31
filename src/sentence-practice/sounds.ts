// How words are said, to compare them by ear.

import type { Vocab } from "../data/types.ts";

const TONES = /[\u0300\u0301\u0304\u030c]/g;

export const said = (v: Vocab) => v.pinyin.toLowerCase().normalize("NFD").replace(/[^\p{L}\p{M}]/gu, "");
export const toneless = (v: Vocab) => said(v).replace(TONES, "");
