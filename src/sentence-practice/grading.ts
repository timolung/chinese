// Local grading helpers. Nothing here calls a network service.

const NON_HAN = /[^\p{Script=Han}]/gu;

export function normalizeZh(s: string): string {
  return s.replace(NON_HAN, "");
}

export function isExactTranslation(answer: string, reference: string): boolean {
  const a = normalizeZh(answer);
  return a.length > 0 && a === normalizeZh(reference);
}

// Reference tokens that appear in the learner's answer (for highlight).
export function matchedTokens(answer: string, tokens: string[]): Set<string> {
  const a = normalizeZh(answer);
  return new Set(tokens.filter((t) => normalizeZh(t) && a.includes(t)));
}

export function isCorrectOrder(placed: string[], tokens: string[]): boolean {
  return placed.join("") === tokens.join("");
}

const CONTRACTIONS: Array<[RegExp, string]> = [
  [/\bcan't\b|\bcannot\b/g, "can not"],
  [/\bwon't\b/g, "will not"],
  [/n't\b/g, " not"],
  [/\blet's\b/g, "let us"],
  [/\b(it|he|she|that|there|here|what|who|where|how)'s\b/g, "$1 is"],
  [/'re\b/g, " are"],
  [/'ll\b/g, " will"],
  [/'ve\b/g, " have"],
  [/'m\b/g, " am"],
  [/'d\b/g, " would"],
  [/'/g, ""], // grandma's
  [/(\d),(?=\d)/g, "$1"], // 10,000
];

// Lower-case words, contractions written out, no punctuation. Phones type
// curly apostrophes.
function englishWords(s: string): string[] {
  const plain = CONTRACTIONS.reduce(
    (t, [from, to]) => t.replace(from, to),
    s.toLowerCase().replace(/[’‘]/g, "'"),
  );
  return plain.match(/\d+(\.\d+)?|\p{L}+/gu) ?? [];
}

const ARTICLES = new Set(["a", "an", "the"]);

// The same words in the same order, give or take a, an and the.
export function isExactEnglish(answer: string, reference: string): boolean {
  const key = (s: string) => englishWords(s).filter((w) => !ARTICLES.has(w)).join(" ");
  return key(answer) !== "" && key(answer) === key(reference);
}

// The reference cut into pieces that join back into it, each marked if its
// words are in the learner's answer (for highlight).
export function matchEnglish(
  answer: string,
  reference: string,
): Array<{ text: string; hit: boolean }> {
  const typed = new Set(englishWords(answer));
  return reference
    .split(/(\s+|[-–—])/)
    .filter(Boolean)
    .map((text) => {
      const words = englishWords(text);
      return { text, hit: words.length > 0 && words.every((w) => typed.has(w)) };
    });
}
