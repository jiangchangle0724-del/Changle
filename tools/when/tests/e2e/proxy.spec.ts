// A host filling in for someone (代填, 2026-11-14): for parents, or a friend who can't. The same grid
// fills in their row, marked 代填, until the host says it's done.
import { expect, test, type Page } from "@playwright/test";
import { ahead, closePhones, done, edit, manage, on, open, plan, savedAs, sheet, slot, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);
const person = (page: Page, name: string) => page.locator(".person", { hasText: name });

test("a host fills in for 妈妈 on the same grid, changes it again, and is told when she fills in herself", async ({ browser, request }) => {
  const p = await plan(request, "周末火锅", { days, people: { Steve: on(days, "eve:0"), 阿May: {} }, host: "Steve" });
  const host = await open(browser, p, "host");
  const guest = await open(browser, p, "阿May");

  // whose times: a name, and the grid is hers until it's done. The question says whose
  await manage(host, /^替人代填/);
  await sheet(host).locator("input").fill("妈妈");
  await sheet(host).getByRole("button", { name: "开始填" }).click();
  await expect(host.locator(".ask h2")).toHaveText("妈妈哪些时候有空？");
  await expect(host.locator(".you")).toHaveCount(0);
  await host.getByRole("button", { name: "晚上都行" }).click();
  await slot(host, days[2], "noon").click();
  await savedAs(request, p.code, "妈妈", on(days, "eve:0-6 noon:2"));
  await savedAs(request, p.code, "Steve", on(days, "eve:0"));
  await expect(person(guest, "妈妈")).toContainText("代填");

  // done: the table again, with her at it, and the host's own times are the host's
  await done(host).click();
  await expect(host.locator(".everyone")).toBeVisible();
  await expect(person(host, "妈妈")).toContainText("代填");
  await edit(host);
  await expect(host.locator(".you")).toContainText("Steve");
  await expect(slot(host, days[0], "eve")).toHaveAttribute("data-mine", "yes");
  await expect(slot(host, days[1], "eve")).toHaveAttribute("data-mine", "no");
  await slot(host, days[3], "eve").click();
  await savedAs(request, p.code, "Steve", on(days, "eve:0,3"));
  await done(host).click();

  // changed again later, from her name
  await person(host, "妈妈").click();
  await sheet(host).getByRole("button", { name: "替 妈妈 改" }).click();
  await expect(host.locator(".ask h2")).toContainText("妈妈");
  await expect(slot(host, days[4], "eve")).toHaveAttribute("data-mine", "yes");
  await slot(host, days[4], "eve").click();
  await savedAs(request, p.code, "妈妈", on(days, "eve:0-3,5,6 noon:2"));
  await done(host).click();
  // the same name again goes on with her row rather than making a second
  await manage(host, /^替人代填/);
  await sheet(host).locator("input").fill("妈妈");
  await expect(sheet(host).getByRole("button", { name: "接着替 妈妈 填" })).toBeEnabled();
  await host.keyboard.press("Escape");
  await expect(sheet(host)).toHaveCount(0);

  // she fills in herself: the host is told the other row can go, and removes it
  await request.post(`/when/api/e/${p.code}/me`, { headers: { "x-when-key": "m".repeat(43) }, data: { name: "妈妈", answers: on(days, "eve:5") } });
  await expect(host.locator(".all > .note")).toHaveText("妈妈 自己也填了，代填的那个可以删掉：点名字。");
  await expect(guest.locator(".all > .note")).toHaveCount(0);
  await person(host, "代填").click();
  await sheet(host).getByRole("button", { name: "删掉" }).click();
  await sheet(host).locator(".btn-danger").click();
  await expect(host.locator(".all > .note")).toHaveCount(0);
  await expect(host.locator(".person")).toHaveCount(3);
  // and now there's no filling in for her: she's here
  await manage(host, /^替人代填/);
  await sheet(host).locator("input").fill("妈妈");
  await expect(sheet(host).locator(".problem")).toHaveText("妈妈 已经自己填了");
  await expect(sheet(host).getByRole("button", { name: "开始填" })).toBeDisabled();

  // a guest can't fill in for anyone, and the server says so too
  const answer = await request.post(`/when/api/e/${p.code}/host`, { headers: { "x-when-key": p.keys["阿May"] }, data: { do: "proxy", name: "爸爸", answers: {} } });
  expect(answer.status()).toBe(403);
  expect((await stateOf(request, p.code)).people).toHaveLength(3);
});

test("in English: who it's for, and the tag on the name", async ({ browser, request }) => {
  const p = await plan(request, "Hot pot", { days, people: { Steve: on(days, "eve:0") }, host: "Steve" });
  const host = await open(browser, p, "host", { locale: "en-CA" });
  await manage(host, /^Fill in for someone/);
  await sheet(host).locator("input").fill("Mum");
  await sheet(host).getByRole("button", { name: "Start" }).click();
  await expect(host.locator(".ask h2")).toHaveText("When is Mum free?");
  await slot(host, days[1], "eve").click();
  await done(host).click();
  await expect(person(host, "Mum")).toContainText("by the host");
});
