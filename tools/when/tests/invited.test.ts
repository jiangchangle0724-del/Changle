// Who the host means to ask, who of them is still to answer, and when to answer by (A3, 2026-11-14).
import assert from "node:assert/strict";
import test from "node:test";
import { cleanInvited, crewOf, deadlineAt, deadlineDays, deadlineLabel, deadlinePicks, deadlineSoon, everyoneIn, inviteText, leftOf, missing, nudgeText, sameName, splitNames, vancouverMinutes, withNames } from "../src/engine";
import { EventRoom, MAX_PEOPLE, memoryStore, NAME_MAX } from "../src/room/event";

const NOW = Date.UTC(2026, 10, 13, 2, 0); // 12 November, 7 p.m. in Vancouver
const TODAY = "2026-11-12";
const SAT = "2026-11-21";
const SUN = "2026-11-22";

test("the names a host types: one a line, or between 、，,;； — never at a space", () => {
  assert.deepEqual(splitNames("阿May、小王，老李\nMary Ann, Bob;  Carl ；Dee\r\n\n、"), ["阿May", "小王", "老李", "Mary Ann", "Bob", "Carl", "Dee"]);
  assert.deepEqual(splitNames("   "), []);
  // the same name however it was typed: case, full-width letters, spaces around and between
  assert.ok(sameName("may", "May"));
  assert.ok(sameName("Ｍａｙ", "May"));
  assert.ok(sameName(" Mary  Ann ", "mary ann"));
  assert.ok(!sameName("小王", "王"));
});

test("the list as kept: cleaned like any name, each name once, 40 at most", () => {
  assert.deepEqual(cleanInvited([" 阿May ", "阿may", "小王", "", 3, "一个非常非常非常非常非常长的名字还在继续"], NAME_MAX, MAX_PEOPLE), ["阿May", "小王", "一个非常非常非常非常非常长的名字"]);
  assert.deepEqual(cleanInvited([], NAME_MAX, MAX_PEOPLE), []);
  assert.equal(cleanInvited("阿May、小王", NAME_MAX, MAX_PEOPLE), null, "a list, not text");
  assert.equal(
    cleanInvited(
      Array.from({ length: 41 }, (_, i) => `p${i}`),
      NAME_MAX,
      MAX_PEOPLE,
    ),
    null,
  );
  assert.equal(
    cleanInvited(
      Array.from({ length: 41 }, () => "same"),
      NAME_MAX,
      MAX_PEOPLE,
    )!.length,
    1,
    "repeats don't count",
  );
});

test("who is still to answer: on the list with no row, in the list's order", () => {
  const people = [{ name: "May" }, { name: "老李" }, { name: "没在名单上的" }];
  assert.deepEqual(missing(["小王", "阿May", "may", "老李", "阿强"], people), ["小王", "阿May", "阿强"]);
  assert.deepEqual(missing([], people), [], "no list: nobody is known to be missing");
  assert.deepEqual(missing(["May"], [{ name: "ｍａｙ" }]), []);
});

test("the deadline in words, and the days it can fall on, in Vancouver time", () => {
  const thu8pm = deadlineAt("2026-11-19", 20 * 60);
  assert.equal(thu8pm, Date.UTC(2026, 10, 20, 3, 0), "Vancouver is seven hours behind UTC all year");
  assert.equal(vancouverMinutes(thu8pm), 1200);
  assert.equal(deadlineLabel(thu8pm, "zh"), "11月19日 周四 20:00");
  assert.equal(deadlineLabel(thu8pm, "en"), "Thu, Nov 19, 8 pm");
  assert.equal(deadlineLabel(deadlineAt("2026-11-19", 9 * 60 + 5), "zh"), "11月19日 周四 9:05");
  assert.deepEqual(deadlineDays("2026-11-19", ["2026-11-21", "2026-11-22"]), ["2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22"]);
  assert.deepEqual(deadlineDays("2026-11-23", ["2026-11-21", "2026-11-22"]), ["2026-11-23"], "every day asked has gone: today");
  // in the group messages: the page's words as they are
  const words = { title: "周末火锅", url: "https://changle.ca/when/abcdefgh", deadline: deadlineLabel(thu8pm, "zh") };
  assert.match(nudgeText({ ...words, missing: ["小王"] }, "plain", "zh"), /^「周末火锅」\n小王，.*请在 11月19日 周四 20:00 前填好。\nhttps:\/\/changle\.ca\/when\/abcdefgh$/);
  assert.match(inviteText({ ...words, days: [SAT, SUN], deadline: deadlineLabel(thu8pm, "en") }, "plain", "en"), /Please reply by Thu, Nov 19, 8 pm\.\nhttps:/);
});

