// A ledger somebody else made, on the server running on this machine: 小李's, with 小北 in it and a few things he paid
// for. Prints its invitation, as he would send it.
//   node ledger.mjs http://127.0.0.1:4173
import { randomBytes } from "node:crypto";

const site = process.argv[2];
const id = randomBytes(12).toString("hex");
const key = randomBytes(24).toString("hex");
const post = async (path, body) => {
  const r = await fetch(`${site}/split/api${path}`, { method: "POST", headers: { "content-type": "application/json", "x-split-key": key }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
};
await post("/ledgers", { id, name: "惠斯勒周末", currency: "CAD", members: [{ id: "li", name: "小李" }, { id: "bei", name: "小北" }] });
const paid = [["民宿两晚", 42000], ["超市", 13860], ["加油", 7215], ["缆车票", 25800], ["晚饭", 16840], ["咖啡", 1975], ["停车", 3000]];
const day = 86_400_000;
await post(`/ledgers/${id}/changes`, {
  changes: paid.map(([note, amount], i) => {
    const at = Date.now() - (paid.length - i) * (day / 4);
    return { id: `c${i}-${randomBytes(12).toString("hex")}`, at, change: { do: "expense", expense: { kind: "expense", id: `e${i}`, at, payer: "li", amount, note, split: { how: "equal", among: ["li", "bei"] }, rot: 0 } } };
  }),
});
console.log(`${site}/split/${id}?from=friend#k=${key}`);
