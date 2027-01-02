/**
 * 真心话大冒险, 串场: dares played with a piece of another of the site's games (Steve, 2026-12-26: "我觉得里面可以有一些大冒险的互动是从
 * 我们这个其他游戏里面来套用，比如可以有给大家来一个江南style，然后一起跳的相对应功能就能短暂的切过来教玩家跳，结束后还能继续真心话大冒险").
 * The card says what to do; its button brings the other game over the table for a minute (games/guest/), and then the bottle goes on.
 *
 *   dance   一起跳: its teacher teaches two moves, then the song's chorus (games/party-server/src/shared/act.ts: every song it can lend,
 *           and which part; tests/guests.test.ts looks for each of these there)
 *   freeze  木头人蹦迪: the music stops three times
 *   crack   憋住别笑: the phone's camera watches the one who was picked while everybody tries to make them laugh
 *   topoff  顶住了: the phone is a glass of water on their forehead
 *   draw    你画我猜: whoever was picked draws, on that game's own wall, and everybody shouts what it is (Steve, 2026-12-31: "这边大冒险也可以
 *           像国王游戏一样接入你画我猜，跳舞，戏精大赏之类的游戏")
 *   act     戏精大赏: a short piece with the words given, on one of that game's own sets (data/truthPlays.ts has the words)
 *
 * Written like all the others (truthDare.ts: how, and how far 特辣 goes). Their places start at 3000 (truthFestive.ts: cardAt), so new
 * ones go at the end here too. How long it takes is the game's own business: no card names a time.
 */
import type { Lang, T } from "../i18n";
import type { Season } from "../shared/season";
import type { Heat, Prompt } from "./truthDare";

export type GuestGame = "dance" | "freeze" | "crack" | "topoff" | "draw" | "act" | "tune";
/**
 * What there is to draw: a word of the game's own, one of three (`word`); somebody here, whom they choose (`who`); something the card asks
 * them for, which only they know (`own`, with `ask`); somebody's portrait, and nothing to guess (`look`); a word again, with a finger on
 * somebody instead of on the board (`skin`), or on the board against somebody's back, who alone may guess (`back`).
 */
export type DrawWhat = "word" | "who" | "own" | "look" | "skin" | "back";
export type Guest = { game: "dance"; song: string } | { game: "draw"; what: DrawWhat; ask?: string } | { game: "act"; play: string } | { game: "tune"; how: TuneHow } | { game: "freeze" | "crack" | "topoff" };
/** 猜歌名, three songs: one alone has to name them, two race for them, or the whole table does */
export type TuneHow = "solo" | "duel" | "all";
export type GuestCard = Prompt & { guest: Guest; season?: Season };

/** A song as the card and the list name it, and its colours on 一起跳's stage (games/party-server/src/shared/themes.ts). `cny`: a New Year song. */
export type DanceSong = { name: T; by: T; a: string; b: string; neon: string; bpm: number; cny?: true };
/** (`by`: the singer, or 中文=English where they have a name in each: 国王游戏 writes them the same, data/kingDance.ts) */
const song = (zh: string, en: string, by: string, bpm: number, a: string, b: string, neon: string, cny?: true): DanceSong => {
  const [whoZh, whoEn = whoZh] = by.split("=");
  return { name: { zh, en }, by: { zh: whoZh, en: whoEn }, bpm, a, b, neon, ...(cny ? { cny } : {}) };
};
/** The songs 一起跳 can lend, the ones everybody knows first. */
export const DANCE_SONGS: Record<string, DanceSong> = {
  "song-gangnam-style": song("江南 Style", "Gangnam Style", "PSY", 132, "#ff5fa2", "#7a1f9e", "#7ff0ff"),
  "song-yi-xiao-jiang-hu": song("科目三", "Kemusan", "一笑江湖=Yi Xiao Jiang Hu", 130, "#ff6a3d", "#8f1030", "#ffe14a"),
  "song-qi-cai-yang-guang": song("广播体操", "Morning Exercises", "七彩阳光=Colorful Sunshine", 130, "#7cc4ff", "#2a7a4f", "#ffd84a"),
  "flash-step": song("闪身步", "Flash Step", "安徽花鼓灯=Huagudeng", 126, "#ff5a45", "#6e0f2a", "#ffc23d"),
  "song-macarena": song("Macarena", "Macarena", "Los del Río", 103, "#22c9c0", "#6a2fb8", "#ffd23d"),
  "song-apt": song("APT.", "APT.", "ROSÉ & Bruno Mars", 149, "#ff7ab0", "#b3123f", "#ffe14a"),
  "song-zui-xuan-min-zu-feng": song("最炫民族风", "Zui Xuan Min Zu Feng", "凤凰传奇=Phoenix Legend", 127, "#2fd08f", "#0f5c7a", "#ffc83d"),
  "song-ymca": song("Y.M.C.A.", "Y.M.C.A.", "Village People", 127, "#ffb347", "#d8401f", "#7ff0ff"),
  "song-hai-cao-wu": song("海草舞", "Seaweed Dance", "萧全=Sammy Chan", 128, "#2ed3d9", "#0f4fb8", "#b6e83a"),
  "song-ai-ni": song("爱你", "Ai Ni", "王心凌=Cyndi Wang", 100, "#7fd8ff", "#4a5bd8", "#ff9ec9"),
  "song-gokuraku-jodo": song("极乐净土", "Gokuraku Jodo", "GARNiDELiA", 131, "#ff4f6d", "#5a1078", "#ffc83d"),
  "song-gentleman": song("Gentleman", "Gentleman", "PSY", 126, "#5b7bff", "#24126b", "#ff5fa2"),
  "song-uptown-funk": song("Uptown Funk", "Uptown Funk", "Bruno Mars", 115, "#ffc04a", "#b0286a", "#7ff0ff"),
  "song-waka-waka": song("Waka Waka", "Waka Waka", "Shakira", 127, "#ff8a3d", "#a81f4f", "#b6e83a"),
  "song-dynamite": song("Dynamite", "Dynamite", "BTS", 114, "#5fb4ff", "#5a2fd0", "#ffd23d"),
  "song-gee": song("Gee", "Gee", "少女时代=Girls' Generation", 100, "#6fe8b6", "#1d7fc0", "#ff5fa2"),
  "song-watch-me": song("Watch Me", "Watch Me", "Silentó", 140, "#9be03a", "#0f7d6b", "#ffe14a"),
  "song-cupid-shuffle": song("Cupid Shuffle", "Cupid Shuffle", "Cupid", 143.6, "#2ec3d9", "#1f3fa8", "#ffb82e"),
  "song-levitating": song("Levitating", "Levitating", "Dua Lipa", 103, "#b072ff", "#1f1a78", "#2ed3d9"),
  "song-cant-stop-the-feeling": song("Can't Stop the Feeling", "Can't Stop the Feeling", "Justin Timberlake", 113, "#5fc8ff", "#2a4fd8", "#ffd23d"),
  "song-ketchup": song("The Ketchup Song", "The Ketchup Song", "Las Ketchup", 92.5, "#ff7a4d", "#a3123a", "#ffd23d"),
  "song-gong-xi-fa-cai": song("恭喜发财", "Gong Xi Fa Cai", "刘德华=Andy Lau", 132, "#ff8a3d", "#b3101f", "#ffd24a", true),
  "song-hao-yun-lai": song("好运来", "Hao Yun Lai", "祖海=Zu Hai", 112, "#ffa24a", "#c21a3a", "#ffe08a", true),
  "song-bai-xin-nian": song("拜新年", "Bai Xin Nian", "凤凰传奇=Phoenix Legend", 106, "#ff7a6d", "#a3123f", "#ffd24a", true),
  "song-huan-le-zhong-guo-nian": song("欢乐中国年", "Huan Le Zhong Guo Nian", "孙悦=Sun Yue", 129.3, "#ff6d5a", "#8f1450", "#ffc83d", true),
};

