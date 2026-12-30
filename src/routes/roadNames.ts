// How levels and numbers of lessons are written on the road.

export const levelName = (level: number): string => `HSK ${level === 7 ? "7+" : level}`;

export const lessons = (n: number): string => `${n.toLocaleString()} ${n === 1 ? "lesson" : "lessons"}`;
