/** C59: invented contributors, demographics and amounts only. */
import assert from "node:assert/strict";
import test from "node:test";
import { newId } from "../src/core/ids";
import { SPENDING, RELEASE_EPSILON, RESEARCH_VERSION, researchCsv, shiftMonth, type ResearchRow } from "../src/server/research-schema";
import { buildRelease, GROUPINGS, laplace, type RandomBits } from "../src/server/research-release";
import { deleteResearch, researchReport, storeResearch as storeRows, setResearchConsent, updateResearchProfile, pruneResearch } from "../src/server/research";
import { sqlite } from "./sqlremote";
const storeResearch:typeof storeRows=(db,id,...rest)=>{setResearchConsent(db,id,RESEARCH_VERSION);return storeRows(db,id,...rest);};
const NOW=Date.UTC(2026,11,13), MONTH="2026-12", q={dimensions:[],months:3 as const};
const zero:RandomBits=words=>{words[0]=0x100000;words[1]=0;}; // u=0: zero noise
const positive:RandomBits=words=>{words[0]=0x180000;words[1]=0;}; // u=1/4: x=b ln 2
const totals=(n:number)=>Object.fromEntries(SPENDING.map(c=>[c,c==="groceries"?n:0]));
const rows=(n=10000,answers:ResearchRow["answers"]={},month=MONTH):ResearchRow[]=>Array.from({length:12},(_,i)=>({month:shiftMonth(month,i-12),currency:"CAD",answers,totals:totals(n)}));
function seed(n:number,amount=10000) {const db=sqlite(),ids=Array.from({length:n},()=>newId());for(const id of ids)storeResearch(db,id,rows(amount),NOW);return {db,ids};}
const grocery=(report:ReturnType<typeof researchReport>)=>report.figures.find(f=>f.category==="groceries")!;

test("minimum is per selected group: 19 omitted, 20 shown; rare full cells do not block totals",()=>{
  assert.deepEqual(researchReport(seed(19).db,q,NOW,zero).figures,[]);
  const {db,ids}=seed(20);storeResearch(db,ids[0]!,rows(10000,{age:"65+",work:"retired"}),NOW);
  const total=researchReport(db,q,NOW,zero);assert.equal(grocery(total).peopleRounded,20);assert.equal(grocery(total).average,10000);
  assert.deepEqual(researchReport(db,{...q,dimensions:["age"]},NOW).figures,[]);
  for(const id of ids)assert.ok(!JSON.stringify(total).includes(id));
  assert.equal(db.sql.exec('PRAGMA table_info(research_rows)').toArray().some(r=>/account|session|device|ip|time/.test(String(r.name))),false);
});

test("complete contributors per period/currency; gaps block nobody and every category counts zeros",()=>{
  const {db}=seed(20);const partial=rows(999999).slice(1);storeResearch(db,newId(),partial,NOW);
  storeResearch(db,newId(),rows(888888).slice(0,-1),NOW); // missing latest month: neither cohort
  storeResearch(db,newId(),rows(777777).map((r,i)=>({...r,currency:i===11?"USD":"CAD"})),NOW);
  assert.equal(grocery(researchReport(db,{...q,months:12},NOW,zero)).average,10000);
  assert.equal(grocery(researchReport(db,q,NOW)).peopleRounded,20); // 21, rounded down
  const persisted=JSON.parse(String(db.sql.exec('SELECT data FROM research_releases').toArray()[0]!.data)) as ReturnType<typeof buildRelease>;
  assert.equal(persisted.length,58);assert.equal(GROUPINGS.length,29);
  for(const months of [3,12] as const)for(const dimensions of GROUPINGS){const r=researchReport(db,{months,dimensions},NOW);assert.equal(r.figures.length,SPENDING.length);assert.equal(r.figures[0]!.group.length,dimensions.length);}
  const other=researchReport(db,q,NOW).figures.find(f=>f.category==="dining")!;assert.equal(other.average,0);assert.equal(other.peopleRounded,20);
});

test("nearest-rank 95th cap, negative months become zero before averaging; caps never leave registry",()=>{
  const {db,ids}=seed(20);const extreme=rows();extreme[11]!.totals=totals(1e12);extreme[10]!.totals=totals(-1e12);storeResearch(db,ids[0]!,extreme,NOW);
  const r=researchReport(db,{...q,months:12},NOW,zero);assert.equal(grocery(r).average,10000);assert.equal(grocery(r).margin,1500);
  assert.equal(grocery(researchReport(db,q,NOW)).average,9800);
  // Exact clipped average is 239/240*10000, then rounded to 100 (9960 -> 10000).
  assert.equal(JSON.stringify(r).includes("1000000000000"),false);assert.equal(JSON.stringify(r).includes("cap"),false);
  const raw=ids.flatMap((id,i)=>rows(i===0?30000:10000).map(r=>({...r,id})));
  const release=buildRelease(raw,MONTH,zero); // exactly 5% high: nearest-rank picks 10000, not 30000
  assert.equal(release[0]!.figures.find(f=>f.category==="groceries")!.average,10000);
});

