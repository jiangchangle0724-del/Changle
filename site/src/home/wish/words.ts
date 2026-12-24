import type { Lang } from "../../i18n";
import type { Wish } from "../../shared/wish";
import { homeSeason } from "../../router";
import { paperOf } from "./jar/papers";

/** Everything the wish page says, in both languages (docs/DESIGN.md: short, plain, one thing a sentence). */
export type T = Record<Lang, string>;
const t = (zh: string, en: string): T => ({ zh, en });

export const W = {
  /** the page's name while the site wears its Christmas skin (lib/skin.ts) */
  xmas: t("圣诞想玩什么？", "A Christmas wish?"),
  sub: t("写一句就行。想要的人多，就先做。", "One line is enough. The most wanted gets built first."),
  shake: t("摇一颗", "Shake"),
  next: t("换一颗", "Another"),
  wish: t("许个愿", "Make a wish"),
  all: t("看大家的", "See all"),
  share: t("分享", "Share"),
  want: t("我也想要", "I want this"),
  /** on a wish nobody has lit yet */
  first: t("想要", "Want"),
  wanted: t("想要", "Wanted"),
  back: t("放回罐子里", "Put it back"),
  more: t("看完整的愿望", "Read the whole wish"),
  tilt: t("打开摇一摇", "Let me shake my phone"),
  tilted: t("摇一摇手机试试", "Now shake your phone"),
  noTilt: t("手机没让用摇一摇，点「摇一颗」也一样。", "Your phone said no. The button works just as well."),
  house: t("站里的点子", "Our own idea"),
  yours: t("你许的", "Your wish"),
  someone: t("有人许的", "Someone's wish"),
  planned: t("在做了", "Being built"),
  done: t("做好了", "Live now"),
  inJar: t("在罐子里", "In the jar"),
  play: t("去玩", "Play it"),
  open: t("打开", "Open it"),
  mine: t("我许的愿", "My wishes"),
  everyone: t("大家想要的", "What people want"),
  everyoneHint: t("想要哪个，就点亮它的星星。", "Want one too? Light its star."),
  made: t("已经成真的", "Wishes that came true"),
  showAll: t("看全部 {n} 个", "Show all {n}"),
  offline: t("愿望没取回来，检查一下网络。", "Couldn't fetch the wishes. Check your connection."),
  again: t("再试一次", "Try again"),
  slowDown: t("点得太快了，过一会儿再来。", "That's a lot at once. Try again in a bit."),
  failed: t("没成功，检查一下网络。", "That didn't go through. Check your connection."),
  // the sheet it is written in
  ask: t("想玩什么，或者想要什么工具？", "What would you like to play, or to have?"),
  placeholder: t("比如：狼人杀，\n每人用自己的手机", "Say: Werewolf, everyone on their own phone"),
  stuck: t("没想好？点一个开头", "Not sure yet? Start with one of these"),
  detail: t("再说细一点", "Say a little more"),
  detailHint: t("怎么玩、几个人、在哪玩，想到什么写什么", "How it goes, how many, where: whatever comes to mind"),
  name: t("你的名字（可以不写，写了大家都看得到）", "Your name (if you like: everyone will see it)"),
  send: t("放进罐子", "Into the jar"),
  sending: t("正在折星星", "Folding it into a star"),
  left: t("还能写 {n} 个字", "{n} characters left"),
  exists: t("这个已经能玩了", "You can already play this"),
  existsTool: t("这个已经有了", "We already have this"),
  similar: t("有人许过差不多的", "Someone wished for this"),
  tooShort: t("再多写一两个字。", "Write a little more."),
  tooLong: t("写短一点，最多 80 个字。", "A bit shorter: 80 characters at most."),
  links: t("别写链接、电话和微信号，愿望谁都看得到。", "Leave out links, phone numbers and contact names: everyone can read a wish."),
  // after
  landed: t("进罐子了", "It's in the jar"),
  landedSame: t("有人许过一样的，给它点亮了", "Someone wished for the same, so we lit theirs"),
  landedHint: t("叫朋友来点亮，想要的人多就先做。", "Ask friends to light it. The most wanted gets built first."),
  ask4: t("叫朋友来点亮", "Ask friends"),
  tell: t("做好了告诉我", "Tell me when it's live"),
  telling: t("做好那天会发一封邮件给你", "You'll get one email the day it's live"),
  untell: t("不用告诉我了", "Don't email me"),
  signIn: t("登录就能告诉你，愿望成真还送金色头像框", "Sign in to hear about it. A wish that comes true earns a gold frame"),
  copied: t("链接复制好了，发给朋友吧", "Link copied. Send it to your friends"),
  held: t("先只有你看得到，站长看过就放出来。", "Only you can see it until we've had a look."),
  heldOwner: t("现在只有许的人和你看得到。", "Only its writer and you can see it for now."),
  takeOut: t("从罐子里拿走", "Take it out of the jar"),
  takeOutSure: t("真的拿走？", "Take it out for good?"),
  gone: t("拿走了", "It's out of the jar"),
  notHere: t("这个愿望不在罐子里了。", "That wish isn't in the jar any more."),
  // it came true
  true: t("你许的愿成真了", "Your wish came true"),
  trueName: t("「{w}」", "\"{w}\""),
  trueBody: t("做好了，谢谢你的点子。", "It's live. Thank you for the idea."),
  trueGift: t("登录领金色头像框和三套限量服饰", "Sign in for your gold frame and the limited outfits"),
  // the tip
  tip: t("请 Steve 喝一杯", "Buy Steve a drink"),
  tipLine: t("网站免费，没有广告，靠大家打赏", "Free, no ads. Tips keep it going"),
} satisfies Record<string, T>;

/** the page's own name, which follows the season */
export function title(now: Date): T {
  const s = homeSeason(now);
  if (s === "nye") return t("新的一年，想玩什么？", "A wish for next year?");
  if (s === "cny") return t("过年想玩什么？", "A New Year wish?");
  return t("想玩什么？许个愿", "What shall we play?");
}

export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));

/** a wish in the reader's language, if anyone has put it into it */
export const said = (w: Pick<Wish, "text" | "zh" | "en">, lang: Lang) => (lang === "zh" ? w.zh : w.en) || w.text;

/** what the way to it says: a game is played, a tool is opened */
export const goTo = (made: string, lang: Lang) => W[made.startsWith("/g/") ? "play" : "open"][lang];

/** which paper it is folded from */
export const paper = (w: Pick<Wish, "id" | "paper">) => w.paper ?? paperOf(w.id);

/** whose it is, in a few words */
export function whose(w: Wish, lang: Lang): string {
  if (w.mine) return W.yours[lang];
  if (w.house) return W.house[lang];
  if (w.name) return lang === "zh" ? `${w.name} 许的` : `${w.name}'s wish`;
  return W.someone[lang];
}

/** What to begin with, for someone who doesn't know what to write: what the button says, and what a tap puts in the box. */
const start = (zh: string, en: string, whole: string) => ({ say: t(zh, en), put: t(zh, whole) });
export const STARTS = [
  start("十个人一起玩的", "For ten people", "A game for ten people"),
  start("带孩子也能玩的", "Kids can join in", "A game kids can join in"),
  start("不喝酒也好玩的", "No drinking", "A game that's fun without drinking"),
  start("过年全家一起玩的", "New Year with family", "A game for the whole family at New Year"),
  start("只有两个人也能玩的", "Just two of us", "A game for just the two of us"),
  start("吃火锅的时候玩的", "Over hot pot", "A game to play over hot pot"),
];
