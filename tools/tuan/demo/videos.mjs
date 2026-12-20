// The three demo videos, phone-upright, 1080x1920 at 30 fps: 开团三步 (A), 卖出第一单 (C), 收款对账 (B),
// filmed in that order on one made-up shop (阿梅家的饺子) in a database of their own: A opens its
// group buy, C gets its first order, B checks its payments. `npm run demo` (README.md).
import { spawn } from "node:child_process";
import fs from "node:fs";
import { api, BASE, bgLayer, brandHtml, captionLayer, cardLayer, cardScene, closePainter, concat, DIR, Film, LANG, maskLayer, OUT, PORT, say, SESSION, soundTrack, withSound } from "./film.mjs";

/** What the made-up shop, its goods and its buyers say, in the videos' language (the app's own words come from its i18n files: `say`). */
const D = {
  zh: {
    shop: "阿梅家的饺子",
    about: "手工包的饺子，每周开一团，周六本拿比自提。",
    contact: "微信 amei-jiaozi",
    pay: "e-Transfer: amei@example.com\n备注里写订单号",
    tagline: "手工水饺 · 周六本拿比自提",
    title: "手工水饺团 · 周六自提",
    goods: ["猪肉白菜水饺（50 只）", "韭菜鸡蛋水饺（50 只）", "手抓葱油饼（5 张）"],
    point: ["本拿比 Metrotown", "下单后私信具体地址", "周六 2–5pm"],
    buyer: "小林",
    buyers: { leo: "Leo Chen", wang: "王阿姨", cindy: "Cindy Wu", chen: "陈先生", zhou: "周周" },
    thanks: (code) => `${code} 谢谢`,
    order: (code) => `订单 ${code}`,
    dumplings: (code) => `${code} 饺子`,
    files: ["开团三步", "卖出第一单", "收款对账"],
    end: ["温哥华小店的团购工具", "Group buys for Vancouver's small shops"],
  },
  en: {
    shop: "Amei's Dumplings",
    about: "Handmade dumplings, one group buy a week, Saturday pickup in Burnaby.",
    contact: "WeChat amei-jiaozi",
    pay: "e-Transfer: amei@example.com\nPut your order number in the message",
    tagline: "Handmade dumplings · Saturday pickup in Burnaby",
    title: "Handmade dumplings, Saturday pickup",
    goods: ["Pork & napa cabbage dumplings (50)", "Chive & egg dumplings (50)", "Flaky scallion pancakes (5)"],
    point: ["Metrotown, Burnaby", "Exact address sent after you order", "Sat 2 to 5pm"],
    buyer: "Lin",
    buyers: { leo: "Leo Chen", wang: "Wendy Wang", cindy: "Cindy Wu", chen: "David Chen", zhou: "Joy Zhou" },
    thanks: (code) => `${code} thanks!`,
    order: (code) => `order ${code}`,
    dumplings: (code) => `${code} dumplings`,
    files: ["open-a-group-buy", "first-sale", "match-payments"],
    end: ["Group buys for Vancouver's small shops", ""],
  },
}[LANG];
const SHOP = { slug: "amei", name: D.shop };
const MERCHANT = LANG === "zh" ? SESSION.amei : SESSION.ameiEn;

/** The demo server: this tool as `npm run dev:alone` runs it, with the demo's rooms stand-in and an empty database. */
async function serve() {
  fs.rmSync(`${DIR}/.state`, { recursive: true, force: true });
  // (wrangler itself, not through npx: stopping npx would leave the server running)
  const server = spawn(new URL("../node_modules/.bin/wrangler", import.meta.url).pathname, ["dev", "-c", "wrangler.jsonc", "-c", "demo/rooms/wrangler.jsonc", "--port", String(PORT), "--ip", "127.0.0.1", "--persist-to", "demo/.state"], {
    cwd: new URL("..", import.meta.url).pathname,
    env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
    stdio: ["ignore", "ignore", "inherit"],
  });
  for (let i = 0; i < 120; i++) {
    if ((await fetch(`${BASE}/tuan/`).catch(() => null))?.ok) return server;
    await new Promise((done) => setTimeout(done, 1000));
  }
  server.kill();
  throw new Error("the demo server didn't start");
}

