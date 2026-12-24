// One table from lobby to rating, with no network: the same Room the server runs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COMMON_IN, MENU, TOP_COUNT, doorOf, vancouverClock, vancouverDay, vancouverMs, type CuisineId, type MoodPick, type OccasionId, type Place } from "../src/engine";
import { MAX_MEMBERS, MAX_SEARCHES, RATING_SLACK, TIMING } from "../src/room/protocol";
import { Room } from "../src/room/room";
import { demoPlaces } from "../src/server/places";

const center = { lat: 49.2827, lng: -123.1207 };

function setup(o: { occasion?: OccasionId } = {}) {
  let now = Date.parse("2026-10-23T02:00:00Z");
  const env = { now: () => now, random: () => 0 };
  const room = Room.create("1234", env, { host: "aaaaaaaa", center, range: "walk20", demo: true, occasion: o.occasion });
  const ids = ["aaaaaaaa", "bbbbbbbb", "cccccccc"];
  for (const id of ids) assert.ok(room.join(id, `${id}-key-long-enough`, { name: id[0], lang: "zh" }));
  return { room, ids, env, advance: (ms: number) => (now += ms), places: () => demoPlaces(center, "walk20", now) };
}

/** Start, the host skips round 1, the search comes back: round 2's cards. */
function toCards(s: ReturnType<typeof setup>, places = s.places()) {
  s.room.handle(s.ids[0], { t: "start" });
  s.room.handle(s.ids[0], { t: "next", phase: "mood" });
  assert.equal(s.room.st.phase, "finding");
  s.room.found(places);
}

test("a whole table: diet cards, start, mood, cards, result, rating", () => {
  const s = setup();
  const { room, ids, places } = s;
  room.handle(ids[1], { t: "limits", limits: { allergies: { peanut: "severe" }, custom: [], halal: false, vegetarian: false, budget: 0 } });
  room.handle(ids[1], { t: "start" }); // not the host: ignored
  assert.equal(room.st.phase, "lobby");
  room.handle(ids[0], { t: "start" });
  // Round 1 first: the whole menu, nothing searched yet.
  assert.equal(room.st.phase, "mood");
  assert.equal(room.flush().want, null);

  const v = room.view(ids[2]);
  assert.deepEqual(v.chips.map((c) => c.cuisine), MENU);
  assert.ok(v.chips.every((c) => c.count === undefined));
  // The merged summary only comes with the result (see below), and nothing says who.
  assert.deepEqual(v.table.allergies, {});
  assert.ok(!JSON.stringify(v).includes("peanut"));
  // Round 1 counts stay hidden while people choose.
  room.handle(ids[0], { t: "mood", picks: { ramen: "like", italian: "ban" }, done: true });
  assert.ok(room.view(ids[1]).chips.every((c) => c.likes === 0 && c.bans === 0));
  room.handle(ids[1], { t: "mood", picks: { ramen: "like" }, done: true });
  room.handle(ids[2], { t: "mood", picks: {}, done: true });
  // Everyone's done: the search, for what they liked.
  assert.equal(room.st.phase, "finding");
  assert.deepEqual(room.flush().want, { k: "search", center, range: "walk20", lang: "zh", liked: ["ramen"], words: undefined, occasion: "casual", at: s.env.now(), now: true, halal: false, run: 1 });
  room.found(places());
  assert.equal(room.st.phase, "cards");
  const shown = room.view(ids[0]).chips;
  assert.equal(shown.find((c) => c.cuisine === "ramen")!.likes, 2);
  assert.equal(shown.find((c) => c.cuisine === "italian")!.bans, 1);
  assert.ok(shown.every((c) => typeof c.count === "number"));
  // Every open place is on the list (a closed one only if someone wants it); details (photos, reviews)
  // only for the top of what they asked for.
  const closed = new Set(places().filter((p) => doorOf(p, s.env.now()) === "closed").map((p) => p.id));
  assert.ok(closed.size > 0);
  assert.deepEqual([...room.st.cards].sort(), places().map((p) => p.id).filter((id) => !closed.has(id)).sort());
  assert.deepEqual(room.flush().want, { k: "details", ids: room.view(ids[0]).cards.filter((c) => c.wanted).map((c) => c.place.id) });

  const cards = room.view(ids[0]).cards;
  assert.deepEqual(cards.map((c) => c.rank), cards.map((_, i) => i + 1));
  // Someone said no to Italian: it's still there, out of the top, with how many said no.
  const italian = cards.find((c) => c.place.cuisine === "italian")!;
  assert.ok(italian.rank > TOP_COUNT);
  assert.equal(italian.bans, 1);
  // Severe peanut: the cuisines that use it a lot are all at the bottom, each saying so.
  const peanut = cards.filter((c) => COMMON_IN.peanut!.includes(c.place.cuisine));
  assert.ok(peanut.length >= 3);
  assert.deepEqual(peanut.map((c) => c.rank), cards.slice(cards.length - peanut.length).map((c) => c.rank));
  for (const c of peanut) assert.deepEqual(c.concerns, [{ k: "allergy", allergen: "peanut", level: "severe" }]);
  // Ramen, liked by two, says so.
  const liked = cards.find((c) => c.place.cuisine === "ramen")!;
  assert.equal(liked.likes, 2);
  assert.ok(liked.reasons.includes("liked"));
  const ramen = cards.find((c) => c.place.cuisine === "ramen")!.place.id;
  const other = cards.find((c) => c.place.cuisine !== "ramen")!.place.id;
  room.handle(ids[0], { t: "ballot", approve: [ramen, other], veto: null, done: true });
  room.handle(ids[1], { t: "ballot", approve: [ramen], veto: other, done: true });
  room.handle(ids[2], { t: "ballot", approve: [ramen], veto: null, done: true });
  assert.equal(room.st.phase, "result");
  assert.equal(room.st.result!.winner, ramen);

  assert.equal(room.rate("dddddddd", { overall: "up", liked: true, wait: 15 }).status, "new");
  assert.equal(room.rate("dddddddd", { overall: "mid", liked: true, wait: 15 }).status, "again");
  assert.deepEqual(room.view(ids[0]).ratings, { n: 1, up: 0, mid: 1, down: 0, liked: 1 });
  // The host's exact position isn't in anyone's view.
  assert.equal("center" in room.view(ids[1]), false);
});

test("details fill in a card's description only when the search had none", () => {
  const s = setup();
  const { room } = s;
  toCards(s, s.places().map((p, i) => ({ ...p, about: i % 2 ? undefined : `搜索里的介绍 ${i}` })));
  const [a, b] = room.st.places;
  room.enrich({ [a.id]: { phone: "(604) 111-1111", about: "From details" }, [b.id]: { about: "From details" } });
  assert.equal(a.about, "搜索里的介绍 0");
  assert.equal(a.phone, "(604) 111-1111");
  assert.equal(b.about, "From details");
});

