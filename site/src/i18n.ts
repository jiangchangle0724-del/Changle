export type Lang = "zh" | "en";
export type T = { zh: string; en: string };

export const t = (lang: Lang, s: T) => (lang === "zh" ? s.zh : s.en);

/** The language an address has in front (changle.ca/en/g/undercover): the pages search engines list, in one language each (scripts/found.ts). */
export const langIn = (path: string) => /^\/(zh|en)(?=\/|$)/.exec(path)?.[1] as Lang | undefined;
/** The same address without it. */
export const bare = (path: string) => (langIn(path) ? path.slice(3) || "/" : path);

export const UI = {
  players: { zh: "玩家", en: "Players" },
  playersCount: { zh: "{n} 人", en: "{n} players" },
  done: { zh: "好了", en: "Done" },
  seatN: { zh: "{n}号", en: "Seat {n}" },
  back: { zh: "返回", en: "Back" },
  close: { zh: "关闭", en: "Close" },
  rules: { zh: "玩法", en: "How to play" },
  next: { zh: "下一个", en: "Next" },
  continue: { zh: "继续", en: "Continue" },
  pass: { zh: "放弃，认罚", en: "Pass. Penalty." },
  liftLid: { zh: "点一下揭开", en: "Tap to reveal" },
  tapToReveal: { zh: "点一下揭开", en: "Tap to reveal" },
  yourTurn: { zh: "轮到", en: "Up now" },
  drink: { zh: "喝", en: "Drink" },
  sip: { zh: "喝一口", en: "Take a sip" },
  finish: { zh: "喝一杯", en: "Finish your drink" },
  twoSips: { zh: "喝两口", en: "Two sips" },
  everyoneDrinks: { zh: "全场喝", en: "Everyone drinks" },
  // the same moments when the host has set a penalty of their own instead of drinking
  everyone: { zh: "全场", en: "Everyone" },
  safe: { zh: "免罪", en: "Safe" },
  family: { zh: "全家模式", en: "Family" },
  familyPenalty: { zh: "表演一个小节目", en: "Do a little performance" },
  allAges: { zh: "全家可玩", en: "All ages" },
  penaltyCustom: { zh: "自定义惩罚", en: "Custom penalty" },
  penaltyCustomPlaceholder: { zh: "比如：做十个深蹲", en: "e.g. ten squats" },
  sound: { zh: "声音", en: "Sound" },
  music: { zh: "背景音乐", en: "Background music" },
  settings: { zh: "设置", en: "Settings" },
  language: { zh: "语言", en: "Language" },
  pickOne: { zh: "指定一个人", en: "Pick someone" },
  spin: { zh: "转一个", en: "Spin" },
  spinning: { zh: "转着呢", en: "Spinning" },
  start: { zh: "开始", en: "Start" },
  score: { zh: "分", en: "pts" },
  responsible: { zh: "喝酒不开车，玩得开心。", en: "Don't drink and drive. Have fun." },
  adultsOnly: { zh: "仅限成年人", en: "Adults only" },
  mild: { zh: "温和", en: "Mild" },
  spicy: { zh: "辣", en: "Spicy" },
  heat: { zh: "尺度", en: "Level" },
  // Game names (one-phone screens read these)
  gameRogue: { zh: "流氓十三张", en: "Rogue Thirteen" },
  gameTruth: { zh: "真心话大冒险", en: "Truth or Dare" },
  gameUndercover: { zh: "谁是卧底", en: "Undercover" },
  gameDraw: { zh: "你画我猜", en: "Draw & Guess" },
  gameKing: { zh: "国王游戏", en: "King's Game" },
  gamePrompts: { zh: "我从来没有", en: "Never Have I Ever" },
  gameDice: { zh: "七八九", en: "Seven Eight Nine" },
  gameWheel: { zh: "命运转盘", en: "Wheel of Fate" },

  /* ---------- home ---------- */
  openPick: { zh: "{name}，打开游戏卡", en: "{name}, open game card" },
  games: { zh: "玩游戏", en: "Games" },
  playersRange: { zh: "{min} 到 {max} 人", en: "{min} to {max} players" },
  playersExactly: { zh: "{n} 人", en: "{n} players" },
  toWishlist: { zh: "去许愿罐", en: "Open the wish jar" },
  noGames: { zh: "没有合适的游戏，换个筛选试试。", en: "No games match. Try another filter." },

  /* ---------- tip ---------- */
  tip: { zh: "打赏", en: "Tip" },
  tipTitle: { zh: "请 Steve 喝一杯", en: "Buy Steve a drink" },
  tipTo: { zh: "转到这个邮箱", en: "Send to" },
  tipCopy: { zh: "复制邮箱", en: "Copy email" },
  tipCopied: { zh: "复制好了", en: "Copied" },
  tipPending: { zh: "收款邮箱还在设置，过几天再来。", en: "The e-Transfer address is being set up. Check back soon." },

  /* ---------- online tables ---------- */
  online: { zh: "联机", en: "Online" },
  onlineTitle: { zh: "联机开一桌", en: "Play online" },
  yourName: { zh: "你的名字", en: "Your name" },
  openTable: { zh: "开一桌", en: "Open a table" },
  haveCode: { zh: "朋友已经开桌了？输入桌号", en: "A friend opened one? Enter the code" },
  reconnecting: { zh: "网断了，正在重连", en: "Connection lost. Reconnecting" },
  retryNow: { zh: "马上重试", en: "Retry now" },
  invite: { zh: "叫人", en: "Invite" },
  copyLink: { zh: "复制链接", en: "Copy link" },
  copied: { zh: "复制好了", en: "Copied" },
  share: { zh: "发给朋友", en: "Send to friends" },
  thisTable: { zh: "这桌", en: "This table" },
  you: { zh: "你", en: "you" },
  host: { zh: "主人", en: "Host" },
  away: { zh: "暂离", en: "away" },
  makeHost: { zh: "让 TA 当主人", en: "Make host" },
  kick: { zh: "请出去", en: "Remove" },
  stay: { zh: "留下", en: "Stay" },
  save: { zh: "保存", en: "Save" },
  tablePenalty: { zh: "这桌的惩罚", en: "This table's penalty" },
  penaltyDefault: { zh: "喝酒", en: "Drinking" },
  endGame: { zh: "结束这局，回到选游戏", en: "End this game" },
  iDrank: { zh: "我喝了", en: "I drank" },
  iDidIt: { zh: "做完了", en: "Done it" },
  callBuddy: { zh: "喊陪酒：{name}", en: "Call my buddy: {name}" },
  callBuddyPenalty: { zh: "喊陪罚：{name}", en: "Call my buddy: {name}" },
  later: { zh: "等会儿", en: "Later" },
  drankMark: { zh: "喝了", en: "drank" },
  doneMark: { zh: "做完了", en: "done" },
  errFull: { zh: "这桌坐满了，有人走了才能进来。", en: "This table is full. You can sit down once somebody leaves." },
  sitAgain: { zh: "重新入座", en: "Sit down again" },
  errUnreachable: { zh: "连不上联机服务，检查一下网络。", en: "Can't reach the table service. Check your connection." },
  continueHere: { zh: "在这里继续", en: "Continue here" },
  tryAgain: { zh: "再试一次", en: "Try again" },
  reactCheers: { zh: "干杯", en: "Cheers" },
  reactNice: { zh: "好", en: "Nice" },
  reactHaha: { zh: "哈哈", en: "Haha" },
  reactDrink: { zh: "喝", en: "Drink" },
  reactPenalty: { zh: "罚", en: "Penalty" },
  joinedT: { zh: "{name}入座了", en: "{name} sat down" },
  leftT: { zh: "{name}离席了", en: "{name} left" },
  nowHost: { zh: "{name}现在是主人", en: "{name} is the host now" },
  youHost: { zh: "你现在是主人", en: "You're the host now" },
  waitingFor: { zh: "等 {name}", en: "Waiting for {name}" },
  yourTurnNow: { zh: "轮到你了", en: "Your turn" },
  skip: { zh: "跳过", en: "Skip" },
  goNow: { zh: "不等了，直接开", en: "Don't wait, go" },
} as const satisfies Record<string, T>;

export type UIKey = keyof typeof UI;

export function fill(s: string, vars: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}
