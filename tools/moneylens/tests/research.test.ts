/** Invented records only. C58: consent, payload minimization, suppression, deletion and replay. */
import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { contributeResearch, forgetResearch, researchMonths } from "../src/app/research";
import type { Ask } from "../src/app/door";
import { accounts, BOOK, groupOf } from "../src/app/ledger";
import { newId } from "../src/core/ids";
import { CATEGORIES } from "../src/core/classify";
import { CURRENT, HASHES, CONSENT_ITEMS } from "../src/core/consent";
import { act, signIn } from "../src/server/account";
import { configOf } from "../src/server/gate";
import { recordConsent, consentNeeded } from "../src/server/consent";
import { hashOf, newToken } from "../src/server/sessions";
import { contributionsOf, demographics, queryOf, RESEARCH_HASH, RESEARCH_VERSION, SPENDING, shiftMonth, researchCsv, type ResearchRow } from "../src/server/research-schema";
import { joinResearch, researchOf, leavingResearch, researchDeleted, storeResearch, deleteResearch, researchReport, updateResearchProfile, queueResearchProfile, pendingResearchProfile, profileDelivered, pruneResearch } from "../src/server/research";
import { Store } from "../src/vault/sync";
import { MemoryCache } from "../src/vault/memory";
import { sqlite } from "./sqlremote";
import { idOf, testVault } from "./vaulthelp";
import { workerModule } from "./workermod";
import { sweep } from "../src/server/sweep";
const NOW=Date.UTC(2026,11,13), CURRENT_MONTH="2026-12";
const join={version:RESEARCH_VERSION,hash:RESEARCH_HASH.en,lang:"en",app:"invented-test"};
const totals=(n=0)=>Object.fromEntries(SPENDING.map(c=>[c,c==="groceries"?n:0]));
const rows=(n=450,answers={age:"25-34",work:"employed"}):ResearchRow[]=>Array.from({length:12},(_,i)=>({month:shiftMonth(CURRENT_MONTH,i-12),currency:"CAD",answers,totals:totals(n)}));

test("optional text hashes match bytes; legal changes require agreement again",()=>{
  for(const lang of ["en","zh"] as const) assert.equal(createHash("sha256").update(readFileSync(`legal/research.${lang}.md`)).digest("hex"),RESEARCH_HASH[lang]);
  const db=sqlite();recordConsent(db,"uinvented",CONSENT_ITEMS.map(item=>({item,version:item==="terms"?2:item==="privacy"?3:1,hash:HASHES[`${item}/${item==="terms"?2:item==="privacy"?3:1}/en`]![0]})),"en","invented",NOW);
  assert.deepEqual(consentNeeded(db),["terms","privacy"]);
  assert.equal(CURRENT.terms,3);assert.equal(CURRENT.privacy,4);
});

test("consent starts absent, exact text required, joining idempotent; withdrawal disables before deletion",()=>{
  const db=sqlite();assert.equal(researchOf(db),null);
  for(const bad of [{...join,hash:"invented"},{...join,version:0},{...join,account:"uinvented"},{...join,lang:"fr"}]) assert.equal(joinResearch(db,bad,NOW),false);
  assert.equal(joinResearch(db,join,NOW),true);const first=researchOf(db)!;
  assert.equal(joinResearch(db,join,NOW),true);assert.equal(researchOf(db)!.id,first.id);
  leavingResearch(db,NOW);assert.equal(researchOf(db)!.leaving,true);assert.equal(joinResearch(db,join,NOW),false);
  researchDeleted(db,first.id);assert.equal(researchOf(db),null);
  joinResearch(db,join,NOW);assert.notEqual(researchOf(db)!.id,first.id);
  assert.deepEqual(db.sql.exec('SELECT choice FROM research_consents').toArray().map(r=>r.choice),["agreed","withdrawn","agreed"]);
});

test("strict minimized wire: ended months, 12 before joining, 13 per request, known categories only",()=>{
  assert.deepEqual(SPENDING,[...CATEGORIES.filter(c=>c.kind==="expense").map(c=>c.id),"unsorted"]);
  const good=rows().map(({answers,...r})=>r);
  assert.equal(contributionsOf(good,"2026-12",NOW)!.length,12);
  for(const bad of [[...good,...good], [{...good[0],month:"2026-12"}], [{...good[0],month:"2025-11"}], [{...good[0],currency:"invented"}], [{...good[0],account:"uinvented"}], [{...good[0],totals:{...totals(),pay:9}}], [{...good[0],totals:{...totals(),groceries:Infinity}}], [good[0],good[0]]]) assert.equal(contributionsOf(bad,"2026-12",NOW),null);
  assert.deepEqual(demographics({age:"25-34",wants:["ai"],other:"Invented",price:"5",recommend:"10"}),{age:"25-34"});
  for(const q of [{dimensions:["age","age"],months:3},{dimensions:["wants"],months:3},{dimensions:[],months:1},{dimensions:[],months:3,account:"x"}])assert.equal(queryOf(q),null);
});

