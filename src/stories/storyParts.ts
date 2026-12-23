// Cuts very long stories into parts, shown one at a time: a phone struggles
// with tens of thousands of tappable words on one page. Cut between
// paragraphs, so the text itself is untouched. Most stories are one part.

const SPLIT_OVER = 4000; // characters
const PART = 2500; // roughly

export function toParts(paragraphs: string[]): string[][] {
  const total = paragraphs.reduce((n, p) => n + p.length, 0);
  if (total <= SPLIT_OVER) return [paragraphs];
  const size = total / Math.round(total / PART);
  const parts: string[][] = [];
  let seen = 0;
  for (const p of paragraphs) {
    // The part this paragraph's middle falls in.
    const at = Math.floor((seen + p.length / 2) / size);
    (parts[at] ??= []).push(p);
    seen += p.length;
  }
  return parts.filter(Boolean); // a huge paragraph can skip one
}
