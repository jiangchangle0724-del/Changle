/**
 * Two names, one person? (Steve, 2026-12-25: 人的名字在每个账单会有不同的情况，第一份写的是英文名，第二份写的是中文，或者拼写错误；你要先问用户.)
 * The same friend is Kevin in one ledger, kevn in the next and 凯文 in the one after. `likeness` says how likely it is that two
 * names are the same person's, from nought to one. It only ever makes the page ask (carry.ts, ALIKE): nobody is taken for
 * anybody without their being asked about, and an answer is kept on the phone, so it is asked once (`remember`).
 *
 * What it knows:
 *  - letters: a slip of the finger (kevn), the short and the long of a name (Alex, Alexander; Bill, William), one that
 *    sounds the same (Sean, Shawn), a surname or its initial after it;
 *  - Chinese: 小, 阿 or 老 before it, 哥 or 姐 after it, with the surname and without, another character of the same sound
 *    (思远, 思源);
 *  - one against the other: as it is spelled in pinyin (思远, Siyuan), or as a foreign name is written in Chinese by its
 *    sound (凯文, 艾玛).
 * Somebody's sister or wife isn't them (老王, 老王老婆).
 *
 * `sounds` gives a Chinese character's pinyin: the site's own table (data/pinyin.ts) and, here, the characters names have
 * that songs don't. It is ten thousand letters, so it comes only when there are names to compare (`loadSounds`).
 * (tests/split-alike.test.ts)
 */

export type Sounds = (c: string) => readonly string[];

/** Characters in names that aren't in the site's table. */
const MORE =
  "ang昂 bao鲍葆寶 di蒂棣荻 fo佛 fu弗傅芙 ge戈葛鸽 heng亨衡 jia贾珈賈 kan坎阚 kao考 ken肯 mu穆睦 pang庞 po珀 qiong琼瓊 sai塞 shi施史詩 wo沃 xi锡茜曦熙溪犀玺奚郗 xiu休绣 yang扬楊揚陽 you尤 zuo佐 hao皓 jun峻珺骏駿隽筠 jie洁捷傑潔 lin霖蔺 yan阎閻琰嫣焱晏严嚴艳豔彦彥颜顏 liao廖 zou邹鄒 lu陆陸璐禄芦魯盧 qiu邱裘 hou侯 shao邵绍 gong龚龔贡巩 yu煜昱瑜毓禹芋裕俞虞於妤鈺語 xin鑫莘 ying盈滢瑩璎瑛穎瀅 ran冉苒 rui睿锐 peng鹏鵬芃 fei霏飛 lei磊 wei偉瑋衛煒維 hua華婳樺 guo國 qiang強薔 dong東棟 long龍 feng鳳馮丰豐鋒 li麗历荔藜郦禮 jing靜璟婧竞 chen陳琛宸 zhang張璋 liu劉 wu吳邬巫 zhao趙昭 huang黃煌 xu許煦栩胥 zheng鄭铮 sun孫 ma馬 su蘇 jiang蔣疆 ye葉烨燁 lai賴 zhong鍾 jue珏 jin瑾谨 qi琦麒祺戚祁啟綺齊 wan琬萬 ba芭 bo勃 miao缪苗 qian茜芊骞錢 se瑟 ce策 kui奎魁夔 yi毅亦懿熠轶益儀義憶藝 xiao筱骁箫曉蕭 hui卉荟輝 bin滨彬賓 bing炳 qing卿箐慶 pei霈培裴 ning咛寧 nan囡 tu兔 zhu猪诸 han菡韩韓 xuan瑄暄軒 chi驰馳 he鹤鶴 kai铠鎧凱 qin钦欽 yuan媛渊淵遠 jian俭劍 sheng晟聖勝 shu曙姝書 shan杉單 ke柯 tong桐 rong榕榮 fan樊範 hong泓弘鴻紅 pu浦璞蒲 run润潤 ben犇 wen玟 min玟闽闵閔 luo珞羅 jiao皎嬌 yun筠耘妘雲韻 ming茗銘 yin茵胤 meng萌夢 zun遵 shuo铄 sa飒 teng滕 bi毕 bian卞 zhan湛 zang臧 lou娄樓 hang杭 niu钮妞 xing邢興 weng翁 xun荀 chu储 luan栾 gao郜 xian咸羡嫺嫻賢 shen莘慎 zhai翟 ji姬冀紀 yong雍 chai柴 qu瞿 chong充 kuang匡 kou寇 nie聂 chao晁 ao敖 rao饶娆 ju鞠 huan桓歡 guan官關 chan婵 chang嫦 mei媚 man嫚 bei貝 lan蘭嵐 lian蓮戀 yao瑤堯 ya婭亞 ai愛 le樂 yue樂 tao濤 fa發 chun純 cong聰 xie謝 da達 deng鄧 shun順 gu顧 ou歐 zhuang莊 dan單 tang湯 mai麥 lun倫 ling淩靈 xue學 guang廣 shuang雙 tan譚";

