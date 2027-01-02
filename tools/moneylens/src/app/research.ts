/** C58 device-only computation. Only the explicit allowlisted totals leave this module. */
import { summarize } from "../core/analytics";
import { CATEGORIES } from "../core/classify";
import { addDays } from "../core/dates";
import { isId, newId } from "../core/ids";
import type { Store } from "../vault/sync";
import type { Ask } from "./door";
import { accounts } from "./ledger";
import { overviewData } from "./overview";
import { DIMENSIONS, SPENDING, monthAt, shiftMonth, type Contribution, type Demographics } from "../server/research-schema";
const busy = new WeakSet<Store>();
export function researchMonths(store: Store, since: string, current: string): Contribution[] {
  const first=[shiftMonth(since,-12),shiftMonth(current,-13)].sort().at(-1)!;
  const {entries,kindOf}=overviewData(store,{from:first+"-01",to:addDays(current+"-01",-1),asOf:addDays(current+"-01",-1)});
  const currencies=[...new Set(accounts(store).filter(a=>!a.closed).map(a=>a.currency))].filter(c=>/^[A-Z]{3}$/.test(c)).sort();
  if(currencies.length>8) return []; // fail closed instead of making unbounded payloads
  // (one the statistics have no name for, a card's bill too, is other spending)
  const built=new Set(CATEGORIES.filter(c=>c.kind==="expense" && SPENDING.includes(c.id)).map(c=>c.id));
  const out:Contribution[]=[];
  for(let month=first;month<current;month=shiftMonth(month,1)) {
    const totals=summarize(entries,kindOf,{from:month+"-01",to:addDays(shiftMonth(month,1)+"-01",-1)});
    for(const currency of currencies) {
      const t=totals[currency], spending=Object.fromEntries(SPENDING.map(c=>[c,0]));
      for(const [id,n] of Object.entries(t?.byCategory ?? {})) if(kindOf(id)==="expense") spending[built.has(id)?id:"other"]!+=n;
      spending.unsorted=t?.unsortedOut ?? 0;
      out.push({month,currency,totals:spending});
    }
  }
  return out;
}
/** How many times contributions on their way were given up, by store: such a one sends and writes no more. */
const given=new WeakMap<Store,number>();
export function dropContributions(store:Store):void { given.set(store,(given.get(store)??0)+1); }
/** The record of what was sent goes (the person left the research, or the server says so), and with it what is on its way. */
export function forgetResearch(store:Store):void { dropContributions(store);for(const row of store.list("research-digest")) store.remove(row.id); }
async function digest(row:Contribution,answers:Demographics):Promise<string> {
  const bytes=new TextEncoder().encode(JSON.stringify([row,DIMENSIONS.map(d=>answers[d] ?? null)]));
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))].map(b=>b.toString(16).padStart(2,"0")).join("");
}
/** Called after successful vault sync. Failures never stop a save, an alarm or ordinary vault use. */
export async function contributeResearch(store: Store, ask: Ask, now=Date.now()):Promise<void> {
  if(busy.has(store)) return;
  busy.add(store);
  // (all the screens of an open vault share its records: the person may leave the research on another one meanwhile)
  const then=given.get(store)??0, left=():boolean=>(given.get(store)??0)!==then;
  try {
    const result=await ask("research");
    if(left() || result?.status!==200 || result.json.ok!==true) return;
    if(result.json.again===true)return; // A text change never chooses withdrawal or deletes history.
    const {id,since,answers}=result.json;
    if(!isId(id) || typeof since!=="string" || !answers || typeof answers!=="object") { forgetResearch(store);await store.flush();return; }
    const current=monthAt(now), rows=researchMonths(store,since,current);
    const kept=store.list("research-digest");
    // Discard every previous generation and months now outside the retention window.
    for(const record of kept) if(record.contributor!==id || !rows.some(r=>r.month===record.month && r.currency===record.currency)) store.remove(record.id);
    const changed: {row:Contribution;hash:string}[]=[];
    for(const row of rows) {
      const hash=await digest(row,answers as Demographics);
      if(!kept.some(k=>k.contributor===id && k.month===row.month && k.currency===row.currency && k.hash===hash)) changed.push({row,hash});
    }
    for(let offset=0;offset<changed.length;offset+=13) {
      if(left()) return;
      const batch=changed.slice(offset,offset+13);
      const sent=await ask("research/send",{id,rows:batch.map(r=>r.row)});
      if(left() || sent?.status!==200 || sent.json.ok!==true) return;
      for(const {row,hash} of batch) {
        const old=store.list("research-digest").find(k=>k.month===row.month && k.currency===row.currency);
        const fields={contributor:id,month:row.month,currency:row.currency,hash};
        if(old) store.change(old.id,fields);else store.add("research-digest","book",{id:newId(),...fields});
      }
      await store.flush();
    }
  } finally { busy.delete(store); }
}