/** The shop, as the owner lets it in and its merchant dresses it. */
async function seedShop() {
  await api("POST", "/admin/shops", { slug: SHOP.slug, name: SHOP.name, about: D.about, contact: D.contact, pay: D.pay, members: ["amei@example.com"] }, SESSION.owner);
  const mine = await api("GET", `/my/shops/${SHOP.slug}`, null, MERCHANT);
  await api("POST", `/my/shops/${SHOP.slug}`, { ...mine.shop, kind: "kitchen", tagline: D.tagline, look: { ...mine.shop.look, color: "amber" } }, MERCHANT);
}

const PHOTOS = `${DIR}/photos`;
const field = (page, name) => page.locator(`[name="${name}"]`);
const sheetDone = (page) => page.locator(".sheet").getByRole("button", { name: say("editDone") });
const dock = (page, name) => page.locator(".dock").getByRole("button", { name });

/** A title card: in Chinese, the title large, a line, the English under it; in English, the English title and line. */
const titleCard = (name, big, lead, en, enLead) =>
  cardLayer(
    name,
    LANG === "zh"
      ? `${brandHtml}<div class="big zh">${big}</div><div class="lead zh">${lead}</div><div class="en">${en}</div><div class="foot">changle.ca/tuan</div>`
      : `${brandHtml}<div class="big-en">${en}</div><div class="lead">${enLead}</div><div class="foot">changle.ca/tuan</div>`,
  );
const endCard = () => cardLayer("end", `${brandHtml}<div class="lead${LANG === "zh" ? " zh" : ""}" style="margin-top:70px">${D.end[0]}</div>${D.end[1] ? `<div class="en">${D.end[1]}</div>` : ""}<div class="pill">changle.ca/tuan</div>`);

