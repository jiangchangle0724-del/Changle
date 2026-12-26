// 手机推送: the encryption against RFC 8291's own example (its keys, salt and secret, each step's
// value and the message it ends with), the Worker's signature (RFC 8292), what a phone may give to
// be told, and what it's told (src/engine/push.ts, src/server/push.ts).
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { actedMessage, byDay, joinMessage, keptMessage, newOrderMessage, orderMessage, readSub, reviewAskMessage, shopNewsMessage, type KeptNow } from "../src/engine/push";
import { vancouverTime } from "../src/engine/time";
import { takeOrder } from "../src/engine/order";
import type { OfferBook, Order } from "../src/engine/types";
import { actPass, b64u, encrypt, pushKeys, readActPass, unb64u, vapid } from "../src/server/push";
import { ensureSchema } from "../src/server/schema";
import { sampleBook } from "./sample";

const enc = new TextEncoder();
const join = (...parts: Uint8Array[]) => Uint8Array.from(parts.flatMap((part) => [...part]));
const hmac = async (key: Uint8Array, data: Uint8Array) => new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), data));

/** RFC 8291 section 5 and appendix A. */
const RFC = {
  plaintext: "V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24",
  asPrivate: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
  asPublic: "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  uaPrivate: "q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94",
  uaPublic: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  salt: "DGv6ra1nlYgDCS1FRnbzlw",
  auth: "BTBZMqHH6r4Tts7J_aSIgg",
  ecdhSecret: "kyrL1jIIOHEzg3sM2ZWRHDRB62YACZhhSlknJ672kSs",
  prkKey: "Snr3JMxaHVDXHWJn5wdC52WjpCtd2EIEGBykDcZW32k",
  ikm: "S4lYMb_L0FxCeq0WhDx813KgSYqU26kOyzWUdsXYyrg",
  prk: "09_eUZGrsvxChDCGRCdkLiDXrReGOEVeSCdCcPBSJSc",
  cek: "oIhVW04MRdy2XN9CiKLxTg",
  nonce: "4h_95klXJ5E_qnoN",
  body: "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
};

/** A P-256 key pair for ECDH from its private value and public point, as the RFC gives them. */
async function pairOf(privateB64u: string, publicB64u: string): Promise<CryptoKeyPair> {
  const point = unb64u(publicB64u);
  const jwk = { kty: "EC", crv: "P-256", d: privateB64u, x: b64u(point.slice(1, 33)), y: b64u(point.slice(33, 65)) };
  return {
    privateKey: await crypto.subtle.importKey("jwk", jwk, { name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]),
    publicKey: await crypto.subtle.importKey("raw", point, { name: "ECDH", namedCurve: "P-256" }, true, []),
  };
}

/**
 * The phone's side, written out from the RFC step by step, apart from the Worker's: from the
 * message's own key (in its header) and the phone's private key and secret, each value on the way,
 * and what the record said.
 */
async function open(body: Uint8Array, phone: CryptoKeyPair, phonePublic: Uint8Array, auth: Uint8Array) {
  const salt = body.slice(0, 16);
  const rs = new DataView(body.buffer, body.byteOffset).getUint32(16);
  const idlen = body[20];
  const theirs = body.slice(21, 21 + idlen);
  const record = body.slice(21 + idlen);
  const them = await crypto.subtle.importKey("raw", theirs, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: them } as unknown as SubtleCryptoDeriveKeyAlgorithm, phone.privateKey, 256));
  const prkKey = await hmac(auth, ecdhSecret);
  const ikm = await hmac(prkKey, join(enc.encode("WebPush: info\0"), phonePublic, theirs, Uint8Array.of(1)));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, join(enc.encode("Content-Encoding: aes128gcm\0"), Uint8Array.of(1)))).slice(0, 16);
  const nonce = (await hmac(prk, join(enc.encode("Content-Encoding: nonce\0"), Uint8Array.of(1)))).slice(0, 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
  const padded = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, key, record));
  const end = padded.lastIndexOf(2);
  return { rs, idlen, ecdhSecret: b64u(ecdhSecret), prkKey: b64u(prkKey), ikm: b64u(ikm), prk: b64u(prk), cek: b64u(cek), nonce: b64u(nonce), plain: padded.slice(0, end), tail: padded.slice(end + 1) };
}

