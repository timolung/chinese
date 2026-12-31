// Common words whose meaning turns on their neighbours (打 电话 "call",
// 打 球 "play"), for build-sentence-literal.mjs. Grammar only: a word with
// one plain meaning belongs in data/literal-glosses.json instead.

const PHONE = /^(电话|公用电话|手机|电话号码|长途|热线|\d+)$/;
const BALL = /(球|牌|扑克|麻将|游戏|单打|双打|太极|太极拳|比赛)$/;
const VEHICLE = /^(车|公交车|火车|飞机|船|地铁|出租车|汽车|公共汽车|高铁|自行车|摩托车|卡车)$/;
const UPHILL = /^(山|楼|台阶|树|雪山)$/;
const DEVICE = /^(灯|电灯|台灯|空调|电视|电视机|电脑|机器|收音机|水龙头|火|暖气)$/;
const NUMBER = /^([一二三四五六七八九十百千万亿零两半几]+|\d+)$/;
const HAN = /\p{Script=Han}/u;
const DAYTIME = /^(早上|上午|中午|下午|晚上|半夜|凌晨)$/;

// 一点 at i: "a bit" or "this point", unless it tells the time (下午一点, 十一点, 一点半).
const notOneOClock = (tok, i) =>
  tok[i] === "一" &&
  tok[i + 1] === "点" &&
  !/^(半|钟|整)$/.test(tok[i + 2] ?? "") &&
  !NUMBER.test(tok[i - 1] ?? "") &&
  !DAYTIME.test(tok[i - 1] ?? "");

