// A ledger somebody else made, on the server running on this machine: 小李's, with 小北 in it and a few things he paid
// for. Prints its invitation, as he would send it. (`en`: Mia's, with Steve in it, for a phone whose typing has no
// Chinese in it: android.mjs. `crowd`: fourteen people's, two of whom paid, so 结清 is longer than the screen: dock.mjs.)
//   node ledger.mjs http://127.0.0.1:4173 [en | crowd]
import { randomBytes } from "node:crypto";

const [site, lang] = process.argv.slice(2);
const en = lang === "en";
const crowd = lang === "crowd";
const id = randomBytes(12).toString("hex");
const key = randomBytes(24).toString("hex");
const post = async (path, body) => {
  const r = await fetch(`${site}/split/api${path}`, { method: "POST", headers: { "content-type": "application/json", "x-split-key": key }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
};
const more = crowd ? ["小美", "阿杰", "老王", "小林", "阿强", "阿芳", "Kevin", "Jason", "Emma", "小周", "小雨", "Leo"].map((name, i) => ({ id: `m${i}`, name })) : [];
const members = [{ id: "li", name: en ? "Mia" : "小李" }, { id: "bei", name: en ? "Steve" : "小北" }, ...more];
await post("/ledgers", { id, name: en ? "Whistler" : crowd ? "跨年大餐" : "惠斯勒周末", currency: "CAD", members });
const what = en ? ["cabin", "groceries", "gas", "lift tickets", "dinner", "coffee", "parking"] : ["民宿两晚", "超市", "加油", "缆车票", "晚饭", "咖啡", "停车"];
const paid = [42000, 13860, 7215, 25800, 16840, 1975, 3000].map((amount, i) => [what[i], amount]);
const day = 86_400_000;
await post(`/ledgers/${id}/changes`, {
  changes: paid.map(([note, amount], i) => {
    const at = Date.now() - (paid.length - i) * (day / 4);
    return { id: `c${i}-${randomBytes(12).toString("hex")}`, at, change: { do: "expense", expense: { kind: "expense", id: `e${i}`, at, payer: crowd && i % 3 === 1 ? "bei" : "li", amount, note, split: { how: "equal", among: members.map((m) => m.id) }, rot: 0 } } };
  }),
});
console.log(`${site}/split/${id}?from=friend#k=${key}`);
