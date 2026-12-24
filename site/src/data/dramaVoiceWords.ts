import type { T } from "../i18n";
import type { AwardKey } from "../party/drama/awards";

/**
 * 旁白 (Dec 22): what the narrator says, word for word. These, every scene's title, premise and twist, and
 * a famous scene's steps are recorded with a MiniMax voice (scripts/drama_voices.ts, then drama_voice.py); the
 * game plays the recording, and only where there isn't one yet has the browser's own voice say it.
 *
 * Nobody's name is in here: a recording can't know it. The voice stops where the name goes, the light
 * falls on the face, and the room says it.
 */
const t = (zh: string, en: string): T => ({ zh, en });

const N = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"];
const EN = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** How many acts have a number of their own to be announced by. */
export const ACTS = N.length;

/** Through the acts. New lines go at the end. */
export const SHOW = {
  ...(Object.fromEntries(N.map((n, i) => [`act${i + 1}`, t(`第${n}幕。`, `Act ${EN[i]}.`)])) as Record<`act${number}`, T>),
  // what kind of act, when it isn't a scene from the book
  duel: t("演技对决！同一句台词，两种演法。", "An acting duel! One line, two ways to say it."),
  read: t("朗读时间！请把感情，给足！", "Story time! Give it all you've got!"),
  famous: t("名场面！", "A famous scene!"),
  fresh: t("这一出，今晚刚写好，全世界第一次上演！", "Written tonight, for tonight. A world premiere!"),
  // the lots, and the cards
  lots: t("这一幕，谁上台？", "Who's on stage this time?"),
  cards: t("台上的各位，看一眼自己的牌。别让别人看见。", "Actors, have a look at your cards. And keep them to yourselves."),
  pass: t("手机传一圈。上台的，看一眼自己的牌，别让别人看见。", "Pass the phone along. Actors, have a look at your card, and keep it to yourself."),
  action: t("开演！", "Action!"),
  twist: t("剧情反转！", "Plot twist!"),
  free: t("台词念完了。最后一分钟，自由发挥！", "That's the end of the script. One last minute. Make it up!"),
  // what the house does when the curtain comes down
  who: t("好，落幕！坏人是谁？请投票！", "Curtain! So, who did it? Cast your votes!"),
  secret: t("好，落幕！是哪个秘密？请投票！", "Curtain! So, which secret is it? Cast your votes!"),
  stars: t("好，落幕！请打分！", "Curtain! Your stars, please!"),
  hands: t("好，落幕！坏人是谁？想好了，一起指！", "Curtain! So, who did it? Make up your minds, and point!"),
  shout: t("好，落幕！是哪个秘密？想好了，一起喊！", "Curtain! So, which secret is it? Make up your minds, and shout!"),
  // (from the second act on everybody knows what to do: shorter)
  freeAgain: t("最后一分钟，自由发挥！", "One last minute. Make it up!"),
  whoAgain: t("落幕！坏人是谁？", "Curtain! Who did it?"),
  secretAgain: t("落幕！是哪个秘密？", "Curtain! Which secret is it?"),
  // the truth
  truth: t("真相是……", "And the truth is..."),
  caught: t("坏人抓到了！", "Caught in the act!"),
  fooled: t("全场都被骗了！", "You've all been fooled!"),
  out: t("秘密揭晓！", "The secret is out!"),
  best: t("本幕最佳演员！", "Best actor of the act!"),
  // the house calls for something (MOODS in dramaKit.ts, in its order)
  mood0: t("台下点戏：哭着演！", "The house calls for tears!"),
  mood1: t("台下点戏：憋不住笑！", "The house calls for a fit of giggles!"),
  mood2: t("台下点戏：突然暴怒！", "The house calls for sudden fury!"),
  mood3: t("台下点戏：害羞到不行！", "The house calls for painful shyness!"),
  mood4: t("台下点戏：吓坏了！", "The house calls for pure terror!"),
  mood5: t("台下点戏：深情款款！", "The house calls for mad, mad love!"),
  mood6: t("台下点戏：喝高了！", "The house says you're a little tipsy!"),
  mood7: t("台下点戏：慢动作！", "The house calls for slow motion!"),
  again: t("台下点戏：换个说法！", "The house says: put it another way!"),
  // (the paper's: somebody else's voice. It was 「号外！号外！」, and Steve heard 后卫后卫: words anybody knows by ear, Dec 24)
  extra: t("今晚头条，新鲜出炉！", "Extra! Extra!"),
  // a famous scene's original, on the big screen before they act it (看原片)
  original: t("先看一眼原片！", "First, a look at the original!"),
} satisfies Record<string, T>;