// ---------- A: 开团三步 ----------
export async function filmA() {
  const caps = {
    goods: await captionLayer("a1", { n: "1", zh: "写上团名和商品", en: "Name it, add your goods" }),
    when: await captionLayer("a2", { n: "2", zh: "定好截单和取货", en: "When it closes, where to pick up" }),
    send: await captionLayer("a3", { n: "3", zh: "看一眼，开始接单", en: "One look, and take orders" }),
    out: await captionLayer("a4", { zh: "开团了！发到群里", en: "It's up! Send it to your groups" }),
  };
  const title = await titleCard("a", "开团三步", "写商品 · 定时间 · 发出去", "A group buy in three steps", "Goods, a time, and it's out");
  const end = await endCard();
  await closePainter();

  const film = new Film("A");
  await film.launch();
  const page = await film.phone("/tuan/my", { session: MERCHANT });
  film.on(page);
  const titled = cardScene(title, 1.8, `${OUT}/A-00-title.mp4`);
  film.files.push(titled);

  // 1: the goods
  await film.cut("goods", caps.goods, { fromCard: title });
  await film.hold(700);
  await film.tap(page.locator(".panel", { hasText: SHOP.name }).getByRole("link", { name: say("editNew") }), { hold: 500 });
  await film.until(() => field(page, "title").isVisible(), 4000, 300);
  await film.type(field(page, "title"), D.title, { per: LANG === "zh" ? 70 : 45 });
  const goods = [
    ["dumplings-pork", D.goods[0], "18"],
    ["dumplings-chive", D.goods[1], "18"],
    ["scallion-pancake", D.goods[2], "12"],
  ];
  for (const [photo, name, price] of goods) {
    await film.tap(page.getByRole("button", { name: say("editAddItem") }), { hold: 420 });
    await film.until(() => field(page, "item-name").isVisible(), 3000, 120);
    // (the sheet at its top, so its picture is seen going in)
    await page.locator(".sheet").evaluate((sheet) => { for (const one of [sheet, ...sheet.querySelectorAll("*")]) if (one.scrollTop > 0) one.scrollTop = 0; });
    await field(page, "item-photo").setInputFiles(`${PHOTOS}/${photo}.jpg`);
    await film.until(() => page.locator(".sheet").getByRole("button", { name: say("editPhotoRemove") }).isVisible(), 8000, 250);
    await film.type(field(page, "item-name"), name, { per: LANG === "zh" ? 55 : 32 });
    await film.type(field(page, "item-price"), price, { per: 90 });
    await field(page, "item-unit").selectOption("bag");
    await film.hold(150);
    await film.tap(sheetDone(page), { hold: 420 });
    await film.until(async () => (await page.locator(".sheet").count()) === 0, 3000, 250);
  }
  await film.hold(500);

  // 2: when it closes, where it's picked up
  await film.cut("when", caps.when);
  await film.tap(dock(page, say("wizNext")), { hold: 500 });
  await film.until(() => page.getByRole("button", { name: say("editAddPoint") }).isVisible(), 3000, 600);
  await film.tap(page.getByRole("button", { name: say("editAddPoint") }), { hold: 400 });
  await film.until(() => field(page, "point-name").isVisible(), 3000, 100);
  await film.type(field(page, "point-name"), D.point[0], { per: LANG === "zh" ? 55 : 40 });
  await film.type(field(page, "point-address"), D.point[1], { per: LANG === "zh" ? 55 : 30 });
  await film.type(field(page, "point-hours"), D.point[2], { per: LANG === "zh" ? 60 : 45 });
  await film.tap(sheetDone(page), { hold: 400 });
  await film.until(async () => (await page.locator(".sheet").count()) === 0, 3000, 700);

  // 3: one look, and it's up
  await film.cut("send", caps.send);
  await film.tap(dock(page, say("wizNext")), { hold: 400 });
  await film.until(() => dock(page, say("openDraft")).isVisible(), 3000, 1100);
  await film.tapAway(dock(page, say("openDraft")), /\/tuan\/my\/t\//);

  // and out to the group chats
  await film.until(() => page.getByRole("dialog").filter({ hasText: say("sendOnTitle") }).isVisible(), 6000, 0);
  await film.cut("out", caps.out);
  await film.hold(1500);
  await film.tap(page.getByRole("dialog").getByRole("button", { name: say("posterButton") }), { hold: 300 });
  await film.until(() => page.getByRole("dialog").filter({ hasText: say("posterTitle") }).isVisible(), 6000, 0);
  await film.until(async () => (await page.locator(".sheet img").count()) > 0, 6000, 2600);
  await film.soundsOf(page);
  const id = /\/my\/t\/([a-z0-9]{8})/.exec(page.url())?.[1];
  const files = await film.end(end);
  const video = concat(files, `${OUT}/A-silent.mp4`);
  return { video, id, frames: film.frame, sounds: film.sounds };
}

// ---------- C: 卖出第一单 ----------
export async function filmC(offerId) {
  const caps = {
    open: await captionLayer("c1", { zh: "新店开张，团已经发到群里", en: "The shop is open, the link is out" }),
    pick: await captionLayer("c2", { zh: "邻居点开链接，挑好就下单", en: "A neighbor opens it and picks" }),
    who: await captionLayer("c3", { zh: "填个称呼和电话，提交", en: "A name, a phone, and send" }),
    placed: await captionLayer("c4", { zh: "下单成功", en: "Ordered" }),
    first: await captionLayer("c5", { zh: "商家手机上：第一单来了！", en: "On the shop's phone: the first sale!" }),
    share: await captionLayer("c6", { zh: "发到群里，下一单来得更快", en: "Share it, the next one comes sooner" }),
  };
  const title = await titleCard("c", "卖出第一单", "开张第一单，替你庆祝", "Your first sale", "Your shop's first order, celebrated");
  const end = await endCard();
  await closePainter();

  const film = new Film("C");
  await film.launch();
  // the merchant's phone, looking at its home before anything has come (it remembers the shop was waiting)
  const merchant = await film.phone("/tuan/my", { session: MERCHANT });
  const buyer = await film.phone(`/tuan/t/${offerId}`);
  film.files.push(cardScene(title, 1.8, `${OUT}/C-00-title.mp4`));

  film.on(merchant);
  await film.cut("open", caps.open, { fromCard: title });
  await film.hold(1600);

  film.on(buyer);
  await film.cut("pick", caps.pick);
  await film.hold(700);
  const add = (name) => buyer.getByRole("button", { name: say("add", { name }) });
  const more = (name) => buyer.locator(".items").getByRole("button", { name: say("more", { name }) });
  await film.tap(add(D.goods[0]), { hold: 380 });
  await film.tap(more(D.goods[0]), { hold: 380 });
  await film.tap(add(D.goods[2]), { hold: 500 });
  await film.tap(buyer.locator(".dock").getByRole("button", { name: say("checkout") }), { hold: 300 });
  await film.until(() => buyer.locator("form.page").isVisible(), 4000, 300);

  await film.cut("who", caps.who);
  const point = buyer.locator(".choice", { hasText: D.point[0] }).locator("input");
  if (!(await point.isChecked().catch(() => true))) await film.tap(buyer.locator(".choice", { hasText: D.point[0] }), { hold: 250 });
  await film.type(buyer.locator('input[name="name"]'), D.buyer, { per: 120 });
  await film.type(buyer.locator('input[name="phone"]'), "604 555 0188", { per: 45 });
  await film.hold(200);
  await film.tapAway(buyer.locator('form.page button[type="submit"]'), /\/tuan\/o\//, { settle: 0 });

  await film.cut("placed", caps.placed);
  await film.until(() => buyer.locator(".placed").isVisible(), 5000, 1900);

  film.on(merchant);
  await film.cut("first", caps.first);
  await film.hold(400);
  // (a minute on: the merchant's home looks again by itself)
  await merchant.clock.fastForward(60_000);
  // (the new order's chime: when it shows, by its toast or by the cheer that takes the toast's place)
  await film.until(async () => (await merchant.locator(".toast").isVisible()) || (await merchant.getByRole("dialog").filter({ hasText: say("cheerTitle") }).isVisible()), 6000, 0);
  const rang = film.frame;
  film.sounds.push({ frame: rang, hz: 880, after: 0.02 }, { frame: rang, hz: 1318.5, after: 0.17 });
  await film.until(() => merchant.getByRole("dialog").filter({ hasText: say("cheerTitle") }).isVisible(), 6000, 2600);

  // (the toast saying an order came goes first: it sits over the sheet's buttons)
  await film.until(async () => (await merchant.locator(".toast").count()) === 0, 5000, 300);
  await film.cut("share", caps.share);
  await film.tap(merchant.getByRole("dialog").getByRole("button", { name: say("cheerShare") }), { hold: 300 });
  await film.until(() => merchant.getByRole("dialog").filter({ hasText: say("posterTitle") }).isVisible(), 6000, 0);
  await film.until(async () => (await merchant.locator(".sheet img").count()) > 0, 6000, 2600);
  const files = await film.end(end);
  return { video: concat(files, `${OUT}/C-silent.mp4`), frames: film.frame, sounds: film.sounds };
}

// ---------- B: 收款对账 ----------
async function ordersFor(offerId) {
  const offer = await api("GET", `/offers/${offerId}`);
  const item = (at) => offer.items[at].id;
  const place = async (name, phone, lines) =>
    (await api("POST", `/offers/${offerId}/orders`, { key: Array.from({ length: 24 }, () => "abcdefghijklmnopqrstuvwxyz"[Math.floor(Math.random() * 26)]).join(""), name, phone, how: "pickup", pickupId: offer.points[0].id, lines: lines.map(([at, qty]) => ({ itemId: item(at), qty: qty * 1000 })) })).order;
  return {
    leo: await place(D.buyers.leo, "604-555-0177", [[0, 2]]),
    wang: await place(D.buyers.wang, "604-555-0166", [[1, 1], [2, 1]]),
    cindy: await place(D.buyers.cindy, "778-555-0155", [[0, 1]]),
    chen: await place(D.buyers.chen, "604-555-0144", [[1, 2], [2, 2]]),
    zhou: await place(D.buyers.zhou, "778-555-0133", [[2, 2]]),
  };
}
const mail = (amount, from, ref, message) =>
  [`INTERAC e-Transfer: You've received $${amount} from ${from} and it has been automatically deposited.`, "Hi AMEI,", "", "Funds Deposited!", `$${amount}`, "", ...(message ? ["Message:", message, ""] : []), `Reference Number: ${ref}`, `Sent From: ${from}`, `Amount: $${amount}`, ""].join("\n");

export async function filmB(offerId) {
  const all = (await api("GET", `/my/offers/${offerId}`, null, MERCHANT)).orders;
  const lin = all.find((one) => one.name === D.buyer);
  const o = await ordersFor(offerId);
  const pasted = [
    mail("48.00", "LIN XIAO", "C1AxPq7mNd2k", D.thanks(lin.code)),
    mail("36.00", "LEO CHEN", "C1AyTr5kLm9w", null),
    mail("30.00", "WENDY WANG", "C1BcQe8rTs4v", D.order(o.wang.code)),
    mail("18.00", "CINDY WU", "C1BdWm2xKp7j", o.cindy.code.toLowerCase()),
    mail("60.00", "DAVID CHEN", "C1BfHn6yZq3e", D.dumplings(o.chen.code)),
    mail("15.00", "SAM WU", "C1AzQq3kLm2p", null),
  ].join("\n");

  const caps = {
    home: await captionLayer("b1", { zh: "钱收了没有，一单单对太累", en: "Who has paid? Checking one by one is a chore" }),
    paste: await captionLayer("b2", { n: "1", zh: "把银行的到账邮件贴进来", en: "Paste your bank's e-Transfer emails" }),
    match: await captionLayer("b3", { n: "2", zh: "对一对：对上的自动打勾", en: "Matches tick themselves" }),
    check: await captionLayer("b4", { zh: "没写订单号的，看一眼再勾", en: "No order number? Take a look, then tick" }),
    mark: await captionLayer("b5", { n: "3", zh: "一起标记已收款", en: "Mark them paid together" }),
  };
  const title = await titleCard("b", "收款对账", "到账邮件一贴，自动对上订单", "Match payments", "Paste the e-Transfer emails, the orders match");
  const end = await endCard();
  await closePainter();

  const film = new Film("B");
  await film.launch();
  const page = await film.phone("/tuan/my", { session: MERCHANT });
  film.on(page);
  film.files.push(cardScene(title, 1.8, `${OUT}/B-00-title.mp4`));

  await film.cut("home", caps.home, { fromCard: title });
  await film.hold(1400);
  await film.tapAway(page.locator(".pay-chip").first(), /\/pay/, { settle: 0 });
  await film.until(() => page.locator('textarea[name="paste"]').isVisible(), 5000, 500);

  await film.cut("paste", caps.paste);
  await film.tap(page.locator('textarea[name="paste"]'), { hold: 250 });
  await page.locator('textarea[name="paste"]').fill(pasted);
  await film.hold(1500);

  await film.cut("match", caps.match);
  await film.tap(page.getByRole("button", { name: say("reconGo") }), { hold: 100, bring: false });
  await film.until(() => page.locator(".pay-row").first().isVisible(), 5000, 0);
  // (what it found brought up with the page's time held, so each tick is seen going in)
  await film.glideTo(page.locator(".pay-counts"), 64, 420);
  await film.hold(2800);
  await film.soundsOf(page);

  await film.cut("check", caps.check);
  const leo = page.locator(".pay-row", { hasText: "LEO CHEN" });
  await film.bring(leo, 400);
  await film.hold(500);
  await film.tap(leo.getByRole("checkbox"), { hold: 900 });

  await film.cut("mark", caps.mark);
  // (its words, up to the number it gives: "标记已收款（", "Mark paid (")
  const mark = page.getByRole("button", { name: say("reconMark").split("{n}")[0] });
  await film.tap(mark, { hold: 200 });
  await film.until(() => page.locator(".toast").isVisible(), 5000, 2200);
  await film.soundsOf(page);
  const files = await film.end(end);
  return { video: concat(files, `${OUT}/B-silent.mp4`), frames: film.frame, sounds: film.sounds };
}

/** The film's sounds, laid under it (the title card's seconds before the first scene). */
function finish(name, made) {
  const lead = 1.8 * 30;
  const wav = soundTrack(made.sounds.map((one) => ({ ...one, frame: one.frame + lead })), made.frames + lead + 3 * 30, `${OUT}/${name}.wav`);
  return made.sounds.length ? withSound(made.video, wav, `${OUT}/${name}.mp4`) : (fs.copyFileSync(made.video, `${OUT}/${name}.mp4`), `${OUT}/${name}.mp4`);
}

// all three, in order (each needs what the one before it left)
fs.mkdirSync(OUT, { recursive: true });
const server = await serve();
try {
  await bgLayer();
  await maskLayer();
  await seedShop();
  const a = await filmA();
  const made = [finish(D.files[0], a), finish(D.files[1], await filmC(a.id)), finish(D.files[2], await filmB(a.id))];
  console.log(made.join("\n"));
} finally {
  server.kill();
}
