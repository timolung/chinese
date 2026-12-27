import { afterEach, beforeEach, expect, it, vi } from "vitest";

const context = { currentTime: 0, state: "running", resume: () => Promise.resolve() };

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("AudioContext", function () {
    return context;
  });
});
afterEach(() => vi.unstubAllGlobals());

it.each([
  [1.5, 1],
  [NaN, 0],
])("with the audio clock at %s, a sound plays %i times", async (currentTime, times) => {
  context.currentTime = currentTime;
  const { runningAudio, withAudio } = await import("./audio.ts");
  const sound = vi.fn();
  withAudio(sound);
  await Promise.resolve();
  expect(sound).toHaveBeenCalledTimes(times);
  expect(runningAudio()).toBe(times ? context : null);
});
