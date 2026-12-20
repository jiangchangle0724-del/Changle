// Invented data only. Exercise aggregation, retention, quotas and authorization independently.
import assert from "node:assert/strict";
import test from "node:test";
import { newId } from "../src/core/ids";
import { act, signIn } from "../src/server/account";
import { configOf } from "../src/server/gate";
import { hashOf, newToken } from "../src/server/sessions";
import { addFeedback, addUsage, feedbackOf, monthsAgo, ownerView, pruneUsage, signupReady, takeFeedback, takeUsage, usageTables } from "../src/server/usage";
import { sqlite } from "./sqlremote";
import { accountWays, request } from "./accounthelp";
import { registryTables } from "../src/server/registry";
import { workerModule } from "./workermod";
const now = Date.UTC(2026, 11, 13, 12);
const day = "2026-12-13";

function quotaDb() {
  const db = sqlite();
  db.sql.exec('CREATE TABLE sessions (id TEXT PRIMARY KEY)');
  db.sql.exec('INSERT INTO sessions VALUES (?)', 'invented-session');
  return db;
}
test("usage writes once per event/source per flush and contains no identity fields", () => {
  const db = sqlite(); usageTables(db);
  let writes = 0;
  const counted = {...db, sql: {exec(query: string, ...args: (string|number|null|ArrayBuffer)[]) { if (query.startsWith('INSERT INTO usage')) writes++; return db.sql.exec(query,...args); }}};
  addUsage(counted, [{day,event:"lines-opened",source:"",n:3},{day,event:"signup",source:"wx",n:1}]);
  assert.equal(writes,2);
  addUsage(counted, [{day,event:"lines-opened",source:"",n:4},{day,event:"signup",source:"qr",n:2}]);
  assert.equal(writes,4);
  const view = ownerView(db,now);
  assert.deepEqual(view.usage,[{day,event:"lines-opened",source:"",n:7},{day,event:"signup",source:"qr",n:2},{day,event:"signup",source:"wx",n:1}]);
  assert.deepEqual(db.sql.exec("SELECT name FROM pragma_table_info('usage')").toArray().map(x=>x.name),["day","event","source","n"]);
});
test("usage drops unknown/invalid counts, caps total and keeps source only on signup", () => {
  const db=quotaDb();
  assert.deepEqual(takeUsage(db,'invented-session',{signup:1,from:'wx'},now),[]); // before first vault
  signupReady(db,true);
  assert.deepEqual(takeUsage(db,'invented-session',{signup:2,'lines-opened':7,from:'wx',financial:999,invalid:2,'goal-set':1.5,'budget-set':-1},now),[{day,event:'lines-opened',source:'',n:7},{day,event:'signup',source:'wx',n:1}]);
  assert.deepEqual(takeUsage(db,'invented-session',{signup:1,from:'qr'},now),[]);
  assert.deepEqual(takeUsage(db,'invented-session',{'lines-opened':Number.MAX_SAFE_INTEGER,from:'wx'},now),[{day,event:'lines-opened',source:'',n:992}]);
  assert.deepEqual(takeUsage(db,'invented-session',{'import-saved':1},now),[]);
  assert.deepEqual(takeUsage(db,'invented-session',{'import-saved':1},now-60_000),[]);
  assert.equal(takeUsage(db,'invented-session',{'import-saved':1},now+86_400_000)[0]?.n,1);
});
test("source strictly validated, signup replay singleton persists", () => {
  for(const from of ['too-long-for-a-valid-source','card account','https://xhs','']) {
    const db=quotaDb();signupReady(db,true);
    assert.equal(takeUsage(db,'invented-session',{signup:1,from},now)[0]?.source,'');
    signupReady(db,true);
    assert.deepEqual(takeUsage(db,'invented-session',{signup:1,from:'wx'},now),[]);
  }
});
test("feedback boundaries and quotas: five per session per day", () => {
  const base={text:'编的意见',lang:'zh',version:'0.1.0'};
  assert.ok(feedbackOf({...base,text:'字'.repeat(1000),contact:'a'.repeat(100)},now));
  for(const body of [{...base,text:''},{...base,text:'  '},{...base,text:'a'.repeat(1001)},{...base,contact:'a'.repeat(101)},{...base,lang:'fr'},{...base,version:'with spaces'}]) assert.equal(feedbackOf(body,now),null);
  const db=quotaDb();for(let n=0;n<5;n++) assert.equal(takeFeedback(db,'invented-session',now),true);
  assert.equal(takeFeedback(db,'invented-session',now),false);
  assert.equal(takeFeedback(db,'invented-session',now-60_000),false);
  assert.equal(takeFeedback(db,'invented-session',now+86_400_000),true);
});
test("registry alarm pruning uses 13 and24 calendar months; owner view30days and latest200", () => {
  const db=sqlite();usageTables(db);
  addUsage(db,[{day:'2025-11-12',event:'lines-opened',source:'',n:1},{day:'2025-11-13',event:'lines-opened',source:'',n:1},{day:'2026-11-13',event:'lines-opened',source:'',n:1},{day:'2026-11-14',event:'lines-opened',source:'',n:1},{day,event:'lines-opened',source:'',n:2}]);
  const sample={text:'invented',contact:'',lang:'en' as const,version:'0.1.0'};
  addFeedback(db,{...sample,day:'2024-12-12'});addFeedback(db,{...sample,day:'2024-12-13'});
  pruneUsage(db,now);
  assert.equal(db.sql.exec('SELECT COUNT(*) AS n FROM usage').toArray()[0]?.n,4);
  assert.equal(db.sql.exec('SELECT COUNT(*) AS n FROM feedback').toArray()[0]?.n,1);
  assert.equal(ownerView(db,now).usage.length,2);
  for(let n=0;n<205;n++) addFeedback(db,{...sample,day,text:'invented-'+n});
  const feedback=ownerView(db,now).feedback;
  assert.equal(feedback.length,200);assert.equal(feedback[0]?.text,'invented-204');assert.equal(feedback[199]?.text,'invented-5');
  assert.equal(monthsAgo(Date.UTC(2028,1,29),24),'2026-02-28');
});
test("owner authority follows accounts service, requires session and returns only registry work", async () => {
  const db=sqlite();const account='uinvented1';const hash=(await hashOf(newToken()))!;const session=newId();
  const config=configOf({ORIGIN:'https://money.changle.test',GATE:'list',ALLOWED_ACCOUNTS:account,CONSENT:'off'})!;
  const made={account,hash,session,label:'Invented device',owner:false};
  assert.equal(signIn(db,made,now,config.gate),'ok');
  const asked={account,hash,action:'owner',body:new TextEncoder().encode('{}')};
  assert.deepEqual(act(db,asked,now,config),act(db,{...asked,action:'unknown'},now,config));
  assert.equal(act(db,{...asked,hash:(await hashOf(newToken()))!},now,config).status,401);
  assert.equal(act(db,{...asked,action:'vault'},now,config).json?.owner,undefined);
  assert.equal(signIn(db,{...made,hash:(await hashOf(newToken()))!,owner:true,session:newId()},now,config.gate),'ok');
  assert.equal(act(db,{...asked,action:'vault'},now,config).json?.owner,true);
  assert.deepEqual(act(db,asked,now,config),{status:200,registry:{kind:'owner'}});
});
test("first vault signup survives later vault reads and cannot replay", async () => {
  const db=sqlite();const account='uinvented1';const hash=(await hashOf(newToken()))!;const session=newId();
  const config=configOf({ORIGIN:'https://money.changle.test',GATE:'list',ALLOWED_ACCOUNTS:account,CONSENT:'off'})!;
  assert.equal(signIn(db,{account,hash,session,label:'Invented device',owner:false},now,config.gate),'ok');
  const call=async(action:string,body:object)=>request(db,{account,hash,action,body:new TextEncoder().encode(JSON.stringify(body))},now,config);
  assert.equal((await call('usage',{signup:1,from:'wx'})).registry,undefined);
  assert.equal((await call('vault/start',{vault:newId(),ways:accountWays()})).status,200);
  assert.equal((await call('vault',{})).status,200);
  const signup=await call('usage',{signup:1,from:'wx'});
  assert.equal(signup.registry?.kind,'usage');
  assert.equal((await call('usage',{signup:1,from:'qr'})).registry,undefined);
});

