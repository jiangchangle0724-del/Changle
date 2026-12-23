/*
 * Where a line of giant type may end. Chinese has no spaces, so a browser ends a line anywhere, and at this
 * size 购物｜车里 or 拍｜照 is the first thing a room sees. Answers and prompts break between words only
 * (tests/punchline.test.ts). A browser that doesn't know Chinese words breaks them as it always did.
 */

const HAN = /[\u3005-\u9fff]/;
/** One character with the marks that go with it, or one word of a language with spaces. */
const BITS = /[「『（《“‘]*[\u3005-\u9fff\uff00-\uffef][，。！？、：；」』）》”’…~～]*|[^\s\u3005-\u9fff\uff00-\uffef]+\s*|\s+/g;
export const bitsOf = (text: string): string[] => text.match(BITS) ?? [text];

/** Said as one: a short quote with its marks, and words the browsers' dictionaries cut in half (this deck's, and what people type). */
const WHOLE = new RegExp(
  `(${[
    "「[^「」]{1,7}」|『[^『』]{1,7}』|《[^《》]{1,8}》|“[^“”]{1,7}”|（[^（）]{1,6}）|[ie] 人",
    "第一件事|第[一二三四五六七八九十几]堂课|[一二三四五六七八九十两几]+个[词字]|第[一二三四五六七八九十几][句条次个件天名章课张堂集]|最后一[句条次个件天名集]|[一两三几]句话|[上下]一[句个条张次首道]|[上下]联|[这那]道菜|星期[一二三四五六日天]|周[一二三四五六日末]",
    "家人们|朋友圈|购物车|家族群|已读不回|年夜饭|打工人|神回复|双十一|相亲角|家庭医生|温哥华|列治文|本拿比|大统华|加拿大鹅|超能力|机器人|外卖小哥|外卖员|外卖|备注|片名|运势|网购|美人鱼|年会|团建|入职|爸妈|催婚|小红书|爆款|直播间|主播|霸总|短剧|盲盒|骑手|城里人|魔丸|灵珠|拼好饭|早八课?|租房|路考|特价区|晚点|冲锋衣|瑜伽裤|吉祥话|麻将桌|体重秤|年兽|财神爷|熊孩子|劝退|情人节|纪念日|小时候|表情包|验证码|相册|静音|打印机|纪录片|时光机|全场|全名|选秀|门缝|内侧|惹毛|拉黑|大扫除|闭嘴|圣诞老人|圣诞[树袜灯]|姜饼人|新年愿望|新年计划|一整夜|三小时|走错片场|自言自语|主题曲|微波炉|荒岛|见不得人|过完年|一百万|上新闻|大屏幕?|[看听想说做买找]得[到懂出清]|[看听想说做买找]不[到懂出清]",
    "群主|群聊|前任|现任|隔壁|代驾|网红|摆烂|摸鱼|躺平|上岸|班味|社恐|社死|显眼包|破防|绷不住|绝绝子|笑死|好家伙|离谱|上头|下头|海王|暧昧|舔狗|奶茶|火锅|麻将|红包|拜年|春晚|拍照|合照|自拍|滤镜|大温|天车|没关系|不好意思|对不起|没想到|来不及|怪不得|舍不得|为什么|怎么办|怎么样|什么样|是不是|要不要|能不能|会不会|有没有|好不好|行不行",
  ].join("|")})`,
);
/** Belongs to the word before it: no line starts with one. */
const CLINGS = /^[的地得了着过们吗呢吧啊呀嘛么啦哦哈嘞呗里上下前后内外时个次句条件张份杯口岁号块元人家]$|^的话$/;
/** Closes what is before it. */
const CLOSES = /^[，。！？、：；」』）》”’…～~.,!?:;)\]]+$/;
/** Leads into what comes next (也, 就不, 还是): no line ends with one. */
const LEADS = /^(?:[第不没别很太最更再又也都就还才刚被把跟和与但先在对为给从让替帮用连只每各这那哪某几两一二三四五六七八九十是会能想要该可你我他她它谁]{1,2}|[大小新老好]|.?[不没最很]|[「『（《“‘(\[]+|\d+%?)$/;
const TOKENS = /[\u3005-\u9fff]+|\s+|[「『（《“‘]+|[，。！？、：；」』）》”’…～~]+|[^\s\u3005-\u9fff「『（《“‘，。！？、：；」』）》”’…～~]+/g;
/** Something quoted, longer than a word: one breathes before it (老板说｜「我们是一家人」). */
const QUOTED = /^[「『《“（][^「」『』《》“”（）]{4,}[」』》”）]$/;
/** How many of something, and still no word of what. */
const COUNTS = /[\d一二三两四五六七八九十几半这那每]\s?[个只条张件句本把块杯份道位台间辆部首篇头碗瓶群桌]$/;
/** As long as it gets by sticking together. */
const LONG = 6;

type Cutter = { segment(s: string): Iterable<{ segment: string }> };
let cutter: Cutter | null | undefined;
function cut(text: string): string[] | null {
  if (cutter === undefined) {
    const S = typeof Intl === "undefined" ? undefined : (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: "word" }) => Cutter }).Segmenter;
    cutter = S ? new S("zh", { granularity: "word" }) : null;
  }
  // (最多｜的是: 的 belongs to what is before it, 是 to what is after)
  return cutter && [...cutter.segment(text)].flatMap((x) => (x.segment === "的是" ? ["的", "是"] : [x.segment]));
}