/**
 * Each award, up to where the name goes. What it's for is on the screen (awards.ts), and there are under three seconds.
 * (黄金剧组 is 不 NG 挑战's, and its director hands it out: `NG.crew`.)
 */
export const AWARD_WORDS: Record<Exclude<AwardKey, "crew">, T> = {
  busy: t("劳模奖，颁给……", "Hardest Working goes to..."),
  writer: t("金牌编剧，颁给……", "Star Writer goes to..."),
  tomato: t("番茄收割机，颁给……", "Tomato Magnet goes to..."),
  detective: t("神探奖，颁给……", "Top Detective goes to..."),
  eagle: t("火眼金睛，颁给……", "Eagle Eye goes to..."),
  liar: t("最佳骗子，颁给……", "Master of Deception goes to..."),
  fans: t("人气王，颁给……", "Crowd Favourite goes to..."),
  best: t("最后，最佳演员，颁给……", "And finally, Best Actor goes to..."),
};

/**
 * 不 NG 挑战 (Dec 24): the director, who isn't the narrator: another voice (scripts/drama_voice_words.ts), quick, and loud
 * enough for a room that's laughing. New lines go at the end.
 */
export const NG = {
  learn: t("看清楚了吗？赶紧对词！", "Got it? Quick, run your lines!"),
  side0: t("红队，上场！", "Red team, you're on!"),
  side1: t("蓝队，上场！", "Blue team, you're on!"),
  side2: t("绿队，上场！", "Green team, you're on!"),
  side3: t("黄队，上场！", "Yellow team, you're on!"),
  three: t("三！", "Three!"),
  two: t("二！", "Two!"),
  one: t("一！", "One!"),
  action: t("开拍！", "Action!"),
  cut0: t("停！从头再来！", "Cut! From the top!"),
  cut1: t("停，停！再来一条！", "Cut, cut! Do it again!"),
  cut2: t("又停？下一条，怎么演都算！", "Cut! That was the last one. The next take counts!"),
  check: t("演完了？有毛病，现在说！", "Is that it? Anything wrong, say it now!"),
  wrap: t("过！漂亮！", "Got it! Beautiful!"),
  over: t("时间到，收工！", "That's all for today. Pack it up!"),
  fastest: t("最快的一队是……", "And the fastest team is..."),
  crew: t("黄金剧组，颁给……", "Dream Team goes to..."),
} satisfies Record<string, T>;

/** The curtain call. */
export const GALA = {
  pre: t("今晚的演出，到此结束。", "And that's the show."),
  intro: t("欢迎来到，戏精大赏颁奖典礼！", "Welcome to the Drama Queens Awards!"),
  ...(Object.fromEntries(Object.entries(AWARD_WORDS).map(([k, w]) => [`award-${k}`, w])) as Record<`award-${Exclude<AwardKey, "crew">}`, T>),
  credits: t("谢谢今晚的每一位戏精！", "Thank you to every drama queen here tonight!"),
} satisfies Record<string, T>;

export type ShowLine = keyof typeof SHOW | `act${number}`;
export type GalaLine = keyof typeof GALA;
export type NgLine = keyof typeof NG;

/** A scene, opened: its name, then what it's about. */
export const openingOf = (s: { title: T; setup: T }): T => t(`《${s.title.zh}》。${s.setup.zh}`, `${s.title.en}. ${s.setup.en}`);

/** Whether a recording still says what's on the screen: its words' fingerprint, kept with it (dramaVoice.ts). */
export function stamp(words: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < words.length; i++) h = Math.imul(h ^ words.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}
