// Three phones decide where to eat: the host logs in and starts a table, two friends join by link
// without logging in, everyone fills a diet card, votes in both rounds, and one rates the meal.
// Everything is under /eat, as on changle.ca.
import { expect, test, type Browser, type Page } from "@playwright/test";

async function phone(browser: Browser, name: string) {
  const ctx = await browser.newContext({ ...test.info().project.use, baseURL: test.info().project.use.baseURL });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  return { name, ctx, page, errors };
}

async function dietCard(page: Page, allergen?: string, typed: string[] = []) {
  await expect(page.locator(".diet")).toBeVisible();
  if (allergen) {
    // Two questions (Steve, 2026-12-03): what you don't eat, then which of them is a severe allergy.
    await page.locator(`[data-allergen=${allergen}]`).click();
    await expect(page.locator(`[data-allergen=${allergen}]`)).toHaveAttribute("aria-pressed", "true");
    await page.locator(`[data-severe=${allergen}]`).click();
    await expect(page.locator(`[data-severe=${allergen}]`)).toHaveAttribute("aria-pressed", "true");
  }
  for (const item of typed) {
    // A suggestion chip if there is one, otherwise type it in.
    const chip = page.locator(".chip.suggest", { hasText: item });
    if (await chip.count()) await chip.click();
    else {
      await page.getByPlaceholder("比如：香菜、猪肉").fill(item);
      await page.getByRole("button", { name: "加上" }).click();
    }
    await expect(page.locator(`[data-custom="${item}"]`)).toBeVisible();
  }
  await page.locator(".diet .btn.primary").click();
  await expect(page.locator(".people")).toBeVisible();
}