const wide = (s: string) => s.replace(/[^\u3005-\u9fff]/g, "").length;
/** a clause that is over: nothing hangs on that */
const ended = (s: string) => /[，。！？、：；]\s*$/.test(s);

/** 的, 了, 里 after a word (and after a quote however long it is) */
const hangs = (last: string, w: string) => CLINGS.test(w) && (wide(last) <= LONG || /[」』》”]$/.test(last));
/** 第一个｜死的人: what was counted, when it is one character with nothing of its own after it */
const counted = (last: string, w: string, next: string | undefined) =>
  w.length === 1 && HAN.test(w) && !LEADS.test(w) && wide(last) < LONG && COUNTS.test(last) && (next === undefined || CLOSES.test(next) || CLINGS.test(next));

const known = new Map<string, string[]>();
/** The words of a text, each with the marks and the little words that stay with it: a line may end after any of them. */
export function wordsOf(text: string): string[] {
  let words = known.get(text);
  if (!words) {
    // (a screen is drawn many times over with the same few texts)
    if (known.size > 200) known.clear();
    known.set(text, (words = !HAN.test(text) || !cut("") ? bitsOf(text) : find(text)));
  }
  return words;
}

function find(text: string): string[] {
  const out: string[] = [];
  /** the last one still waits for what it leads into: a little word, or one character that is half of a word the dictionary doesn't know (霸｜总) */
  let open = false;
  let little = false;
  const parts = text.split(WHOLE).flatMap((part, i) => (i % 2 ? [part] : (part.match(TOKENS) ?? []).flatMap((t) => (HAN.test(t) ? cut(t)! : [t]))));
  parts.forEach((w, i) => {
    const n = out.length - 1;
    const last = out[n];
    // (一只 counts, it doesn't mean 只 here)
    const leads = LEADS.test(w) && !COUNTS.test(w);
    if (last === undefined) {
      out.push(w);
      open = leads || w.length === 1;
      little = leads;
    } else if (/^\s+$/.test(w)) {
      // (给 Alexandra, 第 30 天: the space doesn't part them)
      out[n] = last + w;
      open &&= little;
    } else if (CLOSES.test(w)) {
      out[n] = last + w;
      open = false;
    } else if (open && QUOTED.test(w) && n > 0 && !ended(out[n - 1]) && wide(out[n - 1]) + wide(last) <= LONG) {
      out.splice(n - 1, 2, out[n - 1] + last, w);
      open = little = false;
    } else if (open && (little || !leads || n === 0 || ended(out[n - 1])) && wide(last) < (leads ? 3 : LONG - 1)) {
      out[n] = last + w;
      open = leads;
      little = leads;
    } else if (!ended(last) && (hangs(last, w) || counted(last, w, parts[i + 1]))) {
      out[n] = last + w;
      open = false;
    } else {
      out.push(w);
      open = leads || (w.length === 1 && HAN.test(w));
      little = leads;
    }
  });
  // (nothing of one character stands alone where a line could leave it: it goes with the word before)
  return out.reduce<string[]>((a, w) => {
    const last = a[a.length - 1];
    if (last !== undefined && wide(w) === 1 && HAN.test(w[0]) && !ended(last) && !/\s$/.test(last) && wide(last) < LONG) a[a.length - 1] = last + w;
    else a.push(w);
    return a;
  }, []);
}

/**
 * How far a line of its own, set in the middle, has to move to look it, in ems: a full-width comma is half
 * empty, so the words before one stand too far to the left (and those after an opening mark, to the right).
 */
export const nudge = (line: string) => (/[，。！？、：；」』）》]\s*$/.test(line) ? 0.25 : 0) - (/^[「『（《]/.test(line) ? 0.25 : 0);

/** A place where a line may end, to a browser, and one where it may not: no width, nothing to see (nor to the owner's 改字: lib/copyPatch.ts). */
const SOFT = "\u200b";
const HARD = "\u2060";
/** More than words and stops. Between plain ones `word-break: keep-all` does it; Safari 26 with it ends a line right after 「 and starts one with 」 or the comma after it. */
const TRICKY = /[^\p{L}\p{N}\s，。！？、：；…]/u;
/** two characters a browser could part, neither of them half of something (an emoji's pieces, an accent) */
const PAIR = /([\p{L}\p{N}\p{P}\p{Sm}\p{Sc}\p{Sk}])(?=([\p{L}\p{N}\p{P}\p{Sm}\p{Sc}\p{Sk}]))/gu;
/** (a letter or a digit of a language with spaces: two of those stay together by themselves) */
const spelled = (c: string) => /[\p{L}\p{N}]/u.test(c) && !/[\u3005-\u9fff\uac00-\ud7af]/.test(c);
const glue = (word: string) => word.replace(PAIR, (a: string, _a: string, b: string) => (spelled(a) && spelled(b) ? a : a + HARD));

/**
 * A text as one piece with the places marked where a line may end, for `word-break: keep-all`; one with a quote
 * or the like in it says where a line may not end too, and needs no such rule (`glued`). As it is when there is nothing to mark.
 */
export function soft(text: string): string {
  // (Wi-｜Fi, T-｜shirt)
  if (!HAN.test(text)) return text.replace(/\b(\w{1,2})-(?=\w)/g, `$1${HARD}-${HARD}`);
  if (!cut("")) return text;
  const words = wordsOf(text);
  return (TRICKY.test(text) ? words.map(glue) : words).join(SOFT);
}
export const glued = (marked: string) => marked.includes(HARD);
/** ...and the text without its marks. */
export const plain = (marked: string) => marked.replace(/[\u200b\u2060]/g, "");
