/** C58: account-local consent/deletion link, and separate anonymous registry storage. Assessment 1.29. */
import { isId, newId } from "../core/ids";
import type { Db } from "./chunks";
import { DIMENSIONS, SPENDING, MIN_PEOPLE, RESEARCH_HASH, RESEARCH_VERSION, monthAt, shiftMonth, type Demographics, type ResearchRow, type ResearchQuery, type ResearchReport } from "./research-schema";
function local(db: Db): void {
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_link (one INTEGER PRIMARY KEY CHECK(one = 1), id TEXT NOT NULL, since TEXT NOT NULL, leaving INTEGER NOT NULL)');
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_consents (n INTEGER PRIMARY KEY, at INTEGER NOT NULL, version INTEGER NOT NULL, hash TEXT NOT NULL, lang TEXT NOT NULL, choice TEXT NOT NULL, app TEXT NOT NULL)');
}
export function researchOf(db: Db): {id: string; since: string; leaving: boolean} | null {
  if (!db.sql.exec("SELECT name FROM sqlite_master WHERE name = 'research_link'").toArray().length) return null;
  const r = db.sql.exec('SELECT id, since, leaving FROM research_link WHERE one = 1').toArray()[0];
  return r ? {id:String(r.id),since:String(r.since),leaving:r.leaving === 1} : null;
}
export function joinResearch(db: Db, body: Record<string,unknown>, now: number): boolean {
  if (Object.keys(body).sort().join() !== "app,hash,lang,version" || (body.lang !== "zh" && body.lang !== "en") || body.hash !== RESEARCH_HASH[body.lang] || body.version !== RESEARCH_VERSION || typeof body.app !== "string" || !/^[A-Za-z0-9.-]{1,40}$/.test(body.app)) return false;
  local(db);
  return db.atomically(() => {
    const before = researchOf(db);
    if (before?.leaving) return false;
    if (before) return true;
    db.sql.exec('INSERT INTO research_link (one,id,since,leaving) VALUES (1,?,?,0)',newId(),monthAt(now));
    db.sql.exec('INSERT INTO research_consents (at,version,hash,lang,choice,app) VALUES (?,?,?,?,?,?)',now,RESEARCH_VERSION,body.hash as string,body.lang as string,"agreed",body.app as string);
    return true;
  });
}
/** Disable before the RPC. A durable link remains until deletion succeeds, for retry after lost replies/restarts. */
export function leavingResearch(db: Db, now: number): void {
  const link = researchOf(db);
  if (!link || link.leaving) return;
  local(db);
  db.atomically(() => {
    db.sql.exec('UPDATE research_link SET leaving = 1 WHERE one = 1');
    const consent = db.sql.exec('SELECT version,hash,lang,app FROM research_consents ORDER BY n DESC LIMIT 1').toArray()[0]!;
    db.sql.exec('INSERT INTO research_consents (at,version,hash,lang,choice,app) VALUES (?,?,?,?,?,?)',now,Number(consent.version),String(consent.hash),String(consent.lang),"withdrawn",String(consent.app));
  });
}
export function researchDeleted(db: Db, id: string): void { db.sql.exec('DELETE FROM research_link WHERE id = ? AND leaving = 1', id); }
function tables(db: Db): void {
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_rows (id TEXT NOT NULL, month TEXT NOT NULL, currency TEXT NOT NULL, answers TEXT NOT NULL, totals TEXT NOT NULL, PRIMARY KEY(id,month,currency)) WITHOUT ROWID');
  // Only an opaque revoked id, retained to prevent an in-flight contribution from resurrecting deleted data.
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_revoked (id TEXT PRIMARY KEY) WITHOUT ROWID');
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_dirty (cell TEXT NOT NULL,id TEXT NOT NULL,PRIMARY KEY(cell,id)) WITHOUT ROWID');
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_versions (id TEXT PRIMARY KEY,version INTEGER NOT NULL) WITHOUT ROWID');
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_release (cell TEXT PRIMARY KEY, data TEXT NOT NULL) WITHOUT ROWID');
}
const signature = (currency: string, answers: Demographics) => JSON.stringify([currency,...DIMENSIONS.map(d=>answers[d] ?? null)]);
/** A cell already shown counts who changed since, so its next figure can't be subtracted from the last one. A cell never
 * shown keeps no trace of who changed: there is nothing to subtract from (C58 review). */
