// Everything around the app's recordings. `reel.render(frame)` draws one frame
// and depends on nothing but its number, so frames can be captured in any
// order.

import { AT, BEAT, BYE, COMPARE, CONGRATS, COUNT, JOKE, LENGTH, MONTH, SWEEP } from "./timeline.mjs";
import { flame, flameTip, panda, paw } from "./panda.js";

const clips = await (await fetch("/clips/clips.json")).json();
const { total, stories, wall } = await (await fetch("/clips/words.json")).json();

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, p) => a + (b - a) * p;
const over = (f, from, to) => clamp((f - from) / (to - from));
const out = (p) => 1 - (1 - p) ** 3;
const inOut = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
// 0 → 1 with a bounce past it.
const pop = (f, len = 12) => (f <= 0 ? 0 : 1 - Math.exp((-5.5 * f) / len) * Math.cos((f / len) * 7.5));
const pulse = (f, len = BEAT) => 1 - out(clamp((((f % len) + len) % len) / (len * 0.7)));
// Comes down hard: from too big to its size in 5 frames.
const slam = (f) => (f < 0 ? 0 : 1 + 1.4 * (1 - out(clamp(f / 5))));
// Up in 2 frames and gently back, without a jump anywhere.
const bump = (f) => (f <= 0 ? 0 : (f / 2) * Math.exp(1 - f / 2));
// Squashed by a hit, then springing back a few times.
const spring = (f, size) => (f < 0 ? 0 : size * Math.exp(-f / 4) * Math.cos(f * 0.9));
const shake = (f, size) => (f < 0 || f > 14 ? 0 : Math.sin(f * 2.6) * size * (1 - f / 14));
// The panda tips its head and its ears slide onto its eyes, where they land at 0.
const earsDown = (f) => ({ nod: f < 0 ? inOut(over(f, -9, -2)) : spring(f, 1), drop: over(f, -5, 0) ** 2 });

// Random, but the same for the same number.
const chance = (i) => Math.abs(Math.sin(i * 127.1 + 3.7) * 43758.5) % 1;

const make = (html, parent) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return parent.appendChild(t.content.firstElementChild);
};
const set = (el, style) => Object.assign(el.style, style);
const move = (el, x, y, scale = 1, turn = 0) => (el.style.transform = `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${scale})`);

const scenes = [];
const scene = (from, to, background, build) => {
  const root = make(`<div class="scene" style="background:${background}"></div>`, document.getElementById("stage"));
  scenes.push({ from, to, root, draw: build(root) });
};
const face = (parent, size, style = "") => {
  const el = make(`<div class="abs" style="width:${size}px;height:${size}px;${style}"></div>`, parent);
  let shown = "";
  el.feel = (mood) => {
    const key = JSON.stringify(mood);
    if (key !== shown) el.innerHTML = panda(mood);
    shown = key;
  };
  return el;
};

// A star of light on the shades, for half a second from when they land.
const glint = (parent, x, y, size) => {
  const el = make(`<div class="abs" style="left:${x}px;top:${y}px;width:${size}px;height:${size}px"><svg viewBox="-10 -10 20 20" width="100%"><path d="M0 -10 Q1 -1 10 0 Q1 1 0 10 Q-1 1 -10 0 Q-1 -1 0 -10Z" fill="#fff"/></svg></div>`, parent);
  return (t) => {
    set(el, { opacity: t < 1 ? 0 : 1 - over(t, 9, 14) });
    move(el, 0, 0, pop(t - 1, 8), t * 9);
  };
};

// Thrown up and out from one point, then falling.
const confetti = (parent) => {
  const bits = Array.from({ length: 110 }, (_, i) => {
    const colour = ["--hot", "--mint", "--sun", "--blue", "--cream"][i % 5];
    return make(`<div class="abs" style="left:0;top:0;width:${18 + (i % 3) * 8}px;height:${30 + (i % 4) * 6}px;border-radius:5px;background:var(${colour})"></div>`, parent);
  });
  return (t, x, y) =>
    bits.forEach((bit, i) => {
      const angle = chance(i) * Math.PI * 2;
      const speed = 8 + chance(i + 100) * 46;
      const slow = (1 - 0.94 ** t) / 0.06;
      set(bit, { visibility: t < 0 ? "hidden" : "" });
      move(bit, x + Math.cos(angle) * speed * slow, y + (Math.sin(angle) * speed - 14) * slow + 0.42 * t * t, 1, i * 40 + t * (9 + (i % 7)) * (i % 2 ? 1 : -1));
    });
};

// A ring that runs outwards from a hit.
const shockwave = (parent, colour) => {
  const el = make(`<div class="abs" style="left:-300px;top:-300px;width:600px;height:600px;border-radius:50%;border:60px solid ${colour}"></div>`, parent);
  return (t, x, y) => {
    set(el, { opacity: t < 0 || t > 12 ? 0 : 1 - t / 12 });
    move(el, x, y, 0.2 + 3.2 * out(clamp(t / 12)));
  };
};

// ---- the puzzle

const COLS = 4;
const ROWS = 5;
const CELL = 210;
const TARGET = 14; // row 4, col 3
const cellAt = (i) => [84 + (i % COLS) * 234, 440 + Math.floor(i / COLS) * 232];
const WRONG = TARGET - 1;
const [tx, ty] = cellAt(TARGET).map((v) => v + CELL / 2);
const [wx, wy] = cellAt(WRONG).map((v) => v + CELL / 2);

function puzzle(root) {
  const camera = make(`<div class="fill" style="overflow:visible"></div>`, root);
  const title = make(`<div class="big abs" style="left:84px;top:104px;width:930px;font-size:148px;color:var(--ink)"><span style="color:var(--red)">One</span> of these<br>is different.</div>`, camera);
  const cells = Array.from({ length: COLS * ROWS }, (_, i) => {
    const [x, y] = cellAt(i);
    return make(`<div class="cell zh" style="left:${x}px;top:${y}px;width:${CELL}px;height:${CELL}px;font-size:${CELL - 20}px">${i === TARGET ? "末" : "未"}</div>`, camera);
  });
  const ring = make(
    `<div class="abs" style="left:808px;top:1668px;width:190px;height:190px"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="#15120e22" stroke-width="12"/><circle cx="50" cy="50" r="42" fill="none" stroke="#e8452f" stroke-width="12" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" transform="rotate(-90 50 50)"/></svg><div class="big abs" style="inset:0;display:flex;align-items:center;justify-content:center;font-size:104px;color:var(--ink)"></div></div>`,
    camera,
  );
  const me = face(camera, 250, "left:92px;top:1640px;transform-origin:20% 100%");
  return { camera, title, cells, ring, me };
}