test("the rounds have no clock: they wait for everyone, or the host's 不等了 (Steve, 2026-11-25)", () => {
  const { room, ids, places, advance } = setup();
  room.handle(ids[0], { t: "start" });
  assert.equal(room.st.phaseEnds, null);
  room.handle(ids[0], { t: "mood", picks: { ramen: "like" }, done: false });
  advance(30 * 60_000);
  room.tick();
  assert.equal(room.st.phase, "mood", "half an hour later, still round 1");
  room.handle(ids[0], { t: "next", phase: "mood" });
  assert.equal(room.st.phase, "finding");
  assert.deepEqual((room.flush().want as { liked: CuisineId[] }).liked, ["ramen"], "a pick counts even if not finished");
  room.found(places());
  assert.equal(room.st.phase, "cards");
  assert.equal(room.st.phaseEnds, null);
  advance(30 * 60_000);
  room.tick();
  assert.equal(room.st.phase, "cards", "half an hour later, still round 2");
  // Nobody voted: the table turns between the top of what they asked for, and there's one ramen place.
  room.handle(ids[0], { t: "next", phase: "cards" });
  assert.equal(room.st.phase, "result");
  assert.equal(room.view(ids[0]).winner?.place.cuisine, "ramen");
  // Nothing asked for: everything open ties, and the spinner picks.
  room.handle(ids[0], { t: "again" });
  room.handle(ids[0], { t: "start" });
  room.handle(ids[0], { t: "next", phase: "mood" });
  room.found(places());
  room.handle(ids[0], { t: "next", phase: "cards" });
  assert.equal(room.st.phase, "spin");
  advance(TIMING.spin);
  room.tick();
  assert.equal(room.st.phase, "result");
});

test("from the result the host goes back to round 2: the same cards, everyone's votes cleared (Steve, 2026-11-25)", () => {
  const { room, ids, places } = setup();
  room.handle(ids[0], { t: "start" });
  for (const id of ids) room.handle(id, { t: "mood", picks: {}, done: true });
  room.found(places());
  const cards = [...room.st.cards];
  for (const id of ids) room.handle(id, { t: "ballot", approve: [cards[0]], veto: null, done: true });
  assert.equal(room.st.phase, "result");
  room.handle(ids[1], { t: "back" });
  assert.equal(room.st.phase, "result", "only the host");
  room.handle(ids[0], { t: "back" });
  assert.equal(room.st.phase, "cards");
  assert.deepEqual(room.st.cards, cards);
  assert.equal(room.st.result, null);
  for (const id of ids) assert.deepEqual([room.st.members[id].ballot, room.st.members[id].ballotDone], [{ approve: [], veto: null }, false]);
  // And on to a new pick.
  for (const id of ids) room.handle(id, { t: "ballot", approve: [cards[1]], veto: null, done: true });
  assert.equal(room.st.phase, "result");
  assert.equal((room.st.result as { winner: string } | null)?.winner, cards[1]);
});

test("someone who joins late: a severe allergy only adds notes, a lower budget takes places over it off", () => {
  const s = setup();
  const { room, ids } = s;
  toCards(s);
  assert.equal(room.st.phase, "cards");
  const before = room.view(ids[0]).cards;
  assert.ok(before.some((c) => COMMON_IN.shellfish!.includes(c.place.cuisine)));
  room.join("eeeeeeee", "eeeeeeee-key-long-enough", { lang: "en" });
  room.handle("eeeeeeee", { t: "limits", limits: { allergies: { shellfish: "severe" }, custom: [], halal: false, vegetarian: false, budget: 0 } });
  const after = room.view(ids[0]).cards;
  assert.deepEqual(after.map((c) => c.place.id), before.map((c) => c.place.id), "the same list, in the same order");
  for (const c of after.filter((c) => COMMON_IN.shellfish!.includes(c.place.cuisine))) assert.deepEqual(c.concerns, [{ k: "allergy", allergen: "shellfish", level: "severe" }]);
  room.handle("eeeeeeee", { t: "limits", limits: { allergies: {}, custom: [], halal: false, vegetarian: false, budget: 20 } });
  const cheap = room.view(ids[0]).cards;
  assert.ok(cheap.length < before.length);
  assert.ok(cheap.every((c) => c.place.price === undefined || c.place.price <= 20));
  assert.deepEqual(cheap.map((c) => c.rank), cheap.map((_, i) => i + 1));
});

test("the cards' fingerprint: the same while nothing changes, new when the list or anyone's limits do", () => {
  const s = setup();
  const { room, ids } = s;
  toCards(s);
  const a = room.view(ids[0]);
  assert.equal(room.view(ids[1]).cardsRev, a.cardsRev, "the same for everyone");
  room.handle(ids[1], { t: "ballot", approve: [a.cards[0].place.id], veto: null, done: false });
  assert.equal(room.view(ids[0]).cardsRev, a.cardsRev, "a vote doesn't change the cards");
  room.enrich({ [a.cards[0].place.id]: { photo: "https://example.com/x.jpg" } });
  const b = room.view(ids[0]);
  assert.notEqual(b.cardsRev, a.cardsRev);
  assert.equal(b.cards[0].place.photo, "https://example.com/x.jpg");
  room.handle(ids[2], { t: "limits", limits: { allergies: { egg: "avoid" }, custom: [], halal: false, vegetarian: false, budget: 0 } });
  assert.notEqual(room.view(ids[0]).cardsRev, b.cardsRev);
});

test("nothing found, or nothing fits: back to the lobby with a reason; the host looks further and it searches at once", () => {
  const s = setup();
  const { room, ids } = s;
  toCards(s, []);
  assert.equal(room.st.phase, "lobby");
  assert.equal(room.st.error, "nothingNearby");
  room.flush();
  room.handle(ids[0], { t: "again", range: "drive15" });
  assert.equal(room.st.range, "drive15");
  assert.equal(room.st.error, null);
  assert.equal(room.st.phase, "finding");
  const want = room.flush().want as { k: string; range: string };
  assert.deepEqual([want.k, want.range], ["search", "drive15"]);
  room.handle(ids[1], { t: "limits", limits: { allergies: {}, custom: [], halal: false, vegetarian: false, budget: 20 } });
  const dear: Place[] = [{ id: "x", name: "x", cuisine: "thai", lat: center.lat, lng: center.lng, openNow: true, price: 80 }];
  room.found(dear);
  assert.equal(room.st.phase, "lobby");
  assert.equal(room.st.error, "nothingFits");
  // Only so many searches a table: after the last one it says so instead.
  room.st.searches = MAX_SEARCHES;
  room.handle(ids[0], { t: "again" });
  assert.equal(room.st.error, "searchLimit");
  assert.equal(room.st.phase, "lobby");
});

test("when the host's phone is gone, anyone can move the table along (after a minute's grace)", () => {
  const { room, ids, advance } = setup();
  room.leave(ids[0]);
  room.handle(ids[1], { t: "start" });
  assert.equal(room.st.phase, "lobby");
  advance(TIMING.awayGrace);
  room.handle(ids[1], { t: "start" });
  assert.equal(room.st.phase, "mood");
});

/** Start, everyone done in round 1, the search, everyone approves the first card: a result. */
function toResult(s: ReturnType<typeof setup>) {
  const { room, ids, places } = s;
  room.handle(ids[0], { t: "start" });
  for (const id of ids) room.handle(id, { t: "mood", picks: {}, done: true });
  room.found(places());
  const first = room.view(ids[0]).cards[0].place.id;
  for (const id of ids) room.handle(id, { t: "ballot", approve: [first], veto: null, done: true });
  assert.equal(room.st.phase, "result");
  return first;
}

