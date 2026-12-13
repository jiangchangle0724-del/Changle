// Invented answers only: no account/financial data in a registry row.
import assert from "node:assert/strict";
import test from "node:test";
import { answersOf, answerCounts, forOwner, totalsOf, QUESTIONS, SHOWN_FROM } from "../src/server/survey-schema";
import { addSurvey, invitationDue, inviteSurvey, pendingSurvey, saveSurvey, surveyDelivered, surveyOf, surveyTotals } from "../src/server/survey";
import { sqlite } from "./sqlremote";
import { act, signIn } from "../src/server/account";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { newId } from "../src/core/ids";
import { workerModule } from "./workermod";
const now = Date.UTC(2026,11,13), DAY=86_400_000;

test("survey accepts only optional known choices, up to three wants and 100 Unicode characters", () => {
  assert.deepEqual(answersOf({}),{});
  assert.deepEqual(answersOf({age:"",wants:[]}),{});
  for(const bad of [null,[],{account:"uinvented1"},{age:"18"},{recommend:"11"},{recommend:9},{wants:["bank","ai","family","other"]},{wants:["ai","ai"]},{wants:["unknown"]},{other:"invented"},{wants:["other"],other:"x".repeat(101)}]) assert.equal(answersOf(bad),null,JSON.stringify(bad));
  assert.deepEqual(answersOf({age:"25-34",wants:["other"],other:"  invented request  "}),{age:"25-34",wants:["other"],other:"invented request"});
  assert.ok(answersOf({wants:["other"],other:"🐦".repeat(100)}));
});

test("saving, changing, repeating and deleting maintains current totals, denominators, NPS and other lines", () => {
  const people=[sqlite(),sqlite(),sqlite()], registry=sqlite();
  const deliver=(i:number)=>{const work=pendingSurvey(people[i]!)!; if(work){addSurvey(registry,work);addSurvey(registry,work);surveyDelivered(people[i]!,work.id);}};
  saveSurvey(people[0]!,{age:"25-34",recommend:"10",wants:["ai","bank","other"],other:"Invented request"},now);deliver(0);
  saveSurvey(people[1]!,{recommend:"6",wants:["bank"]},now);deliver(1);
  saveSurvey(people[2]!,{recommend:"8"},now);deliver(2);
  let view=surveyTotals(registry);
  assert.equal(view.answered.age,1);assert.equal(view.answered.city,0);assert.equal(view.answered.wants,2);assert.equal(view.answered.recommend,3);assert.equal(view.nps,0);
  assert.equal(view.counts.find(c=>c.question==="wants"&&c.answer==="bank")?.n,2);
  assert.ok(view.counts.some(c=>c.question==="other"&&c.answer==="Invented request"));
  saveSurvey(people[1]!,{recommend:"9"},now+DAY);deliver(1);
  assert.equal(surveyTotals(registry).nps,66.7);
  saveSurvey(people[0]!,{recommend:"0"},now+DAY);deliver(0);
  view=surveyTotals(registry);assert.equal(view.answered.age,0);assert.equal(view.answered.wants,0);assert.equal(view.counts.some(c=>c.question==="other"),false);
  assert.equal(surveyOf(people[0]!).day,"2026-12-14");
  for(let i=0;i<3;i++){assert.equal(saveSurvey(people[i]!,{},now,true),true);deliver(i);}
  assert.deepEqual(surveyTotals(registry),totalsOf([]));
  assert.equal(surveyOf(people[0]!).day,null);
  assert.equal(surveyOf(people[0]!).invitation,"never");
  assert.equal(saveSurvey(people[0]!,{},now,true),true);assert.equal(pendingSurvey(people[0]!),null);
  assert.deepEqual(registry.sql.exec("SELECT name FROM pragma_table_info('survey_totals')").toArray().map(r=>r.name),["question","answer","n"]);
  assert.deepEqual(registry.sql.exec("SELECT name FROM pragma_table_info('survey_receipts')").toArray().map(r=>r.name),["id"]);
});

test("pending delivery survives uncertain success; next edit waits, receipts prevent late replay", () => {
  const db=sqlite(),registry=sqlite();
  saveSurvey(db,{age:"35-44"},now);
  const pending=pendingSurvey(db)!;addSurvey(registry,pending); // registry committed, reply lost
  assert.equal(saveSurvey(db,{age:"45-54"},now),false);
  assert.deepEqual(pendingSurvey(db),pending);
  addSurvey(registry,pending);surveyDelivered(db,pending.id);
  saveSurvey(db,{age:"45-54"},now);const next=pendingSurvey(db)!;
  addSurvey(registry,next);surveyDelivered(db,next.id);addSurvey(registry,pending);
  assert.deepEqual(surveyTotals(registry).counts,[{question:"age",answer:"45-54",n:1}]);
  assert.equal(surveyTotals(registry).answered.age,1);
});