test("one by one shares list votes, skips without voting, and supports accessible controls and gestures", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `swipe-${Date.now()}`, name: "小林" } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  await page.getByRole("button", { name: "开一桌" }).click();
  await dietCard(page);
  await page.getByRole("button", { name: "开始！" }).click();
  await page.getByRole("button", { name: "好了", exact: true }).click();
  const view = page.locator(".cards-view");
  await expect(view.getByRole("button", { name: "列表", exact: true })).toHaveAttribute("aria-pressed", "true");
  const first = await page.locator(".place").first().getAttribute("data-place");
  await view.getByRole("button", { name: "一张一张刷" }).click();
  const deck = page.locator(".swipe-deck");
  await expect(page.locator(".place")).toHaveCount(1);
  await expect(deck.locator(".place")).toHaveAttribute("data-place", first!);
  await deck.getByRole("button", { name: "想去", exact: true }).click();
  await expect(deck.locator(".place")).not.toHaveAttribute("data-place", first!);
  const second = await deck.locator(".place").getAttribute("data-place");
  await view.getByRole("button", { name: "列表", exact: true }).click();
  await expect(page.locator(`[data-place="${first}"] .approve`)).toHaveAttribute("aria-pressed", "true");
  await view.getByRole("button", { name: "一张一张刷" }).click();
  // A right swipe is idempotent when the first card was already ticked from this phone.
  const swipe = async (dx: number, dy: number, cancel = false, fast = false) => {
    const surface = deck.locator(".swipe-card");
    await surface.evaluate((el, { dx, dy, cancel, fast }) => {
      const start = { bubbles: true, pointerId: 11, isPrimary: true, button: 0, clientX: 160, clientY: 200 };
      // Synthetic events don't own a native pointer; allow capture while testing the handlers.
      const capture = el.setPointerCapture;
      el.setPointerCapture = () => {};
      const fire = (type: string, x: number, y: number, time: number) => {
        const e = new PointerEvent(type, { ...start, clientX: x, clientY: y });
        Object.defineProperty(e, "timeStamp", { value: time });
        el.dispatchEvent(e);
      };
      fire("pointerdown", 160, 200, 0);
      fire("pointermove", 160 + dx, 200 + dy, fast ? 20 : 1000);
      fire(cancel ? "pointercancel" : "pointerup", 160 + dx, 200 + dy, fast ? 21 : 1001);
      el.setPointerCapture = capture;
    }, { dx, dy, cancel, fast });
  };
  // Below the threshold settles back, and a cancelled long drag never votes.
  await swipe(35, 0);
  expect(await deck.locator(".swipe-card").evaluate((el) => (el as HTMLElement).style.transform)).toBe("");
  await expect(deck.locator(".place")).toHaveAttribute("data-place", first!);
  await swipe(200, 0, true);
  await expect(deck.locator(".place")).toHaveAttribute("data-place", first!);
  await swipe(150, 0);
  await expect(deck.locator(".place")).toHaveAttribute("data-place", second!);
  // Keyboard Skip does the same as a left swipe and leaves this place unticked.
  await deck.getByRole("button", { name: "跳过", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(deck.locator(".place")).not.toHaveAttribute("data-place", second!);
  await view.getByRole("button", { name: "列表", exact: true }).click();
  await expect(page.locator(`[data-place="${second}"] .approve`)).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(`[data-place="${first}"] .approve`)).toHaveAttribute("aria-pressed", "true");
  await view.getByRole("button", { name: "一张一张刷" }).click();
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(view.getByRole("button", { name: "One by one", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(deck.getByRole("button", { name: "Skip", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "中文", exact: true }).click();
  await view.evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: test.info().outputPath("swipe-deck-390x844.png"), scale: "css" });
  for (const button of await deck.locator(".swipe-actions button").all()) {
    const box = await button.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(48);
    expect(box!.height).toBeGreaterThanOrEqual(48);
  }
  await swipe(-45, 0, false, true); // A quick flick shorter than 30% also advances.
  await expect(deck.locator(".place")).toHaveAttribute("data-place", second!);
  await swipe(0, -150);
  await expect(deck.locator(".place")).not.toHaveAttribute("data-place", second!);
  await expect(deck.getByRole("button", { name: "否决卡已用", exact: true })).toBeDisabled();
  const third = await deck.locator(".place").getAttribute("data-place");
  await swipe(0, -150); // No second veto, and the card stays.
  await expect(deck.locator(".place")).toHaveAttribute("data-place", third!);
  await view.getByRole("button", { name: "列表", exact: true }).click();
  await expect(page.locator(`[data-place="${second}"] .veto`)).toHaveAttribute("aria-pressed", "true");
  await view.getByRole("button", { name: "一张一张刷" }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await swipe(150, 0);
  await expect(deck.locator(".place")).toHaveAttribute("data-place", second!);
  await expect(deck.locator(".swipe-card")).toHaveCSS("transform", "none");
  // Finish the pass with buttons. The final message is announced and focus stays useful.
  while (await deck.getByRole("button", { name: "跳过", exact: true }).count()) {
    await deck.getByRole("button", { name: "跳过", exact: true }).click();
  }
  await expect(deck.getByRole("heading", { name: "刷完了" })).toBeFocused();
  await deck.getByRole("button", { name: "回到列表" }).click();
  await expect(page.locator(`[data-place="${first}"] .approve`)).toHaveAttribute("aria-pressed", "true");
});

test("three phones pick a restaurant", async ({ browser }) => {
  const host = await phone(browser, "host");
  const a = await phone(browser, "a");
  const b = await phone(browser, "b");

  // Starting a table needs Google login; joining doesn't.
  await host.page.goto("/eat/");
  await expect(host.page.getByRole("link", { name: "用 Google 登录" })).toBeVisible();
  const login = await host.page.request.post("/eat/api/test/login", { data: { sub: "host-1", name: "小明" } });
  expect(login.ok()).toBeTruthy();
  await host.page.reload();
  await expect(host.page.getByText("你好，小明")).toBeVisible();
  await expect(host.page.locator(".demo")).toBeVisible();
  await host.page.locator("select").selectOption("Richmond Centre / Aberdeen");
  // What the meal is for: just a meal unless the host says otherwise.
  await expect(host.page.locator("[data-occasion=casual]")).toHaveAttribute("aria-pressed", "true");
  await host.page.locator("[data-occasion=friends]").click();
  await expect(host.page.locator("[data-occasion=friends]")).toHaveAttribute("aria-pressed", "true");
  await host.page.getByRole("button", { name: "开一桌" }).click();
  await expect(host.page).toHaveURL(/\/eat\/r\/\d{4}$/);
  const code = host.page.url().match(/(\d{4})$/)![1];

  // Host's diet card is saved to the account; friends fill theirs in the room.
  await dietCard(host.page);
  for (const p of [a, b]) await p.page.goto(`/eat/r/${code}`);
  await dietCard(a.page, "peanut");
  await dietCard(b.page, undefined, ["香菜", "蘑菇"]);
  await expect(host.page.locator(".people li")).toHaveCount(3);
  // The table's diet summary isn't shown live (a new line would give away whose card it is).
  await expect(host.page.locator(".tablelimits")).toHaveCount(0);
  await expect(a.page.getByText("等房主开始…")).toBeVisible();
  // Everyone sees what the table is for; only the host can change it.
  await expect(a.page.locator(".settings .whenrow span").first()).toHaveText("🍻 场景：朋友聚会");
  await expect(a.page.locator(".change-occasion")).toHaveCount(0);
  await expect(host.page.locator(".change-occasion")).toBeVisible();

  // Round 1 comes before any search. First the way in: by cuisine or by what you feel like eating
  // (Steve, 2026-11-19); then big groups, each opened to pick inside.
  await host.page.getByRole("button", { name: "开始！" }).click();
  for (const p of [host, a, b]) await expect(p.page.getByText("先从哪儿挑？")).toBeVisible();
  await host.page.locator("[data-path=cuisine]").click();
  await expect(host.page.locator(".path-switch [data-path=cuisine]")).toHaveAttribute("aria-pressed", "true");
  await expect(host.page.locator(".moods > *")).toHaveCount(11);
  for (const g of ["chinese", "japanese", "korean", "southeast", "any"]) await expect(host.page.locator(`[data-group=${g}]`)).toBeVisible();
  for (const c of ["indian", "italian", "french", "mexican"]) await expect(host.page.locator(`[data-cuisine=${c}]`)).toBeVisible();
  await host.page.getByRole("button", { name: "日料：细分" }).click();
  await host.page.locator("[data-cuisine=ramen] .pick.like").click(); // 想吃
  await expect(host.page.locator("[data-cuisine=ramen]")).toHaveClass(/like/);
  // The phone's back button closes the group and stays at the table; 日料 is partly picked now.
  await host.page.goBack();
  await expect(host.page).toHaveURL(/\/eat\/r\/\d{4}$/);
  await expect(host.page.locator("[data-group=japanese]")).toHaveClass(/some/);
  // By dish: noodles, and Japanese ramen inside, with its name for there.
  await a.page.locator("[data-path=dish]").click();
  await a.page.getByRole("button", { name: "面：细分" }).click();
  await expect(a.page.locator("[data-cuisine=ramen]")).toContainText("日式拉面");
  await a.page.locator("[data-cuisine=ramen] .pick.like").click();
  await a.page.locator(".back-all").click();
  // Italian is a group of one: tapped twice, 🚫.
  await b.page.locator("[data-path=cuisine]").click();
  await b.page.locator("[data-cuisine=italian] .pick.ban").click(); // 不想
  for (const p of [host, a, b]) await p.page.getByRole("button", { name: "好了" }).click();

  // Round 2: every place, ranked. The top six are full cards, then shorter ones that open.
  for (const p of [host, a, b]) await expect(p.page.locator(".place").first()).toBeVisible();
  await expect(host.page.locator(".place:not(.compact)")).toHaveCount(6);
  await expect(host.page.locator(".place .rank").first()).toHaveText("1");
  await expect(host.page.locator(".place .facts").first()).toContainText("🚗 约");
  // What two people liked comes first, however well rated the rest.
  await expect(host.page.locator(".place h3").first()).toHaveText("示例 · Ramen Hinoki");
  const total = Number((await host.page.getByText(/^共 \d+ 家，都在范围和预算以内$/).textContent())!.match(/\d+/)![0]);
  const more = host.page.getByRole("button", { name: /^再看 \d+ 家$/ });
  for (let i = 0; i < 5 && (await more.count()); i++) await more.click();
  await expect(host.page.locator(".place")).toHaveCount(total);
  // b said no to Italian: Nonna's is still there, further down, saying why.
  const nonna = host.page.locator(".place", { hasText: "Nonna's Pasta" });
  await expect(nonna).toHaveClass(/compact/);
  await expect(nonna.locator(".note")).toHaveText("有人第 1 轮不想吃这类，排在后面。");
  // a's severe peanut allergy: Thai is at the bottom with a warning, not gone.
  await expect(host.page.locator(".place", { hasText: "Bangkok Basil" }).locator(".note.severe")).toContainText("有人对花生严重过敏");
  await expect(host.page.locator(".place").last().locator(".note.severe")).toContainText("有人对花生严重过敏");
  // Friends: a hot pot place for groups, with beer, says it suits (even at the bottom, for the allergy).
  await expect(host.page.locator(".place", { hasText: "小肥羊火锅" }).locator(".reason", { hasText: "适合朋友聚" })).toBeVisible();
  // The short intro says what a place mainly serves when its name does.
  await expect(host.page.locator(".place", { hasText: "台北牛肉面" }).locator(".intro")).toContainText("主打牛肉面");
  // A shorter card opens for the rest: phone, map, ordering in.
  await nonna.getByRole("button", { name: /更多/ }).click();
  await expect(nonna.getByRole("link", { name: "📞 打电话" })).toBeVisible();
  // Ordering in: the fold opens the delivery apps, without our address as the referrer.
  const delivery = nonna.locator(".delivery");
  await delivery.getByText("🛵 点外卖").click();
  await expect(delivery.locator("[data-app=ubereats]")).toHaveAttribute("href", /^https:\/\/www\.ubereats\.com\/search\?q=.+/);
  await expect(delivery.locator("[data-app=doordash]")).toHaveAttribute("href", /^https:\/\/www\.doordash\.com\/en-CA\/search\/store\/.+/);
  await expect(delivery.locator("[data-app=fantuan]")).toHaveText("饭团");
  for (const app of ["ubereats", "doordash", "fantuan", "skip"]) await expect(delivery.locator(`[data-app=${app}]`)).toHaveAttribute("rel", "noopener noreferrer");
  const ramen = host.page.locator(".place", { hasText: "Ramen Hinoki" });
  await expect(ramen).toBeVisible();
  await expect(ramen.locator(".reason", { hasText: "2 人想吃这类" })).toBeVisible();
  for (const p of [host, a, b]) await p.page.locator(".place", { hasText: "Ramen Hinoki" }).locator(".approve").click();
  // b vetoes another card; the veto button on the others then says it's used.
  await b.page.locator(".place").filter({ hasNotText: "Ramen Hinoki" }).first().locator(".veto").click();
  await expect(b.page.locator(".place").filter({ hasNotText: "Ramen Hinoki" }).nth(1).locator(".veto")).toBeDisabled();
  for (const p of [host, a, b]) await p.page.getByRole("button", { name: "好了" }).click();

  // Result.
  for (const p of [host, a, b]) {
    await expect(p.page.getByText("今天就吃这家！")).toBeVisible();
    await expect(p.page.locator(".place h3")).toHaveText("示例 · Ramen Hinoki");
  }
  await expect(a.page.getByText("点菜时记得把过敏和忌口告诉店员。")).toBeVisible();
  await expect(host.page.locator(".tablelimits")).toHaveText("本桌 有人对花生严重过敏 · 有人不吃香菜 · 有人不吃蘑菇");

  // a rates it; the table score shows up for the host.
  await a.page.getByRole("link", { name: "吃完回来评分 ⭐" }).click();
  await expect(a.page.getByText("「示例 · Ramen Hinoki」怎么样？")).toBeVisible();
  await a.page.getByRole("button", { name: "👍" }).click();
  await a.page.getByRole("button", { name: "是" }).click();
  await a.page.getByRole("button", { name: "15 分钟" }).click();
  await a.page.getByRole("button", { name: "提交" }).click();
  await expect(a.page.getByText("谢谢！")).toBeVisible();
  await expect(host.page.getByText("本桌满意度：1/1 人吃到了喜欢的")).toBeVisible();

  // Next visit, the host is asked how it was, and the diet card was remembered.
  await host.page.goto("/eat/");
  await expect(host.page.getByText("上次的「示例 · Ramen Hinoki」好吃吗？")).toBeVisible();
  // Read through the page, as the phone would.
  const me = (await host.page.evaluate(() => fetch("/eat/api/me").then((r) => r.json()))) as { card: unknown };
  expect(me.card).toEqual({ allergies: {}, custom: [], halal: false, vegetarian: false, budget: 0 });

  for (const p of [host, a, b]) expect(p.errors).toEqual([]);
});

test("someone who joins after the start fills in a diet card first, then joins the round", async ({ browser }) => {
  const host = await phone(browser, "host2");
  const late = await phone(browser, "late");
  expect((await host.page.request.post("/eat/api/test/login", { data: { sub: `late-host-${Date.now()}`, name: "阿明" } })).ok()).toBeTruthy();
  await host.page.goto("/eat/");
  await host.page.getByRole("button", { name: "开一桌" }).click();
  await expect(host.page).toHaveURL(/\/eat\/r\/\d{4}$/);
  const code = host.page.url().match(/(\d{4})$/)![1];
  await dietCard(host.page);
  // A signed-in host goes by their Google name instead of "朋友 1".
  await expect(host.page.locator(".people li.mine")).toContainText("阿明");
  await host.page.getByRole("button", { name: "开始！" }).click();
  await expect(host.page.locator(".menu").first()).toBeVisible();

  await late.page.goto(`/eat/r/${code}`);
  await expect(late.page.getByText("这一桌已经开始了，先填一下饮食卡，再一起选")).toBeVisible();
  await late.page.locator(".diet .btn.primary").click();
  await expect(late.page.locator(".menu").first()).toBeVisible();
  for (const p of [host, late]) expect(p.errors).toEqual([]);
});

test("guests can't start a table when login is on; picking alone is gone, its addresses go home", async ({ request }) => {
  const res = await request.post("/eat/api/rooms", { data: { cid: "abcdef0123456789", center: { lat: 49.28, lng: -123.12 }, range: "walk10" } });
  expect(res.status()).toBe(401);
  for (const path of ["/eat/solo", "/eat/rate"]) {
    const old = await request.get(path, { maxRedirects: 0 });
    expect(old.status()).toBe(302);
    expect(old.headers().location).toMatch(/\/eat\/$/);
  }
  // Its rating and its "就它了" are gone too (2026-11-18): only a table can be rated or remembered.
  const login = await request.post("/eat/api/test/login", { data: { sub: `solo-gone-${Date.now()}`, name: "阿杰" } });
  expect(login.ok()).toBeTruthy();
  expect((await request.post("/eat/api/places/demo-1/rate", { data: { overall: "up", liked: true, wait: 0 } })).ok()).toBeFalsy();
  expect((await request.post("/eat/api/me/last", { data: { place: "demo-1", name: "示例 · 金满楼点心" } })).status()).toBe(400);
  expect((await request.post("/eat/api/me/last", { data: { code: "1234", name: "示例 · 金满楼点心" } })).ok()).toBeTruthy();
});

test("the privacy and terms pages are public and linked from the home page", async ({ page, request }) => {
  // Google needs both pages to publish the sign-in screen; they work without JavaScript.
  for (const [path, zh, en] of [
    ["/eat/privacy", "隐私政策", "Privacy"],
    ["/eat/terms", "使用条款", "Terms"],
  ] as const) {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain(`<h1>${zh}</h1>`);
    expect(html).toContain(`<h1>${en}</h1>`);
  }
  await page.goto("/eat/");
  await page.getByRole("link", { name: "隐私政策" }).click();
  await expect(page).toHaveURL(/\/eat\/privacy$/);
  await expect(page.getByRole("heading", { name: "隐私政策" })).toBeVisible();
  await page.getByRole("link", { name: "使用条款 · Terms" }).click();
  await expect(page).toHaveURL(/\/eat\/terms$/);
  await page.getByRole("link", { name: /随便 · Whatever's Fine/ }).click();
  await expect(page).toHaveURL(/\/eat\/$/);
});

test("planning ahead, and what it's for: chosen on the home page, changed in the lobby, used by the list", async ({ browser }) => {
  const me = await phone(browser, "plan");
  const page = me.page;
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `plan-${Date.now()}`, name: "小周" } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  // Picking alone is now "一个人" here, not a page of its own.
  await expect(page.getByText("一个人，不知道吃什么？")).toHaveCount(0);
  await page.locator("[data-occasion=colleagues]").click();
  await page.getByRole("button", { name: "明天午饭" }).click();
  await page.locator("select").selectOption("Richmond Centre / Aberdeen");
  await page.getByRole("button", { name: "开一桌" }).click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  await page.locator(".diet .btn.primary").click();
  const rows = page.locator(".settings .whenrow span");
  await expect(rows).toHaveText(["💼 场景：同事聚餐", "🕒 什么时候吃：明天 12:00"]);
  await page.getByRole("button", { name: "改场景" }).click();
  await page.locator("[data-occasion=date]").click();
  await page.getByRole("button", { name: "好了" }).click();
  await page.getByRole("button", { name: "改时间" }).click();
  await page.getByRole("button", { name: "明天晚饭" }).click();
  await page.getByRole("button", { name: "好了" }).click();
  await expect(rows).toHaveText(["💕 场景：约会", "🕒 什么时候吃：明天 18:30"]);

  // One person: round 1 done, the list for tomorrow's dinner.
  await page.getByRole("button", { name: "开始！" }).click();
  await page.getByRole("button", { name: "好了" }).click();
  await expect(page.locator(".planned")).toHaveText("🕒 明天 18:30，按那时的营业时间排");
  // Each full card says until when it's open then (demo hours: most close at 22:00).
  await expect(page.locator(".place").first()).toContainText("那时营业到");
  // A date: places booked ahead with wine and cocktails say they suit it.
  await expect(page.locator(".reason", { hasText: "适合约会" }).first()).toBeVisible();
  await page.locator(".place").first().locator(".approve").click();
  await page.getByRole("button", { name: "好了" }).click();
  await expect(page.getByRole("heading", { name: /^明天 18:30，就吃这家！$/ })).toBeVisible();
  expect(me.errors).toEqual([]);
});

test("a business dinner: a budget too low for it is pointed out; places plainly not for it go last saying why (Steve, 2026-11-11)", async ({ browser }) => {
  const me = await phone(browser, "biz");
  const page = me.page;
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `biz-${Date.now()}`, name: "小李" } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  await page.locator("[data-occasion=business]").click();
  await page.getByRole("button", { name: "明天晚饭" }).click();
  await page.locator("select").selectOption("Richmond Centre / Aberdeen");
  await page.getByRole("button", { name: "开一桌" }).click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  // A $35 budget on my own diet card: most places for a business dinner cost more.
  await page.locator(".diet").getByRole("button", { name: "$35" }).click();
  await page.locator(".diet .btn.primary").click();
  const hint = page.locator(".budget-low");
  await expect(hint).toContainText("你的饮食卡预算是人均 $35 以内。商务宴请合适的店大多更贵，会被去掉。");
  await hint.getByRole("button", { name: "改预算" }).click();
  await page.locator(".diet").getByRole("button", { name: "不限" }).click();
  await page.locator(".diet .btn.primary").click();
  await expect(hint).toHaveCount(0);

  await page.getByRole("button", { name: "开始！" }).click();
  await page.getByRole("button", { name: "好了" }).click();
  await expect(page.locator(".place").first()).toBeVisible();
  // The top says why it suits; the dessert café, the brunch place and the burger place are last, saying why.
  await expect(page.locator(".place").first().locator(".reason", { hasText: "适合商务宴请" })).toBeVisible();
  const more = page.getByRole("button", { name: /^再看 \d+ 家$/ });
  for (let i = 0; i < 5 && (await more.count()); i++) await more.click();
  const last3 = await page.locator(".place h3").evaluateAll((hs) => hs.slice(-3).map((h) => h.textContent));
  expect(last3.sort()).toEqual(["示例 · Burger Lab", "示例 · Moonlight Dessert Café", "示例 · Sunrise Brunch Co."]);
  await expect(page.locator(".place", { hasText: "Moonlight Dessert Café" }).locator(".note")).toHaveText("不太适合商务宴请：这是甜品面包店，排在后面。");
  expect(me.errors).toEqual([]);
});

test("a place that is two cuisines counts for whoever liked either, and its card says the one they liked first (Steve, 2026-11-13)", async ({ browser }) => {
  const me = await phone(browser, "bbq");
  const page = me.page;
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `bbq-${Date.now()}`, name: "小王" } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  await page.locator("[data-occasion=family]").click();
  await page.locator("select").selectOption("Richmond Centre / Aberdeen");
  await page.getByRole("button", { name: "开一桌" }).click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  await page.locator(".diet .btn.primary").click();
  await page.getByRole("button", { name: "开始！" }).click();
  // Northern Chinese only: 新疆烤串 grills skewers and is from Xinjiang, so it counts, saying so first.
  await page.locator("[data-path=cuisine]").click();
  await page.getByRole("button", { name: "中餐：细分" }).click();
  await page.locator("[data-cuisine=northern] .pick.like").click();
  await page.getByRole("button", { name: "好了" }).click();
  await expect(page.locator(".place").first()).toBeVisible();
  const first2 = await page.locator(".place h3").evaluateAll((hs) => hs.slice(0, 2).map((h) => h.textContent));
  expect(first2.sort()).toEqual(["示例 · 兰州牛肉面", "示例 · 新疆烤串"]);
  await expect(page.locator(".place", { hasText: "新疆烤串" }).locator(".intro")).toContainText("🫓 东北 · 西北菜、中式烧烤 · 串串");
  await expect(page.locator(".place", { hasText: "新疆烤串" }).locator(".reason", { hasText: "有人想吃这类" })).toBeVisible();
  expect(me.errors).toEqual([]);
});

/** WeChat's own browser on an iPhone set to English (WeChat says so in its user agent too). */
const WECHAT = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x18003200) NetType/WIFI Language/en";

