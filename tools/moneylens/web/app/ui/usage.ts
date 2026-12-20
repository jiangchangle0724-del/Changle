import type { Ask } from "../../../src/app/door";

export const USAGE_EVENTS = ["vault-opened", "import-saved", "sort-done", "lines-opened", "ask", "budget-set", "goal-set", "review-opened", "report-opened", "export-done", "feedback-sent", "signup", "survey-done", "research-joined", "research-left"] as const;
export type UsageEvent = (typeof USAGE_EVENTS)[number];
/** Only counters live here. No records, identifiers or event times are accepted. */
let counts: Partial<Record<UsageEvent, number>> = {};
let send: Ask | null = null;
let source: string | undefined;
let signupSent = false;

export function rememberSource(): void {
  try {
    const from = new URLSearchParams(location.search).get("from");
    if (from !== null && /^[A-Za-z0-9-]{1,20}$/.test(from)) sessionStorage.setItem("moneylens.from", from);
    const kept = sessionStorage.getItem("moneylens.from");
    source = kept !== null && /^[A-Za-z0-9-]{1,20}$/.test(kept) ? kept : undefined;
  } catch { source = undefined; }
}
export function countUsage(event: UsageEvent): void {
  if (!send || (event === "signup" && signupSent)) return;
  counts[event] = Math.min(1000, (counts[event] ?? 0) + 1);
  if (event === "signup") signupSent = true;
}
/** Best effort, at most once per minute plus page hiding. Never retry an uncertain delivery and double count it. */
export function flushUsage(parting = false): void {
  if (!send || Object.keys(counts).length === 0) return;
  const body = { ...counts, ...(counts.signup && source ? { from: source } : {}) };
  counts = {};
  void send("usage", body, parting).catch(() => { /* Counts must never interrupt the app. */ });
}
export function beginUsage(ask: Ask): () => void {
  send = ask;
  const hidden = () => { if (document.visibilityState === "hidden") flushUsage(true); };
  const timer = setInterval(() => flushUsage(), 60_000);
  document.addEventListener("visibilitychange", hidden);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", hidden);
    counts = {};
    send = null;
    signupSent = false;
  };
}