test("a late or second 'next' doesn't skip round 2", () => {
  const { room, ids, places } = setup();
  room.handle(ids[0], { t: "start" });
  room.handle(ids[0], { t: "next", phase: "mood" });
  assert.equal(room.st.phase, "finding");
  room.handle(ids[0], { t: "next", phase: "mood" });
  room.handle(ids[0], { t: "next" });
  assert.equal(room.st.phase, "finding", "nothing to skip while searching");
  assert.equal(room.st.searches, 1, "one search, however many taps");
  room.found(places());
  assert.equal(room.st.phase, "cards");
  room.handle(ids[0], { t: "next", phase: "mood" });
  assert.equal(room.st.phase, "cards");
  room.handle(ids[0], { t: "next", phase: "cards" });
  assert.notEqual(room.st.phase, "cards");
});

test("a phone that drops off to look at a map doesn't end the round without it", () => {
  const { room, ids, places, advance } = setup();
  room.handle(ids[0], { t: "start" });
  room.handle(ids[0], { t: "mood", picks: {}, done: true });
  room.handle(ids[1], { t: "mood", picks: {}, done: true });
  room.leave(ids[2]);
  assert.equal(room.st.phase, "mood");
  assert.ok(room.view(ids[0]).members.find((m) => m.id === ids[2])!.online);
  // Back in time: it carries on.
  assert.ok(room.join(ids[2], `${ids[2]}-key-long-enough`, { lang: "zh" }));
  room.handle(ids[2], { t: "mood", picks: {}, done: true });
  assert.equal(room.st.phase, "finding");
  room.found(places());
  assert.equal(room.st.phase, "cards");
  // Gone for good: after the grace, the others don't wait for it.
  room.leave(ids[2]);
  advance(TIMING.awayGrace);
  for (const id of ids.slice(0, 2)) room.handle(id, { t: "ballot", approve: [], veto: null, done: true });
  assert.notEqual(room.st.phase, "cards");
});

test("ratings: about one per person over the table's life; the meal before 'start over' can still be rated", () => {
  const s = setup();
  const { room, ids } = s;
  const winner = toResult(s);
  const r = { overall: "up" as const, liked: true, wait: 0 as const };
  assert.deepEqual(room.rate("11111111", r), { status: "new", winner });
  assert.equal(room.rate("11111111", r).status, "again");
  const cap = ids.length + RATING_SLACK;
  for (let i = 2; i <= cap; i++) assert.equal(room.rate(`${i}`.repeat(8), r).status, "new", `rater ${i}`);
  // A shared link can't add more, and another round doesn't open new places either.
  assert.equal(room.rate("abcdef01", r).status, "closed");
  assert.equal(room.rate("not-hex!", r).status, "closed");
  room.handle(ids[0], { t: "again" });
  assert.equal(room.rate("abcdef01", r).status, "closed");

  const t = setup();
  const won = toResult(t);
  t.room.rate("11111111", r);
  t.room.handle(t.ids[0], { t: "again" });
  assert.equal(t.room.st.phase, "lobby");
  assert.deepEqual(t.room.rate("22222222", r), { status: "new", winner: won });
  assert.equal(t.room.rate("11111111", r).status, "again");
});

test("another meal at the same table: who was only at the last one isn't drawn at this one, but what they can't eat still counts (2026-12-22)", () => {
  const s = setup();
  const { room, ids, advance } = s;
  room.handle(ids[2], { t: "limits", limits: { allergies: { peanut: "severe" }, custom: [], halal: false, vegetarian: false, budget: 0 } });
  toResult(s);
  const absent = () => room.view(ids[0]).members.filter((m) => m.absent).map((m) => m.id);
  room.leave(ids[1]);
  room.leave(ids[2]);
  assert.deepEqual(absent(), [], "phones in pockets while they eat");
  advance(TIMING.lastMeal + 60_000);
  assert.deepEqual(absent(), [], "still this meal");
  room.handle(ids[0], { t: "again" });
  assert.deepEqual(absent(), [ids[1], ids[2]]);
  toResult(s);
  assert.equal(room.view(ids[0]).table.allergies.peanut, "severe", "nobody's allergy is ever dropped");
  // One of them opens the link again.
  assert.ok(room.join(ids[1], `${ids[1]}-key-long-enough`, { lang: "zh" }));
  assert.deepEqual(absent(), [ids[2]]);
  // Someone who puts the phone away after it started is at this meal.
  room.leave(ids[1]);
  advance(TIMING.lastMeal * 2);
  assert.deepEqual(absent(), [ids[2]]);
});

test("a table runs at most MAX_SEARCHES searches, then says to start a new one", () => {
  const s = setup();
  const { room, ids } = s;
  for (let i = 0; i < MAX_SEARCHES; i++) {
    toCards(s, []);
    assert.equal(room.st.searches, i + 1);
    room.handle(ids[0], { t: "again" });
  }
  room.flush();
  room.handle(ids[0], { t: "start" });
  assert.equal(room.st.phase, "lobby");
  assert.equal(room.view(ids[0]).error, "searchLimit");
  assert.equal(room.flush().want, null);
});

test("when a phone's grace minute runs out, the room wakes up and tells everyone", () => {
  const { room, ids, advance, env } = setup();
  room.leave(ids[0]);
  room.flush();
  assert.equal(room.nextWake(), env.now() + TIMING.awayGrace);
  assert.ok(room.view(ids[1]).members.find((m) => m.host)!.online);
  advance(TIMING.awayGrace);
  room.tick();
  assert.equal(room.flush().changed, true);
  assert.equal(room.view(ids[1]).members.find((m) => m.host)!.online, false);
  room.handle(ids[1], { t: "start" });
  assert.equal(room.st.phase, "mood");
});

test("the merged diet summary goes out only with the result", () => {
  const s = setup();
  const { room, ids } = s;
  room.handle(ids[1], { t: "limits", limits: { allergies: { peanut: "severe" }, custom: [], halal: false, vegetarian: false, budget: 0 } });
  assert.deepEqual(room.view(ids[0]).table.allergies, {});
  toResult(s);
  assert.deepEqual(room.view(ids[0]).table.allergies, { peanut: "severe" });
});

test("a table holds at most MAX_MEMBERS people", () => {
  const { room } = setup();
  for (let i = room.st.members ? Object.keys(room.st.members).length : 0; i < MAX_MEMBERS; i++) {
    const id = i.toString(16).padStart(8, "f");
    assert.ok(room.join(id, `${id}-key-long-enough`, { lang: "zh" }), `seat ${i}`);
  }
  assert.ok(room.full("0123abcd"));
  assert.equal(room.join("0123abcd", "0123abcd-key-long-enough", { lang: "zh" }), false);
});

test("the result stays on screen, flagged, if someone who joins afterwards can't eat there", () => {
  const s = setup();
  const { room, ids } = s;
  const winner = toResult(s);
  assert.equal(room.view(ids[0]).winner?.unsafe, false);
  const won = room.st.places.find((p) => p.id === winner)!;
  const allergen = (Object.entries(COMMON_IN).find(([, cs]) => cs!.includes(won.cuisine)) ?? [])[0];
  assert.ok(allergen, `some allergen is common in ${won.cuisine}`);
  room.join("eeeeeeee", "eeeeeeee-key-long-enough", { lang: "zh" });
  room.handle("eeeeeeee", { t: "limits", limits: { allergies: { [allergen!]: "severe" }, custom: [], halal: false, vegetarian: false, budget: 0 } });
  const v = room.view(ids[0]);
  assert.equal(v.winner?.place.id, winner);
  assert.equal(v.winner?.unsafe, "severe");
  room.handle("eeeeeeee", { t: "limits", limits: { allergies: {}, custom: [], halal: false, vegetarian: false, budget: 20 } });
  if (won.price! > 20) assert.equal(room.view(ids[0]).winner?.unsafe, "budget");
});