test("the phone's language, but Chinese in WeChat; a choice made there stays (Steve, 2026-11-14)", async ({ browser }) => {
  const use = test.info().project.use;
  // A phone set to English: English in its own browser…
  const own = await (await browser.newContext({ ...use, locale: "en-US" })).newPage();
  await own.goto("/eat/");
  await expect(own.locator("html")).toHaveAttribute("lang", "en");
  await expect(own.locator("h1")).toHaveText("Whatever's Fine");
  // …and Chinese in WeChat.
  const wechat = await (await browser.newContext({ ...use, locale: "en-US", userAgent: WECHAT })).newPage();
  await wechat.goto("/eat/");
  await expect(wechat.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(wechat.locator("h1")).toHaveText("随便");
  // The switch still works there, and what was chosen stays.
  await wechat.getByRole("button", { name: "English" }).click();
  await expect(wechat.locator("h1")).toHaveText("Whatever's Fine");
  await wechat.reload();
  await expect(wechat.locator("html")).toHaveAttribute("lang", "en");
});

test("all you can eat on round 1's menu: its places come first, the card says so (Steve, 2026-11-18)", async ({ browser }) => {
  const me = await phone(browser, "ayce");
  const page = me.page;
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `ayce-${Date.now()}`, name: "小王" } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  await page.locator("select").selectOption("Richmond Centre / Aberdeen");
  await page.getByRole("button", { name: "开一桌" }).click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  await page.locator(".diet .btn.primary").click();
  await page.getByRole("button", { name: "开始！" }).click();
  await page.locator("[data-path=dish]").click();
  await expect(page.locator("[data-cuisine=ayce]")).toContainText("自助 · 放题");
  await page.locator("[data-cuisine=ayce] .pick.like").click();
  await page.getByRole("button", { name: "好了" }).click();
  await expect(page.locator(".place h3").first()).toHaveText("示例 · Gogi House Korean BBQ");
  await expect(page.locator(".place").first().locator(".intro")).toContainText("🍽️ 自助 · 放题、韩国烤肉");
  expect(me.errors).toEqual([]);
});