describe("a push, encrypted for one phone (RFC 8291)", () => {
  it("makes the RFC's own message from its keys, salt and secret, and each step on the way is the RFC's", async () => {
    const plain = unb64u(RFC.plaintext);
    expect(new TextDecoder().decode(plain)).toBe("When I grow up, I want to be a watermelon");
    const body = await encrypt(plain, { p256dh: RFC.uaPublic, auth: RFC.auth }, { salt: unb64u(RFC.salt), keys: await pairOf(RFC.asPrivate, RFC.asPublic) });
    expect(b64u(body)).toBe(RFC.body);
    const opened = await open(body, await pairOf(RFC.uaPrivate, RFC.uaPublic), unb64u(RFC.uaPublic), unb64u(RFC.auth));
    expect({ ...opened, plain: b64u(opened.plain), tail: opened.tail.length }).toEqual({ rs: 4096, idlen: 65, ecdhSecret: RFC.ecdhSecret, prkKey: RFC.prkKey, ikm: RFC.ikm, prk: RFC.prk, cek: RFC.cek, nonce: RFC.nonce, plain: RFC.plaintext, tail: 0 });
  });

  it("makes a new key and salt for every message, and the phone opens each", async () => {
    const phone = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
    const point = new Uint8Array((await crypto.subtle.exportKey("raw", phone.publicKey)) as ArrayBuffer);
    const auth = crypto.getRandomValues(new Uint8Array(16));
    const said = enc.encode(JSON.stringify({ t: "新订单 · 本周大米团", b: "第 8 单 · $38.00", u: "/tuan/my/t/aaaa2222", g: "order-ABC123" }));
    const [one, two] = await Promise.all([encrypt(said, { p256dh: b64u(point), auth: b64u(auth) }), encrypt(said, { p256dh: b64u(point), auth: b64u(auth) })]);
    expect(b64u(one.slice(0, 16))).not.toBe(b64u(two.slice(0, 16)));
    expect(b64u(one.slice(21, 86))).not.toBe(b64u(two.slice(21, 86)));
    for (const body of [one, two]) expect(new TextDecoder().decode((await open(body, phone, point, auth)).plain)).toBe(new TextDecoder().decode(said));
  });
});

describe("the Worker's own key, and its word on each push (RFC 8292)", () => {
  it("is made once and kept: the same key every time after", async () => {
    await ensureSchema(env.DB);
    const now = Date.now();
    const first = await pushKeys(env.DB, now);
    expect(unb64u(first.publicKey)).toHaveLength(65);
    expect((await pushKeys(env.DB, now + 1000)).publicKey).toBe(first.publicKey);
  });

  it("signs for one push service, for twelve hours, and the signature checks with the public half", async () => {
    await ensureSchema(env.DB);
    const now = Date.UTC(2026, 11, 3, 20);
    const keys = await pushKeys(env.DB, now);
    const header = await vapid("https://fcm.googleapis.com/fcm/send/abc:def", keys, now);
    const [, token, k] = /^vapid t=([^,]+), k=(.+)$/.exec(header) ?? [];
    expect(k).toBe(keys.publicKey);
    const [head, claims, signature] = token.split(".");
    expect(JSON.parse(new TextDecoder().decode(unb64u(head)))).toEqual({ typ: "JWT", alg: "ES256" });
    expect(JSON.parse(new TextDecoder().decode(unb64u(claims)))).toEqual({ aud: "https://fcm.googleapis.com", exp: now / 1000 + 12 * 3600, sub: "https://changle.ca/tuan" });
    const pub = await crypto.subtle.importKey("raw", unb64u(keys.publicKey), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, unb64u(signature), enc.encode(`${head}.${claims}`))).toBe(true);
  });
});

