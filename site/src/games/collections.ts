import type { T } from "../i18n";
import { COLLECTION_TITLES, type CollectionId } from "../router";
import { GAMES, GAME_BY_ID, type GameId, type GameMeta } from "./registry";

const available = (g: GameMeta) => g.ready && !g.hidden;
const games = GAMES.filter(available);
const featured = (g: GameMeta) => Number(g.category === "online" || !!g.stage || !!g.speaker);
const icebreakers: GameId[] = ["superlatives", "undercover", "postit", "punchline", "straightface", "crack", "passphrase", "saynext", "draw", "tune"];

function collection(id: CollectionId, intro: T, seoTitle: string, pick: GameMeta[]) {
  return {
    id,
    title: COLLECTION_TITLES[id],
    intro,
    seo: { title: seoTitle, description: `${intro.zh} ${intro.en}` },
    pick,
  };
}

export const COLLECTIONS = [
  collection(
    "nianhui",
    {
      zh: "年会、团建、公司聚餐：一部手机或一块大屏就能开，不用下载，不用注册，十几二十个人一起玩。",
      en: "Office parties and team events: one phone or one big screen, nothing to install, a room of people playing together.",
    },
    "年会游戏、团建游戏推荐：手机和大屏就能玩 · Office party and team building games | 开席 Lazy Susan",
    games.filter((g) => g.maxPlayers >= 8 && g.category !== "drink").sort((a, b) => featured(b) - featured(a)),
  ),
  collection(
    "family",
    {
      zh: "过年、周末、家庭聚会：老人小孩都能玩，没有喝酒，不用看说明，打开就开始。",
      en: "Holidays, weekends, family get-togethers: for grandparents and kids alike, no drinking, no rules to read first.",
    },
    "家庭聚会游戏、过年全家玩的游戏 · Family party games for all ages | 开席 Lazy Susan",
    // (what's opened from its page plays by the family's rules: CollectionPage.tsx)
    games.filter((g) => g.family),
  ),
  collection(
    "drinking",
    {
      zh: "朋友喝一杯的时候玩：真心话、国王游戏、转盘，一部手机传着玩，罚什么可以自己定。",
      en: "For a night in with friends: one phone passed around, and you can set your own penalty instead of a drink.",
    },
    "酒桌游戏、喝酒游戏大全：一部手机就能玩 · Drinking games on one phone | 开席 Lazy Susan",
    games.filter((g) => g.category === "drink"),
  ),
  collection(
    "icebreaker",
    {
      zh: "第一次见面、新同学、新同事：几分钟就熟起来，不尴尬，谁都能接得上。",
      en: "First meetings, new classmates, new teammates: a few minutes and everyone's talking, nobody left out.",
    },
    "破冰游戏推荐：第一次见面也不尴尬 · Icebreaker games for new groups | 开席 Lazy Susan",
    icebreakers.map((id) => GAME_BY_ID[id]).filter(available),
  ),
];
