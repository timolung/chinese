// "2 meanings": a tag for a word that means things you couldn't guess from each other. It lists
// each with a sentence that uses it. Nothing for a word with one meaning.

import { useSentenceCorpus } from "../sentences/useSentenceCorpus.ts";
import { TagPopup } from "./TagPopup.tsx";
import { useWordMeanings } from "./useWordMeanings.ts";

export function MeaningsTag({ word }: { word: string }) {
  const meanings = useWordMeanings()?.[word];
  const corpus = useSentenceCorpus();
  if (!meanings || meanings.length < 2) return null;
  return (
    <TagPopup word={word} label={`${meanings.length} meanings`}>
      <ol className="space-y-2">
        {meanings.map((m, i) => {
          const example = corpus?.byId.get(m.s[0]);
          return (
            <li key={i}>
              <span className="font-medium">{i + 1}. {m.en[0]}</span>
              {example ? (
                <>
                  <span className="zh block">{example.zh}</span>
                  <span className="block text-xs text-text-muted">{example.en}</span>
                </>
              ) : null}
            </li>
          );
        })}
      </ol>
    </TagPopup>
  );
}
