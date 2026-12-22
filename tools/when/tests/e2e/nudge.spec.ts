// Who the host means to ask, who of them is still to answer, the words to nudge them or invite
// everyone, and when to answer by (2026-11-14).
import { expect, test } from "@playwright/test";
import { addDays, dayLabel, vancouverDay } from "../../src/engine";
import { ahead, catchCopies, closePhones, closeSheet, copied, done, hero, manage, on, open, phone, plan, sheet, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);

test("the host's list, who's still to answer as people come in, the words to nudge and invite, and the deadline passing", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:1") }, host: "Steve" });
  const host = await phone(browser);
  await catchCopies(host);
  await host.addInitScript(([code, key]) => localStorage.setItem(`when.k.${code}`, key), [p.code, p.host] as const);
  await host.goto(p.url);
  await expect(host.locator(".missing"), "one answer and no list: nobody to nudge").toHaveCount(0);

  // the host writes who to ask, a line or a 、 apart, a name twice counted once
  await manage(host, /^要请谁/);
  await sheet(host).locator("textarea").fill("阿May、小王\n老李，阿may");
  await expect(sheet(host).locator("[aria-live]")).toHaveText("3 个名字");
  await sheet(host).getByRole("button", { name: "存好" }).click();
  await expect(host.locator(".missing p")).toHaveText("还差 3 个：阿May、小王、老李");
  // and they stand round the table, waiting
  await expect(host.locator("svg.table .seat-name")).toHaveText(["Steve", "阿May", "小王", "老李"]);

  // the deadline: one of the evenings offered, with one tap
  const tomorrow = addDays(vancouverDay(Date.now()), 1);
  const by = `${dayLabel(tomorrow, "zh")} 20:00`;
  await manage(host, /^截止时间/);
  await sheet(host).getByRole("button", { name: "明晚 20:00" }).click();
  await expect(sheet(host)).toHaveCount(0);
  await host.getByRole("button", { name: "管理", exact: true }).click();
  await expect(sheet(host).getByRole("button", { name: /^截止时间/ })).toContainText(by);
  await closeSheet(host);

  // someone on the list comes in, tapping her name: the line follows on every page
  const may = await open(browser, p);
  await expect(may.locator(".meta")).toContainText(`${by} 前填好`);
  await done(may).click();
  await sheet(may).getByRole("button", { name: "阿May" }).click();
  for (const page of [host, may]) await expect(page.locator(".missing p")).toHaveText("还差 2 个：小王、老李");

  // the nudge names who's left and when to answer by; another tone, another line
  await host.getByRole("button", { name: "催一下" }).click();
  const words = sheet(host).locator(".words-text");
  await sheet(host).getByRole("button", { name: "正经" }).click();
  await expect(words).toHaveText(new RegExp(`^「周末火锅」\\n小王、老李，.+请在 ${by} 前填好。\\n\\S+${p.url}\\?from=friend$`));
  const plain = await words.innerText();
  await sheet(host).getByRole("button", { name: "轻松" }).click();
  await expect(words).not.toHaveText(plain);
  const easy = await words.innerText();
  await sheet(host).getByRole("button", { name: "换一句" }).click();
  await expect(words).not.toHaveText(easy);
  await sheet(host).getByRole("button", { name: "复制，发到群里" }).click();
  await expect.poll(() => copied(host)).toBe(await words.innerText());
  await sheet(host).getByRole("button", { name: "用英文" }).click();
  await expect(words).toHaveText(new RegExp(`^"周末火锅"\\n.*小王, 老李.*Please reply by ${dayLabel(tomorrow, "en")}, 8 pm\\.\\n`, "s"));
  // the tone stays as picked on this phone: what the host tells the whole group starts with it, and says by when too
  await sheet(host).getByRole("button", { name: "搞笑" }).click();
  await closeSheet(host);
  await host.getByRole("button", { name: "发到群里" }).click();
  await expect(sheet(host).locator('.words .chip[aria-pressed="true"]')).toHaveText("搞笑");
  await expect(words).toContainText(`请在 ${by} 前填好。`);
  await closeSheet(host);

  // a phone whose clock is past the deadline: it says so, marks who's still to answer, and the
  // words no longer ask for an answer by a time that has gone
  const later = await open(browser, p, "host");
  await later.clock.install();
  await later.reload();
  await expect(later.locator(".missing p")).toHaveText("还差 2 个：小王、老李");
  await later.clock.fastForward("48:00:00");
  await expect(later.locator(".missing p")).toHaveText("已经截止，还差 2 个：小王、老李");
  await expect(later.locator(".missing p")).toHaveAttribute("data-late", "");
  await later.getByRole("button", { name: "催一下" }).click();
  await expect(sheet(later).locator(".words-text")).not.toContainText("前填好");

  // everyone on the list in: said so; the host takes the deadline and the list away
  for (const [i, name] of ["小王", "老李"].entries()) await request.post(`/when/api/e/${p.code}/me`, { headers: { "x-when-key": String(i).repeat(43) }, data: { name, answers: {} } });
  await expect(host.locator(".missing p")).toHaveText("名单上的人都填了");
  await expect(host.getByRole("button", { name: "催一下" })).toHaveCount(0);
  await manage(host, /^截止时间/);
  await sheet(host).getByRole("button", { name: "不设截止" }).click();
  await manage(host, /^要请谁/);
  await sheet(host).locator("textarea").fill("");
  await sheet(host).getByRole("button", { name: "存好" }).click();
  await expect(host.locator(".missing p")).toHaveText("4 个人填好了");
  const state = await stateOf(request, p.code);
  expect([state.deadline, state.invited]).toEqual([null, []]);
});