describe("what a phone may give to be told", () => {
  const keys = { p256dh: RFC.uaPublic, auth: RFC.auth };
  it("takes the push services of the browsers there are", () => {
    for (const endpoint of [
      "https://fcm.googleapis.com/fcm/send/dGVzdA:APA91bH",
      "https://updates.push.services.mozilla.com/wpush/v2/gAAAAAB",
      "https://web.push.apple.com/QGQ8-Bc9vX",
      "https://wns2-par02p.notify.windows.com/w/?token=BQYAAAB",
    ])
      expect(readSub({ endpoint, keys })?.endpoint).toBe(endpoint);
  });

  it("refuses any other address, anything not https, keys of the wrong size, and the tests' push service unless it's the tests", () => {
    const bad = [
      { endpoint: "http://fcm.googleapis.com/fcm/send/x", keys },
      { endpoint: "https://fcm.googleapis.com.example.com/x", keys },
      { endpoint: "https://example.com/push", keys },
      { endpoint: "https://fcm.googleapis.com:8443/x", keys },
      { endpoint: "https://user:pw@fcm.googleapis.com/x", keys },
      { endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: RFC.auth, auth: RFC.auth } },
      { endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: RFC.uaPublic, auth: RFC.uaPublic } },
      { endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: `${RFC.uaPublic}=`, auth: RFC.auth } },
      { endpoint: `https://fcm.googleapis.com/${"x".repeat(1000)}`, keys },
      { endpoint: "https://push.test/phone", keys },
      { endpoint: 42, keys },
      null,
    ];
    for (const one of bad) expect(readSub(one)).toBeNull();
    expect(readSub({ endpoint: "https://push.test/phone", keys }, "push.test")?.endpoint).toBe("https://push.test/phone");
  });
});

