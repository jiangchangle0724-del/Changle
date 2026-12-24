// Two made-up shops with pictures, goods and a group buy, and two orders, on the test server:
//   npx esbuild scripts/ios/turns-seed.mjs --bundle --platform=node --format=esm | node --input-type=module - http://127.0.0.1:8793 PICS
import { readFileSync } from "node:fs";
import { SESSION } from "../../tests/accounts.ts";
const [at, pics] = process.argv.slice(2);
const ask = async (path, body, session, more = {}) => {
  const form = body instanceof FormData;
  const res = await fetch(`${at}/tuan/api${path}`, { method: body ? "POST" : "GET", headers: { ...(form ? {} : { "content-type": "application/json" }), ...(session ? { authorization: `Bearer ${session}` } : {}), ...more }, body: form ? body : body && JSON.stringify(body) });
  const said = await res.text();
  if (!res.ok) throw new Error(`${path}: ${res.status} ${said.slice(0, 300)}`);
  return JSON.parse(said);
};
const L = SESSION.leader;
const jpeg = (name) => new File([readFileSync(`${pics}/${name}.jpg`)], `${name}.jpg`, { type: "image/jpeg" });
const SHOPS = [
  { slug: "granny", name: "阿婆私房菜", kind: "kitchen", tagline: "每天现做，周二到周日。", goods: [["饺子", "手工猪肉白菜水饺", 2200, "bag"], ["饺子", "鲜虾水饺", 2600, "bag"], ["热菜", "梅菜扣肉", 1800, "portion"], ["热菜", "红烧狮子头", 1600, "box"], ["面点", "葱油饼", 900, "each"]], from: 1 },
  { slug: "cloud", name: "云朵烘焙坊", kind: "bakery", tagline: "面包和蛋糕，早上六点出炉。", goods: [["面包", "北海道牛奶吐司", 900, "each"], ["面包", "黄油可颂", 1400, "box"], ["面包", "抹茶红豆麻薯包", 400, "each"], ["蛋糕", "巴斯克芝士蛋糕", 3600, "each"], ["饼干", "手工曲奇", 1200, "box"]], from: 6 },
];
let n = 0;
for (const { slug, name, kind, tagline, goods, from } of SHOPS) {
  await ask("/admin/shops", { slug, name, kind, about: `${name}，都是编的，只用来试。`, contact: "微信 test-shop", pay: "e-Transfer: pay@example.com", members: ["leader@example.com"] }, SESSION.owner);
  const photos = [];
  for (let i = 0; i < goods.length; i++) { const form = new FormData(); form.set("large", jpeg(from + i)); form.set("small", jpeg(`${from + i}-s`)); photos.push((await ask(`/my/shops/${slug}/photos`, form, L)).id); }
  await ask(`/my/shops/${slug}`, { name, tagline, pay: "e-Transfer: pay@example.com", look: { cover: photos[0], logo: photos[1] } }, L);
  const items = goods.map(([section, title, price, unit], i) => ({ section, name: title, price, unit, photo: photos[i], detail: "当天做，当天卖。" }));
  const points = [{ name: "本拿比 · Metrotown", address: "铁道镇附近", hours: "每天 11–7" }], rules = [{ label: "本拿比", fee: 500, freeFrom: 6000, hours: "每天 5–8pm" }];
  const { id } = await ask(`/my/shops/${slug}/store`, {}, L);
  const { offer } = await ask(`/my/offers/${id}/doc`, null, L);
  await ask(`/my/offers/${id}/doc`, { title: offer.title, note: "", closesAt: Date.now() + 86_400_000, roster: "names", items, points, rules, open: true }, L);
  await ask(`/my/shops/${slug}/offers`, { title: `周日${kind === "bakery" ? "烘焙" : "家宴"}`, note: "周五晚上截单，周日取。", closesAt: Date.now() + 2 * 86_400_000, roster: "names", items: items.slice(0, 3), points, rules }, L);
  const page = await ask(`/offers/${id}`);
  for (const who of ["王小明", "Emily Chen"]) await ask(`/offers/${id}/orders`, { key: `turnsseed${slug}order${++n}turnsseed`, name: who, phone: `604 555 01${10 + n}`, how: "pickup", pickupId: page.points[0].id, lines: [{ itemId: page.items[n % 5].id, qty: 1000 }] }, undefined, { "cf-connecting-ip": `198.51.100.${30 + n}` });
}
console.log("seeded");