test("demo restaurants come in the host's language, and the made-up list doesn't say it's from Google", async ({ browser }) => {
  const host = await (await browser.newContext({ ...test.info().project.use, locale: "en-US" })).newPage();
  expect((await host.request.post("/eat/api/test/login", { data: { sub: `demo-en-${Date.now()}`, name: "Sam" } })).ok()).toBeTruthy();
  await host.goto("/eat/");
  await host.locator("select").selectOption("Richmond Centre / Aberdeen");
  await host.getByRole("button", { name: "Start a table" }).click();
  await expect(host).toHaveURL(/\/eat\/r\/\d{4}$/);
  await host.locator(".diet .btn.primary").click();
  await host.getByRole("button", { name: "Let's go!" }).click();
  await host.locator("[data-path=cuisine]").click();
  await host.getByRole("button", { name: "Chinese: more" }).click();
  await host.locator("[data-cuisine=cantonese] .pick.like").click();
  await host.getByRole("button", { name: "Done", exact: true }).click();
  await expect(host.locator(".place h3").first()).toHaveText("Demo · Golden Bowl Dim Sum");
  // Cards start folded (Steve, 2026-12-02): "More" opens Google's words, hours, call and map.
  const golden = host.locator(".place", { hasText: "Golden Bowl Dim Sum" });
  await expect(golden.locator(".about")).toHaveCount(0);
  await golden.getByRole("button", { name: "More" }).click();
  await expect(golden.locator(".about")).toHaveText("Demo: dim sum from carts, full early at weekends");
  await expect(host.locator(".demo")).toBeVisible();
  await expect(host.locator(".google")).toHaveCount(0);
});

