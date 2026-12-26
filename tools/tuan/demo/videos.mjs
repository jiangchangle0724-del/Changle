// The three demo videos, phone-upright, 1080x1920 at 30 fps: 一分钟开团 (A), 卖出第一单 (C), 收款对账 (B),
// filmed in that order on one made-up shop (阿梅的家常菜) in a database of their own: A opens its
// group buy, C gets its first order, B checks its payments. `npm run demo` (README.md).
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import { api, BASE, bgLayer, brandHtml, captionLayer, cardLayer, cardScene, closePainter, concat, DIR, DRY, Film, FPS, LANG, maskLayer, OUT, PORT, say, SESSION, soundTrack, withSound } from "./film.mjs";

/** What the made-up shop, its goods and its buyers say, in the videos' language (the app's own words come from its i18n files: `say`). */
const D = {
  zh: {
    shop: "阿梅的家常菜",
    about: "在家做的家常菜，每周开一团，周六本拿比自提。",
    contact: "微信 amei-jiachang",
    pay: "e-Transfer: amei@example.com\n备注里写订单号",
    tagline: "手工水饺和家常菜，周六自提",
    // (as somebody would write it in a group chat)
    list: `【周末家常菜】周六自提🥟
1. 手工猪肉白菜水饺 50个/袋 $22
2. 韭菜鸡蛋水饺 50个/袋 $20
3. 手抓葱油饼 5张/袋 $12
4. 梅菜扣肉 $18/份
5. 红烧狮子头 4个/盒 $16
6. 腊味糯米鸡 2个/份 $12
7. 冬瓜排骨汤 $14/份
周五晚8点截单，周六下午2-5点本拿比Metrotown自提`,
    goods: ["手工猪肉白菜水饺", "韭菜鸡蛋水饺", "手抓葱油饼"],
    buyer: "小林",
    buyers: { leo: "Leo Chen", wang: "王阿姨", cindy: "Cindy Wu", chen: "陈先生", zhou: "周周" },
    thanks: (code) => `${code} 谢谢`,
    order: (code) => `订单 ${code}`,
    dumplings: (code) => `${code} 饺子`,
    files: ["一分钟开团", "卖出第一单", "收款对账"],
    end: ["温哥华小店的平台", "For Greater Vancouver's small shops"],
  },
  en: {
    shop: "Amei's Kitchen",
    about: "Home cooking, one group buy a week, Saturday pickup in Burnaby.",
    contact: "WeChat amei-kitchen",
    pay: "e-Transfer: amei@example.com\nPut your order number in the message",
    tagline: "Dumplings and home cooking, Saturday pickup",
    list: `Weekend home cooking 🥟
1. Pork and cabbage dumplings, 50/bag $22
2. Chive and egg dumplings, 50/bag $20
3. Scallion pancakes, 5/bag $12
4. Pork belly with mustard greens $18/portion
5. Braised meatballs, 4/box $16
6. Sticky rice in lotus leaf, 2/portion $12
7. Winter melon and rib soup $14/portion
Order by Friday 8pm. Pickup Saturday 2-5pm, Metrotown Burnaby`,
    goods: ["Pork and cabbage dumplings", "Chive and egg dumplings", "Scallion pancakes"],
    buyer: "Lin",
    buyers: { leo: "Leo Chen", wang: "Wendy Wang", cindy: "Cindy Wu", chen: "David Chen", zhou: "Joy Zhou" },
    thanks: (code) => `${code} thanks!`,
    order: (code) => `order ${code}`,
    dumplings: (code) => `${code} dumplings`,
    files: ["open-a-group-buy", "first-sale", "match-payments"],
    end: ["For Greater Vancouver's small shops", ""],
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

const PHOTOS = `${DIR}/photos`;
/** The example shops' photos (src/client/demo/): the dishes this one has as well. */
const DISHES = `${DIR}/../src/client/demo`;
/** One for each of the list's goods, first to last. */
const PICTURES = [`${PHOTOS}/dumplings-pork.jpg`, `${PHOTOS}/dumplings-chive.jpg`, `${PHOTOS}/scallion-pancake.jpg`, `${DISHES}/granny-pork.jpg`, `${DISHES}/granny-lionhead.jpg`, `${DISHES}/granny-zongzi.jpg`, `${DISHES}/granny-soup.jpg`];

/** The shop, as the owner lets it in and its merchant dresses it. */
async function seedShop() {
  await api("POST", "/admin/shops", { slug: SHOP.slug, name: SHOP.name, about: D.about, contact: D.contact, pay: D.pay, members: ["amei@example.com"] }, SESSION.owner);
  const picture = async (file) => {
    const form = new FormData();
    // (its small copy as a phone makes it: a square of its middle)
    const small = `${OUT}/small.jpg`;
    execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", file, "-vf", "crop='min(iw,ih)':'min(iw,ih)',scale=240:240", "-q:v", "6", small]);
    form.set("large", new Blob([fs.readFileSync(file)], { type: "image/jpeg" }), "large.jpg");
    form.set("small", new Blob([fs.readFileSync(small)], { type: "image/jpeg" }), "small.jpg");
    return (await api("POST", `/my/shops/${SHOP.slug}/photos`, form, MERCHANT)).id;
  };
  const [cover, logo] = [await picture(`${DISHES}/granny-cover.jpg`), await picture(`${DISHES}/granny-logo.jpg`)];
  const mine = await api("GET", `/my/shops/${SHOP.slug}`, null, MERCHANT);
  await api("POST", `/my/shops/${SHOP.slug}`, { ...mine.shop, kind: "kitchen", tagline: D.tagline, look: { ...mine.shop.look, color: "amber", cover, logo } }, MERCHANT);
}

const field = (page, name) => page.locator(`[name="${name}"]`);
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

// ---------- A: 一分钟开团 ----------
export async function filmA() {
  const caps = {
    paste: await captionLayer("a1", { n: "1", zh: "把群里的接龙贴进来", en: "Paste the list from your chat" }),
    photos: await captionLayer("a2", { n: "2", zh: "照片一次选好，一样一张", en: "Pick the photos once, one for each" }),
    when: await captionLayer("a3", { n: "3", zh: "截单和取货，它也读好了", en: "Closing time and pickup too" }),
    out: await captionLayer("a4", { zh: "开团了！朋友圈的图也画好", en: "It's up, and your post is ready" }),
  };
  const title = await titleCard("a", "一分钟开团", "贴一段接龙，图和文字都给你", "A group buy in a minute", "Paste your list, and it's a shop");
  const end = await endCard();
  await closePainter();

  const film = new Film("A");
  await film.launch();
  const page = await film.phone(`/tuan/my/new/${SHOP.slug}`, { session: MERCHANT });
  film.on(page);
  film.files.push(cardScene(title, 1.8, `${OUT}/A-00-title.mp4`));
  const n = PICTURES.length;
  const sheet = page.locator(".sheet");

  // 1: the list, as it stands in the chat
  await film.cut("paste", caps.paste, { fromCard: title });
  await film.hold(700);
  await film.tap(page.getByRole("button", { name: say("pasteOpen") }), { hold: 400 });
  await film.until(() => field(page, "paste").isVisible(), 4000, 250);
  await film.tap(field(page, "paste"), { hold: 250 });
  await field(page, "paste").fill(D.list);
  await film.until(() => page.getByRole("button", { name: say("psNext", { n }) }).isEnabled(), 3000, 1500);
  await film.tap(page.getByRole("button", { name: say("psNext", { n }) }), { hold: 300 });
  await film.until(() => page.locator(".paste-row").first().isVisible(), 4000, 900);

  // 2: its photos, all at once
  await film.cut("photos", caps.photos);
  await field(page, "paste-photos").setInputFiles(PICTURES);
  await film.until(async () => (await page.locator(".paste-pic img[src*='/img/']").count()) === n, 30000, 300);
  await film.slide(await scroller(sheet), Infinity, 1500);
  await film.hold(500);

  // 3: when it closes and where it's picked up are there already
  await film.tap(page.getByRole("button", { name: say("psAdd", { n }) }), { hold: 300, bring: false });
  await film.until(async () => (await page.locator(".sheet").count()) === 0, 4000, 700);
  await film.cut("when", caps.when);
  await film.tap(dock(page, say("wizNext")), { hold: 400 });
  await film.until(() => field(page, "point-name").or(page.locator(".mine")).first().isVisible(), 3000, 1300);
  await film.tap(dock(page, say("wizNext")), { hold: 400 });
  await film.until(() => dock(page, say("openDraft")).isVisible(), 3000, 900);
  await film.tapAway(dock(page, say("openDraft")), /\/tuan\/my\/t\//);

  // and out: the pictures for a post, drawn one after another
  await film.until(() => page.getByRole("dialog").filter({ hasText: say("sendOnTitle") }).isVisible(), 6000, 0);
  await film.cut("out", caps.out);
  await film.hold(1100);
  await film.tap(page.getByRole("dialog").getByRole("button", { name: say("momentsButton"), exact: true }), { hold: 200 });
  await film.until(async () => (await page.locator(".nine li").count()) > 0 && (await page.locator(".nine img").count()) === (await page.locator(".nine li").count()), 20000, 3000);
  await film.soundsOf(page);
  const id = /\/my\/t\/([a-z0-9]{8})/.exec(page.url())?.[1];
  const files = await film.end(end);
  return { video: concat(files, `${OUT}/A-silent.mp4`), id, frames: film.frame, sounds: film.sounds };
}
/** What of a sheet scrolls. */
async function scroller(sheet) {
  const all = sheet.locator("xpath=descendant-or-self::*");
  const at = await all.evaluateAll((every) => every.findIndex((el) => el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY)));
  return all.nth(Math.max(0, at));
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
  // (one place to pick up: it's picked already, unless the page asks)
  const place = buyer.locator(".choice").filter({ has: buyer.locator('input[name="pickup"]') }).first();
  if ((await place.count()) && !(await place.locator("input").isChecked())) await film.tap(place, { hold: 250 });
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
  // (what each comes to, as the payments page has it)
  const owed = new Map((await api("GET", `/my/shops/${SHOP.slug}/payments`, null, MERCHANT)).orders.map((one) => [one.code, one.due]));
  const due = ({ code }) => (owed.get(code) / 100).toFixed(2);
  const pasted = [
    mail(due(lin), "LIN XIAO", "C1AxPq7mNd2k", D.thanks(lin.code)),
    mail(due(o.leo), "LEO CHEN", "C1AyTr5kLm9w", null),
    mail(due(o.wang), "WENDY WANG", "C1BcQe8rTs4v", D.order(o.wang.code)),
    mail(due(o.cindy), "CINDY WU", "C1BdWm2xKp7j", o.cindy.code.toLowerCase()),
    mail(due(o.chen), "DAVID CHEN", "C1BfHn6yZq3e", D.dumplings(o.chen.code)),
    mail("15.00", "SAM WU", "C1AzQq3kLm2p", null),
  ].join("\n");

  const caps = {
    home: await captionLayer("b1", { zh: "钱收了没有，一单单对太累", en: "Who has paid? Checking one by one is a chore" }),
    paste: await captionLayer("b2", { n: "1", zh: "把银行的到账邮件贴进来", en: "Paste your bank's emails" }),
    match: await captionLayer("b3", { n: "2", zh: "对一对：对上的自动打勾", en: "Matches tick themselves" }),
    check: await captionLayer("b4", { zh: "没写订单号的，看一眼再勾", en: "No order number? Take a look, then tick" }),
    mark: await captionLayer("b5", { n: "3", zh: "一起标记已收款", en: "Mark them paid together" }),
  };
  const title = await titleCard("b", "收款对账", "到账邮件一贴，自动对上订单", "Match payments", "Paste your bank's emails, and they're matched to orders");
  const end = await endCard();
  await closePainter();

  const film = new Film("B");
  await film.launch();
  const page = await film.phone("/tuan/my/orders?show=pay", { session: MERCHANT });
  film.on(page);
  film.files.push(cardScene(title, 1.8, `${OUT}/B-00-title.mp4`));

  await film.cut("home", caps.home, { fromCard: title });
  await film.hold(1400);
  await film.tapAway(page.locator("a.wb-owed"), /\/pay/, { settle: 0 });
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
  if (DRY) return `${name}: ${(made.frames / FPS).toFixed(1)}s`;
  const lead = 1.8 * 30;
  const wav = soundTrack(made.sounds.map((one) => ({ ...one, frame: one.frame + lead })), made.frames + lead + 3 * 30, `${OUT}/${name}.wav`);
  return made.sounds.length ? withSound(made.video, wav, `${OUT}/${name}.mp4`) : (fs.copyFileSync(made.video, `${OUT}/${name}.mp4`), `${OUT}/${name}.mp4`);
}

/** What a film shows on the 开店 page until it's played: this many seconds in (the first one's end, its nine pictures, are what the page shows right under it). */
const STILLS = { open: 6.9, first: 12.6, match: 8.6 };
/** `npm run demo -- small`: the films just made as the page plays them (720x1280, about a megabyte), each with its picture. */
function small() {
  const page = new URL("../src/client/media/", import.meta.url).pathname;
  for (const [at, name] of ["open", "first", "match"].entries()) {
    const film = `${OUT}/${D.files[at]}.mp4`;
    const to = `${page}${name}-${LANG}`;
    const run = (args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "inherit", "inherit"] });
    run(["-i", film, "-vf", "scale=720:1280,format=yuv420p", "-c:v", "libx264", "-profile:v", "main", "-level", "3.1", "-preset", "veryfast", "-crf", "25", "-movflags", "+faststart", "-c:a", "aac", "-b:a", "96k", `${to}.mp4`]);
    run(["-ss", String(STILLS[name]), "-i", film, "-vf", "scale=720:1280", "-frames:v", "1", "-q:v", "5", `${to}.jpg`]);
    console.log(`${name}-${LANG}: ${Math.round(fs.statSync(`${to}.mp4`).size / 1024)} KB, its picture ${Math.round(fs.statSync(`${to}.jpg`).size / 1024)} KB`);
  }
}
if (process.argv.includes("small")) {
  small();
  process.exit();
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