test("a returning phone needs its key", () => {
  const { room, ids } = setup();
  assert.equal(room.join(ids[0], "wrong-key-but-long-enough", { lang: "zh" }), false);
  assert.equal(room.join(ids[0], `${ids[0]}-key-long-enough`, { lang: "zh" }), true);
});

test("planning ahead: the host sets when, in the lobby or with the places up; each card says until when it's open then, or that it isn't", () => {
  const s = setup();
  const { room, ids, env } = s;
  const now = env.now();
  const tomorrow = vancouverDay(now, 1);
  const lunch = vancouverMs(tomorrow, 12 * 60);
  room.handle(ids[1], { t: "when", at: lunch }); // not the host: ignored
  assert.equal(room.view(ids[0]).at, null);
  room.handle(ids[0], { t: "when", at: lunch });
  assert.equal(room.view(ids[1]).at, lunch);
  // The demo dim sum place (demo-0) closes 15:00–17:00; the rest are open 11:00–22:00, a quarter of them not on Mondays.
  toCards(s);
  const cards = room.view(ids[0]).cards;
  assert.ok(cards.length > 0);
  for (const c of cards) {
    assert.equal(c.at, lunch);
    assert.equal(c.door, "open");
    assert.ok(c.closesAt! > lunch);
    assert.equal(vancouverClock(c.closesAt!).minutes % 60, 0);
    assert.equal("hours" in c.place, false, "the week's hours stay on the server");
  }
  room.handle(ids[1], { t: "ballot", approve: [cards[3].place.id], veto: null, done: false });
  // Tea time, with the places already up: the dim sum place is shut then, so it goes last and says when it
  // opens. Nothing is searched again, and nobody's vote is lost.
  room.flush();
  const tea = vancouverMs(tomorrow, 16 * 60);
  room.handle(ids[1], { t: "when", at: tea });
  assert.equal(room.view(ids[0]).at, lunch, "only the host");
  room.handle(ids[0], { t: "when", at: tea });
  const later = room.view(ids[0]);
  assert.equal(later.at, tea);
  assert.equal(later.phase, "cards");
  const last = later.cards.at(-1)!;
  assert.deepEqual([last.place.id, last.door, last.opensAt], ["demo-0", "closed", vancouverMs(tomorrow, 17 * 60)]);
  assert.deepEqual(room.view(ids[1]).you.ballot.approve, [cards[3].place.id]);
  assert.notEqual(room.flush().want?.k, "search");
  // Not once the wheel is turning or it's decided.
  for (const id of ids) room.handle(id, { t: "ballot", approve: [cards[3].place.id], veto: null, done: true });
  room.handle(ids[0], { t: "when", at: null });
  assert.equal(room.view(ids[0]).at, tea);
});

test("closed ones on the list: nobody lands on one by a turn of the table; 换一批 and the duel stay with what was asked for", () => {
  const s = setup();
  const { room, ids } = s;
  room.handle(ids[0], { t: "start" });
  // Sichuan: one open, one that is shut for the day and better rated. Malaysian: both shut.
  for (const id of ids) room.handle(id, { t: "mood", picks: { sichuan: "like", sea: "like" }, done: true });
  room.found(s.places());
  const v = room.view(ids[0]);
  const wanted = v.cards.filter((c) => c.wanted);
  assert.deepEqual([wanted[0].place.id, wanted[0].door], ["demo-2", "open"], "the open one first");
  assert.deepEqual(wanted.slice(1).map((c) => [c.place.id, c.door]).sort(), [["demo-16", "closed"], ["demo-30", "closed"], ["demo-31", "closed"]]);
  assert.equal(v.moreLeft, 0, "no other batch of what they asked for: the rest are other places");
  assert.equal(v.better, null, "one of them is open");
  // Three votes for three different places, two of them closed: the open one, without a spin.
  room.handle(ids[0], { t: "ballot", approve: ["demo-30"], veto: null, done: true });
  room.handle(ids[1], { t: "ballot", approve: ["demo-2"], veto: null, done: true });
  room.handle(ids[2], { t: "ballot", approve: ["demo-31"], veto: null, done: true });
  assert.equal(room.st.phase, "result");
  assert.equal(room.st.result!.winner, "demo-2");
  // Two votes for a closed one: that's where they want to eat.
  room.handle(ids[0], { t: "back", phase: "result" });
  for (const id of ids.slice(0, 2)) room.handle(id, { t: "ballot", approve: ["demo-30"], veto: null, done: true });
  room.handle(ids[2], { t: "ballot", approve: ["demo-2"], veto: null, done: true });
  assert.equal(room.st.result!.winner, "demo-30");
});

test("a planned time that has come is now", () => {
  const { room, ids, env, advance } = setup();
  room.handle(ids[0], { t: "when", at: env.now() + 3600_000 });
  assert.ok(room.view(ids[0]).at);
  advance(3600_000 - 10 * 60_000);
  assert.equal(room.view(ids[0]).at, null);
});


test("the search is for what more people liked than refused, most liked first", () => {
  const { room, ids, places, env } = setup();
  room.handle(ids[0], { t: "start" });
  room.handle(ids[0], { t: "mood", picks: { hotpot: "like", sichuan: "like", italian: "ban" }, done: true });
  room.handle(ids[1], { t: "mood", picks: { hotpot: "like", sichuan: "ban", bogus: "like", other: "like" } as Record<string, MoodPick>, done: true });
  room.handle(ids[2], { t: "mood", picks: { kbbq: "like", ramen: "like" }, done: true });
  const want = room.flush().want;
  // Sichuan: one yes, one no. Ramen and Korean BBQ tie: the menu's order. "Other" isn't on the menu.
  assert.deepEqual(want, { k: "search", center, range: "walk20", lang: "zh", liked: ["hotpot", "ramen", "kbbq"], words: undefined, occasion: "casual", at: env.now(), now: true, halal: false, run: 1 });
  // A server that restarts mid-search runs the same one again.
  assert.deepEqual(room.searchWant(), want);
  room.found(places());
  // Every liked place first, the best liked cuisine's at the top.
  const cards = room.view(ids[0]).cards;
  const liked = cards.filter((c) => ["hotpot", "ramen", "kbbq"].includes(c.place.cuisine));
  assert.deepEqual(liked.map((c) => c.rank), liked.map((_, i) => i + 1));
  assert.equal(cards[0].place.cuisine, "hotpot");
  assert.equal(cards.at(-1)!.place.cuisine, "italian");
});