test("any other day and time will do for a deadline, but not one that has gone", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:1") }, host: "Steve" });
  const host = await open(browser, p, "host");
  await manage(host, /^截止时间/);
  await sheet(host).getByRole("button", { name: "别的时间" }).click();
  await sheet(host).locator("select").selectOption(vancouverDay(Date.now()));
  await sheet(host).locator('input[type="time"]').fill("00:00");
  await expect(sheet(host).locator(".problem")).toHaveText("这个时间已经过了");
  await expect(sheet(host).getByRole("button", { name: "就到这个时候" })).toBeDisabled();
  await sheet(host).locator("select").selectOption(days[2]);
  await sheet(host).locator('input[type="time"]').fill("12:30");
  await sheet(host).getByRole("button", { name: "就到这个时候" }).click();
  await expect.poll(async () => (await stateOf(request, p.code)).deadline).toBe(Date.parse(`${days[2]}T19:30:00Z`));
  // opened again, it starts from what is set
  await manage(host, /^截止时间/);
  await expect(sheet(host).locator("select")).toHaveValue(days[2]);
  await expect(sheet(host).locator('input[type="time"]')).toHaveValue("12:30");
});

test("only the host writes the list and the deadline; a guest sees them, and can nudge and invite", async ({ browser, request }) => {
  const p = await plan(request, "桌游", { days, people: { Steve: on(days, "eve:1"), Sam: on(days, "eve:1") }, host: "Steve" });
  const host = await open(browser, p, "host");
  await manage(host, /^要请谁/);
  await sheet(host).locator("textarea").fill(Array.from({ length: 41 }, (_, i) => `朋友${i}`).join("、"));
  await expect(sheet(host).locator(".problem")).toHaveText("最多 40 个名字");
  await expect(sheet(host).getByRole("button", { name: "存好" })).toBeDisabled();
  await sheet(host).locator("textarea").fill("May, Sam");
  await sheet(host).getByRole("button", { name: "存好" }).click();

  const guest = await open(browser, p, "Sam");
  await expect(guest.getByRole("button", { name: "管理", exact: true })).toHaveCount(0);
  await expect(guest.locator(".missing p")).toHaveText("还差 1 个：May");
  // both who answered can come; with one still to say, that isn't "everyone's here"
  await expect(hero(guest).locator(".hero-who")).toHaveText("2 个人都能来");
  await expect(hero(guest).locator(".hero-kick")).toHaveText("现在最合适");
  await guest.click(".bar-lang");
  await expect(guest.locator(".missing p")).toHaveText("Still to answer (1): May");
  await guest.getByRole("button", { name: "Nudge" }).click();
  await expect(sheet(guest).locator("h2")).toHaveText("Nudge who's left");
  await expect(sheet(guest).locator(".words-text")).toContainText("May");
  await closeSheet(guest);
  // the one still to answer, tapped at the table, opens the same words
  const seat = (await guest.locator("svg.table .seat", { has: guest.locator(".seat-name", { hasText: "May" }) }).locator(".seat-away").boundingBox())!;
  await guest.mouse.click(seat.x + seat.width / 2, seat.y + seat.height / 2);
  await expect(sheet(guest).locator("h2")).toHaveText("Nudge who's left");
  // the server takes the list from the host only
  const answer = await request.post(`/when/api/e/${p.code}/host`, { headers: { "x-when-key": p.keys.Sam }, data: { do: "edit", invited: [] } });
  expect(answer.status()).toBe(403);
});
