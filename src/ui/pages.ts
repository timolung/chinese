// The pages of the app in their groups, for the bar with a button for each group and the tabs at
// the top of Practice and Immerse.

import { LESSONS_PATH } from "./lessonNavigation.ts";

export type Page = { to: string; label: string; end?: boolean };
export type Group = Page & {
  pages?: Page[]; // a group opens its first page
  also?: string; // a page of the group that is in no list
};

export const PRACTICE_PAGES: Page[] = [
  { to: "/review", label: "Review", end: true },
  { to: "/review/sentences", label: "Sentences" },
  { to: "/review/games", label: "Games" },
  { to: "/library", label: "Dictionary" },
];
export const IMMERSE_PAGES: Page[] = [
  { to: "/stories", label: "Stories" },
  { to: "/reels", label: "Reels" },
];
export const GROUPS: Group[] = [
  { to: LESSONS_PATH, label: "Learn" },
  { to: "/review", label: "Practice", pages: PRACTICE_PAGES },
  { to: "/stories", label: "Immerse", pages: IMMERSE_PAGES },
  { to: "/profile", label: "Me", also: "/leaderboard" },
];

const pathsOf = (group: Group) => [...(group.pages ?? [group]).map((p) => p.to), ...(group.also ? [group.also] : [])];

// The group a path belongs to: the one with the longest page that it starts with. -1 is none.
export function groupAt(pathname: string): number {
  const length = (group: Group) =>
    Math.max(0, ...pathsOf(group).filter((to) => pathname === to || pathname.startsWith(`${to}/`)).map((to) => to.length));
  const lengths = GROUPS.map(length);
  const longest = Math.max(...lengths);
  return longest ? lengths.indexOf(longest) : -1;
}

// What takes the whole screen of a phone, with a way out of its own: a lesson, cards, a round of
// sentences, a game, a test, a photo, one story or one video.
const FULL = [/\/session$/, /^\/review\/games\/./, /^\/review\/lessons\/(jump|photo)/, /^\/stories\/./, /^\/video\/./];
export const isFull = (pathname: string): boolean => FULL.some((path) => path.test(pathname));
