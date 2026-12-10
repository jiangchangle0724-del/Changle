// What the hourly work reads from the database must not grow with every event ever stored: the
// free plan allows 5 million rows read a day, and the events of months past are all still in the
// table (nothing is deleted). Measured on 10 December 2026: the twins' update (src/ai.ts, settle)
// read one more row an hour for every past event. Here: the same statements, counted by D1 itself
// (meta.rows_read), with and without 1,500 past events of the same texts.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { AI_VERSION, settle } from "../src/ai";
import { publish } from "../src/publish";
import { ensureSchema } from "../src/schema";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-10T13:00:00Z");

/** An event of one of 40 weekly programs, written by the AI (the seventh of the ones to come not yet). */
const row = (i: number, start: number): Record<string, unknown> => {
  const written = !(i % 7 === 0 && start > NOW);
  return {
    id: `vpl:${i}`, source: "vpl", source_event_id: String(i), url: `https://example.com/${i}`, title: `Program ${i % 40}`, title_zh: written ? `活动${i % 40}` : null,
    summary_zh: written ? `第 ${i % 40} 个活动的一句话` : null, summary_en: written ? `About program ${i % 40}` : null, summary_by: written ? "ai" : null, text_hash: `h${i % 40}`, ai_hash: written ? `h${i % 40}:${AI_VERSION}` : null,
    start_at: new Date(start).toISOString(), end_at: new Date(start + 7_200_000).toISOString(), start_utc: start, end_utc: start + 7_200_000,
    content_hash: `c${i}`, first_seen: "2026-06-01", last_seen: "2026-12-10", updated_at: "2026-12-10T13:00:00Z", category: "family",
  };
};

async function add(from: number, n: number, at: (i: number) => number): Promise<void> {
  const names = Object.keys(row(1, NOW));
  const ins = env.DB.prepare(`INSERT INTO events (${names.join(",")}) VALUES (${names.map((_, k) => `?${k + 1}`).join(",")})`);
  const sts = Array.from({ length: n }, (_, k) => ins.bind(...names.map((c) => row(from + k, at(from + k))[c])));
  for (let i = 0; i < sts.length; i += 80) await env.DB.batch(sts.slice(i, i + 80));
}

/** The rows D1 says each of settle's statements reads (run for real, one by one). */
async function settleReads(): Promise<number[]> {
  const seen: { sql: string; binds: unknown[] }[] = [];
  const spy = { prepare: (sql: string) => ({ bind: (...binds: unknown[]) => (seen.push({ sql, binds }), env.DB.prepare(sql).bind(...binds)) }), batch: async () => [] } as unknown as D1Database;
  await settle(spy, NOW, NOW + 14 * DAY).catch(() => 0);
  const reads: number[] = [];
  for (const s of seen) reads.push((await env.DB.prepare(s.sql).bind(...s.binds).run()).meta.rows_read ?? 0);
  return reads;
}

describe("rows read from the database", () => {
  it("the hourly settle and a publish read the events not over yet, however many are past", async () => {
    await ensureSchema(env.DB);
    await env.DB.prepare("INSERT INTO sources (id, name, kind, url, tier, last_ok_run) VALUES ('vpl', 'Vancouver Public Library', 'json', 'https://example.com', 1, '2026-12-10')").run();
    await add(0, 200, (i) => NOW + DAY * (i % 14) + 3_600_000);
    const before = await settleReads();
    expect(before).toHaveLength(2);
    // the new dates got their twins' Chinese (the statements ran for real)
    expect((await env.DB.prepare("SELECT count(*) AS n FROM events WHERE title_zh IS NULL").first<{ n: number }>())!.n).toBe(0);
    const pubBefore = (await publish(env, "2026-12-10")).count;
    await add(200, 1500, (i) => NOW - DAY * (1 + (i % 200)));
    // one of the coming ones without its Chinese again, so the twins' update has something to do
    await env.DB.prepare("UPDATE events SET title_zh = NULL, summary_zh = NULL, ai_hash = NULL WHERE id = 'vpl:1'").run();
    const after = await settleReads();
    // (1,500 more rows in the table: each statement may read a few more, not 1,500 more)
    expect(after[0]).toBeLessThan(before[0] + 150);
    expect(after[1]).toBeLessThan(before[1] + 150);
    expect((await env.DB.prepare("SELECT title_zh FROM events WHERE id = 'vpl:1'").first<{ title_zh: string }>())!.title_zh).toBe("活动1");
    // and the past ones were left alone
    expect((await env.DB.prepare("SELECT count(*) AS n FROM events WHERE start_utc < ?1 AND title_zh IS NOT NULL").bind(NOW).first<{ n: number }>())!.n).toBe(1500);
    expect((await publish(env, "2026-12-10")).count).toBe(pubBefore);
  });
});
