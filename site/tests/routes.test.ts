/* The site's addresses (src/router.ts). Run with `npx tsx tests/routes.test.ts` */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { GAMES } from "../src/games/registry";
import { bare, langIn } from "../src/i18n";
import { fromLegacyHash, gameFrom, inTongues, parse, pathIn, pathOf, stageOf, type Route } from "../src/router";
import { titleOf } from "../src/titles";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const at = (url: string) => {
  const u = new URL(url, "https://changle.ca");
  return parse(u.pathname, u.search);
};

// every game has its own address, and they are all different
const slugs = GAMES.map((g) => g.slug);
ok(new Set(slugs).size === GAMES.length, `${GAMES.length} games, ${new Set(slugs).size} different addresses`);
ok(slugs.every((s) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s)), "every address is lowercase words joined by -");
for (const g of GAMES) {
  ok(gameFrom(g.slug) === g.id && gameFrom(g.id) === g.id, `${g.slug} and the old id ${g.id} both find ${g.id}`);
  if (g.hidden) {
    ok(same(at(`/g/${g.slug}`), { kind: "home", tab: "party" }), `/g/${g.slug} is home: a hidden game has no card`);
    const play = at(`/g/${g.slug}/play`);
    if (g.speaker) ok(same(play, { kind: "tv", game: g.id }), `/g/${g.slug}/play is its big screen`);
    else ok(g.ready ? same(play, { kind: "game", id: g.id }) : play.kind === "home", `/g/${g.slug}/play ${g.ready ? "opens the hidden game: its own address is the only way in" : "is home (not playable yet)"}`);
    continue;
  }
  ok(same(at(`/g/${g.slug}`), { kind: "home", tab: "party", game: g.id }), `/g/${g.slug} is its card over home`);
  const play = at(`/g/${g.slug}/play`);
  if (g.speaker) {
    ok(same(play, { kind: "tv", game: g.id }) && pathOf(play) === g.speaker, `/g/${g.slug}/play is its big screen, ${g.speaker}`);
    continue;
  }
  if (g.stage) {
    // on its own Worker (一起跳): its card here, and the page leaves for the stage
    ok(same(play, { kind: "home", tab: "party", game: g.id }), `/g/${g.slug}/play shows its card while it leaves`);
    ok(stageOf(`/g/${g.slug}/play`) === g.stage.screen && stageOf(`/g/${g.slug}/play/`) === g.stage.screen, `/g/${g.slug}/play goes to ${g.stage.screen}`);
    ok(stageOf(`/g/${g.slug}`) === null, `/g/${g.slug} stays on its card`);
    // (at a table it's the way in, party/stage: ONLINE_GAMES lists it once its own page can take over a room the table opened; tests/stage.test.ts)
    continue;
  }
  ok(g.ready ? same(play, { kind: "game", id: g.id }) : play.kind === "home", `/g/${g.slug}/play ${g.ready ? "is the game" : "is its card (not playable yet)"}`);
}

// each page's address comes back as the same page
const pages: Route[] = [
  { kind: "home", tab: "party" },
  { kind: "home", tab: "tools" },
  { kind: "home", tab: "wish" },
  { kind: "home", tab: "wish", wish: 12 },
  { kind: "home", tab: "wish", wish: "new" },
  { kind: "home", tab: "party", game: "truth" },
  { kind: "game", id: "rogue" },
  { kind: "room", code: "ABCD" },
  { kind: "me" },
  { kind: "me", tab: "friends" },
  { kind: "figure" },
  { kind: "toy" },
  { kind: "emailCancel" },
  { kind: "deleteCancel" },
  { kind: "admin" },
  { kind: "admin", desk: "content" },
  { kind: "signin" },
  { kind: "signin", next: "/tuan/t/abc?from=wx" },
  { kind: "privacy" },
  { kind: "terms" },
  { kind: "user", id: "uabc12345" },
  { kind: "chat", id: "uabc12345" },
  { kind: "tv" },
  { kind: "tv", code: "WXYZ" },
  { kind: "tv", code: "WXYZ", game: "punchline" },
  { kind: "tv", game: "dj" },
  { kind: "djtest" },
  { kind: "split" },
  { kind: "split", id: "doVm5qAluIJHUA77i3DeVA" },
  { kind: "split", id: "guide" },
  { kind: "tool", id: "currency" },
  { kind: "tool", id: "clock" },
  { kind: "tool", id: "price" },
  { kind: "tool", id: "clock", q: "t=20261223T0130Z&c=vancouver,china" },
  { kind: "finance" },
  { kind: "finance", handoff: "n0nce_made-up_for-a-test-0123456789ABCDEFGH" },
  { kind: "jian" },
  { kind: "jian", handoff: "n0nce_made-up_for-a-test-0123456789ABCDEFGH" },
];
for (const r of pages) ok(same(at(pathOf(r)), r), `${pathOf(r)} round-trips`);
// a game's own link (猜歌名's challenges) keeps its ?c=, and only one that could be one
ok(same(at("/g/name-that-tune/play?c=MXx6aC1lbg_x"), { kind: "game", id: "tune", c: "MXx6aC1lbg_x" }) && pathOf({ kind: "game", id: "tune", c: "MXx6aC1lbg_x" }) === "/g/name-that-tune/play?c=MXx6aC1lbg_x", "a game's link of its own (?c=) stays on the address");
ok(same(at("/g/name-that-tune/play?c=%3Cscript%3E"), { kind: "game", id: "tune" }) && same(at("/g/name-that-tune?c=MXx6aC1lbg"), { kind: "home", tab: "party", game: "tune" }), "a ?c= that can't be one is dropped; a card has none");

