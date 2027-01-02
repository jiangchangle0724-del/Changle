// The database's tables, made by the Worker itself: the numbered files in migrations/, each applied
// once, in order (the same way as 玩什么, tools/events/src/schema.ts). Nothing to run by hand.
import { together } from "./together";
import m0001 from "../../migrations/0001_init.sql";
import m0002 from "../../migrations/0002_notices.sql";
import m0003 from "../../migrations/0003_test_shop_address.sql";
import m0004 from "../../migrations/0004_applications.sql";
import m0005 from "../../migrations/0005_photos.sql";
import m0006 from "../../migrations/0006_listed.sql";
import m0007 from "../../migrations/0007_case.sql";
import m0008 from "../../migrations/0008_arrived.sql";
import m0009 from "../../migrations/0009_look.sql";
import m0010 from "../../migrations/0010_store.sql";
import m0011 from "../../migrations/0011_variant.sql";
import m0012 from "../../migrations/0012_post.sql";
import m0013 from "../../migrations/0013_track.sql";
import m0014 from "../../migrations/0014_compare.sql";
import m0015 from "../../migrations/0015_photos.sql";
import m0016 from "../../migrations/0016_reviews.sql";
import m0017 from "../../migrations/0017_review_notice.sql";
import m0018 from "../../migrations/0018_deals.sql";
import m0019 from "../../migrations/0019_sales.sql";
import m0020 from "../../migrations/0020_multi.sql";
import m0021 from "../../migrations/0021_news.sql";
import m0022 from "../../migrations/0022_summary.sql";
import m0023 from "../../migrations/0023_push.sql";
import m0024 from "../../migrations/0024_push_goods.sql";
import m0025 from "../../migrations/0025_push_shops.sql";
import m0026 from "../../migrations/0026_review_photos.sql";
import m0027 from "../../migrations/0027_slots.sql";
import m0028 from "../../migrations/0028_slot_told.sql";
import m0029 from "../../migrations/0029_stamps.sql";
import m0030 from "../../migrations/0030_gifts.sql";
import m0031 from "../../migrations/0031_helpful.sql";
import m0032 from "../../migrations/0032_invites.sql";
import m0033 from "../../migrations/0033_invite_gifts.sql";
import m0034 from "../../migrations/0034_review_ask.sql";
import m0035 from "../../migrations/0035_customer_notes.sql";
import m0036 from "../../migrations/0036_questions.sql";
import m0037 from "../../migrations/0037_issues.sql";
import m0038 from "../../migrations/0038_order_steps.sql";
import m0039 from "../../migrations/0039_announce.sql";
import m0040 from "../../migrations/0040_refunded.sql";
import m0041 from "../../migrations/0041_opens.sql";
import m0042 from "../../migrations/0042_helpers.sql";
import m0043 from "../../migrations/0043_here.sql";
import m0044 from "../../migrations/0044_first.sql";
import m0045 from "../../migrations/0045_source.sql";
import m0046 from "../../migrations/0046_rights.sql";
import m0047 from "../../migrations/0047_shop_facts.sql";
import m0048 from "../../migrations/0048_weight_unit.sql";
import m0049 from "../../migrations/0049_events.sql";
import m0050 from "../../migrations/0050_demo.sql";
import m0051 from "../../migrations/0051_ai_uses.sql";
import m0052 from "../../migrations/0052_search_terms.sql";
import m0053 from "../../migrations/0053_arrival_pushes.sql";
import m0054 from "../../migrations/0054_search_words.sql";
import m0055 from "../../migrations/0055_order_key.sql";
import m0056 from "../../migrations/0056_issue_photos_promo.sql";
import m0057 from "../../migrations/0057_event_order.sql";
import m0058 from "../../migrations/0058_receipts.sql";
import m0059 from "../../migrations/0059_offer_revision.sql";
import m0060 from "../../migrations/0060_order_agreement.sql";
import m0061 from "../../migrations/0061_pickup_area.sql";
import m0062 from "../../migrations/0062_merchant_retries.sql";
import m0063 from "../../migrations/0063_photo_medium.sql";
import m0064 from "../../migrations/0064_item_pack.sql";
import m0065 from "../../migrations/0065_ai_bulk_interest.sql";
import m0066 from "../../migrations/0066_set_meals.sql";
import m0067 from "../../migrations/0067_sample_orders.sql";
import m0068 from "../../migrations/0068_taxes_tips.sql";
import m0069 from "../../migrations/0069_permit_checked.sql";
import m0070 from "../../migrations/0070_bookings.sql";
import m0071 from "../../migrations/0071_words.sql";
import m0072 from "../../migrations/0072_customs.sql";
import m0073 from "../../migrations/0073_line.sql";
import m0074 from "../../migrations/0074_billed.sql";
import m0075 from "../../migrations/0075_tables.sql";
import m0076 from "../../migrations/0076_visit_reviews.sql";
import m0077 from "../../migrations/0077_tallies.sql";
import m0078 from "../../migrations/0078_came.sql";
import m0079 from "../../migrations/0079_doors.sql";
import m0080 from "../../migrations/0080_away.sql";
import m0081 from "../../migrations/0081_account.sql";
import m0082 from "../../migrations/0082_top.sql";
import m0083 from "../../migrations/0083_runs.sql";
import m0084 from "../../migrations/0084_run_customs.sql";
import m0085 from "../../migrations/0085_morning.sql";
import m0086 from "../../migrations/0086_gives.sql";
import m0087 from "../../migrations/0087_examples.sql";
import m0088 from "../../migrations/0088_waits.sql";
import m0089 from "../../migrations/0089_seats.sql";
import m0090 from "../../migrations/0090_faults.sql";
import m0091 from "../../migrations/0091_talks.sql";
import m0092 from "../../migrations/0092_example_days.sql";
import m0093 from "../../migrations/0093_written.sql";
import m0094 from "../../migrations/0094_said_paid.sql";
import m0095 from "../../migrations/0095_costs.sql";
import m0096 from "../../migrations/0096_weekly.sql";
import m0097 from "../../migrations/0097_days.sql";
import m0098 from "../../migrations/0098_example_portions.sql";
import m0099 from "../../migrations/0099_presents.sql";
import m0100 from "../../migrations/0100_talk_pictures.sql";
import m0101 from "../../migrations/0101_parties.sql";
import m0102 from "../../migrations/0102_whose.sql";
import m0103 from "../../migrations/0103_near.sql";
import m0104 from "../../migrations/0104_example_sets.sql";
import m0105 from "../../migrations/0105_sealed.sql";
import m0106 from "../../migrations/0106_answers.sql";
import m0107 from "../../migrations/0107_short.sql";
import m0108 from "../../migrations/0108_reports.sql";
import m0109 from "../../migrations/0109_had.sql";
import m0110 from "../../migrations/0110_custom_got.sql";
import m0111 from "../../migrations/0111_standing.sql";

