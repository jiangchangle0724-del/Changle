// A game's name in Chinese: which sport, and the two teams as Chinese fans here call them. Ticketmaster's
// names stay as they are for the AI (it made "Tucson Roadrunners" into hares: KEEP_TITLE in src/ai.ts),
// so the Canucks' games stood in English on the Chinese page, where "加人" found three of the six; and it
// wrote "温哥华 Giants" on its own (25 December 2026). So the teams are written down here: the home sides of
// Greater Vancouver, and the NHL's 32. A visitor that isn't here keeps its own name.

/** The home sides: the sport, and the name (its own where no Chinese one is in use). */
const HOME: readonly (readonly [team: string, zh: string, sport: string])[] = [
  ["Vancouver Canucks", "温哥华加人队", "冰球"],
  ["Abbotsford Canucks", "阿伯茨福德加人队", "冰球"],
  ["Vancouver Giants", "温哥华巨人队", "冰球"],
  ["Vancouver Goldeneyes", "Vancouver Goldeneyes", "女子冰球"],
  ["Langley Rivermen", "Langley Rivermen", "冰球"],
  ["Surrey Eagles", "Surrey Eagles", "冰球"],
  ["Coquitlam Express", "Coquitlam Express", "冰球"],
  ["Vancouver Whitecaps", "温哥华白帽队", "足球"],
  ["Vancouver Rise", "Vancouver Rise", "女子足球"],
  ["Vancouver Warriors", "温哥华勇士队", "长曲棍球"],
  ["Vancouver Canadians", "温哥华加拿大人队", "棒球"],
  ["Vancouver Bandits", "Vancouver Bandits", "篮球"],
  ["BC Lions", "卑诗雄狮队", "橄榄球"],
];

const NHL: readonly (readonly [team: string, zh: string])[] = [
  ["Anaheim Ducks", "阿纳海姆鸭队"],
  ["Boston Bruins", "波士顿棕熊队"],
  ["Buffalo Sabres", "布法罗军刀队"],
  ["Calgary Flames", "卡尔加里火焰队"],
  ["Carolina Hurricanes", "卡罗来纳飓风队"],
  ["Chicago Blackhawks", "芝加哥黑鹰队"],
  ["Colorado Avalanche", "科罗拉多雪崩队"],
  ["Columbus Blue Jackets", "哥伦布蓝衣队"],
  ["Dallas Stars", "达拉斯星队"],
  ["Detroit Red Wings", "底特律红翼队"],
  ["Edmonton Oilers", "埃德蒙顿油人队"],
  ["Florida Panthers", "佛罗里达美洲豹队"],
  ["Los Angeles Kings", "洛杉矶国王队"],
  ["Minnesota Wild", "明尼苏达荒野队"],
  ["Montreal Canadiens", "蒙特利尔加拿大人队"],
  ["Nashville Predators", "纳什维尔掠夺者队"],
  ["New Jersey Devils", "新泽西魔鬼队"],
  ["New York Islanders", "纽约岛人队"],
  ["New York Rangers", "纽约游骑兵队"],
  ["Ottawa Senators", "渥太华参议员队"],
  ["Philadelphia Flyers", "费城飞人队"],
  ["Pittsburgh Penguins", "匹兹堡企鹅队"],
  ["San Jose Sharks", "圣何塞鲨鱼队"],
  ["Seattle Kraken", "西雅图海怪队"],
  ["St. Louis Blues", "圣路易斯蓝调队"],
  ["Tampa Bay Lightning", "坦帕湾闪电队"],
  ["Toronto Maple Leafs", "多伦多枫叶队"],
  ["Utah Mammoth", "犹他猛犸象队"],
  ["Vancouver Canucks", "温哥华加人队"],
  ["Vegas Golden Knights", "维加斯金骑士队"],
  ["Washington Capitals", "华盛顿首都人队"],
  ["Winnipeg Jets", "温尼伯喷气机队"],
];

/** Accents and marks aside: "Montréal Canadiens", "St Louis Blues". */
const plain = (s: string) => s.normalize("NFKD").replace(/\p{M}|\./gu, "").toLowerCase();
const HOME_BY = new Map(HOME.map(([team, zh, sport]) => [plain(team), { zh, sport }]));
const NHL_BY = new Map(NHL.map(([team, zh]) => [plain(team), zh]));

/** Two sides and "vs", then what a seller adds: "Vancouver Canucks vs. Calgary Flames - Lunar New Year Night". */
const GAME = /^(.+?)\s+(?:vs?\.?|versus)\s+(.+?)(\s*(?:[([|]|\s[-–—]\s).*)?$/i;

/** 冰球赛：温哥华加人队对阵洛杉矶国王队; null for what isn't a home game of a team here ("Coyote vs. Acme"). */
export function gameInChinese(title: string): string | null {
  const m = GAME.exec(title.trim());
  if (!m) return null;
  const home = HOME_BY.get(plain(m[1]).replace(/ fc$/, ""));
  if (!home) return null;
  const away = NHL_BY.get(plain(m[2])) ?? HOME_BY.get(plain(m[2]))?.zh ?? m[2];
  // (a space between Chinese and a name in English, as the rest of the page has)
  const latin = (s: string) => /^[\p{Script=Latin}\d]/u.test(s);
  return `${home.sport}赛：${home.zh}${latin(home.zh) ? " " : ""}对阵${latin(away) ? " " : ""}${away}${(m[3] ?? "").trimEnd()}`;
}