let table: Map<string, string[]> | null = null;

/** The pinyin of every character a name is likely to have, once the site's table has come. */
export async function loadSounds(): Promise<Sounds> {
  const { waysOf } = await import("../data/pinyin");
  table ??= new Map();
  if (!table.size)
    for (const [, syllable, chars] of MORE.matchAll(/([a-z]+)([^a-z ]+)/g)) for (const c of chars) table.set(c, [...(table.get(c) ?? []), syllable]);
  const more = table;
  return (c) => [...waysOf(c), ...(more.get(c) ?? [])];
}

// ---------- what a name is made of ----------

/** Somebody of theirs, not them. */
const KIN = /妹|弟|妈|爸|老婆|老公|太太|女朋友|男朋友|女友|男友|朋友|闺蜜|儿子|女儿|孩子|家属|对象|室友|\b(gf|bf|wife|husband|mom|mum|dad|sister|brother|sis|bro|friend|kid|son|daughter|roommate)\b|'s\b/;
/** What a name is called with, and no part of it. */
const TITLE_HAN = /(姐姐|哥哥|姐|哥|总|老师|同学|先生|女士|小姐|阿姨|叔叔|叔|姨|嫂|医生|教练|老板)$/;
const TITLE = new Set(["mr", "mrs", "ms", "miss", "dr", "uncle", "auntie", "aunt"]);

type Name = { whole: string; letters: string[]; han: string };

const cut = new Map<string, Name>();
function parts(name: string): Name {
  let was = cut.get(name);
  if (!was) cut.set(name, (was = cutUp(name)));
  return was;
}
function cutUp(name: string): Name {
  const plain = name.normalize("NFKC").toLowerCase().normalize("NFD").replace(/\p{M}+/gu, "").normalize("NFC");
  const words = plain.match(/[a-z]+/g) ?? [];
  const letters = words.filter((w) => !TITLE.has(w));
  const han = (plain.match(/\p{Script=Han}+/gu) ?? []).join("");
  const bare = han.replace(TITLE_HAN, "");
  // (Anna姐 is Anna; somebody called 姐姐 and no more is that)
  return { whole: plain.replace(/[^\p{L}\p{N}]+/gu, ""), letters: letters.length ? letters : words, han: bare || (words.length ? "" : han) };
}

/** How many letters have to be put in, taken out, changed or swapped to make one word of the other. */
function slips(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i && j ? 0 : i + j)));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

// ---------- letters against letters ----------