test("device totals: split expense/refund, transfers and income excluded; custom categories become other",async()=>{
  const store=await Store.open(await testVault(),new MemoryCache()), account=idOf(1), custom=idOf(2);
  store.add("account",BOOK,{id:account,name:"Invented account",kind:"chequing",currency:"CAD"});
  store.add("category",BOOK,{id:custom,kind:"expense",en:"Invented category",zh:"编造分类"});
  let n=10;
  const line=(amount:number,category?:string,extra={})=>store.add("txn",groupOf(account),{id:idOf(n++),account,posted:"2026-11-03",description:"INVENTED PRIVATE SHOP",amount,...(category?{category}:{}),...extra});
  line(-700,"groceries");line(200,"groceries");line(9000,"pay");line(-400,"transfer");line(-300,custom);
  line(-100,undefined);line(700,undefined);line(-600,undefined,{splits:[{category:"groceries",amount:-200},{category:custom,amount:-400}]});
  const payload=researchMonths(store,"2026-12",CURRENT_MONTH);
  const november=payload.find(r=>r.month==="2026-11")!;
  assert.equal(november.totals.groceries,700);assert.equal(november.totals.other,700);assert.equal(november.totals.unsorted,100);
  assert.equal(payload.length,12);assert.equal(payload[0]!.totals.groceries,0);
  const serialized=JSON.stringify(payload);for(const word of [account,custom,"INVENTED PRIVATE SHOP","pay","balance"]) assert.equal(serialized.includes(word),false,word);
  assert.equal(accounts(store).length,1);
});

test("sends only after recorded consent; digest skips unchanged months, retries lost replies, and is forgotten",async()=>{
  const store=await Store.open(await testVault(),new MemoryCache());store.add("account",BOOK,{id:idOf(1),name:"Invented",kind:"savings",currency:"CAD"});
  const id=newId();let joined=false,sends=0,lost=false;let received:unknown;
  const ask:Ask=async(action,body)=>{
    if(action==="research")return {status:200,json:joined?{ok:true,id,since:"2026-12",answers:{age:"25-34"}}:{ok:true}};
    assert.equal(action,"research/send");sends++;received=body;
    return lost?null:{status:200,json:{ok:true}};
  };
  await contributeResearch(store,ask,NOW);assert.equal(sends,0);
  joined=true;lost=true;await contributeResearch(store,ask,NOW);assert.equal(sends,1);assert.equal(store.list("research-digest").length,0);
  lost=false;await contributeResearch(store,ask,NOW);assert.equal(sends,2);assert.equal(store.list("research-digest").length,12);
  await contributeResearch(store,ask,NOW);assert.equal(sends,2);
  store.add("txn",groupOf(idOf(1)),{id:newId(),account:idOf(1),posted:"2026-11-04",description:"INVENTED PRIVATE",amount:-375,category:"groceries"});
  await contributeResearch(store,ask,NOW);assert.equal(sends,3);assert.equal((received as {rows:unknown[]}).rows.length,1);assert.equal(JSON.stringify(received).includes("PRIVATE"),false);
  forgetResearch(store);assert.equal(store.list("research-digest").length,0);
});

test("19 people suppressed everywhere; 20 publishes exact averages, distinct contributors and no identifiers",()=>{
  const db=sqlite(), ids=Array.from({length:20},()=>newId());
  for(const id of ids.slice(0,19))storeResearch(db,id,rows(450),NOW);
  const query={dimensions:["age" as const],months:3 as const};let report=researchReport(db,query,NOW);
  assert.equal(report.figures.length,0);assert.equal(researchCsv(report).split("\r\n").length,2);
  storeResearch(db,ids[19]!,rows(650),NOW);storeResearch(db,ids[19]!,rows(650),NOW);
  report=researchReport(db,query,NOW);const grocery=report.figures.find(f=>f.category==="groceries")!;
  assert.equal(grocery.contributors,20);assert.equal(grocery.average,460);
  for(const id of ids)assert.equal(JSON.stringify(report).includes(id),false);
  assert.equal(researchCsv(report).includes("460"),true);
  assert.equal(db.sql.exec('PRAGMA table_info(research_rows)').toArray().some(r=>/account|session|device|ip|time/.test(String(r.name))),false);
});