test("round 1: 想吃 answers for a whole group, its name opens it and the choices inside stay; both ways show the same picks (Steve, 2026-11-19; answers you can see, 2026-12-03)", async ({ browser }) => {
  const me = await phone(browser, "groups");
  const page = me.page;
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `groups-${Date.now()}`, name: "小王" } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  await page.locator("select").selectOption("Richmond Centre / Aberdeen");
  await page.getByRole("button", { name: "开一桌" }).click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  await page.locator(".diet .btn.primary").click();
  await page.getByRole("button", { name: "开始！" }).click();
  await page.locator("[data-path=cuisine]").click();
  const chinese = page.locator("[data-group=chinese]");
  await chinese.locator(".pick.like").click();
  await expect(chinese).toHaveClass(/like/);
  await expect(chinese.locator(".pick.like")).toHaveAttribute("aria-pressed", "true");
  await expect(chinese.locator(".mood-main")).toHaveAttribute("aria-label", "中餐：细分（都想吃）");
  await page.getByRole("button", { name: "中餐：细分" }).click();
  for (const c of ["cantonese", "sichuan", "hotpot", "northern", "chinese"]) await expect(page.locator(`[data-cuisine=${c}]`)).toHaveClass(/like/);
  await page.locator("[data-cuisine=hotpot] .pick.ban").click(); // 想吃 → 不想
  await expect(page.locator("[data-cuisine=hotpot] .pick.like")).toHaveAttribute("aria-pressed", "false");
  await page.locator(".back-all").click();
  await expect(chinese).toHaveClass(/some/);
  await expect(chinese.locator(".mood-main")).toHaveAttribute("aria-label", "中餐：细分（想吃 9 个，不想 1 个）");
  await chinese.locator(".mood-main").click(); // the name opens it, and the choice inside stays
  await expect(page.locator("[data-cuisine=hotpot]")).toHaveClass(/ban/);
  await page.locator(".back-all").click();
  // By dish, the same picks: hot pot is a group of one there.
  await page.locator(".path-switch [data-path=dish]").click();
  await expect(page.locator("[data-cuisine=hotpot]")).toHaveClass(/ban/);
  await expect(page.locator("[data-group=dimsum]")).toHaveClass(/like/); // all Chinese inside
  await expect(page.locator("[data-group=stirfry]")).toHaveClass(/some/); // Thai and Korean aren't
  await page.getByRole("button", { name: "好了" }).click();
  await expect(page.locator(".place").first()).toBeVisible();
  await expect(page.locator(".place").first().locator(".reason", { hasText: "有人想吃这类" })).toBeVisible();
  expect(me.errors).toEqual([]);
});

test("round 1: closing a group, by its button or the phone's back button, keeps the way chosen and the table's connection", async ({ browser }) => {
  const me = await phone(browser, "back");
  const page = me.page;
  let sockets = 0;
  page.on("websocket", () => sockets++);
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `back-${Date.now()}`, name: "小王" } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  await page.locator("select").selectOption("Richmond Centre / Aberdeen");
  await page.getByRole("button", { name: "开一桌" }).click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  await page.locator(".diet .btn.primary").click();
  await page.getByRole("button", { name: "开始！" }).click();
  await page.locator("[data-path=dish]").first().click();
  await page.getByRole("button", { name: "面：细分" }).click();
  await page.locator("[data-cuisine=ramen] .pick.like").click();
  await page.locator(".back-all").click();
  await expect(page.locator(".path-switch [data-path=dish]")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "面：细分" }).click();
  await expect.poll(() => page.evaluate(() => history.state?.suibianSheet)).toBe(true);
  await page.goBack();
  await expect(page.locator(".path-switch [data-path=dish]")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-group=noodles]")).toHaveClass(/some/);
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  expect(sockets).toBe(1);
  expect(me.errors).toEqual([]);
});

test("no countdown in either round; round 2 sorts nearest first on this phone; the result goes back to the cards (Steve, 2026-11-25)", async ({ browser }) => {
  const me = await phone(browser, "sortback");
  const page = me.page;
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `sortback-${Date.now()}`, name: "小王" } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  await page.locator("select").selectOption("Richmond Centre / Aberdeen");
  await page.getByRole("button", { name: "开一桌" }).click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  await page.locator(".diet .btn.primary").click();
  await page.getByRole("button", { name: "开始！" }).click();
  await expect(page.locator("[data-path=cuisine]").first()).toBeVisible();
  await expect(page.getByRole("timer")).toHaveCount(0);
  await page.getByRole("button", { name: "好了" }).click();
  await expect(page.locator(".place").first()).toBeVisible();
  await expect(page.getByRole("timer")).toHaveCount(0);
  // Best match first, with rank numbers; nearest first, by distance and without them.
  await expect(page.locator("[data-sort=best]")).toHaveAttribute("aria-pressed", "true");
  const best = await page.locator(".place").evaluateAll((els) => els.map((e) => e.getAttribute("data-id")));
  await page.getByRole("button", { name: "距离最近" }).click();
  const meters = await page.locator(".place").evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-meters"))));
  expect(meters).toEqual([...meters].sort((a, b) => a - b));
  await expect(page.locator(".place .rank")).toHaveCount(0);
  await page.getByRole("button", { name: "最相关" }).click();
  expect(await page.locator(".place").evaluateAll((els) => els.map((e) => e.getAttribute("data-id")))).toEqual(best);
  // The host searches again with another range: the list comes back, the range line says so.
  const was = await page.locator(".range-now").innerText();
  await page.getByRole("button", { name: "换范围重新搜" }).click();
  await expect(page.getByText("这一桌还能搜 3 次")).toBeVisible();
  await expect(page.getByRole("button", { name: "按这个范围重新搜" })).toBeDisabled();
  await page.getByRole("button", { name: /开车/ }).click();
  await page.getByRole("button", { name: "按这个范围重新搜" }).click();
  await expect(page.locator(".range-now")).toContainText("开车");
  expect(await page.locator(".range-now").innerText()).not.toEqual(was);
  await expect(page.locator(".place").first()).toBeVisible();
  // Pick one, then go back from the result and pick again.
  const first = await page.locator(".place").first().getAttribute("data-id");
  await page.locator(".place").first().locator(".approve").click();
  await page.getByRole("button", { name: "好了" }).click();
  await expect(page.getByText("今天就吃这家！")).toBeVisible();
  await page.getByRole("button", { name: "‹ 回到上一步，重新选" }).click();
  await expect(page.locator(".place").first()).toBeVisible();
  await expect(page.locator(`.place[data-id="${first}"] .approve`)).toHaveAttribute("aria-pressed", "false");
  await page.locator(".place").nth(1).locator(".approve").click();
  await page.getByRole("button", { name: "好了" }).click();
  await expect(page.getByText("今天就吃这家！")).toBeVisible();
  expect(me.errors).toEqual([]);
});