// (a file that has been applied on the live database is never edited again: a change is a new file, added here)
const MIGRATIONS: [name: string, sql: string][] = [
  ["0001_init", m0001],
  ["0002_notices", m0002],
  ["0003_test_shop_address", m0003],
  ["0004_applications", m0004],
  ["0005_photos", m0005],
  ["0006_listed", m0006],
  ["0007_case", m0007],
  ["0008_arrived", m0008],
  ["0009_look", m0009],
  ["0010_store", m0010],
  ["0011_variant", m0011],
  ["0012_post", m0012],
  ["0013_track", m0013],
  ["0014_compare", m0014],
  ["0015_photos", m0015],
  ["0016_reviews", m0016],
  ["0017_review_notice", m0017],
  ["0018_deals", m0018],
  ["0019_sales", m0019],
  ["0020_multi", m0020],
  ["0021_news", m0021],
  ["0022_summary", m0022],
  ["0023_push", m0023],
  ["0024_push_goods", m0024],
  ["0025_push_shops", m0025],
  ["0026_review_photos", m0026],
  ["0027_slots", m0027],
  ["0028_slot_told", m0028],
  ["0029_stamps", m0029],
  ["0030_gifts", m0030],
  ["0031_helpful", m0031],
  ["0032_invites", m0032],
  ["0033_invite_gifts", m0033],
  ["0034_review_ask", m0034],
  ["0035_customer_notes", m0035],
  ["0036_questions", m0036],
  ["0037_issues", m0037],
  ["0038_order_steps", m0038],
  ["0039_announce", m0039],
  ["0040_refunded", m0040],
  ["0041_opens", m0041],
  ["0042_helpers", m0042],
  ["0043_here", m0043],
  ["0044_first", m0044],
  ["0045_source", m0045],
  ["0046_rights", m0046],
  ["0047_shop_facts", m0047],
  ["0048_weight_unit", m0048],
  ["0049_events", m0049],
  ["0050_demo", m0050],
  ["0051_ai_uses", m0051],
  ["0052_search_terms", m0052],
  ["0053_arrival_pushes", m0053],
  ["0054_search_words", m0054],
  ["0055_order_key", m0055],
  ["0056_issue_photos_promo", m0056],
  ["0057_event_order", m0057],
  ["0058_receipts", m0058],
  ["0059_offer_revision", m0059],
  ["0060_order_agreement", m0060],
  ["0061_pickup_area", m0061],
  ["0062_merchant_retries", m0062],
  ["0063_photo_medium", m0063],
  ["0064_item_pack", m0064],
  ["0065_ai_bulk_interest", m0065],
  ["0066_set_meals", m0066],
  ["0067_sample_orders", m0067],
  ["0068_taxes_tips", m0068],
  ["0069_permit_checked", m0069],
  ["0070_bookings", m0070],
  ["0071_words", m0071],
  ["0072_customs", m0072],
  ["0073_line", m0073],
  ["0074_billed", m0074],
  ["0075_tables", m0075],
  ["0076_visit_reviews", m0076],
  ["0077_tallies", m0077],
  ["0078_came", m0078],
  ["0079_doors", m0079],
  ["0080_away", m0080],
  ["0081_account", m0081],
  ["0082_top", m0082],
  ["0083_runs", m0083],
  ["0084_run_customs", m0084],
  ["0085_morning", m0085],
  ["0086_gives", m0086],
  ["0087_examples", m0087],
  ["0088_waits", m0088],
  ["0089_seats", m0089],
  ["0090_faults", m0090],
  ["0091_talks", m0091],
  ["0092_example_days", m0092],
  ["0093_written", m0093],
  ["0094_said_paid", m0094],
  ["0095_costs", m0095],
  ["0096_weekly", m0096],
  ["0097_days", m0097],
  ["0098_example_portions", m0098],
  ["0099_presents", m0099],
  ["0100_talk_pictures", m0100],
  ["0101_parties", m0101],
  ["0102_whose", m0102],
  ["0103_near", m0103],
  ["0104_example_sets", m0104],
  ["0105_sealed", m0105],
  ["0106_answers", m0106],
  ["0107_short", m0107],
  ["0108_reports", m0108],
  ["0109_had", m0109],
  ["0110_custom_got", m0110],
  ["0111_standing", m0111],
];