/** What a drawing without a word is about (`own`), for everybody who is guessing. */
export const DRAW_ASKS: Record<string, T> = {
  animal: { zh: "TA 画的是什么动物？", en: "Which animal is it?" },
  ex: { zh: "他们为什么分手？", en: "Why did they break up?" },
  kiss: { zh: "TA 上次接吻是在哪里？", en: "Where was their last kiss?" },
  spot: { zh: "TA 最想被亲哪里？", en: "Where do they want to be kissed?" },
  drawer: { zh: "TA 床头抽屉里有什么？", en: "What is in their bedside drawer?" },
  night: { zh: "那天晚上发生了什么？", en: "What happened that night?" },
};

/** A piece of 戏精大赏: its title, whose set it is played on (one of that game's scenes, data/dramaSets.ts), and the light on it. `two`: somebody else has lines in it too. */
export type Play = { name: T; set: string; two?: true; a: string; b: string; neon: string; /** what the card asks once it has been played, where that isn't who laughed */ done?: T; /** ...and what it brings, where that isn't a script */ brings?: T };
const play = (zh: string, en: string, set: string, a: string, b: string, neon: string, two?: true, done?: T, brings?: T): Play => ({ name: { zh, en }, set, a, b, neon, ...(two ? { two } : {}), ...(done ? { done } : {}), ...(brings ? { brings } : {}) });
/** the same line another way each time: the phone says how */
const EACH_WAY: T = { zh: "每一遍怎么演，手机告诉你", en: "Your phone tells you how to play each one" };
export const PLAYS: Record<string, Play> = {
  dumpling: play("最后一个饺子", "The Last Dumpling", "love-rainy-umbrella", "#ff8f5a", "#5a1226", "#ffd27a", true),
  mom: play("几点了", "What Time Is It?", "family-mom-phone-locked", "#f2a65a", "#1f3a33", "#ffd98a", true),
  wild: play("客厅里的野生动物", "Wildlife of the Living Room", "ca-cottage-canoe", "#ff9d5c", "#16284a", "#ffc46b"),
  sell: play("直播间清仓", "Everything Must Go", "solo-livestream-shampoo", "#3fc9a0", "#0c3b33", "#ffd36b", undefined, { zh: "谁要买？举手！", en: "Who wants to buy? Hands up!" }),
  statue: play("镇馆之宝", "The Museum's Treasure", "solo-museum-guide", "#d9a35a", "#2c1626", "#9fe6c8", undefined, { zh: "TA 动了没有？", en: "Did they move?" }),
  faces: play("一句话，三种演法", "One Line, Three Ways", "pk", "#ff6f91", "#3a1250", "#ffd23d", undefined, { zh: "演得像不像，全桌说了算", en: "Was it good? Everyone decides" }, EACH_WAY),
  boss: play("霸总和秘书", "The Boss and the Secretary", "office-boardroom-earring", "#8fb6e8", "#1c2f52", "#ffd98a", true),
  train: play("坐过站", "Missed My Stop", "office-skytrain-laptop", "#8f9fe0", "#1d2347", "#ff9ec9", true),
  wedding: play("前任的婚礼", "My Ex's Wedding", "love-wedding-plus-one", "#f0a7b8", "#2a1d4a", "#ffe0a3", true),
  hairpin: play("贵妃的簪子", "The Lost Hairpin", "palace-garden-love-letter", "#e87fc0", "#35124f", "#ffc46b", true),
  weather: play("今晚体温预报", "Tonight's Temperature", "solo-weather-report", "#5fb4ff", "#122a5c", "#ffb45a"),
  hotel: play("只剩一间房", "Only One Room Left", "love-hotel-welcome-back", "#5fc79a", "#0f3a2c", "#ffd98a", true),
  duel: play("演技 PK", "Acting Duel", "pk", "#ff6f91", "#3a1250", "#ffd23d", true, { zh: "投票！谁演得好？", en: "Vote! Who was better?" }, EACH_WAY),
  blackout: play("停电了", "Blackout", "family-building-blackout", "#5fc9a8", "#0c1f2a", "#ff9d5c", true),
  vampire: play("别咬脖子", "Not the Neck", "crime-manor-recording", "#d8465a", "#23101f", "#ffb45a", true),
  kissing: play("吻戏重拍", "The Kissing Scene", "show-rehearsal-leak", "#ff7f6b", "#4a1426", "#ffd27a", true, { zh: "谁先躲开的？", en: "Who moved away first?" }),
  coach: play("私教课", "Personal Training", "solo-live-workout", "#ff9a5c", "#4a2140", "#ffd36b", true),
  pool: play("最后一晚", "The Last Night", "show-villa-two-kisses", "#3fd0d0", "#123a52", "#ff9ec9", true),
  library: play("图书馆里的情书", "The Library Love Letter", "love-library-letter", "#e0954f", "#33201a", "#ffd98a"),
};

