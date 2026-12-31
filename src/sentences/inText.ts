// Two words of the list are written with dots, which a sentence doesn't have:
// 天气好极了 has 极了.
export const DOTTED = ["…极了", "…分之…"];

export const inText = (word: string): string => word.replaceAll("…", "");
