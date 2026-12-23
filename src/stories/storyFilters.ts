// Session keys for the Stories page filters, and a way for other pages to
// link to it already showing read stories. Stored rather than put in the URL
// so that going back to Stories keeps whatever was picked since.

export const HSK_KEY = "stories.filter.hsk.v1";
export const SECTION_KEY = "stories.filter.section.v1";
export const READ_KEY = "stories.filter.read.v1";
export const SORT_KEY = "stories.filter.sort.v1";

// Call before navigating to /stories: every read story by level, no
// other filter.
export function presetReadStories(): void {
  try {
    sessionStorage.removeItem(HSK_KEY);
    sessionStorage.removeItem(SECTION_KEY);
    sessionStorage.setItem(READ_KEY, "read");
    sessionStorage.setItem(SORT_KEY, "level");
  } catch {
    /* ignore */
  }
}
