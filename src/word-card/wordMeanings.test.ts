import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import examples from "../../data/word-meaning-examples.json";
import labels from "../../data/word-labels.json";
import meanings from "../../data/word-meanings.json";
import vocab from "../../data/vocab.json";
import { plain, problems } from "../../scripts/lib/word-meanings.mjs";
import { shortMeaning } from "../games/meaning.ts";

const label = labels as Record<string, string>;
const sentences = new Map<string, string[]>(
  ["sentence-corpus", "sentences-tatoeba", "sentences-wiktionary", "sentences-adapted", "sentences-first", "sentences-more"].flatMap((f) =>
    JSON.parse(readFileSync(`data/${f}.json`, "utf8")).sentences.map((s: { id: string; tok: string[] }) => [s.id, s.tok])),
);
const words = Object.entries(meanings);

it("finds the same meaning said twice", () => {
  const m = (...en: string[]) => ({ en, hsk: 1, s: [] });
  expect(problems("花", "flower", [m("flower"), m("to spend")])).toEqual([]);
  expect(problems("花", "to spend", [m("to spend"), m("flower", "spend")])).toEqual(['花: "spend" twice']);
});

it("every reviewed word has a short label and different meanings", () => {
  expect(words.flatMap(([w, m]) => problems(w, label[w], m))).toEqual([]);
});

it("lists, hints and games show the label, and nothing twice", () => {
  for (const v of vocab) {
    if (!label[v.simplified]) continue;
    expect(v.english[0]).toBe(label[v.simplified]);
    expect(shortMeaning(v.english, v.simplified)).toBe(label[v.simplified]);
    const [first, ...more] = v.english;
    const said = new Set([first, ...first.split(/,\s*/)].map(plain));
    for (const g of more.map(plain)) {
      expect(said.has(g), `${v.simplified}: ${v.english.join("; ")}`).toBe(false);
      said.add(g);
    }
  }
});

it("examples are sentences of the app with the word in them", () => {
  const wrong = words.flatMap(([w, m]) =>
    m.flatMap((x) => x.s).filter((id) => !sentences.get(id)?.join(" ").includes(w)).map((id) => `${w} ${id}`));
  expect(wrong).toEqual([]);
  expect(Object.keys(examples).filter((w) => !label[w])).toEqual([]);
});