test("the host says in the lobby what the meal is for; places that suit it move up and say so", () => {
  const s = setup();
  const { room, ids } = s;
  assert.equal(room.view(ids[0]).occasion, "casual");
  room.handle(ids[1], { t: "occasion", occasion: "date" }); // not the host: ignored
  assert.equal(room.view(ids[0]).occasion, "casual");
  room.handle(ids[0], { t: "occasion", occasion: "nonsense" as OccasionId });
  assert.equal(room.view(ids[0]).occasion, "casual");
  room.handle(ids[0], { t: "occasion", occasion: "date" });
  assert.equal(room.view(ids[1]).occasion, "date");
  toCards(s);
  // Once the game is under way it can't change.
  room.handle(ids[0], { t: "occasion", occasion: "colleagues" });
  assert.equal(room.view(ids[0]).occasion, "date");
  const date = room.view(ids[0]).cards;
  // The French bistro: booked ahead, wine and cocktails, not cheap.
  const bistro = date.find((c) => c.place.id === "demo-26")!;
  assert.ok(bistro.reasons.includes("fits"), String(bistro.reasons));
  assert.ok(!date.find((c) => c.place.id === "demo-17")!.reasons.includes("fits"), "not the burger place");

  const c = setup();
  toCards(c);
  const casual = c.room.view(c.ids[0]).cards;
  assert.ok(casual.every((x) => !x.reasons.includes("fits")));
  assert.ok(bistro.rank < casual.find((x) => x.place.id === "demo-26")!.rank);
  // A new table can start with it.
  assert.equal(setup({ occasion: "birthday" }).room.view("aaaaaaaa").occasion, "birthday");
});

test("a search that finds nothing goes back to the lobby keeping round 1's picks; starting over clears them", () => {
  const s = setup();
  const { room, ids } = s;
  room.handle(ids[0], { t: "start" });
  room.handle(ids[1], { t: "mood", picks: { hotpot: "like" }, done: true });
  room.handle(ids[0], { t: "next", phase: "mood" });
  room.found([]);
  assert.equal(room.st.error, "nothingNearby");
  assert.deepEqual(room.view(ids[1]).you.mood, { hotpot: "like" });
  room.handle(ids[1], { t: "again", range: "drive15" });
  assert.equal(room.st.phase, "lobby", "only the host looks again");
  room.handle(ids[0], { t: "again", range: "drive15" });
  assert.equal(room.st.phase, "finding", "nobody has to press 好了 again");
  assert.deepEqual((room.flush().want as { liked: CuisineId[] }).liked, ["hotpot"]);
  room.found(s.places());
  for (const id of ids) room.handle(id, { t: "ballot", approve: [room.st.cards[0]], veto: null, done: true });
  assert.equal(room.st.phase, "result");
  room.handle(ids[0], { t: "again" });
  assert.deepEqual(room.view(ids[1]).you.mood, {}, "a new meal starts fresh");
});

test("a business dinner: the search says so, places plainly not for it go last saying why, and the list counts what the budget left out", () => {
  const s = setup({ occasion: "business" });
  const { room, ids } = s;
  room.handle(ids[2], { t: "limits", limits: { allergies: {}, custom: [], halal: false, vegetarian: false, budget: 35 } });
  room.handle(ids[0], { t: "start" });
  room.handle(ids[0], { t: "next", phase: "mood" });
  const want = room.flush().want as { occasion: string; at: number };
  assert.equal(want.occasion, "business");
  assert.equal(want.at, s.env.now(), "now: Thursday 7 pm, a dinner");
  room.found(s.places());
  const cards = room.view(ids[0]).cards;
  // The dessert café, the brunch place and the burger place: last of the open ones, each with its reason.
  const last = cards.filter((c) => c.door === "open").slice(-3);
  assert.deepEqual(last.map((c) => c.place.id).sort(), ["demo-17", "demo-28", "demo-29"]);
  assert.deepEqual(cards.find((c) => c.place.id === "demo-29")!.fit?.off, { k: "kind", kind: "sweets" });
  assert.deepEqual(cards.find((c) => c.place.id === "demo-17")!.fit?.off, { k: "kind", kind: "fastFood" });
  // The places for it say why: the dim sum place takes bookings, and comes near the top.
  const dimsum = cards.find((c) => c.place.id === "demo-0")!;
  assert.ok(dimsum.reasons.includes("fits") && dimsum.fit?.why.includes("reservable"));
  assert.ok(cards.indexOf(dimsum) < 6);
  // Over the $35 budget: the steakhouse and the other expensive ones aren't on the list, and the list says how many.
  assert.ok(!cards.some((c) => c.place.id === "demo-25"));
  assert.equal(room.view(ids[0]).overBudget, s.places().filter((p) => (p.price ?? 0) > 35).length);
  assert.ok(room.view(ids[0]).overBudget > 0);
});

test("a whole group liked at once doesn't crowd out one person's own pick in the searches (Steve, 2026-11-19)", () => {
  const { room, ids } = setup();
  room.handle(ids[0], { t: "start" });
  const chinese: CuisineId[] = ["cantonese", "hk_cafe", "sichuan", "hotpot", "taiwanese", "shanghai", "northern", "noodles", "chinese_bbq", "chinese"];
  room.handle(ids[0], { t: "mood", picks: Object.fromEntries(chinese.map((c) => [c, "like" as MoodPick])), done: true });
  room.handle(ids[1], { t: "mood", picks: { kbbq: "like" }, done: true });
  room.handle(ids[2], { t: "mood", picks: {}, done: true });
  const { liked } = room.flush().want as { liked: CuisineId[] };
  assert.equal(liked[0], "kbbq", "liked by one, on its own: first");
  assert.deepEqual(liked.slice(1), chinese, "then the whole group, in the menu's order");
});

test("in round 2 the host searches again with another range: round 1's picks stay, the votes go, it counts (Steve, 2026-11-25)", () => {
  const { room, ids, places } = setup();
  room.handle(ids[0], { t: "start" });
  room.handle(ids[0], { t: "mood", picks: { ramen: "like" }, done: true });
  for (const id of ids.slice(1)) room.handle(id, { t: "mood", picks: {}, done: true });
  room.flush();
  room.found(places());
  const cards = [...room.st.cards];
  room.handle(ids[1], { t: "ballot", approve: [cards[0]], veto: null, done: true });
  room.handle(ids[1], { t: "research", range: "drive25" });
  assert.equal(room.st.phase, "cards", "only the host");
  room.handle(ids[0], { t: "research", range: "drive25" });
  assert.equal(room.st.phase, "finding");
  assert.equal(room.st.range, "drive25");
  const want = room.flush().want as { k: string; range: string; liked: CuisineId[] };
  assert.deepEqual([want.k, want.range, want.liked], ["search", "drive25", ["ramen"]]);
  assert.deepEqual(room.st.members[ids[1]].ballot, { approve: [], veto: null });
  assert.equal(room.st.members[ids[1]].ballotDone, false);
  assert.deepEqual(room.st.members[ids[0]].mood, { ramen: "like" }, "round 1's picks stay");
  room.found(places());
  assert.equal(room.st.phase, "cards");
  assert.equal(room.view(ids[0]).searchesLeft, MAX_SEARCHES - 2);
  // No searches left: nothing happens but a toast for the host.
  room.st.searches = MAX_SEARCHES;
  room.handle(ids[0], { t: "research", range: "any" });
  assert.equal(room.st.phase, "cards");
  assert.equal(room.st.range, "drive25");
});

