// The text format of a batch, and what can be checked without reading it:
//
//   ## xiyouji-hsk2-ch04 Journey to the West: 天上的工作
//   1 天上的大人听说了悟空。
//   2 ...

const HAN = /\p{Script=Han}/u;

// Paragraphs without English, each once. Not those without Chinese.
export function toDo(paragraphs, english) {
  return [...new Set(paragraphs)].filter((p) => HAN.test(p) && !english[p]);
}

export function formatBatch(stories) {
  return stories
    .map(({ id, about, lines }) =>
      [`## ${id} ${about}`, ...lines.map((l, i) => `${i + 1} ${l.replace(/\s*\n\s*/g, " / ")}`), ""].join("\n"),
    )
    .join("\n");
}

// Without the heading and bold marks some stories have.
const plain = (text) => text.replace(/^#+\s*|\*\*/g, "").trim();

// [{ id, lines }], where lines[n - 1] is the text numbered n.
export function parseBatch(text) {
  const stories = [];
  for (const line of text.split("\n")) {
    const head = line.match(/^## (\S+)/);
    if (head) {
      stories.push({ id: head[1], lines: [] });
      continue;
    }
    const row = line.match(/^(\d+) (.+)$/);
    if (row) stories.at(-1).lines[Number(row[1]) - 1] = plain(row[2]);
    else if (line.trim()) throw new Error(`not a numbered line: ${line}`);
  }
  return stories;
}

// Missing, extra or untranslated paragraphs, and lengths so far off that the
// lines have probably shifted or been cut short.
export function problemsIn(chinese, english) {
  const problems = [];
  if (english.length !== chinese.length)
    problems.push(`${english.length} lines for ${chinese.length} paragraphs`);
  chinese.forEach((zh, i) => {
    const en = english[i];
    if (!en) return problems.push(`${i + 1}: missing`);
    if (HAN.test(en)) problems.push(`${i + 1}: Chinese left in: ${en}`);
    const ratio = en.length / zh.length;
    // Not for a few characters among dots or quotes.
    if (zh.match(/\p{Script=Han}/gu)?.length >= 8 && (ratio < 1.3 || ratio > 9))
      problems.push(`${i + 1}: odd length: ${zh} = ${en}`);
  });
  return problems;
}

// Tokens an agent should need: starting it, then reading and writing each
// character once. Measured: 27,816 for a batch of 6,646 characters.
export function budget(stories) {
  const chars = stories.flatMap((s) => s.lines).join("").length;
  return Math.round(4000 + 3.7 * chars);
}

// `ratios`: used / budget for each batch so far. Stops at one batch far over,
// or two in a row somewhat over.
export function verdict(ratios) {
  const [last, previous = 0] = [...ratios].reverse();
  return !(last <= 1.5) || (last > 1.25 && previous > 1.25) ? "STOP" : "GO";
}
