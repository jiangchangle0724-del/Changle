/**
 * Notices other changle.ca Workers send through the rooms server, whose Resend key is the only one
 * (跟一单's new-order notice to a merchant is the first). What a Worker hands in, what it gets back,
 * and the mail itself. The door is `Mail` in mail.ts, reached through a service binding only; the
 * hub does the sending (hub.ts, `notice`). Nothing here touches Cloudflare, so tests/mail.test.ts
 * can run it on its own.
 */

/**
 * How many notices each app may send a day (UTC), all its recipients together. Resend's free plan
 * is 100 a day for everything, sign-in codes included: the codes keep what's left. An app not in
 * this list is turned away. (两清's reminders: 20, Steve 2026-11-27.)
 */
export const NOTICES_A_DAY: Record<string, number> = { tuan: 60, split: 20 };

/**
 * An app that has used up its own may go on with what another has over that day: 两清 with 跟一单's
 * (Steve, 2026-12-31: 两清发完自己的以后，借用跟一单当天没发完的，登录验证码的那份不动). The apps together still
 * send no more than they did, so the codes keep theirs. And nobody is to come short for it in the
 * rest of the day, so one is lent only while (nextTurn, below)
 *   - 跟一单 has KEPT of its own left after it, and
 *   - the site has HELD left after it, for a new order or an evening when many sign in: the first of
 *     the two numbers as the day begins (five in the afternoon in B.C.), fewer by the hour, the
 *     second as it ends.
 */
export const BORROWS: Readonly<Record<string, string>> = { split: "tuan" };
export const KEPT = 20;
export const HELD = [60, 20] as const;

/** What went out today, by the UTC day as Resend counts: each app's notices by its name, and under ALL every mail of the site's, the codes too. */
export type Went = Readonly<Record<string, number>>;
export const ALL = "all";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** The day mails are counted by. */
export const mailDay = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
/** When the day's mails begin afresh, and a minute into it. */
export const tomorrow = (now: number) => (Math.floor(now / DAY) + 1) * DAY + MINUTE;
/** How many mails the site may send in a day, all together (hub.ts, MAILS_A_DAY): Resend's free plan's, unless the settings say. */
export const mailsADay = (set: unknown) => (Number(set) > 0 ? Number(set) : 100);
/** Resend turned a mail away because the day's, or the month's, are used up by its own count (its errors daily_quota_exceeded and monthly_quota_exceeded). */
export const usedUp = (e: unknown) => /_quota_exceeded/.test(String((e as Error | undefined)?.message));

/**
 * When one more of this app's notices may go: `now`, when it may; or else when it's worth asking
 * again, later today, as the site needs to hold back less, or tomorrow. `mails`: how many the site
 * may send in a day, all together.
 */
export function nextTurn(app: string, went: Went, now: number, mails = 100): number {
  const sent = (a: string) => went[a] ?? 0;
  // (what others took of an app's share isn't there for it any more)
  const lent = (a: string) => Object.keys(BORROWS).reduce((n, b) => n + (BORROWS[b] === a ? Math.max(0, sent(b) - NOTICES_A_DAY[b]) : 0), 0);
  const left = (a: string) => NOTICES_A_DAY[a] - sent(a) - lent(a);
  if (left(app) > 0) return now;
  const other = BORROWS[app];
  if (!other || left(other) <= KEPT) return tomorrow(now);
  // (counted since the middle of a day, what the apps sent is known at least)
  const all = Math.max(sent(ALL), Object.keys(NOTICES_A_DAY).reduce((n, a) => n + sent(a), 0));
  const [begins, ends] = HELD;
  // the most of the day that may still be to come, for what's left after this one to be enough
  const part = (mails - all - 1 - ends) / (begins - ends);
  return part > 0 ? Math.max(now, Math.ceil((Math.floor(now / DAY) + 1 - part) * DAY)) : tomorrow(now);
}

/** How the footer names the app the notice is for. */
const APP_NAMES: Record<string, { zh: string; en: string }> = { tuan: { zh: "跟一单", en: "Count Me In" }, split: { zh: "两清", en: "All Square" } };

/**
 * Apps whose notices may go to someone with no account here: 两清's reminders, to whoever still owes
 * a friend (Steve, 2026-11-27). Such a notice names the account here that asked for it (`by`); that
 * account has to be one in good standing, and a reply goes to its email. It can be to that account
 * itself, too (`to: SELF`): the app doesn't know the address, and needn't (两清 tells whoever has
 * automatic reminders on whom they go to tomorrow, 2026-12-24). There is nobody to reply to then.
 */
