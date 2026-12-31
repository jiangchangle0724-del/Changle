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
 *
 * Written like all the others (truthDare.ts: how, and how far 特辣 goes). Their places start at 3000 (truthFestive.ts: cardAt), so new
 * ones go at the end here too. How long it takes is the game's own business: no card names a time.
 */
import type { T } from "../i18n";
import type { Season } from "../shared/season";
import type { Heat, Prompt } from "./truthDare";

export type GuestGame = "dance" | "freeze" | "crack" | "topoff";
export type Guest = { game: "dance"; song: string } | { game: Exclude<GuestGame, "dance"> };
export type GuestCard = Prompt & { guest: Guest; season?: Season };

/** A song as the card and the list name it, and its colours on 一起跳's stage (games/party-server/src/shared/themes.ts). `cny`: a New Year song. */
export type DanceSong = { name: T; by: string; a: string; b: string; neon: string; bpm: number; cny?: true };
const song = (zh: string, en: string, by: string, bpm: number, a: string, b: string, neon: string, cny?: true): DanceSong => ({ name: { zh, en }, by, bpm, a, b, neon, ...(cny ? { cny } : {}) });
/** The songs 一起跳 can lend, the ones everybody knows first. */
export const DANCE_SONGS: Record<string, DanceSong> = {
  "song-gangnam-style": song("江南 Style", "Gangnam Style", "PSY", 132, "#ff5fa2", "#7a1f9e", "#7ff0ff"),
  "song-yi-xiao-jiang-hu": song("科目三", "Kemusan", "一笑江湖", 130, "#ff6a3d", "#8f1030", "#ffe14a"),
  "song-qi-cai-yang-guang": song("广播体操", "Morning Exercises", "七彩阳光", 130, "#7cc4ff", "#2a7a4f", "#ffd84a"),
  "flash-step": song("闪身步", "Flash Step", "安徽花鼓灯", 126, "#ff5a45", "#6e0f2a", "#ffc23d"),
  "song-macarena": song("Macarena", "Macarena", "Los del Río", 103, "#22c9c0", "#6a2fb8", "#ffd23d"),
  "song-apt": song("APT.", "APT.", "ROSÉ & Bruno Mars", 74.5, "#ff7ab0", "#b3123f", "#ffe14a"),
  "song-zui-xuan-min-zu-feng": song("最炫民族风", "Zui Xuan Min Zu Feng", "凤凰传奇", 127, "#2fd08f", "#0f5c7a", "#ffc83d"),
  "song-ymca": song("Y.M.C.A.", "Y.M.C.A.", "Village People", 127, "#ffb347", "#d8401f", "#7ff0ff"),
  "song-hai-cao-wu": song("海草舞", "Seaweed Dance", "萧全", 128, "#2ed3d9", "#0f4fb8", "#b6e83a"),
  "song-ai-ni": song("爱你", "Ai Ni", "王心凌", 100, "#7fd8ff", "#4a5bd8", "#ff9ec9"),
  "song-gokuraku-jodo": song("极乐净土", "Gokuraku Jodo", "GARNiDELiA", 131, "#ff4f6d", "#5a1078", "#ffc83d"),
  "song-gentleman": song("Gentleman", "Gentleman", "PSY", 126, "#5b7bff", "#24126b", "#ff5fa2"),
  "song-uptown-funk": song("Uptown Funk", "Uptown Funk", "Bruno Mars", 115, "#ffc04a", "#b0286a", "#7ff0ff"),
  "song-waka-waka": song("Waka Waka", "Waka Waka", "Shakira", 127, "#ff8a3d", "#a81f4f", "#b6e83a"),
  "song-dynamite": song("Dynamite", "Dynamite", "BTS", 114, "#5fb4ff", "#5a2fd0", "#ffd23d"),
  "song-gee": song("Gee", "Gee", "少女时代", 100, "#6fe8b6", "#1d7fc0", "#ff5fa2"),
  "song-watch-me": song("Watch Me", "Watch Me", "Silentó", 140, "#9be03a", "#0f7d6b", "#ffe14a"),
  "song-cupid-shuffle": song("Cupid Shuffle", "Cupid Shuffle", "Cupid", 143.6, "#2ec3d9", "#1f3fa8", "#ffb82e"),
  "song-levitating": song("Levitating", "Levitating", "Dua Lipa", 103, "#b072ff", "#1f1a78", "#2ed3d9"),
  "song-cant-stop-the-feeling": song("Can't Stop the Feeling", "Can't Stop the Feeling", "Justin Timberlake", 113, "#5fc8ff", "#2a4fd8", "#ffd23d"),
  "song-ketchup": song("The Ketchup Song", "The Ketchup Song", "Las Ketchup", 92.5, "#ff7a4d", "#a3123a", "#ffd23d"),
  "song-gong-xi-fa-cai": song("恭喜发财", "Gong Xi Fa Cai", "刘德华", 132, "#ff8a3d", "#b3101f", "#ffd24a", true),
  "song-hao-yun-lai": song("好运来", "Hao Yun Lai", "祖海", 112, "#ffa24a", "#c21a3a", "#ffe08a", true),
  "song-bai-xin-nian": song("拜新年", "Bai Xin Nian", "凤凰传奇", 106, "#ff7a6d", "#a3123f", "#ffd24a", true),
  "song-huan-le-zhong-guo-nian": song("欢乐中国年", "Huan Le Zhong Guo Nian", "孙悦", 129.3, "#ff6d5a", "#8f1450", "#ffc83d", true),
};

