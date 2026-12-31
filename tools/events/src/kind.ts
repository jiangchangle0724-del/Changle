// A category from an event's own name, for the ones nobody gave one: the source's labels said
// nothing and the AI answered none (10 December 2026: 42 of 812 events, "Happy Hour Comedy", a
// junior hockey game, a Christmas market among them, so the category menus never showed them).
// Only words that say what a thing is: a class, a clinic or tech help has none of them and stays
// without (CONTRACTS.md, "The 10 categories"), and "holiday" and "Christmas" say nothing in December.
// Set against the categories the sources and the AI gave the other 763 that day, the names said a
// category for 371 and the same one for 9 in 10.
import { STAGE_NAME } from "./music";
import type { Category } from "./types";

/** In this order: the first that says what the event is. */
const KINDS: readonly (readonly [Category, RegExp])[] = [
  // for children, whatever else it is
  ["family", /\b(story ?times?|bab(y|ies)|baby ?times?|toddlers?|preschool(ers)?|kids?|children'?s?|famil(y|ies)|puppets?|santa|lego|dairy barn|petting (zoo|farm))\b|亲子|儿童|宝宝|故事时间/i],
  // on a stage (before a game's "vs": "Stand-up vs Improv" is a show); classical and choral as src/music.ts has them
  ["shows", /\b(comedy|comedians?|stand[- ]?up|improv|musical|burlesque|drag (show|brunch|bingo)|magic show|magicians?|illusionists?|pantomime|panto|sing[- ]?along)\b|\bmagic!|喜剧|脱口秀|音乐剧|话剧|舞剧/i],
  ["shows", STAGE_NAME],
  // a jigsaw's "Puzzle Jazz!" is no concert
  ["social", /\b(jigsaws?|puzzles?|dungeons (&|and) dragons)\b|\bD&D\b|拼图/i],
  // a game: two sides and "vs"; out of doors
  ["outdoors", /\b(vs?\.?|versus)\s+\S|\b(home game|hockey|lacrosse|basketball|volleyball|soccer|rugby|hik(e|es|ing)|run(ners)? club|fun run|5k|10k|skat(e|ing)|snowshoe(ing)?|bird(ing| walk)|nature walk|guided walk)\b|徒步|健行|比赛/i],
  ["concerts", /\b(tribute|live music|live band|jazz|blues|bluegrass|unplugged|album release)\b|演唱会|乐队/i],
  ["nightlife", /\b((cruise|boat|yacht) party|party (cruise|boat)|guest ?list|free cover|no cover|djs?|rave|night ?club|after ?party|dance party|club night|edm|techno|house music|silent disco)\b|夜店|电音/i],
  ["food", /\b(tasting|brunch|wine|beer|cocktails?|whisk(e)?y|cooking|baking|dim sum|potluck|supper club|high tea|afternoon tea|farmers'? market|night market|food truck|buffet)\b|美食|品酒|点心|夜市|自助餐/i],
  ["festivals", /\b(festival|market|bazaar|parade|tree lighting|new year'?s eve|nye|lunar new year|hanukkah)\b|市集|灯会|嘉年华/i],
  ["arts", /\b(exhibit(ion)?s?|museum|artists?|painting|drawing|pottery|ceramics|crafts?|knitting|crochet(ing)?|embroidery|sewing|film|films|movie|movies|screening|cinema|book club|reading club|author|poetry|poets?|writers?|calligraphy|couplets|photography|origami|colou?ring|opening reception)\b|展览|画展|电影|放映|读书会|书法|手工|编织/i],
  ["social", /\b(language exchange|conversation (circle|club|group)s?|meet[- ]?up|mixer|social|networking|trivia|quiz night|board ?games?|games? night|karaoke|bingo|speed dating|mahjong|chess)\b|语言交换|言語交換|ミートアップ|交友|桌游|麻将|聚会/i],
];

/** The category an event's name says, or none. */
export function kindFromName(title: string): Category | null {
  for (const [kind, words] of KINDS) if (words.test(title)) return kind;
  return null;
}

/**
 * The same of the name the AI wrote in Chinese, which says what a band's bare name doesn't: it wrote
 * 「SHIELD / BRYNA MAEVE 音乐演出」 and 「日语与英语交流活动」, and answered no category for either
 * (25 December 2026: 78 of 990 events had none, some 30 of them with one of these words). Only words
 * that went one way in the rest of that day's list (the same category for 359 of 385).
 */
const KINDS_ZH: readonly (readonly [Category, RegExp])[] = [
  ["family", /亲子|儿童|宝宝|幼儿|故事时间|律动|积木/],
  ["shows", /喜剧|脱口秀|开放麦|音乐剧|话剧|舞剧|舞蹈|合唱|艺术表演/],
  // (a match on a pub's screen, before the game itself)
  ["social", /观赛/],
  ["outdoors", /冰球|篮球|足球|球赛|滑雪|溜冰|徒步|健行|柔术|武术|太极|健身/],
  // (a bill of bands: 「SPEAK OF THE DEVIL / WITCHY SISTERS 演出」)
  ["concerts", /音乐演出|音乐现场|现场演出|现场表演|现场音乐|爵士乐|演唱会|乐队|\S \/ \S.*演出$/],
  ["social", /语言交换|英语交流|英语对话|英语练习|口语|会话|对话圈|对话小组|拼字|桌游|英语学习者游戏/],
  ["food", /晚宴|晚餐|自助餐|品酒/],
  ["festivals", /市集|灯会|嘉年华/],
  ["arts", /读书|阅读|写作|展览|画展|艺术展|电影|观影|绘画|涂色|陶艺|手工|(?<!健康)讲座/],
  ["social", /聚会|社交/],
];
/** The least a name can say (and at a club's hour, less than the hour: 「SUBculture Saturdays 演出」, 21:30). */
const A_SHOW_ZH = /演出|表演/;

/** The category an event's Chinese name says, or none. */
export function kindFromChinese(titleZh: string | null): Category | null {
  if (titleZh) for (const [kind, words] of KINDS_ZH) if (words.test(titleZh)) return kind;
  return null;
}

/**
 * A story time, a baby time: for families, whatever its labels made of it. Richmond's library files
 * its "Family Storytime" under a type our reading of its labels takes for 文化展览 (12 of them on
 * 10 December 2026, among 88 story times in 亲子家庭).
 */
const STORY_TIME = /\b(story ?times?|baby ?times?|toddler ?times?)\b|故事时间/i;

/**
 * What a source's label takes for one thing, and its name for another (Eventbrite, 24 December 2026): a club's
 * guest list and a drag brunch under "Food & Drink", a cruise party under "Travel & Outdoor". A tasting or
 * a hike says nothing of the kind, and stays. And on the stage (30 December): a pottery class and a
 * life-drawing one under "Performing & Visual Arts", the cathedral's Dungeons & Dragons among its concerts.
 */
const MISFILED: Partial<Record<Category, readonly Category[]>> = { food: ["shows", "nightlife", "social"], outdoors: ["nightlife"], shows: ["arts", "social"] };

/**
 * The category an event with none gets from its name, else from its Chinese one, else from its hour: what begins
 * at nine in the evening or later (`start`) is a night out (Ticketmaster's "REAL LOVE", 22:00; six of six on 30 December
 * 2026). One that has one keeps it, but a story time filed elsewhere, by its source's labels or by the AI, is
 * 亲子家庭, and one its source misfiled is what its name says. Steve's own choice (`by` "steve") always stays.
 */
export function withName(category: Category | null, title: string, by: string | null = null, titleZh: string | null = null, start = ""): Category | null {
  if (category === null) return kindFromName(title) ?? kindFromChinese(titleZh) ?? (start.slice(11, 13) >= "21" ? "nightlife" : A_SHOW_ZH.test(titleZh ?? "") ? "shows" : null);
  if (by === "rule" && MISFILED[category]) {
    const said = kindFromName(title);
    if (said && MISFILED[category].includes(said)) return said;
  }
  return by !== "steve" && category !== "family" && STORY_TIME.test(title) ? "family" : category;
}