test("no marginal or period subtraction leak: hidden fine cohort withholds currency even for no grouping",()=>{
  const db=sqlite();for(let i=0;i<20;i++)storeResearch(db,newId(),rows(),NOW);
  storeResearch(db,newId(),rows(999,{age:"35-44",work:"employed"}),NOW);
  for(const dimensions of [[],["work" as const],["age" as const,"work" as const]])for(const months of [3,12] as const){const r=researchReport(db,{dimensions,months},NOW);assert.deepEqual(r.figures,[]);assert.equal(r.suppressed,true);assert.equal(researchCsv(r).includes("999"),false);}
});

test("temporal release waits for 20 different changed people; single withdrawal removes raw data and published values",()=>{
  const db=sqlite(),ids=Array.from({length:20},()=>newId()),q={dimensions:[],months:12 as const};
  for(const id of ids)storeResearch(db,id,rows(),NOW);
  assert.equal(researchReport(db,q,NOW).figures[0]!.contributors,20);
  for(const id of ids.slice(0,19))storeResearch(db,id,rows(777),NOW);
  assert.deepEqual(researchReport(db,q,NOW).figures,[]);
  storeResearch(db,ids[19]!,rows(777),NOW);assert.equal(researchReport(db,q,NOW).figures.find(f=>f.category==="groceries")!.average,777);
  deleteResearch(db,ids[0]!);assert.equal(db.sql.exec('SELECT * FROM research_rows WHERE id=?',ids[0]!).toArray().length,0);
  assert.equal(db.sql.exec('SELECT data FROM research_release').toArray().every(r=>r.data===""),true);
  assert.deepEqual(researchReport(db,q,NOW).figures,[]);
  assert.equal(storeResearch(db,ids[0]!,rows(),NOW),false,"a delayed request cannot recreate deleted data");
});

test("survey demographic deletion is queued independently; stale profile deliveries and stale sends cannot undo it",()=>{
  const db=sqlite(),registry=sqlite();joinResearch(db,join,NOW);const id=researchOf(db)!.id;
  storeResearch(registry,id,rows(),NOW);
  queueResearchProfile(db,{});const first=pendingResearchProfile(db)!;
  queueResearchProfile(db,{city:"burnaby"});const second=pendingResearchProfile(db)!;
  updateResearchProfile(registry,id,second.answers,NOW,second.revision);
  updateResearchProfile(registry,id,first.answers,NOW,first.revision);profileDelivered(db,first.delivery);
  assert.equal(pendingResearchProfile(db)!.delivery,second.delivery);
  assert.equal(storeResearch(registry,id,rows(),NOW,0),false);
  for(const row of registry.sql.exec('SELECT answers FROM research_rows').toArray())assert.deepEqual(JSON.parse(String(row.answers)),{city:"burnaby"});
  profileDelivered(db,second.delivery);assert.equal(pendingResearchProfile(db),null);
  pruneResearch(registry,Date.UTC(2028,0,1));assert.equal(registry.sql.exec('SELECT * FROM research_rows').toArray().length,0);
});

test("authorization: no contributions before legal re-consent or optional consent; leave remains available at the action cap",async()=>{
  const db=sqlite(),account="uinvented58",hash=(await hashOf(newToken()))!,config=configOf({ORIGIN:"https://money.changle.test",GATE:"list",ALLOWED_ACCOUNTS:account})!;
  signIn(db,{account,hash,session:newId(),owner:false,label:"Invented"},NOW,config.gate);
  const call=(action:string,body={})=>act(db,{account,hash,action,body:new TextEncoder().encode(JSON.stringify(body))},NOW,config);
  assert.equal(call("owner/research",{dimensions:[],months:3}).status,404);
  assert.equal(call("research/send",{id:newId(),rows:[]}).status,423);
  assert.equal(call("research/join",join).status,423);
  assert.equal(call("research/leave").status,200);
  assert.equal(researchOf(db),null);
  joinResearch(db,join,NOW);
  db.sql.exec('CREATE TABLE IF NOT EXISTS acts (one INTEGER PRIMARY KEY CHECK(one=1),day TEXT NOT NULL,n INTEGER NOT NULL)');
  db.sql.exec('INSERT OR REPLACE INTO acts(one,day,n) VALUES(1,?,?)',"2026-12-13",config.actsPerDay);
  assert.equal(call("research/join",join).status,429);
  assert.equal(call("research/leave").status,200);
  assert.equal(researchOf(db)!.leaving,true,"withdrawal is not counted against the action allowance");
});