function dirty(db: Db, cell: string, id: string): void {
  const shown=db.sql.exec('SELECT cell FROM research_release').toArray().map(r=>String(r.cell)).filter(c=>c.slice(7)===cell);
  if(!shown.length) return;
  db.sql.exec('INSERT OR IGNORE INTO research_dirty (cell,id) VALUES (?,?)',cell,id);
  for(const c of shown) db.sql.exec("UPDATE research_release SET data = '' WHERE cell = ?",c);
}
export function storeResearch(db: Db, id: string, rows: ResearchRow[], now: number, revision=0): boolean {
  if (!isId(id)) throw new Error("research id");
  tables(db);
  return db.atomically(() => {
    if (db.sql.exec('SELECT 1 FROM research_revoked WHERE id = ?',id).toArray().length) return false;
    const currencies=new Set([...db.sql.exec('SELECT DISTINCT currency FROM research_rows WHERE id=?',id).toArray().map(r=>String(r.currency)),...rows.map(r=>r.currency)]);
    if(currencies.size>8)return false;
    const version=Number(db.sql.exec('SELECT version FROM research_versions WHERE id=?',id).toArray()[0]?.version ?? 0);
    if(revision<version)return false;
    db.sql.exec('INSERT INTO research_versions (id,version) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version',id,revision);
    for (const r of rows) {
      const before = db.sql.exec('SELECT answers,totals FROM research_rows WHERE id = ? AND month = ? AND currency = ?',id,r.month,r.currency).toArray()[0];
      const answers = JSON.stringify(DIMENSIONS.reduce<Demographics>((a,d)=>{if(r.answers[d]) a[d]=r.answers[d];return a;},{})), totals = JSON.stringify(r.totals);
      if (before?.answers === answers && before.totals === totals) continue;
      if (before) dirty(db,signature(r.currency,JSON.parse(String(before.answers)) as Demographics),id);
      dirty(db,signature(r.currency,r.answers),id);
      db.sql.exec('INSERT INTO research_rows (id,month,currency,answers,totals) VALUES (?,?,?,?,?) ON CONFLICT(id,month,currency) DO UPDATE SET answers=excluded.answers,totals=excluded.totals',id,r.month,r.currency,answers,totals);
    }
    pruneResearch(db,now);
    return true;
  });
}
export function deleteResearch(db: Db, id: string): void {
  if (!isId(id)) throw new Error("research id");
  tables(db);
  db.atomically(() => {
    // Their changes still count toward a shown cell's 20, but under a new random id for each cell: nothing kept here
    // links their survey answers to the revoked id, or their cells to each other (C58 review).
    const cells=new Set(db.sql.exec('SELECT cell FROM research_dirty WHERE id = ?',id).toArray().map(r=>String(r.cell)));
    for (const r of db.sql.exec('SELECT currency,answers FROM research_rows WHERE id = ?',id).toArray()) cells.add(signature(String(r.currency),JSON.parse(String(r.answers)) as Demographics));
    db.sql.exec('DELETE FROM research_dirty WHERE id = ?',id);
    for (const cell of cells) dirty(db,cell,newId());
    db.sql.exec('INSERT OR IGNORE INTO research_revoked (id) VALUES (?)',id);
    db.sql.exec('DELETE FROM research_rows WHERE id = ?',id);
    db.sql.exec('DELETE FROM research_versions WHERE id = ?',id);
  });
}
export function pruneResearch(db: Db, now: number): void {
  tables(db);
  db.sql.exec('DELETE FROM research_rows WHERE month < ?',shiftMonth(monthAt(now),-13));
  // Release keys include the closed month; previous periods can never be fetched again.
  for (const r of db.sql.exec('SELECT cell FROM research_release').toArray()) if (!String(r.cell).startsWith(monthAt(now))) db.sql.exec('DELETE FROM research_release WHERE cell = ?',String(r.cell));
}
type Leaf = {currency:string;answers:Demographics;people:Map<string,Map<string,Record<string,number>>>};
/** Conservative release: full seven-dimensional cells and one common 12-month cohort for either period.
 * Any small/incomplete/changed leaf withholds the entire currency, including its marginal totals.
 * An existing leaf is republished only after 20 different contributors changed, limiting temporal differencing.
 */