test("the top bar's back in round 2 takes the whole table to round 1: the picks stay, the votes go; nothing changed, no new search (Steve, 2026-11-26)", () => {
  const { room, ids, places } = setup();
  room.handle(ids[0], { t: "start" });
  room.handle(ids[0], { t: "mood", picks: { ramen: "like" }, done: true });
  for (const id of ids.slice(1)) room.handle(id, { t: "mood", picks: {}, done: true });
  room.flush();
  room.found(places());
  const cards = [...room.st.cards];
  room.handle(ids[1], { t: "ballot", approve: [cards[0]], veto: null, done: true });
  room.handle(ids[1], { t: "back", phase: "cards" });
  assert.equal(room.st.phase, "cards", "only the host");
  room.handle(ids[0], { t: "back", phase: "cards" });
  assert.equal(room.st.phase, "mood");
  room.handle(ids[0], { t: "back", phase: "cards" });
  assert.equal(room.st.phase, "mood", "a second tap on the same corner doesn't go back twice");
  assert.deepEqual(room.st.members[ids[0]].mood, { ramen: "like" }, "round 1's picks stay");
  assert.equal(room.st.members[ids[0]].moodDone, false);
  assert.deepEqual(room.st.members[ids[1]].ballot, { approve: [], veto: null });
  room.flush();
  const done = (id: string) => room.handle(id, { t: "mood", picks: room.st.members[id].mood, done: true });
  // Everyone done again, nothing changed: the same places, Google isn't asked, nothing counted.
  for (const id of ids) done(id);
  assert.equal(room.st.phase, "cards");
  assert.deepEqual([...room.st.cards].sort(), [...cards].sort());
  assert.equal(room.flush().want, null, "the same top places: their details aren't asked for twice");
  assert.equal(room.st.searches, 1);
  // Someone changes their picks: a new search.
  room.handle(ids[0], { t: "back", phase: "cards" });
  room.handle(ids[1], { t: "mood", picks: { hotpot: "like" }, done: true });
  for (const id of [ids[0], ids[2]]) done(id);
  assert.equal(room.st.phase, "finding");
  assert.equal(room.st.searches, 2);
  // Out of searches: the last search's places, ranked for the new picks.
  room.found(places());
  room.handle(ids[0], { t: "back", phase: "cards" });
  room.st.searches = MAX_SEARCHES;
  room.handle(ids[2], { t: "mood", picks: { ramen: "ban" }, done: true });
  for (const id of [ids[0], ids[1]]) done(id);
  assert.equal(room.st.phase, "cards");
  assert.equal(room.st.searches, MAX_SEARCHES);
});

test("the top bar's back in round 1 takes the table to the lobby, the picks kept (Steve, 2026-11-26)", () => {
  const { room, ids } = setup();
  room.handle(ids[0], { t: "start" });
  room.handle(ids[0], { t: "mood", picks: { ramen: "like" }, done: false });
  room.handle(ids[1], { t: "back", phase: "mood" });
  assert.equal(room.st.phase, "mood", "only the host");
  room.handle(ids[0], { t: "back", phase: "mood" });
  assert.equal(room.st.phase, "lobby");
  assert.deepEqual(room.st.members[ids[0]].mood, { ramen: "like" });
  room.handle(ids[0], { t: "back", phase: "mood" });
  room.handle(ids[0], { t: "back" });
  assert.equal(room.st.phase, "lobby", "the lobby has no step before it");
});

test("after a restart, phones that were at the table get the usual grace: round 1 neither moves on without them nor waits forever", () => {
  const { room, ids, advance } = setup();
  room.handle(ids[0], { t: "start" });
  room.handle(ids[0], { t: "mood", picks: {}, done: true });
  room.handle(ids[1], { t: "mood", picks: {}, done: true });
  // An update restarts the server and drops every phone: only the host's is back so far.
  room.presence([ids[0]]);
  room.tick();
  assert.equal(room.st.phase, "mood", "the others are coming back");
  assert.ok(room.view(ids[0]).members.every((m) => m.online), "still at the table");
  advance(TIMING.awayGrace + 1);
  room.tick();
  assert.equal(room.st.phase, "finding", "one never came back: the round goes on without it");
});

/** Round 2 with the demo places, nobody liked anything in round 1. */
function round2() {
  const s = setup();
  s.room.handle(s.ids[0], { t: "start" });
  for (const id of s.ids) s.room.handle(id, { t: "mood", picks: {}, done: true });
  s.room.flush();
  s.room.found(s.places());
  s.room.flush();
  return s;
}

test("everyone at the table ticks the same place and nobody vetoes it: a match, and anyone takes it straight to the result (Steve, 2026-11-26)", () => {
  const { room, ids } = round2();
  const [a, b] = room.st.cards;
  assert.deepEqual(room.view(ids[0]).match, []);
  room.handle(ids[0], { t: "ballot", approve: [a, b], veto: null, done: false });
  room.handle(ids[1], { t: "ballot", approve: [a], veto: null, done: false });
  assert.deepEqual(room.view(ids[0]).match, [], "not everyone yet");
  room.handle(ids[2], { t: "match" });
  assert.equal(room.st.phase, "cards", "no match, nothing to take");
  room.handle(ids[2], { t: "ballot", approve: [a, b], veto: null, done: false });
  assert.deepEqual(room.view(ids[1]).match, [a]);
  room.handle(ids[1], { t: "ballot", approve: [a, b], veto: null, done: false });
  assert.deepEqual(room.view(ids[1]).match, [a, b], "best first");
  room.handle(ids[2], { t: "ballot", approve: [a], veto: b, done: false });
  assert.deepEqual(room.view(ids[1]).match, [a], "a veto takes a place out");
  room.handle(ids[2], { t: "match" });
  assert.equal(room.st.phase, "result", "not only the host");
  assert.equal(room.st.result!.winner, a);
});

test("a match takes everyone at the table, not phones that are gone; alone, a tick is just a tick", () => {
  const { room, ids, advance } = round2();
  const [a, b] = room.st.cards;
  room.leave(ids[2]);
  advance(TIMING.awayGrace + 1);
  room.tick();
  room.handle(ids[0], { t: "ballot", approve: [a], veto: null, done: false });
  room.handle(ids[1], { t: "ballot", approve: [a, b], veto: null, done: false });
  assert.deepEqual(room.view(ids[0]).match, [a]);
  room.leave(ids[1]);
  advance(TIMING.awayGrace + 1);
  room.tick();
  assert.deepEqual(room.view(ids[0]).match, []);
});

test("several matches: the wheel picks among them only", () => {
  const { room, ids } = round2();
  const [a, b, c] = room.st.cards;
  for (const id of ids) room.handle(id, { t: "ballot", approve: [a, b], veto: null, done: false });
  room.handle(ids[1], { t: "ballot", approve: [a, b, c], veto: null, done: false });
  room.handle(ids[0], { t: "match" });
  assert.equal(room.st.phase, "spin");
  assert.deepEqual([...room.st.result!.tied].sort(), [a, b].sort());
});

