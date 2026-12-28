// Pick one blank per word. Prefer a character with real look-alikes, then
// use random characters to fill any remaining buttons.
import { charactersOf } from "../data/knownCharacters.ts";
import type { Vocab } from "../data/types.ts";
import { overlaps, toMeaning, type Meaning } from "../games/meaning.ts";
import type { Deck, Question, Rng } from "./round.ts";

export function shuffle<T>(items: T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const characters = (word: Vocab) => [...new Set(word.simplified.match(/\p{Script=Han}/gu))];

export function questionsFor({ words, vocab, progress, lookalikes, gloss, meaning }: Deck, rng: Rng): Question[] {
  const studied = charactersOf(vocab, progress, ["learned", "learning"]);
  const pool = shuffle([...new Set(vocab.flatMap(characters))], rng);
  const pinyinOf = new Map<string, Set<string>>();
  for (const v of vocab) {
    if (!pinyinOf.has(v.simplified)) pinyinOf.set(v.simplified, new Set());
    pinyinOf.get(v.simplified)!.add(v.pinyin);
  }

  function question(word: Vocab): Question {
    const chars = shuffle(characters(word), rng);
    const usable = meaning ? chars.filter((c) => meaning(c, word.simplified)) : chars;
    // Some words (挣扎) have no standalone meaning for either character.
    const targets = usable.length ? usable : chars;
    for (const answer of targets) {
      const choices = [answer];
      const taken: Meaning[] = meaning
        ? [meaning(answer, word.simplified) ?? toMeaning(word.english, word.simplified)]
        : [];
      function offer(c: string) {
        if (choices.length === 4 || choices.includes(c) || word.simplified.includes(c)) return;
        const alternative = word.simplified.replaceAll(answer, c);
        if (pinyinOf.get(alternative)?.has(word.pinyin) || gloss?.[alternative]?.pinyin === word.pinyin) return;
        if (meaning) {
          const m = meaning(c);
          if (!m || taken.some((other) => overlaps(other, m))) return;
          taken.push(m);
        }
        choices.push(c);
      }

      const alike = [...(lookalikes[answer] ?? "")];
      alike.filter((c) => studied.has(c)).forEach(offer);
      alike.filter((c) => !studied.has(c)).forEach(offer);
      if (choices.length === 1 && answer !== targets.at(-1)) continue;

      const start = Math.floor(rng() * pool.length);
      for (let i = 0; i < pool.length && choices.length < 4; i++)
        offer(pool[(start + i) % pool.length]);
      return { word, answer, choices: shuffle(choices, rng), retry: false };
    }
    throw new Error("No Chinese character in " + word.simplified);
  }

  // Weighted shuffle without replacement, as in Timed.
  return words.map((word) => {
    const row = progress[word.id];
    const misses = row ? Math.max(0, row.review_count - row.correct_count) : 0;
    return { word, key: rng() ** (1 / (1 + misses)) };
  }).sort((a, b) => b.key - a.key).map(({ word }) => question(word));
}
