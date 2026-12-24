/**
 * `Tool`: the rooms server's door for a tool on its own address (its own Worker) that wants a few
 * words from Claude, or to be counted with the rest of the site. A named entrypoint, so the only way
 * in is a service binding: no address on rooms.changle.ca leads here. A Worker binds it in its
 * wrangler.jsonc:
 *
 *   "services": [{ "binding": "SITE", "service": "changle-rooms", "entrypoint": "Tool" }]
 *
 * Asking Claude. The key stays here, and so does the reckoning: what a call costs goes toward the
 * site's month (AI_MONTHLY_CAP_USD), and only members may ask, here as everywhere (docs/membership.md),
 * but for a tool that has some for everybody (below).
 *
 *   const open = await env.SITE.aiOpen(phone, session); // { off } or { turn }: may it, now?
 *   const got = await env.SITE.aiAsk(ask);              // { value, usage } or { off, usage }
 *   await env.SITE.aiClose(open.turn, [got.usage], ok); // { left }: a use is taken only when `ok`
 *
 * Always close what was opened, with every `usage` that came back: a try that couldn't be shown
 * costs money too. `phone` is a random name the tool's page made up for counting, nothing about
 * the person ("" when it has none); `session` says whose turn it is: the site's own sign-in, if the
 * tool's page has it, or a pass (below). Without one, or when the account isn't a member's, the
 * answer is { off: "limit" }: show the way to changle.ca/member beside whatever is free. With one
 * that's over it is { off: "signin" }: go and get another. A turn holds what the tool brought and
 * nothing of whose it is. What is asked and answered passes through: none of it is stored, or
 * written to a log.
 *
 * Some for everybody, at a tool Steve has said it of (aiFree.ts has the list, and how many): it says so,
 * and which network asks, its address or the half of it that names a home.
 *
 *   const open = await env.SITE.aiOpen(phone, session, { tool: "jian", ip });
 *
 * A member's turn is a member's, as before. Whoever has none gets one of these instead of "limit" or
 * "signin", and { off: "day" } once today's are used up, their network's or everybody's, { off: "month" }
 * once the month's money for them is spent: that is where to show a member the way on. (Only so many are
 * out at once: the next one hears "error", and may try again.) The addresses are counted in memory for the
 * day, and nothing else is kept.
 *
 * A pass, for a tool on an address of its own, where the site's sign-in never goes. The tool puts a
 * nonce in a cookie of its own and sends the browser to changle.ca/tools/<tool>?handoff=<nonce>;
 * a member signed in there is sent back with a code after the `#` (handoffCodes.ts), and
 *
 *   const got = await env.SITE.aiPass(code, nonce, tool); // { pass, until } or { off }
 *
 * trades it, once, for a pass that's good for a day. It goes into a cookie the page can't read. The
 * tool never learns whose it is. "signin": the code is no good (start over); "limit": not a member's.
 *
 * Counting (events.ts): daily totals, nothing about anybody.
 *
 *   await env.SITE.count(ip, { e, i, m, s })            // `ip` only holds back a flood, in memory
 *
 * Besides the site's own events, a tool may count "step": how far people get inside it, as
 * "<tool>-<step>". The tool checks what its page sends: whatever comes through here is counted.
 *
 * A page of the tool's that broke (oops.ts), for the back office: the fields of POST /api/oops.
 *
 *   await env.SITE.oops(ip, { k, m, s, w, b, v })       // `w`: the tool, and the screen: "jian/cover"
 */
import { WorkerEntrypoint } from "cloudflare:workers";
import type { AiEnv, Answer, Off } from "./ai";
import type { Free, FreeOff } from "./aiFree";
import type { Hub } from "./hub";

type ToolEnv = AiEnv & { HUB: DurableObjectNamespace<Hub> };
type Usage = Answer["usage"];

/** Whose turn it is, by what the tool brought, or which of its free ones. It hands it back as it came. */
export type Turn = { phone: string; session: string; free?: string };
/**
 * The tool's own instructions, what was chosen on the phone, and the shape the answer must have (a JSON schema).
 * `think`: there is something to find before it can be written, so Claude thinks first; that takes ten seconds
 * or so and costs about three times as much. `ms`: how long the tool can wait, if that's less than the door would.
 */
