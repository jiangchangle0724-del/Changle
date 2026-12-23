/**
 * 小世界 (src/split/worlds.ts, worldname.ts): which little world a ledger's name asks for. `npx tsx tests/split-worlds.test.ts`
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { WORLD_WORD } from "../src/split/lines";
import { worldFor, worldOf } from "../src/split/worldname";
import { isWorld, WORLDS, type World } from "../src/split/worlds";
import { firstWorlds, nameIdeas } from "../src/split/season";
import { FIRST_WORLDS, W } from "../src/split/words";

let failed = 0;
const eq = (got: unknown, want: unknown, msg: string) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(ok ? "ok  " : "FAIL", msg, ok ? "" : `→ ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
};

// what people really call their ledgers, in both languages
const NAMES: Record<World, string[]> = {
  table: ["", "周末", "我们的账", "123", "Steve & Amy", "ABC", "十二月", "Q4", "barn", "carla", "seaborn"],
  dinner: ["周五火锅", "海底捞", "川味海鲜", "吃吃喝喝", "Dim sum Sunday", "Friday dinner", "奶茶", "团建", "BBQ @ Jason's", "聚会"],
  snow: ["惠斯勒周末", "Whistler weekend", "北海道滑雪", "Big White ski trip", "班夫", "snowboard gang"],
  home: ["合租 1205", "室友", "房租水电", "Apartment 1205", "Roommates", "家用", "Kits house bills"],
  road: ["落日自驾", "加州公路", "拼车", "Road trip", "油费", "Utah"],
  sea: ["Tofino", "海边三天", "三亚", "Maui", "Bowen Island", "冲浪", "Galiano kayaking"],
  city: ["东京五日", "上海", "NYC", "Seattle weekend", "拉斯维加斯", "Tokyo 2027", "迪士尼"],
  party: ["Ashley 生日", "小雪生日", "Amy's birthday", "生日派对", "婚礼份子", "Halloween"],
  camp: ["Golden Ears 露营", "周末徒步", "Camping at Porteau", "野餐", "Hiking"],
  fly: ["日本机票", "欧洲两周", "Spring vacation", "蜜月", "Italy", "回国"],
  christmas: ["圣诞聚餐", "圣诞派对", "平安夜", "交换礼物", "Christmas dinner", "Xmas @ Amy's", "Secret Santa"],
  newyear: ["跨年", "年夜饭", "春节", "New Year's Eve", "CNY 2027", "元旦"],
  games: ["周三麻将", "德州扑克", "桌游夜", "Board games", "剧本杀", "poker"],
  shop: ["Costco", "超市", "团购", "Groceries", "T&T", "宜家"],
  sport: ["羽毛球", "周日篮球", "Badminton Tuesdays", "gym", "pickleball"],
  music: ["KTV", "演唱会", "Concert", "酒吧", "karaoke night", "k歌"],
};
for (const world of WORLDS) eq(NAMES[world].map((n) => [n, worldFor(n)]).filter(([, w]) => w !== world), [], `${world}: ${NAMES[world].filter(Boolean).slice(0, 4).join("、")}…`);

eq(worldOf({ name: "惠斯勒周末", world: "party" }), "party", "the one picked, whatever the name says");
eq(worldOf({ name: "惠斯勒周末", world: "mars" }), "snow", "one there is no picture of: the one the name asks for");
eq([isWorld("snow"), isWorld("Snow"), isWorld(""), isWorld(null), isWorld("constructor")], [true, false, false, false, false], "a world is one of the list, exactly");
eq(WORLDS.filter((w) => !W[WORLD_WORD[w]]?.zh || !W[WORLD_WORD[w]]?.en), [], "every world has a name in both languages");
eq(new Set(WORLDS.map((w) => W[WORLD_WORD[w]].zh)).size, WORLDS.length, "no two worlds are called the same");

// every world has its pictures (in a list, on a cover, to pick from) and its light
const css = readFileSync("src/split/split.css", "utf8");
eq(WORLDS.filter((w) => !["", "-lg", "-sm"].every((size) => existsSync(`src/split/worlds/${w}${size}.webp`))), [], "every world has its three pictures");
eq(WORLDS.filter((w) => !new RegExp(`\\.is-world-${w} \\{ --world: var\\(--gel-\\w+\\); \\}`).test(css)), [], "and a light, one of the site's");
eq(WORLDS.filter((w) => statSync(`src/split/worlds/${w}.webp`).size > 90_000 || statSync(`src/split/worlds/${w}-lg.webp`).size > 160_000 || statSync(`src/split/worlds/${w}-sm.webp`).size > 40_000), [], "none of them heavy for a phone on a bad signal");
eq(WORLDS.filter((w) => !existsSync(`src/split/worlds/${w}-turn.avif`)), [], "every world can be turned: its 48 sides are on a sheet");
eq(WORLDS.filter((w) => existsSync(`src/split/worlds/${w}-turn.avif`) && statSync(`src/split/worlds/${w}-turn.avif`).size > 520_000), [], "and no sheet is heavy either");
// the names that can be had in one tap, and the first page's ledgers, each show a world of their own
// (whatever the day: a season puts one of its own first)
const DAYS = ["2026-11-30", "2026-12-01", "2026-12-26", "2026-12-27", "2026-12-31", "2027-01-01", "2027-01-15", "2027-02-20", "2027-02-21"];
for (const lang of ["zh", "en"] as const)
  for (const day of DAYS) {
    const ideas = nameIdeas(lang, day).map(worldFor);
    eq([ideas.includes("table"), new Set(ideas).size], [false, ideas.length], `the ready names, ${lang}, ${day}: ${ideas.join(", ")}`);
  }
for (const day of DAYS) eq(firstWorlds(day).filter(([w, name]) => worldFor(name.zh) !== w || worldFor(name.en) !== w).map(([w]) => w), [], `the first page shows what those names would really get, ${day}`);
eq(DAYS.map((day) => firstWorlds(day)[0][1].zh), ["惠斯勒周末", "圣诞聚餐", "圣诞聚餐", "一起跨年", "一起跨年", "惠斯勒周末", "年夜饭", "年夜饭", "惠斯勒周末"], "December starts with Christmas, then New Year's Eve, and 年夜饭 when it is near");
eq([firstWorlds("2026-12-22").length, nameIdeas("zh", "2026-12-22")[0], nameIdeas("en", "2026-12-22")[0]], [FIRST_WORLDS.length + 1, "圣诞", "Christmas"], "the season's own comes before the rest, which all stay");

if (failed) {
  console.error(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nall good");
