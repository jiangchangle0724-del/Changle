// 告诉温村好物 (T201): a buyer tells the site itself that something's wrong with a shop: it isn't who it says it is, it took money and
// sent nothing, its photos are somebody else's, what it sells isn't safe; or that it hasn't answered about an order. As any
// marketplace has it, on the shop's page, a good's, and an order's whose shop is silent. The site's owner alone sees it
// (src/client/ui/Reports.tsx): the shop doesn't, nor who sent it. Pure rules: what's taken, and what of it is kept.
import { cleanLine, cleanLines } from "./text";

/** What's wrong, as whoever tells picks it; the last is in their own words. "silent" comes from an order's page. */
export const REPORT_WHYS = ["fake", "scam", "photos", "unsafe", "rude", "silent", "other"] as const;
export type ReportWhy = (typeof REPORT_WHYS)[number];
export const REPORT_WORDS = 500;
export const REPORT_REACH = 100;
/** Where the site itself is written to, as its own terms say (site/src/account/LegalPage.tsx). */
export const SITE_MAIL = "jiangchangle0724@gmail.com";
/** An unanswered problem of an order's: how long before the site may be told of it (src/client/ui/Issue.tsx). */
export const SILENT_MS = 2 * 86_400_000;

export interface NewReport {
  why: ReportWhy;
  words: string;
  /** how to answer them, if they'd like to be: whatever they wrote, or "" */
  reach: string;
}
/** As sent, or null for what isn't one ("other" says what). */
export function readReport(input: { why?: unknown; words?: unknown; reach?: unknown }): NewReport | null {
  const why = REPORT_WHYS.find((one) => one === input.why);
  const words = cleanLines(input.words ?? "", REPORT_WORDS);
  if (!why || (why === "other" && !words)) return null;
  return { why, words, reach: cleanLine(input.reach ?? "", REPORT_REACH) ?? "" };
}

/** One of them as the site's owner sees it. */
export interface ReportSeen extends NewReport {
  id: string;
  shop: { slug: string; name: string; live: boolean };
  /** a good of it ("" for the shop), and its page */
  good: string;
  goodRef: string;
  order: string;
  at: number;
  /** how many of the same shop's are still to be looked at, this one with them */
  same: number;
}
