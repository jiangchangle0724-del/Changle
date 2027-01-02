// What the phones and the server say to each other. Every address is under /split/api.
//
//   POST /split/api/ledgers                 make a ledger            MakeBody → Snapshot (201; 200 when it was made already)
//   GET  /split/api/ledgers/<id>            the ledger as it stands  → Snapshot
//   GET  /split/api/ledgers/<id>?since=<n>  the record after change n → Since
//   POST /split/api/ledgers/<id>/changes    send changes             PushBody → Pushed
//   GET  /split/api/ledgers/<id>/live       a WebSocket: the ledger now, and again whenever it changes (Push)
//   POST /split/api/ledgers/<id>/key        its owner changes the key            → Snapshot
//   POST /split/api/ledgers/<id>/lock       its owner locks it, or opens it      LockBody → Snapshot
//   DELETE /split/api/ledgers/<id>          its owner deletes it                 → { ok: true }
//   POST /split/api/ledgers/<id>/invites    invite a friend on changle.ca, signed in  InviteBody → InviteSent (201 for a new one; 200 when nothing new)
//   PUT  /split/api/ledgers/<id>/view       make its 查看链接 (the link's key in the VIEW_HEADER)  → { ok: true }
//   POST /split/api/ledgers/<id>/remind     remind someone who owes me by mail, signed in  RemindBody → Reminded; or several at once  RemindAllBody → RemindedAll
//   GET  /split/api/ledgers/<id>/mail       whom a friend's own email would be left with, and whose are wanted → OwnMail
//   PUT  /split/api/ledgers/<id>/mail       a friend leaves their own, or takes it back    OwnMailBody → { ok: true }
//   POST /split/api/ledgers/<id>/thank      I got a payment: thank whoever made it by mail, signed in  ThankBody → Thanking
//   GET  /split/api/ledgers/<id>/thank      how my thank-yous in it stand, signed in    → Thanks
//   GET  /split/api/ledgers/<id>/auto       how I have automatic reminders in it, signed in  → AutoReminds
//   PUT  /split/api/ledgers/<id>/auto       switch them on, change them, or off (days: 0), signed in  AutoBody → AutoReminds
//
//   GET    /split/api/ledgers/<id>/files         its receipt photos and files      → Files
//   PUT    /split/api/ledgers/<id>/files/<file>  store one, signed in; the body is the file (a FILE_TYPES type, at most FILE_MAX) → Stored (201; 200 when it was stored already)
//   GET    /split/api/ledgers/<id>/files/<file>  the file itself
//   DELETE /split/api/ledgers/<id>/files/<file>  take it off the ledger and out of the bucket → { ok: true }
//   POST   /split/api/ledgers/<id>/files/<file>/read  read it as a receipt, for a member → ReadReply
//   POST   /split/api/ledgers/<id>/files/<file>/items its lines, for 小票逐项分, for a member → ItemsReply
//
//   GET    /split/api/me/ledgers            my ledgers, keys and all             → MyLedgers
//   PUT    /split/api/me/ledgers/<id>       keep one in my ledgers (or update it) { me? } → MineBody
//   DELETE /split/api/me/ledgers/<id>       take one off my ledgers (the ledger stays) → { ok: true }
//   GET    /split/api/me/files              how much of my room my files use, and how much no expense uses → MyFiles
//   DELETE /split/api/me/files/unused       those no expense uses go now, from every ledger (not one stored in the last hour) → MyFiles
//   GET    /split/api/me/invites            the invitations from friends waiting for me → MyInvites
//   DELETE /split/api/me/invites/<id>       the one to this ledger goes (said no to, or used) → { ok: true }
//   GET    /split/api/me/people             the emails I wrote down, and whether thank-yous go by themselves → MyPeople
//   PUT    /split/api/me/people             write some down, or take them away; switch it on or off  PeopleBody → MyPeople
//
//   GET    /split/api/phone/ledgers         the ledgers of this phone, nobody signed in on it, keys and all → MyLedgers
//   PUT    /split/api/phone/ledgers/<id>    keep one there (or update it)        { me? } → MineBody
//   DELETE /split/api/phone/ledgers/<id>    take one off it (the ledger stays)   → { ok: true }
//
// Every request but the owner's two carries the key from the invitation link in the KEY_HEADER. A
// browser can't put a header on a WebSocket, so the live connection gives it as its second
// protocol name, after LIVE_PROTOCOL. Neither ever goes in an address, so it is in no log.
//
// The phone that makes a ledger also sends a key of its own in the OWNER_HEADER, which no
// invitation carries. The owner's three requests carry that one instead (and the new key for the
// invitation in the NEXT_HEADER). A ledger made with no owner's key has no owner. Changes that hold
// one only the owner makes (which way everyone settles, kept as it is: Steve, 2026-12-30) carry both.
//
// Making a ledger needs no sign-in (Steve, 2026-12-22; it did until then). Made signed in, it is
// kept in "my ledgers" too, and counts against the account's day.
//
// "My ledgers" are a changle.ca account's: the request carries the site's sign-in
// (`Authorization: Bearer <session>`, as the site's pages keep it), and nothing else says whose.
// Keeping one takes its key in the KEY_HEADER, which has to open it, and the owner's key in the
// OWNER_HEADER when the phone has it, which has to be the owner's. A sign-in that is nobody's gets
// 401 "signin"; when the rooms server can't say whose it is, 503 "down".
//
// A phone nobody is signed in on has a list of the same kind (src/server/phone.ts), kept the same
// way: a spare, for a phone that loses what it kept. Which phone it is, a cookie says that only this
// server sets and reads; the first ledger kept gives it one. A ledger kept in an account's list
// leaves the phone's.
//
// A ledger's files (receipt photos, and PDFs): whoever holds the key reads them and takes one off,
// as they can change any expense. Storing one also needs a sign-in, and is charged to that account:
// at most QUOTA in all its files ("quota", 413), and UPLOADS_PER_DAY a day ("limit", 429). A file is
// one of FILE_TYPES, and is what it says it is (its first bytes), at most FILE_MAX ("big", 413). Its
// id is the phone's own, so a phone that isn't sure its file arrived sends it again, and is charged
// once. The file itself comes back only with the key; it has no address of its own, and the answer
// says it is to be shown, not run.
//
// A file no expense uses (taken off one, or on one deleted) is kept UNUSED_DAYS for 改回去 and 恢复,
// then the nightly check lets it go, and its sender has the room back. Its sender can let it go
// sooner from "my files". When a changle.ca account is deleted, the rooms server tells this server
// (through a Service Binding to its `Internal` entrypoint: no address leads there), and every file
// the account sent goes, from every ledger, with all that was kept for the account.
//
// Reading a receipt (src/server/read.ts): a file of the ledger's, sent to Google's Gemini to read
// the total, its currency, the shop, the tip and tax in the total, and the day, for the phone to fill in. Signed in, with the key, and for a member
// of changle.ca or its owner (Steve, 2026-12-22: what an AI does is theirs; anyone else is told "member", 403, and types the amount; the rooms server
// says who is one, and when it can't, "down", 503); at most
// READS_PER_DAY a day for an account ("limit", 429), and READ_BUDGET a month for the site, after
// which nothing is read until the next month ("budget", 429). Without Google's key, nothing is
// ("off", 403); Google not answering, or failing, is "failed" (502). `read` is null when there was
// nothing to read: no receipt, or no total on it.
//
// A 查看链接 (Steve, 2026-11-23: on 结清, a link for everyone in the group to come and look): a key
// of its own, which the phones make from the ledger's key (so every one of them makes the same link,
// and making it again changes nothing), sent by whoever holds the key in the VIEW_HEADER (PUT
// .../view); the server keeps its fingerprint. In the KEY_HEADER it reads the ledger (GET, as it
// stands, not its changes since), and a photo that is on one of its expenses (GET .../files/<file>;
// Steve, 2027-01-02: whoever opens an expense should see the receipt he sent. One taken off, or on a
// deleted expense, is "gone", 404, for it), and nothing else: no changes, no list of files, no
// invitations, no reading receipts, no live connection ("key", 403, like any key that doesn't open
// the ledger). A locked ledger can have one (it isn't a change to the ledger). The owner changing the
// key lets it go too.
// What it reads is the ledger without anyone's 收款方式 (a member's `pay`): that is for the people
// paying them, not for everyone a link reaches (2026-11-26).
//
// Inviting a friend: whoever holds the key, signed in, can invite someone who is their friend on
// changle.ca (the rooms server says so; "friends", 403, when it doesn't), at most INVITES_PER_DAY a
// day ("limit"). A locked ledger takes nobody new ("locked"). The invitation waits in the friend's
// account, key and all, for INVITE_DAYS, until they keep the ledger (putting it in "my ledgers"
// takes it away) or say no. The phone that invited tells the friend itself, with a message in the
// site's chat. Nothing is sent by mail. An account deleted takes the invitations waiting for it.
//
// Thanking for a payment (Steve, 2026-12-24; src/room/thanks.ts): a signed-in account writes down its
// people's emails, once for a name (in the next ledger the same name has the same one, until another is
// written down there). They are its own: no ledger carries them, nobody else in one reads them, and they
// go with the account. When its phone says it got a payment (a transfer to the person it
// is in that ledger), the server waits two minutes, looks whether the payment still stands, and mails
// whoever made it, through the same door as a reminder. The mail is the server's own words: how much,
// for which ledger, thank you. It has no link: a namesake would see a ledger that isn't theirs.
//
// Reminding by itself (Steve, 2026-12-24; src/room/thanks.ts, site/src/split/autoplan.ts): a signed-in
// account can have whoever still has a transfer to make reminded once, so many days after the last expense,
// at eleven in the morning in B.C. Off until it is switched on, in one ledger, by one account, for itself:
// it reminds whoever that account could by hand (everyone for whoever started it, or else those who owe them;
// "me", 409, when the account's list doesn't say who they are there), at the emails it has, in a mail that
// says it went by itself. The day before, the account is told by mail who is next, so that one who has paid
// can be ticked; nobody is reminded whom it wasn't told of. In a locked ledger ("locked") nothing goes and
// nothing is changed, and an account has them in so many ledgers at most ("full", 409).
import type { AutoState } from "../../../../site/src/split/autoplan";
import type { Sent, Took } from "../../../../site/src/split/changes";
import type { Ledger, Member } from "../../../../site/src/split/core";
import type { Address } from "../../../../site/src/split/remind";
import type { Items, ItemsReply, Read, ReadReply } from "../server/read";
import type { Invite, Invited, Mine, Storage } from "./account";
import type { Count, ErrorCode, FileInfo, Logged, Snapshot } from "./ledger";
import type { ThankState } from "./thanks";

