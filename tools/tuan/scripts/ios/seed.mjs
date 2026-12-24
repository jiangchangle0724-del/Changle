// A shop of the test leader's, with goods to order any day, on the test server (run.sh):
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
console.log(`seeded ${slug}`);
