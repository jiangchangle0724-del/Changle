// A shop of the test leader's, with goods to order any day, a group buy, and an order in it to confirm, on the test server (run.sh):
//   npx esbuild scripts/ios/seed.mjs --bundle --platform=node --format=esm | node --input-type=module - http://127.0.0.1:8793
import { SESSION } from "../../tests/accounts.ts";
import { JPEG_BASE64 } from "../../tests/photo.ts";
import { offerDoc } from "../../tests/sample.ts";

const at = process.argv[2];
const ask = async (path, body, session) => {
  const res = await fetch(`${at}/tuan/api${path}`, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", ...(session ? { authorization: `Bearer ${session}` } : {}) }, body: body && JSON.stringify(body) });
  const said = await res.text();
  if (!res.ok) throw new Error(`${path}: ${res.status} ${said.slice(0, 300)}`);
  return JSON.parse(said);
};
const slug = "ios-shop";
await ask("/admin/shops", { slug, name: "山边小厨", about: "手工水饺和小菜，周二到周日出炉。", contact: "微信 ios-test", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] }, SESSION.owner);
const { id } = await ask(`/my/shops/${slug}/store`, {}, SESSION.leader);
const { offer } = await ask(`/my/offers/${id}/doc`, null, SESSION.leader);
// (its goods have a picture each, so what goes with a cart is shown before checkout: plays/extra.mjs)
const pictures = new FormData();
for (const size of ["large", "small"]) pictures.append(size, new Blob([Buffer.from(JPEG_BASE64, "base64")], { type: "image/jpeg" }), `${size}.jpg`);
const { id: photo } = await (await fetch(`${at}/tuan/api/my/shops/${slug}/photos`, { method: "POST", headers: { authorization: `Bearer ${SESSION.leader}` }, body: pictures })).json();
const goods = offerDoc(Date.now() + 86_400_000);
await ask(`/my/offers/${id}/doc`, { ...goods, items: goods.items.map((item) => ({ ...item, photo })), title: offer.title, open: true }, SESSION.leader);
const group = await ask(`/my/shops/${slug}/offers`, offerDoc(Date.now() + 86_400_000), SESSION.leader);
const { points, items } = await ask(`/offers/${group.id}`);
await ask(`/offers/${group.id}/orders`, { key: "iosseedorderiosseedorder", name: "王小美", phone: "604 555 0101", how: "pickup", pickupId: points[0].id, lines: [{ itemId: items[0].id, qty: 1000 }] });
// (for the walk through the app itself, plays/app.mjs: a group buy picked up at a time and a place, and an order in it that's confirmed)
const days = { days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 1440, length: 60, cap: 0, lead: 0, ahead: 3 };
const doc = offerDoc(Date.now() + 86_400_000);
const timed = await ask(`/my/shops/${slug}/offers`, { ...doc, title: "约时间来取", slots: days, points: [{ name: "列治文", address: "4700 Kingsway, Burnaby, BC V5H 4N2", hours: "" }] }, SESSION.leader);
const page = await ask(`/offers/${timed.id}`);
const slot = page.slots.at(-1).slots.at(-1);
const sent = await ask(`/offers/${timed.id}/orders`, { key: "iosseedordertimeddertimed", name: "王小美", phone: "604 555 0101", how: "pickup", pickupId: page.points[0].id, slot: slot.at, lines: [{ itemId: page.items[0].id, qty: 1000 }] });
await ask(`/my/offers/${timed.id}/orders/${sent.order.id}`, { do: "confirm" }, SESSION.leader).catch((error) => console.log(String(error)));
console.log(JSON.stringify({ slug, store: id, group: group.id, timed: timed.id, order: sent.order.code, ics: `/tuan/api/shops/${slug}/pickup.ics?at=${slot.at}&end=${slot.end}&how=pickup&point=${page.points[0].id}&lang=zh` }));