export const KEY_HEADER = "x-split-key";
export const OWNER_HEADER = "x-split-owner";
export const NEXT_HEADER = "x-split-next";
/** The 查看链接's key, when one is made: it lets people look at the ledger, and nothing else. */
export const VIEW_HEADER = "x-split-view";
/** A key as phones make them: 32 random bytes written in letters, digits, - and _ (43 of them); a little shorter or longer is taken too. */
export const KEY_RE = /^[A-Za-z0-9_-]{22,128}$/;
export const LIVE_PROTOCOL = "split.v1";
/** A person's id in a ledger, as phones make them. */
export const MEMBER_RE = /^[A-Za-z0-9_-]{1,64}$/;
/** A changle.ca account's id, as far as 两清 needs to know one (the rooms server makes them). */
export const ACCOUNT_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** What a file may be: a photo (the phone sends it as a JPEG it made smaller), or a PDF. */
export const FILE_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
const MB = 1024 * 1024;
/** The biggest file. */
export const FILE_MAX = 10 * MB;
/** All of one account's files, in every ledger (the plan's 每人 500 MB). */
export const QUOTA = 500 * MB;
/** When the phone says the room is running out. */
export const WARN_AT = 400 * MB;

export type MakeBody = { id: string; name: string; currency: string; members: Member[] };
export type PushBody = { changes: Sent[] };
export type LockBody = { locked: boolean };
export type Pushed = Snapshot & { took: Took[] };
/** The record: each change as it was sent (with who made it, `sent.by`, when the phone said), its number and when it arrived. */
export type Since = { seq: number; changes: Logged[] };
/** My ledgers, the last one kept first. */
export type MyLedgers = { ledgers: Mine[] };
/** One of my ledgers, as it is now kept. */
export type MineBody = { mine: Mine };
/** A ledger's files, the first stored first. */
export type Files = { files: FileInfo[] };
/** A file stored, and the bytes the sender's account now uses, of its quota. */
export type Stored = { file: FileInfo; used: number; quota: number };
/**
 * My files, as the storage page shows them: the bytes used of the quota, how many no expense uses
 * (and may go now), and each ledger they are in, the most first. (No ledger's name: a phone names
 * the ones it holds.)
 */