export function researchReport(db: Db, query: ResearchQuery, now: number): ResearchReport {
  tables(db); pruneResearch(db,now);
  const current=monthAt(now), from=shiftMonth(current,-query.months), to=shiftMonth(current,-1), earliest=shiftMonth(current,-12);
  const leaves=new Map<string,Leaf>();
  for (const r of db.sql.exec('SELECT id,month,currency,answers,totals FROM research_rows WHERE month >= ? AND month < ?',earliest,current).toArray()) {
    const answers=JSON.parse(String(r.answers)) as Demographics, currency=String(r.currency), key=signature(currency,answers);
    const leaf=leaves.get(key) ?? {currency,answers,people:new Map()};
    const months=leaf.people.get(String(r.id)) ?? new Map();months.set(String(r.month),JSON.parse(String(r.totals)) as Record<string,number>);leaf.people.set(String(r.id),months);leaves.set(key,leaf);
  }
  const blocked=new Set<string>();
  const releases: {leaf:Leaf;n:number;totals:Record<string,number>}[]=[];
  for (const [key,leaf] of leaves) {
    const releaseKey=current+key, n=leaf.people.size;
    const changed=Number(db.sql.exec('SELECT COUNT(*) AS n FROM research_dirty WHERE cell = ?',key).toArray()[0]?.n ?? 0);
    const previous=db.sql.exec('SELECT data FROM research_release WHERE cell = ?',releaseKey).toArray()[0];
    if(n < MIN_PEOPLE || [...leaf.people.values()].some(m=>m.size !== 12) || (previous && changed > 0 && changed < MIN_PEOPLE)) {blocked.add(leaf.currency);continue;}
    // No raw person/id reaches the report or the export. Each category uses the same people, zeros included.
    let data: {n:number;three:Record<string,number>;twelve:Record<string,number>};
    if(previous && changed === 0) data=JSON.parse(String(previous.data)) as typeof data;
    else {
      const sum=(start:string)=>Object.fromEntries(SPENDING.map(c=>[c,[...leaf.people.values()].reduce((all,m)=>all+[...m].filter(([month])=>month>=start).reduce((s,[,t])=>s+BigInt(t[c]!),0n),0n).toString()]));
      const average=(start:string,months:number)=>Object.fromEntries(Object.entries(sum(start)).map(([c,s])=>[c,Number(BigInt(s))/n/months]));
      data={n,three:average(shiftMonth(current,-3),3),twelve:average(earliest,12)};
      db.sql.exec('INSERT INTO research_release (cell,data) VALUES (?,?) ON CONFLICT(cell) DO UPDATE SET data=excluded.data',releaseKey,JSON.stringify(data));
      db.sql.exec('DELETE FROM research_dirty WHERE cell = ?',key);
    }
    releases.push({leaf,n:data.n,totals:query.months === 3 ? data.three : data.twelve});
  }
  // A removed fine cell must not become an implicit "all others" subtraction from an earlier release.
  for(const r of db.sql.exec('SELECT cell,COUNT(*) AS n FROM research_dirty GROUP BY cell').toArray()) {
    const key=String(r.cell);
    if(!leaves.has(key) && Number(r.n)<MIN_PEOPLE && db.sql.exec('SELECT 1 FROM research_release WHERE cell = ?',current+key).toArray().length) blocked.add(String((JSON.parse(key) as unknown[])[0]));
  }
  const grouped=new Map<string,{group:(string|null)[];currency:string;n:number;totals:Record<string,number>}>();
  for(const {leaf,n,totals} of releases) {
    if(blocked.has(leaf.currency)) continue;
    const group=query.dimensions.map(d=>leaf.answers[d] ?? null), key=JSON.stringify([leaf.currency,group]);
    const g=grouped.get(key) ?? {group,currency:leaf.currency,n:0,totals:Object.fromEntries(SPENDING.map(c=>[c,0]))};
    g.n+=n;for(const c of SPENDING) g.totals[c]!+=totals[c]!*n;grouped.set(key,g);
  }
  return {from,to,months:query.months,dimensions:query.dimensions,suppressed:blocked.size>0,figures:[...grouped.values()].flatMap(g=>SPENDING.map(category=>({group:g.group,currency:g.currency,category,contributors:g.n,average:Math.round(g.totals[category]!/g.n)})))};
}

export function queueResearchProfile(db:Db,answers:Demographics):void {
  const link=researchOf(db);if(!link || link.leaving)return;
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_profile_pending (one INTEGER PRIMARY KEY CHECK(one=1), delivery TEXT NOT NULL,id TEXT NOT NULL,answers TEXT NOT NULL,revision INTEGER NOT NULL)');
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_profile_seq (one INTEGER PRIMARY KEY CHECK(one=1),n INTEGER NOT NULL)');
  db.sql.exec('INSERT INTO research_profile_seq (one,n) VALUES(1,1) ON CONFLICT(one) DO UPDATE SET n=n+1');
  const revision=profileRevision(db);
  db.sql.exec('INSERT INTO research_profile_pending (one,delivery,id,answers,revision) VALUES (1,?,?,?,?) ON CONFLICT(one) DO UPDATE SET delivery=excluded.delivery,id=excluded.id,answers=excluded.answers,revision=excluded.revision',newId(),link.id,JSON.stringify(answers),revision);
}
export function pendingResearchProfile(db:Db):{delivery:string;id:string;answers:Demographics;revision:number}|null {
  if(!db.sql.exec("SELECT name FROM sqlite_master WHERE name='research_profile_pending'").toArray().length)return null;
  const r=db.sql.exec('SELECT delivery,id,answers,revision FROM research_profile_pending WHERE one=1').toArray()[0];
  return r?{delivery:String(r.delivery),id:String(r.id),answers:JSON.parse(String(r.answers)) as Demographics,revision:Number(r.revision)}:null;
}
export function profileDelivered(db:Db,delivery:string):void { db.sql.exec('DELETE FROM research_profile_pending WHERE delivery=?',delivery); }
export function updateResearchProfile(db:Db,id:string,answers:Demographics,now:number,revision:number):void {
  tables(db);
  const rows=db.sql.exec('SELECT month,currency,totals FROM research_rows WHERE id=?',id).toArray().map(r=>({month:String(r.month),currency:String(r.currency),totals:JSON.parse(String(r.totals)) as Record<string,number>,answers}));
  storeResearch(db,id,rows,now,revision);
}

export function profileRevision(db:Db):number {
  if(!db.sql.exec("SELECT name FROM sqlite_master WHERE name='research_profile_seq'").toArray().length)return 0;
  return Number(db.sql.exec('SELECT n FROM research_profile_seq WHERE one=1').toArray()[0]?.n ?? 0);
}