/** A migration file as statements: comments dropped, split at each ";", a trigger whole, up to its END. (No ";" inside a string or a comment in these files.) */
export function statements(sql: string): string[] {
  const parts = sql
    .split("\n")
    .map((line) => line.replace(/--.*$/, ""))
    .join("\n")
    .split(";");
  const out: string[] = [];
  let trigger = "";
  for (const part of parts) {
    if (trigger || /^\s*CREATE TRIGGER\b/i.test(part)) {
      trigger += `${part};`;
      if (part.trim().toUpperCase() !== "END") continue;
      out.push(trigger.trim());
      trigger = "";
    } else if (part.trim()) out.push(part.trim());
  }
  return out;
}

/** The migrations this database hasn't had. (One question where it has had them all, which is nearly always; the table that remembers them is made where there's none yet.) */
async function missing(db: D1Database): Promise<readonly (readonly [string, string])[]> {
  try {
    const done = new Set((await db.prepare("SELECT name FROM schema_migrations").all<{ name: string }>()).results.map((r) => r.name));
    return MIGRATIONS.filter(([name]) => !done.has(name));
  } catch (e) {
    if (!/no such table/i.test(String(e))) throw e;
    await db.prepare("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)").run();
    return MIGRATIONS;
  }
}

async function apply(db: D1Database): Promise<void> {
  for (const [name, sql] of await missing(db)) {
    // one file is one transaction: all of it, or none
    await db.batch([...statements(sql).map((s) => db.prepare(s)), db.prepare("INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)").bind(name, new Date().toISOString())]);
  }
  known = true;
}

let ready: Promise<void> | null = null;
/** Looked at, and nothing missing. */
let known = false;
/** Those that read before that's known (`reading`, below): how many are missing, once one asks. */
const readers = new WeakMap<D1Database, { lacks?: Promise<number | null> }>();

/** Looked at once each time the Worker starts; after that, every request goes straight through. */
export function ensureSchema(db: D1Database): Promise<void> {
  if (known) return Promise.resolve();
  const reader = readers.get(db);
  if (reader) {
    // (a look that fails says nothing: what's read stands, and the next request looks again)
    reader.lacks ??= missing(db).then((names) => names.length, () => null);
    return Promise.resolve();
  }
  return (ready ??= apply(db).catch((e) => {
    ready = null;
    throw e;
  }));
}

/**
 * Whatever only reads (T125): what it asks for at the same moment goes in one trip (together.ts). Where the Worker has just
 * started, the tables are looked at along the way, in that first trip and not before it: only right after a release is
 * anything missing, and then it's put in, and all of it read again.
 */
export async function reading<T>(db: D1Database, read: (db: D1Database) => Promise<T>): Promise<T> {
  const reader = together(db);
  if (known) return read(reader);
  const looking: { lacks?: Promise<number | null> } = {};
  readers.set(reader, looking);
  const got = await read(reader).then((value) => ({ value }), (error: unknown) => ({ error }));
  const lacks = await looking.lacks;
  if (lacks) {
    await ensureSchema(db);
    return read(together(db));
  }
  if (lacks === 0) known = true;
  if ("error" in got) throw got.error;
  return got.value;
}
