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
