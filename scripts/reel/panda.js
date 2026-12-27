// The app's own panda (src/panda), with feelings.

const INK = "#1a1613";
const WHITE = "#fbf7ef";
const PINK = "#f0a49a";

const openEye = (cx) => `<circle cx="${cx}" cy="31" r="2.7" fill="${WHITE}"/>`;
const happyEye = (cx) => `<path d="M${cx - 3.6} 33 Q${cx} 27.5 ${cx + 3.6} 33" stroke="${WHITE}" stroke-width="1.9" fill="none" stroke-linecap="round"/>`;
const eyesOf = {
  open: (x, y) => [20, 44].map((cx, i) => `<circle cx="${cx + (i ? -2 : 2) + x * 2.6}" cy="${31 + y * 2.8}" r="2.7" fill="${WHITE}"/>`).join(""),
  wink: () => openEye(22) + happyEye(43),
  shock: () => [22, 42].map((cx) => `<circle cx="${cx}" cy="31" r="5" fill="${WHITE}"/><circle cx="${cx}" cy="31" r="1.5" fill="${INK}"/>`).join(""),
  happy: () => [21, 43].map(happyEye).join(""),
  flat: () => [21, 43].map((cx) => `<path d="M${cx - 3.4} 31.5 H${cx + 3.4}" stroke="${WHITE}" stroke-width="1.9" stroke-linecap="round"/>`).join(""),
};
const mouthOf = {
  smile: `<path d="M32 44 Q29 48 26 46 M32 44 Q35 48 38 46" stroke="${INK}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  o: `<ellipse cx="32" cy="48.5" rx="2.6" ry="3.4" fill="${INK}"/>`,
  flat: `<path d="M28 47.5 H36" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`,
  grin: `<path d="M25.5 45.5 Q32 47 38.5 45.5 Q37 53 32 53 Q27 53 25.5 45.5Z" fill="${INK}"/><path d="M29 50.6 Q32 48.8 35 50.6 Q33.5 52.4 32 52.4 Q30.5 52.4 29 50.6Z" fill="#e8705f"/>`,
};

// The left ear and the left lens as the same four curves, so that one can turn
// into the other; the right one is its mirror image. As in src/panda/shape.ts.
const EAR = [17, 7, 21.7, 7, 25.5, 11, 25.5, 16, 25.5, 21, 21.7, 25, 17, 25, 12.3, 25, 8.5, 21, 8.5, 16, 8.5, 11, 12.3, 7, 17, 7];
const LENS = [20, 26, 28, 26, 31, 26, 31, 29, 30, 35.5, 26, 38.5, 20, 38.5, 14, 38.5, 10, 35.5, 9, 29, 9, 26, 12, 26, 20, 26];
const shade = (drop, mirror) => {
  const n = EAR.map((ear, i) => {
    const v = ear + (LENS[i] - ear) * drop;
    return i % 2 === 0 && mirror ? 64 - v : v;
  });
  return `<path d="M${n[0]} ${n[1]}C${n.slice(2).join(" ")}Z"/>`;
};
const innerEar = (cx) => `<ellipse cx="${cx}" cy="16" rx="8.5" ry="9"/><ellipse cx="${cx + (cx < 32 ? 0.6 : -0.6)}" cy="15.6" rx="4.6" ry="5" fill="${PINK}" stroke="none"/>`;

// The ears are outlined, or they would vanish on a dark background. In the `dark`
// only the eyes show, and the rest just barely. `nod`: 1 = its head tipped down,
// below 0 = thrown back. `drop`: 0 = the shades are its ears, 1 = they are on its
// eyes, and what was under them shows.
export function panda({ eyes = "open", mouth = "smile", look = [0, 0], nod = 0, drop = 0, dark = false } = {}) {
  const fur = dark ? "#5e4d47" : WHITE;
  return `<svg viewBox="4 2 56 56" width="100%" height="100%" style="overflow:visible">
    ${drop > 0 ? `<g transform="translate(0 ${3 * nod})" fill="${INK}" stroke="${fur}" stroke-width="1.8">${innerEar(17)}${innerEar(47)}</g>` : ""}
    <ellipse cx="32" cy="${34 + 1.5 * nod}" rx="23" ry="${21.5 - 0.8 * nod}" fill="${fur}"/>
    <g transform="translate(0 ${5 * nod})">
    <ellipse cx="20" cy="32" rx="7" ry="8" fill="${INK}" transform="rotate(-20 20 32)"/>
    <ellipse cx="44" cy="32" rx="7" ry="8" fill="${INK}" transform="rotate(20 44 32)"/>
    ${eyesOf[eyes](...look)}
    <ellipse cx="32" cy="42" rx="3.2" ry="2.3" fill="${INK}"/>${mouthOf[mouth]}
    </g>
    <g transform="translate(0 ${(6 - drop) * nod})">
      <g fill="${INK}" stroke="${fur}" stroke-width="${1.8 * Math.min(1, 2 - 2 * drop)}">${shade(drop)}${shade(drop, true)}</g>
      ${drop > 0.9 ? `<rect x="29.6" y="26" width="4.8" height="3.6" fill="${INK}"/>` : ""}
      ${drop > 0.8 ? `<path d="M14 29 L20 29 L15.5 35Z M38.5 29 L44.5 29 L40 35Z" fill="#fff5"/>` : ""}
    </g>
  </svg>`;
}

// Points at its own middle; the arm leaves the picture at the bottom.
export const paw = `<svg viewBox="0 0 200 2600" width="100%" style="overflow:visible;display:block">
  <path d="M22 96 Q22 14 100 14 Q178 14 178 96 L190 2600 H10Z" fill="${INK}" stroke="${WHITE}" stroke-width="9"/>
  <ellipse cx="100" cy="122" rx="40" ry="32" fill="#f0a49a"/>
  <ellipse cx="54" cy="76" rx="14" ry="18" fill="#f0a49a" transform="rotate(-22 54 76)"/>
  <ellipse cx="85" cy="54" rx="14" ry="19" fill="#f0a49a" transform="rotate(-6 85 54)"/>
  <ellipse cx="117" cy="54" rx="14" ry="19" fill="#f0a49a" transform="rotate(6 117 54)"/>
  <ellipse cx="147" cy="76" rx="14" ry="18" fill="#f0a49a" transform="rotate(22 147 76)"/>
</svg>`;

// The top of a flame in one colour, as wide at the bottom as it gets.
export const flameTip = (colour) => `<svg viewBox="5 2 14 13" preserveAspectRatio="none" width="100%" height="100%" style="display:block">
  <path d="M12 2c.6 3.2 2.7 4.9 4.3 6.8C17.9 10.7 19 12.6 19 15H5c0-2.4 1.2-4.3 2.4-5.6.3 1.6 1.1 2.7 2.2 3.2C9.3 8.6 10.4 4.9 12 2z" fill="${colour}"/>
</svg>`;

export const flame = `<svg viewBox="4 1 16 22" width="100%" height="100%" style="overflow:visible">
  <path d="M12 2c.6 3.2 2.7 4.9 4.3 6.8C17.9 10.7 19 12.6 19 15a7 7 0 0 1-14 0c0-2.4 1.2-4.3 2.4-5.6.3 1.6 1.1 2.7 2.2 3.2C9.3 8.6 10.4 4.9 12 2z" fill="#f97316"/>
  <path d="M12 11.5c.4 1.7 1.6 2.6 2.3 3.6.5.7.7 1.3.7 2a3 3 0 0 1-6 0c0-1.3.7-2.3 1.4-3 .2.8.6 1.3 1.1 1.5-.2-1.6.1-3 .5-4.1z" fill="#fde047"/>
</svg>`;