test("the deadlines offered: tonight, tomorrow evening and the one after, as far as the days asked go", () => {
  const offered = (now: number, days: string[]) => deadlinePicks(now, days as never).map((pick) => [pick.in, deadlineLabel(pick.at, "zh")]);
  // 7 p.m. in Vancouver
  assert.deepEqual(offered(NOW, [SAT, SUN]), [
    [0, "11月12日 周四 22:00"],
    [1, "11月13日 周五 20:00"],
    [2, "11月14日 周六 20:00"],
  ]);
  // half past nine: ten is too close to be one
  assert.deepEqual(offered(NOW + 2.5 * 3_600_000, [SAT]).map(([ahead]) => ahead), [1, 2]);
  // asked about tomorrow at the latest; about nothing that's still ahead
  assert.deepEqual(offered(NOW, ["2026-11-13"]).map(([ahead]) => ahead), [0, 1]);
  assert.deepEqual(offered(NOW + 3 * 3_600_000, ["2026-11-12"]), []);
});

test("the room keeps the host's list; only the host changes it", () => {
  const room = new EventRoom(memoryStore());
  room.create({ code: "abcdefgh", title: "周末火锅", days: [SAT], grain: "periods", hostHash: "host", adminHash: "a", adminSalt: "s", now: NOW, today: TODAY });
  assert.deepEqual(room.state()!.invited, []);
  assert.deepEqual(room.hostAct("host", { do: "edit", invited: ["阿May", " 小王 ", "阿may"] }, NOW), { ok: true });
  assert.deepEqual(room.state()!.invited, ["阿May", "小王"]);
  assert.deepEqual(room.hostAct("guest", { do: "edit", invited: [] }, NOW), { ok: false, error: "forbidden" });
  for (const bad of ["阿May", null, Array.from({ length: MAX_PEOPLE + 1 }, (_, i) => `p${i}`)]) {
    assert.deepEqual(room.hostAct("host", { do: "edit", invited: bad }, NOW), { ok: false, error: "bad" }, JSON.stringify(bad));
  }
  assert.deepEqual(room.state()!.invited, ["阿May", "小王"], "a bad list changes nothing");
  assert.deepEqual(room.hostAct("host", { do: "edit", invited: [] }, NOW), { ok: true });
  assert.deepEqual(room.state()!.invited, []);
});

test("a gathering kept before the list came in opens with none", () => {
  const store = memoryStore();
  const room = new EventRoom(store);
  room.create({ code: "abcdefgh", title: "周末火锅", days: [SAT], grain: "half", hostHash: "host", adminHash: "a", adminSalt: "s", now: NOW, today: TODAY });
  delete (store.meta as { invited?: string[] }).invited;
  assert.deepEqual(new EventRoom(store).state()!.invited, []);
});

test("the same people next time: the list first, then whoever else answered, each once, never the host", () => {
  const people = [{ name: "Steve" }, { name: "老李" }, { name: "阿may" }, { name: "妈妈" }];
  assert.deepEqual(crewOf(["阿May", "小王"], people, "Steve"), ["阿May", "小王", "老李", "妈妈"]);
  assert.deepEqual(crewOf([], people, null), ["Steve", "老李", "阿may", "妈妈"], "a host who didn't fill in has no name to leave out");
  assert.deepEqual(crewOf(["a", "b", "c"], [], null, 2), ["a", "b"]);
  assert.deepEqual(withNames(["Tom", "阿may"], ["阿May", "小王"]), ["Tom", "阿may", "小王"], "brought onto what's typed: the same name isn't added twice");
});

// ---------- only how many there will be (连你一共几个人, 2026-12-22) ----------
test("without a list, how many there will be says how many are still to answer; a list goes before it", () => {
  const people = (...names: string[]) => names.map((name) => ({ name }));
  assert.deepEqual(leftOf({ invited: [], seats: 0 }, people("佳佳", "老王")), { names: [], n: 0, known: false });
  assert.deepEqual(leftOf({ invited: [], seats: 6 }, people("佳佳", "老王")), { names: [], n: 4, known: true });
  assert.deepEqual(leftOf({ invited: [], seats: 2 }, people("佳佳", "老王", "小北")), { names: [], n: 0, known: true }, "one more than there were chairs");
  assert.deepEqual(leftOf({ invited: ["佳佳", "小北"], seats: 6 }, people("佳佳", "老王")), { names: ["小北"], n: 1, known: true });

  assert.equal(everyoneIn({ invited: [], seats: 0 }, people("佳佳", "老王")), false, "nobody said how many");
  assert.equal(everyoneIn({ invited: [], seats: 3 }, people("佳佳", "老王")), false);
  assert.equal(everyoneIn({ invited: [], seats: 2 }, people("佳佳", "老王")), true);
  assert.equal(everyoneIn({ invited: ["佳佳"], seats: 0 }, people("佳佳")), false, "one alone is the host");
});