export type MyFiles = { used: number; quota: number; unused: Count; ledgers: { id: string; count: number; bytes: number; unused: Count }[] };
/** A friend to invite (their changle.ca account), and the person in the ledger they are, when the phone knows. */
export type InviteBody = { to: string; member?: string };
/** What came of it (src/room/account.ts, `Invited`). */
export type InviteSent = { invite: Invited };
/** The invitations waiting for me, the newest first. */
export type MyInvites = { invites: Invite[] };
/** 催一下 by mail: whom to remind (the person in the ledger who owes me), at which address, and in which language. */
export type RemindBody = { member: string; to: string; lang: "zh" | "en" };
/** It went out. */
export type Reminded = { sent: true };
/** 提醒所有还没转的人: several at once (to the same address as one), each at an address. */
export type ToRemind = { member: string; to: string };
export type RemindAllBody = { people: ToRemind[]; lang: "zh" | "en" };
/** What came of one: it went out; or why not (ApiError has what each means). */
export type ReminderCame = "sent" | "again" | "limit" | "today" | "settled" | "to" | "mail";
/** What came of each, by person; and, with a "today" among them, in how long the site has more mails (ms). */
export type RemindedAll = { reminded: Record<string, ReminderCame>; in?: number };
/** 朋友自己留的邮箱: whom it would be left with, by name (null: nobody), and which people of the ledger's are wanted there, and which are left already. */
export type OwnMail = { from: string | null; want: string[]; left: string[] };
/**
 * One left, by whoever they are in the ledger; "" takes it back. `was`: whom they had said they were when they left it,
 * by mistake; it goes along. `before`: only if they left this same one for the same person before, in one of these
 * ledgers (so that nobody has to leave theirs twice, and it never goes to anybody new by itself).
 */
