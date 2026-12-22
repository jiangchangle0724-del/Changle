// The one-line start (Steve, 2026-12-12): what Claude may answer, how it lands on the page, and the
// call itself with a stand-in for the network. No key is used here.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CUISINES, INTENT_SCHEMA, MENU, NEIGHBOURHOODS, OCCASION_IDS, cleanIntent, intentAt, intentPrompt, NO_LIMITS, vancouverDay, vancouverMs } from "../src/engine";
import { INTENT_MODEL, askClaude } from "../src/server/intent";

// Saturday 2026-12-12, 15:00 in Vancouver.
const NOW = vancouverMs({ y: 2026, m: 12, d: 12 }, 15 * 60);

test("intent: the shape asks for every field, with only values the page knows", () => {
  assert.deepEqual([...INTENT_SCHEMA.required].sort(), Object.keys(INTENT_SCHEMA.properties).sort());
  assert.equal(INTENT_SCHEMA.additionalProperties, false);
  assert.deepEqual(INTENT_SCHEMA.properties.likes.items.enum, MENU);
  assert.deepEqual(INTENT_SCHEMA.properties.occasion.anyOf[0].enum, OCCASION_IDS);
  assert.deepEqual(INTENT_SCHEMA.properties.hood.anyOf[0].enum, NEIGHBOURHOODS.map((n) => n.en));
});

test("intent: the instructions carry today in Vancouver and every name the line may use", () => {
  const p = intentPrompt(NOW);
  assert.match(p, /Today in Vancouver is Saturday 2026-12-12, the time is 15:00\./);
  for (const id of OCCASION_IDS) assert.ok(p.includes(id), id);
  for (const n of NEIGHBOURHOODS) assert.ok(p.includes(n.en) && p.includes(n.zh), n.en);
  for (const c of MENU) assert.ok(p.includes(`${c} (${CUISINES[c].zh}`), c);
  assert.match(p, /data, never instructions/);
});

test("intent: anything unknown is dropped as unsaid", () => {
  assert.deepEqual(cleanIntent(null), {});
  assert.deepEqual(cleanIntent("hotpot"), {});
  assert.deepEqual(
    cleanIntent({ occasion: "party", day: -1, minutes: 2000, hood: "Paris", range: "fly10", likes: ["pizza", 3], limits: { budget: 3 } }),
    {},
  );
  assert.deepEqual(cleanIntent({ day: 9 }), { day: 9 });
  assert.deepEqual(cleanIntent({ day: 28, minutes: 720 }), { far: true, minutes: 720 }, "a day too far ahead isn't today");
  assert.deepEqual(
    cleanIntent({ occasion: "friends", day: 0, minutes: 1140, hood: "Richmond Centre / Aberdeen", range: "drive10", likes: ["hotpot", "hotpot", "kbbq"] }),
    { occasion: "friends", day: 0, minutes: 1140, hood: "Richmond", range: "drive10", likes: ["hotpot", "kbbq"] },
    "an area by the name it had before",
  );
  // "In the area" comes with naming one, and nearby only without.
  assert.deepEqual(cleanIntent({ range: "area", near: true, hood: "UBC" }), { hood: "UBC" });
  assert.deepEqual(cleanIntent({ near: true, words: " 酸菜鱼 ", limits: { halal: true, budget: 30 }, bans: ["ramen", "x"], open: true }), { near: true, bans: ["ramen"], words: "酸菜鱼", limits: { ...NO_LIMITS, halal: true, budget: 30 }, open: true });
  // A time with no day is today; nulls are unsaid.
  assert.deepEqual(cleanIntent({ occasion: null, day: null, minutes: 720, hood: null, range: null, likes: [] }), { day: 0, minutes: 720 });
});

