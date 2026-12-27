// The towns in order, ten buildings each, the same for everyone. What stands at a place
// follows from the place alone, so nothing about it is saved. After the last town the
// route starts again. A first 24 of the 219 planned.

import { KIND, ROW } from "./kit.ts";

export type Style = "west" | "water" | "north";
type Town = { zh: string; py: string; style: Style };
export const PER_TOWN = 10;

const towns = (style: Style, names: string): Town[] =>
  names.split(", ").map((name) => {
    const [zh, py] = name.split(" ");
    return { zh, py, style };
  });

const TOWNS: Town[] = [
  // Villages in the hills of the southwest, water towns, old cities.
  ...towns("west", "西江 Xījiāng, 肇兴 Zhàoxīng, 沙溪 Shāxī, 和顺 Héshùn, 喜洲 Xǐzhōu, 诺邓 Nuòdèng, 束河 Shùhé, 镇远 Zhènyuǎn"),
  ...towns("water", "周庄 Zhōuzhuāng, 同里 Tónglǐ, 乌镇 Wūzhèn, 西塘 Xītáng, 南浔 Nánxún, 甪直 Lùzhí, 木渎 Mùdú, 朱家角 Zhūjiājiǎo"),
  ...towns("north", "平遥 Píngyáo, 大同 Dàtóng, 曲阜 Qūfù, 开封 Kāifēng, 洛阳 Luòyáng, 西安 Xī’ān, 南京 Nánjīng, 北京 Běijīng"),
];

export const townAt = (n: number): Town => TOWNS[n % TOWNS.length];

export function kindAt(place: number): { kind: string; zh: string; en: string } {
  const kind: string = ROW[townAt(Math.floor(place / PER_TOWN)).style][place % PER_TOWN];
  const [zh, en] = (KIND as unknown as Record<string, [string, string]>)[kind];
  return { kind, zh, en };
}
