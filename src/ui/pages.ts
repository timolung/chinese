// The pages of the app in their groups, for the menu and the tabs at the top of Review and Media.

import { LESSONS_PATH } from "./lessonNavigation.ts";

export type Page = { to: string; label: string; end?: boolean };
export type Group = Page & { pages?: Page[] }; // a group opens its first page; the others are in its dropdown

export const REVIEW_PAGES: Page[] = [
  { to: "/review", label: "Flashcards", end: true },
  { to: "/review/sentences", label: "Sentences" },
  { to: "/library", label: "Dictionary" },
];
export const MEDIA_PAGES: Page[] = [
  { to: "/stories", label: "Stories" },
  { to: "/reels", label: "Reels" },
];
export const GROUPS: Group[] = [
  { to: LESSONS_PATH, label: "Home" },
  { to: "/review", label: "Review", pages: REVIEW_PAGES },
  { to: "/review/games", label: "Games", pages: [{ to: "/review/games", label: "Games" }, { to: "/leaderboard", label: "Leaderboard" }] },
  { to: "/stories", label: "Media", pages: MEDIA_PAGES },
  { to: "/profile", label: "Profile" },
];

// The page of the menu that a path belongs to: the longest one that it starts with.
export function pageOf(pathname: string): string | undefined {
  return GROUPS.flatMap((g) => g.pages ?? [g])
    .map((p) => p.to)
    .filter((to) => pathname === to || pathname.startsWith(`${to}/`))
    .sort((a, b) => b.length - a.length)[0];
}

export const isIn = (group: Group, page: string | undefined): boolean =>
  (group.pages ?? [group]).some((p) => p.to === page);
