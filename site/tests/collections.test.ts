/* The four occasion pages and their addresses. Run with `npx tsx tests/collections.test.ts`. */
import { strict as assert } from "node:assert";
import { COLLECTIONS } from "../src/games/collections";
import { GAMES, GAME_BY_ID, type GameId, type GameMeta } from "../src/games/registry";
import { parse, pathOf, titleOf } from "../src/router";

const titles = {
  nianhui: { zh: "年会和团建游戏", en: "Office party games" },
  family: { zh: "全家一起玩", en: "Games for the whole family" },
  drinking: { zh: "酒桌游戏", en: "Drinking games" },
  icebreaker: { zh: "破冰游戏", en: "Icebreakers" },
};
const ids = COLLECTIONS.map((c) => c.id);
assert.equal(new Set(ids).size, ids.length);
assert.deepEqual(ids.sort(), Object.keys(titles).sort());

const available = GAMES.filter((g) => g.ready && !g.hidden);
const gameIds = (games: readonly GameMeta[]) => games.map((g) => g.id);
const icebreakers: GameId[] = ["superlatives", "undercover", "postit", "punchline", "straightface", "draw", "tune"];
for (const { id, title, intro, seo, pick } of COLLECTIONS) {
  assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  const path = `/games/${id}`;
  const route = parse(path);
  assert.deepEqual(route, { kind: "collection", id });
  assert.equal(pathOf(route), path);
  assert.deepEqual(parse(path + "/"), route);
  assert.deepEqual(title, titles[id]);
  for (const lang of ["zh", "en"] as const) {
    assert.equal(titleOf(route, lang), `${title[lang]} · 开席 Lazy Susan`);
    assert(intro[lang].trim() && seo.description.includes(intro[lang]), `${id} description includes the ${lang} intro`);
  }
  assert.match(seo.title, /[\u4e00-\u9fff].+ · [A-Za-z].+ \| 开席 Lazy Susan$/);

  const picked = gameIds(pick);
  assert(pick.length > 0, `${id} has games`);
  assert.equal(new Set(picked).size, pick.length, `${id} has no repeats`);
  for (const g of pick) {
    assert.equal(GAME_BY_ID[g.id], g);
    assert(g.ready && !g.hidden, `${id} can show ${g.id}`);
  }
  if (id === "family") {
    assert(pick.every((g) => g.category !== "drink"));
    assert.deepEqual(new Set(picked), new Set(gameIds(available.filter((g) => g.family))));
  } else if (id === "drinking") {
    assert.deepEqual(new Set(picked), new Set(gameIds(available.filter((g) => g.category === "drink"))));
  } else if (id === "nianhui") {
    const large = available.filter((g) => g.maxPlayers >= 8 && g.category !== "drink");
    assert.deepEqual(new Set(picked), new Set(gameIds(large)));
    const first = large.filter((g) => g.category === "online" || g.speaker || g.stage);
    assert.deepEqual(new Set(picked.slice(0, first.length)), new Set(gameIds(first)), "online and big-screen games come first");
  } else if (id === "icebreaker") {
    assert.deepEqual(picked, icebreakers.filter((key) => available.includes(GAME_BY_ID[key])));
  }
  console.log(`ok   ${path} round-trips, both languages, ${pick.length} games`);
}

for (const path of ["/games", "/games/nope", "/games/constructor", "/games/family/play"]) {
  assert.deepEqual(parse(path), { kind: "home", tab: "party" });
  assert.equal(pathOf(parse(path)), "/");
}
console.log("ok   unknown collection addresses go home");