/** Short for: the ones that aren't simply how the long one begins or ends. */
const SHORT =
  "mike:michael bob:robert rob:robert bobby:robert bill:william billy:william will:william liz:elizabeth lisa:elizabeth eliza:elizabeth betty:elizabeth kate:katherine kate:catherine kathy:katherine cathy:catherine katie:katherine tom:thomas tommy:thomas dave:david davy:david jim:james jimmy:james jamie:james joe:joseph joey:joseph danny:daniel andy:andrew chris:christopher nick:nicholas mick:michael micky:michael greg:gregory jeff:jeffrey jeff:geoffrey larry:lawrence laurie:lawrence ron:ronald ronnie:ronald rick:richard ricky:richard dick:richard rich:richard richie:richard ted:edward teddy:edward ed:edward eddie:edward ted:theodore theo:theodore vicky:victoria becky:rebecca jenny:jennifer jess:jessica jessie:jessica maggie:margaret meg:margaret peggy:margaret sue:susan susie:susan debbie:deborah patty:patricia pat:patrick zach:zachary zack:zachary nate:nathan nate:nathaniel ben:benjamin benny:benjamin charlie:charles chuck:charles frank:francis freddie:frederick harry:harold harry:henry hank:henry jack:john johnny:john jerry:gerald jerry:jeremy jerry:jerome kenny:kenneth lenny:leonard mandy:amanda molly:mary polly:mary sandy:sandra sandy:alexandra tina:christina timmy:timothy tony:anthony vince:vincent vinny:vincent wendy:gwendolyn abby:abigail nancy:ann annie:anna annie:ann ellie:eleanor ellie:elizabeth nina:antonina fiona:fi steph:stephanie stevie:steven viv:vivian sam:samantha sammy:samuel lex:alexander sasha:alexander alec:alexander cindy:cynthia mel:melissa mindy:melinda jon:john jules:julia julie:julia kim:kimberly lucy:lucille luke:lucas marty:martin nellie:helen ollie:oliver phil:philip philly:philip randy:randall ray:raymond russ:russell stan:stanley terry:terence toby:tobias wes:wesley woody:woodrow";
let shorts: Map<string, string[]> | null = null;
/** All a name is short for, and all it is shortened to. */
function forms(w: string): string[] {
  if (!shorts) {
    shorts = new Map();
    for (const x of SHORT.split(" ")) {
      const [short, long] = x.split(":");
      shorts.set(short, [...(shorts.get(short) ?? []), long]);
      shorts.set(long, [...(shorts.get(long) ?? []), short]);
    }
  }
  return shorts.get(w) ?? [];
}

// (no lookbehind in any of these: an iPhone from before iOS 16.4 can't read the file with one in it)
/** Letters as they sound, roughly: enough to know Geoffrey and Jeffrey, Cathy and Kathy as one. */
const spoken = (w: string) =>
  w
    .replace(/ph/g, "f")
    .replace(/ough$|gh$/, "")
    .replace(/^geo/, "je")
    .replace(/^j[eo]a?n$/, (x) => x)
    .replace(/ck|qu?|ch(?=r)|c(?![eiyh])/g, "k")
    .replace(/c(?=[eiy])/g, "s")
    .replace(/sh|ch/g, "x")
    .replace(/g(?=[eiy])/g, "j")
    .replace(/h/g, "")
    .replace(/z/g, "s")
    .replace(/(ey|ie|ee|i|y)$/, "i")
    .replace(/y/g, "i")
    .replace(/(.)\1+/g, "$1")
    .replace(/^(.{2,})e$/, "$1")
    .replace(/^(.*[aeiou].*[^aeiou])[aeiou]n$/, "$1en");