test("skipping every question counts nowhere, including NPS", () => {
  const db=sqlite();assert.equal(saveSurvey(db,{},now),true);assert.equal(pendingSurvey(db),null);
  assert.deepEqual(answerCounts({},1),[]);assert.equal(totalsOf([]).nps,null);
  for(const q of QUESTIONS) assert.equal(totalsOf([]).answered[q],0);
});

test("invitation: second import or fourteen days, Later exactly seven days, Answer and No thanks never again", () => {
  assert.equal(invitationDue(now,1,"",0,now+14*DAY-1),false);
  assert.equal(invitationDue(now,1,"",0,now+14*DAY),true);
  assert.equal(invitationDue(now,2,"",0,now),true);
  for(const choice of ["answer","later","never"] as const){
    const db=sqlite();inviteSurvey(db,choice,now);const kept=surveyOf(db);
    assert.equal(invitationDue(now,2,kept.invitation,kept.later,now),false);
    assert.equal(invitationDue(now,2,kept.invitation,kept.later,now+7*DAY-1),false);
    assert.equal(invitationDue(now,2,kept.invitation,kept.later,now+7*DAY),choice==="later");
    assert.equal(invitationDue(now,2,kept.invitation,kept.later,now+100*DAY),choice==="later");
  }
});

test("new survey actions require the person's session and enforce shape and daily edit quota", async () => {
  const db=sqlite(),account="uinvented1",hash=(await hashOf(newToken()))!;
  const config=configOf({ORIGIN:"https://money.changle.test",GATE:"list",ALLOWED_ACCOUNTS:account,CONSENT:"off"})!;
  signIn(db,{account,hash,session:newId(),label:"Invented device",owner:false},now,config.gate);
  const call=(action:string,body:unknown={},token=hash)=>act(db,{account,hash:token,action,body:new TextEncoder().encode(JSON.stringify(body))},now,config);
  for(const action of ["survey","survey/save","survey/delete","survey/invite"]) assert.equal(call(action,{},"not-a-session").status,401);
  assert.equal(call("survey/save",{answers:{gender:"woman"},secret:"unexpected"}).status,400);
  assert.equal(call("survey/save",{answers:{age:"unknown"}}).status,400);
  assert.equal(call("survey/invite",{choice:"unknown"}).status,400);
  assert.equal(call("survey",{imports:-1}).status,400);
  assert.equal(call("survey/save",{answers:{gender:"woman"}}).status,200);
  assert.equal(call("survey/save",{answers:{gender:"man"}}).status,503);
  const pending=pendingSurvey(db)!;surveyDelivered(db,pending.id);
  assert.equal(call("survey").json?.day,"2026-12-13");
  const limited={...config,actsPerDay:1};
  assert.equal(act(db,{account,hash,action:"survey/save",body:new TextEncoder().encode('{"answers":{}}')},now,limited).status,429);
  assert.equal(act(db,{account,hash,action:"survey/delete",body:new TextEncoder().encode('{}')},now,limited).status,200,"deletion stays available at the mutation limit");
  const removed=pendingSurvey(db)!;surveyDelivered(db,removed.id);
  assert.equal(call("survey").json?.day,null);
  assert.equal(call("survey/delete").status,200);
  assert.equal(call("owner").status,404);
});