type Line = readonly [guest: string, zh: string, en: string];
/** `guest`: a song without its "song-" (a practice dance has none), or one of the other games. (The space in 江南 Style is one a line can't end at.) */
const cards = (heat: Heat, lines: readonly Line[], season?: Season): GuestCard[] =>
  lines.map(([g, zh, en]) => ({ zh, en, heat, guest: g === "freeze" || g === "crack" || g === "topoff" ? { game: g } : { game: "dance", song: Object.hasOwn(DANCE_SONGS, g) ? g : `song-${g}` }, ...(season ? { season } : {}) }));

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
];

/** One of them, as another phone names it (the rooms server checks what it is sent): null for anything that isn't. */
export function guestOf(x: unknown): Guest | null {
  const g = x && typeof x === "object" ? (x as { game?: unknown; song?: unknown }) : {};
  if (g.game === "dance") return typeof g.song === "string" && Object.hasOwn(DANCE_SONGS, g.song) ? { game: "dance", song: g.song } : null;
  return g.game === "freeze" || g.game === "crack" || g.game === "topoff" ? { game: g.game } : null;
}
/** Everybody plays it, so the biggest screen there is shows it; the other two are for the phone of whoever was picked. */
export const forAll = (g: Guest) => g.game === "dance" || g.game === "freeze";

/** What each game is called when it drops in, what it brings (a line on the card), what the button says, and what the card says once it has been played. */
export const GUESTS: Record<GuestGame, { name: T; brings: T; go: T; done: T; won?: T; lost?: T }> = {
  dance: { name: { zh: "一起跳", en: "Dance Along" }, brings: { zh: "老师先教两招，再放歌一起跳", en: "Learn two moves, then dance to the song" }, go: { zh: "开始跳", en: "Start the dance" }, done: { zh: "跳完了！", en: "What a dance!" } },
  freeze: { name: { zh: "木头人蹦迪", en: "Freeze Dance" }, brings: { zh: "音乐会停三次，一停就别动", en: "The music stops three times. Don't move when it does" }, go: { zh: "放音乐", en: "Play the music" }, done: { zh: "谁动了？认罚！", en: "Who moved? Take the penalty!" } },
  crack: { name: { zh: "憋住别笑", en: "Don't Crack" }, brings: { zh: "前置摄像头当裁判，画面不上传", en: "The front camera is the judge. Nothing is uploaded" }, go: { zh: "开始憋", en: "Start" }, done: { zh: "没憋完，再来一次？", en: "Stopped early. Try again?" }, won: { zh: "憋住了，没笑！", en: "Not even a smile!" }, lost: { zh: "笑了！认罚", en: "You laughed! Take the penalty" } },
  topoff: { name: { zh: "顶住了", en: "Top It Off" }, brings: { zh: "手机歪了，水就洒出来", en: "Tilt the phone and the water spills" }, go: { zh: "顶上去", en: "Start" }, done: { zh: "没走完，再来一次？", en: "Stopped early. Try again?" }, won: { zh: "没洒光，厉害！", en: "There's still some left. Nice!" }, lost: { zh: "洒光了！认罚", en: "All spilled! Take the penalty" } },
};