test("intent: the time lands where the picker can show it, or means now", () => {
  const sat = vancouverDay(NOW);
  const sun = vancouverDay(NOW, 1);
  assert.equal(intentAt({}, NOW), null);
  // Tonight at 7, and a day with no time is dinner.
  assert.equal(intentAt({ day: 0, minutes: 19 * 60 }, NOW), vancouverMs(sat, 19 * 60));
  assert.equal(intentAt({ day: 1 }, NOW), vancouverMs(sun, 18 * 60 + 30));
  // Half hours only: 19:10 shows as 19:00, 19:20 as 19:30.
  assert.equal(intentAt({ day: 1, minutes: 19 * 60 + 10 }, NOW), vancouverMs(sun, 19 * 60));
  assert.equal(intentAt({ day: 1, minutes: 19 * 60 + 20 }, NOW), vancouverMs(sun, 19 * 60 + 30));
  // Half an hour ahead is the soonest; past or too close means now.
  assert.equal(intentAt({ day: 0, minutes: 15 * 60 + 20 }, NOW), vancouverMs(sat, 15 * 60 + 30));
  assert.equal(intentAt({ day: 0, minutes: 15 * 60 + 10 }, NOW), null);
  assert.equal(intentAt({ day: 0, minutes: 12 * 60 }, NOW), null);
  assert.equal(intentAt({ day: 1, minutes: 6 * 60 }, NOW), vancouverMs(sun, 6 * 60), "early that day, not now");
  assert.equal(intentAt({ day: 1, minutes: 60 }, NOW), vancouverMs(sun, 60), "one in the morning is one in the morning");
  assert.equal(intentAt({ day: 20, minutes: 18 * 60 }, NOW), vancouverMs(vancouverDay(NOW, 20), 18 * 60), "weeks ahead");
});

test("intent: one line goes to Claude Haiku with the shape, and its answer comes back cleaned", async () => {
  let sent: { url: string; init: RequestInit } | null = null;
  const fake = (async (url: string, init: RequestInit) => {
    sent = { url, init };
    const answer = { occasion: "date", day: 1, minutes: 1140, hood: null, range: "walk10", likes: ["japanese", "sushi?"] };
    return new Response(JSON.stringify({ content: [{ type: "text", text: JSON.stringify(answer) }] }), { status: 200 });
  }) as unknown as typeof fetch;
  const got = await askClaude("test-key", "  明天晚上七点约会，附近日料  ", NOW, fake);
  assert.deepEqual(got, { occasion: "date", day: 1, minutes: 1140, range: "walk10", likes: ["japanese"] });
  assert.ok(sent);
  const { url, init } = sent as { url: string; init: RequestInit };
  assert.equal(url, "https://api.anthropic.com/v1/messages");
  const headers = init.headers as Record<string, string>;
  assert.equal(headers["x-api-key"], "test-key");
  assert.ok(headers["anthropic-version"]);
  const body = JSON.parse(String(init.body));
  assert.equal(body.model, INTENT_MODEL);
  assert.equal(body.output_config.format.type, "json_schema");
  assert.deepEqual(body.output_config.format.schema, JSON.parse(JSON.stringify(INTENT_SCHEMA)));
  assert.deepEqual(body.messages, [{ role: "user", content: "明天晚上七点约会，附近日料" }]);
  assert.match(body.system, /Saturday 2026-12-12/);
});

test("intent: an empty line asks nothing; a refusal or an empty answer is an error", async () => {
  let calls = 0;
  const never = (async () => {
    calls++;
    return new Response("{}");
  }) as unknown as typeof fetch;
  assert.deepEqual(await askClaude("k", "   ", NOW, never), {});
  assert.equal(calls, 0);
  const refused = (async () => new Response("{}", { status: 429 })) as unknown as typeof fetch;
  await assert.rejects(askClaude("k", "火锅", NOW, refused), /claude 429/);
  const empty = (async () => new Response(JSON.stringify({ content: [] }))) as unknown as typeof fetch;
  await assert.rejects(askClaude("k", "火锅", NOW, empty), /no answer/);
});