test("VaultDO retries an uncertain committed RPC after restart and subtracts before account deletion", async () => {
  const {VaultDO}=await workerModule() as {VaultDO:new(ctx:unknown,env:unknown)=>{fetch(r:Request):Promise<Response>;erase():Promise<void>}};
  const db=sqlite(),registry=sqlite(),account="uinvented1",hash=(await hashOf(newToken()))!;
  const env={ORIGIN:"https://money.changle.test",GATE:"list",ALLOWED_ACCOUNTS:account,CONSENT:"off"};
  signIn(db,{account,hash,session:newId(),label:"Invented",owner:false},Date.now(),configOf(env)!.gate);
  let uncertain=true,emptied=false;
  const ctx={storage:{sql:db.sql,transactionSync:<T>(f:()=>T)=>db.atomically(f),getAlarm:async()=>null,setAlarm:async()=>{},deleteAll:async()=>{emptied=true;}}};
  const registryStub={survey:async(work:NonNullable<ReturnType<typeof pendingSurvey>>)=>{addSurvey(registry,work);if(uncertain){uncertain=false;throw new Error("invented lost reply");}}};
  const bindings={...env,REGISTRY:{idFromName:(x:string)=>x,get:()=>registryStub}};
  const request=(action:string,body:unknown={})=>new Request("https://vault.internal/"+action,{method:"POST",headers:{"x-ml-account":account,"x-ml-hash":hash},body:JSON.stringify(body)});
  let vault=new VaultDO(ctx,bindings);
  assert.equal((await vault.fetch(request("survey/save",{answers:{recommend:"9"}}))).status,200,"saved: a reply the registry lost is the alarm's to send");
  assert.ok(pendingSurvey(db));assert.equal(surveyTotals(registry).answered.recommend,1);
  uncertain=true;
  assert.equal((await vault.fetch(request("vault"))).status,200,"optional survey delivery cannot block vault access");
  assert.equal(uncertain,true,"vault reads make no survey RPC");
  uncertain=false;
  vault=new VaultDO(ctx,bindings);
  assert.equal((await vault.fetch(request("survey"))).status,200);
  assert.equal(pendingSurvey(db),null);assert.equal(surveyTotals(registry).answered.recommend,1);
  await vault.erase();assert.equal(emptied,true);assert.deepEqual(surveyTotals(registry).counts,[]);
});

test("the owner sees a question's answers and the NPS only once 5 people answered it", () => {
  const registry=sqlite();
  for(let i=0;i<SHOWN_FROM-1;i++) addSurvey(registry,{id:"few"+i,counts:answerCounts({age:"25-34",recommend:"10",wants:["other"],other:"Invented "+i},1)});
  let view=forOwner(surveyTotals(registry));
  assert.equal(view.answered.age,SHOWN_FROM-1);assert.equal(view.nps,null);
  assert.equal(view.counts.some(c=>c.question==="age"||c.question==="recommend"||c.question==="wants"),false);
  assert.equal(view.counts.filter(c=>c.question==="other").length,SHOWN_FROM-1,"the written lines stay, as on the card");
  addSurvey(registry,{id:"fifth",counts:answerCounts({age:"35-44",recommend:"6"},1)});
  view=forOwner(surveyTotals(registry));
  assert.equal(view.nps,60);assert.equal(view.counts.find(c=>c.question==="age"&&c.answer==="25-34")?.n,4);
  assert.equal(view.counts.some(c=>c.question==="wants"),false,"wants: still 4");
});

test("a total that would go below zero stays at zero, so nobody is kept from deleting", () => {
  const registry=sqlite();
  addSurvey(registry,{id:"minus",counts:answerCounts({age:"25-34"},-1)});
  assert.deepEqual(surveyTotals(registry).counts,[]);assert.equal(surveyTotals(registry).answered.age,0);
});

test("deleting the account goes ahead when the registry can't take the survey's count", async () => {
  const {VaultDO}=await workerModule() as {VaultDO:new(ctx:unknown,env:unknown)=>{fetch(r:Request):Promise<Response>;erase():Promise<void>;alarm():Promise<void>}};
  const db=sqlite(),account="uinvented2",hash=(await hashOf(newToken()))!;
  const env={ORIGIN:"https://money.changle.test",GATE:"list",ALLOWED_ACCOUNTS:account,CONSENT:"off"};
  signIn(db,{account,hash,session:newId(),label:"Invented",owner:false},Date.now(),configOf(env)!.gate);
  let emptied=false,alarm:number|null=null;
  const ctx={storage:{sql:db.sql,transactionSync:<T>(f:()=>T)=>db.atomically(f),getAlarm:async()=>alarm,setAlarm:async(at:number)=>{alarm=at;},deleteAll:async()=>{emptied=true;}}};
  const bindings={...env,REGISTRY:{idFromName:(x:string)=>x,get:()=>({survey:async()=>{throw new Error("invented outage");}})}};
  const request=(action:string,body:unknown={})=>new Request("https://vault.internal/"+action,{method:"POST",headers:{"x-ml-account":account,"x-ml-hash":hash},body:JSON.stringify(body)});
  const vault=new VaultDO(ctx,bindings);
  assert.equal((await vault.fetch(request("survey/save",{answers:{age:"25-34"}}))).status,200);
  assert.ok(pendingSurvey(db));assert.ok(alarm!==null,"the alarm will try again");
  assert.equal((await vault.fetch(request("survey"))).status,200,"the answers still show");
  assert.equal((await vault.fetch(request("survey/delete"))).status,503,"a change waits for the count before it");
  alarm=null;await vault.alarm();assert.ok(alarm!==null,"tried again within the hour");
  await vault.erase();assert.equal(emptied,true);
});
