import type { T } from "../i18n";
import { LC_NAME } from "../shared/lastcard/name";
import type { Category } from "../ui/types";

export type GameId =
  | "truth"
  | "drama"
  | "rogue"
  | "superlatives"
  | "king"
  | "postit"
  | "limbo"
  | "prompts"
  | "euchre"
  | "dice"
  | "freeze"
  | "wheel"
  | "undercover"
  | "straightface"
  | "passphrase"
  | "spill"
  | "crack"
  | "topoff"
  | "saynext"
  | "shot"
  | "tune"
  | "punchline"
  | "draw"
  | "trip"
  | "dj"
  | "hide"
  | "lastcard"
  | "dance"
  | "hangon"
  | "strike";

/** What every screen may need about a game. Its icon is in icons.ts and its how-to lines in how.ts: the home page's first download carries neither. */
export type GameMeta = {
  id: GameId;
  /** its address: changle.ca/g/<slug>. Never change one: shared links and search results use it. */
  slug: string;
  name: T;
  blurb: T;
  minPlayers: number;
  maxPlayers: number;
  /** stage gel: the color the room turns when this game is up */
  gel: string;
  /** built and playable today; the rest show as coming soon */
  ready: boolean;
  /**
   * not on any board yet (not even as coming soon): only its own address opens it, and a table's
   * lobby shows it only while it is the game up (the DJ booth, at changle.ca/dj)
   */
  hidden?: boolean;
  /**
   * it plays from a big screen at this address (the DJ booth's speaker, /dj): its card sends a
   * computer straight there and tells a phone where to go; there is no one-phone mode, and a
   * table's spin never lands on it (it needs that screen first)
   */
  speaker?: string;
  /**
   * it runs on its own Worker, not in this site (一起跳 at changle.ca/party): `screen` is the big
   * screen's page and `join` the phones' page. Both are whole-page loads. Its card sends a computer
   * to `screen` and tells a phone where to go; /g/<slug>/play goes to `screen` too. There is no
   * one-phone mode and no table game: a table's spin never lands on it (it isn't in ONLINE_GAMES).
   */
  stage?: {
    screen: string;
    join: string;
    /** the stage button's second line */
    note?: T;
    /** the stage is this phone or computer, mirrored to the TV (一起跳, Steve 11-11): the button and its help say so */
    mirror?: boolean;
    /**
     * it also plays on phones alone, with no TV (抓紧了's phones-only room, Steve 11-13: 「用手机玩」): on a
     * phone the card's first button opens `url` (a computer is the stage, so it gets no such button)
     */
    phone?: { url: string; note: T };
  };
  /**
   * its kind, which colors its card (decided 2026-11-01: cards by kind, not one color per game; the
   * stage gel above stays the game's own light): drink 喝酒局, brain 动脑, body 动身体, online 线上
   */
  category: Exclude<Category, "tool">;
  /**
   * Explicit all-ages badge. Family mode also keeps other non-drinking games on the board, and of the
   * drinking ones those that have an edition for the family (我从来没有's 全家版).
   */
  family?: true;
  /** how long a round usually takes, in minutes (on its card) */
  minutes: number;
  /** a drinking game at heart: a glass on its card, and the 不喝酒 filter leaves it out */
  drinking?: boolean;
  /** its card says 新 / New until this day (YYYY-MM-DD), about a month after it went live */
  newUntil?: string;
  /**
   * one-phone play needs a different number of names (0: none, the game asks for itself), or works differently:
   * what it then says under the button is in hints.ts, which loads with the card. `max`: more than that can't at once
   * (it isn't what more people round one phone are told to play next)
   */
  solo?: { min: number; max?: number };
  /** 马上开始's line where people without a name aren't called 1号, 2号… (`{n}`: how many it starts with) */
  unnamed?: T;
};

const t = (zh: string, en: string): T => ({ zh, en });