test("account deletion and sweep remove contributions first; a counter outage never blocks deletion",async()=>{
  const {VaultDO}=await workerModule() as {VaultDO:new(ctx:unknown,env:unknown)=>{erase():Promise<void>}};
  const db=sqlite(),registry=sqlite(),account="uinventeddel58",hash=(await hashOf(newToken()))!,config={ORIGIN:"https://money.changle.test",GATE:"list",ALLOWED_ACCOUNTS:account};
  signIn(db,{account,hash,session:newId(),owner:false,label:"Invented"},Date.now(),configOf(config)!.gate);joinResearch(db,join,NOW);
  const id=researchOf(db)!.id;storeResearch(registry,id,rows(),NOW);let emptied=false,unavailable=true;
  const ctx={storage:{sql:db.sql,transactionSync:<T>(f:()=>T)=>db.atomically(f),deleteAll:async()=>{assert.equal(registry.sql.exec('SELECT * FROM research_rows').toArray().length,0);emptied=true;}}};
  const env={...config,REGISTRY:{idFromName:(x:string)=>x,get:()=>({researchDelete:async(id:string)=>{if(unavailable)throw new Error("invented outage");deleteResearch(registry,id);},survey:async()=>{throw new Error("invented counter outage");}})}};
  const vault=new VaultDO(ctx,env);await assert.rejects(()=>vault.erase());assert.equal(emptied,false);assert.ok(researchOf(db),"keep deletion link for retry");
  unavailable=false;
  // The weekly sweep uses the identical VaultDO erase path after its second missing-account observation.
  let missing:number|null=NOW-28*86400000,forgot=false;
  await sweep({ids:()=>[account],exists:async()=>[],missingSince:()=>missing,noteMissing:()=>{},foundAgain:()=>{},newStamp:()=>{},erase:async()=>vault.erase(),forget:async()=>{forgot=true;}},NOW);
  assert.equal(emptied,true);assert.equal(forgot,true);
});

test("owner reports recheck the session and owner flag after the registry RPC",async()=>{
  const {VaultDO}=await workerModule() as {VaultDO:new(ctx:unknown,env:unknown)=>{fetch(r:Request):Promise<Response>}};
  for(const revokeOwner of [true,false]) {
    const db=sqlite(),account="uinventedowner58",hash=(await hashOf(newToken()))!;
    const config={ORIGIN:"https://money.changle.test",GATE:"list",ALLOWED_ACCOUNTS:account};
    signIn(db,{account,hash,session:newId(),label:"Invented",owner:true},Date.now(),configOf(config)!.gate);
    let started!:()=>void,finish!:(value:unknown)=>void;
    const began=new Promise<void>(done=>{started=done;});
    const env={...config,REGISTRY:{idFromName:(x:string)=>x,get:()=>({researchReport:async()=>{started();return new Promise(done=>{finish=done;});}})}};
    const ctx={storage:{sql:db.sql,transactionSync:<T>(f:()=>T)=>db.atomically(f)}};
    const request=new Request("https://vault.internal/owner/research",{method:"POST",headers:{"x-ml-account":account,"x-ml-hash":hash},body:JSON.stringify({dimensions:[],months:3})});
    const answer=new VaultDO(ctx,env).fetch(request);
    await began;
    if(revokeOwner)db.sql.exec('UPDATE account SET owner=0');else db.sql.exec('DELETE FROM sessions');
    finish({figures:[{private:"INVENTED MUST NOT RETURN"}]});
    const result=await answer;assert.equal(result.status,revokeOwner?404:401);assert.equal((await result.text()).includes("MUST NOT RETURN"),false);
  }
});

test("after leaving, nothing kept links the person's answers to them; a cell never shown keeps no trace",()=>{
  const db=sqlite(),ids=Array.from({length:20},()=>newId()),q={dimensions:[],months:12 as const};
  for(const id of ids)storeResearch(db,id,rows(),NOW);
  const lone=newId();storeResearch(db,lone,rows(300,{age:"65+",work:"retired"}),NOW);
  assert.equal(db.sql.exec('SELECT COUNT(*) AS n FROM research_dirty').toArray()[0]!.n,0,"nothing shown yet: no change marks");
  deleteResearch(db,lone);
  assert.equal(db.sql.exec('SELECT COUNT(*) AS n FROM research_dirty').toArray()[0]!.n,0,"the lone person's cell leaves no trace");
  assert.equal(researchReport(db,q,NOW).figures[0]!.contributors,20);
  storeResearch(db,ids[0]!,rows(777),NOW);
  assert.equal(db.sql.exec('SELECT COUNT(*) AS n FROM research_dirty WHERE id=?',ids[0]!).toArray()[0]!.n,1,"a shown cell counts the change");
  deleteResearch(db,ids[0]!);
  assert.equal(db.sql.exec('SELECT COUNT(*) AS n FROM research_dirty WHERE id=?',ids[0]!).toArray()[0]!.n,0,"not under the revoked id");
  assert.equal(db.sql.exec('SELECT COUNT(*) AS n FROM research_dirty').toArray()[0]!.n,1,"still counted once, under a new id");
  assert.deepEqual(researchReport(db,q,NOW).figures,[],"and the shown cell waits for 20 changes, as before");
});