test("the top bar's back is the step before, for the whole table: round 2 → round 1 with the picks kept, round 1 → the lobby (Steve, 2026-11-26)", async ({ browser }) => {
  const me = await phone(browser, "stepback");
  const friend = await phone(browser, "friend");
  const page = me.page;
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `stepback-${Date.now()}`, name: "小王" } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  await page.locator("select").selectOption("Burnaby Metrotown");
  await page.getByRole("button", { name: "开一桌" }).click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  const room = page.url();
  await page.locator(".diet .btn.primary").click();
  await friend.page.goto(room);
  await friend.page.locator(".diet .btn.primary").click();
  // A friend changing their diet card when the host starts keeps the card on screen until it's saved.
  await friend.page.getByRole("button", { name: "改饮食卡" }).click();
  await expect(friend.page.locator(".diet")).toBeVisible();
  await page.getByRole("button", { name: "开始！" }).click();
  await page.locator("[data-path=cuisine]").click();
  await expect(friend.page.locator(".diet")).toBeVisible();
  await friend.page.locator(".diet .btn.primary").click();
  await expect(friend.page.locator("[data-path=cuisine]")).toBeVisible();
  // With a group open, back closes it first; the table stays in round 1.
  await page.getByRole("button", { name: "中餐：细分" }).click();
  await expect(page.locator("[data-cuisine=sichuan]")).toBeVisible();
  await page.getByRole("button", { name: "上一步", exact: true }).click();
  await expect(page.locator("[data-group=chinese]")).toBeVisible();
  await page.locator("[data-group=chinese] .pick.like").click();
  await page.getByRole("button", { name: "好了" }).click();
  // Only the host takes the table back: a friend's tap says so and stays.
  await friend.page.getByRole("button", { name: "上一步", exact: true }).click();
  await expect(friend.page.getByText("要房主点上一步，大家一起回去")).toBeVisible();
  await friend.page.getByRole("button", { name: "好了" }).click();
  await expect(page.locator(".place").first()).toBeVisible();
  // Round 2 → round 1, for both phones; the host's picks are still there, the address is the same.
  await page.getByRole("button", { name: "上一步", exact: true }).click();
  await expect(page.locator("[data-group=chinese]")).toHaveClass(/like/);
  await expect(page).toHaveURL(room);
  await expect(friend.page.locator("[data-path=cuisine]")).toBeVisible();
  // Round 1 → the lobby; there, back leaves for the home page.
  await page.getByRole("button", { name: "上一步", exact: true }).click();
  await expect(page.getByRole("button", { name: "开始！" })).toBeVisible();
  await expect(friend.page.locator("[data-path=cuisine]")).toHaveCount(0);
  await page.getByRole("link", { name: "回首页" }).click();
  await expect(page).toHaveURL(/\/eat\/$/);
  expect([...me.errors, ...friend.errors]).toEqual([]);
});

test("a table that eats twice: the second meal can be rated on the same phone", async ({ browser }) => {
  const me = await phone(browser, "twice");
  const page = me.page;
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `twice-${Date.now()}`, name: "小王" } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  await page.getByRole("button", { name: "开一桌" }).click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  const room = page.url();
  await page.locator(".diet .btn.primary").click();
  const eat = async (nth: number) => {
    await page.getByRole("button", { name: "开始！" }).click();
    await page.getByRole("button", { name: "好了" }).click();
    await page.locator(".place").nth(nth).locator(".approve").click();
    await page.getByRole("button", { name: "好了" }).click();
    await expect(page.getByText("今天就吃这家！")).toBeVisible();
    const name = await page.locator(".winner-card h3").first().innerText();
    await page.getByRole("link", { name: "吃完回来评分 ⭐" }).click();
    await expect(page.getByText(/怎么样？/)).toBeVisible();
    await page.getByRole("button", { name: "👍" }).click();
    await page.getByRole("button", { name: "是" }).click();
    await page.getByRole("button", { name: "15 分钟" }).click();
    await page.getByRole("button", { name: "提交" }).click();
    await expect(page.getByText("谢谢！")).toBeVisible();
    return name;
  };
  const first = await eat(0);
  await page.goto(room);
  await page.getByRole("button", { name: "重新来一轮" }).click();
  const second = await eat(1);
  expect(second).not.toEqual(first);
  expect(me.errors).toEqual([]);
});

test("round 2: 换一批 brings the next places to the top, the votes kept; everyone ticking the same place is a match anyone can take (Steve, 2026-11-26)", async ({ browser }) => {
  const me = await phone(browser, "match");
  const friend = await phone(browser, "friend");
  const page = me.page;
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `match-${Date.now()}`, name: "小王" } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  await page.getByRole("button", { name: "开一桌" }).click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  const room = page.url();
  await page.locator(".diet .btn.primary").click();
  await friend.page.goto(room);
  await friend.page.locator(".diet .btn.primary").click();
  await page.getByRole("button", { name: "开始！" }).click();
  await page.getByRole("button", { name: "好了" }).click();
  await friend.page.getByRole("button", { name: "好了" }).click();
  await expect(page.locator(".place").first()).toBeVisible();
  // The host ticks the first place, then asks for the next ones (only the host can).
  const card = (p: typeof page, name: string) => p.locator(".place").filter({ has: p.getByRole("heading", { name, exact: true }) });
  const first = await page.locator(".place h3").first().innerText();
  await page.locator(".place").first().locator(".approve").click();
  await expect(friend.page.locator(".place").first()).toBeVisible();
  await expect(friend.page.getByRole("button", { name: "这几家都不想去？换一批" })).toHaveCount(0);
  await page.getByRole("button", { name: "这几家都不想去？换一批" }).click();
  await expect(page.locator(".place h3").first()).not.toHaveText(first);
  await expect(card(page, first).locator(".approve")).toHaveAttribute("aria-pressed", "true");
  // Both tick the new first place: a match on both phones, and the friend takes it.
  const top = await page.locator(".place h3").first().innerText();
  await expect(friend.page.locator(".place h3").first()).toHaveText(top);
  await page.locator(".place").first().locator(".approve").click();
  await friend.page.locator(".place").first().locator(".approve").click();
  await expect(page.getByText(`大家都想去「${top}」！`)).toBeVisible();
  await expect(friend.page.getByText(`大家都想去「${top}」！`)).toBeVisible();
  await expect(card(page, top)).toContainText("全员都想去");
  await friend.page.getByRole("button", { name: "就吃这家" }).click();
  await expect(page.getByText("今天就吃这家！")).toBeVisible();
  await expect(page.locator(".winner-card h3")).toHaveText(top);
  expect([...me.errors, ...friend.errors]).toEqual([]);
});

