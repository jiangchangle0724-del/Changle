/**
 * 弹幕 at every table (Steve, 2026-12-25: 「玩家在可以发弹幕的游戏里面应该能发更多不同的弹幕，特效，也可以自定义文字，也设计一系列有趣的带声音有趣
 * 搞怪的弹幕，用minimax去录音。玩家也可以更改自己的角色的心情」): what there is to send from a phone, and how somebody feels. Pure: the
 * room, the phones and the big screen all use it. 打碟 has its own (shared/dj/danmu.ts), and its sound board is everybody's.
 */
import type { T } from "../i18n";

/** How a line comes across the screen (online/loud/loud.css). A new one goes at the end; a screen that doesn't know it flies it plainly. */
export const STYLES = ["plain", "big", "fire", "rainbow", "wave", "shake", "spin", "flip"] as const;
export type Style = (typeof STYLES)[number];
export const STYLE_NAMES: Record<Style, T> = {
  plain: { zh: "普通", en: "Plain" },
  big: { zh: "砸下来", en: "Slam" },
  fire: { zh: "着火", en: "On fire" },
  rainbow: { zh: "彩虹", en: "Rainbow" },
  wave: { zh: "蹦蹦跳", en: "Bouncy" },
  shake: { zh: "发抖", en: "Shaky" },
  spin: { zh: "打滚", en: "Rolling" },
  flip: { zh: "倒着", en: "Upside down" },
};

export const LOUD = {
  /** the most characters a line of one's own has */
  chars: 24,
  /** a phone's lines, one per gapMs; one with a voice, or a sound, takes longer */
  gapMs: 1100,
  voiceMs: 2600,
  /** (the room lets one by that much early: the network bunches taps) */
  slackMs: 150,
  /** the same voice from anybody, once per roomMs (a table all on one button is one) */
  roomMs: 1500,
  /** from a tap to its voice or sound, so that every screen that plays it plays it together */
  aheadMs: 260,
  /** how long a mood lasts, unless it's changed, and how soon it can be */
  feelMs: 300_000,
  feelGapMs: 400,
};

/** Ready lines, by what they are for. Theirs to send with one tap; the emoji come out as the site's own toys. */
export const READY: { id: string; name: T; lines: T[] }[] = [
  {
    id: "up",
    name: { zh: "夸", en: "Praise" },
    lines: [
      { zh: "太牛了", en: "Legend" },
      { zh: "这波我服", en: "I bow to that" },
      { zh: "今晚你最靓", en: "You own tonight" },
      { zh: "请收下我的膝盖", en: "I'm on my knees" },
      { zh: "天选之子", en: "The chosen one" },
      { zh: "帅到我了", en: "That was slick" },
    ],
  },
  {
    id: "stir",
    name: { zh: "起哄", en: "Stir" },
    lines: [
      { zh: "哟哟哟", en: "Ooooh" },
      { zh: "在一起！在一起！", en: "Kiss! Kiss!" },
      { zh: "有故事啊", en: "There's a story here" },
      { zh: "我都看见了", en: "I saw that" },
      { zh: "脸红了脸红了", en: "Somebody's blushing" },
      { zh: "再来一个", en: "Do another one" },
    ],
  },
  {
    id: "rush",
    name: { zh: "催", en: "Hurry" },
    lines: [
      { zh: "快点快点", en: "Come on, come on" },
      { zh: "花都谢了", en: "I'm growing old here" },
      { zh: "想什么呢", en: "Hello? Anyone in?" },
      { zh: "别上厕所了", en: "Get off the toilet" },
      { zh: "我数到三", en: "I'm counting to three" },
      { zh: "手机放下", en: "Put your phone down" },
    ],
  },
  {
    id: "sour",
    name: { zh: "嘴硬", en: "Excuses" },
    lines: [
      { zh: "我让你的", en: "I let you win" },
      { zh: "手滑了", en: "My finger slipped" },
      { zh: "我还没发力", en: "I wasn't even trying" },
      { zh: "网卡了", en: "It was the Wi-Fi" },
      { zh: "这局不算", en: "That one doesn't count" },
      { zh: "太阳晃我眼睛", en: "The sun was in my eyes" },
    ],
  },
  {
    id: "drink",
    name: { zh: "酒桌", en: "Drinks" },
    lines: [
      { zh: "满上满上", en: "Fill it up" },
      { zh: "你杯子里是水吧", en: "That's water, isn't it" },
      { zh: "感情深一口闷", en: "Bottoms up, old friend" },
      { zh: "我没醉", en: "I'm not drunk" },
      { zh: "扶我起来我还能喝", en: "Help me up. One more" },
      { zh: "谁把我的酒喝了", en: "Who drank my drink?" },
    ],
  },
  {
    id: "toys",
    name: { zh: "表情", en: "Toys" },
    lines: [
      { zh: "🔥🔥🔥", en: "🔥🔥🔥" },
      { zh: "😂😂😂", en: "😂😂😂" },
      { zh: "👏👏👏", en: "👏👏👏" },
      { zh: "❤️❤️❤️", en: "❤️❤️❤️" },
      { zh: "🍻🍻🍻", en: "🍻🍻🍻" },
      { zh: "🎉🎉🎉", en: "🎉🎉🎉" },
    ],
  },
];

