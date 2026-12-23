// Hints float over and under their words (Annotated), so long ones on
// neighbouring words can collide. This adds a gap between just those words,
// only as wide as the hints on screen need. Also keeps hints from running off
// the edge of the sentence.

import { useLayoutEffect, type RefObject } from "react";

const GAP = 6; // px between two hints
const OVERHANG = 8; // px a hint may stick out past the sentence

export function useSpreadHints(sentence: RefObject<HTMLElement | null>, level: number): void {
  useLayoutEffect(() => {
    const box = sentence.current;
    if (!box || level === 0) return;
    const words = [...box.querySelectorAll<HTMLElement>("[data-hinted]")];
    const clear = () => words.forEach((w) => w.style.removeProperty("margin"));
    const spread = () => {
      clear();
      const edge = box.getBoundingClientRect();
      let before: { word: HTMLElement; right: number; top: number } | null = null;
      for (const word of words) {
        // Pushing the word before may move this one to the next line, so
        // measure after every change.
        let m = extent(word);
        if (before && before.top === m.top && m.left < before.right + GAP) {
          before.word.style.marginRight = `${before.right + GAP - m.left}px`;
          m = extent(word);
        }
        if (m.right > edge.right + OVERHANG) {
          // Enough that the word no longer fits on this line.
          const hang = m.right - word.getBoundingClientRect().right;
          word.style.marginRight = `${hang - OVERHANG}px`;
          m = extent(word);
        }
        const under = edge.left - OVERHANG - m.left;
        if (under > 0) {
          word.style.marginLeft = `${under}px`;
          m = extent(word);
        }
        before = { word, right: m.right, top: m.top };
      }
    };
    spread();
    window.addEventListener("resize", spread);
    return () => {
      window.removeEventListener("resize", spread);
      clear();
    };
  }, [sentence, level]);
}

// The word and its hints together.
function extent(word: HTMLElement) {
  const rects = [word, ...word.children].map((el) => el.getBoundingClientRect());
  return {
    left: Math.min(...rects.map((r) => r.left)),
    right: Math.max(...rects.map((r) => r.right)),
    top: Math.round(rects[0].top),
  };
}