describe("what a phone is told", () => {
  const NOW = Date.UTC(2026, 11, 3, 20);
  const book = (): OfferBook => sampleBook(NOW);
  const orderOf = (more: Record<string, unknown> = {}, extra: Partial<Order> = {}): Order => {
    const taken = takeOrder({ name: "王阿姨", phone: "604-555-0134", how: "pickup", pickupId: "west", lines: [{ itemId: "rice", qty: 1000 }], ...more }, book(), NOW);
    if (!taken.ok) throw new Error(taken.error);
    return { code: "ABC123", offerId: "aaaa2222", seq: 8, name: taken.name, phone: taken.phone, wechat: taken.wechat, how: taken.how, pickupId: taken.pickupId, ruleId: taken.ruleId, address: taken.address, note: taken.note, status: "new", paidAt: null, pickedAt: null, track: "", goods: taken.goods, fee: taken.fee, final: taken.final, refunded: 0, off: taken.off, deals: taken.deals, dealCode: taken.dealCode, pieces: taken.pieces, rev: 0, createdAt: NOW, updatedAt: NOW, lines: taken.lines.map((line) => ({ ...line, actual: null })), ...extra };
  };

  it("a buyer hears that the ticket has the exact address once it's confirmed and when it's in (T111), never the address; nothing of it where the shop gave none", () => {
    const exact: OfferBook = { ...book(), points: book().points.map((point) => ({ ...point, exact: true })) };
    const order = orderOf({}, { status: "confirmed" });
    for (const event of ["confirmed", "arrived"] as const) {
      expect(orderMessage(event, "zh", exact, order).b).toMatch(/ · 具体地址在你的取货票上$/);
      expect(orderMessage(event, "en", exact, order).b).toMatch(/ · The exact address is on your ticket$/);
      expect(orderMessage(event, "zh", book(), order).b).not.toContain("具体地址");
    }
  });

  it("a merchant sees only the new order's number before opening it", () => {
    const order = orderOf();
    expect(newOrderMessage("zh", book(), order)).toEqual({ t: "新订单", b: "#8", u: "/tuan/my/t/aaaa2222?order=ABC123", g: "order-ABC123", w: 1 });
    expect(newOrderMessage("en", book(), order)).toEqual({ t: "New order", b: "#8", u: "/tuan/my/t/aaaa2222?order=ABC123", g: "order-ABC123", w: 1 });
    // its button pressed: what the notification says then
    expect(actedMessage("confirmed", "zh", book(), order)).toEqual({ t: "已确认", b: "#8" });
    expect(actedMessage("already", "en", book(), order)).toEqual({ t: "Already confirmed", b: "#8" });
    expect(actedMessage("cancelled", "zh", book(), order).t).toBe("这一单已经取消了");
    const delivered = orderOf({ how: "delivery", pickupId: undefined, ruleId: "rmd", address: "123 Main St, Richmond" });
    expect(newOrderMessage("zh", book(), delivered).b).toBe("#8");
    for (const said of [newOrderMessage("zh", book(), delivered), newOrderMessage("en", book(), delivered)]) expect(JSON.stringify(said)).not.toMatch(/王阿姨|604|0134|Main St/);
    const store: OfferBook = { ...book(), offer: { ...book().offer, kind: "store" } };
    expect(newOrderMessage("zh", store, order).t).toBe("新订单");
    // 预约时间: the new order alert omits the booked time too
    const booked = { ...order, slotAt: vancouverTime("2026-12-05", 11, 0), slotEnd: vancouverTime("2026-12-05", 11, 30) };
    expect(newOrderMessage("zh", book(), booked).b).toBe("#8");
    expect(newOrderMessage("en", book(), booked).b).toBe("#8");
    // 预约提醒: the hours and where, an hour before
    expect(orderMessage("soon", "zh", book(), booked)).toEqual({ t: "快到你约的取货时间了", b: "温哥华西区 · 11:00–11:30", u: "/tuan/o/ABC123", g: "order-ABC123" });
    expect(orderMessage("soon", "en", book(), booked).t).toBe("Your pickup time is coming up");
    const bookedDelivery = { ...orderOf({ how: "delivery", pickupId: undefined, ruleId: "rmd", address: "123 Main St, Richmond" }), slotAt: booked.slotAt, slotEnd: booked.slotEnd };
    expect(orderMessage("soon", "zh", book(), bookedDelivery)).toMatchObject({ t: "快到你约的送达时间了", b: "列治文 · 11:00–11:30" });
    expect(orderMessage("soon", "en", book(), bookedDelivery).t).toBe("Your delivery time is coming up");
    expect(JSON.stringify(orderMessage("soon", "zh", book(), bookedDelivery))).not.toMatch(/Main St|王阿姨|0134/);
    // the goods in: the time booked says more than the point's hours; the merchant's words still come after it
    expect(orderMessage("arrived", "zh", book(), booked).b).toBe("温哥华西区 · 12月5日 周六 11:00–11:30");
    expect(orderMessage("arrived", "zh", book(), bookedDelivery).b).toBe("12月5日 周六 11:00–11:30");
  });

  it("a buyer: each move of their order, in their language, and where and when once the goods are in", () => {
    const order = orderOf();
    const said = (event: Parameters<typeof orderMessage>[0], b: OfferBook = book(), o: Order = order) => [orderMessage(event, "zh", b, o), orderMessage(event, "en", b, o)].map(({ t, b: line }) => `${t} | ${line}`);
    expect(said("confirmed")).toEqual(["商家确认了你的订单 | 大米团（测试） · 本周大米团 · 周五到货 · 付款时在备注里写订单号 ABC123", "Your order is confirmed | 大米团（测试） · 本周大米团 · 周五到货 · Put ABC123 in the payment note"]);
    expect(said("paid")).toEqual(["商家收到了你的付款 | 大米团（测试） · 本周大米团 · 周五到货", "The merchant got your payment | 大米团（测试） · 本周大米团 · 周五到货"]);
    expect(said("cancelled")).toEqual(["订单被取消了 | 大米团（测试） · 本周大米团 · 周五到货 · ABC123", "Your order was cancelled | 大米团（测试） · 本周大米团 · 周五到货 · ABC123"]);
    // the goods in: the pickup point and its hours, or the merchant's own line on when
    expect(said("arrived")).toEqual(["到货了，可以去取了 | 温哥华西区 · 周五 4–7pm", "In: ready to pick up | 温哥华西区 · 周五 4–7pm"]);
    const arrived: OfferBook = { ...book(), offer: { ...book().offer, arrived: { at: NOW, note: "周六上午 10 点到 12 点" } } };
    expect(said("arrived", arrived)[0]).toBe("到货了，可以去取了 | 温哥华西区 · 周六上午 10 点到 12 点");
    const delivered = orderOf({ how: "delivery", pickupId: undefined, ruleId: "rmd", address: "123 Main St, Richmond" });
    expect(said("arrived", arrived, delivered)).toEqual(["到货了，按约好的时间送 | 周六上午 10 点到 12 点", "In: coming as arranged | 周六上午 10 点到 12 点"]);
    expect(said("sent", book(), { ...delivered, track: "Canada Post 1234 5678" })).toEqual(["已寄出 | 大米团（测试） · 本周大米团 · 周五到货 · 单号 Canada Post 1234 5678", "Posted | 大米团（测试） · 本周大米团 · 周五到货 · Tracking Canada Post 1234 5678"]);
    expect(orderMessage("paid", "zh", book(), order)).toMatchObject({ u: "/tuan/o/ABC123", g: "order-ABC123" });
  });

  it("评价提醒 and 拼单: a review asked of an order in their hands, opening its form; a friend who ordered from their link", () => {
    const order = orderOf();
    expect(reviewAskMessage("zh", book(), order)).toEqual({ t: "这一单怎么样？", b: "大米团（测试） · 本周大米团 · 周五到货 · 点一下写评价", u: "/tuan/o/ABC123?review=1", g: "review-ABC123" });
    expect(reviewAskMessage("en", book(), order)).toMatchObject({ t: "How was your order?", b: "大米团（测试） · 本周大米团 · 周五到货 · Tap to review it" });
    expect(joinMessage("zh", book(), "ABC123", "李*")).toEqual({ t: "李* 跟你一起拼了", b: "大米团（测试） · 本周大米团 · 周五到货", u: "/tuan/o/ABC123", g: "join-ABC123" });
    expect(joinMessage("en", book(), "ABC123", "李*").t).toBe("李* joined your group buy");
    // (a shop's own goods: nobody 拼 anything, T143)
    const shop = book();
    shop.offer.kind = "store";
    expect(["zh", "en"].map((lang) => joinMessage(lang as "zh" | "en", shop, "ABC123", "李*").t)).toEqual(["李* 从你的链接下单了", "李* ordered from your link"]);
  });

  it("a good someone kept (收藏提醒): what it costs now and what it cost, where it's sold, how long a sale has left; its page on a tap", () => {
    const rice: KeptNow = { offerId: "aaaa2222", itemId: "rice", name: "五常大米", variant: "10kg", price: 3200, compareAt: null, sale: null, unit: "each", shop: { name: "大米团" } };
    expect(keptMessage("cheaper", "zh", rice, 3800, NOW)).toEqual({ t: "你收藏的商品降价了", b: "五常大米 10kg · $32.00（原来 $38.00）· 大米团", u: "/tuan/t/aaaa2222/rice", g: "good-rice" });
    expect(keptMessage("cheaper", "en", rice, 3800, NOW)).toMatchObject({ t: "A good you kept costs less", b: "五常大米 10kg · $32.00 (was $38.00) · 大米团" });
    const sale = { ...rice, price: 2980, compareAt: 3800, sale: { price: 2980, from: NOW - 3_600_000, until: NOW + 24 * 3_600_000 } };
    expect(keptMessage("cheaper", "zh", sale, 3800, NOW).b).toBe("五常大米 10kg · $29.80（原价 $38.00）· 还剩 24 小时 · 大米团");
    expect(keptMessage("cheaper", "zh", sale, 3800, NOW).t).toBe("你收藏的商品在限时特价");
    expect(keptMessage("cheaper", "en", { ...sale, sale: { ...sale.sale, until: NOW + 72 * 3_600_000 } }, 3800, NOW).b).toBe("五常大米 10kg · $29.80 (was $38.00) · 3 days left · 大米团");
    // over: just cheaper; by the pound; back in stock
    expect(keptMessage("cheaper", "zh", sale, 3800, NOW + 25 * 3_600_000).t).toBe("你收藏的商品降价了");
    for (const [unit, zh, en] of [["kg", "公斤", "kg"], ["g", "100克", "100 g"], ["oz", "盎司", "oz"]] as const) {
      expect(keptMessage("back", "zh", { ...rice, unit }, 3200, NOW).b).toContain(`$32.00/${zh}`);
      expect(keptMessage("back", "en", { ...rice, unit }, 3200, NOW).b).toContain(`$32.00/${en}`);
    }
    const pork = { ...rice, itemId: "pork", name: "五花肉", variant: "", price: 699, unit: "lb" as const };
    expect(keptMessage("cheaper", "zh", pork, 799, NOW).b).toBe("五花肉 · $6.99/磅（原来 $7.99/磅）· 大米团");
    expect(keptMessage("back", "zh", pork, 699, NOW)).toMatchObject({ t: "你收藏的商品补货了", b: "五花肉 · $6.99/磅 · 大米团", g: "good-pork" });
    expect(keptMessage("back", "en", pork, 699, NOW).b).toBe("五花肉 · $6.99/lb · 大米团");
  });

  it("what's new at a shop someone kept (上新提醒): a new group buy, or several; new goods, the first two and how many (a good's options one); a tap to it, or the shop", () => {
    const shop = { slug: "rice-club", name: "大米团" };
    const goods = (...names: string[]) => names.map((name, n) => ({ offerId: "store111", itemId: `i${n}`, name }));
    expect(shopNewsMessage("zh", { ...shop, offers: [{ id: "aaaa2222", title: "本周大米团" }], goods: [] })).toEqual({ t: "你收藏的店开新团了", b: "大米团 · 本周大米团", u: "/tuan/t/aaaa2222", g: "shop-rice-club" });
    expect(shopNewsMessage("zh", { ...shop, offers: [{ id: "aaaa2222", title: "本周大米团" }, { id: "bbbb3333", title: "海鲜团" }], goods: goods("五常大米", "土鸡蛋", "黄小米") })).toMatchObject({ b: "大米团 · 本周大米团 等 2 个团 · 还上新了 五常大米、土鸡蛋 等 3 样", u: "/tuan/s/rice-club" });
    expect(shopNewsMessage("en", { ...shop, offers: [{ id: "aaaa2222", title: "Rice this week" }, { id: "bbbb3333", title: "Seafood" }], goods: goods("Rice") })).toMatchObject({ t: "A shop you kept started a group buy", b: "大米团 · Rice this week and 1 more · also new: Rice" });
    expect(shopNewsMessage("zh", { ...shop, offers: [], goods: goods("五常大米", "五常大米") })).toEqual({ t: "你收藏的店上新了", b: "大米团 · 五常大米", u: "/tuan/t/store111/i0", g: "shop-rice-club" });
    expect(shopNewsMessage("zh", { ...shop, offers: [], goods: goods("五常大米", "土鸡蛋") })).toMatchObject({ b: "大米团 · 五常大米、土鸡蛋", u: "/tuan/s/rice-club" });
    expect(shopNewsMessage("en", { ...shop, offers: [], goods: goods("Rice", "Eggs", "Millet", "Lamb") })).toMatchObject({ t: "New at a shop you kept", b: "大米团 · Rice, Eggs and 2 more" });
  });

  it("收藏提醒 and 上新提醒 by day only: 9 in the morning to 9 at night, Vancouver's clock", () => {
    const at = (hour: number, minute = 0) => vancouverTime("2026-12-04", hour, minute);
    expect([at(8, 59), at(9), at(12), at(20, 59), at(21), at(2)].map(byDay)).toEqual([false, true, true, true, false, false]);
  });
});