test("换一批: the host brings the next best places of the same search to the top; the votes stay, everyone can look again (Steve, 2026-11-26)", () => {
  const { room, ids } = round2();
  const first = room.st.cards.slice(0, TOP_COUNT);
  const all = [...room.st.cards].sort();
  assert.ok(room.view(ids[0]).moreLeft >= TOP_COUNT);
  room.handle(ids[1], { t: "ballot", approve: [first[0]], veto: first[1], done: true });
  const batch = room.view(ids[0]).batch;
  room.handle(ids[1], { t: "more", batch });
  assert.deepEqual(room.st.cards.slice(0, TOP_COUNT), first, "only the host");
  room.handle(ids[0], { t: "more", batch });
  const second = room.st.cards.slice(0, TOP_COUNT);
  assert.ok(second.every((c) => !first.includes(c)), "new places at the top");
  assert.deepEqual([...room.st.cards].sort(), all, "nothing lost: the first ones are below them");
  assert.deepEqual(room.st.members[ids[1]].ballot, { approve: [first[0]], veto: first[1] }, "the votes stay");
  assert.equal(room.st.members[ids[1]].ballotDone, false, "everyone can look again");
  assert.deepEqual(room.flush().want, { k: "details", ids: second }, "no search; the new ones' photos and reviews are asked for");
  room.handle(ids[0], { t: "more", batch });
  assert.deepEqual(room.st.cards.slice(0, TOP_COUNT), second, "a second tap on the same list is ignored");
  // Until every place has been at the top.
  while (room.view(ids[0]).moreLeft > 0) room.handle(ids[0], { t: "more", batch: room.view(ids[0]).batch });
  const last = [...room.st.cards];
  room.handle(ids[0], { t: "more", batch: room.view(ids[0]).batch });
  assert.deepEqual(room.st.cards, last);
});

test("photos for every card someone opens, the winner's always, each place asked of Google once per search (Steve, 2026-12-02)", () => {
  const { room, ids } = round2();
  const short = room.st.cards[TOP_COUNT + 2];
  room.handle(ids[1], { t: "open", id: short });
  assert.deepEqual(room.flush().want, { k: "details", ids: [short] });
  room.handle(ids[2], { t: "open", id: short });
  room.handle(ids[0], { t: "open", id: room.st.cards[0] });
  room.handle(ids[0], { t: "open", id: "not-a-card" });
  assert.equal(room.flush().want, null, "already asked: the top's with the list, this one just now");
  // A winner nobody opened gets its photo for the result.
  const far = room.st.cards[room.st.cards.length - 1];
  for (const id of ids) room.handle(id, { t: "ballot", approve: [far], veto: null, done: true });
  assert.equal(room.st.result!.winner, far);
  assert.deepEqual(room.flush().want, { k: "details", ids: [far] });
});

test("round 2, live: how many ticked each place, never who, and never the vetoes (Steve, 2026-12-02)", () => {
  const { room, ids } = round2();
  const [a, b, c] = room.st.cards;
  assert.deepEqual(room.view(ids[0]).heat, {});
  room.handle(ids[0], { t: "ballot", approve: [a, b], veto: c, done: false });
  room.handle(ids[1], { t: "ballot", approve: [a, "not-a-card"], veto: null, done: false });
  assert.deepEqual(room.view(ids[2]).heat, { [a]: 2, [b]: 1 });
  assert.ok(!JSON.stringify(room.view(ids[2]).heat).includes(ids[0]), "no names");
  room.handle(ids[0], { t: "ballot", approve: [], veto: null, done: false });
  assert.deepEqual(room.view(ids[2]).heat, { [a]: 1 });
  for (const id of ids) room.handle(id, { t: "ballot", approve: [b], veto: null, done: true });
  assert.deepEqual(room.view(ids[0]).heat, {}, "only in round 2");
});

test("each card says which way it lies, as rough as its distance: to the nearest 10°", () => {
  const { room, ids } = round2();
  const cards = room.view(ids[0]).cards;
  assert.ok(cards.length > 0);
  for (const c of cards) assert.ok(Number.isInteger(c.bearing / 10) && c.bearing >= 0 && c.bearing < 360, String(c.bearing));
});

test("a vote from an older round (a phone sending again what it kept while offline) is dropped; one with no round still counts", () => {
  const { room, ids } = round2();
  const [a] = room.st.cards;
  const before = room.view(ids[0]).round;
  room.handle(ids[0], { t: "more", batch: room.view(ids[0]).batch });
  room.handle(ids[1], { t: "ballot", approve: [a], veto: null, done: true, round: before });
  assert.equal(room.st.members[ids[1]].ballotDone, false, "done before 换一批: dropped");
  room.handle(ids[1], { t: "ballot", approve: [a], veto: null, done: true, round: room.view(ids[0]).round });
  assert.equal(room.st.members[ids[1]].ballotDone, true);
  room.handle(ids[2], { t: "ballot", approve: [a], veto: null, done: false });
  assert.deepEqual(room.st.members[ids[2]].ballot.approve, [a], "an older phone, no round");
  const r2 = room.view(ids[0]).round;
  room.handle(ids[0], { t: "back", phase: "cards" });
  room.handle(ids[1], { t: "mood", picks: { ramen: "like" }, done: true, round: r2 });
  assert.equal(room.st.members[ids[1]].moodDone, false, "round 2's round, back in round 1: dropped");
  room.handle(ids[1], { t: "mood", picks: { ramen: "like" }, done: true, round: room.view(ids[0]).round });
  assert.equal(room.st.members[ids[1]].moodDone, true);
});

/** Round 2 with two at the table: the third one's phone gone for good. */
function twoOfUs() {
  const s = round2();
  s.room.leave(s.ids[2]);
  s.advance(TIMING.awayGrace + 1);
  s.room.tick();
  return s;
}

test("对决: the host starts it; the best 8 face off, 1 against 8, 4 against 5, 2 against 7, 3 against 6 (Steve, 2026-12-02)", () => {
  const { room, ids } = twoOfUs();
  const top = room.st.cards.slice(0, 8);
  room.handle(ids[1], { t: "duel" });
  assert.equal(room.st.phase, "cards", "only the host");
  room.handle(ids[0], { t: "duel" });
  assert.equal(room.st.phase, "duel");
  const v = room.view(ids[0]).duel!;
  assert.equal(v.total, 3);
  assert.deepEqual(v.stages[0].map((m) => [m.a, m.b]), [[top[0], top[7]], [top[3], top[4]], [top[1], top[6]], [top[2], top[5]]]);
  assert.equal(v.need, 2);
  assert.deepEqual((room.flush().want as { k: string; ids: string[] }).ids.sort(), top.slice(TOP_COUNT).sort(), "photos for 7 and 8 too");
});

test("对决: the same pick goes through; two of you differing take turns deciding; a late pick is dropped", () => {
  const { room, ids } = twoOfUs();
  room.handle(ids[0], { t: "duel" });
  const pick = (who: string, side: "a" | "b") => {
    const d = room.view(who).duel!;
    const g = d.stages[d.stage][d.index];
    room.handle(who, { t: "pick", match: d.match, id: g[side] });
  };
  const first = room.view(ids[0]).duel!.stages[0][0];
  pick(ids[0], "a");
  assert.equal(room.view(ids[1]).duel!.mine, null, "not shown to the other");
  assert.equal(room.view(ids[1]).duel!.picked, 1);
  pick(ids[1], "a");
  let d = room.view(ids[0]).duel!;
  assert.deepEqual(d.last, { a: first.a, b: first.b, winner: first.a, how: "all", by: undefined, votes: [2, 0] });
  assert.equal(d.index, 1);
  // Two of you differ: whose turn it is decides, and then it's the other's.
  const turn = d.nextTurn!;
  const other = turn === ids[0] ? ids[1] : ids[0];
  pick(turn, "b");
  pick(other, "a");
  d = room.view(ids[0]).duel!;
  assert.equal(d.last!.how, "turn");
  assert.equal(d.last!.by, turn);
  assert.equal(d.last!.winner, d.last!.b);
  assert.equal(d.nextTurn, other);
  pick(turn, "a");
  pick(other, "b");
  assert.equal(room.view(ids[0]).duel!.last!.by, other);
  // A pick for a match already decided changes nothing.
  room.handle(ids[0], { t: "pick", match: 0, id: first.b });
  assert.equal(room.view(ids[0]).duel!.stages[0][0].winner, first.a);
});

