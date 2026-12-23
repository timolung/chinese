// Cuts a story into the pieces read aloud one at a time: sentences, or parts
// of very long ones. Positions are offsets into the paragraph's text, so they
// don't depend on how it is split into words.

export type Piece = { paragraph: number; start: number; end: number; text: string };

const MAX = 80; // characters; browsers can cut off very long speech
const ENDS = /[。！？!?…\n]/;
const CLOSES = /[”’」』）)》]/;
const COMMA = /[，；：、,;:]/;
const SPEAKABLE = /[\p{L}\p{N}]/u;

function sentenceEnds(text: string): number[] {
  const ends: number[] = [];
  let quoteOpen = false; // straight quotes look the same open or closed
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '"') quoteOpen = !quoteOpen;
    if (!ENDS.test(text[i])) continue;
    let j = i + 1;
    for (; j < text.length; j++) {
      if (text[j] === '"' && quoteOpen) quoteOpen = false;
      else if (!ENDS.test(text[j]) && !CLOSES.test(text[j])) break;
    }
    ends.push(j);
    i = j - 1;
  }
  if (ends.at(-1) !== text.length) ends.push(text.length);
  return ends;
}

// Where to cut a sentence that is too long: the last comma that fits, or
// failing that the next one.
function shorten(text: string, start: number, end: number): number[] {
  const cuts: number[] = [];
  while (end - start > MAX) {
    let cut = start + MAX;
    while (cut > start && !COMMA.test(text[cut - 1])) cut--;
    if (cut === start) {
      cut = start + MAX;
      while (cut < end && !COMMA.test(text[cut - 1])) cut++;
    }
    if (cut >= end) break;
    cuts.push(cut);
    start = cut;
  }
  return [...cuts, end];
}

export function toPieces(paragraphs: string[]): Piece[] {
  return paragraphs.flatMap((text, paragraph) => {
    const out: Piece[] = [];
    let start = 0;
    for (const sentence of sentenceEnds(text))
      for (const end of shorten(text, start, sentence)) {
        // Stray punctuation joins the piece before it, or the one after.
        if (SPEAKABLE.test(text.slice(start, end)))
          out.push({ paragraph, start, end, text: text.slice(start, end) });
        else if (out.length > 0) {
          const prev = out[out.length - 1];
          prev.end = end;
          prev.text = text.slice(prev.start, end);
        } else continue;
        start = end;
      }
    return out;
  });
}
