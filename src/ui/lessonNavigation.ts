export const LESSONS_PATH = "/review/lessons";
export const wordsFromLessons = { fromLessons: true };

export function isLessonPage(pathname: string): boolean {
  return pathname === LESSONS_PATH || pathname.startsWith(`${LESSONS_PATH}/`);
}