export const TO_ANYONE: ReadonlySet<string> = new Set(["split"]);
export const SELF = "self";
/** An account's id here (hub.ts makes them "u" and twelve letters; kept loose). */
const ACCOUNT_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** What an app hands the door. */
export type Notice = {
  /** which app is asking: one of NOTICES_A_DAY's keys */
  app: string;
  /** the recipient: the sign-in email of a changle.ca account (nobody else gets mail from here); for an app in TO_ANYONE anyone's, or SELF for the account that asks */
  to: string;
  /** an app in TO_ANYONE only, which has to say it: the account here that asked for the notice (its id); a reply goes to its email */
  by?: string;
  /** one line, up to 120 characters */
  subject: string;
  /** plain text, up to 2,000 characters; line breaks are kept, nothing is formatted */
  text: string;
  /** optional: a page on changle.ca to open (the order), shown as the button */
  link?: string;
  /** the language of the frame around the text (the footer, the button) */
  lang: "zh" | "en";
};

/** Why a notice was turned away or didn't go out. */
export type Why = "app" | "to" | "by" | "subject" | "text" | "link" | "lang" | "no-mail" | "mail" | "down";

/**
 * The door's three answers: it went out; there are no mails for this app now (`again`: when it's
 * worth asking again, ms; one whose own are all it has needn't ask before the day turns); it didn't
 * go out (`why` says what was wrong, for the caller's logs).
 */
export type Sent = { status: "sent" } | { status: "full"; again: number } | { status: "failed"; why: Why };

export const SUBJECT_MAX = 120;
export const TEXT_MAX = 2000;
const LINK_MAX = 500;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
// eslint-disable-next-line no-control-regex
const CONTROL_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

/**
 * A notice as handed in, checked and tidied, or why it can't be sent. `dev`: a local run, where the
 * link may point at a local site instead of changle.ca.
 */
export function cleanNotice(raw: unknown, dev = false): Notice | Why {
  if (!raw || typeof raw !== "object") return "app";
  const r = raw as Record<string, unknown>;
  const app = typeof r.app === "string" ? r.app : "";
  if (!(app in NOTICES_A_DAY)) return "app";
  const to = typeof r.to === "string" ? r.to.trim().toLowerCase() : "";
  if (!EMAIL_RE.test(to) && !(to === SELF && TO_ANYONE.has(app))) return "to";
  // (who asked: said by an app that mails anyone, and only by one; another's `by` is passed by)
  const by = TO_ANYONE.has(app) ? (typeof r.by === "string" && ACCOUNT_RE.test(r.by) ? r.by : null) : undefined;
  if (by === null) return "by";
  const subject = typeof r.subject === "string" ? r.subject.replace(CONTROL_RE, "").replace(/\s+/g, " ").trim() : "";
  if (!subject || subject.length > SUBJECT_MAX) return "subject";
  const text = typeof r.text === "string" ? r.text.replace(CONTROL_RE, "").replace(/\r\n?/g, "\n").trim() : "";
  if (!text || text.length > TEXT_MAX) return "text";
  const lang = r.lang === "zh" || r.lang === "en" ? r.lang : null;
  if (!lang) return "lang";
  let link: string | undefined;
  if (r.link !== undefined && r.link !== null && r.link !== "") {
    if (typeof r.link !== "string" || r.link.length > LINK_MAX || !linkOk(r.link, dev)) return "link";
    link = r.link;
  }
  return { app, to, ...(by ? { by } : {}), subject, text, lang, ...(link ? { link } : {}) };
}

/** The link may only lead to changle.ca (or, in a local run, to a local site). */
function linkOk(s: string, dev: boolean) {
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return false;
  }
  if (/[\s<>"']/.test(s)) return false;
  if (u.username || u.password) return false;
  if (u.protocol === "https:" && (u.hostname === "changle.ca" || u.hostname === "www.changle.ca")) return true;
  return dev && /^https?:$/.test(u.protocol) && /^(localhost|127\.0\.0\.1)$/.test(u.hostname);
}

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The mail, in the same frame as the sign-in code's: the text, the button, and a line saying who sent it for whom. */
export function renderNotice(n: Notice): { subject: string; html: string; text: string } {
  const app = APP_NAMES[n.app] ?? { zh: n.app, en: n.app };
  const open = n.lang === "zh" ? "打开" : "Open";
  const foot = n.lang === "zh" ? `由 changle.ca 代「${app.zh}」发出。` : `Sent by changle.ca for ${app.en}.`;
  const body = n.text
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;line-height:1.65">${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const button = n.link
    ? `<p style="margin:6px 0 22px"><a href="${esc(n.link)}" style="display:inline-block;background:#b072ff;color:#0e0c22;font-weight:800;text-decoration:none;padding:12px 22px;border-radius:999px">${open}</a></p>
<p style="margin:0 0 18px;color:#7f7c9d;font-size:12px;word-break:break-all">${esc(n.link)}</p>`
    : "";
  const html = `<div style="font-family:-apple-system,Segoe UI,sans-serif;background:#0e0c22;color:#f5f4fd;padding:32px;border-radius:20px;max-width:440px">
<p style="font-size:22px;font-weight:800;margin:0 0 18px">changle<span style="color:#b072ff">.</span></p>
${body}${button}<p style="margin:0;color:#7f7c9d;font-size:13px">${esc(foot)}</p></div>`;
  const text = `${n.text}\n\n${n.link ? `${open}: ${n.link}\n\n` : ""}${foot}`;
  return { subject: n.subject, html, text };
}
