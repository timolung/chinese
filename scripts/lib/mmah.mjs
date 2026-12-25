// Make Me a Hanzi (https://github.com/skishore/makemeahanzi), cloned to
// ~/.cache/makemeahanzi (override with MMAH_DIR): what a character is made of.

import fs from "node:fs";
import path from "node:path";
import { homedir } from "node:os";

const DICT = path.join(
  process.env.MMAH_DIR ?? path.join(homedir(), ".cache", "makemeahanzi"),
  "dictionary.txt",
);

// { [char]: entry }, or exit with how to get the file.
export function loadMmah() {
  if (!fs.existsSync(DICT)) {
    console.error(`Make Me a Hanzi dictionary not found at ${DICT}`);
    console.error("Clone it with:");
    console.error(
      "  git clone --depth 1 https://github.com/skishore/makemeahanzi.git ~/.cache/makemeahanzi",
    );
    process.exit(1);
  }
  const mmah = new Map();
  for (const line of fs.readFileSync(DICT, "utf8").split(/\r?\n/)) {
    if (!line) continue;
    try {
      const obj = JSON.parse(line);
      if (obj.character) mmah.set(obj.character, obj);
    } catch {
      /* skip malformed lines */
    }
  }
  return mmah;
}

// The parts of a decomposition, without layout operators (U+2FF0-U+2FFF)
// and the unknown-part marker.
export function partsOf(decomposition) {
  return [...(decomposition ?? "")].filter((ch) => {
    const cp = ch.codePointAt(0);
    return !(cp >= 0x2ff0 && cp <= 0x2fff) && ch !== "？" && ch !== "?";
  });
}

// First 1-2 definitions, so the leading sense stays readable.
export function shortGloss(definition) {
  return (definition ?? "")
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join("; ");
}

const INITIAL = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(.*)$/;
const GROUPS = ["bpmf", "dt", "nl", "gkh", "jqx", "zcsZCSr"];

function syllable(pinyin) {
  const plain = pinyin
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀́̄̌]/g, "")
    .normalize("NFC");
  const [, initial = "", final] = plain.match(INITIAL);
  const i = { zh: "Z", ch: "C", sh: "S" }[initial] ?? initial;
  // Without the glide: iang, uang -> ang.
  const rime = final.replace(/^[iuü](?=[aeo])/, "");
  return { plain, group: GROUPS.findIndex((g) => i && g.includes(i)), rime };
}

// How well a sound part still tells the character's reading, tones aside:
// the same syllable, a shared ending or kind of first sound, or neither.
export function soundMatch(part, char) {
  const a = syllable(part);
  const b = syllable(char);
  if (a.plain === b.plain) return "exact";
  return a.rime === b.rime || (a.group >= 0 && a.group === b.group) ? "approx" : "lost";
}

const KINDS = {
  pictographic: "picto",
  ideographic: "compound-meaning",
  pictophonetic: "compound-sound",
};
export const mapKind = (etymologyType) => KINDS[etymologyType] ?? "uncertain";

// Parts whose dictionary gloss says little about their job in a character.
const PART_GLOSS = {
  "⺼": "flesh; body", "月": "moon; flesh", "亻": "person", "彳": "step; walk", "辶": "walk; move",
  "讠": "speech", "扌": "hand", "氵": "water", "冫": "ice", "忄": "heart; feeling", "⺗": "heart; feeling",
  "犭": "animal", "饣": "food", "钅": "metal", "纟": "silk; thread", "糸": "silk; thread",
  "礻": "spirit; altar", "衤": "clothes", "疒": "sickness", "宀": "roof", "冖": "cover",
  "穴": "cave; hole", "囗": "enclosure", "刂": "knife", "灬": "fire", "艹": "grass; plant",
  "⺮": "bamboo", "罒": "net", "尸": "body; building", "厂": "cliff", "广": "building; shelter",
  "匚": "box", "勹": "to wrap", "卩": "kneeling person", "彡": "hair; streaks", "殳": "to strike",
  "攵": "to strike; action", "隹": "bird", "页": "head", "贝": "shell; money", "酉": "wine jar",
  "廾": "two hands", "冂": "frame", "又": "hand", "寸": "hand; inch", "爫": "claw; hand",
  "欠": "open mouth", "禾": "grain", "米": "rice", "巾": "cloth", "弓": "bow", "矢": "arrow",
  "戈": "spear", "斤": "axe", "刀": "knife", "力": "strength", "虍": "tiger", "虫": "insect",
  "革": "leather", "骨": "bone", "鬼": "ghost", "示": "altar; to show", "皿": "dish", "舟": "boat",
  "走": "to run", "⻊": "foot", "足": "foot", "车": "cart", "门": "gate", "户": "door", "雨": "rain",
  "石": "stone", "土": "earth", "山": "mountain", "日": "sun", "目": "eye", "耳": "ear", "口": "mouth",
  "火": "fire", "木": "tree; wood", "女": "woman", "子": "child", "心": "heart", "田": "field",
  "立": "to stand", "羽": "feather", "羊": "sheep", "牛": "cow", "牜": "cow", "马": "horse",
  "鱼": "fish", "鸟": "bird", "大": "big; person", "小": "small", "玉": "jade", "⺩": "jade", "衣": "clothes",
  "歹": "death; bone", "夂": "foot", "夊": "slow foot", "廴": "long step", "尢": "lame", "糹": "silk; thread",
  "一": "one", "十": "ten", "八": "to divide; eight", "亠": "lid", "丷": "", "黑": "black", "风": "wind", "食": "food", "音": "sound", "见": "to see", "缶": "jar", "耒": "plough",
};

function partGloss(mmah, glyph, layout, index) {
  // 阝 is a hill on the left (防) and a town on the right (都).
  if (glyph === "阝") return index === 0 ? "hill" : "town";
  if (glyph === "王" && index === 0 && layout === "⿰") return "jade";
  return PART_GLOSS[glyph] ?? shortGloss(mmah.get(glyph)?.definition);
}

export function soundPart(mmah, glyph, charPinyin) {
  const rank = { exact: 0, approx: 1, lost: 2 };
  const [best] = (mmah.get(glyph)?.pinyin ?? [])
    .map((pinyin) => ({ role: "sound", glyph, pinyin, match: soundMatch(pinyin, charPinyin) }))
    .sort((a, b) => rank[a.match] - rank[b.match]);
  return best ?? null;
}

// Breakdown of one character: its parts, the sound part marked as such.
export function charBreakdown(mmah, char, charPinyin) {
  const entry = mmah.get(char);
  if (!entry) return { kind: "uncertain", components: [] };
  const phonetic = entry.etymology?.type === "pictophonetic" ? entry.etymology.phonetic : null;
  const layout = [...entry.decomposition][0];
  const components = partsOf(entry.decomposition).flatMap((glyph, i) => {
    const sound = glyph === phonetic && soundPart(mmah, glyph, charPinyin);
    if (sound) return [sound];
    const gloss = partGloss(mmah, glyph, layout, i);
    return gloss ? [{ role: "meaning", glyph, gloss }] : [];
  });
  return { kind: mapKind(entry.etymology?.type), components };
}
