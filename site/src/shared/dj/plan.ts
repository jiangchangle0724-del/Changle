/**
 * 打碟 · DJ 配歌 (Dec 21): someone says a few words about tonight, and the DJ has a list for it, played
 * whenever no song asked for waits. For members the rooms server's AI picks it (worker/aiSongs.ts);
 * everyone else has it from these rules, out of the words themselves (Steve on Dec 22: what an AI does
 * is the members'), and so has a member when the AI doesn't answer: a list always comes. So the rules
 * know what people say most: who's there, what for, a singer by name, a mood, half and half.
 * Pure: the phones, the rooms server and the tests.
 */
import { inChinese, type MoodKey } from "./moods";

type Two = { zh: string; en: string };
/** The DJ's list for tonight, as the room keeps it (`n`: how many songs it started with; `say`: what the DJ says as it starts). */
export type Plan = { name: Two | null; say?: Two | null; by: string; at: number; n: number; songs: [yt: string, t: string, a: string][] };

export const PLAN = {
  /** songs in a list, the fewest that are one, and the most the room keeps */
  songs: 8,
  least: 5,
  most: 12,
  /** what someone says, in characters */
  min: 2,
  max: 80,
  /** tonight's songs told to the AI, so it doesn't pick them again */
  played: 60,
  /** its name, and the DJ's line, in characters (twice as many in English) */
  name: 24,
  say: 48,
} as const;

/** The kinds a song has (data/djSongs.ts): the moods the phones show, and the slow ones, for a dinner.
 *  Three more go by who sings it or what it's called (`isOf`): guitars, a broken heart, Mandarin. */
export type Kind = MoodKey | "slow" | "rock" | "sad" | "zh";