/** (Object.hasOwn itself isn't on an iPhone from before iOS 15.4, and this runs as the game opens) */
const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
type Line = readonly [guest: string, zh: string, en: string];
/** `guest`: a song without its "song-" (a practice dance has none), or one of the other games: `draw:` what there is to draw, `act:` which piece. (The space in 江南 Style is one a line can't end at.) */
const cards = (heat: Heat, lines: readonly Line[], season?: Season): GuestCard[] => lines.map(([g, zh, en]) => ({ zh, en, heat, guest: lent(g), ...(season ? { season } : {}) }));
function lent(g: string): Guest {
  const [game, what, ask] = g.split(":");
  if (game === "draw") return { game, what: what as DrawWhat, ...(ask ? { ask } : {}) };
  if (game === "act") return { game, play: what };
  if (game === "tune") return { game, how: what as TuneHow };
  return game === "freeze" || game === "crack" || game === "topoff" ? { game } : { game: "dance", song: has(DANCE_SONGS, g) ? g : `song-${g}` };
}

export const GUEST_DARES: GuestCard[] = [
  ...cards(1, [
    ["gangnam-style", "全桌起立，你来领舞！跟老师学两招，一起跳一段《江南 Style》。谁坐着不动，谁认罚。", "Everybody up, and you lead! Learn two moves from the coach, then dance “Gangnam Style” together. Anyone who stays in their seat takes the penalty."],
    ["yi-xiao-jiang-hu", "全桌跳科目三！你站最前面，跟老师学两招，音乐一响就开始。谁先笑场，谁认罚。", "Everyone dances Kemusan, a famous dance from China! You stand in front. Learn two moves, then start with the music. The first one to laugh takes the penalty."],
    ["macarena", "带全桌跳 Macarena，手上的动作一个都不能错。谁先做错，谁认罚。", "Lead everyone in the “Macarena.” Every arm move has to be right. The first one to get it wrong takes the penalty."],
    ["apt", "全桌围成一圈跳《APT.》，歌里喊什么，你们就跟着喊什么。谁喊得最小声，谁认罚。", "Stand in a circle and dance to “APT.” When the song shouts, you all shout too. Whoever is the quietest takes the penalty."],
    ["zui-xuan-min-zu-feng", "广场舞时间！你当领队，带全桌跳一段《最炫民族风》，表情要像天天在广场上跳的人。", "Time for a dance from the parks of China! You are the leader. Lead everyone in “Zui Xuan Min Zu Feng,” and look like you do this every day."],
    ["ymca", "全桌用身体拼 Y、M、C、A！你站最前面带大家。谁拼错字母，谁认罚。", "Everyone spells Y, M, C, A with their bodies! You stand in front and lead. Anyone who gets a letter wrong takes the penalty."],
    ["hai-cao-wu", "全桌变成海草！跟老师学两招，一起摇一段《海草舞》，跳完由你选出最像海草的人。", "Everyone turns into seaweed! Learn two moves and sway together to the “Seaweed Dance.” Then you pick whoever looked the most like seaweed."],
    ["ai-ni", "全桌跳一段《爱你》，从头甜笑到尾。谁的笑脸先垮，谁认罚。", "Everyone dances “Ai Ni,” a sweet Chinese pop song. Smile from start to end. The first one to stop smiling takes the penalty."],
    ["gokuraku-jodo", "你当主角，跳一段《极乐净土》，其他人全部站到后面给你伴舞。", "You are the star! Dance to “Gokuraku Jodo,” a hit from Japan. Everyone else stands behind you as your backup dancers."],
    ["uptown-funk", "你是今晚最拽的人。带全桌跳一段 Uptown Funk，全程板着脸，谁先笑谁认罚。", "You are the coolest person here tonight. Lead everyone in “Uptown Funk” with a serious face the whole time. The first one to laugh takes the penalty."],
    ["waka-waka", "世界杯开幕！你带队入场，全桌跳一段 Waka Waka，每个人都要喊一声自己支持的球队。", "The World Cup is starting! You lead the team in. Everyone dances “Waka Waka” and shouts the name of a team they like."],
    ["dynamite", "开演唱会！你站中间，带全桌跳一段 Dynamite。跳完每个人都摆一个偶像的结束动作。", "It's your concert! You stand in the middle and lead everyone in “Dynamite.” At the end, everyone holds a pop star pose."],
    ["gee", "全桌当女团！你站正中间，带大家跳一段《Gee》，手势一个都不能少。", "Everyone is in a girl group now! You stand in the center and lead “Gee.” Don't miss a single hand move."],
    ["watch-me", "跳一段 Watch Me。你跳在前面，后面的人全照着你学，你跳错了，他们也得跟着错。", "Dance to “Watch Me.” You dance in front and everyone behind copies you. If you make a mistake, they have to copy that too."],
    ["cupid-shuffle", "全桌站成一排跳 Cupid Shuffle：往右，往左，踢腿，走步。谁走反了，谁认罚。", "Stand in one line for the “Cupid Shuffle”: right, left, kick, walk. Anyone who goes the wrong way takes the penalty."],
    ["levitating", "全桌飘起来！你带大家跳一段 Levitating，脚步越轻越好。谁的脚步声最响，谁认罚。", "Everyone floats! Lead the group in “Levitating” with the lightest steps you can. Whoever has the loudest feet takes the penalty."],
    ["cant-stop-the-feeling", "全桌跳一段 Can't Stop the Feeling。歌停之前，你要和每个人都击一次掌。", "Everyone dances “Can't Stop the Feeling.” Before the music stops, you have to high-five every person."],
    ["ketchup", "全桌跳 The Ketchup Song，手要快，还不能乱。跳完你说谁的手最乱，那个人认罚。", "Everyone dances “The Ketchup Song.” Keep your hands fast and neat. Then you say whose hands were the messiest. That person takes the penalty."],
    ["freeze", "木头人！音乐响的时候全桌一起跳，音乐一停，全部定住。谁先动，谁认罚。", "Freeze! Everyone dances while the music plays. When it stops, nobody moves. The first one to move takes the penalty."],
    ["freeze", "木头人，你当裁判！音乐一停，你走到每个人面前盯着看。谁动了，谁认罚。", "Freeze, and you are the judge! When the music stops, walk up to everyone and watch them closely. Anyone who moves takes the penalty."],
    ["crack", "憋住别笑！镜头盯着你的脸，全桌轮流来逗你。你一笑，就认罚。", "Don't laugh! The camera watches your face while everyone takes turns trying to make you laugh. If you do, take the penalty."],
    ["topoff", "仰起头，把手机平放在额头上，它现在是一杯水。站起来转一圈，不许用手扶。洒光了，认罚。", "Lean back and put the phone flat on your forehead. It's a glass of water now. Stand up and turn around once. No hands! If you spill it all, take the penalty."],
  ]),
  ...cards(2, [
    ["gentleman", "挑一个人坐好当观众，对着 TA 跳一段 Gentleman，眼睛一刻都不许离开 TA。", "Pick one person to sit down and watch. Dance “Gentleman” just for them, and never take your eyes off them."],
    ["gangnam-style", "和对面的人斗舞！一起跳一段《江南 Style》，跳完全桌投票，输的人认罚。", "Dance battle with the person across from you! Both of you dance “Gangnam Style.” Then everyone votes, and the loser takes the penalty."],
    ["yi-xiao-jiang-hu", "和左边的人面对面跳科目三，眼睛要一直看着对方。谁先笑，谁认罚。", "Dance Kemusan face to face with the person on your left. Keep looking into each other's eyes. The first one to laugh takes the penalty."],
    ["ai-ni", "对着在座你觉得最可爱的人跳一段《爱你》，最后给 TA 比一个大大的心。", "Dance “Ai Ni” for the person here you think is the cutest. At the end, make a big heart for them with your arms."],
    ["macarena", "和旁边的人背对背贴着，跳一段 Macarena。谁的背先离开，谁认罚。", "Stand back to back with the person next to you, your backs touching, and dance the “Macarena.” The first one to pull away takes the penalty."],
    ["levitating", "和对面的人手拉手跳一段 Levitating，从头到尾不许松开。", "Hold hands with the person across from you and dance “Levitating.” Don't let go until it's over."],
    ["gee", "你当教练，挑三个人上来跳《Gee》。跳得最僵的那个认罚。", "You are the coach. Pick three people to dance “Gee.” The stiffest dancer takes the penalty."],
    ["waka-waka", "全桌跳 Waka Waka，扭得最卖力的人，可以指定一个人认罚。", "Everyone dances “Waka Waka.” Whoever shakes their hips the hardest picks someone to take the penalty."],
    ["uptown-funk", "跳一段 Uptown Funk。你跳到谁面前，谁就得站起来陪你跳。", "Dance to “Uptown Funk.” Anyone you stop in front of has to stand up and dance with you."],
    ["gokuraku-jodo", "跳一段《极乐净土》，每个动作都要做到最勾人。跳完全桌打分，不到八分认罚。", "Dance to “Gokuraku Jodo” and make every move as sexy as you can. Everyone gives you a score out of ten. Under eight, take the penalty."],
    ["freeze", "木头人，两个人一组！音乐一停，你和旁边的人要抱着定住。谁先动，谁认罚。", "Freeze in pairs! When the music stops, you and the person next to you hug and stay still. The first one to move takes the penalty."],
    ["crack", "憋住别笑！镜头盯着你的脸，其他人轮流对你说一句情话。你一笑，就认罚。", "Don't laugh! The camera watches your face while everyone takes turns saying something romantic to you. If you laugh, take the penalty."],
    ["topoff", "额头上顶着这杯水，走到对面的人面前，请 TA 帮你拿下来。洒光了，认罚。", "Balance this glass of water on your forehead and walk to the person across from you. Ask them to take it off for you. If you spill it all, take the penalty."],
  ]),
  ...cards(3, [
    ["gangnam-style", "骑马舞要两个人骑！左边的人从后面搂着你的腰，一起跳完一段《江南 Style》。", "This horse needs two riders! The person on your left holds your waist from behind, and you dance “Gangnam Style” together to the end."],
    ["gentleman", "对面的人坐好别动，你对着 TA 跳一段 Gentleman，越近越好，但不许碰到。人家一躲，你认罚。", "The person across from you sits still. Dance “Gentleman” for them, as close as you can without touching. If they pull away, you take the penalty."],
    ["levitating", "和左边的人身体贴着身体，跳一段 Levitating，中间不许有一点缝。", "Dance “Levitating” with the person on your left, your bodies pressed together. No space between you."],
    ["yi-xiao-jiang-hu", "先脱掉身上的一件东西（袜子也算），再跳一段科目三，跳完才能穿回去。", "First take off one thing you're wearing. Socks count. Then dance Kemusan. You can put it back on when the dance is over."],
    ["waka-waka", "跳一段 Waka Waka。你扭的时候，旁边的人两只手要一直扶着你的腰。", "Dance to “Waka Waka.” The person next to you keeps both hands on your hips the whole time."],
    ["apt", "和对面的人跳《APT.》，歌里每喊一次 APT.，就亲一下对方的手背。", "Dance “APT.” with the person across from you. Every time you hear “APT.” in the song, kiss the back of each other's hand."],
    ["gokuraku-jodo", "跳一段《极乐净土》，最后一个动作倒进右边的人怀里，TA 要搂住你。", "Dance to “Gokuraku Jodo.” On the last move, fall into the arms of the person on your right. They have to hold you."],
    ["uptown-funk", "跳一段 Uptown Funk，歌一停就坐到对面的人腿上，摆好结束动作。", "Dance to “Uptown Funk.” When the music stops, sit on the lap of the person across from you and hold your last pose."],
    ["freeze", "木头人，鼻尖版！音乐一停，你和旁边的人要鼻尖碰鼻尖定住。你先动，你认罚。", "Freeze, nose to nose! When the music stops, you and the person next to you touch noses and stay still. If you move first, take the penalty."],
    ["crack", "憋住别笑！镜头盯着你的脸，左边的人对着你的脖子和耳朵吹气。你一笑，就认罚。", "Don't laugh! The camera watches your face while the person on your left blows on your neck and ears. If you laugh, take the penalty."],
  ]),
  // Lunar New Year's, on those nights only
  ...cards(1, [
    ["gong-xi-fa-cai", "你是财神！带全桌跳一段《恭喜发财》，跳完给跳得最喜庆的人说一句吉祥话。", "You are the God of Wealth! Lead everyone in “Gong Xi Fa Cai,” a New Year song. Then say a lucky wish to whoever danced the most happily."],
    ["hao-yun-lai", "全桌一起接好运！你带大家跳一段《好运来》，手举得越高，好运越多。", "Everyone catches good luck! Lead the group in “Hao Yun Lai,” a New Year song. The higher your hands, the more luck you get."],
    ["bai-xin-nian", "带全桌跳一段《拜新年》，跳完每个人轮流说一句新年祝福。谁说重复了，谁认罚。", "Lead everyone in “Bai Xin Nian,” a New Year song. Then take turns saying a New Year wish. Anyone who repeats one takes the penalty."],
    ["huan-le-zhong-guo-nian", "联欢晚会开场！你是领舞，带全桌跳一段《欢乐中国年》，最后一起大喊一声新年好。", "The New Year show is starting! You lead everyone in “Huan Le Zhong Guo Nian.” At the end, all shout “Happy New Year!”"],
  ], "cny"),
  ...cards(2, [
    ["gong-xi-fa-cai", "带全桌跳一段《恭喜发财》。跳完你说谁看起来最没财运，那个人认罚。", "Lead everyone in “Gong Xi Fa Cai,” a New Year song about getting rich. Then you say who looks the least lucky. That person takes the penalty."],
    ["hao-yun-lai", "和左边的人手拉手跳一段《好运来》，跳完对 TA 说一句新年里想对 TA 做的事。", "Hold hands with the person on your left and dance “Hao Yun Lai,” a New Year song. Then tell them one thing you want to do with them in the new year."],
  ], "cny"),
  ...cards(3, [
    ["hao-yun-lai", "和左边的人搂着跳一段《好运来》，跳完在 TA 耳边悄悄说出你的新年愿望。", "Put your arms around the person on your left and dance “Hao Yun Lai,” a New Year song. Then whisper your New Year wish in their ear."],
    ["bai-xin-nian", "和对面的人跳一段《拜新年》，每拜一次，就亲一下 TA 的脸。", "Dance “Bai Xin Nian,” a New Year song, with the person across from you. Every time you bow, kiss them on the cheek."],
  ], "cny"),
  // on any night again: 一起跳's two new ones (2026-12-31)
  ...cards(1, [
    ["qi-cai-yang-guang", "全桌起立，做一段广播体操！你站最前面领操，大声喊一二三四。谁偷懒，谁认罚。", "Everybody up for “Morning Exercises,” the routine kids do at school in China! You stand in front, lead, and count out loud. Anyone who gets lazy takes the penalty."],
    ["flash-step", "学一段《闪身步》！你跳在最前面，全桌跟着你闪。谁闪得最慢，谁认罚。", "Learn the “Flash Step,” from a folk dance in China! You dance in front and everyone follows you. Whoever is the slowest takes the penalty."],
  ]),
  ...cards(2, [
    ["qi-cai-yang-guang", "站到左边的人身后，贴着 TA 的背，一起做一段广播体操，两个人要像一个人。谁先做错，谁认罚。", "Stand behind the person on your left, up against their back, and do “Morning Exercises” together like one person. The first one to get it wrong takes the penalty."],
  ]),
  // 你画我猜 and 戏精大赏 (2026-12-31)
  ...cards(1, [
    ["draw:word", "抽一个词画出来，让全桌猜。不许写字，不许说话。没人猜中，认罚。", "Pick a secret word and draw it for everyone to guess. No letters and no talking. If nobody gets it, take the penalty."],
    ["draw:word", "换一只手画！用平时不写字的那只手，把抽到的词画出来。没人猜中，认罚。", "Switch hands! Draw your secret word with the hand you don't write with. If nobody guesses it, take the penalty."],
    ["draw:word", "看清楚要画什么，然后闭上眼睛画，画完之前不许睁开。没人猜中，认罚。", "Look at your secret word, then close your eyes and draw it. Don't open them until you're done. If nobody guesses it, take the penalty."],
    ["draw:word", "一笔画完！把抽到的词画出来，手一落下去就不许离开屏幕。没人猜中，认罚。", "One line only! Draw your secret word without lifting your finger off the screen. If nobody guesses it, take the penalty."],
    ["draw:who", "在座挑一个人画出来，让全桌猜是谁。只许画，不许指。没人猜中，认罚。", "Choose someone here and draw them. Everyone guesses who it is. No pointing! If nobody gets it, take the penalty."],
    ["draw:own:animal", "左边的人像什么动物？画出来让全桌猜。没人猜中，认罚。", "Which animal is the person on your left most like? Draw it and let everyone guess. If nobody gets it, take the penalty."],
    ["draw:look", "给左边的人画一张头像。TA 看了说不像，你认罚。", "Draw a picture of the person on your left, then show it to them. If they say it doesn't look like them, you take the penalty."],
    ["act:dumpling", "和对面的人演一段苦情戏《最后一个饺子》，越惨越好，全程不许笑。谁先笑，谁认罚。", "Act out a sad love story with the person across from you: “The Last Dumpling.” Make it as sad as you can. The first one to laugh takes the penalty."],
    ["act:mom", "和旁边的人演一段《几点了》：你是半夜等门的妈妈，TA 是晚归的孩子。谁先笑，谁认罚。", "Act out “What Time Is It?” with the person next to you. You're the mom waiting up at night, and they come home late. The first one to laugh takes the penalty."],
    ["act:wild", "当野生动物纪录片的解说员，解说左边的人。你说什么，TA 就演什么。谁先笑，谁认罚。", "You are the voice of a wildlife film, and the person on your left is the animal. They act out whatever you say. The first one to laugh takes the penalty."],
    ["act:sell", "开直播，把右边的人当商品卖出去！演完全桌举手，没人要，你认罚。", "Go live and sell the person on your right! At the end, anyone who wants to buy puts a hand up. If nobody does, you take the penalty."],
    ["act:statue", "当博物馆讲解员，介绍一件展品：对面的人。TA 先动或者先笑，TA 认罚；一直没动，你认罚。", "You are a museum guide, and the person across from you is a statue. If they move or laugh, they take the penalty. If they never do, you take it."],
    ["act:faces", "同一句台词，用三种状态各演一遍，一遍比一遍夸张。全桌说哪一遍不像，哪一遍重来。", "Say the same line in three different ways, each one bigger than the last. If everyone says one of them wasn't right, do it again."],
  ]),
  ...cards(2, [
    ["draw:who", "画出在座你觉得最有魅力的人，让全桌猜是谁。没人猜中，认罚。", "Draw the person here you find the most attractive. Everyone guesses who it is. If nobody gets it, take the penalty."],
    ["draw:own:ex", "画一幅画，告诉大家你和前任为什么分手。全桌来猜，没人猜中，认罚。", "Draw the reason you and your ex broke up. Everyone guesses what happened. If nobody gets it, take the penalty."],
    ["draw:own:kiss", "画出你上次接吻的地方，让全桌猜是哪里。没人猜中，认罚。", "Draw the place where you had your last kiss. Everyone guesses where it was. If nobody gets it, take the penalty."],
    ["draw:word", "右边的人握着你的手一起画，但 TA 不知道你要画什么。没人猜中，你认罚。", "The person on your right holds your hand while you draw, but they don't know the secret word. If nobody guesses it, you take the penalty."],
    ["draw:back", "把手机贴在左边的人背上画，只有 TA 能猜。猜不中，你认罚。", "Hold the phone against the back of the person on your left and draw on it. Only they can guess, just by the feel. If they can't, you take the penalty."],
    ["act:boss", "和对面的人演一段《霸总和秘书》，你是霸总，要多霸道有多霸道。谁先笑，谁认罚。", "Act out “The Boss and the Secretary” with the person across from you. You're the boss, so be as cool as you can. The first one to laugh takes the penalty."],
    ["act:train", "和旁边的人演两个在天车上偷看对方的陌生人，眼睛不许躲。谁先笑，谁认罚。", "You and the person next to you are strangers on the SkyTrain who can't stop looking at each other. Don't look away. The first one to laugh takes the penalty."],
    ["act:wedding", "和对面的人演一段《前任的婚礼》：今天 TA 结婚，你是不请自来的前任。谁先笑，谁认罚。", "Act out “My Ex's Wedding” with the person across from you. It's their big day, and you're the ex nobody invited. The first one to laugh takes the penalty."],
    ["act:hairpin", "和左边的人演一段宫斗戏《贵妃的簪子》，你是贵妃，TA 是侍卫。谁先笑，谁认罚。", "Act out “The Lost Hairpin,” set in an old Chinese palace. You're the Emperor's wife, and the person on your left is a guard. The first one to laugh takes the penalty."],
    ["act:weather", "用播新闻的语气，给对面的人播一段体温预报，要看着 TA 的眼睛播。谁先笑，谁认罚。", "You host the weather on TV, and tonight it's all about the person across from you. Look into their eyes as you read. The first one to laugh takes the penalty."],
    ["act:hotel", "和右边的人演一段《只剩一间房》：你们一起出差，酒店只有一张床。谁先笑，谁认罚。", "Act out “Only One Room Left” with the person on your right. You're on a work trip, and the hotel has one bed. The first one to laugh takes the penalty."],
    ["act:duel", "和对面的人演技 PK！同一句台词，一人一种演法。演完全桌投票，输的人认罚。", "Acting duel with the person across from you! You both say the same line, each in a different way. Everyone votes, and the loser takes the penalty."],
    ["act:faces", "对着对面的人，把同一句话用三种状态各说一遍，要让 TA 脸红。TA 没脸红，你认罚。", "Say the same line to the person across from you in three different ways. Try to make their face go red. If it doesn't, you take the penalty."],
  ]),
  ...cards(3, [
    ["draw:who", "画出在座你最想亲的人，让全桌猜是谁。没人猜中，认罚。", "Draw the person here you most want to kiss. Everyone guesses who it is. If nobody gets it, take the penalty."],
    ["draw:own:spot", "画出你最想被亲的地方，让全桌猜。猜中了，左边的人亲那里一下。不敢画，就认罚。", "Draw where you most want to be kissed, and everyone guesses. If someone gets it, the person on your left kisses you there. Too shy to draw it? Take the penalty."],
    ["draw:own:drawer", "画一样你床头抽屉里的东西，让全桌猜是什么。没人猜中，认罚。", "Draw one thing that's in your bedside drawer. Everyone guesses what it is. If nobody gets it, take the penalty."],
    ["draw:own:night", "画出你最疯狂的一个晚上，让全桌猜发生了什么。没人猜中，认罚。", "Draw the wildest night of your life. Everyone guesses what happened. If nobody gets it, take the penalty."],
    ["draw:word", "坐到对面的人腿上画，画完才许下来。没人猜中，你认罚。", "Sit on the lap of the person across from you and draw your secret word from there. If nobody guesses it, you take the penalty."],
    ["draw:skin", "看一眼抽到的词，用手指画在左边的人的大腿上，TA 闭着眼睛猜。猜不中，你认罚。", "Look at your secret word, then draw it with your finger on the thigh of the person on your left. They close their eyes and guess. If they can't, you take the penalty."],
    ["act:blackout", "和左边的人演一段《停电了》，该抱的时候要真的抱上去，不许笑。你先笑，你认罚。", "Act out “Blackout” with the person on your left. When it says to hold them, really do it. No laughing! If you laugh first, you take the penalty."],
    ["act:vampire", "和对面的人演一段《别咬脖子》：你是吸血鬼，要真的凑到 TA 的脖子上。你先笑，你认罚。", "Act out “Not the Neck” with the person across from you. You're the vampire, so you really have to get close to their neck. If you laugh first, you take the penalty."],
    ["act:kissing", "和对面的人排一场吻戏，脸贴到最近，但不许真的亲上。你先躲，你认罚。", "Practise a kissing scene with the person across from you. Get your faces as close as you can, but don't kiss. If you move away first, you take the penalty."],
    ["act:coach", "和右边的人演一段《私教课》：你是教练，双手要真的扶着 TA 的腰。你先笑，你认罚。", "Act out “Personal Training” with the person on your right. You're the coach, so you really have to hold their waist. If you laugh first, you take the penalty."],
    ["act:pool", "和旁边的人肩膀贴着肩膀，演一段《最后一晚》，最后要真的捧住 TA 的脸。你先笑，你认罚。", "Sit shoulder to shoulder with the person next to you and act out “The Last Night.” At the end, really hold their face. If you laugh first, you take the penalty."],
    ["act:library", "贴着左边的人的耳朵，把一封情书念给 TA 听，只许用最轻的声音。你先笑，你认罚。", "Put your mouth close to the ear of the person on your left and read them a love letter, as softly as you can. If you laugh first, you take the penalty."],
  ]),
  // 猜歌名 (2026-12-31)
  ...cards(1, [
    ["tune:solo", "听前奏猜歌名！一共三首，至少猜中两首。没做到，认罚。", "Name that tune! Three songs play. Get at least two right, or take the penalty."],
    ["tune:duel", "和对面的人抢答猜歌名，一共三首。谁输了，谁认罚。", "Race the person across from you to name three songs. Whoever loses takes the penalty."],
    ["tune:all", "全桌抢答猜歌名，一共三首！谁一首都没抢到，谁认罚。", "The whole table races to name three songs. Anyone who doesn't get a single one takes the penalty."],
    ["tune:solo", "听前奏猜歌名，一共三首。猜中不到两首，就让右边的人大声念出你最近听过的歌。不给看，认罚。", "Three songs play. Name at least two. If you can't, the person on your right reads out the last songs you listened to. Won't show them? Take the penalty."],
  ]),
  ...cards(2, [
    ["tune:duel", "和右边的人抢答猜歌名，一共三首。输的人看着赢的人的眼睛，唱一句情歌。不敢唱，认罚。", "Race the person on your right to name three songs. The loser looks the winner in the eye and sings one line of a love song, or takes the penalty."],
    ["tune:duel", "和左边的人抢答猜歌名，一共三首。输的人给赢的人捏肩膀，捏到下一轮开始。不捏就认罚。", "Race the person on your left to name three songs. The loser rubs the winner's shoulders until the next round starts, or takes the penalty."],
    ["tune:solo", "听前奏猜歌名，一共三首。猜中不到两首，就告诉大家哪首歌会让你想起前任，为什么。不敢说，认罚。", "Three songs play. Name at least two. If you can't, tell everyone which song reminds you of your ex, and why. Or take the penalty."],
    ["tune:duel", "和对面的人抢答猜歌名，一共三首。输的人回答赢的人一个问题，问什么都行。不敢答，认罚。", "Race the person across from you to name three songs. The winner asks the loser anything they like. Answer it, or take the penalty."],
  ]),
  ...cards(3, [
    ["tune:duel", "和对面的人抢答猜歌名，一共三首。你输了，就坐到 TA 腿上，等下一轮转完才许起来。不敢就认罚。", "Race the person across from you to name three songs. If you lose, sit on their lap until the next round is over. Too shy? Take the penalty."],
    ["tune:duel", "和左边的人抢答猜歌名，一共三首。你输了，就在 TA 脖子上亲一下。不敢就认罚。", "Race the person on your left to name three songs. If you lose, kiss their neck. Too shy? Take the penalty."],
    ["tune:solo", "听前奏猜歌名，一共三首。猜中不到两首，就让右边的人在你身上挑一个地方亲一下。不敢就认罚。", "Three songs play. Name at least two. If you can't, the person on your right picks a spot on you and kisses it. Too shy? Take the penalty."],
    ["tune:duel", "和右边的人抢答猜歌名，一共三首。你输了，就放一首慢歌，贴着 TA 跳到副歌唱完。不敢就认罚。", "Race the person on your right to name three songs. If you lose, put on a slow song and dance pressed up against them until the chorus ends. Too shy? Take the penalty."],
  ]),
];