// a tool on its page; a name that isn't a tool is no page (home), and /tools stays the tab
ok(same(at("/tools/currency/"), { kind: "tool", id: "currency" }), "/tools/currency/ is the currency page");
ok(same(at("/tools/nope"), { kind: "home", tab: "party" }) && same(at("/tools/constructor"), { kind: "home", tab: "party" }), "/tools/<not a tool> is no page");
ok(same(at("/tools"), { kind: "home", tab: "tools" }), "/tools is still the Tools tab");
ok(same(at("/tools/clock?t=20261223T0130Z&c=vancouver,china&from=friend&utm_source=wechat"), { kind: "tool", id: "clock", q: "t=20261223T0130Z&c=vancouver,china" }), "a time someone sent stays on the address, where it came from goes");
ok(same(at("/tools/clock?t=%3Cscript%3E&c=a%20b"), { kind: "tool", id: "clock" }) && same(at("/tools/clock?from=friend"), { kind: "tool", id: "clock" }), "and what no tool could have written goes too");
ok(titleOf({ kind: "tool", id: "price" }, "zh") === "哪个更划算 · 开席 Lazy Susan" && titleOf({ kind: "tool", id: "clock" }, "en") === "World clock · 开席 Lazy Susan", "a tool's page is titled with its name");

// 心里有数's page here: the nonce it was opened with stays in the address (a sheet closing reads the address again), and only what could be a nonce is kept
ok(same(at("/tools/finance/"), { kind: "finance" }) && pathOf(at("/tools/finance/")) === "/tools/finance", "/tools/finance is 心里有数's page");
for (const bad of ["%3Cscript%3E", "short", "n".repeat(65), "has space in it and is long enough", "https://elsewhere.example/aaaaaaaaaaaaaaaa", ""])
  ok(same(at(`/tools/finance?handoff=${bad}`), { kind: "finance" }) && pathOf(at(`/tools/finance?handoff=${bad}`)) === "/tools/finance", `a ?handoff= that can't be a nonce is dropped (${bad.slice(0, 12) || "empty"})`);
ok(same(at(`/tools/finance?handoff=${"n".repeat(20)}`), { kind: "finance", handoff: "n".repeat(20) }) && same(at(`/tools/finance?handoff=${"n".repeat(64)}&to=https://elsewhere.example`), { kind: "finance", handoff: "n".repeat(64) }), "a nonce is 20 to 64 of the letters a nonce has, and nothing else in the address is kept");
ok(pathOf(at(`/tools/finance?handoff=${"n".repeat(43)}&to=https://elsewhere.example`)) === `/tools/finance?handoff=${"n".repeat(43)}`, "the address is written back with the nonce alone");
ok(titleOf({ kind: "finance" }, "zh") === "心里有数 · 开席 Lazy Susan" && titleOf({ kind: "finance", handoff: "n".repeat(43) }, "en") === "MoneyLens · 开席 Lazy Susan", "心里有数's page is titled with its name");
// 见山's page here keeps its nonce by the same rule
ok(same(at(`/tools/jian/?handoff=${"n".repeat(43)}&to=https://elsewhere.example`), { kind: "jian", handoff: "n".repeat(43) }) && same(at("/tools/jian?handoff=short"), { kind: "jian" }), "/tools/jian is 见山's page, with its nonce and nothing else");
ok(titleOf({ kind: "jian" }, "zh") === "见山 · 开席 Lazy Susan" && titleOf({ kind: "jian", handoff: "n".repeat(43) }, "en") === "Worth the Climb · 开席 Lazy Susan", "见山's page is titled with its name");
ok(at("/tools/financeX").kind === "home" && at("/tools/finance/more").kind === "home", "an address near it is no page");