describe("the pass a new order's notification carries, to confirm it from there", () => {
  it("is this Worker's own: it reads back what it said, and nothing changed, made elsewhere or out of date", async () => {
    await ensureSchema(env.DB);
    const now = Date.UTC(2026, 11, 3, 20);
    const keys = await pushKeys(env.DB, now);
    const pass = await actPass(keys, { code: "ABC123", email: "leader@example.com", lang: "en" }, now);
    expect(await readActPass(keys, pass, now + 1000)).toEqual({ code: "ABC123", email: "leader@example.com", lang: "en" });
    // three days, then no more
    expect(await readActPass(keys, pass, now + 3 * 24 * 3600 * 1000 + 1)).toBeNull();
    const [said, signature] = pass.split(".");
    const other = b64u(new TextEncoder().encode(JSON.stringify({ c: "XYZ789", m: "leader@example.com", l: "zh", e: now + 1000 })));
    for (const bad of [`${other}.${signature}`, `${said}.${signature.startsWith("A") ? "B" : "A"}${signature.slice(1)}`, said, `${pass}.more`, 42, "", "x".repeat(700)]) expect(await readActPass(keys, bad, now)).toBeNull();
    // another Worker's key makes another pass
    const elsewhere = { ...keys, privateJwk: { ...keys.privateJwk, d: b64u(crypto.getRandomValues(new Uint8Array(32))) } };
    expect(await readActPass(keys, await actPass(elsewhere, { code: "ABC123", email: "leader@example.com", lang: "zh" }, now), now)).toBeNull();
  });
});
