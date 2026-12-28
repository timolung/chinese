import { expect, it } from "vitest";
import { normalizePhotoText } from "./readPhoto.ts";

it("joins Chinese words without collapsing paragraphs or mixed-language spacing", () => {
  expect(normalizePhotoText("  小  学 生 \r\n 苹　果\r\n\r\n 第 2 课 New York \n"))
    .toBe("小学生\n苹果\n\n第 2 课 New York");
});