/** How somebody's 团子 feels, for as long as LOUD.feelMs (online/table/Feel.tsx says what each does to it). */
export const FEELS = ["rage", "cry", "love", "shy", "smug", "rich", "drunk", "hyped", "frozen", "stone", "ghost", "sleepy"] as const;
export type Feel = (typeof FEELS)[number];
export const FEEL_NAMES: Record<Feel, T> = {
  rage: { zh: "暴怒", en: "Furious" },
  cry: { zh: "大哭", en: "Bawling" },
  love: { zh: "恋爱了", en: "In love" },
  shy: { zh: "害羞", en: "Shy" },
  smug: { zh: "得意", en: "Smug" },
  rich: { zh: "发财了", en: "Rich" },
  drunk: { zh: "喝高了", en: "Tipsy" },
  hyped: { zh: "打鸡血", en: "Hyped" },
  frozen: { zh: "冻住了", en: "Frozen" },
  stone: { zh: "石化", en: "Stunned" },
  ghost: { zh: "灵魂出窍", en: "Out of body" },
  sleepy: { zh: "困了", en: "Sleepy" },
};

/**
 * The ones with a voice (scripts/loud_voices.ts, MiniMax; public/sounds/loud/<zh|en>/<id>.mp3). `toy`: what stands beside it
 * (art/v1/thumb); `feel`: what it does to whoever sends it, for as long as it is up.
 */
export type Voiced = T & { id: string; toy: string; style: Style; feel?: Feel };
export const VOICED: Voiced[] = [
  { id: "case", zh: "服务员！再来一箱！", en: "Waiter! Another case!", toy: "cheers", style: "big", feel: "drunk" },
  { id: "thatsall", zh: "就这？就这？", en: "That's it? That's all?", toy: "taunt", style: "wave", feel: "smug" },
  { id: "lalala", zh: "我不听我不听我不听！", en: "La la la! Can't hear you!", toy: "fail", style: "shake", feel: "rage" },
  { id: "forreal", zh: "真的假的？真的假的？", en: "For real? For real for real?", toy: "shock", style: "wave" },
  { id: "rat", zh: "有内鬼！终止交易！", en: "There's a rat! Abort! Abort!", toy: "undercover", style: "shake" },
  { id: "excuse", zh: "你礼貌吗？", en: "Excuse you?", toy: "taunt", style: "big", feel: "rage" },
  { id: "backoff", zh: "退！退！退！", en: "Back! Back! Back off!", toy: "megaphone", style: "shake", feel: "rage" },
  { id: "guys", zh: "家人们！谁懂啊！", en: "You guys. You GUYS!", toy: "megaphone", style: "wave", feel: "cry" },
  { id: "melon", zh: "这瓜，保熟吗？", en: "Is this gossip ripe?", toy: "eat", style: "wave" },
  { id: "spare", zh: "大哥，饶了我吧！", en: "Spare me, boss! Spare me!", toy: "fail", style: "shake", feel: "cry" },
  { id: "takeoff", zh: "芜湖！起飞！", en: "Woo-hoo! Take off!", toy: "rocket", style: "big", feel: "hyped" },
  { id: "first", zh: "我先干了，你们随意！", en: "I drink first. You do whatever!", toy: "cheers", style: "big", feel: "drunk" },
  { id: "luck", zh: "叮！您的好运，已到账。", en: "Ding! Your luck has arrived.", toy: "gift", style: "rainbow", feel: "rich" },
  { id: "danger", zh: "前方高能！非战斗人员，请撤离！", en: "Danger ahead! Civilians, please leave!", toy: "megaphone", style: "fire" },
  { id: "granted", zh: "朕，准了。", en: "The king... approves.", toy: "king", style: "big", feel: "smug" },
  { id: "brothers", zh: "喝！不喝不是兄弟！", en: "Drink! Or we're not brothers!", toy: "cheers", style: "fire", feel: "rage" },
  { id: "teacher", zh: "嘘！老师来了！", en: "Shh! The teacher's coming!", toy: "shock", style: "plain", feel: "frozen" },
  { id: "innocent", zh: "冤枉啊！大人！", en: "I'm innocent, Your Honour!", toy: "drama", style: "shake", feel: "cry" },
  { id: "wrong", zh: "恭喜你！答错了！", en: "Congratulations! Wrong answer!", toy: "popper", style: "rainbow" },
  { id: "pens", zh: "时间到！交卷！", en: "Time's up! Pens down!", toy: "clock", style: "big" },
  { id: "steady", zh: "稳住，稳住，我们能赢！", en: "Steady... steady... we can win this!", toy: "star", style: "fire", feel: "hyped" },
  { id: "run", zh: "快跑！快跑啊！", en: "Run! Run for it!", toy: "imp", style: "shake", feel: "frozen" },
  { id: "hehe", zh: "嘿嘿嘿……", en: "Heh heh heh...", toy: "imp", style: "wave", feel: "smug" },
  { id: "quit", zh: "呜呜呜，我不玩了！", en: "Waaah! I quit!", toy: "fail", style: "spin", feel: "cry" },
];
/** The voice of one, in the listener's language. */
export const voiceUrl = (id: string, lang: "zh" | "en") => `/sounds/loud/${lang}/${id}.mp3`;