function letterly(x: string[], y: string[]): number {
  const [a, b] = [x.join(""), y.join("")].sort((p, q) => p.length - q.length);
  if (!a || !b) return 0;
  if (a === b) return 1;
  // (a surname, or its initial, that one of the two has; two surnames that differ are two people)
  if (x.length > 1 || y.length > 1) {
    const last = (t: string[]) => t.slice(1).join("");
    if (x[0] === y[0] && x[0].length > 1) return !last(x) || !last(y) || last(x).startsWith(last(y)) || last(y).startsWith(last(x)) ? 0.9 : 0.2;
    if (x.length > 1 && y.length > 1) return slips(a, b) === 1 && a.length > 6 ? 0.8 : 0;
    // (either order: Chen Kevin)
    const [one, more] = x.length > 1 ? [y[0], x] : [x[0], y];
    return Math.max(more.at(-1) === one && one.length > 2 ? 0.75 : 0, letterly([one], [more[0]]) * 0.95);
  }
  if (forms(a).includes(b)) return 0.9;
  const off = slips(a, b);
  // (Bob and Rob are both Robert)
  let like = forms(a).some((w) => w.length > a.length && w.length > b.length && forms(b).includes(w)) ? 0.7 : 0;
  const say = (n: number) => (like = Math.max(like, n));
  if (a.length > 2 && b.startsWith(a) && b.length - a.length < 7) say(a.length > 3 || b.length < 6 ? 0.8 : 0.7);
  if (a.length > 3 && b.endsWith(a)) say(0.65);
  if (off === 1 && a[0] === b[0]) say(a.length > 4 ? 0.85 : a.length === 4 && b.length === 5 ? 0.8 : a.length === 4 && [...a].sort().join() === [...b].sort().join() ? 0.75 : a.length === 3 && b.length === 4 && a.at(-1) === b.at(-1) ? 0.6 : 0);
  if (off === 1 && a[0] !== b[0] && a.length > 5) say(0.75);
  if (off === 2 && a.length > 5 && a[0] === b[0]) say(0.7);
  if (a.length > 2) {
    const [p, q] = [spoken(a), spoken(b)];
    if (p === q && p.length > 1) say(0.85);
    else if (Math.min(p.length, q.length) > 4 && slips(p, q) === 1 && p[0] === q[0]) say(0.65);
  }
  return like;
}

// ---------- Chinese against Chinese ----------

/** 小杰, 阿杰, 杰哥 and 杰杰 are all 杰. */
const core = (han: string) => {
  const bare = [...han].length > 1 ? han.replace(/^[小老阿大]/u, "") : han;
  return /^(.)\1$/u.test(bare) ? bare.slice(0, bare.length / 2) : bare;
};
/** Sounds that are easily typed one for the other. */
const blur = (syllable: string) => syllable.replace(/^([zcs])h/, "$1").replace(/^n(?!$)/, "l").replace(/^r/, "l").replace(/^hu(?=.)/, "f").replace(/([aei]n)g$/, "$1");

const hanly = (x: string, y: string, sounds: Sounds): number => Math.max(within(x, y, sounds), within(y, x, sounds));
function within(x: string, y: string, sounds: Sounds): number {
  if (!x || !y) return 0;
  if (x === y) return 1;
  const [a, b] = [[...x], [...y]];
  if (a.length > b.length) return 0;
  const [short, long] = [x, y];
  if ([...short].length > 1 && long.endsWith(short)) return 0.9;
  if (core(x) === core(y)) return 0.8;
  if ([...short].length > 1 && long.startsWith(short)) return 0.75;
  if (a.length === b.length) {
    const same = (how: (s: string) => string) => a.every((c, i) => c === b[i] || sounds(c).some((s) => sounds(b[i]).some((t) => how(s) === how(t))));
    if (a.length > 1 && same((s) => s)) return 0.85;
    if (a.length > 1 && same(blur)) return 0.7;
  }
  const [p, q] = [core(short), core(long)];
  // (阿杰, 王杰; and 老王, 王杰, which is how one is called by the other)
  if ([...p].length === 1 && [...long].length > 1 && (long.endsWith(p) || (/^[小老]/u.test(short) && long.startsWith(p)))) return 0.65;
  return [...p].length > 1 && [...q].length === [...p].length && [...p].every((c, i) => sounds(c).some((s) => sounds([...q][i]).includes(s))) ? 0.75 : 0;
}

// ---------- letters against Chinese ----------

