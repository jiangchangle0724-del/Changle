/**
 * 打碟: whether a video is another version of a song on our list, by what it's called (Jan 1). Our list knows how fast a song goes by its own video
 * (tempos.ts); its KTV version, a concert, the one the TV finds when ours won't play here, a guest's own pick from a search are other videos, and the
 * catalogue they were looked up in has no tempo for three songs in four: she danced to a ballad's KTV version at 120, in a party dress.
 */
import { DJ_SONGS, type DjSong } from "../../data/djSongs";
import { toSimplified } from "../../data/t2s";
import { firstOf, namesSong } from "./playlists";
import { tempoOf, type SongTempo } from "./tempos";
import { isKaraoke, KARAOKE, unescape } from "./youtube";

/** What our singers are called in Latin letters, where their official channels say only that ("Mayday - Topic"). */
const ALSO =
  "周杰伦=Jay Chou|五月天=Mayday|陈奕迅=Eason Chan|邓丽君=Teresa Teng|林俊杰=JJ Lin|张惠妹=A-Mei|李荣浩=Ronghao Li,Li Ronghao|张学友=Jacky Cheung|邓紫棋=G.E.M.|蔡依林=Jolin|刘德华=Andy Lau|" +
  "田馥甄=Hebe Tien|孙燕姿=Yanzi Sun,Sun Yanzi,Stefanie Sun|梁静茹=Fish Leong|伍佰=Wu Bai|张国荣=Leslie Cheung|周华健=Wakin Chau|薛之谦=Joker Xue|陶喆=David Tao|告五人=Accusefive|周兴哲=Eric Chou|" +
  "杨千嬅=Miriam Yeung|张雨生=Tom Chang,Chang Yu-Sheng,Chang Yu-Shen|王杰=Dave Wang,Dave Wong|梅艳芳=Anita Mui|李宗盛=Jonathan Lee|王菲=Faye Wong|苏打绿=Sodagreen,Oaeen|飞儿乐团=F.I.R.|任贤齐=Richie Jen,Richie Ren|" +
  "罗大佑=Lo Ta-Yu,Lo Da-Yu,Tayu Lo|许冠杰=Sam Hui|王力宏=Leehom|李圣杰=Sam Lee|成龙=Jackie Chan|张韶涵=Angela Zhang,Angela Chang|周深=Zhou Shen,Charlie Zhou|毛不易=Mao Buyi|李克勤=Hacken Lee|陈慧娴=Priscilla Chan|" +
  "郑伊健=Ekin Cheng|郑中基=Ronald Cheng|MC 张天赋=MC Cheung|莫文蔚=Karen Mok|卓文萱=Genie Chuo|陈淑桦=Sarah Chen|张信哲=Jeff Chang|辛晓琪=Winnie Hsin|范晓萱=Mavis Fan|茄子蛋=Eggplantegg|王心凌=Cyndi Wang|阿杜=A-Do|" +
  "周蕙=Where Chou|萧敬腾=Jam Hsiao|卢广仲=Crowd Lu|华晨宇=Hua Chenyu,Hua Chen Yu|黎明=Leon Lai|谭咏麟=Alan Tam|林忆莲=Sandy Lam|范逸臣=Van Fan|刘若英=Rene Liu|朴树=Pu Shu|赵雷=Zhao Lei|于文文=Kelly Yu|光良=Michael Wong|" +
  "陈慧琳=Kelly Chen|方大同=Khalil Fong|凤凰传奇=Phoenix Legend|筷子兄弟=Chopsticks Brothers,Chopstick Brothers|李宇春=Chris Lee|逃跑计划=Escape Plan|陶晶莹=Matilda Tao|陈百强=Danny Chan|飞轮海=Fahrenheit|潘玮柏=Will Pan,Wilber Pan|" +
  "杨宗纬=Aska Yang|叶倩文=Sally Yeh,Sally Yip|张艾嘉=Sylvia Chang,Sylvia Ai-Chia Chang|万芳=Wan Fang|张宇=Phil Chang|杨丞琳=Rainie Yang|曲婉婷=Wanting|张震岳=A-Yue|韦礼安=WeiBird|李佳薇=Jess Lee|黄明志=Namewee|丁当=Della|" +
  "庾澄庆=Harlem Yu|汪苏泷=Silence Wang|罗志祥=Show Lo|许志安=Andy Hui|郭富城=Aaron Kwok|林子祥=George Lam|齐秦=Chyi Chin|赵传=Chao Chuan|伍思凯=Sky Wu|苏芮=Su Rui,Julie Sue|黄品源=Huang Pin Yuan|黄莺莺=Tracy Huang|" +
  "陈升=Bobby Chen|费玉清=Fei Yu-Ching,Yu-Ching Fei|蔡琴=Tsai Chin|动力火车=Power Station|草蜢=Grasshopper|齐豫=Chyi Yu|凤飞飞=Feng Fei Fei|张敬轩=Hins Cheung|卢巧音=Candy Lo|张智成=Z-Chen|江美琪=Maggie Chiang|戴爱玲=Ailing Dai,Princess Ai|" +
  "蔡健雅=Tanya Chua|陈小春=Jordan Chan|LBI利比=LBI|HUNTR/X=KPop Demon Hunters|Saja Boys=KPop Demon Hunters";

