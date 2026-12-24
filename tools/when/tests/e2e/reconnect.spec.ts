// A phone that loses the network, or never gets a live line: nothing tapped is lost, and the page
// catches up by itself.
import { expect, test, type WebSocketRoute } from "@playwright/test";
import { ahead, closePhones, done, edit, on, open, phone, plan, said, savedAs, sheet, slot, stateOf } from "./helpers";

test.afterEach(async ({ browser }) => {
  await closePhones(browser);
});
const days = ahead(7);

test("a returning guest sees two new answers within fifteen seconds without reloading", async ({ browser, request }) => {
  const p = await plan(request, "断网再回来", { days, people: { 甲: {}, 乙: {} } });
  const away = await phone(browser);
  await away.addInitScript(([code, key]) => localStorage.setItem(`when.k.${code}`, key), [p.code, p.keys["甲"]] as const);
  // WebKit's offline emulation leaves established sockets alive. Drop both transports so this
  // really is a lost connection there too, then let the page's own retry reconnect it.
  let offline = false;
  const sockets: WebSocketRoute[] = [];
  await away.routeWebSocket(/.*/, async (socket) => {
    if (offline) return socket.close();
    sockets.push(socket, socket.connectToServer());
  });
  await away.goto(p.url);
  await expect(away.locator(".everyone")).toBeVisible();
  // A document sentinel also rules out a reload hidden behind the connection recovery.
  await away.evaluate(() => void ((window as unknown as { sameDocument: boolean }).sameDocument = true));
  offline = true;
  await away.context().setOffline(true);
  await Promise.all(sockets.map((socket) => socket.close()));
  try {
    const other = await open(browser, p, "乙");
    await edit(other);
    await slot(other, days[3], "noon").click();
    await slot(other, days[5], "noon").click();
    await savedAs(request, p.code, "乙", on(days, "noon:3,5"));
    await expect(slot(away, days[3], "noon"), "the disconnected guest has not received the new answers").toHaveText("");
  } finally {
    offline = false;
    await away.context().setOffline(false);
  }
  await expect(slot(away, days[3], "noon")).toHaveText("1", { timeout: 15_000 });
  await expect(slot(away, days[5], "noon")).toHaveText("1");
  expect(await away.evaluate(() => (window as unknown as { sameDocument: boolean }).sameDocument)).toBe(true);
});

test("an offline tap stays, says so, and saves itself on reconnect", async ({ browser, request }) => {
  const p = await plan(request, "离线也不丢", { days, people: { 甲: on(days, "eve:0") } });
  const guest = await open(browser, p, "甲");
  await edit(guest);
  await guest.context().setOffline(true);
  try {
    await slot(guest, days[4], "eve").click();
    await expect(slot(guest, days[4], "eve")).toHaveAttribute("data-mine", "yes");
    // once the line about the tap itself has gone
    await expect(said(guest).locator('small[data-state="bad"]')).toHaveText("没存上，会自动再试", { timeout: 12_000 });
    expect((await stateOf(request, p.code)).people[0].answers).toEqual(on(days, "eve:0"));
  } finally {
    await guest.context().setOffline(false);
  }
  await savedAs(request, p.code, "甲", on(days, "eve:0,4"));
  await expect(said(guest)).toContainText("存好了");
  await guest.reload();
  await expect(guest.locator(".everyone")).toBeVisible();
  await expect(slot(guest, days[4], "eve")).toHaveText("1");
});

test("someone new, offline when they say who they are: what they tapped is kept until it goes through", async ({ browser, request }) => {
  const p = await plan(request, "地铁里填的", { days });
  const guest = await open(browser, p);
  await slot(guest, days[1], "eve").click();
  await guest.context().setOffline(true);
  await done(guest).click();
  await guest.locator(".sheet input").fill("阿May");
  await guest.getByRole("button", { name: "入座" }).click();
  // the sheet that asked says it isn't saved yet, and the button can be pressed again
  await expect(sheet(guest).getByRole("alert")).toHaveText("没存上，会自动再试");
  await expect(sheet(guest).getByRole("button", { name: "入座" })).toBeEnabled();
  await expect(slot(guest, days[1], "eve")).toHaveAttribute("data-mine", "yes");
  await guest.context().setOffline(false);
  await savedAs(request, p.code, "阿May", on(days, "eve:1"));
  // and once it's through, it goes on to the table by itself, as if nothing had happened
  await expect(sheet(guest)).toHaveCount(0);
  await expect(guest.locator(".everyone")).toBeVisible();
});

test("with every WebSocket closed, the ten-second refresh still updates the page", async ({ browser, request }) => {
  const p = await plan(request, "实时通道被挡住", { days, people: { 甲: {}, 乙: {} } });
  const blocked = await phone(browser);
  let sockets = 0;
  await blocked.routeWebSocket(/.*/, (socket) => {
    sockets++;
    void socket.close();
  });
  await blocked.addInitScript(([code, key]) => localStorage.setItem(`when.k.${code}`, key), [p.code, p.keys["甲"]] as const);
  await blocked.goto(p.url);
  await expect(blocked.locator(".everyone")).toBeVisible();
  await expect.poll(() => sockets).toBeGreaterThan(0);
  const other = (await stateOf(request, p.code)).people.find((x) => x.name === "乙")!;
  await request.post(`/when/api/e/${p.code}/me`, { headers: { "x-when-key": p.keys["乙"] }, data: { id: other.id, name: "乙", answers: on(days, "eve:1") } });
  await expect(slot(blocked, days[1], "eve")).toHaveText("1", { timeout: 15_000 });
});
