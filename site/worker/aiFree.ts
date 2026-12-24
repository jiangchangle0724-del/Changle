/**
 * A few lines from Claude for people who aren't members, at a tool on an address of its own (tool.ts, `aiOpen`).
 *
 * The rest of the site's AI is the members' (docs/membership.md), so what strangers may spend at a tool has ends of
 * its own, as the translations have (aiGloss.ts): between all of them so much of a day's and of a month's money, which
 * counts toward the site's month as well, and so many at once, so that a crowd of them leaves the members their turns.
 * One network has so many a day. A member, or the owner, goes on past all of these.
 *
 * Networks, and who is out, are counted in memory, and a hub that has slept starts over: that is for sharing them out.
 * It's the money that holds, and what is stored is only its sums, as for everything else Claude does here.
 */
import { gate, heldBack, reserve, type AiEnv, type Off } from "./ai";

/** The tools that may (each is Steve's to allow): how many a day from one network, how many at once, and how much of a day's and a month's money, in dollars. */
export const FREE_TOOLS: Record<string, { net: number; atOnce: number; dayUsd: number; usd: number }> = {
  // 见山: a paragraph at the end of the walk (2026-12-24). Under a fifth of a cent each, so three hundred or so a day
  jian: { net: 60, atOnce: 10, dayUsd: 0.5, usd: 5 },
};

/** Which tool asks, and for which network: an address, or the half of one that names a home. */
export type Free = { tool: string; ip: string };
/** "day": today's are used up, this network's or everybody's. "month": everybody's are, until the month is over. */
export type FreeOff = "day" | "month";

const networks = new WeakMap<SqlStorage, { day: string; asked: Map<string, number> }>();

/** One for somebody who isn't a member, while they last. The answer is the turn's name: `closeCall` settles it, with the tool's purse. */
export function openFree(sql: SqlStorage, env: AiEnv, { tool, ip }: Free, now: number, hold: number, ms: number): { off: Off | FreeOff } | { free: string } {
  if (!Object.hasOwn(FREE_TOOLS, tool)) return { off: "limit" };
  const { net, atOnce, dayUsd, usd } = FREE_TOOLS[tool];
  const g = gate(sql, env, undefined, "", now);
  if (g.off) return { off: g.off };

  /** What is left of their part of a month or a day, in millionths of a dollar. */
  const left = (part: number, when: string) => part * 1_000_000 - Number(sql.exec(`SELECT micro_usd FROM ai_spend WHERE month = ?`, `${tool}@${when}`).toArray()[0]?.micro_usd ?? 0);
  const month = left(usd, g.month), day = left(dayUsd, g.day);
  if (month <= 0) return { off: "month" };
  let today = networks.get(sql);
  if (today?.day !== g.day) networks.set(sql, (today = { day: g.day, asked: new Map() }));
  const from = `${tool} ${ip}`, asked = today.asked.get(from) ?? 0;
  if (day <= 0 || asked >= net) return { off: "day" };

  // However many press at once, only so many are out, and they hold back no more than what is left of their own part.
  const free = `${tool}:${crypto.randomUUID()}`;
  if (heldBack(sql, now, `${tool}:`) >= Math.min(month, day, atOnce * hold) || !reserve(sql, free, g.microUsd, g.capUsd, now, hold, ms)) return { off: "error" };
  today.asked.set(from, asked + 1);
  return { free };
}

/** The tool a free turn belongs to, by its name. */
export const purseOf = (free: string): string => free.split(":")[0];
