/**
 * Where a short Chinese line may break: a browser breaks Chinese between any two characters, and a title
 * over two lines came out as 「最可能把手 / 机掉进马桶」. The words come from the phone's own dictionary
 * (Intl.Segmenter), put right for the titles it cuts wrong; a phone without one breaks as before. English
 * breaks at its spaces as it is. A title nobody has read before it is on the sign (the AI's, or the table's own) says
 * itself where it breaks (`BREAK`), or is cut by a rule for words the dictionary stops in the middle of.
 */
import { proveOf, TITLES } from "../../data/superlatives";
import { BREAK } from "../../shared/awardsAi";

const dictionary = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("zh", { granularity: "word" }) : null;

/** these end a word, they never start a line */
const ENDS = new Set([..."的了着过地得吗呢吧啊们王奖人家次个号"]);
/**
 * One character by itself after a word is mostly the end of it (手机壳, 专业户, 麦克风, 点歌权: the dictionary stops after two).
 * Not these: they begin what comes next (还在线, 三遍, 名场面). Nor two of them in a row, which are a word of their own (路痴).
 */
const STARTS = new Set([
  ..."最必全不没未别会能可敢肯要该得就还都也再又才只先后刚正很太更真好超每各某哪这那谁你我他她它咱被把让给跟和与或在从向往对比为替用靠按有是像当做变成名主",
  ..."一二两三四五六七八九十百千万几半多少第老小大新旧",
  ..."说吃喝看点拍选打拿带开关买卖玩唱聊写读听走跑睡坐站住去来回上下进出到抢约喊叫哭笑飞追养等找问想爱怕懂学教借欠花赚省躲藏扔丢忘记背骑修洗擦煮烤炒送寄收发挂接摸抱亲咬啃闻尝试穿戴换剪染画录放停退躺蹲跳爬滑摔包挑哄编装搬抓撩喂劝念数起中群",
]);
/** these say where or when what stands before them is: 点单前, 相册里, 结账时 */
const AFTER = new Set([..."里前内间边时"]);
const PARTICLES = new Set([..."的了着过地得吗呢吧啊们"]);
const HAN = "\u3400-\u9fff";
const ALONE = new RegExp(`^[${HAN}]$`);
const WORDY = new RegExp(`[${HAN}]$`);
/** the game's own lines: `KEEP` and `DARED` have put those right, one by one */
const OWN = new Set(TITLES.flatMap((t) => [t.zh, proveOf(t)?.zh ?? ""]));

/** words the dictionary doesn't know, in the titles (data/superlatives.ts) */
const KEEP = ["点外卖", "一屋子猫", "一个人", "朋友圈", "停哪了", "列治文", "加拿大鹅", "大统华", "一整车", "加人队", "第一天", "聊三个人", "夜不归宿", "一夜情", "婚礼上", "艳遇", "在车里", "黄段子", "发错", "家族群", "有一腿", "被爸妈", "谈姐弟恋", "一抽屉", "情趣用品", "多伦多", "睡着", "打电话", "最可能", "人字拖", "表情包", "拖延症", "茶水间", "聚会上", "（你懂的）", "世界杯", "健身卡", "只用了", "一月份", "倒数前", "就睡着", "有大消息"];

/** and in what whoever won is to do about it (来真的, Prove.tsx) */
const DARED = ["两根筷子", "讲讲", "那张床", "现编", "走两步", "甩三圈", "第一首", "常用语", "没喘匀", "往里走", "停在哪", "做得完的", "全桌", "安全词", "闻一闻", "夸一夸", "一句话", "第一句话", "一个词", "一个字", "三个词", "谁最忙", "要多慢有多慢", "到三档", "带货主播", "广告词", "手电", "敲窗", "这件事", "急诊医生", "开场白", "搜索词", "碰个杯", "还是假", "走心", "比个数", "讲清楚"];

/** The parts of a line that stay in one piece; null: break it as the browser does. */
export function partsOf(line: string): string[] | null {
  // (a half that is long can break again, where there is less room than on the sign: under somebody in the photograph)
  if (line.includes(BREAK)) return line.split(BREAK).flatMap((half) => (half.length > 5 ? (partsOf(half) ?? [half]) : [half]));
  if (!dictionary || !/[㐀-鿿]/.test(line)) return null;
  const ours = OWN.has(line);
  /** the places a line may break, counted in characters from its start */
  const at = new Set<number>();
  let i = 0;
  /** what stands before this place is one character by itself, or opens something: it goes with whatever comes next (最可能, 必去) */
  let waiting = false;
  const all = Array.from(dictionary.segment(line), (s) => s.segment);
  for (const [n, segment] of all.entries()) {
    const opens = /^[\p{Ps}\p{Pi}]+$/u.test(segment);
    const mark = !opens && /^[\p{P}\s]+$/u.test(segment);
    const next = all[n + 1] ?? "";
    /** the end of the word before it */
    const tail: boolean = !ours && !waiting && ALONE.test(segment) && WORDY.test(all[n - 1] ?? "") && (AFTER.has(segment) || (!STARTS.has(segment) && (!ALONE.test(next) || STARTS.has(next) || AFTER.has(next) || PARTICLES.has(next))));
    const joins: boolean = i > 0 && (mark || waiting || ENDS.has(segment) || tail);
    if (!joins) at.add(i);
    waiting = opens || (!joins && segment.length === 1);
    i += segment.length;
  }
  for (const word of [...KEEP, ...DARED]) {
    const from = line.indexOf(word);
    if (from < 0) continue;
    for (let k = from + 1; k < from + word.length; k++) at.delete(k);
    if (from > 1) at.add(from);
    const next = line[from + word.length];
    if (next && !ENDS.has(next) && !/\p{P}/u.test(next)) at.add(from + word.length);
  }
  // "10 秒" is one thing
  for (const k of at) if (/\d\s?$/.test(line.slice(0, k))) at.delete(k);
  // nobody ends up alone on the last line
  at.delete(line.length - 1);
  const cuts = [...at].filter((k) => k > 0 && k < line.length).sort((a, b) => a - b);
  return [0, ...cuts].map((k, n) => line.slice(k, cuts[n] ?? line.length));
}