/** In spectrum order: the grid reads as one sweep of stage light. */
export const GAMES: GameMeta[] = [
  {
    id: "truth",
    slug: "truth-or-dare",
    name: t("真心话大冒险", "Truth or Dare"),
    blurb: t("转瓶子，指到谁谁选", "Spin the bottle. It points, you choose."),
    minPlayers: 2,
    maxPlayers: 15,
    gel: "#ff5fa2",
    category: "drink",
    minutes: 10,
    drinking: true,
    ready: true,
  },

  {
    id: "rogue",
    slug: "rogue-thirteen",
    name: t("流氓十三张", "Rogue Thirteen"),
    blurb: t("抽一张牌，牌面说了算", "Draw a card. The card is the law."),
    minPlayers: 2,
    maxPlayers: 15,
    solo: { min: 2 },
    gel: "#ff6b5e",
    category: "drink",
    minutes: 20,
    drinking: true,
    ready: true,
  },
  {
    id: "trip",
    family: true,
    slug: "been-there",
    name: t("到此一游", "Been There, Bought That"),
    blurb: t("环游世界，把城市买下来", "Travel the world. Buy the cities."),
    minPlayers: 1,
    maxPlayers: 15,
    gel: "#ff8a6b",
    category: "online",
    minutes: 40,
    ready: true,
    newUntil: "2026-12-01",
    // (its own page has its own people, computer teams among them: nobody to seat here first)
    solo: { min: 0 },
  },
  {
    id: "superlatives",
    slug: "superlatives",
    name: t("最佳称号", "Superlatives"),
    blurb: t("谁最可能……投票颁奖", "Who's most likely to… Vote, then hand out awards."),
    minPlayers: 3,
    maxPlayers: 15,
    gel: "#ff8c42",
    category: "brain",
    family: true,
    minutes: 10,
    ready: true,
    newUntil: "2026-12-01",
    solo: { min: 3 },
  },
  {
    id: "king",
    slug: "kings-game",
    name: t("国王游戏", "King's Game"),
    blurb: t("抽签，国王说了算", "Draw a stick. The king decides."),
    unnamed: t("先来 {n} 个人，进去能加，一部手机传着玩", "Starts with {n}, add more inside. One phone passed around"),
    minPlayers: 3,
    maxPlayers: 15,
    gel: "#ffb82e",
    category: "drink",
    minutes: 10,
    drinking: true,
    ready: true,
  },
  {
    id: "drama",
    family: true,
    slug: "drama-queens",
    name: t("戏精大赏", "Drama Queens"),
    blurb: t("照着念台词，揪出谁在撒谎", "Read your lines. Find the liar."),
    // one person at a table can play (monologues and readings, the room guessing out loud); one phone passed round takes three
    minPlayers: 1,
    maxPlayers: 15,
    gel: "#ffcf6b",
    category: "brain",
    minutes: 20,
    ready: true,
    newUntil: "2027-01-15",
    solo: { min: 3 },
  },
  {
    id: "postit",
    family: true,
    slug: "post-it",
    name: t("额头便利贴", "Sticky Note"),
    blurb: t("贴在额头上，猜我是谁", "Stuck to your forehead. Who am I?"),
    minPlayers: 2,
    maxPlayers: 15,
    gel: "#f5df3b",
    category: "brain",
    minutes: 10,
    ready: true,
    newUntil: "2027-01-15",
    solo: { min: 0 },
  },
  {
    id: "limbo",
    family: true,
    slug: "limbo",
    name: t("林波舞", "Limbo"),
    blurb: t("音乐响起，横杆越来越低", "Music on, bar goes lower."),
    minPlayers: 2,
    maxPlayers: 15,
    gel: "#b6e83a",
    category: "body",
    minutes: 5,
    ready: true,
    newUntil: "2026-12-01",
    solo: { min: 1 },
  },
  {
    id: "prompts",
    family: true,
    slug: "never-have-i-ever",
    name: t("我从来没有", "Never Have I Ever"),
    // (a drink for friends, a finger for the family: it says neither)
    blurb: t("做过的认罚，谁最有可能", "Done it? Pay up. Plus Most Likely To."),
    minPlayers: 2,
    maxPlayers: 15,
    gel: "#4be38f",
    category: "drink",
    minutes: 10,
    drinking: true,
    ready: true,
  },
  {
    id: "euchre",
    family: true,
    slug: "euchre",
    name: t("尤克牌", "Euchre"),
    blurb: t("四人两队，抢五墩", "Two teams of two. Win the tricks."),
    minPlayers: 2,
    maxPlayers: 4,
    gel: "#22d3a6",
    category: "brain",
    minutes: 20,
    ready: true,
    newUntil: "2026-12-01",
    solo: { min: 0 },
  },
  {
    id: "dice",
    slug: "seven-eight-nine",
    name: t("七八九", "Seven Eight Nine"),
    blurb: t("两颗骰子，一个公杯", "Two dice, one shared glass."),
    minPlayers: 2,
    maxPlayers: 15,
    gel: "#2ed3d9",
    category: "drink",
    minutes: 10,
    drinking: true,
    ready: true,
  },
  {
    id: "freeze",
    family: true,
    slug: "freeze-dance",
    name: t("木头人蹦迪", "Freeze Dance"),
    blurb: t("音乐一停，全变木头", "When the music stops, turn to wood."),
    minPlayers: 2,
    maxPlayers: 15,
    gel: "#31b9ff",
    category: "body",
    minutes: 5,
    ready: true,
    newUntil: "2026-12-01",
    solo: { min: 2 },
  },
  {
    id: "wheel",
    slug: "wheel-of-fate",
    name: t("命运转盘", "Wheel of Fate"),
    blurb: t("转到什么做什么，大家一起写", "Spin it, do it. Everyone fills the wheel."),
    minPlayers: 1,
    maxPlayers: 15,
    gel: "#5b9bff",
    category: "drink",
    minutes: 10,
    drinking: true,
    ready: true,
  },
  {
    id: "undercover",
    family: true,
    slug: "undercover",
    name: t("谁是卧底", "Undercover"),
    blurb: t("一个词不一样，找出那个人", "One word is different. Find the one."),
    minPlayers: 4,
    maxPlayers: 15,
    gel: "#8c86ff",
    category: "brain",
    minutes: 15,
    ready: true,
  },
  {
    // 一本正经: new (2026-11-04), on the board since 2026-11-05. One phone passed round, or online with every
    // phone its own (rules on the rooms server: src/shared/engine/games/straightface.ts)
    id: "straightface",
    family: true,
    slug: "in-all-seriousness",
    name: t("一本正经", "In All Seriousness"),
    blurb: t("一个冷门词，只有一个人知道真意思", "One obscure word. Only one of you knows what it means."),
    // (one: 一个人当裁判, party/straightface/SoloStraightFace.tsx)
    minPlayers: 1,
    maxPlayers: 9,
    gel: "#9d7bff",
    category: "brain",
    minutes: 15,
    ready: true,
    newUntil: "2027-01-15",
    solo: { min: 3 },
  },
  {
    id: "tune",
    family: true,
    slug: "name-that-tune",
    name: t("猜歌名", "Name That Tune"),
    blurb: t("前奏一响，抢着说歌名", "Name the song before the chorus hits"),
    minPlayers: 1,
    maxPlayers: 15,
    gel: "#b072ff",
    category: "brain",
    minutes: 15,
    ready: true,
    newUntil: "2027-01-22",
    solo: { min: 1 },
  },
  {
    id: "punchline",
    slug: "punchline",
    name: t("神回复", "Punchline"),
    blurb: t("写最好笑的答案，大家投票", "Write the funniest answer. Everyone votes."),
    minPlayers: 3,
    maxPlayers: 15,
    gel: "#e765f0",
    category: "online",
    minutes: 20,
    ready: true,
    newUntil: "2027-01-15",
    solo: { min: 3 },
  },
  {
    id: "draw",
    family: true,
    slug: "draw-and-guess",
    name: t("你画我猜", "Draw & Guess"),
    blurb: t("画出来，一分钟内猜", "Draw it, guess it in a minute."),
    // (one: 画给团子猜, party/draw/Solo.tsx)
    minPlayers: 1,
    maxPlayers: 15,
    gel: "#ff9cc5",
    category: "brain",
    minutes: 15,
    ready: true,
    // (made over on Dec 22)
    newUntil: "2027-01-15",
    solo: { min: 2 },
  },
  {
    id: "dj",
    family: true,
    slug: "dj-booth",
    name: t("打碟", "DJ Booth"),
    blurb: t("扫码点歌，电视放整首 MV", "Scan, pick a song, the TV plays it"),
    minPlayers: 1,
    maxPlayers: 15,
    gel: "#ff5ad8",
    category: "body",
    minutes: 30,
    ready: true,
    speaker: "/dj",
    // (made over on Dec 21)
    newUntil: "2027-01-03",
  },
  // its own Worker at changle.ca/hide (games/hide-crowd), started from a table like 到此一游; its gel
  // fills the green gap between Limbo's lime and the mint, its card sits last so the board stays put
  {
    id: "hide",
    family: true,
    slug: "hide-in-the-crowd",
    name: t("藏在人群里", "Hide in the Crowd"),
    blurb: t("混进人群，认出对手先出拳", "Blend into the crowd. Spot a rival, punch first."),
    minPlayers: 2,
    // (eight in a round; the others trick them, and take the next one: games/hide-crowd, Steve's party of 2026-12-25)
    maxPlayers: 15,
    gel: "#7be55c",
    category: "online",
    minutes: 10,
    ready: true,
    // (made over on Dec 21 and 22: five ways to play, a gauntlet, levels for one)
    newUntil: "2027-01-04",
    solo: { min: 0 },
  },
  // 最后一张: new (2026-11-05), online only, hidden until Steve has played a round. Its name lives in
  // shared/lastcard/name.ts; /g/last-card/play opens a table for it (party/lastcard/Start.tsx)
  {
    id: "lastcard",
    slug: "last-card",
    name: LC_NAME,
    blurb: t("跟色跟数，出光就赢", "Match it, shed it, win."),
    minPlayers: 2,
    maxPlayers: 10,
    gel: "#d36cff",
    category: "online",
    minutes: 15,
    ready: true,
    hidden: true,
    newUntil: "2026-12-20",
    solo: { min: 0 },
  },
  // its own Worker at changle.ca/party (games/party-server): a TV or computer is the stage, phones
  // scan in. It went live 11-05 from "coming soon"; its card sits last so the board stays put
  {
    id: "dance",
    family: true,
    slug: "dance-along",
    name: t("一起跳", "Dance Along"),
    blurb: t("跟着老师一起跳，一台手机就行", "Dance with the coach. One phone will do."),
    minPlayers: 1,
    maxPlayers: 15,
    gel: "#8f7bff",
    category: "body",
    minutes: 8,
    ready: true,
    stage: {
      screen: "/party/screen",
      join: "/party/join",
      note: t("投到电视上当舞台，这台不参与游玩；大家用自己的手机跳", "It's the stage on the TV, not a player; everyone dances with their own phone"),
      mirror: true,
      // (one phone by itself, 12-22: games/party-server's /party/solo)
      phone: { url: "/party/solo", note: t("不用电视：手机立起来，摄像头给你打分", "No TV needed. Stand your phone up: its camera scores you.") },
    },
    newUntil: "2026-12-05",
  },
  // its own Worker at changle.ca/hang-on (games/hang-on): a TV or computer is the big screen, phones
  // scan in as controllers; opened on a phone it is a phones-only room (11-11: one phone hosts, every
  // phone shows the game). Went on the board 11-11 (before that only its address); it sits last so
  // the board stays put
  {
    id: "hangon",
    family: true,
    slug: "hang-on",
    name: t("抓紧了", "Hang On"),
    blurb: t("两只手轮流抓，全队一起爬到顶", "Grab with both hands and climb to the top together."),
    minPlayers: 1,
    maxPlayers: 6,
    gel: "#ff9f43",
    category: "online",
    minutes: 15,
    ready: true,
    // three ways in (Steve 11-13): phones alone, this device as the stage on the TV, or join a stage.
    // `?phone=0` keeps a phone on the stage (opened on a phone, /hang-on/ is a phones-only room)
    stage: {
      screen: "/hang-on/?phone=0",
      join: "/hang-on/pad/",
      note: t("电视上放画面，大家用手机当手柄", "The game shows on the TV. Phones are the controllers."),
      mirror: true,
      phone: { url: "/hang-on/?phone=1", note: t("不用电视，大家都在自己手机上玩", "No TV needed. Everyone plays on their own phone.") },
    },
    newUntil: "2026-12-11",
  },
  {
    // 趁热打铁 (2026-12-31): two forges, a lane between them, and up to eight people at each end (the table: src/party/strike; who stands where: src/shared/strike/rules.ts)
    id: "strike",
    family: true,
    slug: "strike-while-hot",
    name: t("趁热打铁", "Strike While Hot"),
    blurb: t("按住手机打烧红的铁珠，把铁饼撞进对面的炉子", "Fire red-hot beads and knock the iron into the other forge."),
    minPlayers: 1,
    maxPlayers: 16,
    gel: "#ff6a1f",
    category: "body",
    minutes: 5,
    ready: true,
    newUntil: "2027-01-31",
    solo: { min: 0, max: 2 },
  },
  {
    // 接头暗号 (2026-12-24): one phone in the middle, or every phone its own (rules: src/shared/passphrase/rules.ts)
    id: "passphrase",
    family: true,
    slug: "passphrase",
    name: t("接头暗号", "Passphrase"),
    blurb: t("一个词，一个数字，找齐自己队的特工", "One word, one number. Find your team's agents."),
    minPlayers: 2,
    maxPlayers: 12,
    gel: "#ff7352",
    category: "brain",
    minutes: 15,
    ready: true,
    newUntil: "2027-01-24",
    solo: { min: 0 },
  },
  {
    // 端稳了 (2026-12-24): every phone a bowl of soup, or one phone passed round (rules: src/shared/spill/rules.ts)
    id: "spill",
    family: true,
    slug: "dont-spill",
    name: t("端稳了", "Don't Spill"),
    blurb: t("手机就是一碗汤，自己别洒，让别人洒", "Your phone is a bowl of soup. Keep yours, upset theirs."),
    minPlayers: 2,
    maxPlayers: 10,
    gel: "#8fd8ff",
    category: "body",
    minutes: 5,
    ready: true,
    newUntil: "2027-01-24",
    solo: { min: 0 },
  },
  {
    // 接得上 (2026-12-24): a burning fuse between two teams, over one phone or everybody's own (rules: src/shared/saynext/rules.ts)
    id: "saynext",
    family: true,
    slug: "say-next",
    name: t("接得上", "Say Next"),
    blurb: t("成语接龙、叠词、首字母造句，引线烧完前拍给对面", "Last letters, word chains and initials, with the fuse burning."),
    minPlayers: 2,
    maxPlayers: 12,
    gel: "#dbe24a",
    category: "brain",
    minutes: 10,
    ready: true,
    newUntil: "2027-01-24",
  },
  {
    // 追着镜头跑 (2026-12-24): a squad in their poses after a phone that won't stand still (rules: src/shared/shot/rules.ts)
    id: "shot",
    family: true,
    slug: "in-the-shot",
    name: t("追着镜头跑", "In the Shot"),
    blurb: t("对手拿着镜头到处走，全队摆好动作追着入镜", "They run off with the camera. Hold your pose and stay in the picture."),
    minPlayers: 4,
    maxPlayers: 15,
    gel: "#a9c4ff",
    category: "body",
    minutes: 10,
    ready: true,
    newUntil: "2027-01-24",
  },
  {
    // 顶住了 (2026-12-24): the phone is a glass of water on a forehead, one phone in turns or everyone their own (rules: src/shared/topoff/rules.ts)
    id: "topoff",
    family: true,
    slug: "top-it-off",
    name: t("顶住了", "Top It Off"),
    blurb: t("手机当水杯顶在额头，站起来走到终点倒进桶里", "A glass of water on your forehead, no hands, all the way to the tub."),
    minPlayers: 1,
    maxPlayers: 10,
    gel: "#3df0c4",
    category: "body",
    minutes: 10,
    ready: true,
    newUntil: "2027-01-24",
    solo: { min: 0 },
  },
  {
    // 憋住别笑 (2026-12-24): the phone watches two faces, or everyone's phone its own (rules: src/shared/crack/rules.ts)
    id: "crack",
    family: true,
    slug: "dont-crack",
    name: t("憋住别笑", "Don't Crack"),
    blurb: t("两个人对着手机，全场来逗，谁先笑谁输", "Two straight faces, one room of clowns. First to laugh loses."),
    minPlayers: 2,
    maxPlayers: 10,
    gel: "#ffb3a1",
    category: "body",
    minutes: 5,
    ready: true,
    newUntil: "2027-01-24",
  },
];

export const GAME_BY_ID = Object.fromEntries(GAMES.map((g) => [g.id, g])) as Record<GameId, GameMeta>;


export const isGameId = (s: string): s is GameId => s in GAME_BY_ID;

/** Its card says 新 / New: playable, and still before its newUntil day. */
export const isNewGame = (g: GameMeta, now = new Date()) =>
  g.ready && !!g.newUntil && now.toISOString().slice(0, 10) < g.newUntil;