/** What people say, and the kinds of songs it means. */
const SAYS: [RegExp, Kind][] = [
  [/生日|寿星|birthday|b-?day/i, "bday"],
  [/圣诞|平安夜|christmas|xmas/i, "xmas"],
  [/跨年|元旦|新年前夜|new ?year|nye|countdown/i, "nye"],
  [/过年|春节|年夜饭|除夕|拜年|cny|lunar|spring festival/i, "cny"],
  [/爸|妈|父母|长辈|老人|爷爷|奶奶|外公|外婆|叔叔|阿姨|怀旧|老歌|经典|[6-9]0\s*[后年]|[六七八九]零后|[六七八九]十年代|parents?|mom|dad|grand|oldies|\bold (?:\w+ )?(?:songs?|music|hits?)\b|retro|classic|throwback|nostalg|\b[6-9]0'?s\b/i, "old"],
  [/小孩|孩子|小朋友|宝宝|宝贝|全家|亲子|kids?\b|child|family/i, "kids"],
  [/粤语|广东话|香港|港乐|白话|canton|hong ?kong/i, "yue"],
  [/英文|老外|外国|洋人|鬼佬|english|western|canadian|coworkers?|colleagues?/i, "en"],
  [/中文|国语|华语|华人|中国|chinese|mandarin|mandopop|c-?pop/i, "zh"],
  [/k-?pop|韩[国流]|女团|男团|korean/i, "kpop"],
  [/对唱|情侣|两口子|约会|男女|结婚|婚礼|求婚|纪念日|duets?|couples?|date night|wedding|anniversary/i, "duet"],
  [/摇滚|乐队|吉他|\brock\b|\bbands?\b|guitar/i, "rock"],
  [/失恋|分手|想哭|难过|伤心|心碎|前任|\bemo\b|br(?:oke|eak)[- ]?up|heart ?br(?:oke|eak)|\bsad\b|\bcry/i, "sad"],
  [/热门|流行|新歌|抖音|年会|麻将|扑克|烧烤|自驾|tiktok|trending|popular|top hits|new songs|office party|mahjong|poker|bbq|barbecue|road ?trip/i, "hot"],
  [/嗨|热场|热闹|蹦|跳|炸|燃|疯|喝酒|酒局|干杯|健身|high|part(?:y|ies)|danc|hype|club|loud|drink|\bgym\b|workout/i, "party"],
  [/唱|k\s*歌|ktv|麦霸|sing|karaoke/i, "ktv"],
  [/安静|聊|吃饭|火锅|边吃|饭局|放松|微醺|抒情|慢歌|温柔|浪漫|深夜|睡前|下雨|雨天|看书|咖啡|烛光|两个人在家|chill|quiet|dinner|mellow|slow|soft|romantic|sweet|rain|coffee|candle|study|reading/i, "slow"],
];
/** (the other new year has "new year" in it too) */
const plain = (words: string) => words.replace(/(?:chinese|lunar) new ?year(?:'?s)?(?: eve)?/gi, "cny").replace(/(?:中国|农历)新年/g, "过年");
/** 新年 is one of two, by the day it's said. */
export const onDay = (words: string, m: number, d: number) => words.replace(/(中国|农历)?新年(?!前夜)/g, (all, whose: string | undefined) => (whose ? all : m === 2 || (m === 1 && d > 5) ? "过年" : "跨年"));

const HAN = /\p{Script=Han}/u;
type Song = readonly [yt: string, t: string, a: string, moods: string];

const BANDS = new Set(["Beyond", "五月天", "伍佰", "信乐团", "飞儿乐团", "苏打绿", "逃跑计划", "告五人", "Queen", "Journey", "Bon Jovi", "The Killers", "Coldplay", "a-ha", "Europe", "OneRepublic", "Maroon 5", "Oasis", "Eagles", "茄子蛋", "动力火车"]);
const TEARS = new Set(["后来", "体面", "说好不哭", "可惜没如果", "可惜不是你", "分手快乐", "泡沫", "演员", "十年", "我怀念的", "突然好想你", "离歌", "以后别做朋友", "怎么了", "说散就散", "明年今日", "爱情转移", "修炼爱情", "童话", "冰雨", "过火", "新不了情", "说好的幸福呢", "搁浅", "安静", "算什么男人", "人质", "听海", "连名带姓", "手放开", "痴心绝对", "他一定很爱你", "你就不要想起我", "给我一个理由忘记", "失恋无罪", "好心分手", "绝口不提爱你", "你怎么舍得我难过", "爱上一个不回家的人", "认错", "把悲伤留给自己", "亲爱的你怎么不在身边", "甲乙丙丁", "嘉宾", "再见只是陌生人", "我难过", "爱错", "在加纳共和国离婚", "年少有为", "一路向北", "退后", "枫", "开不了口", "珊瑚海", "不该", "龙卷风", "回到过去", "明明就", "千里之外", "雨天", "开始懂了", "原来你什么都不要", "剪爱", "倒带", "戒烟", "对等关系", "热带雨林", "眼底星空", "阴天", "爱我别走", "如果可以", "挚友", "再见", "你，好不好？", "如果雨之后", "寂寞寂寞就好", "还是要幸福", "想你的夜", "泪桥", "白玫瑰", "温柔", "你不是真正的快乐", "错位时空", "可不可以", "一眼瞬间", "你是我胸口永远的痛", "其实你心里有没有我", "练习", "忘记你我做不到", "一场游戏一场梦", "忘了你忘了我", "不让我的眼泪陪我过夜", "伤心太平洋", "让我欢喜让我忧", "领悟", "梦醒时分", "哭砂", "后来的我们", "从前说", "清空", "晚安", "天后", "我好想你", "只是太爱你", "凌晨三点钟", "无底洞", "独家记忆", "失恋阵线联盟", "爱的代价", "祝福", "吻别", "忘情水", "心太软", "味道", "漠河舞厅", "记事本", "普通朋友", "你把我灌醉", "浪人情歌", "跳楼机", "爱人错过", "好不容易", "刚刚好", "绅士", "广岛之恋", "匆匆那年", "爱如潮水", "口是心非", "白月光与朱砂痣", "水中花", "Flowers", "New Rules", "Don't Start Now", "Beautiful Things", "Someone Like You", "Someone You Loved", "drivers license", "Let Her Go", "Stay With Me", "I Will Always Love You", "Bleeding Love", "Cry Me a River", "good 4 u", "Need You Now", "Talking to the Moon", "deja vu", "Story of My Life"]);
/** (no song about breaking up at a birthday, a wedding or with the children, unless they said so; nor for two at home, or with people from work) */
const GLAD: Kind[] = ["bday", "duet", "kids", "xmas", "nye", "cny"];
const COMPANY = /两个人|二人世界|[男女]朋友|老[公婆]|年会|公司|同事|\b(?:girl|boy)friend|\bwife\b|\bhusband\b|\boffice\b|coworker|colleague/i;
const isOf = ([, t, a, moods]: Song, k: Kind) => {
  const has = (m: string) => moods.split(" ").includes(m);
  if (k === "rock") return BANDS.has(a) && !has("slow");
  if (k === "sad") return TEARS.has(t);
  if (k === "zh") return inChinese(t, a) && !has("yue") && (has("ktv") || has("hot"));
  return has(k);
};

/** The kinds of songs that were said, as they're said. */
function saidIn(words: string): Kind[] {
  const w = plain(words);
  const at = SAYS.flatMap(([re, m]) => {
    const i = w.search(re);
    return i < 0 ? [] : [[i, m] as const];
  }).sort((a, b) => a[0] - b[0]);
  return [...new Set(at.map((x) => x[1]))];
}
/** The kinds of songs in what was said, as they're said; none: popular ones, then sing-alongs. */
export function moodsIn(words: string): Kind[] {
  const said = saidIn(words);
  if (!said.length) return ["hot", "ktv"];
  // (a party of one kind of guest still wants songs everyone knows; a quiet night wants it quiet, and so do two people in love)
  const [k] = said;
  return said.length > 1 || k === "slow" ? said : [k, k === "sad" || (k === "duet" && !/对唱|duet/i.test(words)) ? "slow" : k === "party" || k === "ktv" ? "hot" : "ktv"];
}

/** What people call a singer, when it isn't the name our songs have. */
const CALLED: [RegExp, string][] = [
  [/周董|杰伦|jay chou/i, "周杰伦"],
  [/\beason\b/i, "陈奕迅"],
  [/\bmayday\b/i, "五月天"],
  [/\bjolin\b/i, "蔡依林"],
  [/\bjj lin\b|\bJJ\b(?!['’])/, "林俊杰"],
  [/\bg\.?e\.?m\b/i, "邓紫棋"],
  [/阿妹|\ba-?mei\b/i, "张惠妹"],
  [/华仔|andy lau/i, "刘德华"],
  [/歌神|jacky cheung/i, "张学友"],
  [/leslie cheung/i, "张国荣"],
  [/teresa teng/i, "邓丽君"],
  [/faye wong/i, "王菲"],
  [/霉霉|泰勒|\btaylor\b(?!['’])/i, "Taylor Swift"],
  [/水果姐/, "Katy Perry"],
  [/火星哥/, "Bruno Mars"],
  [/黄老板/, "Ed Sheeran"],
  [/碧梨/, "Billie Eilish"],
  [/\bgaga\b/i, "Lady Gaga"],
  [/粉墨/, "BLACKPINK"],
  [/防弹/, "BTS"],
  [/\bMJ\b/, "Michael Jackson"],
  [/皇后乐队|(?:^|play |some |all |love |just )Queen\b/, "Queen"],
];
/** (nobody's name, or a word people say for something else, or a guest's own) */
const NOBODY = new Set(["Christmas", "New Year", "Your Birthday", "Europe", "Queen", "Usher", "Journey", "Twins", "JC", "LISA", "Encanto", "格格", "大壮", "儿歌", "新年歌", "民乐", "宝宝巴士", "群星", "娃娃", "黎明", "TANK", "TLC", "MAGIC!", "Jessi", "5566"]);
/** Singers of ours named in what was said, in that order, and what they were called there. */
export function singersIn(songs: readonly Song[], words: string): { a: string; said: string }[] {
  const low = words.toLowerCase();
  const ours = new Set(songs.map((s) => s[2]));
  const at = new Map<string, [at: number, said: string]>();
  for (const a of ours) {
    if (NOBODY.has(a)) continue;
    const i = low.indexOf(a.toLowerCase());
    // (a Latin name is a word of its own)
    if (i >= 0 && (HAN.test(a) || (!/[a-z0-9]/.test(low[i - 1] ?? "") && !/[a-z0-9]/.test(low[i + a.length] ?? "")))) at.set(a, [i, a]);
  }
  for (const [re, a] of CALLED) {
    const m = re.exec(words);
    if (m && ours.has(a) && !at.has(a)) at.set(a, [m.index, m[0]]);
  }
  return [...at]
    .sort((x, y) => x[1][0] - y[1][0])
    .map(([a, [, said]]) => ({ a, said }))
    .slice(0, 4);
}
/** nothing but that singer; half of each */
const ONLY = /专场|只[听放要想唱]|全是|全部|\bonly\b|\ball\b|nothing but|\bjust\b/i;
const MIXED = /一半|各半|混着|混搭|\bhalf\b|\bmix|\bboth\b/i;

/** Most songs a list has of a day's own. */
const FEW: Partial<Record<Kind, number>> = { bday: 1, xmas: 3, nye: 3, cny: 4 };

/** Kinds the whole list is of once they're said, however many are: with parents there, all of it is old, the slow ones too; old English songs are both. */
const WHOLE: Kind[][] = [["en", "zh", "yue", "kpop"], ["old"], ["rock"], ["sad"], ["duet"], ["party"]];
/** (a language only when songs in it were asked for: a guest who speaks it has a share) */
const SUNG: Partial<Record<Kind, RegExp>> = { en: /英文|english/i, zh: /中文|国语|华语|mandarin|mandopop|c-?pop/i, yue: /粤语|广东话|白话|canton/i };

/**
 * A list from the words alone: a singer who was named first, then each kind that was said has its
 * share, in that order (half and half: turn about), all of it of the kinds that hold for the whole
 * night. `zh`: the page's language goes first.
 */
export function planOf(songs: readonly Song[], words: string, zh: boolean, avoid: ReadonlySet<string> = new Set(), rand: () => number = Math.random): Song[] {
  const stars = singersIn(songs, words).map((x) => x.a);
  const said = saidIn(words);
  const glad = !said.includes("sad") && (said.some((k) => GLAD.includes(k)) || COMPANY.test(words));
  // (just a singer: what goes with them is more of what they mostly sing)
  const most = (a: string, is: (s: Song) => boolean) => songs.filter((s) => s[2] === a && is(s)).length * 2 > songs.filter((s) => s[2] === a).length;
  const near = (a: string): Kind => (["kpop", "yue", "old", "rock", "party", "en"] as const).find((m) => most(a, (s) => isOf(s, m))) ?? "ktv";
  const moods: Kind[] = stars.length ? (said.length ? said : [near(stars[0]), "ktv"]) : moodsIn(words);
  // (a day's own songs only on that day, and only as its share; one birthday song is a cake, four are a joke)
  const days = Object.keys(FEW) as Kind[];
  const off = days.filter((k) => !moods.includes(k));
  // the page's language first (on an English page Korean songs before Chinese ones); a named singer's, and a Chinese New Year's, whatever the page
  const han = said.includes("cny") || (stars.length ? most(stars[0], (s) => inChinese(s[1], s[2])) : zh);
  const far = (s: Song) => (inChinese(s[1], s[2]) === han ? (han || isOf(s, "en") ? 0 : 1) : 2);
  let whole = MIXED.test(words) ? [] : moods.filter((k) => (k === "party" ? !moods.includes("slow") : SUNG[k] ? !said.length || SUNG[k].test(words) : WHOLE.flat().includes(k)));
  const suits = (s: Song) => WHOLE.every((one) => !one.some((k) => whole.includes(k)) || one.some((k) => whole.includes(k) && (k === "zh" ? inChinese(s[1], s[2]) && !isOf(s, "yue") : isOf(s, k))));
  const spoken = (k: Kind) => WHOLE[0].includes(k);
  const ours = (s: Song) => whole.some(spoken) || far(s) < 2;
  // (old and Korean: hardly a song is both, so each has its share)
  if (songs.filter((s) => !avoid.has(s[0]) && suits(s) && ours(s)).length < PLAN.songs) whole = [];
  const out: Song[] = [];
  const by = new Map<string, number>();
  const free = (which: (s: Song) => boolean, day = false) => songs.filter((s) => !avoid.has(s[0]) && !out.includes(s) && !(glad && TEARS.has(s[1])) && !(day ? off : days).some((k) => isOf(s, k)) && which(s));
  // (the list has the best known first: a little ahead)
  const at = new Map(songs.map((s, i) => [s, (i / songs.length) * 0.6]));
  const take = (which: (s: Song) => boolean, n: number, { own = false, day = own, sort = far }: { own?: boolean; day?: boolean; sort?: (s: Song) => number } = {}): Song[] => {
    const got: Song[] = [];
    const pool = free(which, day)
      .map((s) => ({ s, k: rand() + at.get(s)! + sort(s) }))
      .sort((a, b) => a.k - b.k);
    for (const { s } of pool) {
      if (got.length >= n) break;
      // (two by one singer at most, unless they were asked for)
      if (!own && (by.get(s[2]) ?? 0) >= 2) continue;
      by.set(s[2], (by.get(s[2]) ?? 0) + 1);
      out.push(s);
      got.push(s);
    }
    return got;
  };
  // how it should sound, next to what it's of: slow English songs rather than any
  const how = moods.filter((k) => ["slow", "ktv", "hot", "party", "duet"].includes(k) && !whole.includes(k));
  const share = (m: Kind, n: number): Song[] => {
    // (the children's birthday song when there are children)
    if (FEW[m]) return take((s) => isOf(s, m), n, { day: true, sort: (s) => far(s) + (m === "bday" && isOf(s, "kids") !== moods.includes("kids") ? 3 : 0) });
    const guest = spoken(m) || m === "kids";
    const is = (s: Song) => isOf(s, m) && (spoken(m) || ours(s));
    const both = (s: Song) => is(s) && suits(s);
    const liked = (s: Song) => (spoken(m) ? 0 : far(s)) + (whole.includes(m) && !how.some((k) => isOf(s, k)) ? 0.7 : 0);
    return take(guest && free(both).length < n * 2 ? is : both, n, { sort: liked });
  };
  // all of it theirs, or most of it, or half when more was said
  const theirs = !stars.length ? 0 : ONLY.test(words) ? PLAN.songs : said.length ? PLAN.songs / 2 : 5;
  stars.forEach((a, i) => take((s) => s[2] === a, Math.ceil((theirs - out.length) / (stars.length - i)), { own: true }));
  const parts = moods.map((m, i) => share(m, Math.min(FEW[m] ?? PLAN.songs, Math.ceil((PLAN.songs - out.length) / (moods.length - i)))));
  if (MIXED.test(words) && parts.length > 1) {
    const mine = out.slice(0, out.length - parts.flat().length);
    const turns = parts[0].flatMap((_, i) => parts.flatMap((p) => (p[i] ? [p[i]] : [])));
    out.splice(0, out.length, ...mine, ...turns, ...parts.flat().filter((s) => !turns.includes(s)));
  }
  // short of some: more of what was said, then what everyone knows (a quiet night stays quiet), in whatever language if it must
  const left = () => PLAN.songs - out.length;
  const calm = moods.every((m) => m === "slow" || m === "sad");
  const known = (s: Song) => /\b(slow|ktv|hot)\b/.test(s[3]) && !(calm && isOf(s, "party"));
  take((s) => suits(s) && ours(s) && moods.some((m) => !FEW[m] && isOf(s, m)), left());
  for (const m of moods) if (!FEW[m]) take((s) => isOf(s, m) && (spoken(m) || ours(s)), left());
  take((s) => known(s) && ours(s), left());
  take(known, left());
  return out.slice(0, PLAN.songs);
}

const NAMES: Record<Kind, [name: Two, say: Two]> = {
  hot: [{ zh: "今晚就听这些", en: "Tonight's hits" }, { zh: "最近大家都在听的，先来几首", en: "The ones everybody's playing. Here we go" }],
  xmas: [{ zh: "圣诞快乐局", en: "Christmas night" }, { zh: "圣诞快乐，铃铛先响起来", en: "Merry Christmas! Let's hear those bells" }],
  nye: [{ zh: "跨年倒数局", en: "Countdown night" }, { zh: "今年最后几首歌，大声点", en: "The last songs of the year. Make them loud" }],
  cny: [{ zh: "过年热闹局", en: "New Year, all together" }, { zh: "过年就要热热闹闹，音响开大", en: "New Year's no time to be quiet. Turn it up" }],
  bday: [{ zh: "寿星最大局", en: "Birthday night" }, { zh: "今晚寿星最大，歌都是给你的", en: "It's your night. These are all for you" }],
  ktv: [{ zh: "人人都会唱", en: "Everyone sings" }, { zh: "这几首没有人不会，话筒传起来", en: "You all know these. Pass the mic" }],
  party: [{ zh: "嗨到停不下来", en: "Up all night" }, { zh: "椅子收一收，今晚没人坐着", en: "Move the chairs. Nobody's sitting tonight" }],
  en: [{ zh: "英文金曲局", en: "All in English" }, { zh: "这几首英文歌，会哼就行", en: "Sing it, hum it, fake it. All welcome" }],
  yue: [{ zh: "粤语老友局", en: "Cantopop night" }, { zh: "粤语歌一响，老友都坐近点", en: "Cantopop's on. Old friends, come closer" }],
  kpop: [{ zh: "K-pop 之夜", en: "K-pop night" }, { zh: "会跳的站前面，不会的跟着晃", en: "Dancers up front. Everyone else, just bounce" }],
  duet: [{ zh: "两个人唱的", en: "Songs for two" }, { zh: "一个人唱不了，快找个搭档", en: "You can't sing these alone. Grab a partner" }],
  zh: [{ zh: "华语金曲局", en: "Mandopop night" }, { zh: "华语金曲，张口就来", en: "Mandopop. Sing what you can" }],
  rock: [{ zh: "摇滚现场", en: "Rock night" }, { zh: "吉他插上，音量往上推", en: "Guitars in, volume up" }],
  sad: [{ zh: "哭完就好", en: "Let it all out" }, { zh: "想哭就哭，唱完这几首就好了", en: "Go on, cry. A few songs and it's better" }],
  slow: [{ zh: "慢慢听，慢慢聊", en: "Slow and sweet" }, { zh: "先坐下，吃点喝点，慢慢来", en: "Sit down, eat something. No rush tonight" }],
  old: [{ zh: "爸妈也会唱", en: "Mom and Dad's hits" }, { zh: "先放爸妈那会儿的歌，会唱的都跟上", en: "Mom and Dad's songs first. Sing if you know them" }],
  kids: [{ zh: "一家老小局", en: "The whole family" }, { zh: "小朋友先唱，大人在后面跟着", en: "Kids sing first. Grown-ups, keep up" }],
};
/** (old songs with no one's parents there) */
const ELDERS = /爸|妈|父母|长辈|老人|爷爷|奶奶|外公|外婆|叔叔|阿姨|parents?|mom|dad|grand/i;
const OLDIES: [name: Two, say: Two] = [{ zh: "老歌局", en: "Throwback night" }, { zh: "老歌一响，大家都年轻了", en: "Old songs on. Everyone's young again" }];
/** (a little air between Chinese and a Latin name) */
const next = (a: string, b: string) => a + (HAN.test(a.at(-1) ?? "") === HAN.test(b[0] ?? "") ? "" : " ") + b;
const named = (words: string, songs: readonly Song[]): [name: Two, say: Two] => {
  const day = saidIn(words).find((k) => FEW[k]);
  if (day) return NAMES[day];
  const [one, two] = singersIn(songs, words);
  if (one) {
    // (as they called them, on an English page: Jay Chou, not 周杰伦)
    const en = (x: { a: string; said: string }) => (HAN.test(x.a) && !HAN.test(x.said) ? x.said : x.a);
    const zh = two ? next(next(one.a, "和"), two.a) : one.a;
    const who: Two = { zh: two ? zh : next(zh, "专场"), en: two ? `${en(one)} & ${en(two)}` : `${en(one)} night` };
    if (Array.from(who.zh).length <= PLAN.name && who.en.length <= PLAN.name * 2) return [who, { zh: `${next("点名要听", zh)}，这就来`, en: `You asked for ${two ? `${en(one)} and ${en(two)}` : en(one)}. Coming right up` }];
  }
  const kind = moodsIn(words)[0];
  return kind === "old" && !ELDERS.test(words) ? OLDIES : NAMES[kind];
};
/** What a list picked by the rules is called, and what the DJ says with it: after the singer who was named, else the first thing that was said. */
export const planName = (words: string, songs: readonly Song[] = []) => named(words, songs)[0];
export const planSay = (words: string, songs: readonly Song[] = []) => named(words, songs)[1];
