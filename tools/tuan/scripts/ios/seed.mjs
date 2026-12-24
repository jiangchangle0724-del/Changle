// A shop of the test leader's, with goods to order any day, a group buy, and an order in it to confirm, on the test server (run.sh):
//   npx esbuild scripts/ios/seed.mjs --bundle --platform=node --format=esm | node --input-type=module - http://127.0.0.1:8793
import { SESSION } from "../../tests/accounts.ts";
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
await ask(`/my/offers/${id}/doc`, { ...offerDoc(Date.now() + 86_400_000), title: offer.title, open: true }, SESSION.leader);
const group = await ask(`/my/shops/${slug}/offers`, offerDoc(Date.now() + 86_400_000), SESSION.leader);
const { points, items } = await ask(`/offers/${group.id}`);
await ask(`/offers/${group.id}/orders`, { key: "iosseedorderiosseedorder", name: "王小美", phone: "604 555 0101", how: "pickup", pickupId: points[0].id, lines: [{ itemId: items[0].id, qty: 1000 }] });
// (for the walk: four to bring, to made-up people at public buildings)
const { rules } = await ask(`/offers/${group.id}`);
const DOORS = [["陈先生", "604 555 0102", "温哥华（Downtown 除外）", "453 W 12th Ave, Vancouver V5Y 1V4"], ["Emily Chen", "604 555 0103", "本拿比", "6100 Willingdon Ave, Burnaby V5H 4N5"], ["李太太", "604 555 0104", "列治文", "7700 Minoru Gate, Richmond V6Y 1R8"], ["Tony Lin", "604 555 0105", "温哥华（Downtown 除外）", "3096 E Hastings St, Vancouver V5K 2A3"]];
for (const [at, [name, phone, label, address]] of DOORS.entries()) await ask(`/offers/${group.id}/orders`, { key: `walkseedorderwalkseedorder${at}`, name, phone, how: "delivery", ruleId: rules.find((rule) => rule.label === label).id, address, lines: [{ itemId: items[0].id, qty: 3000 }] });
console.log(`seeded ${slug}`);