/** Said of a version that goes at another tempo than the song does, or of several songs in one. */
const OTHERWISE = /remix|mash-?up|\d+\s*首|best of|greatest hits|non-?stop|medley|megamix|nightcore|sped[\s-]*up|speed[\s-]*up|slowed|bootleg|[(【[]dj[)】\]]|dj[^)\]】》]{0,12}版|串烧|联唱|组曲|合集|歌单|playlist|加速|减速|慢速|降速|倍速/iu;
/** What a title says of any video, which isn't the song's name or its singer's. */
const SAID = new RegExp(`${KARAOKE}|official|music|video|audio|lyrics?|version|m/?v|hd|4k|官方|歌词|字幕|高清|完整|原版|原调|原唱|版|纯|无人声`, "giu");

const HAN = /\p{Script=Han}/u;
/** A name as it's compared: simplified, small letters, the characters people write two ways one way. */
const fold = (s: string) =>
  toSimplified(unescape(s).normalize("NFKC").toLowerCase()).replace(/[妳祇蒨茱裡裏乾]/gu, (c) => ({ 妳: "你", 祇: "只", 蒨: "倩", 茱: "朱", 裡: "里", 裏: "里", 乾: "干" })[c]!);
const letters = (s: string) => fold(s).replace(/[^\p{L}\p{N}]+/gu, "");
/** The same with its words apart. */
const words = (s: string) => fold(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const own = (t: string) => t.replace(/\s*[(（].*$/, "") || t;

type Ours = { song: DjSong; name: string; /** who sings it, each name's words apart */ who: string[] };
let list: Ours[] | null = null;
function ours(): Ours[] {
  if (list) return list;
  const also = new Map(ALSO.split("|").map((x) => [x.slice(0, x.indexOf("=")), x.slice(x.indexOf("=") + 1).split(",")]));
  return (list = DJ_SONGS.map((song) => ({ song, name: letters(own(song[1])), who: [...new Set([song[2], firstOf(song[2]), ...(also.get(song[2]) ?? also.get(firstOf(song[2])) ?? [])].map(words))].filter((w) => w.length > 1) })));
}

/**
 * The song of ours that a video is a version of: its name in the title, and its singer there or in the channel's name; the name that comes first, the
 * longer of two in one place (后来的我们 isn't 后来). A KTV's own video often doesn't say who sings it: there the name does, if the title says nothing
 * else. Null: none, or one that doesn't go as the song does.
 */
export function versionOf(title: string, channel = ""): DjSong | null {
  const t = fold(title);
  if (OTHERWISE.test(t)) return null;
  const all = letters(title);
  const by = ` ${words(`${title} · ${channel}`)} `;
  const close = by.replace(/ /g, "");
  // (a name in Latin letters is whole words; one in characters may have any letters next to it, a single one no other character)
  const named = ours().filter((o) => all.includes(o.name) && (HAN.test(o.name) ? o.name.length > 1 || new RegExp(`(?<!\\p{Script=Han})${o.name}(?!\\p{Script=Han})`, "u").test(t) : namesSong(t, fold(own(o.song[1])))));
  // (a short singer's name too: IU isn't in "Aquarius"; BTS is in "BTSVEVO")
  const sung = (w: string) => {
    const one = w.replace(/ /g, "");
    return HAN.test(w) || one.length > 4 ? close.includes(one) : by.includes(` ${w} `) || by.includes(` ${one} `) || by.includes(` ${one}vevo`);
  };
  const theirs = named.filter((o) => o.who.some(sung));
  const at = (o: Ours) => all.indexOf(o.name);
  const best = theirs.sort((a, b) => at(a) - at(b) || b.name.length - a.name.length)[0];
  if (best) return best.song;
  if (!isKaraoke({ t: title, a: channel })) return null;
  const left = letters(t.replace(SAID, " "));
  const alone = named.filter((o) => o.name === left);
  return alone.length === 1 ? alone[0].song : null;
}

/** How fast a video goes that's another version of one of ours: about as fast as ours, and it's danced to as ours is. */
export function versionTempo(title: string, channel = ""): SongTempo | null {
  const song = versionOf(title, channel);
  return song && tempoOf(song[0]);
}
