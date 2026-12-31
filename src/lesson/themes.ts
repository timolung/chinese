import { firstLessonName, inFirstLessons } from "../data/firstLessons.ts";
import type { Vocab } from "../data/types.ts";
import { NEW_BATCH } from "../review/sizeSetting.ts";

const groups = {
  "Physical goods": ["home", "clothing", "shopping", "technology", "money"],
  "Food and drink": ["food", "drinks"],
  "People and health": ["people", "family", "body", "health", "emotions"],
  "Out and about": ["transport", "places", "travel", "directions"],
  "Nature": ["animals", "weather", "nature"],
  "Daily life": ["school", "work", "entertainment", "sports", "communication"],
  "Time and quantity": ["time", "numbers", "measurements", "classifiers"],
  "Actions": ["actions-common", "actions-motion", "actions-mental"],
  "Descriptions": ["colors", "adjectives-size", "adjectives-quality", "adjectives-feeling"],
  "Language": ["pronouns", "function-words", "greetings"],
};
const themes = new Map(Object.entries(groups).flatMap(([name, tags]) =>
  tags.map((tag) => [tag, name] as const),
));
const theme = (section?: string) => themes.get(section ?? "") ?? "General vocabulary";

// What a lesson is about: the name of a set first lesson, else the topics of its words.
export function lessonTheme(ids: string[], byId: Map<string, Vocab>): string {
  const name = firstLessonName(ids.map((id) => byId.get(id)?.simplified ?? ""));
  if (name) return name;
  const sections = new Set(ids.map((id) => byId.get(id)?.section));
  const names = new Set([...sections].map(theme));
  const section = sections.size === 1 ? [...sections][0] : undefined;
  if (section) return section[0].toUpperCase() + section.slice(1).replaceAll("-", " ");
  return names.size === 1 ? [...names][0] : "Mixed topics";
}

// The set first lessons come as they are, any words already met made up for by the next ones.
// After them, keep the first unseen word as the anchor. Prefer its section, then its wider
// theme, then the rest of the level, then the next one. Untagged vocabulary keeps frequency order.
export function themedLessons(ordered: Vocab[], count: number): string[][] {
  const lessons: string[][] = [];
  const left = new Set(ordered);
  for (const anchor of left) {
    if (lessons.length >= count) break;
    const ids: string[] = [];
    const take = (matches: (v: Vocab) => boolean) => {
      if (ids.length === NEW_BATCH) return;
      for (const v of left) {
        if (!matches(v)) continue;
        ids.push(v.id);
        left.delete(v);
        if (ids.length === NEW_BATCH) break;
      }
    };
    if (inFirstLessons(anchor)) take(inFirstLessons);
    const level = (v: Vocab) => v.hsk_level === anchor.hsk_level;
    take((v) => level(v) && v.section === anchor.section);
    take((v) => level(v) && theme(v.section) === theme(anchor.section));
    take(level);
    if (!anchor.section) take((v) => !v.section);
    take(() => true); // the last of a level: on into the next
    lessons.push(ids);
  }
  return lessons;
}