/** One of them, as another phone names it (the rooms server checks what it is sent): null for anything that isn't. */
export function guestOf(x: unknown): Guest | null {
  const g = x && typeof x === "object" ? (x as { game?: unknown; song?: unknown; what?: unknown; ask?: unknown; play?: unknown; how?: unknown }) : {};
  if (g.game === "dance") return typeof g.song === "string" && has(DANCE_SONGS, g.song) ? { game: "dance", song: g.song } : null;
  if (g.game === "act") return typeof g.play === "string" && has(PLAYS, g.play) ? { game: "act", play: g.play } : null;
  if (g.game === "draw") {
    const what = (["word", "who", "look", "skin", "back"] as const).find((w) => w === g.what);
    if (what) return { game: "draw", what };
    return g.what === "own" && typeof g.ask === "string" && has(DRAW_ASKS, g.ask) ? { game: "draw", what: "own", ask: g.ask } : null;
  }
  if (g.game === "tune") {
    const how = (["solo", "duel", "all"] as const).find((w) => w === g.how);
    return how ? { game: "tune", how } : null;
  }
  return g.game === "freeze" || g.game === "crack" || g.game === "topoff" ? { game: g.game } : null;
}
/**
 * What the table says, as far as this page knows it: a page opened before new pieces went up can't play one of those, and for it the card is
 * one like any other, to be read and done.
 */
