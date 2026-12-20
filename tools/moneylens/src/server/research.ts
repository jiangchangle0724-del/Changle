/** C58: account-local consent/deletion link, and separate registry storage. Assessments 1.29–1.31. */
import { buildRelease, type Release, type RandomBits } from "./research-release";
import { isId, newId } from "../core/ids";
import type { Db } from "./chunks";
import { DIMENSIONS, RESEARCH_HASH, RESEARCH_VERSION, monthAt, shiftMonth, type Demographics, type ResearchRow, type ResearchQuery, type ResearchReport } from "./research-schema";
function local(db: Db): void {
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_link (one INTEGER PRIMARY KEY CHECK(one = 1), id TEXT NOT NULL, since TEXT NOT NULL, leaving INTEGER NOT NULL)');
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_consents (n INTEGER PRIMARY KEY, at INTEGER NOT NULL, version INTEGER NOT NULL, hash TEXT NOT NULL, lang TEXT NOT NULL, choice TEXT NOT NULL, app TEXT NOT NULL)');
}
export function researchOf(db: Db): {id: string; since: string; leaving: boolean; again: boolean} | null {
  if (!db.sql.exec("SELECT name FROM sqlite_master WHERE name = 'research_link'").toArray().length) return null;
  const r = db.sql.exec('SELECT id, since, leaving FROM research_link WHERE one = 1').toArray()[0];
  return r ? {id:String(r.id),since:String(r.since),leaving:r.leaving === 1,again:Number(db.sql.exec('SELECT version FROM research_consents ORDER BY n DESC LIMIT 1').toArray()[0]?.version ?? 0) !== RESEARCH_VERSION} : null;
}
export function joinResearch(db: Db, body: Record<string,unknown>, now: number): boolean {
  if (Object.keys(body).sort().join() !== "app,hash,lang,version" || (body.lang !== "zh" && body.lang !== "en") || body.hash !== RESEARCH_HASH[body.lang] || body.version !== RESEARCH_VERSION || typeof body.app !== "string" || !/^[A-Za-z0-9.-]{1,40}$/.test(body.app)) return false;
  local(db);
  return db.atomically(() => {
    const before = researchOf(db);
    if (before?.leaving) return false;
    if (before && !before.again) return true;
    if (!before) db.sql.exec('INSERT INTO research_link (one,id,since,leaving) VALUES (1,?,?,0)',newId(),monthAt(now));
    db.sql.exec('INSERT INTO research_consents (at,version,hash,lang,choice,app) VALUES (?,?,?,?,?,?)',now,RESEARCH_VERSION,body.hash as string,body.lang as string,"agreed",body.app as string);
    queueResearchConsent(db,researchOf(db)!.id);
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
export function researchDeleted(db: Db, id: string): void {
  db.sql.exec('DELETE FROM research_link WHERE id = ? AND leaving = 1', id);
  if(pendingResearchConsent(db)?.id===id) db.sql.exec('DELETE FROM research_consent_pending WHERE id=?',id);
}
/** Durable account-local outbox: lost replies retry the same delivery, independently of ordinary use. */
function queueResearchConsent(db:Db,id:string):void {
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_consent_pending (one INTEGER PRIMARY KEY CHECK(one=1),delivery TEXT NOT NULL,id TEXT NOT NULL,version INTEGER NOT NULL)');
  db.sql.exec('INSERT INTO research_consent_pending (one,delivery,id,version) VALUES (1,?,?,?) ON CONFLICT(one) DO UPDATE SET delivery=excluded.delivery,id=excluded.id,version=excluded.version',newId(),id,RESEARCH_VERSION);
}
export function pendingResearchConsent(db:Db):{delivery:string;id:string;version:number}|null {
  if(!db.sql.exec("SELECT name FROM sqlite_master WHERE name='research_consent_pending'").toArray().length)return null;
  const r=db.sql.exec('SELECT delivery,id,version FROM research_consent_pending WHERE one=1').toArray()[0];
  return r?{delivery:String(r.delivery),id:String(r.id),version:Number(r.version)}:null;
}
export function consentDelivered(db:Db,delivery:string):void { db.sql.exec('DELETE FROM research_consent_pending WHERE delivery=?',delivery); }
/** No account or time. Late delivery cannot downgrade or revive a revoked contributor. */
export function setResearchConsent(db:Db,id:string,version:number):void {
  if(!isId(id) || !Number.isInteger(version) || version<1 || version>RESEARCH_VERSION)throw new Error('research consent');
  tables(db);
  db.atomically(()=>{
    if(db.sql.exec('SELECT 1 FROM research_revoked WHERE id=?',id).toArray().length)return;
    db.sql.exec('INSERT INTO research_consent (id,version) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET version=MAX(version,excluded.version)',id,version);
  });
}
function tables(db: Db): void {
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_rows (id TEXT NOT NULL, month TEXT NOT NULL, currency TEXT NOT NULL, answers TEXT NOT NULL, totals TEXT NOT NULL, PRIMARY KEY(id,month,currency)) WITHOUT ROWID');
  // Only an opaque revoked id, retained to prevent an in-flight contribution from resurrecting deleted data.
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_revoked (id TEXT PRIMARY KEY) WITHOUT ROWID');
  db.sql.exec('DROP TABLE IF EXISTS research_dirty');
  db.sql.exec('DROP TABLE IF EXISTS research_release');
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_versions (id TEXT PRIMARY KEY,version INTEGER NOT NULL) WITHOUT ROWID');
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_consent (id TEXT PRIMARY KEY,version INTEGER NOT NULL) WITHOUT ROWID');
  db.sql.exec('CREATE TABLE IF NOT EXISTS research_releases (month TEXT PRIMARY KEY, made INTEGER, data TEXT, consent_version INTEGER NOT NULL DEFAULT 1)');
  if(!db.sql.exec('PRAGMA table_info(research_releases)').toArray().some(r=>r.name==='consent_version')) db.sql.exec('ALTER TABLE research_releases ADD COLUMN consent_version INTEGER NOT NULL DEFAULT 1');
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
    db.sql.exec('INSERT OR IGNORE INTO research_revoked (id) VALUES (?)',id);
    db.sql.exec('DELETE FROM research_rows WHERE id = ?',id);
    db.sql.exec('DELETE FROM research_versions WHERE id = ?',id);
    db.sql.exec('DELETE FROM research_consent WHERE id = ?',id);
  });
}
export function pruneResearch(db: Db, now: number): void {
  tables(db);
  db.sql.exec('DELETE FROM research_rows WHERE month < ?',shiftMonth(monthAt(now),-13));
}

/** Synchronous transaction: the complete release is stored once, even when it contains no figures.
 * Contributions, profile edits and deletion never invalidate it. Only making the next release removes it. */
export function releaseResearch(db: Db, now: number, random?: RandomBits): void {
  tables(db);
  const month = monthAt(now);
  if (new Date(now).getUTCDate() < 8) return;
  db.atomically(() => {
    if (db.sql.exec('SELECT 1 FROM research_releases WHERE month = ?',month).toArray().length) return;
    const rows = db.sql.exec('SELECT r.id,r.month,r.currency,r.answers,r.totals FROM research_rows r JOIN research_consent c ON c.id=r.id WHERE c.version = ? AND r.month >= ? AND r.month < ?',RESEARCH_VERSION,shiftMonth(month,-12),month).toArray();
    const data = buildRelease(rows.map(r=>({id:String(r.id),month:String(r.month),currency:String(r.currency),answers:JSON.parse(String(r.answers)) as Demographics,totals:JSON.parse(String(r.totals)) as Record<string,number>})),month,random);
    db.sql.exec('INSERT INTO research_releases (month,made,data,consent_version) VALUES (?,?,?,?)',month,now,JSON.stringify(data),RESEARCH_VERSION);
    db.sql.exec('DELETE FROM research_releases WHERE month <> ?',month);
  });
}

export function researchReport(db: Db, query: ResearchQuery, now: number, random?: RandomBits): ResearchReport {
  pruneResearch(db,now);
  releaseResearch(db,now,random);
  const row = db.sql.exec('SELECT month,made,data FROM research_releases WHERE consent_version = ? ORDER BY month DESC LIMIT 1',RESEARCH_VERSION).toArray()[0];
  if (!row) return {...query,from:"",to:"",releaseMonth:null,made:null,figures:[]};
  const month = String(row.month), data = JSON.parse(String(row.data)) as Release;
  const dimensions = [...query.dimensions].sort();
  const table = data.find(t=>t.months===query.months && t.dimensions.join()===dimensions.join())!;
  // queryOf canonicalizes public queries; keeping canonical order here also protects internal callers.
  return {from:shiftMonth(month,-query.months),to:shiftMonth(month,-1),months:query.months,dimensions,releaseMonth:month,made:Number(row.made),figures:table.figures};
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