export type OwnMailBody = { member: string; email: string; was?: string; before?: string[] };
/** 大家的邮箱: emails to write down, each for a person of a ledger ("" takes theirs away), and whether thank-yous go by themselves; each left out stays as it is. */
export type PeopleBody = { people?: Address[]; on?: boolean };
/** The emails the account has written down, the last one first, and whether thank-yous go by themselves. */
export type MyPeople = { people: Address[]; on: boolean };
/** I got this payment (the transfer's id): thank whoever made it, in this language. `hand`: asked for from the payment itself, so it goes at once, switched on or not. */
export type ThankBody = { transfer: string; lang: "zh" | "en"; hand?: boolean };
/** How that stands, and in how many ms it goes (a phone's clock may be minutes off, so no time of day). */
export type Thanking = { state: ThankState; in: number };
/** How the account's thank-yous in a ledger stand, by payment. */
export type Thanks = { thanks: Record<string, Thanking> };
/**
 * 过几天没转，自动提醒一次: switched on in a ledger after so many days (0: off), in which language, and whom it leaves out
 * (their ids); and how the account has it there, with when each person was last reminded (site/src/split/autoplan.ts, which
 * says from it when each goes).
 */
export type AutoBody = { days: number; lang: "zh" | "en"; skip: string[] } | { days: 0 };
export type AutoReminds = AutoState;
export type { Address, Count, FileInfo, Invite, Invited, Items, ItemsReply, Mine, Read, ReadReply, Snapshot, Storage, ThankState };

/**
 * "limit": this network, or this account, has made today's allowance of ledgers (or sent today's
 * files). "quota": a file would take the account past its room. "big": a file bigger than
 * FILE_MAX. "notfound": no such address. "signin": the sign-in is nobody's (401). "down": the
 * rooms server can't say whose it is now, or the bucket didn't take a file (503). "friends": the one
 * invited isn't a friend on changle.ca, or isn't anyone there (403). Reading a receipt: "off" (403),
 * nothing is read here (no key); "budget" (429), the month's money for reading is spent; "failed"
 * (502), Google couldn't read it. (From ErrorCode, the two that came with owners: "owner" is 403, and "locked" is
 * 423: the ledger is locked, and the request had something new in it. "full" is 409 for my
 * ledgers too: an account keeps at most MAX_MINE.) A reminder by mail: "me" (409), the account
 * hasn't said who it is in the ledger; "settled" (409), that person owes it nothing now; "again"
 * (429), they were reminded today already; "limit" (429), the account's reminders today, or that
 * address's, are used up; "today" (429), the site's are (`in`: until it has more, ms); "to" (400), the address is one the site
 * doesn't mail; "mail" (503), it didn't go out. A thank-you: "me" too; "settled" (409), there is no
 * such payment to the account; "to" (400), it has no email for whoever made it, or has them switched
 * off.
 */
export type ApiError = { error: ErrorCode | "limit" | "notfound" | "signin" | "down" | "quota" | "big" | "friends" | "off" | "member" | "budget" | "failed" | "me" | "settled" | "again" | "today" | "to" | "mail"; in?: number };

/** What the live connection sends: the whole ledger, and the number of its last change. */
export type Push = { t: "ledger"; seq: number; ledger: Ledger };