// addresses written another way land on the site's own spelling
ok(pathOf(at("/g/truth")) === "/g/truth-or-dare", "/g/truth (an old id) becomes /g/truth-or-dare");
ok(pathOf(at("/g/truth-or-dare/")) === "/g/truth-or-dare", "a trailing slash goes");
ok(pathOf(at("/t/abcd")) === "/t/ABCD", "a table code is upper case");
ok(pathOf(at("/tv/wxyz?g=punchline")) === "/tv/WXYZ?g=punchline", "the big screen keeps its game");
ok(pathOf(at("/nowhere")) === "/", "an address that isn't a page is home");
ok(pathOf(at("/g/no-such-game")) === "/", "a game that doesn't exist is home");
ok(same(at("/settings"), { kind: "home", tab: "party", open: "settings" }) && pathOf(at("/settings")) === "/", "/settings opens settings over home, at /");
ok(same(at("/login"), { kind: "home", tab: "party", open: "login" }) && pathOf(at("/login")) === "/", "/login opens sign-in over home, at /");
ok(at("/dev/show").kind === "home", "the development-only page isn't there outside development");
ok(pathOf(at("/dj")) === "/dj" && same(at("/dj"), { kind: "tv", game: "dj" }), "/dj is the big screen with the DJ booth up, and keeps its short address");
ok(pathOf(at("/DJ/test/")) === "/dj/test", "/dj/test is the booth's sound check");
ok(pathOf(at("/tv?g=dj-booth")) === "/dj", "/tv?g=dj-booth is /dj");
// 两清: the list of ledgers, and one ledger by an id only its phone knows
ok(pathOf(at("/split/")) === "/split", "/split/ is /split");
ok(same(at("/split/a_b-C9"), { kind: "split", id: "a_b-C9" }), "a ledger's id is letters, digits, - and _, kept as written");
ok(at("/split/short").kind === "home" && at("/split/has.dot.in.it").kind === "home" && at(`/split/${"x".repeat(65)}`).kind === "home", "what couldn't be a ledger's id isn't a page");
ok(same(at("/split/abcdef/snow"), { kind: "split", id: "abcdef" }) && pathOf(at("/split/abcdef/snow")) === "/split/abcdef", "a link that was sent names the ledger's little world after it: the same page, whose address has none");
ok(at("/split/abcdef/snow/more").kind === "home" && at("/split/abcdef/2").kind === "home", "nor is anything else under a ledger");

// 许愿罐: one wish's own address, as it's shared
ok(same(at("/wish/12?from=friend"), { kind: "home", tab: "wish", wish: 12 }) && same(at("/wish/12/"), { kind: "home", tab: "wish", wish: 12 }), "/wish/12 is the jar with that wish's star out");
ok(same(at("/wish/12。"), { kind: "home", tab: "wish", wish: 12 }) && ["/wish/", "/wish/0", "/wish/abc", "/wish/-1"].every((p) => same(at(p), { kind: "home", tab: "wish" })), "a full stop caught up in the link does no harm, and what isn't a wish is the jar");
ok(titleOf({ kind: "home", tab: "wish", wish: 12 }, "zh") === "许愿罐 · 开席 Lazy Susan" && titleOf({ kind: "home", tab: "wish" }, "en") === "The Wish Jar · 开席 Lazy Susan", "the jar is titled with its name");

// a language in front of an address: the same page, and only those search engines should find have one
ok(langIn("/en/g/undercover") === "en" && langIn("/zh") === "zh" && langIn("/english") === undefined && langIn("/g/undercover") === undefined && langIn("/") === undefined, "/en and /zh in front of an address are its language");
ok(bare("/en/g/undercover") === "/g/undercover" && bare("/zh") === "/" && bare("/en/") === "/" && bare("/english") === "/english" && bare("/") === "/", "and the address is the same without it");
for (const r of [...pages, ...GAMES.filter((g) => !g.hidden).map((g): Route => ({ kind: "home", tab: "party", game: g.id }))]) for (const lang of ["zh", "en"] as const) if (inTongues(r)) ok(same(at(pathIn(lang, r)), r) && langIn(pathIn(lang, r)) === lang, `${pathIn(lang, r)} is ${pathOf(r)}`);
ok(pathIn("en", { kind: "home", tab: "party" }) === "/en", "the home page in English is /en");
ok(!pages.filter(inTongues).some((r) => /^\/(me|admin|t|tv|u|chat|signin|member|wish|dj)\b|\/play|\/split\/./.test(pathOf(r))) && [{ kind: "home", tab: "tools" }, { kind: "split" }, { kind: "tool", id: "price" }, { kind: "nye" }, { kind: "collection", id: "family" }].every((r) => inTongues(r as Route)), "a table, an account and a game under way have no address in one language");
ok(!inTongues({ kind: "nye", tv: true }) && !inTongues(at("/settings")), "nor do the countdown on a TV and an open sheet");