// `pos` gives a word's part of speech ("n", "v", …) or undefined.
export function contextGloss(tok, i, pos) {
  const w = tok[i];
  const prev = tok[i - 1] ?? "";
  const next = tok[i + 1] ?? "";
  // The next few words, up to the end of the clause.
  const after = [];
  for (let k = i + 1; k < tok.length && HAN.test(tok[k]) && after.length < 6; k++) after.push(tok[k]);
  const ahead = (re) => after.some((t) => re.test(t));
  const question = /[?？]/.test(tok.slice(i).join("")) || /^(吗|呢)$/.test(tok.at(-2) ?? "");
  const afterVerb = /^v/.test(pos(prev) ?? "");
  const afterNoun = /^(n|pron)/.test(pos(prev) ?? "");

  switch (w) {
    case "打":
      if (ahead(PHONE)) return "call";
      if (ahead(BALL) || /球$/.test(prev)) return "play";
      if (ahead(/^伞$/)) return "hold up";
      if (ahead(/^(针|疫苗)$/)) return "get (a shot)";
      if (ahead(/^字$/)) return "type";
      if (ahead(/^(折|八折)$/)) return "give (a discount)";
      return null;
    case "吧":
      if (/[?？]/.test(next)) return "(right?)";
      return tok.some((t) => /^(我们|咱们|咱)$/.test(t)) ? "(let's)" : null;
    case "开":
      if (ahead(VEHICLE) || prev === "车") return "drive";
      if (ahead(DEVICE)) return "turn on";
      if (ahead(/^(会|会议|晚会|运动会)$/)) return "hold";
      if (ahead(/^玩笑$/) || prev === "玩笑") return "make";
      if (/^花$/.test(prev)) return "bloom";
      return null;
    case "看":
      if (ahead(/^(书|报|报纸|小说|新闻|杂志|信)$/)) return "read";
      if (ahead(/^(电影|电视|电视剧|比赛|节目|演出|表演|戏|足球|烟花)$/)) return "watch";
      if (ahead(/^(病|医生|大夫)$/)) return "see (doctor)";
      return null;
    case "信":
      return ahead(/^(佛|教)$/) ? "believe in" : null;
    case "节":
      return prev === "洋" ? "holiday" : null;
    case "花":
      if (ahead(/^(钱|时间|元|块|块钱|小时|工夫|高价)$/) || (/^(了|掉|不)$/.test(next) && !/^(的|朵|束|种|献)$/.test(prev)))
        return "spend";
      return null;
    case "上":
      if (/^(个|次|周|月|星期)$/.test(next)) return "last";
      if (VEHICLE.test(next)) return "get on";
      if (UPHILL.test(next)) return "go up";
      if (/^(课|班|学|网|大学|中学|小学)$/.test(next)) return "go to";
      if (afterVerb && !afterNoun) return "up";
      return null;
    case "下":
      if (prev === "一") return "bit";
      if (/^(个|次|周|月|星期)$/.test(next)) return "next";
      if (/^(雨|雪|大雨|大雪|过|着|了)$/.test(next) && ahead(/(雨|雪)$/)) return "fall";
      if (VEHICLE.test(next)) return "get off";
      return afterNoun ? "under" : null;
    case "一":
      if (next === "下") return "a";
      if (notOneOClock(tok, i)) return /^[这那]$/.test(prev) ? "one" : "a";
      // 一 A 就 B: "as soon as".
      return tok.slice(i + 2, i + 7).includes("就") && /^v/.test(pos(next) ?? "") ? "as soon as" : null;
    case "前":
      if (/^(\d+|[一二三四五六七八九十几两])$/.test(next)) return "first";
      if (/^(往|向|朝)$/.test(prev)) return "ahead";
      if (/^(年|多年|天|月|周|小时|分钟|半年)$/.test(prev)) return "ago";
      return /^(门|楼|车|墓|桌|窗|家门|门口)$/.test(prev) ? "in front of" : null;
    case "后":
      return /^(门|身|车|楼)$/.test(prev) ? "behind" : null;
    case "到":
      return !prev || !HAN.test(prev) || afterNoun || /^(没|就|快|每|都|该|要|刚|才|就要)$/.test(prev) || !after.length || next === "了"
        ? "arrive"
        : null;
    case "对":
      return !after.length || /^(的|了|吗)$/.test(next) ? "correct" : null;
    case "好":
      return /^(几|多|久|长|大|热|冷|高)$/.test(next) ? "so" : null;
    case "多":
      if (/^(大|长|高|远|久|重|深)$/.test(next) && question) return "how";
      return NUMBER.test(prev) ? "more than" : !prev || !HAN.test(prev) ? "more" : null;
    case "几":
      return question ? "how many" : null;
    case "点":
      if (notOneOClock(tok, i - 1)) return /^[这那]$/.test(tok[i - 2] ?? "") ? "point" : "bit";
      if (NUMBER.test(prev)) return "o'clock";
      return /^(菜|了)$/.test(next) && !/^(一|有|早|快)$/.test(prev) ? "order" : null;
    case "分":
      return NUMBER.test(prev) ? "minute/point" : null;
    case "等":
      return !after.length && i > 0 && afterNoun ? "etc." : null;
    case "当":
      return ahead(/^(时|时候|的时候)$/) ? "when" : null;
    case "过":
      return ahead(/^(年|生日|节|春节|日子)$/) && !afterVerb
        ? "celebrate/spend"
        : /^(马路|河|海关|街|桥)$/.test(next)
          ? "cross"
          : null;
    case "起来":
      return /^(看|听|闻|吃|摸|读|用)$/.test(prev) ? "seem" : !prev || !HAN.test(prev) || !afterVerb && /^(不|没|要)$/.test(prev) ? "get up" : null;
    case "出来": case "出去": case "进来": case "进去": case "回来": case "回去": case "过来": case "上来": case "上去": case "下来":
      // On its own a verb, after another verb a direction.
      return afterVerb ? null : { 出来: "come out", 出去: "go out", 进来: "come in", 进去: "go in", 回来: "come back", 回去: "go back", 过来: "come over", 上来: "come up", 上去: "go up", 下来: "come down" }[w];
    case "面":
      return prev === "碗" || prev === "吃" || ahead(/^吃$/) ? "noodles" : /^[三四两]$/.test(prev) ? "side(s)" : null;
    case "一家":
      // 一家 小 咖啡馆: a measure word, not a family.
      return after.length && !/(人|口)$/.test(next) && !/^(我们|你们|他们|她们|咱们|全)$/.test(prev) ? "a" : null;
    case "没有":
      return /^v/.test(pos(next) ?? "") ? "did not" : null;
    case "在":
      return /^v/.test(pos(next) ?? "") && next !== "包" && !ahead(/^(里|上|中|下|前|后|时)$/) && after.length < 4 ? "(in the middle of)" : null;
    case "又":
      return tok.filter((t) => t === "又").length > 1 ? "both/and" : null;
    case "请":
      return i > 0 && /^(了|来|到|过)$/.test(next) ? "invite" : null;
    case "多年":
      return NUMBER.test(prev) ? "-odd years" : null;
    default:
      return null;
  }
}
