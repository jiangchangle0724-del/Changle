/**
 * 国王游戏 · 一起跳: the dances a king may order. They're 一起跳's own (changle.ca/party): the coach comes on, shows
 * two moves, and then the best half minute of the song is danced, on the TV or on the phone the king holds up
 * (party/king/DanceAct.tsx; the dance's side of it: games/party-server/src/shared/act.ts). So a song added there
 * is added here with one line (tests/king.test.ts says when one's missing).
 */
import type { T } from "../i18n";

export type DanceKind = "hot" | "famous" | "video" | "festive" | "steps";
export type Dance = {
  /** its id at changle.ca/party, and its cover's name there */
  id: string;
  name: T;
  by: T;
  kind: DanceKind;
  /** how many it's ordered for when it turns up among a king's three */
  for: 2 | 3 | "all";
  /** exercises, not a dance: they're done (做), and the king leads them (领操) */
  drill?: true;
};

const d = (kind: DanceKind) => (id: string, people: Dance["for"], zh: string, en: string, by: string, byEn = by): Dance => ({ id, name: { zh, en }, by: { zh: by, en: byEn }, kind, for: people });
const hot = d("hot");
const famous = d("famous");
const video = d("video");
const festive = d("festive");
const steps = d("steps");
/** 第三套广播体操's three sets */
const drill = (id: string, zh: string, en: string, school: string, schoolEn: string): Dance => ({ ...hot(id, "all", zh, en, school, schoolEn), drill: true });

export const DANCES: readonly Dance[] = [
  // (一起跳's own first two rows: its songs.ts, HOT and EXERCISES)
  hot("song-yi-xiao-jiang-hu", 2, "科目三", "Kemusan", "闻人听書", "Wenren Tingshu"),
  hot("flash-step", 2, "闪身步·浪子踢球", "Flash Step", "安徽花鼓灯", "Huagudeng"),
  drill("song-qi-cai-yang-guang", "七彩阳光", "Colorful Sunshine", "小学广播体操", "Primary school exercises"),
  drill("song-wu-dong-qing-chun", "舞动青春", "Dancing Youth", "中学广播体操", "Secondary school exercises"),
  drill("song-fang-fei-li-xiang", "放飞理想", "Let Dreams Fly", "中学广播体操", "Secondary school exercises"),
  famous("song-gangnam-style", 3, "江南Style", "Gangnam Style", "PSY"),
  famous("song-apt", 2, "APT.", "APT.", "ROSÉ & Bruno Mars"),
  famous("song-hai-cao-wu", "all", "海草舞", "Seaweed Dance", "萧全", "Sammy Chan"),
  famous("song-macarena", "all", "Macarena", "Macarena", "Los del Río"),
  famous("song-zui-xuan-min-zu-feng", 3, "最炫民族风", "Zui Xuan Min Zu Feng", "凤凰传奇", "Phoenix Legend"),
  famous("song-ai-ni", 2, "爱你", "Ai Ni (Love You)", "王心凌", "Cyndi Wang"),
  famous("song-ymca", "all", "Y.M.C.A.", "Y.M.C.A.", "Village People"),
  famous("song-gokuraku-jodo", 3, "极乐净土", "Gokuraku Jodo", "GARNiDELiA"),
  famous("song-gee", 3, "Gee", "Gee", "少女时代", "Girls' Generation"),
  famous("song-watch-me", 2, "Watch Me", "Watch Me (Whip/Nae Nae)", "Silentó"),
  famous("song-ketchup", 3, "The Ketchup Song", "The Ketchup Song", "Las Ketchup"),
  famous("song-cupid-shuffle", "all", "Cupid Shuffle", "Cupid Shuffle", "Cupid"),
  famous("song-cha-cha-slide", "all", "Cha-Cha Slide", "Cha-Cha Slide", "Mr. C The Slide Man"),
  video("song-dynamite", 3, "Dynamite", "Dynamite", "防弹少年团 BTS", "BTS"),
  video("song-gentleman", 2, "Gentleman", "Gentleman", "PSY"),
  video("song-levitating", 2, "Levitating", "Levitating", "Dua Lipa"),
  video("song-waka-waka", "all", "Waka Waka", "Waka Waka", "夏奇拉 Shakira", "Shakira"),
  video("song-uptown-funk", 3, "Uptown Funk", "Uptown Funk", "Mark Ronson, Bruno Mars", "Mark Ronson ft. Bruno Mars"),
  video("song-cant-stop-the-feeling", 3, "Can't Stop the Feeling!", "Can't Stop the Feeling!", "贾斯汀 Justin Timberlake", "Justin Timberlake"),
  festive("song-gong-xi-fa-cai", "all", "恭喜发财", "Gong Xi Fa Cai", "刘德华", "Andy Lau"),
  festive("song-hao-yun-lai", 2, "好运来", "Hao Yun Lai (Good Luck Comes)", "祖海", "Zu Hai"),
  festive("song-bai-xin-nian", 3, "拜新年", "Bai Xin Nian (New Year Greetings)", "凤凰传奇", "Phoenix Legend"),
  festive("song-huan-le-zhong-guo-nian", 3, "欢乐中国年", "Huan Le Zhong Guo Nian", "孙悦", "Sun Yue"),
  festive("song-celebration", "all", "Celebration", "Celebration", "Kool & The Gang"),
  steps("pop-medium", 3, "流行踏步派对", "Pop step party", "练习舞", "Practice dance"),
  steps("pop-hard", 2, "派对舞步时光机", "Party moves through the years", "练习舞", "Practice dance"),
  steps("square-easy", 3, "广场初体验", "First steps in Plaza dance", "练习舞", "Practice dance"),
  steps("square-medium", 2, "秧歌扭起来", "Yangge twist party", "练习舞", "Practice dance"),
  steps("square-hard", 3, "广场摇摆串烧", "Plaza dance sway medley", "练习舞", "Practice dance"),
  steps("pop-easy", "all", "坐着也能嗨", "Seated pop party", "练习舞", "Practice dance"),
];

const byId = new Map(DANCES.map((x) => [x.id, x]));
export const danceById = (id: string | undefined): Dance | undefined => (id ? byId.get(id) : undefined);

/** As many numbers as a king may call to one dance (or everyone). */
export const DANCERS = 6;

/** The order's words: `n` numbers called (0: none yet), or everyone. */
export function danceText(x: Dance, n: number | "all"): T {
  const zh = `${x.drill ? "广播体操" : ""}《${x.name.zh}》`;
  const en = x.drill ? `the “${x.name.en}” exercises` : `“${x.name.en}”`;
  const [does, doThem, jump, lead] = x.drill ? ["does", "do", "做", "领操"] : ["dances", "dance", "跳", "领舞"];
  if (n === "all") return { zh: `全体起立，国王${lead}，一起${jump}${zh}。`, en: `Everyone ${does} ${en}, and the king leads.` };
  const at = [..."abcdef"].slice(0, Math.max(1, n)).map((k) => `{${k}}`);
  if (at.length === 1) return { zh: `${at[0]}号上台，${jump}一段${zh}。`, en: `No. ${at[0]} takes the stage and ${does} ${en}.` };
  // (four or more: the numbers alone, or the edict is all 号)
  const zhWho = at.length > 3 ? `${at.join("、")}号` : at.length === 2 ? `${at[0]}号和${at[1]}号` : at.map((k) => `${k}号`).join("、");
  return { zh: `${zhWho}一起${jump}${zh}。`, en: `Nos. ${at.slice(0, -1).join(", ")} and ${at[at.length - 1]} ${doThem} ${en} together.` };
}
