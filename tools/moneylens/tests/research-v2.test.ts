/** C60: invented participants, spending and failures only. */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { newId } from "../src/core/ids";
import { CONSENT_ITEMS, CURRENT, HASHES } from "../src/core/consent";
import { signIn, act } from "../src/server/account";
import { recordConsent } from "../src/server/consent";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { RESEARCH_HASH, RESEARCH_VERSION, SPENDING, shiftMonth, type ResearchRow } from "../src/server/research-schema";
import { joinResearch, researchOf, pendingResearchConsent, consentDelivered, setResearchConsent, leavingResearch, researchDeleted, storeResearch, deleteResearch, researchReport } from "../src/server/research";
import { request, accountWays } from "./accounthelp";
import { sqlite } from "./sqlremote";
import { workerModule } from "./workermod";
import { Store } from "../src/vault/sync";
import { MemoryCache } from "../src/vault/memory";
import { testVault } from "./vaulthelp";
import { contributeResearch } from "../src/app/research";
const NOW=Date.UTC(2026,11,13),join={version:RESEARCH_VERSION,hash:RESEARCH_HASH.en,lang:"en",app:"invented-c60"};
const q={months:3 as const,dimensions:[]};
const zero=(w:Uint32Array)=>{w[0]=0x100000;w[1]=0;};
const rows=(month="2026-12",n=10000):ResearchRow[]=>Array.from({length:12},(_,i)=>({month:shiftMonth(month,i-12),currency:"CAD",answers:{},totals:Object.fromEntries(SPENDING.map(c=>[c,c==="groceries"?n:0]))}));
function legacy(db:ReturnType<typeof sqlite>) {
  joinResearch(db,join,NOW);
  db.sql.exec('UPDATE research_consents SET version=1,hash=?',"invented-old-hash");
  db.sql.exec('DELETE FROM research_consent_pending');
  return researchOf(db)!;
}
test("v1 cannot send; choosing v2 records once and preserves id, join month and rows; leave stays available",async()=>{
  for(const leave of [false,true]) {
    const db=sqlite(),registry=sqlite(),account="uinventedc60",hash=(await hashOf(newToken()))!;
    const config=configOf({ORIGIN:"https://money.changle.test",GATE:"list",ALLOWED_ACCOUNTS:account})!;
    signIn(db,{account,hash,session:newId(),owner:false,label:"Invented"},NOW,config.gate);
    recordConsent(db,account,CONSENT_ITEMS.map(item=>({item,version:CURRENT[item],hash:HASHES[item+"/"+CURRENT[item]+"/en"]![0]})),"en","invented",NOW);
    const asked=(action:string,body={})=>({account,hash,action,body:new TextEncoder().encode(JSON.stringify(body))});
    assert.equal((await request(db,asked("vault/start",{vault:newId(),ways:accountWays()}),NOW,config)).status,200);
    const link=legacy(db);storeResearch(registry,link.id,rows(),NOW);setResearchConsent(registry,link.id,1);
    const snapshot=registry.sql.exec('SELECT * FROM research_rows').toArray();
    assert.equal(act(db,asked("research"),NOW,config).json!.again,true);
    assert.deepEqual(act(db,asked("research/send",{id:link.id,rows:rows().map(({answers,...r})=>r)}),NOW,config),{status:428,json:{ok:false,why:"research-consent"}});
    assert.deepEqual(registry.sql.exec('SELECT * FROM research_rows').toArray(),snapshot);
    if(leave) {
      const result=act(db,asked("research/leave"),NOW,config);assert.equal(result.registry!.kind,"research-delete");
      assert.equal(researchOf(db)!.leaving,true);deleteResearch(registry,link.id);researchDeleted(db,link.id);
      assert.equal(researchOf(db),null);assert.equal(registry.sql.exec('SELECT * FROM research_rows').toArray().length,0);assert.equal(registry.sql.exec('SELECT * FROM research_consent').toArray().length,0);
    } else {
      assert.equal(act(db,asked("research/join",join),NOW,config).status,200);
      const again=researchOf(db)!;assert.equal(again.again,false);assert.equal(again.id,link.id);assert.equal(again.since,link.since);
      assert.equal(act(db,asked("research/send",{id:link.id,rows:rows().map(({answers,...r})=>r)}),NOW,config).status,200);
      const pending=pendingResearchConsent(db)!;joinResearch(db,join,NOW);assert.deepEqual(pendingResearchConsent(db),pending);
      assert.deepEqual(db.sql.exec('SELECT version FROM research_consents').toArray().map(r=>r.version),[1,2]);
      assert.deepEqual(registry.sql.exec('SELECT * FROM research_rows').toArray(),snapshot);
    }
  }
});
test("releases exclude missing/v1 consent in every grouping and period, without changing stored rows or frozen releases",()=>{
  const db=sqlite(),ids=Array.from({length:25},()=>newId());
  for(const [i,id] of ids.entries()){storeResearch(db,id,rows(),NOW);if(i<20)setResearchConsent(db,id,1);}
  const snapshot=db.sql.exec('SELECT * FROM research_rows').toArray();
  const first=researchReport(db,q,NOW,zero);assert.deepEqual(first.figures,[]);
  for(const id of ids){setResearchConsent(db,id,2);setResearchConsent(db,id,1);assert.equal(db.sql.exec('SELECT version FROM research_consent WHERE id=?',id).toArray()[0]!.version,2);}
  assert.deepEqual(researchReport(db,q,NOW,zero),first);
  assert.deepEqual(db.sql.exec('SELECT * FROM research_rows').toArray(),snapshot);
  for(const id of ids)storeResearch(db,id,rows("2027-01"),Date.UTC(2027,0,8));
  const next=researchReport(db,q,Date.UTC(2027,0,8),zero);assert.equal(next.figures[0]!.peopleRounded,25);
  deleteResearch(db,ids[0]!);setResearchConsent(db,ids[0]!,2);assert.equal(db.sql.exec('SELECT * FROM research_consent WHERE id=?',ids[0]!).toArray().length,0);
});
test("mixed cohort: v1 amounts never affect figures, caps, margins or counts",()=>{
  const db=sqlite();for(let i=0;i<25;i++){const id=newId();storeResearch(db,id,rows("2026-12",i<20?10000:1e12),NOW);setResearchConsent(db,id,i<20?2:1);}
  const report=researchReport(db,q,NOW,zero);const figure=report.figures.find(f=>f.category==="groceries")!;
  assert.equal(figure.average,10000);assert.equal(figure.peopleRounded,20);assert.equal(figure.margin,1500);
  const saved=JSON.parse(String(db.sql.exec('SELECT data FROM research_releases').toArray()[0]!.data));for(const table of saved)for(const f of table.figures)assert.equal(f.peopleRounded,20);
});
test("a pre-C60 frozen release is withheld, never recalculated; the next scheduled release replaces it",()=>{
  const db=sqlite();db.sql.exec('CREATE TABLE research_releases (month TEXT PRIMARY KEY,made INTEGER,data TEXT)');
  db.sql.exec('INSERT INTO research_releases VALUES (?,?,?)',"2026-12",NOW,JSON.stringify([{invented:"old figures"}]));
  assert.deepEqual(researchReport(db,q,NOW,zero).figures,[]);
  assert.equal(String(db.sql.exec('SELECT data FROM research_releases').toArray()[0]!.data).includes('old figures'),true);
  assert.equal(researchReport(db,q,Date.UTC(2027,0,7),zero).releaseMonth,null);
  assert.equal(researchReport(db,q,Date.UTC(2027,0,8),zero).releaseMonth,"2027-01");
});
test("durable consent delivery retries an outage and lost acknowledgement after restart; deletion rejects late consent",async()=>{
  const {VaultDO}=await workerModule() as {VaultDO:new(ctx:unknown,env:unknown)=>{alarm():Promise<void>}};
  const db=sqlite(),registry=sqlite();joinResearch(db,join,NOW);const pending=pendingResearchConsent(db)!;
  let alarm:number|null=null,mode="outage",calls=0;
  const ctx={storage:{sql:db.sql,transactionSync:<T>(f:()=>T)=>db.atomically(f),getAlarm:async()=>alarm,setAlarm:async(n:number)=>{alarm=n;}}};
  const env={REGISTRY:{idFromName:(x:string)=>x,get:()=>({researchConsent:async(id:string,version:number)=>{calls++;if(mode==="outage")throw Error('invented outage');setResearchConsent(registry,id,version);if(mode==="lost")throw Error('invented lost reply');}})}};
  await new VaultDO(ctx,env).alarm();assert.deepEqual(pendingResearchConsent(db),pending);assert.ok(alarm);
  mode="lost";await new VaultDO(ctx,env).alarm();assert.deepEqual(pendingResearchConsent(db),pending);
  mode="ok";await new VaultDO(ctx,env).alarm();assert.equal(calls,3);assert.equal(pendingResearchConsent(db),null);
  consentDelivered(db,"invented stale delivery");deleteResearch(registry,pending.id);setResearchConsent(registry,pending.id,2);assert.equal(registry.sql.exec('SELECT * FROM research_consent').toArray().length,0);
});
test("v1 pauses the device without forgetting existing digests or sending; feature names in both languages",async()=>{
  const store=await Store.open(await testVault(),new MemoryCache());const id=newId();
  store.add("research-digest","book",{id:newId(),contributor:id,month:"2026-11",currency:"CAD",hash:"invented"});
  await contributeResearch(store,async action=>{assert.equal(action,"research");return {status:200,json:{ok:true,id,since:"2026-12",answers:{},again:true}};},NOW);
  assert.equal(store.list("research-digest").length,1);
  const words=["first-words", "door-words", "consent-words", "i18n"].map((name) => readFileSync(`web/app/${name}.ts`, "utf8")).join("\n");assert.ok(words.includes("消费统计（只卖群体平均数）"));assert.ok(words.includes("Spending statistics (group averages only)"));assert.doesNotMatch(words,/匿名消费统计|[Aa]nonymous spending statistics|Anonymous statistics/);
});

test("a stale acknowledgement cannot clear a new contributor's queued consent",()=>{
  const db=sqlite(),registry=sqlite();joinResearch(db,join,NOW);const old=pendingResearchConsent(db)!;
  leavingResearch(db,NOW);deleteResearch(registry,old.id);researchDeleted(db,old.id);
  joinResearch(db,join,NOW);const next=pendingResearchConsent(db)!;
  assert.notEqual(next.id,old.id);assert.notEqual(next.delivery,old.delivery);
  consentDelivered(db,old.delivery);assert.deepEqual(pendingResearchConsent(db),next);
  assert.equal(next.version,2);assert.equal(researchOf(db)!.again,false);
});
