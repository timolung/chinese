// Runs in the app before its own code. Time only passes when told to, so every
// frame can be captured exactly, and nothing leaves the page: the backend, the
// leaderboard and the voice are stand-ins. `REEL` is filled in by record.mjs.

(() => {
  const real = {
    raf: requestAnimationFrame.bind(window),
    setTimeout: setTimeout.bind(window),
    setInterval: setInterval.bind(window),
    clearInterval: clearInterval.bind(window),
    now: performance.now.bind(performance),
    fetch: fetch.bind(window),
    pause: Animation.prototype.pause,
    play: Animation.prototype.play,
  };

  let t = 0;
  let last = 0;
  const base = Date.now();
  const timers = new Map();
  const frames = new Map();
  const add = (fn, ms, args, every) => {
    timers.set(++last, { at: t + Math.max(0, Number(ms) || 0), run: () => fn(...args), every });
    return last;
  };
  window.setTimeout = (fn, ms, ...args) => add(fn, ms, args);
  window.setInterval = (fn, ms, ...args) => add(fn, ms, args, Math.max(1, ms));
  window.clearTimeout = window.clearInterval = (id) => void timers.delete(id);
  window.requestAnimationFrame = (fn) => (frames.set(++last, fn), last);
  window.cancelAnimationFrame = (id) => void frames.delete(id);
  performance.now = () => t;
  const RealDate = Date;
  window.Date = class extends RealDate {
    constructor(...args) {
      if (args.length) super(...args);
      else super(base + t);
    }
    static now() {
      return base + t;
    }
  };

  function advance(ms) {
    const end = t + ms;
    for (;;) {
      let due = null;
      for (const [id, timer] of timers) if (timer.at <= end && (!due || timer.at < due.at)) due = { id, ...timer };
      if (!due) break;
      t = Math.max(t, due.at);
      if (due.every) timers.get(due.id).at = t + due.every;
      else timers.delete(due.id);
      due.run();
    }
    t = end;
    const run = [...frames.values()];
    frames.clear();
    for (const fn of run) fn(t);
  }

  // Until frozen, time runs as usual, for loading.
  let seen = real.now();
  const live = real.setInterval(() => {
    const now = real.now();
    advance(now - seen);
    seen = now;
  }, 5);

  let frozen = false;
  const held = new WeakSet(); // paused by the app itself
  const mine = new WeakSet();
  Animation.prototype.pause = function () {
    held.add(this);
    real.pause.call(this);
  };
  Animation.prototype.play = function () {
    held.delete(this);
    if (!frozen) real.play.call(this);
  };
  const settle = () => new Promise((done) => real.raf(() => real.setTimeout(done, 0)));

  window.reel = {
    freeze() {
      frozen = true;
      real.clearInterval(live);
    },
    async tick(ms) {
      for (const a of document.getAnimations()) {
        if (held.has(a)) continue;
        if (!mine.has(a)) {
          mine.add(a);
          real.pause.call(a);
        }
        const next = Number(a.currentTime ?? 0) + ms;
        if (next >= a.effect.getComputedTiming().endTime) a.finish();
        else a.currentTime = next;
      }
      // In steps, as the word in Timed takes a long frame for the app being asleep.
      for (let left = ms; left > 0; left -= 50) advance(Math.min(50, left));
      await settle();
      // The ones that just began would run in real time until the next tick.
      for (const a of document.getAnimations()) {
        if (held.has(a) || mine.has(a)) continue;
        mine.add(a);
        real.pause.call(a);
        a.currentTime = 0;
      }
    },
  };

  const reply = (body) => Promise.resolve(new Response(JSON.stringify(body)));
  window.fetch = (url, options) => {
    const to = String(url?.url ?? url);
    if (to.includes("leaderboard.invalid"))
      return options?.method === "POST"
        ? reply({ ok: true, data: { status: "listed", name: REEL.name } })
        : reply({ ok: true, data: REEL.members });
    if (to.includes("backend.invalid"))
      return reply({ ok: true, data: JSON.parse(options.body).action === "read" ? REEL.progress : {} });
    if (new URL(to, location.href).origin !== location.origin) return Promise.reject(new Error(`blocked: ${to}`));
    return real.fetch(url, options);
  };

  // A silent voice that speaks at an even pace.
  window.SpeechSynthesisUtterance = class {
    constructor(text) {
      Object.assign(this, { text, rate: 1 });
    }
    addEventListener(type, fn) {
      this[`on${type}`] = fn;
    }
  };
  let speaking = [];
  Object.defineProperty(window, "speechSynthesis", {
    value: {
      getVoices: () => [{ lang: "zh-CN", name: "reel" }],
      addEventListener() {},
      cancel() {
        speaking.forEach(clearTimeout);
        speaking = [];
      },
      speak(u) {
        const pace = 200 / u.rate;
        speaking = [setTimeout(() => u.onstart?.(), 0)];
        [...u.text].forEach((_, i) =>
          speaking.push(setTimeout(() => u.onboundary?.({ name: "word", charIndex: i, charLength: 1 }), i * pace)),
        );
        speaking.push(setTimeout(() => u.onend?.(), u.text.length * pace));
      },
    },
  });

  // The same games every time.
  let seed = REEL.seed;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };

  localStorage.clear();
  for (const [key, value] of Object.entries(REEL.storage))
    localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
})();
