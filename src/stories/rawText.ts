// A story as plain strings. Legacy stories bake tokens; new ones ship raw
// strings. Either way the segmenter needs one flat string per paragraph.

import { toParts } from "./storyParts.ts";
import type { Story } from "./types.ts";

export function rawTitle(story: Story): string {
  if (story.title_raw) return story.title_raw;
  if (story.title_tokens)
    return story.title_tokens.map((t) => t.text).join("");
  return story.title_zh;
}

export function rawParagraphs(story: Story): string[] {
  if (story.paragraphs_raw) return story.paragraphs_raw;
  if (story.paragraphs)
    return story.paragraphs.map((p) => p.tokens.map((t) => t.text).join(""));
  return [];
}

// The story with only one of its parts, from 0. All of it if there is no such
// part.
export function onlyPart(story: Story, part: number): Story {
  const paragraphs = toParts(rawParagraphs(story))[part];
  return paragraphs ? { ...story, paragraphs_raw: paragraphs } : story;
}