/** Names not written by their sound, or by another language's. */
const KNOWN =
  "john:约翰 john:强 david:大卫 david:戴维 james:詹姆斯 edward:爱德华 joseph:约瑟夫 joe:乔 michael:迈克尔 michael:米高 mike:麦克 george:乔治 hugo:雨果 rachel:瑞秋 jane:简 jean:琼 joan:琼 sean:肖恩 shawn:肖恩 jacob:雅各布 isaac:艾萨克 xavier:泽维尔 charlotte:夏洛特 chloe:克洛伊 zoe:佐伊 zoey:佐伊 phoebe:菲比 joy:乔伊 joyce:乔伊斯 eve:夏娃 paul:保罗 stephen:史蒂芬 stephen:斯蒂芬 wendy:温迪 yvonne:伊冯 jesus:耶稣 mark:马克 matthew:马修 luke:路加 adam:亚当 jennifer:詹妮弗 elizabeth:伊丽莎白 thomas:托马斯 may:五月 summer:夏天 jesse:杰西 leo:狮子 nicole:妮可 ray:雷 joshua:约书亚";
let known: Set<string> | null = null;

type Unit = { c: string; v: boolean };
/** A word cut into the sounds a foreign ear has it from: consonants, and vowels. */
function heard(word: string): Unit[] {
  const w = word
    .replace(/ph/g, "f")
    .replace(/tch|ch(?!r|l)/g, "C")
    .replace(/ch/g, "k")
    .replace(/sh/g, "S")
    .replace(/th/g, "T")
    .replace(/ck|qu?/g, "k")
    .replace(/x/g, "ks")
    .replace(/wh/g, "w")
    .replace(/^wr/, "r")
    .replace(/^kn/, "n")
    .replace(/gh/g, "")
    .replace(/c(?=[eiy])/g, "s")
    .replace(/c/g, "k")
    .replace(/dg(?=e)/g, "j")
    .replace(/([aeiourn])g(?=[ei])/g, "$1j")
    .replace(/^g(?=[ei][aeor])/, "j")
    .replace(/([aeiou])h(?![aeiou])/g, "$1")
    .replace(/^y/, "Y")
    .replace(/y/g, "i")
    .replace(/([^aeiou].)e$/, "$1")
    .replace(/([^aeiou])\1+/g, "$1")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u");
  return [...w].map((c) => ({ c, v: /[aeiou]/.test(c) }));
}

const INITIAL: Record<string, string> = { b: "b", p: "p", m: "m", f: "f", d: "d", t: "t", n: "n", l: "l", g: "g", k: "k", h: "h", j: "j", q: "C", x: "X", zh: "j", ch: "C", sh: "S", r: "r", z: "z", c: "s", s: "s", y: "Y", w: "w" };
/** A syllable of pinyin as the sounds it stands for in a foreign name. (斯, 克, 特, 尔 and their like stand for a consonant and no more.) */
function sung(syllable: string): Unit[] {
  if (syllable === "er") return [{ c: "r", v: false }];
  const [, start = "", rest] = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(.*)$/.exec(syllable)!;
  const nasal = /ng?$/.test(rest);
  const vowel = rest.replace(/ng?$/, "");
  const units: Unit[] = start ? [{ c: INITIAL[start], v: false }] : [];
  // (yi and wu are vowels, and no consonant at all)
  if ((start === "y" && /^i/.test(rest)) || (start === "w" && rest === "u")) units.pop();
  if (/^(si|zi|ci|shi|zhi|chi|ke|ge|te|de|fu|bu|pu|mu)$/.test(syllable)) units.push({ c: "~", v: true });
  else for (const c of vowel) units.push({ c, v: true });
  if (nasal) units.push({ c: "n", v: false });
  return units;
}