test("the host says how many there will be, and takes it back; nobody else does", () => {
  const room = new EventRoom(memoryStore());
  room.create({ code: "abcdefgh", title: "周末火锅", days: [SAT], grain: "periods", hostHash: "host", adminHash: "a", adminSalt: "s", now: NOW, today: TODAY });
  assert.equal(room.state()!.seats, 0, "not said, nor is it in a gathering made before");
  assert.deepEqual(room.hostAct("host", { do: "edit", seats: 6 }, NOW), { ok: true });
  assert.equal(room.state()!.seats, 6);
  for (const seats of [1, -1, 2.5, MAX_PEOPLE + 1, "6", null, [6]]) assert.deepEqual(room.hostAct("host", { do: "edit", seats }, NOW), { ok: false, error: "bad" }, JSON.stringify(seats));
  assert.deepEqual(room.hostAct("guest", { do: "edit", seats: 3 }, NOW), { ok: false, error: "forbidden" });
  assert.equal(room.state()!.seats, 6);
  assert.deepEqual(room.hostAct("host", { do: "edit", seats: 0 }, NOW), { ok: true });
  assert.equal(room.state()!.seats, 0);
});

// ---------- 坐满就自动定 (2026-12-22) ----------
const EVE = `${SAT}:eve`;
const AFTERNOON = `${SAT}:afternoon`;
/** A gathering for three that sets itself, and the way its phones save. */
function full(over: Record<string, unknown> = { seats: 3, auto: true }) {
  const room = new EventRoom(memoryStore());
  room.create({ code: "abcdefgh", title: "周末火锅", days: [SAT, SUN], grain: "periods", hostHash: "host", adminHash: "a", adminSalt: "s", now: NOW, today: TODAY });
  let n = 0;
  const newId = () => `p${++n}`;
  assert.deepEqual(room.hostAct("host", { do: "edit", ...over }, NOW), { ok: true });
  const save = (name: string, answers: Record<string, 1 | 2>, times = {}) => room.saveMine({ keyHash: name, newId, name, answers, times, now: NOW + 5 });
  return { room, save, settled: () => room.state()!.settled };
}

test("once the table is full, a time everyone is free is set by itself: the best of them, at the stretch they share", () => {
  const { save, settled } = full();
  save("host", { [EVE]: 2, [AFTERNOON]: 2 });
  save("老王", { [EVE]: 2 });
  assert.equal(settled(), null, "one chair still free");
  save("小北", { [EVE]: 2, [`${SUN}:eve`]: 2 }, { [EVE]: [1170, 1320] });
  assert.deepEqual(settled(), { day: SAT, part: "eve", at: NOW + 5, from: 1170, to: 1320 });
});

test("it waits while nobody has asked for it, someone is missing, or no time suits them all", () => {
  const off = full({ seats: 2 });
  for (const name of ["host", "老王"]) off.save(name, { [EVE]: 2 });
  assert.equal(off.settled(), null, "nobody asked for it");

  const { save, settled } = full();
  save("host", { [EVE]: 2 });
  save("老王", { [EVE]: 2 });
  save("小北", { [EVE]: 1 });
  assert.equal(settled(), null, "someone will only try: that's for the host to say");
  save("小北", { [EVE]: 2 });
  assert.equal(settled()?.part, "eve", "and then all of them can");
});

test("a list of names fills the table too, and so does the host taking chairs away", () => {
  const named = full({ invited: ["老王"], auto: true });
  named.save("host", { [EVE]: 2 });
  assert.equal(named.settled(), null);
  named.save("老王", { [EVE]: 2 });
  assert.equal(named.settled()?.day, SAT);

  const { room, save, settled } = full({ seats: 6, auto: true });
  for (const name of ["host", "老王"]) save(name, { [EVE]: 2 });
  assert.equal(settled(), null);
  assert.deepEqual(room.hostAct("host", { do: "edit", seats: 2 }, NOW), { ok: true });
  assert.equal(settled()?.part, "eve");
});

test("chosen again by the host, it doesn't set itself back at the next answer", () => {
  const { room, save, settled } = full({ seats: 2, auto: true });
  for (const name of ["host", "老王"]) save(name, { [EVE]: 2 });
  assert.ok(settled());
  assert.deepEqual(room.hostAct("host", { do: "reopen" }, NOW), { ok: true });
  assert.equal(room.state()!.auto, false);
  save("老王", { [EVE]: 2, [AFTERNOON]: 2 });
  assert.equal(settled(), null);
});

