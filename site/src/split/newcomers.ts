/**
 * How far newcomers get, in Steve's back office (account/AdminEvents.tsx): an example opened, changed, left for a ledger of
 * one's own; the lesson begun, gone through to its end, and a ledger of one's own after it. Each once a visit, and nothing
 * about who it was (lib/track.ts).
 */
import { track } from "../lib/track";

const counted = new Set<string>();
export function count(e: "open" | "fill" | "set", i: "split-try" | "split-lesson") {
  if (counted.has(e + i)) return;
  counted.add(e + i);
  track(e, i, "one");
}