function drawPuzzle(p, f) {
  const seconds = AT.miss / 30;
  const left = seconds - f / 30;
  p.ring.querySelectorAll("circle")[1].style.strokeDashoffset = String(1 - clamp(left / seconds));
  p.ring.lastElementChild.textContent = String(Math.max(1, Math.ceil(left)));
  p.ring.style.transform = `scale(${1 + 0.16 * pulse(f, 30)})`;
  // Looks along the rows, faster as time runs out.
  const late = AT.miss - 45;
  const scan = f < late ? f * 0.1 : late * 0.1 + (f - late) * 0.2;
  p.me.feel({ look: [Math.round(Math.sin(scan) * 5) / 5, -1], mouth: "flat" });
  move(p.me, 0, -8 * pulse(f));
  p.cells.forEach((c) => (c.style.transform = `scale(${1 + 0.05 * pulse(f)})`));
}

scene(AT.grid, AT.pair, "var(--cream)", (root) => {
  const p = puzzle(root);
  const so = make(`<div class="big abs" style="left:84px;top:104px;width:930px;font-size:230px;color:var(--cream)">So close.</div>`, p.camera);
  const arm = make(`<div class="abs" style="width:230px;left:0;top:0;transform-origin:50% 10%">${paw}</div>`, p.camera);
  return (f) => {
    drawPuzzle(p, f);
    const t = f - AT.miss;
    const missed = t >= 0;
    const hit = pop(t, 10);
    root.style.background = missed ? "var(--red)" : "var(--cream)";
    set(p.title, { opacity: missed ? 0 : 1 });
    set(p.ring, { opacity: missed ? 0 : 1 });
    set(so, { opacity: missed ? 1 : 0, transform: `scale(${0.7 + 0.3 * hit})`, transformOrigin: "0 50%" });
    // The paw hesitates, clear of the timer and the right one, then taps the
    // one next to it.
    const come = out(over(f, AT.miss - 48, AT.miss - 26));
    const go = inOut(over(f, AT.miss - 18, AT.miss - 2));
    const press = missed ? Math.max(0, 1 - t / 8) : 0;
    const leave = inOut(over(t, 14, 30));
    move(arm, lerp(wx - 90 + 24 * Math.sin(f / 5), wx - 115, go), lerp(lerp(2000, 1420, come), wy - 70, go) + leave * 1300, 1 - 0.1 * press, lerp(-6, 0, go));
    p.cells.forEach((c, i) => {
      set(c, { color: missed ? "#15120e" : "var(--ink)", background: "transparent", opacity: 1 });
      if (missed && i !== TARGET && i !== WRONG) c.style.opacity = 0.3;
      if (missed && i === WRONG) set(c, { background: "var(--ink)", color: "var(--red)", transform: `translateX(${shake(t, 22)}px)` });
      if (missed && i === TARGET && t > 20) set(c, { color: "var(--cream)", transform: `scale(${1 + 0.25 * pop(t - 20, 10)})` });
    });
    if (missed) p.me.feel(t < 22 ? { eyes: "shock", mouth: "o" } : { eyes: "flat", mouth: "flat" });
    if (missed) move(p.me, 0, 0, 1 + 0.75 * hit);
    // Through the character, into the next scene.
    const z = over(f, AT.zoom, AT.pair);
    const scale = Math.exp(z ** 2.2 * 3.6);
    p.camera.style.transformOrigin = `${tx}px ${ty}px`;
    p.camera.style.transform = `translate(${(540 - tx) * inOut(z) + shake(t, 26)}px, ${(800 - ty) * inOut(z)}px) scale(${scale})`;
  };
});

// ---- the difference, and "You just read Chinese."

