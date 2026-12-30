// Pinyin as syllables and tones, for the Select all rounds and the lesson's
// tone check. Tone 5 is no tone (the neutral tone).

const LIST =
  "a ai an ang ao ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu ca cai can cang cao ce ceng cha chai chan chang chao che chen cheng chi chong chou chu chuai chuan chuang chui chun chuo ci cong cou cu cuan cui cun cuo da dai dan dang dao de dei deng di dian diao die ding diu dong dou du duan dui dun duo e ei en eng er fa fan fang fei fen feng fo fou fu ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo ha hai han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun ka kai kan kang kao ke kei ken keng kong kou ku kua kuai kuan kuang kui kun kuo la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo long lou lu lü luan lüe lun luo ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu nü nuan nüe nuo o ou pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun ran rang rao re ren reng ri rong rou ru rua ruan rui run ruo sa sai san sang sao se sen seng sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo si song sou su suan sui sun suo ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo wa wai wan wang wei wen weng wo wu xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun ya yan yang yao ye yi yin ying yo yong you yu yuan yue yun za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo zi zong zou zu zuan zui zun zuo";
const SYLLABLES = new Set(LIST.split(" "));

const MARKS: Record<string, number> = { "̄": 1, "́": 2, "̌": 3, "̀": 4 };
const MARK_OF = ["", "̄", "́", "̌", "̀", ""];

// "Zhàn" → "zhan"; ü stays.
export function bare(syllable: string): string {
  return [...syllable.normalize("NFD")]
    .filter((c) => !(c in MARKS))
    .join("")
    .normalize("NFC")
    .toLowerCase();
}

// 1–4, or 5 for no tone mark.
export function toneOf(syllable: string): number {
  for (const c of syllable.normalize("NFD")) if (c in MARKS) return MARKS[c];
  return 5;
}

// "zhan", 4 → "zhàn". The mark goes on a or e, the o of ou, or else the last
// vowel.
export function withTone(syllable: string, tone: number): string {
  const s = bare(syllable);
  const mark = MARK_OF[tone] ?? "";
  if (!mark) return s;
  const at = /[ae]/.exec(s)?.index ?? (s.includes("ou") ? s.indexOf("o") : lastVowel(s));
  if (at < 0) return s;
  return (s.slice(0, at + 1) + mark + s.slice(at + 1)).normalize("NFC");
}

const lastVowel = (s: string) => Math.max(...[..."iouü"].map((v) => s.lastIndexOf(v)));

// The syllables of a word's pinyin, one per character, or null when they
// don't come out to `count`: "bàba", 2 → ["bà", "ba"]. 儿 is "r".
export function splitSyllables(pinyin: string, count: number): string[] | null {
  const parts = pinyin
    .split(/[\s'’·-]+/)
    .filter(Boolean)
    .map((p) => [...p.normalize("NFC")]);
  const out: string[] = [];
  const go = (pi: number, from: number): boolean => {
    if (pi === parts.length) return out.length === count;
    const chars = parts[pi];
    if (from === chars.length) return go(pi + 1, 0);
    // Longest first, so "xian" is one syllable unless the count needs two.
    for (let to = Math.min(chars.length, from + 6); to > from; to--) {
      const syl = chars.slice(from, to).join("");
      const b = bare(syl);
      if (!SYLLABLES.has(b) && !(b === "r" && out.length > 0)) continue;
      out.push(syl);
      if (out.length <= count && go(pi, to)) return true;
      out.pop();
    }
    return false;
  };
  return go(0, 0) ? out : null;
}