export type ToolAsk = { system: string; content: string; schema: Record<string, unknown>; maxTokens: number; think?: boolean; ms?: number };
export type ToolAnswer = { value: unknown; usage?: Usage } | { off: Off; usage?: Usage };

/** A paragraph takes a few seconds; aiOpen holds the money back for a minute, which is room for two tries. */
const QUICK = { tokens: 1500, ms: 15_000 };
/** What is thought counts as written. A tool whose visitor has left has 30 seconds more to finish in, and no longer. */
const THINKING = { tokens: 6000, ms: 27_000 };

/** One answer from Haiku, in the shape asked for. The tool decides whether it may be shown. */
export async function askHaiku(env: AiEnv, ask: ToolAsk): Promise<ToolAnswer> {
  const key = env.ANTHROPIC_API_KEY?.trim();
  if (!key) return { off: "key" };
  const most = ask.think ? THINKING : QUICK;
  const tokens = Math.min(most.tokens, ask.maxTokens);
  const stop = AbortSignal.timeout(ask.ms && ask.ms > 0 ? Math.min(most.ms, ask.ms) : most.ms);
  let usage: Usage;
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2026-10-21", "content-type": "application/json" },
      signal: stop,
      body: JSON.stringify({
        model: "claude-haiku-5-5",
        max_tokens: tokens,
        // most tools want something short written, not a problem worked out: quick and cheap
        thinking: { type: ask.think ? "adaptive" : "disabled" },
        output_config: { effort: "medium", format: { type: "json_schema", schema: ask.schema } },
        system: ask.system,
        messages: [{ role: "user", content: ask.content }],
      }),
    });
    if (!res.ok) return { off: "error" };
    const a = await res.json<{ stop_reason?: string; content?: { type?: string; text?: string }[]; usage?: Usage }>();
    usage = a.usage;
    // (a refusal comes back as a success that stopped for another reason, and so does an answer cut short)
    const text = a.stop_reason === "end_turn" ? a.content?.find((b) => b.type === "text")?.text : undefined;
    return text ? { value: JSON.parse(text), usage } : { off: "error", usage };
  } catch {
    // Neither the upstream error nor the request belongs in a log or a reply. One that was still being written
    // when time ran out is paid for too, and nobody says how much: it counts as the most it can have been.
    return stop.aborted ? { off: "timeout", usage: usage ?? { output_tokens: tokens } } : { off: "error", usage };
  }
}

export class Tool extends WorkerEntrypoint<ToolEnv> {
  private hub() {
    return this.env.HUB.get(this.env.HUB.idFromName("hub"));
  }

  async aiPass(code: string, nonce: string, tool: string): Promise<{ off: "signin" | "limit" } | { pass: string; until: number }> {
    return this.hub().toolPass({ code: String(code), nonce: String(nonce), tool: String(tool) });
  }

  async aiOpen(phone: string, session = "", free?: Free): Promise<{ off: Off | "signin" | FreeOff } | { turn: Turn }> {
    const turn = { phone: String(phone), session: String(session) };
    const open = await this.hub().toolTurn({ ...turn, ...(free && { free: { tool: String(free.tool), ip: String(free.ip) } }) });
    if ("off" in open) return { off: open.off };
    return { turn: open.free ? { phone: "", session: "", free: open.free } : turn };
  }

  async aiAsk(ask: ToolAsk): Promise<ToolAnswer> {
    return askHaiku(this.env, ask);
  }

  async aiClose(turn: Turn, usage: Usage[], ok: boolean): Promise<{ left: number | null } | { off: Off }> {
    return this.hub().toolClose({ phone: String(turn.phone), session: String(turn.session), free: String(turn.free ?? ""), usage, ok });
  }

  async count(ip: string, event: { e: string; i: string; m: string; s: string }): Promise<void> {
    await this.hub().toolEvent(String(ip), event);
  }

  async oops(ip: string, trouble: Record<string, unknown>): Promise<void> {
    await this.hub().toolOops(String(ip), trouble);
  }
}
