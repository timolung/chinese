import type { WordCardSize } from "./WordHeader.tsx";

const sizeClass: Record<WordCardSize, string> = {
  lg: "space-y-1",
  md: "space-y-0.5 text-sm",
  sm: "space-y-0.5 text-xs",
};

export function WordGlosses({
  english,
  size = "lg",
}: {
  english: string[];
  size?: WordCardSize;
}) {
  if (english.length === 0) return null;
  return (
    <ul className={"list-disc pl-5 text-text " + sizeClass[size]}>
      {english.map((e, i) => (
        <li key={i}>{e}</li>
      ))}
    </ul>
  );
}
