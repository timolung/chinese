// The made-up person in the reel: a month of studying, and rivals.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { completedRow, lessonIdFor } from "../../src/lesson/lessonRows.ts";

const DAY = 86_400_000;
const pad = (n) => String(n).padStart(2, "0");
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function demoData(repo, { days = 30 } = {}) {
  const all = JSON.parse(readFileSync(join(repo, "data/vocab.json"), "utf8"));
  const seen = new Set();
  const vocab = all.filter((v) => !seen.has(v.simplified) && seen.add(v.simplified));
  const at = (ago) => {
    const d = new Date(Date.now() - ago * DAY);
    d.setHours(12, 0, 0, 0);
    return d.toISOString();
  };
  const row = (id, more) => ({
    id, starred: false, status: "new", ease: 2.5, interval_days: 4, reps: 2, due: at(0), last_reviewed: "",
    review_count: 3, correct_count: 3, updated_at: at(0), ...more,
  });
  const progress = {};
  const put = (r) => (progress[r.id] = r);

  // New words lead at first; learned ones overtake them halfway.
  const pool = vocab.filter((v) => v.hsk_level <= 4);
  let i = 0;
  for (let ago = days; ago >= 0; ago--) {
    const done = 1 - ago / days;
    const fresh = Math.round(ago > days * 0.55 ? 16 + 8 * Math.sin(ago) : 4 + 3 * Math.sin(ago));
    const learned = Math.round(4 + 26 * done ** 1.4 + 4 * Math.sin(ago * 2));
    for (let n = 0; n < fresh; n++)
      put(row(pool[i++].id, { status: "learning", last_reviewed: at(ago), updated_at: at(ago) }));
    for (let n = 0; n < learned; n++)
      put(row(pool[i++].id, { status: "learned", last_reviewed: at(ago), updated_at: at(ago), interval_days: 30, due: at(-20) }));
    if (ago < days) {
      const id = `day:${dayKey(new Date(Date.now() - ago * DAY))}`;
      put(row(id, { cards_done: Math.round(18 + 30 * done + 14 * Math.sin(ago * 1.7)), sentences_done: Math.round(8 + 14 * done + 6 * Math.cos(ago)) }));
    }
  }
  const stories = JSON.parse(readFileSync(join(repo, "data/stories.index.json"), "utf8"));
  for (const { id } of stories.slice(0, 24)) put(row(`story:${id}`, { starred: true }));
  put(row("game:timed", { correct_count: 66, data: JSON.stringify({ ms: 124_000, avg: 1880 }) }));
  put(row("game:lookalikes-1m", { correct_count: 23, data: JSON.stringify({ ms: 58_000, avg: 0 }) }));
  for (let n = 0; n < 16; n++) {
    const words = pool.slice(n * 5, n * 5 + 5).map((v) => v.id);
    put(completedRow(null, lessonIdFor(words), new Date(at(n)), {
      exercises: 18,
      award: n % 3 ? "perfect" : "great",
      words: words.map((id) => ({ id, misses: 0, aside: false })),
    }));
  }
  const name = "panda";
  put(row("profile:name", { data: JSON.stringify({ name }) }));

  const level = (learned, timed, lookalikes) => ({ learned, timed, lookalikes });
  const member = (who, score, ms) => ({
    name: who,
    updated_at: at(0),
    stats: {
      streak: 12, longest: 20, lastDay: dayKey(new Date()), sentences: 300, stories: 20, lessons: 10, perfect: 4, great: 3,
      overall: level(400, [score, ms, 1900], [20, 58_000, 0]),
      levels: { 1: level(200, [score, ms, 1900], [20, 58_000, 0]) },
    },
  });
  const board = (mine) => [
    member("tofu", 64, 118_000), member("mooncake", 58, 97_000), member("dragon88", 52, 99_000),
    member("xiaolong", 44, 81_000), member("bubbletea", 31, 66_000), member(name, ...mine),
  ];
  return { name, vocab, progress, board };
}