// links from before the change
const legacy: [string, string | null][] = [
  ["#/", "/"],
  ["#/g/truth", "/g/truth-or-dare/play"],
  ["#/g/trip", "/g/been-there/play"],
  ["#/g/nothing", "/"],
  ["#/r/abcd", "/t/ABCD"],
  ["#/tv", "/tv"],
  ["#/tv/wxyz", "/tv/WXYZ"],
  ["#/tv?g=punchline", "/tv?g=punchline"],
  ["#/me", "/me"],
  ["#/me/friends", "/me/friends"],
  ["#/admin", "/admin"],
  ["#/u/uabc12345", "/u/uabc12345"],
  ["#/chat/uabc12345", "/chat/uabc12345"],
  ["#/tools", "/tools"],
  ["#/wish", "/wish"],
  ["#/dev/show?x=1", "/dev/show?x=1"],
  ["#/tv?g=dj", "/dj"],
  ["#/dj/test", "/dj/test"],
  ["#anchor", null],
  ["", null],
];
for (const [hash, want] of legacy) ok(fromLegacyHash(hash) === want, `${hash || "(no hash)"} → ${want}`);

// where signing in may lead afterwards: a page of ours, and nothing else
for (const next of ["https://evil.test/", "//evil.test", "/\\evil.test", "/.//evil.test", "/a/../..//evil.test", "/\t/evil.test", "javascript:alert(1)", "eat", "/" + "x".repeat(300)]) ok(same(at(`/signin?next=${encodeURIComponent(next)}`), { kind: "signin" }), `/signin doesn't lead to ${next.slice(0, 24)}`);
ok(same(at("/signin?next=/eat/&from=qr"), { kind: "signin", next: "/eat/" }), "/signin?next=/eat/ leads back to 随便");

// an app on its own Worker, asked for with something after a "?" and no slash before it (a post's ?from=, Facebook's
// ?fbclid=), comes to the site first: its line in public/_redirects sends that on to the app
const here = (path: string) => new URL(`../${path}`, import.meta.url);
const sent = readFileSync(here("public/_redirects"), "utf8").split("\n");
const apps = ["../games", "../tools"].flatMap((dir) => readdirSync(here(dir)).map((name) => here(`${dir}/${name}/wrangler.jsonc`))).filter((file) => existsSync(file)).flatMap((file) => [...readFileSync(file, "utf8").matchAll(/"pattern":\s*"changle\.ca\/([\w-]+)"/g)].map((m) => m[1]!));
ok(apps.length >= 8, `${apps.length} apps on their own Workers`);
for (const app of apps) ok(sent.includes(`/${app} /${app}/ 302`), `/${app}?from=wx leads to the app`);

// titles
ok(titleOf({ kind: "home", tab: "party" }, "zh") === "开席 Lazy Susan", "home's title");
ok(titleOf({ kind: "game", id: "truth" }, "en") === "真心话大冒险 Truth or Dare · 开席 Lazy Susan", "a game's title has both names");
ok(titleOf({ kind: "room", code: "ABCD" }, "zh").startsWith("桌号 ABCD"), "a table's title in Chinese");
ok(titleOf({ kind: "room", code: "ABCD" }, "en").startsWith("Table ABCD"), "a table's title in English");
ok(titleOf({ kind: "split" }, "zh").startsWith("两清") && titleOf({ kind: "split", id: "abcdef" }, "en").startsWith("All Square"), "两清's title, in each language");
ok(titleOf({ kind: "split", id: "guide" }, "zh").startsWith("两清怎么用") && titleOf({ kind: "split", id: "guide" }, "en").startsWith("How All Square works") && !inTongues({ kind: "split", id: "guide" }), "its manual's, and that is one page for both");

if (failed) {
  console.log(`\n${failed} failure(s)`);
  process.exit(1);
}
console.log("\nall passed");