const NEAR: [string, number][] = [
  ["bp", 0.1], ["dt", 0.1], ["gk", 0.1], ["lr", 0.05], ["sz", 0.05], ["sS", 0.15], ["zS", 0.3], ["sX", 0.1], ["zX", 0.2], ["SX", 0.1], ["SC", 0.3], ["XC", 0.3], ["jC", 0.2], ["jz", 0.3], ["js", 0.45], ["Cs", 0.4], ["jX", 0.3], ["jS", 0.4], ["Ts", 0.1], ["Tt", 0.05], ["TX", 0.2], ["Td", 0.2], ["TS", 0.2], ["vw", 0.05], ["vf", 0.05], ["fw", 0.3], ["vb", 0.4], ["mn", 0.25], ["hX", 0.35], ["hf", 0.4], ["jY", 0.25], ["ln", 0.6], ["kX", 0.5], ["gj", 0.4], ["gX", 0.5], ["kC", 0.35], ["hk", 0.5], ["dj", 0.4], ["dC", 0.45], ["tC", 0.4],
];
const near = new Map(NEAR.flatMap(([pair, by]) => [[pair, by], [pair[1] + pair[0], by]] as [string, number][]));
const VOWELS = new Map(["ae:0.2", "ai:0.35", "ao:0.25", "au:0.35", "ei:0.15", "eo:0.3", "eu:0.3", "io:0.4", "iu:0.35", "ou:0.1"].flatMap((x) => [[x.slice(0, 2), Number(x.slice(3))], [x[1] + x[0], Number(x.slice(3))]] as [string, number][]));

/** What it costs to leave a sound out: an r or an l that closes a syllable goes unheard, a t at the end too. */
function lost(all: Unit[], i: number, foreign: boolean): number {
  const u = all[i];
  if (u.c === "~") return 0.02;
  if (u.v) return 0.14;
  const next = all[i + 1];
  if (foreign && u.c === "r" && !next?.v) return 0.12;
  if (foreign && u.c === "l" && !next?.v) return 0.35;
  if (foreign && (u.c === "h" || u.c === "w" || u.c === "Y")) return 0.35;
  if (foreign && "tdTk".includes(u.c) && !next) return 0.45;
  if (!foreign && (u.c === "Y" || u.c === "w" || u.c === "r" || u.c === "n")) return 0.4;
  return 1;
}

function sounding(latin: Unit[], han: Unit[]): number {
  // (with only a consonant or two to go by, the vowels have to agree: Lily is no 拉里)
  const tight = latin.filter((u) => !u.v).length < 3 ? 1.7 : 1;
  const d = Array.from({ length: latin.length + 1 }, () => new Array<number>(han.length + 1).fill(0));
  for (let i = 1; i <= latin.length; i++) d[i][0] = d[i - 1][0] + lost(latin, i - 1, true);
  for (let j = 1; j <= han.length; j++) d[0][j] = d[0][j - 1] + lost(han, j - 1, false);
  for (let i = 1; i <= latin.length; i++)
    for (let j = 1; j <= han.length; j++) {
      const [p, q] = [latin[i - 1], han[j - 1]];
      const swap = p.c === q.c ? 0 : p.v !== q.v ? 1.2 : p.v ? (q.c === "~" ? 0.1 : (VOWELS.get(p.c + q.c) ?? 0.4) * tight) : (near.get(p.c + q.c) ?? 1);
      d[i][j] = Math.min(d[i - 1][j] + lost(latin, i - 1, true), d[i][j - 1] + lost(han, j - 1, false), d[i - 1][j - 1] + swap);
    }
  const weigh = (all: Unit[]) => all.reduce((n, u) => n + (u.c === "~" ? 0.05 : u.v ? 0.35 : 1), 0);
  return 1 - d[latin.length][han.length] / Math.max(1.2, (weigh(latin) + weigh(han)) / 2);
}

/** From this close on, a name in letters and one in Chinese are taken to be the same by their sound. */
const CLOSE = 0.75;