test("noise uses rounded n5 and epsilon; averages and margins rounded to 100, below zero clamped",()=>{
  assert.equal(RELEASE_EPSILON,1);
  const {db}=seed(24);const r=researchReport(db,q,NOW,positive),f=grocery(r);
  const b=10000/(20*RELEASE_EPSILON);assert.equal(f.peopleRounded,20);assert.equal(f.average,Math.round((10000+b*Math.log(2))/100)*100);assert.equal(f.margin,Math.ceil(b*Math.log(20)/100)*100);
  for(const figure of r.figures){assert.equal(figure.average%100,0);assert.equal(figure.margin%100,0);assert.deepEqual(Object.keys(figure).sort(),["average","category","currency","group","margin","peopleRounded"]);}
  const csv=researchCsv(r);assert.match(csv,/people_rounded/);assert.match(csv,/average_minor_units/);assert.match(csv,/margin_minor_units/);assert.match(csv,/release_month/);assert.ok(!csv.includes('"24"'));assert.ok(!JSON.stringify(r).includes("contributors"));
  const negative:RandomBits=w=>{w[0]=0;w[1]=1;};assert.equal(grocery(researchReport(seed(20).db,q,NOW,negative)).average,0);
});

test("real crypto sampler: endpoints finite, both signs, 2000 draws have mean absolute value near b",()=>{
  let calls=0;const retry:RandomBits=w=>{calls++;w[0]=calls===1?0:0x1fffff;w[1]=calls===1?0:0xffffffff;};assert.ok(Number.isFinite(laplace(100,retry)));assert.equal(calls,2);
  const samples=Array.from({length:2000},()=>laplace(725));assert.ok(samples.some(n=>n<0)&&samples.some(n=>n>0));const mean=samples.reduce((s,n)=>s+Math.abs(n),0)/samples.length;assert.ok(Math.abs(mean-725)<725*0.15,String(mean));
});

test("UTC 7th/8th, first release, atomic persistence, edits/deletion/profile/pruning never change current release",()=>{
  const {db,ids}=seed(25);db.sql.exec('CREATE TABLE research_dirty (cell TEXT,id TEXT)');db.sql.exec('CREATE TABLE research_release (cell TEXT,data TEXT)');
  const before=researchReport(db,q,Date.UTC(2026,11,7,23,59,59),zero);assert.equal(before.releaseMonth,null);assert.deepEqual(before.figures,[]);
  const first=researchReport(db,q,Date.UTC(2026,11,8),zero);assert.equal(first.releaseMonth,MONTH);assert.equal(first.made,Date.UTC(2026,11,8));assert.equal(grocery(first).peopleRounded,25);
  assert.equal(db.sql.exec("SELECT name FROM sqlite_master WHERE name IN ('research_dirty','research_release')").toArray().length,0);
  deleteResearch(db,ids[0]!);assert.equal(db.sql.exec('SELECT * FROM research_rows WHERE id=?',ids[0]!).toArray().length,0);assert.equal(storeResearch(db,ids[0]!,rows(),NOW),false);
  updateResearchProfile(db,ids[1]!,{age:"65+"},NOW,1);storeResearch(db,ids[2]!,rows(1),NOW);pruneResearch(db,NOW);
  assert.deepEqual(researchReport(db,q,NOW,positive),first);
  for(const id of ids.slice(1))storeResearch(db,id,rows(10000,{},"2027-01"),Date.UTC(2027,0,7),2);
  assert.deepEqual(researchReport(db,q,Date.UTC(2027,0,7,23,59,59)),first);
  const next=researchReport(db,q,Date.UTC(2027,0,8),zero);assert.equal(next.releaseMonth,"2027-01");assert.equal(next.from,"2026-10");assert.equal(next.to,"2026-12");assert.equal(grocery(next).peopleRounded,20);assert.equal(db.sql.exec('SELECT * FROM research_releases').toArray().length,1);
});

test("an empty release is also frozen; random failure saves no partial release",()=>{
  const db=sqlite();const empty=researchReport(db,q,NOW);for(let i=0;i<20;i++)storeResearch(db,newId(),rows(),NOW);assert.deepEqual(researchReport(db,q,NOW),empty);
  const full=seed(20).db;assert.throws(()=>researchReport(full,q,NOW,()=>{throw Error("invented RNG failure");}));assert.equal(full.sql.exec('SELECT * FROM research_releases').toArray().length,0);assert.equal(grocery(researchReport(full,q,NOW,zero)).peopleRounded,20);
});

test("a 3-month-only cohort is capped from its own months; inconsistent profiles use the latest month consistently",()=>{
  const db=sqlite();for(let i=0;i<20;i++){const r=rows(50000).slice(-3);r[0]!.answers={age:"65+"};storeResearch(db,newId(),r,NOW);}
  const three=researchReport(db,{...q,dimensions:["age"]},NOW,zero);assert.equal(grocery(three).average,50000);assert.equal(grocery(three).margin,7500);assert.deepEqual(grocery(three).group,[null]);assert.deepEqual(researchReport(db,{...q,months:12},NOW).figures,[]);
});