test("对决: the winners meet until the final; its winner is the result", () => {
  const { room, ids } = twoOfUs();
  room.handle(ids[0], { t: "duel" });
  for (let n = 0; n < 7; n++) {
    const d = room.view(ids[0]).duel!;
    const g = d.stages[d.stage][d.index];
    for (const who of [ids[0], ids[1]]) room.handle(who, { t: "pick", match: d.match, id: g.b });
    if (n < 6) assert.equal(room.st.phase, "duel");
  }
  assert.equal(room.st.phase, "result");
  const top = room.st.cards.slice(0, 8);
  // b every time: 8 beats 1, 5 beats 4, 7 beats 2, 6 beats 3; then 5 beats 8, 6 beats 7; then 6 beats 5.
  assert.equal(room.st.result!.winner, top[5]);
  assert.equal(room.view(ids[0]).duel, null);
});

test("对决: the host moves it on with the picks in (none: the better match goes through), or goes back to round 2's list", () => {
  const { room, ids } = twoOfUs();
  room.handle(ids[0], { t: "duel" });
  const g = room.view(ids[0]).duel!.stages[0][0];
  room.handle(ids[0], { t: "next", phase: "duel" });
  assert.equal(room.view(ids[0]).duel!.last!.how, "rank");
  assert.equal(room.view(ids[0]).duel!.last!.winner, g.a, "1 is a better match than 8");
  room.handle(ids[0], { t: "back", phase: "duel" });
  assert.equal(room.st.phase, "cards");
  assert.equal(room.view(ids[0]).duel, null);
});

test("对决 with three: the most picks win; a tie goes to the better match", () => {
  const { room, ids } = round2();
  room.handle(ids[0], { t: "duel" });
  let d = room.view(ids[0]).duel!;
  let g = d.stages[0][0];
  room.handle(ids[0], { t: "pick", match: d.match, id: g.b });
  room.handle(ids[1], { t: "pick", match: d.match, id: g.b });
  room.handle(ids[2], { t: "pick", match: d.match, id: g.a });
  d = room.view(ids[0]).duel!;
  assert.deepEqual([d.last!.winner, d.last!.how, d.last!.votes], [g.b, "most", [1, 2]]);
  assert.equal(d.nextTurn, null, "no turns with three");
  g = d.stages[0][1];
  room.handle(ids[0], { t: "pick", match: d.match, id: g.b });
  room.handle(ids[1], { t: "pick", match: d.match, id: g.a });
  room.handle(ids[0], { t: "next", phase: "duel" });
  assert.deepEqual([room.view(ids[0]).duel!.last!.winner, room.view(ids[0]).duel!.last!.how], [g.a, "rank"]);
});

test("someone at the table eats halal only: the search asks for halal places too (Steve, 2026-12-03)", () => {
  const s = setup();
  s.room.handle(s.ids[2], { t: "limits", limits: { allergies: {}, custom: [], halal: true, vegetarian: false, budget: 0 } });
  s.room.handle(s.ids[0], { t: "start" });
  s.room.handle(s.ids[0], { t: "next", phase: "mood" });
  assert.equal((s.room.flush().want as { halal: boolean }).halal, true);
});

test("a table for a day weeks ahead lasts until after the meal; Google's words about the places don't", () => {
  const DAY = 24 * 3600_000;
  // Not planned: gone three days after anyone last touched it.
  const plain = setup();
  toCards(plain);
  plain.advance(3 * DAY + 1);
  assert.ok(plain.room.expired());

  // Planned nineteen days ahead (「跨年」 on 12 December), and decided the same evening.
  const s = setup();
  const [host] = s.ids;
  const at = vancouverMs(vancouverDay(s.env.now(), 19), 18 * 60 + 30);
  s.room.handle(host, { t: "when", at });
  assert.equal(s.room.st.at, at);
  toCards(s);
  // Its hours that day are its usual ones: open at half past six, most of them.
  assert.ok(s.room.view(host).cards.filter((c) => c.door === "open").length > 20);
  for (const id of s.ids) s.room.handle(id, { t: "ballot", approve: [s.room.st.cards[0]], veto: null, done: true, round: s.room.st.round });
  assert.equal(s.room.st.phase, "result");
  const won = s.room.view(host).winner!.place.name;
  s.room.flush();
  assert.ok(s.room.st.places.length > 20);
  assert.ok(s.room.nextWake()! <= s.env.now() + 3 * DAY + 1000, "it wakes to let go of what it keeps");

  s.advance(3 * DAY + 1000);
  s.room.tick();
  assert.ok(!s.room.expired());
  assert.deepEqual(s.room.st.places.map((p) => p.name), [won], "only the place they chose");
  assert.ok(s.room.flush().changed);
  assert.ok(s.room.nextWake()! > at, "and then sleeps until after the meal");
  assert.equal(s.room.view(host).winner!.place.name, won);

  // Having second thoughts, they start from the lobby: there is no list to go back to.
  const kept = structuredClone(s.room.st);
  s.room.handle(host, { t: "back", phase: "result" });
  assert.equal(s.room.st.phase, "lobby");
  assert.equal(s.room.st.searches, 0);
  Object.assign(s.room.st, kept);

  // The day after the meal it can still be rated; three days after, it goes.
  s.advance(at + DAY - s.env.now());
  assert.ok(!s.room.expired());
  assert.equal(s.room.rate(host, { overall: "up", liked: true, wait: 0 }).status, "new");
  s.advance(3 * DAY + 1000);
  assert.ok(s.room.expired());
});

test("a planned table nobody has decided at goes back to its lobby after three days, picks and all, and can search again", () => {
  const DAY = 24 * 3600_000;
  const s = setup();
  const [host] = s.ids;
  s.room.handle(host, { t: "when", at: vancouverMs(vancouverDay(s.env.now(), 10), 18 * 60) });
  s.room.handle(host, { t: "start" });
  s.room.handle(host, { t: "mood", picks: { hotpot: "like" }, done: true });
  s.room.handle(host, { t: "next", phase: "mood" });
  s.room.found(s.places());
  assert.equal(s.room.st.phase, "cards");
  s.room.st.searches = MAX_SEARCHES;
  s.advance(3 * DAY + 1000);
  s.room.tick();
  assert.equal(s.room.st.phase, "lobby");
  assert.deepEqual(s.room.st.places, []);
  assert.equal(s.room.st.members[host].mood.hotpot, "like");
  s.room.handle(host, { t: "start" });
  assert.equal(s.room.st.phase, "mood", "three days later is another evening: it may search again");
  // Nothing to let go of any more: it sleeps on.
  s.advance(DAY);
  s.room.tick();
  assert.equal(s.room.st.phase, "mood");
});
