/**
 * A few lines from Claude for people who aren't members, at a tool on an address of its own (tool.ts, `aiOpen`).
 *
 * The rest of the site's AI is the members' (docs/membership.md), so what strangers may spend at a tool has ends of
 * its own, as the translations have (aiGloss.ts): so many a day from one network, and so much of a month's money
 * between all of them, which counts toward the site's month as well. A member, or the owner, goes on past them.
 *
 * Networks are counted in memory, a day at a time. What is stored is sums, as for everything else Claude does here.
 */
import { gate, heldBack, reserve, type AiEnv, type Off } from "./ai";

/** The tools that may (each is Steve's to allow): how many a day from one network, and how much of a month's money, in dollars. */
export const FREE_TOOLS: Record<string, { net: number; usd: number }> = {
  // 见山: a paragraph at the end of the walk (2026-12-24). Under a fifth of a cent each
  jian: { net: 60, usd: 5 },
};

/** Which tool asks, and for which network: an address, or the half of one that names a home. */
export type Free = { tool: string; ip: string };
/** "day": this network's are used up until tomorrow. "month": everybody's are, until the month is over. */
export type FreeOff = "day" | "month";

const networks = new WeakMap<SqlStorage, { day: string; asked: Map<string, number> }>();

/** One for somebody who isn't a member, while they last. The answer is the turn's name: `closeCall` settles it, with the tool's purse. */
export function openFree(sql: SqlStorage, env: AiEnv, { tool, ip }: Free, now: number, hold: number, ms: number): { off: Off | FreeOff } | { free: string } {
  if (!Object.hasOwn(FREE_TOOLS, tool)) return { off: "limit" };
  const { net, usd } = FREE_TOOLS[tool];
  const g = gate(sql, env, undefined, "", now);
  if (g.off) return { off: g.off };

  const spent = Number(sql.exec(`SELECT micro_usd FROM ai_spend WHERE month = ?`, `${tool}@${g.month}`).toArray()[0]?.micro_usd ?? 0);
  if (spent >= usd * 1_000_000) return { off: "month" };
  let today = networks.get(sql);
  if (today?.day !== g.day) networks.set(sql, (today = { day: g.day, asked: new Map() }));
  const from = `${tool} ${ip}`, asked = today.asked.get(from) ?? 0;
  if (asked >= net) return { off: "day" };

  // However many ask at once, all of them together hold back no more than what is left of their own part.
  const free = `${tool}:${crypto.randomUUID()}`;
  if (spent + heldBack(sql, now, `${tool}:`) >= usd * 1_000_000 || !reserve(sql, free, g.microUsd, g.capUsd, now, hold, ms)) return { off: "error" };
  today.asked.set(from, asked + 1);
  return { free };
}

/** The tool a free turn belongs to, by its name. */
export const purseOf = (free: string): string => free.split(":")[0];