export function asKnown<V extends { guest?: Guest; show?: { guest: Guest } | null }>(v: V): V {
  const card = !!v.guest && !guestOf(v.guest);
  const stage = !!v.show && !guestOf(v.show.guest);
  return card || stage ? { ...v, ...(card ? { guest: undefined } : {}), ...(stage ? { show: undefined } : {}) } : v;
}
/** Everybody plays it, so the biggest screen there is shows it; the others are for the phone of whoever was picked. */
export const forAll = (g: Guest) => g.game === "dance" || g.game === "freeze";
/** One phone plays it and every other screen follows, live: the drawing as it is drawn, the play line by line. */
export const followed = (g: Guest): g is Extract<Guest, { game: "draw" | "act" }> => g.game === "draw" || g.game === "act";

/** What each game is called when it drops in, what it brings (a line on the card), what the button says, and what the card says once it has been played. */
export const GUESTS: Record<GuestGame, { name: T; brings: T; go: T; done: T; won?: T; lost?: T }> = {
  dance: { name: { zh: "一起跳", en: "Dance Along" }, brings: { zh: "老师先教两招，再放歌一起跳", en: "Learn two moves, then dance to the song" }, go: { zh: "开始跳", en: "Start the dance" }, done: { zh: "跳完了！", en: "What a dance!" } },
  freeze: { name: { zh: "木头人蹦迪", en: "Freeze Dance" }, brings: { zh: "音乐会停三次，一停就别动", en: "The music stops three times. Don't move when it does" }, go: { zh: "放音乐", en: "Play the music" }, done: { zh: "谁动了？认罚！", en: "Who moved? Take the penalty!" } },
  crack: { name: { zh: "憋住别笑", en: "Don't Crack" }, brings: { zh: "前置摄像头当裁判，画面不上传", en: "The front camera is the judge. Nothing is uploaded" }, go: { zh: "开始憋", en: "Start" }, done: { zh: "没憋完，再来一次？", en: "Stopped early. Try again?" }, won: { zh: "憋住了，没笑！", en: "Not even a smile!" }, lost: { zh: "笑了！认罚", en: "You laughed! Take the penalty" } },
  topoff: { name: { zh: "顶住了", en: "Top It Off" }, brings: { zh: "手机歪了，水就洒出来", en: "Tilt the phone and the water spills" }, go: { zh: "顶上去", en: "Start" }, done: { zh: "没走完，再来一次？", en: "Stopped early. Try again?" }, won: { zh: "没洒光，厉害！", en: "There's still some left. Nice!" }, lost: { zh: "洒光了！认罚", en: "All spilled! Take the penalty" } },
  draw: { name: { zh: "你画我猜", en: "Draw & Guess" }, brings: { zh: "你画，大家大声猜", en: "You draw, everyone shouts what it is" }, go: { zh: "开始画", en: "Draw it!" }, done: { zh: "没画完，再来一次？", en: "Stopped early. Try again?" }, won: { zh: "猜中了！", en: "They got it!" }, lost: { zh: "没猜中！认罚", en: "Nobody got it! Take the penalty" } },
  tune: { name: { zh: "猜歌名", en: "Name That Tune" }, brings: { zh: "放三首歌，听出来就按", en: "Three songs play. Tap when you know one" }, go: { zh: "放歌", en: "Play!" }, done: { zh: "没猜完，再来一次？", en: "Stopped early. Try again?" }, won: { zh: "猜中了，过关！", en: "You know your songs!" }, lost: { zh: "没猜够两首！", en: "Fewer than two right!" } },
  act: { name: { zh: "戏精大赏", en: "Drama Queens" }, brings: { zh: "台词一句一句给你，照着演", en: "You get the lines one by one. Just act" }, go: { zh: "开演", en: "Action!" }, done: { zh: "演完了！谁笑了？", en: "What a show! Who laughed?" } },
};
/** ...and a drawing that isn't for the whole table to guess: somebody's portrait, or drawn on them. */
const ON_THEM = { brings: { zh: "只有 TA 能猜，别人不许提醒", en: "Only they may guess. No hints!" }, won: { zh: "TA 猜中了！", en: "They got it!" }, lost: { zh: "TA 没猜中！认罚", en: "They didn't get it! Take the penalty" } };
const DRAWN: Partial<Record<DrawWhat, { brings: T; won: T; lost: T }>> = {
  look: { brings: { zh: "给你一分钟，画得越像越好", en: "You have a minute. Make it look like them" }, won: { zh: "画得真像！", en: "It looks just like them!" }, lost: { zh: "一点也不像！认罚", en: "Nothing like them! Take the penalty" } },
  skin: ON_THEM,
  back: ON_THEM,
};
/** What a card says under its words, before it is played and after. */
export function saysOf(g: Guest): { brings: T; done: T; won?: T; lost?: T } {
  const { brings, done, won, lost } = GUESTS[g.game];
  const own = g.game === "draw" ? DRAWN[g.what] : g.game === "act" ? PLAYS[g.play] : undefined;
  return { brings: own?.brings ?? brings, done: (own && "done" in own && own.done) || done, won: (own && "won" in own && own.won) || won, lost: (own && "lost" in own && own.lost) || lost };
}

/** Who won and who lost, for the line under the card (`names`: theirs, in order). One alone: the usual words. */
export function racedSays(how: TuneHow, { win, lose }: { win: readonly string[]; lose: readonly string[] }, lang: Lang): string | undefined {
  const zh = lang === "zh";
  if (how === "solo") return undefined;
  const list = (names: readonly string[]) => (names.length < 2 ? (names[0] ?? "") : zh ? names.join("、") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
  if (!win.length) return zh ? "一首都没人猜出来！" : "Nobody got a single one!";
  if (!lose.length) return how === "all" ? (zh ? "人人都抢到了！" : "Everybody got one!") : zh ? "打平了！" : "It's a tie!";
  if (how === "all") return lose.length > 3 ? (zh ? `${lose.length}\u00a0个人没抢到！` : `${lose.length} of you didn't get one!`) : zh ? `没抢到：${list(lose)}` : `Didn't get one: ${list(lose)}`;
  return zh ? `${list(win)} 赢了，${list(lose)} 输了！` : `${list(win)} won, ${list(lose)} lost!`;
}