test("round 2 shows how many want each place, and who's leading; 好了 can be taken back in both rounds (Steve, 2026-12-02)", async ({ browser }) => {
  const me = await phone(browser, "heat");
  const b = await phone(browser, "heat-b");
  const c = await phone(browser, "heat-c");
  const page = me.page;
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `heat-${Date.now()}`, name: "小王" } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  await page.getByRole("button", { name: "开一桌" }).click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  const room = page.url();
  await page.locator(".diet .btn.primary").click();
  for (const p of [b.page, c.page]) {
    await p.goto(room);
    await p.locator(".diet .btn.primary").click();
  }
  await expect(page.locator(".member")).toHaveCount(3);
  await page.getByRole("button", { name: "开始！" }).click();
  // Round 1: done, then changed back.
  await page.getByRole("button", { name: "好了" }).click();
  await page.getByRole("button", { name: "改一下" }).click();
  await expect(page.getByRole("button", { name: "好了" })).toBeEnabled();
  for (const p of [page, b.page, c.page]) await p.getByRole("button", { name: "好了" }).click();
  await expect(page.locator(".place").first()).toBeVisible();
  const first = page.locator(".place").first();
  const name = await first.locator("h3").innerText();
  // One friend ticks the first place: the others see one person wants it.
  await b.page.locator(".place").first().locator(".approve").click();
  await expect(first.locator(".heat")).toHaveText("🔥 1 人想去");
  // A second friend too: two want it, and it leads.
  await c.page.locator(".place").first().locator(".approve").click();
  await expect(first.locator(".heat")).toHaveText("🔥 2 人想去");
  await expect(page.locator(".leading")).toContainText(name);
  await expect(page.locator(".leading")).toContainText("×2");
  // Round 2: done, then changed back.
  await page.getByRole("button", { name: "好了" }).click();
  await page.getByRole("button", { name: "改一下" }).click();
  await expect(page.getByRole("button", { name: "好了" })).toBeVisible();
  expect([...me.errors, ...b.errors, ...c.errors]).toEqual([]);
});

test("round 2's radar: the places around the start, a dot's place above it, and its card under it to vote on (Steve, 2026-12-02)", async ({ browser }) => {
  const me = await phone(browser, "radar");
  const page = me.page;
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `radar-${Date.now()}`, name: "小王" } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  await page.getByRole("button", { name: "开一桌" }).click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  await page.locator(".diet .btn.primary").click();
  await page.getByRole("button", { name: "开始！" }).click();
  await page.getByRole("button", { name: "好了" }).click();
  await expect(page.locator(".place").first()).toBeVisible();
  const names = await page.locator(".place h3").allInnerTexts();
  await page.getByRole("button", { name: "雷达" }).click();
  await expect(page.locator(".radar svg")).toBeVisible();
  await expect(page.locator(".blip.top")).toHaveCount(6);
  await expect(page.locator(".radar-picked")).toContainText(names[0]);
  // A tap picks the nearest dot (a tap at dot 3's middle, wherever the page has scrolled); so does a key on a focused one.
  const three = page.locator(".blip.top", { has: page.locator("text", { hasText: /^3$/ }) });
  await three.locator(".blip-dot").evaluate((dot) => {
    const r = dot.getBoundingClientRect();
    dot.closest("svg")!.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }));
  }, undefined, { timeout: 10_000 });
  await expect(page.locator(".radar-picked")).toContainText(names[2]);
  await page.locator(".blip.top", { has: page.locator("text", { hasText: /^2$/ }) }).focus({ timeout: 10_000 });
  await page.keyboard.press("Enter");
  await expect(page.locator(".radar-picked")).toContainText(names[1]);
  await three.focus({ timeout: 10_000 });
  await page.keyboard.press("Enter");
  // Vote from the card under the radar: the dot gets its check. The folded card ends the page, by the
  // dock, and the emulated phone's toolbar moves both while Playwright scrolls: the click goes straight in.
  await page.locator(".radar-view .place .approve").dispatchEvent("click", undefined, { timeout: 10_000 });
  await expect(page.locator(".blip.selected .blip-mine")).toHaveCount(1);
  await page.locator(".radar-picked").click({ timeout: 10_000 });
  await expect(page.locator(".radar-view .place h3")).toBeInViewport();
  expect(me.errors).toEqual([]);
});

test("the result's poster: made on the phone, to save or send, the words still there (Steve, 2026-12-02)", async ({ browser }) => {
  const me = await phone(browser, "poster");
  const page = me.page;
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `poster-${Date.now()}`, name: "小王" } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  await page.getByRole("button", { name: "开一桌" }).click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  await page.locator(".diet .btn.primary").click();
  await page.getByRole("button", { name: "开始！" }).click();
  await page.getByRole("button", { name: "好了" }).click();
  await page.locator(".place").first().locator(".approve").click();
  await page.getByRole("button", { name: "好了" }).click();
  await expect(page.getByText("今天就吃这家！")).toBeVisible();
  await page.getByRole("button", { name: "发到群里" }).click();
  const img = page.locator(".poster-sheet img.poster-img");
  await expect(img).toBeVisible();
  expect(await img.getAttribute("src")).toMatch(/^data:image\/png;base64,/);
  const size = await img.evaluate((el: HTMLImageElement) => [el.naturalWidth, el.naturalHeight]);
  expect(size).toEqual([1080, 1440]);
  await expect(page.getByRole("link", { name: "保存图片" })).toHaveAttribute("download", /^suibian-\d{4}\.png$/);
  await page.screenshot({ path: test.info().outputPath("poster-sheet.png") });
  // The phone's back button closes it, and the page stays where it was.
  await page.goBack();
  await expect(page.locator(".poster-sheet")).toHaveCount(0);
  await expect(page.getByText("今天就吃这家！")).toBeVisible();
  expect(me.errors).toEqual([]);
});