test("registry actions restore lost alarms and retention continues with no accounts", async () => {
  type Registry = {usage(rows: unknown[]):Promise<void>;feedback(row:unknown):Promise<void>;alarm():Promise<void>};
  const {Registry}=await workerModule() as {Registry:new(ctx:object,env:object)=>Registry};
  const db=sqlite();registryTables(db);usageTables(db);
  const at=Date.now();const old='2001-01-01';
  let wake:number|null=null;
  const storage={sql:db.sql,transactionSync:<T>(f:()=>T)=>db.atomically(f),getAlarm:async()=>wake,setAlarm:async(n:number)=>{wake=n;}};
  const env={ORIGIN:'https://money.changle.test',GATE:'closed',CLOSING:'2026-01-01'};
  // Closing is already due; all account databases are gone, anonymous rows remain.
  db.sql.exec('INSERT INTO closing (one, at, seen) VALUES (1, ?, ?)',Date.UTC(2026,0,1,8),Date.UTC(2025,0,1));
  const registry=new Registry({storage},env);
  await registry.usage([{day:old,event:'lines-opened',source:'',n:1}]);
  assert.ok(wake!==null&&wake>=at+7*86_400_000);
  wake=null;
  await registry.feedback({day:old,text:'invented old',contact:'',lang:'en',version:'0.1.0'});
  assert.ok(wake!==null);
  await registry.alarm();
  assert.ok(wake!==null&&wake>=at+7*86_400_000);
  assert.equal(db.sql.exec('SELECT COUNT(*) AS n FROM usage').toArray()[0]?.n,0);
  assert.equal(db.sql.exec('SELECT COUNT(*) AS n FROM feedback').toArray()[0]?.n,0);
});
test("owner read revoked while registry waits exposes no registry contents", async () => {
  type Vault={fetch(request:Request):Promise<Response>};
  const {VaultDO}=await workerModule() as {VaultDO:new(ctx:object,env:object)=>Vault};
  const db=sqlite();const account='uinvented1';const hash=(await hashOf(newToken()))!;const liveNow=Date.now();
  const env={ORIGIN:'https://money.changle.test',GATE:'list',ALLOWED_ACCOUNTS:account,CONSENT:'off'};
  const config=configOf(env)!;
  assert.equal(signIn(db,{account,hash,session:newId(),label:'Invented device',owner:true},liveNow,config.gate),'ok');
  let release:(()=>void)|undefined;
  const registry={owner:async()=>{await new Promise<void>(resolve=>{release=resolve;});return {usage:[{day:'2026-12-13',event:'lines-opened',source:'',n:99}],feedback:[]};}};
  const vault=new VaultDO({storage:{sql:db.sql,transactionSync:<T>(f:()=>T)=>db.atomically(f)}},{...env,REGISTRY:{idFromName:(x:string)=>x,get:()=>registry}});
  const pending=vault.fetch(new Request('https://vault.internal/owner',{method:'POST',headers:{'x-ml-account':account,'x-ml-hash':hash},body:'{}'}));
  for(let n=0;n<20&&!release;n++) await new Promise(resolve=>setImmediate(resolve));
  assert.ok(release);
  db.sql.exec('DELETE FROM sessions');
  release();
  const response=await pending;
  assert.equal(response.status,401);
  assert.deepEqual(await response.json(),{ok:false,why:'signed-out'});
});