// ---------- 到点就自动定 (2026-12-22) ----------
const DUE = NOW + 3_600_000;

test("at the deadline the best time so far is set by itself, though someone never answered", () => {
  const { room, save, settled } = full({ seats: 5, auto: true, deadline: DUE });
  assert.equal(room.dueAt, DUE);
  save("host", { [EVE]: 2, [AFTERNOON]: 2 }, { [EVE]: [1170, 1439] });
  save("老王", { [EVE]: 2 });
  save("小北", { [AFTERNOON]: 1 });
  assert.equal(room.settleIfDue(DUE - 1), false);
  assert.equal(settled(), null, "not before");
  const v = room.state()!.v;
  assert.equal(room.settleIfDue(DUE), true);
  assert.deepEqual(settled(), { day: SAT, part: "eve", at: DUE, from: 1170, to: 1439 }, "the one over the table, at the stretch that suits the most");
  assert.ok(room.state()!.v > v, "and the phones are told");
  assert.equal(room.dueAt, null);
  assert.equal(room.settleIfDue(DUE + 1), false, "once");
  assert.ok(!("passed" in room.state()!), "what the room keeps for itself stays there");
});

test("without being asked to, or with nothing to go by, the deadline sets nothing", () => {
  const off = full({ seats: 3, deadline: DUE });
  for (const name of ["host", "老王"]) off.save(name, { [EVE]: 2 });
  assert.equal(off.room.dueAt, null);
  assert.equal(off.room.settleIfDue(DUE), false);

  const alone = full({ auto: true, deadline: DUE });
  alone.save("host", { [EVE]: 2 });
  assert.equal(alone.room.settleIfDue(DUE), false, "one answer alone decides nothing");
  alone.save("老王", { [EVE]: 2 });
  assert.equal(alone.room.settleIfDue(DUE + 60_000), false, "nor does it once that deadline has gone by");
  assert.equal(alone.settled(), null);

  const few = full({ auto: true, deadline: DUE, minPeople: 3 });
  for (const name of ["host", "老王"]) few.save(name, { [EVE]: 2 });
  assert.equal(few.room.settleIfDue(DUE), false, "fewer than the host said are too few");
  assert.equal(few.settled(), null);
});

test("turned on after the deadline it waits for everyone; another deadline counts again; choosing again ends it", () => {
  const { room, save, settled } = full({ seats: 3, deadline: DUE });
  for (const name of ["host", "老王"]) save(name, { [EVE]: 2 });
  assert.deepEqual(room.hostAct("host", { do: "edit", auto: true }, DUE + 1000), { ok: true });
  assert.equal(room.dueAt, null);
  assert.equal(room.settleIfDue(DUE + 2000), false);
  assert.equal(settled(), null, "the host sees it still open, as it was when they turned it on");

  assert.deepEqual(room.hostAct("host", { do: "edit", deadline: DUE + 60_000 }, DUE + 3000), { ok: true });
  assert.equal(room.dueAt, DUE + 60_000);
  assert.equal(room.settleIfDue(DUE + 60_000), true);
  assert.equal(settled()?.part, "eve");

  assert.deepEqual(room.hostAct("host", { do: "reopen" }, DUE + 61_000), { ok: true });
  assert.equal(room.dueAt, null);
  assert.equal(room.settleIfDue(DUE + 120_000), false);
  assert.equal(settled(), null);

  // taken off again, and moved
  const moved = full({ seats: 3, auto: true, deadline: DUE });
  moved.room.hostAct("host", { do: "edit", deadline: DUE + 5000 }, NOW);
  assert.equal(moved.room.dueAt, DUE + 5000);
  moved.room.hostAct("host", { do: "edit", deadline: null }, NOW);
  assert.equal(moved.room.dueAt, null);
});

test("the deadline as a person would say it: today, tomorrow, the day of the week, then the date", () => {
  const now = deadlineAt("2026-11-19", 10 * 60);
  const said = (day: string, lang: "zh" | "en") => deadlineSoon(deadlineAt(day as never, 20 * 60), now, lang);
  assert.deepEqual(["2026-11-19", "2026-11-20", "2026-11-21", "2026-11-25", "2026-11-26"].map((day) => said(day, "zh")), ["今天 20:00", "明天 20:00", "周六 20:00", "周三 20:00", "11月26日 20:00"]);
  assert.deepEqual(["2026-11-19", "2026-11-20", "2026-11-21", "2026-11-26"].map((day) => said(day, "en")), ["today, 8 pm", "tomorrow, 8 pm", "Sat, 8 pm", "Nov 26, 8 pm"]);
});
