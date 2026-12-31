import { describe, expect, it } from "vitest";
import basics from "../../data/grammar-basics.json";
import notes from "../../data/grammar-notes.json";
import { patternIn } from "./patterns.ts";

const say = (words: string, en = "") => {
  const tok = words.split(" ").filter((w) => /\p{Script=Han}/u.test(w));
  const p = patternIn({ zh: words.replaceAll(" ", ""), tok, en });
  return p && `${p.zh} = ${p.en}`;
};

describe("patternIn", () => {
  it("says what the words mean together", () => {
    expect(say("他 很 好奇 ， 什么 都 想 知道 。")).toBe("什么都 = everything, anything");
    expect(say("冰箱 里 什么 也 没有 了 。")).toBe("什么也…没 = nothing, not anything");
    expect(say("我 一 个 香蕉 也 不 要 。")).toBe("一…也不 = not a single one, not at all");
    expect(say("连 孩子 都 懂 这个 道理 。")).toBe("连…都 = even");
  });

  it("finds the not after the verb, and leaves it to the verb where it belongs", () => {
    expect(say("谁 也 学 不 会 。")).toBe("谁也…不 = no one");
    expect(say("我 什么 都 看不见 。")).toBe("什么都…不 = nothing, not anything");
    expect(say("见 谁 都 不 高兴 。")).toBe("谁都 = everyone, anyone");
  });

  it("tells the two meanings of 除了 apart", () => {
    expect(say("除了 他 ， 大家 都 来 了 。", "Everyone came except him.")).toBe("除了…都 = all except");
    expect(say("除了 英语 ， 他 还 会 说 法语 。", "In addition to English, he can speak French.")).toBe("除了…还 = besides, as well as");
  });

  it("says nothing where the same words are no pattern", () => {
    expect(say("你 想 吃 什么 ？")).toBeNull();
    expect(say("她 一 整天 都 不 说话 。")).toBeNull();
    expect(say("他 很 快 恢复 了 健康 。", "He soon recovered.")).toBeNull();
    expect(say("一 说 要 去 旅游 ， 孩子们 的 劲头 就 上来 了 。", "Everyone is going to like it.")).toBeNull();
    expect(say("怎么 每次 都 是 他 赢 ？")).toBeNull();
    expect(say("他 工作 不到 一 年 就 跳槽 了 。", "He switched jobs after less than a year.")).toBeNull();
  });

  it("only points to notes there are", () => {
    const ids = new Set([...basics, ...notes].map((n) => n.id));
    for (const id of ["3-07", "3-38", "3-40", "3-41", "3-42", "3-63", "3-75", "4-53", "4-54", "4-66", "2-81", "x-yibian"]) expect(ids).toContain(id);
  });
});