test("对决 for two: the best places face off; the same pick goes through, a split goes to whose turn it is; the final's winner is the result (Steve, 2026-12-02)", async ({ browser }) => {
  const me = await phone(browser, "duel");
  const friend = await phone(browser, "duel-friend");
  const page = me.page;
  expect((await page.request.post("/eat/api/test/login", { data: { sub: `duel-${Date.now()}`, name: "小王" } })).ok()).toBeTruthy();
  await page.goto("/eat/");
  await page.getByRole("button", { name: "开一桌" }).click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  const room = page.url();
  await page.locator(".diet .btn.primary").click();
  await friend.page.goto(room);
  await friend.page.locator(".diet .btn.primary").click();
  await page.getByRole("button", { name: "开始！" }).click();
  await page.getByRole("button", { name: "好了" }).click();
  await friend.page.getByRole("button", { name: "好了" }).click();
  await expect(page.locator(".duel-offer")).toBeVisible();
  await expect(friend.page.locator(".duel-offer")).toContainText("等房主开打");
  await page.getByRole("button", { name: "开打" }).click();
  for (const p of [page, friend.page]) {
    await expect(p.locator(".duel-stage")).toHaveText("八强 · 第 1/4 场");
    await expect(p.locator(".duel-card")).toHaveCount(2);
  }
  // The same pick goes through.
  const left = await page.locator(".duel-card.side-a .duel-name").innerText();
  await page.locator(".duel-card.side-a").click();
  await expect(page.locator(".duel-card.side-a")).toHaveAttribute("aria-pressed", "true");
  await friend.page.locator(".duel-card.side-a").click();
  await expect(page.locator(".duel-last")).toHaveText(`✅ 都选了「${left}」，晋级`);
  await expect(page.locator(".duel-stage")).toHaveText("八强 · 第 2/4 场");
  // A split: whose turn it is decides.
  await page.locator(".duel-card.side-a").click();
  await friend.page.locator(".duel-card.side-b").click();
  await expect(page.locator(".duel-last")).toContainText("⚖️ 意见不一，这次听");
  await expect(page.locator(".duel-stage")).toHaveText("八强 · 第 3/4 场");
  await expect(page.locator(".duel-pair.leaving")).toHaveCount(0);
  await page.waitForTimeout(600);
  await page.screenshot({ path: test.info().outputPath("duel.png") });
  // The host moves the rest along; the final's winner is the result.
  for (let n = 0; n < 5; n++) {
    await page.getByRole("button", { name: "不等了，下一步" }).click();
    if (n < 4) await expect(page.locator(".duel-dot.won")).toHaveCount(n + 3);
  }
  await expect(page.getByText("今天就吃这家！")).toBeVisible();
  await expect(friend.page.getByText("今天就吃这家！")).toBeVisible();
  expect([...me.errors, ...friend.errors]).toEqual([]);
});

test("one line fills in the home page, and its foods start round 1", async ({ browser, request }) => {
  // Without a Claude key the server says it's off, but the box works locally.
  const off = await request.post("/eat/api/intent", { data: { text: "周六晚上火锅" } });
  expect(off.status()).toBe(503);
  expect(await off.json()).toEqual({ error: "off" });

  const me = await phone(browser, "say");
  const page = me.page;
  await page.request.post("/eat/api/test/login", { data: { sub: "say-1", name: "小李" } });
  let localRequests = 0;
  page.on("request", (r) => { if (r.url().endsWith("/eat/api/intent")) localRequests++; });
  await page.goto("/eat/");
  const line = page.getByRole("textbox", { name: "一句话开桌" });
  await expect(line).toBeVisible();
  await line.fill("明天中午和同事吃火锅");
  await page.getByRole("button", { name: "帮我填" }).click();
  await expect(page.locator(".say-got li")).toHaveText(["同事聚餐", "明天 12:00", "火锅"]);
  await expect(page.locator("[data-occasion=colleagues]")).toHaveAttribute("aria-pressed", "true");
  expect(localRequests).toBe(0);

  // With one (stood in for here: no key in tests), the line comes back as choices.
  await page.route("**/eat/api/me", async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...(await res.json()), ai: true } });
  });
  let asked = "";
  await page.route("**/eat/api/intent", async (route) => {
    asked = (route.request().postDataJSON() as { text: string }).text;
    await route.fulfill({ json: { intent: { occasion: "friends", day: 1, minutes: 19 * 60, hood: "Richmond Centre / Aberdeen", range: "drive10", likes: ["hotpot"] } } });
  });
  await page.goto("/eat/");
  await line.fill("明天晚上七点和朋友去列治文吃火锅，开车十分钟内");
  await page.getByRole("button", { name: "帮我填" }).click();
  expect(asked).toBe("明天晚上七点和朋友去列治文吃火锅，开车十分钟内");
  await expect(page.locator(".say-got li")).toHaveText(["朋友聚会", "明天 19:00", "列治文 Richmond Centre / 时代坊", "开车 10 分钟", "火锅"]);
  await expect(page.locator("[data-occasion=friends]")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-say=where] select")).toHaveValue("Richmond Centre / Aberdeen");
  await expect(page.getByRole("button", { name: "开车 10 分钟" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "开一桌" }).click();
  await expect(page).toHaveURL(/\/eat\/r\/\d{4}$/);
  await page.locator(".diet .btn.primary").click();
  await expect(page.locator(".settings .whenrow span")).toHaveText(["🍻 场景：朋友聚会", "🕒 什么时候吃：明天 19:00"]);
  // Round 1 opens on the cuisines with hot pot already liked.
  await page.getByRole("button", { name: "开始！" }).click();
  await expect(page.locator("[data-group=chinese]")).toHaveClass(/some/);
  expect(me.errors).toEqual([]);
});

test("one line falls back locally when the AI answer is unavailable", async ({ browser }) => {
  const me = await phone(browser, "say-fallback");
  const page = me.page;
  await page.request.post("/eat/api/test/login", { data: { sub: "say-fallback", name: "小陈" } });
  await page.route("**/eat/api/me", async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...(await res.json()), ai: true } });
  });
  await page.goto("/eat/");
  const line = page.getByRole("textbox", { name: "一句话开桌" });
  for (const status of [503, 429, 502, 0, 200]) {
    await page.route("**/eat/api/intent", async (route) => {
      if (status === 0) await route.abort();
      else await route.fulfill({ status, json: status === 200 ? { intent: "not an intent" } : { error: "quota" } });
    });
    await line.fill("明天中午和同事吃火锅");
    await page.getByRole("button", { name: "帮我填" }).click();
    await expect(page.getByRole("button", { name: "帮我填" })).toBeEnabled();
    await expect(page.locator(".say-got li")).toHaveText(["同事聚餐", "明天 12:00", "火锅"]);
    await expect(page.getByText("今天问得太多了，明天再来")).toHaveCount(0);
    await page.unroute("**/eat/api/intent");
  }
  await page.route("**/eat/api/intent", (route) => route.fulfill({ status: 429, json: { error: "quota" } }));
  await line.fill("嗯");
  await page.getByRole("button", { name: "帮我填" }).click();
  await expect(page.getByText("今天问得太多了，明天再来")).toBeVisible();
  await page.unroute("**/eat/api/intent");
  // A valid empty intent remains the AI's answer even when local rules know a word.
  await page.route("**/eat/api/intent", (route) => route.fulfill({ json: { intent: {} } }));
  await line.fill("火锅");
  await page.getByRole("button", { name: "帮我填" }).click();
  await expect(page.locator(".say-got li")).toHaveCount(0);
  await expect(page.getByText("没找到能填的。说说时间、地方或想吃什么")).toBeVisible();
  expect(me.errors).toEqual([]);
});