// A character as a picture, and where its strokes across are, in pixels of a
// box `size` wide.
function drawn(parent, char, size, style) {
  const el = make(`<div class="abs" style="width:${size}px;height:${size}px;${style}"><canvas width="${size}" height="${size}"></canvas></div>`, parent);
  const g = el.firstElementChild.getContext("2d");
  g.font = `600 ${size}px "PingFang SC", "Noto Sans SC", sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#f7f0e3";
  g.fillText(char, size / 2, size / 2);
  const { data } = g.getImageData(0, 0, size, size);
  const across = [];
  for (let y = 0, last = null; y < size; y++) {
    const xs = [];
    for (let x = 0; x < size; x++) if (data[(y * size + x) * 4 + 3] > 128) xs.push(x);
    const width = xs.length && xs.at(-1) - xs[0] + 1;
    if (width < size / 2 || xs.length < width * 0.95) last = null;
    else if (last) last.bottom = y + 1;
    else across.push((last = { top: y, bottom: y + 1, left: xs[0], right: xs.at(-1) + 1 }));
  }
  // The one on top is the one that differs; a coloured copy can cover it.
  const [top] = across;
  const cover = make(`<div class="abs" style="left:${top.left}px;top:${top.top}px;width:${top.right - top.left}px;height:${top.bottom - top.top}px"></div>`, el);
  return { el, top, cover };
}

// A light that keeps running along a stroke.
const shine = (colour, f) => `linear-gradient(100deg, ${colour} 35%, #fff 50%, ${colour} 65%) ${(100 - ((f * 5) % 200)).toFixed(1)}% 0 / 300% 100%`;

scene(AT.pair, AT.read, "var(--violet)", (root) => {
  const SIZE = 700;
  const X = 30;
  const Y = { mo: 30, wei: 800 };
  const EDGE = 765; // between the two halves
  const lower = make(`<div class="abs" style="left:0;top:${EDGE}px;width:1080px;height:${1920 - EDGE}px;background:var(--hot);transform-origin:0 0"></div>`, root);
  const mo = drawn(root, "末", SIZE, `left:${X}px;top:${Y.mo}px`);
  const wei = drawn(root, "未", SIZE, `left:${X}px;top:${Y.wei}px`);

  // From the ends of the long stroke down past the short one.
  const from = Y.mo + mo.top.bottom;
  const to = Y.wei + wei.top.bottom + 34;
  const lines = [mo.top.left, mo.top.right].map((x) =>
    make(`<div class="abs" style="left:${X + x - 5}px;top:${from}px;width:10px;height:${to - from}px;border-radius:5px;background:var(--sun);transform-origin:50% 0"></div>`, root),
  );
  // What the short one lacks.
  const height = wei.top.bottom - wei.top.top;
  const gaps = [[mo.top.left, wei.top.left], [wei.top.right, mo.top.right]].map(([a, b]) =>
    make(`<div class="abs" style="left:${X + a}px;top:${Y.wei + wei.top.top}px;width:${b - a}px;height:${height}px;background:radial-gradient(circle at 50% 50%, var(--sun) 0 8px, transparent 9px) 0 0 / ${(b - a) / 2}px ${height / 3}px"></div>`, root),
  );
  // Between the two strokes, left of the upright one.
  const tag = (y, text, colour) =>
    make(`<div class="abs" style="left:${X + 62}px;top:${y}px;width:236px;text-align:center;font:800 50px Inter;letter-spacing:-0.03em;color:${colour}">${text}</div>`, root);
  const longer = tag(Y.mo + mo.top.bottom + 14, "longer", "var(--sun)");
  const shorter = tag(Y.wei + wei.top.bottom + 20, "too short", "var(--mint)");

  // Like a dictionary: how it sounds, then what it means.
  const entry = (y, pinyin, word, colour) =>
    [
      `<div class="big abs" style="left:756px;top:${y}px;font-size:170px">${pinyin}</div>`,
      `<div class="abs" style="left:760px;top:${y + 196}px;font:700 52px Inter;letter-spacing:-0.02em">meaning:</div>`,
      `<div class="big abs" style="left:752px;top:${y + 272}px;font-size:146px;color:${colour};transform-origin:0 50%">${word}</div>`,
    ].map((html) => make(html, root));
  const end = entry(Y.mo + 74, "mò", "the<br>end", "var(--sun)");
  const not = entry(Y.wei + 74, "wèi", "not<br>yet", "var(--mint)");
  // Both are said with a falling tone, so they fall into place.
  const say = ([pinyin, meaning, word], t, f) => {
    set(pinyin, { opacity: over(t, 0, 3), transform: `translateY(${-150 * (1 - pop(t, 11))}px)` });
    set(meaning, { opacity: over(t, 12, 16) });
    move(word, 0, 0, pop(t - 16) * (1 + 0.05 * pulse(f)));
  };
  const me = face(root, 380, "left:350px;top:1510px");

  return (f) => {
    const t = f - AT.pair;
    // Starts in the middle, where the zoom left it.
    const settle = 1 - out(over(t, 0, 10));
    move(mo.el, (540 - X - SIZE / 2) * settle, 330 * settle, 1 + 0.5 * settle);
    const long = out(over(t, COMPARE.long, COMPARE.long + 9));
    set(mo.cover, { background: shine("#ffd23c", t), transform: `scaleX(${long})`, boxShadow: long ? `0 0 ${34 + 30 * pulse(f)}px #ffd23c` : "none" });
    move(longer, 0, 0, pop(t - COMPARE.long - 5));
    say(end, t - COMPARE.mo, f);

    // The lower half floods in with the second one.
    lower.style.transform = `scaleX(${out(over(t, COMPARE.short - 8, COMPARE.short))})`;
    move(wei.el, 0, 0, pop(t - COMPARE.short + 2));
    lines.forEach((l) => (l.style.transform = `scaleY(${inOut(over(t, COMPARE.lines, COMPARE.gap))})`));
    const short = t - COMPARE.gap;
    set(wei.cover, { background: shine("#b6ffd8", t), opacity: short >= 0 ? 1 : 0 });
    // Twice a second.
    gaps.forEach((g) => (g.style.opacity = short >= 0 && short % 15 < 9 ? 1 : 0));
    move(shorter, shake(short, 10), 0, pop(short));
    say(not, t - COMPARE.wei, f);

    me.feel(t < COMPARE.short ? { look: [0, -1] } : short < 0 ? { eyes: "shock" } : { look: [0, -1], mouth: "o" });
    move(me, 0, -14 * pulse(f), 1, 3 * Math.sin(f / 8));
  };
});

scene(AT.read, AT.wall, "var(--violet)", (root) => {
  const rays = make(`<div class="abs" style="left:-760px;top:-520px;width:2600px;height:2600px;background:repeating-conic-gradient(#6d3ff0 0 10deg, var(--violet) 10deg 20deg)"></div>`, root);
  const throwConfetti = confetti(root);
  const small = (char, pinyin, word, x, colour) => {
    const group = make(`<div class="abs" style="left:${x}px;top:110px;width:380px;height:520px"></div>`, root);
    drawn(group, char, 380, "left:0;top:0").cover.style.background = colour;
    make(`<div class="big abs" style="left:-60px;width:500px;top:378px;text-align:center;font-size:92px;color:${colour}"><span style="color:var(--cream);font-size:72px">${pinyin}</span><br>${word}</div>`, group);
    return group;
  };
  const both = [small("未", "wèi", "not yet", 110, "var(--mint)"), small("末", "mò", "the end", 590, "var(--sun)")];
  const read = make(`<div class="big abs" style="left:60px;top:905px;width:960px;text-align:center;white-space:nowrap;font-size:160px">You just read<br>Chinese.</div>`, root);
  const congrats = make(`<div class="big abs" style="left:0;width:1080px;top:690px;text-align:center;font-size:206px;color:var(--sun)">Congrats!</div>`, root);
  const me = face(root, 560, "left:260px;top:1290px");
  return (f) => {
    const t = f - AT.read;
    both.forEach((g) => move(g, 0, 0, 0.8 + 0.2 * pop(t + 2)));
    rays.style.transform = `rotate(${t * 0.9}deg)`;
    move(congrats, 0, 0, pop(t + 1, 11) * (1 + 0.03 * pulse(f)));
    move(read, 0, 0, pop(t - CONGRATS, 11));
    throwConfetti(t, 540, 780);
    me.feel({ eyes: "happy", mouth: "grin" });
    move(me, 0, 60 * (1 - pop(t + 1)) - 26 * pulse(f), 1, Math.sin(t / 5) * 5);
  };
});

// ---- the stakes, and the answer to them

scene(AT.wall, AT.game, "var(--ink)", (root) => {
  const tilt = make(`<div class="abs" style="left:-260px;top:-300px;width:1600px;height:2500px;transform:rotate(-8deg);display:flex;gap:26px"></div>`, root);
  const columns = Array.from({ length: 9 }, (_, c) =>
    make(`<div class="zh" style="width:170px;font-size:72px;line-height:112px;color:#f7f0e355;text-align:center;white-space:pre">${Array.from({ length: 46 }, (_, i) => wall[(c * 131 + i * 17) % wall.length]).join("\n")}</div>`, tilt),
  );
  make(`<div class="fill" style="background:radial-gradient(circle at 50% 46%, #15120ef2 22%, #15120e00 70%)"></div>`, root);
  const glow = make(`<div class="fill" style="background:radial-gradient(circle at 50% 44%, #ff7a1a 0, #e8452f 34%, #e8452f00 72%)"></div>`, root);
  // The number and its fire grow together.
  const hot = make(`<div class="fill" style="overflow:visible;transform-origin:540px 830px"></div>`, root);
  const fires = Array.from({ length: 13 }, (_, i) => {
    const size = 190 + chance(i) * 150;
    return { size, tall: 1.15 + chance(i + 40) * 0.75, el: make(`<div class="abs" style="left:${60 + i * 80 - size / 2}px;top:${935 + chance(i + 20) * 60 - size * 1.375}px;width:${size}px;height:${size * 1.375}px;transform-origin:50% 100%">${flame}</div>`, hot) };
  });
  const count = make(`<div class="big abs" style="left:0;width:1080px;top:660px;text-align:center;font-size:290px;font-variant-numeric:tabular-nums;paint-order:stroke fill"></div>`, hot);
  // The first few come with the first numbers, then more and more of them.
  const sparks = Array.from({ length: 60 }, (_, i) => ({ born: COUNT.done * Math.sqrt(i / 60), el: make(`<div class="abs" style="left:540px;top:900px;width:14px;height:14px;border-radius:50%"></div>`, root) }));
  const just = make(`<div class="big abs" style="left:0;width:1080px;top:510px;text-align:center;font-size:150px;paint-order:stroke fill">Just</div>`, root);
  const words = make(`<div class="big abs" style="left:0;width:1080px;top:970px;text-align:center;font-size:150px">words to go.</div>`, root);
  const wave = shockwave(root, "#fff3c4");
  const flash = make(`<div class="fill" style="background:#fff3c4"></div>`, root);

  return (f) => {
    const t = f - AT.wall;
    const length = AT.game - AT.wall;
    columns.forEach((c, i) => move(c, 0, (i % 2 ? -1 : 1) * (t * 30) - (i % 2 ? 300 : 1900)));
    count.textContent = Math.round(lerp(2, total, COUNT.climb(over(t, 0, COUNT.done)))).toLocaleString("en-US");

    const lit = t - COUNT.done;
    const heat = over(lit, 0, length - COUNT.done);
    const catches = pop(lit, 10); // the moment it goes up in flames
    const burst = over(t, length - 9, length) ** 2; // towards the viewer, as the flames sweep up
    const shiver = lit > 0 ? 3 + 9 * heat : 0;
    const warm = over(t, 0, COUNT.done) ** 1.3; // embers and small flames, before it catches
    set(glow, { opacity: lit < 0 ? 0.3 * warm : 0.35 + 0.5 * heat });
    move(hot, Math.sin(t * 2.7) * shiver, Math.cos(t * 3.4) * shiver, lit < 0 ? 0.64 + 0.3 * over(t, 0, COUNT.done) : 0.96 + 0.24 * (1 - out(over(lit, 0, 8))) + 0.12 * heat + 1.5 * burst);
    // The number is there: everything is hit at once.
    move(root, shake(lit, 30), shake(lit - 1, 18));
    wave(lit, 540, 830);
    set(flash, { opacity: lit < 0 ? 0 : 0.85 * (1 - over(lit, 0, 3)) });
    fires.forEach(({ el, tall }, i) => {
      const flicker = 1 + 0.16 * Math.sin(t * 1.3 + i * 2.1) + 0.1 * Math.sin(t * 2.3 + i);
      const width = lerp(0.5 * warm, 0.75 + 0.35 * heat, clamp(catches));
      const height = lerp(0.32 * warm, 0.8 + 0.6 * heat, catches) * tall * flicker;
      el.style.transform = `scale(${width}, ${height}) skewX(${6 * Math.sin(t * 0.9 + i)}deg)`;
    });
    set(count, { color: lit < 0 ? "var(--yellow)" : lit < 3 ? "#fff" : "#fff3c4", webkitTextStroke: `${lit < 0 ? 22 * warm : 22}px #7a1408` });
    // Small and low at first; they spread, climb and swell with the fire.
    const wide = lerp(620, 1100, warm);
    const high = lerp(420, 980, warm);
    const swell = lerp(0.75, 1.15, warm) + 1.25 * heat;
    sparks.forEach(({ born, el }, i) => {
      const age = t - born;
      const life = (Math.max(0, age) * (0.035 + 0.03 * chance(i))) % 1;
      set(el, { opacity: age < 0 ? 0 : 1 - life ** 2, background: ["#ffd23c", "#ff9a2e", "#fff3c4"][i % 3] });
      move(el, (chance(i + 70) - 0.5) * wide + 40 * Math.sin(t / 4 + i), -life * high, (0.5 + chance(i + 5) * 1.3) * swell);
    });
    just.style.webkitTextStroke = lit < 0 ? "0" : "16px #7a1408";
    move(just, 0, -(lit > 0 ? 60 * catches + 130 * heat : 0) - 700 * burst);
    move(words, 0, (lit > 0 ? 24 * catches + 50 * heat : 0) + 700 * burst);
  };
});

const NIGHT = "#150705";

// The light goes out, and "So we made it..." is left hanging in the dark until
// its last dot opens into the light. One camera for all of it, and no cuts.
scene(AT.game, AT.timed, NIGHT, (root) => {
  const layer = (parent) => make(`<div class="fill" style="overflow:visible;transform-origin:540px 800px"></div>`, parent);
  const rays = (parent, a, b) => make(`<div class="fill"><div class="abs" style="left:-760px;top:-140px;width:2600px;height:2600px;background:repeating-conic-gradient(${a} 0 10deg, ${b} 10deg 20deg)"></div></div>`, parent);
  const PANDA = "left:90px;top:830px;transform-origin:50% 100%";

  const lamp = make(`<div class="fill" style="background:radial-gradient(ellipse 60% 46% at 50% 100%, #8c2412 0, #8c241200 100%)"></div>`, root);
  const dark = layer(root);
  const asleep = face(dark, 900, PANDA);
  const embers = Array.from({ length: 26 }, (_, i) => make(`<div class="abs" style="left:${chance(i + 3) * 1080}px;top:1960px;width:${8 + (i % 4) * 4}px;height:${8 + (i % 4) * 4}px;border-radius:50%;background:${["#ff9a2e", "#ffd23c", "#e8452f"][i % 3]}"></div>`, root));

  // The dot's yellow goes ahead of the light.
  const glare = make(`<div class="fill" style="background:var(--sun)"></div>`, root);
  const light = make(`<div class="fill"></div>`, root);
  const hot = rays(light, "#f05c44", "var(--red)");
  const cool = rays(light, "#6d3ff0", "var(--violet)"); // with the shades
  const lit = layer(light);
  const me = face(lit, 900, PANDA);

  const type = layer(root);
  const lead = make(`<div class="abs" style="left:0;top:200px;width:1080px;height:400px;transform-origin:50% 0"></div>`, type);
  const [soWe, madeIt] = ["So we", `made it${"<span style=\"display:inline-block;color:var(--sun);transform-origin:50% 78%\">.</span>".repeat(3)}`].map((html, i) =>
    make(`<div class="big abs" style="left:0;top:${i * 196}px;width:1080px;text-align:center;white-space:nowrap;font-size:208px">${html}</div>`, lead),
  );
  const dots = [...madeIt.children];
  // Like the title of an old arcade game: thick, yellow and bouncing.
  const depth = Array.from({ length: 9 }, (_, i) => `0 ${2 * i + 2}px 0 #7a1408`).join(",");
  const line = make(`<div class="big abs" style="left:0;top:452px;width:1080px;text-align:center;white-space:pre;font-size:268px;color:var(--sun);text-shadow:${depth}">${[..."a game!"].map((c) => `<span style="display:inline-block">${c}</span>`).join("")}</div>`, type);
  const letters = [...line.children];
  const gleam = glint(type, 640, 1190, 230);

  return (f) => {
    const t = f - AT.game;
    const on = t - JOKE.line;
    const worn = t - JOKE.shades;
    const [first, second] = JOKE.lead;
    const tense = over(t, second, JOKE.opens);
    // From the dark to the light: everything below follows this.
    const turn = inOut(over(t, JOKE.opens - 2, JOKE.line + 6));

    // Closer with every word, and back out as the light opens.
    const near = 0.06 * out(over(t - first, 0, 12)) + 0.06 * out(over(t - second, 0, 12)) + 0.08 * inOut(tense);
    const camera = 1 + near * (1 - turn) + 0.05 * bump(on) + 0.05 * bump(worn);
    const jolt = shake(t - first, 9) + shake(t - second, 14);
    [dark, lit, type].forEach((l) => move(l, jolt, 0, camera));

    // ---- in the dark
    const night = over(t, SWEEP.after - 2, first + 8) * (1 - turn);
    set(lamp, { opacity: night * (0.45 + 0.55 * tense + 0.08 * Math.sin(t * 0.9)) });
    embers.forEach((e, i) => {
      const life = (t * (0.012 + 0.014 * chance(i + 50)) + chance(i + 60)) % 1;
      set(e, { opacity: (1 - life) * night });
      move(e, 50 * Math.sin(t / 7 + i), -life * 1300);
    });
    set(asleep, { opacity: over(t, SWEEP.after - 1, SWEEP.after + 4) });
    asleep.feel({ dark: true, eyes: t < SWEEP.after + 3 || (t > 33 && t < 36) ? "flat" : "open", mouth: "flat", look: t < JOKE.dots[0] ? [0, -1] : [[-1, 0], [1, 0], [0, -1]][dots.filter((_, i) => t >= JOKE.dots[i]).length - 1] });

    // ---- the words, which make room for the big one
    [soWe, madeIt].forEach((el, i) => move(el, 0, 0, slam(t - JOKE.lead[i])));
    dots.forEach((d, i) => (d.style.transform = `scale(${pop(t - JOKE.dots[i], 8)})`));
    move(lead, 0, -100 * turn, 1 - 0.3 * turn);

    // ---- the last dot opens
    const { left, width, top, height } = dots[2].getBoundingClientRect();
    const open = (p) => `circle(${p <= 0 ? 0 : 20 * 110 ** p}px at ${left + width / 2}px ${top + height * 0.78}px)`;
    set(glare, { clipPath: open(over(t, JOKE.opens, JOKE.line + 2)) });
    set(light, { clipPath: open(over(t, JOKE.opens + 1.5, JOKE.line + 3.5)) });
    set(cool, { visibility: worn >= 0 ? "" : "hidden", clipPath: `circle(${2100 * inOut(over(worn, -2, 8))}px at 540px 1270px)` });
    [hot, cool].forEach((r) => (r.firstElementChild.style.transform = `rotate(${t * 1.6}deg)`));

    move(line, 0, 0, pop(on + 1, 13));
    letters.forEach((l, i) => (l.style.transform = `translateY(${-26 * pulse(on - i * 1.2) * over(on, 12, 18)}px) rotate(${(i % 2 ? 1 : -1) * 3}deg)`));

    // ---- the panda: up for joy, and as it lands its head tips down and its
    // ears slide onto its eyes
    const jump = Math.sin(Math.PI * over(on, 1, 12)) * 120;
    const squash = (worn < 0 ? spring(on - 12, 0.03) : spring(worn, 0.07));
    const ears = earsDown(worn);
    me.style.transform = `translateY(${-jump}px) scale(${1 + squash}, ${1 - squash})`;
    me.feel({ ...ears, eyes: ears.drop < 0.4 ? "shock" : "open", mouth: worn >= 0 ? "grin" : "o" });
    gleam(worn);
  };
});

// Flames in one colour after another sweep up over the cut, and the last of them
// is the dark.
scene(AT.game - SWEEP.before, AT.game + SWEEP.after, "none", (root) => {
  const GAP = 3.5; // between two of them
  const waves = ["var(--red)", "#ff8a1f", "var(--sun)", NIGHT].map((colour, w) => {
    const el = make(`<div class="abs" style="left:0;top:0;width:1080px;height:2700px;background:${colour}"></div>`, root);
    const tips = Array.from({ length: 7 }, (_, i) => {
      const tall = 300 + chance(i * 3 + w * 11) * 380;
      return make(`<div class="abs" style="left:${i * 180 - 140 + 50 * chance(i + w * 7)}px;top:${2 - tall}px;width:300px;height:${tall}px;transform-origin:50% 100%">${flameTip(colour)}</div>`, el);
    });
    return { el, tips };
  });
  return (f) => {
    const t = f - AT.game + SWEEP.before;
    waves.forEach(({ el, tips }, w) => {
      move(el, 0, lerp(2650, -20, over(t - w * GAP, 0, SWEEP.before - 1) ** 1.2));
      tips.forEach((tip, i) => (tip.style.transform = `scaleY(${1 + 0.2 * Math.sin(t * 1.4 + i * 2 + w)}) skewX(${8 * Math.sin(t * 0.9 + i + w)}deg)`));
    });
  };
});

// ---- the app

const SCALE = 900 / 390;
const TOP = 420;
let side = 1;

// A shot of the app: a caption, the recording, a paw that does the tapping and
// a panda looking over the edge. It whips in from alternate sides. `zoom` gives
// a scale and the point of the recording to go towards.
function shot(from, to, colour, clip, { caption, moods = () => ({}), extra = () => () => {}, zoom = () => [1, 0, 0], inside } = {}) {
  const dir = (side = -side);
  scene(from, to, colour, (root) => {
    const world = make(`<div class="fill" style="overflow:visible"></div>`, root);
    const me = face(world, 300, "left:712px;top:196px");
    const phone = make(`<div class="phone"></div>`, world);
    const drawInside = inside?.(phone);
    const img = inside ? null : make(`<img alt="">`, phone);
    const captions = (typeof caption === "string" ? [[0, caption]] : caption).map(([at, html]) => ({ at, el: make(`<div class="caption big"><div>${html}</div></div>`, world) }));
    const drawExtra = extra(world);
    const ripples = make(`<div class="abs" style="width:200px;height:200px;left:-100px;top:-100px;border-radius:50%;border:16px solid var(--cream)"></div>`, world);
    const arm = make(`<div class="abs" style="width:170px;left:0;top:0;transform-origin:50% 10%">${paw}</div>`, world);
    const taps = (clips[clip]?.taps ?? []).map((t) => ({ ...t, x: 90 + t.x * SCALE, y: TOP + t.y * SCALE }));
    if (!taps.length) arm.style.display = "none";

    return async (f) => {
      const t = f - from;
      const enter = 1 - out(over(t, -1, 6));
      const [scale, ox, oy] = zoom(t);
      set(world, { transform: `translateX(${enter * 900 * dir}px) rotate(${enter * 5 * dir}deg)`, filter: enter > 0.08 ? "url(#whip)" : "none" });
      if (enter > 0.08) document.getElementById("whipBlur").setAttribute("stdDeviation", `${enter * 60} 0`);

      if (img) {
        img.src = `/clips/${clip}/${clamp(t + 1, 1, clips[clip].frames)}.jpg`;
        await img.decode();
        set(img, { transformOrigin: `${ox}px ${oy}px`, transform: `scale(${scale})` });
      }
      drawInside?.(t);
      captions.forEach(({ at, el }, i) => {
        const on = t >= at && t < (captions[i + 1]?.at ?? Infinity);
        set(el, { opacity: on ? 1 : 0, transform: `scale(${at === 0 ? 1 : 0.6 + 0.4 * pop(t - at, 9)})`, transformOrigin: "0 60%" });
      });

      const done = taps.filter((x) => x.frame <= t);
      const last = done.at(-1);
      const next = taps[done.length] ?? last;
      if (next) {
        const start = last ?? { frame: next.frame - 12, x: next.x + 160, y: 2050 };
        // Rests a moment, then goes, arriving on the frame of the tap.
        const p = next === last ? 0 : inOut(over(t, lerp(start.frame, next.frame, 0.25), next.frame));
        const press = last ? Math.max(0, 1 - (t - last.frame) / 4) : 0;
        const leave = next === last ? inOut(over(t - last.frame, 4, 13)) * 1500 : 0;
        move(arm, lerp(start.x, next.x, p) - 40, lerp(start.y, next.y, p) - 6 - Math.sin(Math.PI * p) * 40 + leave, 1 - 0.14 * press, -9);
      }
      const since = last ? t - last.frame : 99;
      set(ripples, { opacity: since < 9 ? 1 - since / 9 : 0, borderColor: last?.right === false ? "var(--red)" : "var(--cream)", transform: `translate(${last?.x ?? 0}px, ${last?.y ?? 0}px) scale(${0.5 + since * 0.17})` });

      me.feel({ look: [-0.6, 1], ...moods(t, last, since) });
      move(me, 0, -34 * pulse(f) + (last?.right === false && since < 14 ? shake(since, 20) : 0), 1, 7);
      drawExtra(t, last, since);
    };
  });
}

const good = (t, last, since) => (last && since < 12 ? { eyes: "happy", mouth: "grin" } : {});

shot(AT.timed, AT.lookalikes, "var(--green)", "timed", {
  caption: [[0, "Catch<br>the word."], [90, "Ouch."], [101, "Last life."], [120, "Phew."], [142, "Faster."], [158, "FASTER."]],
  moods: (t, last, since) => (last?.right === false && since < 8 ? { eyes: "shock", mouth: "o" } : t > 150 ? { eyes: "shock", mouth: "grin" } : good(t, last, since)),
  // The score, on a sticker.
  extra(world) {
    const el = make(`<div class="big abs" style="left:28px;top:640px;width:250px;height:250px;border-radius:50%;background:var(--yellow);color:var(--ink);display:flex;align-items:center;justify-content:center;font-size:150px;font-variant-numeric:tabular-nums"></div>`, world);
    const { notes, taps } = clips.timed;
    return (t, last, since) => {
      const n = notes.filter((x) => x.frame <= t).at(-1);
      const right = n && taps.find((x) => x.frame === n.frame).right;
      el.textContent = n ? n.score + (right ? 1 : 0) : notes[0].score;
      set(el, { transform: `rotate(-9deg) scale(${1 + 0.3 * Math.max(0, 1 - since / 6)})` });
    };
  },
});

shot(AT.lookalikes, AT.board, "var(--yellow)", "lookalikes", { caption: "Spot<br>the twin.", moods: good });
shot(AT.board, AT.flashcard, "var(--pink)", "board", {
  caption: "Pass your<br>friends.",
  moods: (t) => ({ ...earsDown(t - 40), ...(t >= 40 ? { mouth: "grin" } : {}) }),
  zoom: (t) => [1 + 0.05 * inOut(over(t, 6, 40)), 450, 900],
});
shot(AT.flashcard, AT.lesson, "var(--blue)", "flashcard", { caption: "Smart<br>flashcards.", moods: good });
shot(AT.lesson, AT.breakdown, "var(--green)", "lesson", { caption: "Five-word<br>lessons.", moods: good });
shot(AT.breakdown, AT.story, "var(--yellow)", "breakdown", {
  caption: [[0, "Electric<br>brain?"], [28, "Computer!"]],
  moods: (t) => (t > 28 ? { eyes: "shock", mouth: "grin" } : {}),
  zoom: (t) => [1 + 0.4 * inOut(over(t, 12, 32)), 0, 1000],
});
shot(AT.story, AT.listen, "var(--red)", "story", { caption: `${stories.toLocaleString("en-US")}<br>stories.`, moods: good });
shot(AT.listen, AT.feed, "var(--blue)", "listen", {
  caption: "Read<br>along.",
  moods: () => ({ eyes: "happy" }),
  zoom: (t) => [1 + 0.2 * inOut(over(t, 4, 40)), 60, 1000],
});

// Drawn, so nobody's video is used.
shot(AT.feed, AT.streak, "var(--pink)", null, {
  caption: "Shorts,<br>but smart.",
  moods: () => ({ eyes: "happy", mouth: "grin" }),
  inside(phone) {
    const strip = (words) => `<div class="zh" style="margin:26px;padding:34px;border:3px solid #3a332c;border-radius:36px;background:#1a1714;display:flex;justify-content:center;gap:14px;font-size:84px;line-height:1.15;color:#f2ede4">${words.map((w) => `<span style="padding:2px 12px;border-radius:12px">${w}</span>`).join("")}</div>`;
    const video = (y, colour, words) =>
      make(`<div class="abs" style="left:0;top:${y}px;width:900px;height:1523px"><div class="abs" style="left:26px;right:26px;top:26px;height:1190px;border-radius:36px;background:${colour};overflow:hidden"></div><div class="abs" style="left:0;right:0;top:1216px">${strip(words)}</div></div>`, phone);
    const one = video(0, "linear-gradient(#bfe3b4, #5f9f63)", ["我", "喜欢", "吃", "竹子"]);
    const two = video(1523, "linear-gradient(#ffcf87, #e5703a)", ["再来", "一碗", "面"]);
    const star = face(one.firstElementChild, 720, "left:64px;top:300px");
    make(`<div class="abs" style="left:560px;top:640px;width:54px;height:620px;border-radius:20px;transform:rotate(38deg);background:repeating-linear-gradient(#4d8b3a 0 120px, #2f6325 120px 132px)"></div>`, one.firstElementChild);
    const bowl = make(`<svg viewBox="0 0 400 560" class="abs" style="left:60px;top:80px;width:730px;overflow:visible"><g stroke="#fff8" stroke-width="13" fill="none" stroke-linecap="round"><path d="M130 190 q-28 -44 0 -84 t0 -84"/><path d="M200 180 q-28 -44 0 -84 t0 -84"/><path d="M270 190 q-28 -44 0 -84 t0 -84"/></g><ellipse cx="200" cy="300" rx="172" ry="52" fill="#8c2a16"/><g fill="none" stroke="#ffe3a1" stroke-width="13" stroke-linecap="round"><path d="M70 300 q40 -44 84 0 t84 0 t84 0"/><path d="M92 322 q40 -34 74 0 t74 0 t70 0"/><path d="M104 280 q34 -30 66 0 t66 0 t60 0"/></g><circle cx="265" cy="292" r="30" fill="#fff"/><circle cx="265" cy="292" r="15" fill="#f5a524"/><path d="M22 302 H378 Q368 470 262 494 H138 Q32 470 22 302Z" fill="#f7f0e3"/><path d="M48 366 H352" stroke="#e8452f" stroke-width="15"/><path d="M250 330 L392 96 M282 336 L418 120" stroke="#5b2c17" stroke-width="13" stroke-linecap="round"/></svg>`, two.firstElementChild);
    return (t) => {
      const up = -1523 * inOut(over(t, 28, 36));
      [one, two].forEach((v) => (v.style.transform = `translateY(${up}px)`));
      star.feel({ eyes: "happy", mouth: t % 6 < 3 ? "grin" : "flat" });
      move(star, 0, 0, 1, Math.sin(t / 2.5) * 5);
      move(bowl, 0, 0, 1 + 0.03 * Math.sin(t / 2));
      [one, two].forEach((v, i) =>
        v.querySelectorAll("span").forEach((s, j) => {
          const on = Math.floor((t - 2 - i * 32) / 6.5) === j;
          set(s, { background: on ? "#9bb89a" : "transparent", color: on ? "#0f0d0a" : "#f2ede4" });
        }),
      );
    };
  },
});

// ---- what a month of it looks like

scene(AT.streak, AT.growth, "var(--ink)", (root) => {
  const fire = make(`<div class="abs" style="left:240px;top:420px;width:600px;height:825px;transform-origin:50% 100%">${flame}</div>`, root);
  const day = make(`<div class="big abs" style="left:0;width:1080px;top:1310px;text-align:center;font-size:270px;font-variant-numeric:tabular-nums"></div>`, root);
  return (f) => {
    const t = f - AT.streak;
    const p = over(t, 1, 32);
    const n = Math.round(lerp(1, 30, p ** 1.6));
    day.textContent = `Day ${n}`;
    const flick = 1 + 0.05 * Math.sin(f * 1.9);
    fire.style.transform = `scale(${lerp(0.22, 1.15, p) / flick}, ${lerp(0.22, 1.15, p) * flick})`;
    move(day, shake(t - 32, 14), 0, 1 + 0.12 * Math.max(0, 1 - Math.abs(t - 33) / 6));
  };
});

// The camera and the paw go along with the day being read, under a count of the
// words learned. When that passes the other line, everything changes colour.
const month = (t) => clips.growth.notes[clamp(t, 0, clips.growth.notes.length - 1)];
const passed = clips.growth.notes.findIndex((n) => n.learned > n.newWords);
const follow = (t) => {
  const { x, y } = month(t);
  // The low centre lifts the chart, so the paw below it is in the picture.
  return [1 + 0.4 * inOut(over(t, 2, 22)), x * SCALE, (y + 96) * SCALE + 380];
};

shot(AT.growth, AT.yourTurn, "var(--green)", "growth", {
  caption: "Watch it<br>add up.",
  moods: (t) => (t >= MONTH.done ? { eyes: "happy", mouth: "grin" } : t >= passed ? { eyes: "shock", mouth: "grin" } : {}),
  zoom: follow,
  extra(world) {
    const rays = (a, b) => {
      const back = make(`<div class="fill"><div class="abs" style="left:-760px;top:-520px;width:2600px;height:2600px;background:repeating-conic-gradient(${a} 0 10deg, ${b} 10deg 20deg)"></div></div>`, world.parentElement);
      world.before(back);
      return back;
    };
    const backs = [rays("#8ad098", "var(--green)"), rays("#ffc21f", "var(--sun)")];
    const shade = make(`<div class="abs" style="left:90px;top:420px;width:900px;height:730px;border-radius:54px 54px 0 0;background:linear-gradient(#0f0d0a 86%, #0f0d0a00)"></div>`, world);
    const throwConfetti = confetti(world);
    const count = make(`<div class="abs" style="left:90px;top:470px;width:900px;height:600px;text-align:center"><div class="big" style="font-size:430px;line-height:1;font-variant-numeric:tabular-nums"></div><div class="big" style="font-size:104px;color:var(--cream)">words learned</div></div>`, world);
    const flash = make(`<div class="abs" style="left:-150px;top:-150px;width:300px;height:300px;border-radius:50%;border:26px solid var(--cream)"></div>`, world);
    const arm = make(`<div class="abs" style="width:170px;left:0;top:0;transform-origin:50% 10%">${paw}</div>`, world);
    return (t) => {
      const { x, y, learned } = month(t);
      const [scale, ox, oy] = follow(t);
      const on = (px, py) => [90 + (px * SCALE - ox) * scale + ox, TOP + (py * SCALE - oy) * scale + oy];
      const [dotX, dotY] = on(x, y + 36);
      const since = t - passed;
      const won = t - MONTH.done;

      backs.forEach((back) => (back.firstElementChild.style.transform = `rotate(${t * (since < 0 ? 0.8 : 1.6)}deg)`));
      backs[1].style.clipPath = `circle(${since < 0 ? 0 : out(over(since, -1, 11)) * 2000}px at ${dotX}px ${dotY}px)`;

      const seen = pop(t - 9, 12);
      set(shade, { opacity: inOut(over(t, 1, 11)) });
      const [number, label] = count.children;
      number.textContent = learned;
      const colour = since >= 0 ? "--sun" : ["--mint", "--blue", "--pink", "--mint"][Math.floor(t / BEAT) % 4];
      set(number, { color: won >= 0 && won < 3 ? "#fff" : `var(${colour})` });
      // Grows with the count, and jumps on the beat, the crossing and the end.
      const size = 0.5 + 0.38 * over(t, 0, MONTH.done) + 0.12 * pop(won, 12) + 0.07 * pulse(t) + (since >= 0 ? 0.16 * (1 - out(over(since, 0, 9))) : 0);
      move(number, shake(since, 16) + shake(won, 22), 60 * (1 - seen), size * seen, -5 * Math.sin(t / 9) * (won < 0 ? 1 : 0.4));
      move(label, 0, -30 * (1 - size), (0.8 + 0.2 * pop(won, 12)) * seen);

      const ring = won >= 0 ? won : since;
      set(flash, { opacity: ring >= 0 && ring < 12 ? 1 - ring / 12 : 0 });
      move(flash, dotX, dotY, 0.3 + ring * 0.22);
      throwConfetti(won, 540, 720);

      const come = out(over(t, 0, 8));
      const leave = inOut(over(won, 4, 14));
      const [pawX, pawY] = on(x, y + 96);
      move(arm, pawX - 85, pawY + 62 + 700 * (1 - come + leave), 1, -5);
    };
  },
});

// ---- your turn

scene(AT.yourTurn, LENGTH, "var(--red)", (root) => {
  const text = make(`<div class="big abs" style="left:0;width:1080px;top:150px;text-align:center;font-size:250px">Your<br>turn.</div>`, root);
  const me = face(root, 640, "left:220px;top:660px");
  const gleam = glint(root, 611, 916, 164);
  const card = make(
    `<div class="abs" style="left:110px;top:1240px;width:860px;padding:52px 40px 56px;border-radius:56px;background:var(--cream);color:var(--ink);text-align:center"><div class="big" style="font-size:112px">Log in as Demo</div><div style="margin-top:26px;font:600 58px Inter">password: <b style="font-weight:800;color:var(--red)">demo</b></div></div>`,
    root,
  );
  const link = make(`<div class="abs" style="left:0;width:1080px;top:1660px;text-align:center;font:700 62px Inter;letter-spacing:-0.02em">timolung.github.io/chinese</div>`, root);
  // The first picture again, so the end runs into the start.
  const next = make(`<div class="fill" style="background:var(--cream)"></div>`, root);
  const p = puzzle(next);
  return (f) => {
    const t = f - AT.yourTurn;
    move(text, 0, 0, pop(t, 11));
    move(card, 0, lerp(900, 0, out(over(t, 12, 22))), 1 + 0.02 * pulse(f, 30));
    set(link, { opacity: over(t, 24, 30) });
    const worn = t - BYE.shades;
    // Into the wink and out of it as the head goes down for the shades.
    const wink = over(t, BYE.wink - 3, BYE.wink) * (1 - over(worn, -5, -1));
    const eyes = wink > 0.5 ? "wink" : t > 28 && t < 32 ? "flat" : "open";
    me.feel({ ...earsDown(worn), eyes, mouth: t >= BYE.wink ? "grin" : "smile" });
    move(me, 0, lerp(500, 0, pop(t - 4)) - 12 * pulse(f, 30), 1 + 0.05 * bump(worn), 7 * wink);
    gleam(worn);
    drawPuzzle(p, 0);
    const slide = out(over(f, AT.again, AT.again + 16));
    move(next, 0, 1920 * (1 - slide));
  };
});

window.reel = {
  length: LENGTH,
  async render(f) {
    for (const s of scenes) {
      const on = f >= s.from && f < s.to;
      s.root.style.display = on ? "block" : "none";
      if (on) await s.draw(f);
    }
  },
  ready: document.fonts
    .load('900 100px "Fraunces"')
    .then(() => Promise.all([document.fonts.load('700 40px "Inter"'), document.fonts.ready]))
    .then(() => true),
};
