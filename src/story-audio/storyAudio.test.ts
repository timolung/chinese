import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCharClock } from "./charClock.ts";
import { toPieces } from "./pieces.ts";
import { createPlayer, type PlayerState, type Voice } from "./player.ts";

const texts = (...p: string[]) => toPieces(p).map((x) => x.text);

describe("toPieces", () => {
  it("keeps closing quotes with their sentence", () => {
    expect(texts("他说：“好！”我们走了。")).toEqual(["他说：“好！”", "我们走了。"]);
  });
  it("tells opening from closing straight quotes", () => {
    expect(texts('他说："好。"她笑了。"走吧！"')).toEqual(['他说："好。"', "她笑了。", '"走吧！"']);
  });
  it("handles ellipses, missing final punctuation and stray marks", () => {
    expect(texts("他想……算了", "……", "—！你好。")).toEqual(["他想……", "算了", "—！你好。"]);
  });
  it("splits long sentences at commas and loses nothing", () => {
    const long = "他走了很远的路，".repeat(30) + "累了。";
    const pieces = toPieces([long]);
    expect(pieces.length).toBeGreaterThan(2);
    expect(pieces.every((p) => p.text.length <= 80)).toBe(true);
    expect(pieces.map((p) => p.text).join("")).toBe(long);
    for (const p of pieces) expect(long.slice(p.start, p.end)).toBe(p.text);
  });
  it("leaves a long sentence with no commas whole", () => {
    expect(texts("好".repeat(120) + "。")).toHaveLength(1);
  });
});

describe("with a clock", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("moves through characters at a steady pace, skipping punctuation", () => {
    const seen: number[] = [];
    createCharClock((i) => seen.push(i)).start("你好，我走。", 1);
    vi.advanceTimersByTime(5000);
    expect(seen).toEqual([0, 1, 3, 4]);
  });

  it("follows the voice's word reports and waits for the next one", () => {
    let at = -1;
    const clock = createCharClock((i) => (at = i));
    clock.start("我们一起去公园玩吧", 1);
    vi.advanceTimersByTime(900);
    clock.word(5, 2);
    vi.advanceTimersByTime(0);
    expect(at).toBe(5);
    vi.advanceTimersByTime(5000);
    expect(at).toBe(6);
    clock.word(7, 1);
    vi.advanceTimersByTime(0);
    expect(at).toBe(7);
  });

  it("ignores a voice that reports every word at once", async () => {
    vi.resetModules(); // the voice is remembered
    const fresh = await import("./charClock.ts");
    const seen: number[] = [];
    const clock = fresh.createCharClock((i) => seen.push(i));
    clock.start("一二三四五六七八", 1);
    vi.advanceTimersByTime(50);
    for (let i = 0; i < 8; i++) clock.word(i, 1);
    vi.advanceTimersByTime(600);
    expect(seen.at(-1)).toBe(2);
    vi.advanceTimersByTime(5000);
    expect(seen.at(-1)).toBe(7);
  });

  it("learns a slower voice's pace", () => {
    const text = "一二三四五六七八九十";
    const timeToLast = () => {
      let done = 0;
      const t0 = Date.now();
      const clock = createCharClock((i) => i === 9 && (done = Date.now() - t0));
      clock.start(text, 1);
      vi.advanceTimersByTime(5000);
      clock.finish();
      return done;
    };
    const first = timeToLast();
    expect(timeToLast()).toBeGreaterThan(first * 1.3);
  });

  function setup() {
    const said: string[] = [];
    let last: Parameters<Voice["speak"]>[1] | undefined;
    let state!: PlayerState;
    const voice: Voice = {
      speak(text, opts) {
        said.push(text);
        last = opts;
      },
      // Browsers report cancelled speech as ended.
      stop: () => last?.onEnd(),
    };
    const onFinish = vi.fn();
    const player = createPlayer(toPieces(["一。二。三。四。"]), voice, 1, (s) => (state = s), onFinish);
    const finishPiece = () => {
      const o = last!;
      o.onStart();
      o.onEnd();
    };
    return { said, player, onFinish, finishPiece, get: () => state, opts: () => last! };
  }

  it("reads everything once, then resets", () => {
    const t = setup();
    t.player.play();
    expect(t.opts().queued).toBe(false);
    for (let i = 0; i < 4; i++) t.finishPiece();
    expect(t.said).toEqual(["一。", "二。", "三。", "四。"]);
    expect(t.opts().queued).toBe(true);
    expect(t.get()).toMatchObject({ open: false, playing: false, index: 0 });
  });

  it("reports reaching the end, but not being closed", () => {
    const t = setup();
    t.player.play();
    t.finishPiece();
    t.player.close();
    expect(t.onFinish).not.toHaveBeenCalled();
    t.player.play();
    for (let i = 0; i < 4; i++) t.finishPiece();
    expect(t.onFinish).toHaveBeenCalledTimes(1);
  });

  it("resumes from the start of the paused sentence", () => {
    const t = setup();
    t.player.play();
    t.finishPiece();
    t.opts().onStart();
    t.player.pause();
    expect(t.get()).toMatchObject({ open: true, playing: false, index: 1 });
    t.player.play();
    expect(t.said).toEqual(["一。", "二。", "二。"]);
  });

  it("ignores speech cut short by quick skips", () => {
    const t = setup();
    t.player.play();
    const old = t.opts();
    old.onStart();
    t.player.skip(1);
    t.player.skip(1);
    t.player.skip(1);
    old.onEnd();
    expect(t.get()).toMatchObject({ playing: true, index: 3 });
    t.player.skip(1);
    expect(t.get().index).toBe(3);
  });

  it("starts part-way and applies a new speed to the current sentence", () => {
    const t = setup();
    t.player.play(2);
    t.player.setSpeed(0.6);
    expect(t.said).toEqual(["三。", "三。"]);
    expect(t.opts().speed).toBe(0.6);
  });

  it("pauses instead of racing ahead when the browser refuses to speak", () => {
    const t = setup();
    t.player.play();
    t.opts().onEnd();
    expect(t.said).toEqual(["一。"]);
    expect(t.get().playing).toBe(false);
  });
});
