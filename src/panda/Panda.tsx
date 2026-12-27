// The panda of the app's icon, in any pose. Fills its parent.

import type { Pose } from "./moves.ts";
import { framePath, FUR, INK, PINK, shadePath, TONGUE } from "./shape.ts";

const LEFT_RIGHT = [22, 42];

function Eyes({ eyes, look: [x, y] }: Pose) {
  return LEFT_RIGHT.map((cx) =>
    eyes === "happy" ? (
      <path key={cx} d={`M${cx - 4} 33Q${cx} 26.5 ${cx + 4} 33`} stroke={FUR} strokeWidth="2.2" fill="none" strokeLinecap="round" />
    ) : eyes === "shock" ? (
      <g key={cx}>
        <circle cx={cx} cy="31" r="5.2" fill={FUR} />
        <circle cx={cx} cy="31" r="1.6" fill={INK} />
      </g>
    ) : (
      <circle key={cx} cx={cx + x * 2.6} cy={31 + y * 2.8} r="2.5" fill={FUR} />
    ),
  );
}

function Mouth({ mouth }: Pose) {
  if (mouth === "o") return <ellipse cx="32" cy="49" rx="3" ry="3.8" fill={INK} />;
  if (mouth === "grin")
    return (
      <>
        <path d="M25.5 45.5Q32 47 38.5 45.5Q37 53 32 53Q27 53 25.5 45.5Z" fill={INK} />
        <path d="M29 50.6Q32 48.8 35 50.6Q33.5 52.4 32 52.4Q30.5 52.4 29 50.6Z" fill={TONGUE} />
      </>
    );
  const d = {
    smile: "M32 44Q29 48 26 46M32 44Q35 48 38 46",
    wide: "M24.5 45.5Q32 53 39.5 45.5",
    flat: "M28 47.5H36",
  }[mouth];
  return <path d={d} stroke={INK} strokeWidth={mouth === "wide" ? 2 : 1.6} fill="none" strokeLinecap="round" />;
}

export function Panda({ pose }: { pose: Pose }) {
  const { nod, drop, squash, gleam } = pose;
  const face = 5 * nod;
  return (
    <svg viewBox="4 2 56 56" aria-hidden="true" className="block h-full w-full overflow-visible">
      <g transform={`translate(32 56) scale(${1 + squash} ${1 - squash}) translate(-32 -56)`}>
        {/* What is under the shades while they are down. */}
        {drop > 0 ? (
          <g transform={`translate(0 ${3 * nod})`}>
            {[17, 47].map((cx) => (
              <g key={cx}>
                <ellipse cx={cx} cy="16" rx="8.5" ry="9" fill={INK} stroke={FUR} strokeWidth="1.8" />
                <ellipse cx={cx + (cx < 32 ? 0.6 : -0.6)} cy="15.6" rx="4.6" ry="5" fill={PINK} />
              </g>
            ))}
          </g>
        ) : null}
        <ellipse cx="32" cy={34 + 1.5 * nod} rx="23" ry={21.5 - 0.8 * nod} fill={FUR} stroke={INK} strokeWidth="1.6" />
        <g transform={`translate(0 ${face})`}>
          <ellipse cx="20" cy="32" rx="7" ry="8" fill={INK} transform="rotate(-20 20 32)" />
          <ellipse cx="44" cy="32" rx="7" ry="8" fill={INK} transform="rotate(20 44 32)" />
          <Eyes {...pose} />
          <ellipse cx="32" cy="42" rx="3.2" ry="2.3" fill={INK} />
          <Mouth {...pose} />
        </g>
        <g transform={`translate(0 ${face + nod * (1 - drop)})`}>
          <g fill={INK} stroke={FUR} strokeWidth={1.8 * Math.min(1, 2 - 2 * drop)}>
            <path d={shadePath(drop, false)} />
            <path d={shadePath(drop, true)} />
          </g>
          {drop > 0 ? (
            <path d={framePath(drop, 3.7 * nod)} stroke={INK} strokeWidth={1.6 + 0.8 * drop} fill="none" strokeLinecap="round" />
          ) : null}
          {drop > 0.8 ? (
            <path d="M14.6 32A5.8 5.8 0 0 1 19.4 26.4M38.4 32A5.8 5.8 0 0 1 43.2 26.4" stroke={FUR} strokeWidth="1.9" fill="none" strokeLinecap="round" opacity="0.6" />
          ) : null}
        </g>
        {gleam > 0 && gleam < 1 ? (
          <path
            d="M0-10Q1-1 10 0Q1 1 0 10Q-1 1-10 0Q-1-1 0-10Z"
            fill={FUR}
            transform={`translate(51 27) rotate(${gleam * 80}) scale(${0.75 * Math.sin(Math.PI * gleam)})`}
          />
        ) : null}
      </g>
    </svg>
  );
}