/** Every way a few characters can be read, a syllable each (no more than two dozen of them). */
function readings(han: string, sounds: Sounds): string[][] {
  let all: string[][] = [[]];
  for (const c of han) {
    const ways = sounds(c);
    if (!ways.length) return [];
    all = all.flatMap((r) => ways.map((w) => [...r, w])).slice(0, 24);
  }
  return all;
}

function across(han: string, letters: string[], sounds: Sounds, again = false): number {
  const whole = letters.join("");
  if (!han || whole.length < 2) return 0;
  known ??= new Set(KNOWN.split(" "));
  if (letters.some((w) => known!.has(`${w}:${han}`))) return 0.9;
  // (迈克 is Mike, and so Michael)
  let like = 0;
  if (letters.length === 1 && !again) for (const w of forms(whole)) like = Math.max(like, 0.92 * across(han, [w], sounds, true));
  for (const r of readings(han, sounds)) {
    // as it is spelled in pinyin: with the surname before or after, or only the given name
    const spelled = [r.join(""), [...r.slice(1), r[0]].join("")];
    for (const p of spelled) {
      if (p === whole || (letters.length > 1 && p === [...letters].reverse().join(""))) like = Math.max(like, 0.9);
      else if (p.length > 4 && slips(p, whole) === 1) like = Math.max(like, 0.75);
    }
    if (r.length > 1 && letters.some((w) => w.length > 2 && (w === r.join("") || (r.length > 2 && w === r.slice(1).join(""))))) like = Math.max(like, 0.85);
    // as a foreign name is written by its sound: its first word, and two characters at least
    if (r.length > 1 && letters[0].length > 2) {
      const close = sounding(heard(letters[0]), r.flatMap(sung));
      if (close > CLOSE) like = Math.max(like, 0.6 + (close - CLOSE));
    }
  }
  // (小杰, Jie)
  const one = core(han);
  if (one !== han && [...one].length === 1 && whole.length > 1 && sounds(one).includes(whole)) like = Math.max(like, 0.7);
  return like;
}

/** How likely two names are one person's: 1 when they are the same but for capitals, spaces and marks, 0 when nothing says so. */
export function likeness(a: string, b: string, sounds: Sounds): number {
  const [x, y] = [parts(a), parts(b)];
  if (!x.whole || !y.whole) return 0;
  if (x.whole === y.whole) return 1;
  if (KIN.test(a.toLowerCase()) !== KIN.test(b.toLowerCase())) return 0;
  const [l, h] = [x.letters.length && y.letters.length ? letterly(x.letters, y.letters) : -1, x.han && y.han ? hanly(x.han, y.han, sounds) : -1];
  // (both have both: Kevin 张 and Kevin 李 are two people)
  if (l >= 0 && h >= 0) return Math.min(l, h) > 0 ? Math.max(l, h) : Math.max(l, h) * 0.5;
  return Math.min(0.95, Math.max(0, l, h, x.han && !y.han ? across(x.han, y.letters, sounds) : 0, y.han && !x.han ? across(y.han, x.letters, sounds) : 0));
}

// ---------- what was said of two names before ----------

const KEY = "changle.split.names";
const pair = (a: string, b: string) => [a, b].map((n) => parts(n).whole).sort().join("|");
type Said = Record<string, 1 | 0>;

function said(): Said {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return kept && typeof kept === "object" ? (kept as Said) : {};
  } catch {
    return {};
  }
}

/** They are one person, or they aren't: asked once on this phone. */
export function remember(a: string, b: string, one: boolean) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...said(), [pair(a, b)]: one ? 1 : 0 }));
  } catch {
    // This visit only, on a phone that can't keep it.
  }
}

/** What was said on this phone of two names, as far as anything was: one person, or two. */
export function recall(): (a: string, b: string) => boolean | undefined {
  const all = said();
  return (a, b) => {
    const was = all[pair(a, b)];
    return was === undefined ? undefined : was === 1;
  };
}
