/*
 * 两清 (changle.ca/split) in a phone-sized browser. With the site running (`npm run dev`) and 两清's
 * server beside it (in tools/split: `npm run dev -- --ip 127.0.0.1 --var ALLOW_TEST_SETTINGS:1`; a
 * run starts more ledgers than one network may in a day):
 *
 *   npx tsx scripts/split_check.ts          everything below
 *   npx tsx scripts/split_check.ts walk     every screen and sheet, in 中文 and in English, at four phone sizes:
 *                                           a picture of each, axe on each (the rules CI runs), nothing wider
 *                                           than the phone, nothing to press smaller than 44px
 *   npx tsx scripts/split_check.ts fits     记一笔 shows whole, with nothing to scroll, at the heights phones
 *                                           really give a web page (a browser's bars take a sixth of the screen);
 *                                           and so does the first page, to someone new, down to its last button
 *   npx tsx scripts/split_check.ts behave   the back button, links, a reload, two tabs, a browser that stores
 *                                           nothing, one without the clipboard, a real keyboard, the three motions;
 *                                           no signal and back, two phones on one ledger, a change that didn't
 *                                           stick, a day's allowance used up, an answer that isn't the server's;
 *                                           an invitation sent and opened (as a chat app hands it over, too),
 *                                           ones that don't get in, the list asking after its ledgers; an
 *                                           expense paid in another currency, changed, and with no rates to be had;
 *                                           signing in, the account's ledgers on a second phone, taken off
 *                                           my ledgers, deleted for everyone, signed out; receipt photos
 *   npx tsx scripts/split_check.ts photos   behave's receipt photos alone: made smaller and kept on the server,
 *                                           seen on a friend's phone, taken off and changed back, sent and not
 *                                           kept, what can't go and why, ten at most, the back button; 照片空间
 *   npx tsx scripts/split_check.ts gate     stage two's gate, as far as this machine can take it: five phones on
 *                                           one ledger recording at once end up with the server's ledger, all
 *                                           five; three recorded with no signal and answers lost on the way back
 *                                           count once; one expense changed on two phones at once; one payment
 *                                           marked on both its people's phones with no signal is recorded once
 *   npx tsx scripts/split_check.ts read     a receipt read for its amount, by the stand-in for Google (the
 *                                           server run with --var FAKE_READ:1): read and said so, not read
 *                                           over what was typed, nothing on it, another currency, none to be had
 *   npx tsx scripts/split_check.ts members  someone who isn't a member: a receipt's photo is kept and nothing is read,
 *                                           with the way to membership where the reading would be (记一笔, 按小票,
 *                                           几张小票), at two sizes and in both languages; the server has the last word
 *   npx tsx scripts/split_check.ts sheet    the sheets under a finger (ui/sheetdrag.ts): dragged by the handle and by a
 *                                           list at its top, followed and brightening the page behind; put down and
 *                                           sprung back, thrown and gone (its back entry with it), pulled up, caught
 *                                           while it springs, a list scrolled down scrolls, a mouse by the handle,
 *                                           a tap on the handle, with less motion
 *   npx tsx scripts/split_check.ts keys     the keypad under a finger: a key goes in as the finger comes down, once,
 *                                           two thumbs overlapping both go in, delete held goes on deleting, a key
 *                                           from a keyboard, a swipe across the amount deletes a digit (not from the
 *                                           screen's edge), the iPhone's tick (a hidden switch flipped by the tap),
 *                                           axe, and a page small enough to scroll: a scroll from a key types nothing
 *   npx tsx scripts/split_check.ts amount   an amount that is there already, changed (input.ts, keyed): a receipt's, typed
 *                                           over and back again; tapped, it is picked and no sheet opens; a digit with
 *                                           nowhere to go shakes it; nothing moves as it is typed; saved and opened again,
 *                                           in another currency too; the line under it opens the details; the fields in the
 *                                           sheets and 几张小票's rows typed over the same way; in English at 320
 *   npx tsx scripts/split_check.ts swipe    an expense's row slid aside (SwipeRow.tsx): once on a phone the top row shows
 *                                           it slides; followed, thrown open, tapped shut; 删除 with 撤销, 再记一笔 (and
 *                                           from 记一笔); one open at a time, closed by a scroll and by Esc; a drag
 *                                           up and down scrolls; not from the screen's edge; a mouse; axe; less motion
 *   npx tsx scripts/split_check.ts motion   pages turning (turns.ts): starting a ledger and a ledger's card go deeper,
 *                                           the bar's back goes back, 记一笔 comes up and goes down, the phone's own
 *                                           back makes no turn of ours; the tabs' ink slides, a panel comes from its
 *                                           side; with less motion, none of it
 *   npx tsx scripts/split_check.ts enter    the keyboard's 下一项 and 完成 (keys.ts): starting a ledger, 详情, the tip and
 *                                           tax, a reminder's phone and email; not while words are put together. And
 *                                           a phone just signed in with nothing on it: looking, couldn't, 重试
 *   npx tsx scripts/split_check.ts own      nobody signed in: a ledger started, shared, locked by its owner; everything
 *                                           the phone kept wiped (as Safari does after a week away) and back again,
 *                                           a friend's phone too; signed in at last, all of it the account's
 *   npx tsx scripts/split_check.ts monthly  每月的账 (smart.ts, monthlyDue): last month's rent asked for on its day, taken to
 *                                           记一笔 as it was and saved, the next one asked for, left for this month; at 320
 *                                           in English; axe
 *   npx tsx scripts/split_check.ts count    what is counted of all this (lib/track.ts): a ledger started, another, a
 *                                           friend's phone in it for the first time, who they are, all square; once each,
 *                                           and nothing about whose
 *   npx tsx scripts/split_check.ts table    算账 from 约时间's ticket (table.ts, FromTable.tsx): 记一笔 at once with everyone who
 *                                           was there, nothing kept until something is recorded, then back on the ticket,
 *                                           which has heard of it; no signal, another ledger on it, a receipt first; and
 *                                           opened from the ticket later, as yourself
 *   npx tsx scripts/split_check.ts movein   从 Splitwise 搬过来: its file chosen, everyone's face with what they stood at
 *                                           there, who you are, moved, and the same on the server; a file that isn't
 *                                           one, another currency, six hundred lines at once
 *   npx tsx scripts/split_check.ts trips    the money of the places people go: a phone in Cancún is offered pesos, a ledger
 *                                           settles in baht, the ones used before come first, a sentence that says dong
 *   npx tsx scripts/split_check.ts say      一句话 at the ledger's foot (SayIt.tsx): the row it will be under the words,
 *                                           recorded from there and taken back, several at once, 改一改, another
 *                                           currency, shut in one step, Enter on a phone and on a computer, and over
 *                                           a small phone's keyboard
 *   npx tsx scripts/split_check.ts begin    who is in a new ledger (Start.tsx): one name, then several at once by commas,
 *                                           each a face in sight; one taken; your own behind your face; the next ledger
 *                                           offers everyone from the last one in a tap, and each of them
 *   npx tsx scripts/split_check.ts ticket   邀请图 (ticket.ts): the invitation as a picture, its code read back as the
 *                                           invitation itself; after 换邀请链接 a new one; shared, held in WeChat
 *   npx tsx scripts/split_check.ts place    a long list keeps its place: back from an expense opened at the bottom, back
 *                                           from 结清, and a new expense still comes into sight; on an iPhone that thinks
 *                                           its keyboard is still up, the buttons at the foot stay there
 *   npx tsx scripts/split_check.ts kept     记一笔 closed unsaved keeps what was typed: back again it's there, said, with
 *                                           重新来; nothing kept when nothing changed; saved, it's gone
 *   npx tsx scripts/split_check.ts tick     标成已转 from a transfer's row: a ring each, a finger ticks one (nothing opens),
 *                                           撤销 in the toast, the last one brings the seal; a locked ledger has none.
 *                                           A long invitation, a search and a double tap as a four-transfer plan changes
 *   npx tsx scripts/split_check.ts held     a finger that stays down before it lifts (held.ts), on a phone whose browser drops
 *                                           a long press, as phones' do: a card, a row, a tab, a ring and a key are pressed
 *                                           all the same, once; a scroll, a row slid aside and a finger gone elsewhere aren't
 *   npx tsx scripts/split_check.ts undo     已转 marked by mistake (Paid.tsx): taken back from its row in 账目 (tapped, or slid
 *                                           aside), from 结清's picture and from its list, each with a way back; whoever
 *                                           has paid stays where they were in the picture, one paid past whoever collects
 *                                           goes round them; everyone square, the picture is under the seal
 *   npx tsx scripts/split_check.ts crowd    结清's picture of a table of fourteen: everybody in it and every transfer, nothing on
 *                                           anything else, by a view link too, through one person too, one pushed across;
 *                                           and 发结清图 of it on one screen
 *   npx tsx scripts/split_check.ts adjust   改金额 on a transfer: less, more, or so much, said as it is typed; saved, only
 *                                           that one changes, with 撤销; a line of its own under 账目, nothing spent; taken
 *                                           off again; between two others, who makes it up; by a 查看链接, to read
 *   npx tsx scripts/split_check.ts cover    代付 (Cover.tsx) on a transfer: one question, who pays for them, and what comes of it
 *                                           said as one is tapped; saved, the two are one everywhere (the picture, the
 *                                           list, the row of faces, 每个人, a friend's phone), with 撤销; something bought
 *                                           later is theirs as one too; split up again; you let one go; the next ledger
 *                                           remembers the two; in English at 320
 *   npx tsx scripts/split_check.ts others   替别人付 from the ledger's own page (Cover.tsx, CoverSheet): over the faces while somebody
 *                                           else has something to pay; you pay, for as many as you like, and what comes of it;
 *                                           somebody else pays; all of them at once; one face, one sum, on a friend's phone
 *                                           too, with 撤销 for all of it; locked, not there; in English at 320
 *   npx tsx scripts/split_check.ts total    你一共付了多少 under where you stand (LedgerPage.tsx, MyTotal): still to pay, paid at the
 *                                           till for everyone, somebody else's in it; a tap opens your statement; whose turn
 *                                           it is, still said in 谁付的; in English at 320
 *   npx tsx scripts/split_check.ts people   所有人 (Everyone.tsx), from the line over the faces: somebody new, and whether they are
 *                                           in on what is there (all of it, only from now on, picked); somebody off, at once or
 *                                           with the same question, or held by what they paid; left out from now on and counted
 *                                           again; each with 撤销, on the server too; a friend's phone; locked; in English at 320
 *   npx tsx scripts/split_check.ts way      锁定这种转法 (Hub.tsx): whoever started the ledger keeps it one way, a friend sees which
 *                                           and can't change it, by a 查看链接 too; changed while kept; anybody's again
 *   npx tsx scripts/split_check.ts hub      都转给一个人: one tap, and it goes to who fronted the most (or has been collecting);
 *                                           换人 has only those who should collect; one paid already changes nothing
 *   npx tsx scripts/split_check.ts carry    what is unpaid in one ledger brought to the next (Carry.tsx): asked about over the
 *                                           list, the old ledger's latest asked for first, one entry in the new one and ticks in
 *                                           the old, on every phone; sent back from either end, with no signal, from ⋯, from a
 *                                           phone without the old one, by deleting the new one; into another currency
 *   npx tsx scripts/split_check.ts late     过几天没转加利息 (Late.tsx), on a ledger ten days old: off, chosen, on; a friend's phone
 *                                           a week late, paid with its interest; the other let off; the record, a reminder,
 *                                           the picture, a view link; in English on the narrowest phone
 *   npx tsx scripts/split_check.ts thanks   大家的邮箱 (Mails.tsx): everyone's typed once and kept in the account, known in the
 *                                           next ledger; money marked as received thanks whoever paid by mail two minutes
 *                                           later, not when it is taken back; by hand from the payment; switched off; no
 *                                           signal; two people of one name; signed out; in English on the narrowest phone
 *   npx tsx scripts/split_check.ts everyone 提醒还没转的人 (RemindAll.tsx): everyone who hasn't paid mailed their own part in one
 *                                           go, one left out, an email that isn't one, reminded today already, the site's
 *                                           mails used up, no signal; the same for the group chat; money for somebody else,
 *                                           for whoever started the ledger only; signed out; in English on the narrowest phone
 *   npx tsx scripts/split_check.ts ownmail  朋友自己留的邮箱 (OwnMail.tsx): a friend who comes in by the link asked for theirs
 *                                           once, over the ledger; left, on the phone of whoever started it, mailed at;
 *                                           先不用; changed and taken back; whose aren't asked for; no signal; in English
 *                                           on the narrowest phone, and over a keyboard
 *   npx tsx scripts/split_check.ts auto     过几天没转，自动提醒一次 (AutoRemind.tsx): off until switched on; the day it comes to and
 *                                           to whom; the account told the day before, by a mail that opens 结清; whoever is
 *                                           ticked by then left alone, the rest mailed once; an old bill, one left out, one
 *                                           reminded by hand, an address that is no good; changed, off, no signal; whose it
 *                                           isn't; in English on the narrowest phone, and on a phone in China
 *   npx tsx scripts/split_check.ts manual   怎么用 (Manual.tsx), in both languages, at 390 and 320: the way there from the first
 *                                           page, a new ledger and its ⋯; every topic opened, with its steps and its
 *                                           pictures; one by its address; the chips; its link sent on; back in one step
 *                                           however much was opened; no signal
 *   npx tsx scripts/split_check.ts sample   the three examples and 跟着手指学一遍 (Sample.tsx, Lesson.tsx), on a phone with no
 *                                           ledgers: changed like any ledger, kept, started over with 撤销, and what each
 *                                           can't do; nothing of them asked of a server, or among the phone's ledgers; the
 *                                           lesson tapped through, each step's place lit and nothing in its way, and
 *                                           放给我看 by itself; left half way; a phone with ledgers has both in 怎么用; axe
 *   npx tsx scripts/split_check.ts friends  friends on changle.ca: picked while starting a ledger, or added to one that is going, and invited
 *                                           as it is made, invited from the invitation, told in the chat; their
 *                                           invitations joined, turned down, and out of date once the link
 *                                           changed; signed out, a locked ledger, an account with no friends
 *
 * Options: --base http://127.0.0.1:5173 (a build: `npx vite preview`, then --base http://127.0.0.1:4173),
 * --out <folder for the pictures>. CHROME=/path/to/chrome uses that browser, else Playwright's own
 * (`npx playwright install chromium`). ENGINE=webkit walks in Safari's own engine instead
 * (`npx playwright install webkit`): half the phones that open 两清 have no other. It takes no fingers from
 * a script, so what is about them stays Chrome's here, and an iPhone's (tools/split/scripts/phones).
 *
 * Nothing leaves the machine: the ledgers go to the server running on it, every phone here starts
 * with none, and the names in them are made up. The site's rooms server is never asked either:
 * each phone has a stand-in for it (rooms), with made-up exchange rates (RATES) and made-up
 * accounts. Most phones that start ledgers here are signed in, each as an account of its own that
 * the local 两清 server knows too (its stand-in for the rooms server, tools/split/tests/rooms); the
 * ones nobody is signed in on are `own`'s. Pointed anywhere else (--base a preview, or
 * changle.ca), the server is left alone: every phone here is given no way to reach it, so it shows
 * what a phone with no signal shows, and the checks that need a server are skipped. This never
 * makes a ledger on the real server: its keys aren't kept, so it couldn't be deleted.
 *
 * (Inside page.evaluate, no named functions: tsx wraps them in a helper the page doesn't have.)
 */
import AxeBuilder from "@axe-core/playwright";
import { chromium, devices, webkit, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import jsQR from "jsqr";
import QRCode from "qrcode";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { autoTime } from "../src/split/autoplan";
import { bcDay } from "../src/split/core";
import { dayName, localDay } from "../src/split/format";
import { dayCounted } from "../src/split/interest";
import { dayLabel } from "../src/split/lines";
import { say, W, type Word } from "../src/split/words";

type Lang = "zh" | "en";
const args = process.argv.slice(2);
const flag = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const what = args.find((a) => ["walk", "adjust", "cover", "others", "fits", "behave", "photos", "gate", "friends", "read", "members", "view", "search", "pay", "kinds", "refund", "payers", "items", "remind", "keyboard", "sentence", "say", "monthly", "count", "table", "movein", "trips", "moment", "graph", "crowd", "total", "people", "way", "code", "review", "sheet", "keys", "amount", "swipe", "motion", "enter", "own", "begin", "ticket", "place", "kept", "tick", "held", "undo", "hub", "carry", "import", "manual", "late", "thanks", "everyone", "ownmail", "auto", "worst", "faces", "push", "turn", "sample", "speed"].includes(a)) ?? "all";
const base = flag("--base") ?? "http://127.0.0.1:5173";
const out = flag("--out") ?? join(tmpdir(), "split-check");
mkdirSync(out, { recursive: true });
/** Is the site on this machine? Only then is its server one this may make ledgers on. */
const local = ["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname);
if (!local) console.log(`${base} is not this machine: its server is left alone (every phone here has no signal), and the checks that need one are skipped\n`);
const API = "**/split/api/**";
const KEPT = "changle.split.v2";
/** The card of a ledger of the phone's own. (With none, the first page has three more, under 先练练手: the examples.) */
const MINE = ".split-ledgers:not(.is-examples) .split-ledger";
/** Where the site asks for exchange rates (the rooms server, src/tools/fx.ts), and what these phones are told instead: so many of each for one US dollar. */
const FX = /\/api\/fx$/;
const RATES = { CAD: 1.4012, CNY: 7.1, USD: 1, HKD: 7.8, EUR: 0.92, GBP: 0.79, JPY: 153.6, KRW: 1389.5, TWD: 32.3, SGD: 1.34, AUD: 1.52, MXN: 19.98, THB: 34.1, VND: 26040, MYR: 4.18 };
/** Where the site keeps the last rates it was given. */
const FX_KEPT = "changle.fx.v1";

let failed = 0;
const ok = (cond: unknown, msg: string) => {
  if (!cond) failed++;
  console.log(cond ? "ok  " : "FAIL", msg);
};
/** The fields named in `want` are what `got` has (in any order), and it has none of them missing. */
const eqJson = (got: Record<string, unknown>, want: Record<string, unknown>, msg: string) => {
  const pick = JSON.stringify(Object.fromEntries(Object.keys(want).map((k) => [k, got[k]])));
  ok(pick === JSON.stringify(want), `${msg}${pick === JSON.stringify(want) ? "" : ` → ${pick}`}`);
};
const WEBKIT = process.env.ENGINE === "webkit";
const browser = WEBKIT ? await webkit.launch() : await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox"] } : {});
if (WEBKIT) {
  // (it has no permission by the clipboard's name to give, and asks a person before a page reads it: what was copied is kept beside it, once Safari really took it)
  const make = browser.newContext.bind(browser);
  browser.newContext = async (options) => {
    const ctx = await make(options);
    ctx.grantPermissions = async () => {};
    await ctx.addInitScript(`(() => {
      const board = navigator.clipboard;
      if (!board) return;
      const take = board.writeText.bind(board);
      let last = "";
      Object.defineProperty(board, "writeText", { configurable: true, value: (text) => take(text).then(() => { last = text; }, (e) => { console.error("not copied: " + e); throw e; }) });
      Object.defineProperty(board, "readText", { configurable: true, value: () => Promise.resolve(last) });
      // (copied the old way: what is selected in the field it goes through)
      addEventListener("copy", (e) => { const f = e.target; if (f && f.value !== undefined) last = f.value.slice(f.selectionStart, f.selectionEnd); }, true);
    })()`);
    return ctx;
  };
}
/** Only Chrome takes a finger from a script. In Safari's engine a part that comes to one ends there, and says so: an iPhone's own finger has the rest (tools/split/scripts/phones). */
const upToAFinger = (part: () => Promise<void>) =>
  part().catch((e) => {
    if (!WEBKIT || !`${e}`.includes("only available in Chromium")) throw e;
    console.log("(from here on it takes a finger: an iPhone's, in Safari)");
  });
const errors: string[] = [];
/** A browser says so in its console when a request fails. Where a check takes the signal away on purpose, that is expected. */
const noSignal = /Failed to load resource|WebSocket connection to|ERR_INTERNET_DISCONNECTED/;
/** Safari's engine says this of whatever was still being asked for as its page was left (the world's pictures being unpacked from their bytes too: TurningWorld.tsx); and of a layout that settled a frame late (no fault to the site either: lib/oopsWords.ts). */
const leftBehind = WEBKIT ? /(Fetch API cannot|Cannot) load .* due to access control checks|ResizeObserver loop/ : /^$/;
const watch = (page: Page, signalMayGo = !local) => {
  page.on("console", (m) => m.type() === "error" && !(signalMayGo && noSignal.test(m.text())) && !leftBehind.test(m.text()) && errors.push(`${page.url()}: ${m.text()}`));
  page.on("pageerror", (e) => !notOurs(page, `${e}`) && !leftBehind.test(`${e}`) && errors.push(`${page.url()}: ${e}`));
};
/** Going back to the site's home page, the browser gives up its own turn between two pages (global.css, @view-transition) and says so there: nothing of 两清's, and nothing anyone sees. */
const notOurs = (page: Page, said: string) => !new URL(page.url()).pathname.startsWith("/split") && said.includes("ViewTransition opt-in disabled");
/** The site's own address: anything a page asks for at /api/ anywhere else is the rooms server's. */
const site = new URL(base).origin;
/**
 * A changle.ca account of a phone's own: "test-account-" and this is its session
 * (tools/split/tests/accounts.ts). Its name there is what follows the "_" (Check); and every
 * account is in a circle of its own (what comes before the "_"), whose other accounts are its
 * friends: both rooms servers, the stand-in here and the one beside 两清's server, say so.
 */
const anAccount = (name = "Check") => `ck${randomBytes(6).toString("hex")}_${name}`;
const sessionOf = (account: string) => `test-account-${account}`;
/** Who else is in an account's circle: its friends on changle.ca, by the name after the "_" in their account, and the name they go by there. */
const CAST: [string, string][] = [
  ["Amy", "阿美"],
  ["Wang", "小王"],
  ["Jason", "Jason"],
  ["Li", "小李"],
  ["Mia", "Mia"],
];
const circleOf = (account: string) => account.slice(0, account.indexOf("_"));
/** A friend of `account`'s, by the name after the "_" in theirs. */
const friendOf = (account: string, name: string) => `${circleOf(account)}_${name}`;
/** Who is a member of changle.ca (reading a receipt is theirs): everyone, but for an account whose name ends in "_Free" (tools/split/tests/accounts.ts, memberOf, says the same to 两清's server). `lapsed`: the page still has one down as a member. */
const lapsed = new Set<string>();
const isMember = (account: string) => !account.endsWith("_Free") || lapsed.has(account);
/** The account as the rooms server describes it to its own phone (src/account/AccountContext.tsx, SelfUser). */
const userOf = (account: string) => ({ id: account, name: "Check", city: "", gender: "", bio: "", av: 0, ac: 2, handle: account, since: 0, email: "check@example.com", phone: "", admin: false, member: isMember(account) ? { tier: "gift", until: null, since: 0 } : null });
/** The messages phones sent in the site's chat, to whom and what: an invitation's friend is told there. */
const chats: { from: string; to: string; body: string }[] = [];
/** Where the site keeps who is signed in on a phone (src/lib/api.ts, src/account/AccountContext.tsx). */
const SESSION = "changle.session";
const ME = "changle.me";
/**
 * The rooms server (site/worker), as these phones see it: a stand-in, so the real one is never
 * asked. The site is open, no sign-in is kept in a cookie, today's rates are RATES, and every
 * "test-account-…" session is that account. Signing in through the site's own sheet signs the
 * phone in as a new account of its own. Anything else asked of it is a finding.
 */
/** Phones made while this is on are asked for their owner's email as they come into a ledger (朋友自己留的邮箱, `own`). The rest have said 先不用 before: the question would lie over whatever they came to check. */
let askOwn = false;
const rooms = async (ctx: BrowserContext) => {
  if (!askOwn)
    await ctx.addInitScript(() => {
      try {
        if (!localStorage.getItem("changle.split.own.v1")) localStorage.setItem("changle.split.own.v1", '{"no":true}');
      } catch {
        /* (a page with no storage of its own) */
      }
    });
  await ctx.route(
    (url) => url.origin !== site && url.pathname.startsWith("/api/"),
    (route) => {
      const req = route.request();
      const at = new URL(req.url()).pathname;
      const who = /^Bearer test-account-([A-Za-z0-9_-]{7,60})$/.exec(req.headers().authorization ?? "")?.[1];
      const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
      if (at === "/api/status") return json(200, { paused: false });
      if (at === "/api/fx") return json(200, { rates: RATES, at: Date.now() - 3_600_000, source: "check" });
      // the owner's changes to the site's words (src/lib/copy.ts): none, so every page says what the code does
      if (at === "/api/copy" && req.method() === "GET") return json(200, { zh: {}, en: {} });
      if (at === "/api/auth/restore") return route.fulfill({ status: 204 });
      if (at === "/api/auth/keep" || at === "/api/auth/logout") return json(200, { ok: true });
      if (at === "/api/me" && req.method() === "GET") return who ? json(200, { user: userOf(who) }) : json(401, { error: "signin" });
      if (at === "/api/auth/code") return json(200, { sent: true, dev: "123456" });
      // an account's friends: the others in its circle (an account with none has none)
      if (at === "/api/friends" && req.method() === "GET") {
        if (!who) return json(401, { error: "signin" });
        const friends = who.includes("_") ? CAST.map(([key, name], i) => ({ id: friendOf(who, key), name, city: "", gender: "", bio: "", av: 0, ac: i + 3, handle: key, since: 0, last: null, unread: 0 })).filter((f) => f.id !== who) : [];
        return json(200, { friends, incoming: [], outgoing: [], blocked: [] });
      }
      const chat = /^\/api\/chat\/([A-Za-z0-9_-]+)$/.exec(at)?.[1];
      if (chat && req.method() === "POST") {
        if (!who) return json(401, { error: "signin" });
        const body = String((req.postDataJSON() as { body?: unknown } | null)?.body ?? "");
        chats.push({ from: who, to: chat, body });
        return json(200, { message: { id: chats.length, from: who, body, at: Date.now(), read: false } });
      }
      if (at === "/api/auth/verify") {
        const account = anAccount();
        return json(200, { token: sessionOf(account), user: userOf(account) });
      }
      errors.push(`a page asked the rooms server for ${req.method()} ${at}, which these checks have no stand-in for`);
      return route.abort("failed");
    },
  );
  // (the live line a signed-in page keeps open: it hears nothing, and answers a ping)
  await ctx.routeWebSocket(
    (url) => url.origin.replace(/^ws/, "http") !== site && url.pathname === "/api/live",
    (ws) => ws.onMessage((m) => m === "ping" && ws.send("pong")),
  );
};
/**
 * Anything that reaches past a phone's right edge, for as little as a frame, and isn't cut off there makes an Android
 * phone draw the whole page smaller to fit it in, and big again once it is gone: 两清's stamp as it came down shook the
 * page so, and so did an amount pushed right across (a finger on Android, 2026-12-22). Said as an error of the page's,
 * with what it was, so every part of this check is held to it.
 */
const tooWide = `(() => {
  const said = new Set();
  const look = () => {
    requestAnimationFrame(look);
    const root = document.documentElement;
    if (!root || root.scrollWidth <= root.clientWidth + 1) return;
    const cut = (el) => { for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) if (getComputedStyle(up).overflowX !== "visible" && up.getBoundingClientRect().right <= root.clientWidth + 1) return true; return false; };
    const who = [...document.querySelectorAll("body *")].filter((el) => el.getBoundingClientRect().right > root.clientWidth + 1 && !cut(el)).slice(0, 3).map((el) => el.tagName.toLowerCase() + "." + (el.getAttribute("class") || "").split(" ").join(".")).join(", ");
    if (said.has(who)) return;
    said.add(who);
    console.error("wider than the phone: " + root.scrollWidth + " of " + root.clientWidth + " px, by " + (who || "?"));
  };
  requestAnimationFrame(look);
})()`;
const phone = async (width: number, height: number, lang: Lang, motion: "reduce" | "no-preference" = "reduce", video?: string, says?: string, zone = process.env.TZ_ID) => {
  // (`video`: a folder the phone's screen is recorded into, as a film, until it is closed; `says`: the user agent it goes by)
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: lang === "zh" ? "zh-CN" : "en-CA",
    reducedMotion: motion,
    serviceWorkers: "block",
    // (in Safari's engine it says it is an iPhone: what the site does for those alone is walked too)
    ...(WEBKIT || says ? { userAgent: says ?? devices["iPhone 15 Pro"].userAgent } : {}),
    // (TZ_ID=Asia/Tokyo walks it as a phone in Tokyo would: 记一笔 then offers yen)
    ...(zone ? { timezoneId: zone } : {}),
    // (filmed at the screen's own size: a film is made of the page as CSS draws it, not of the phone's pixels)
    ...(video ? { recordVideo: { dir: video, size: { width, height } } } : {}),
  });
  await rooms(ctx);
  await ctx.addInitScript(tooWide);
  if (!local) {
    await ctx.route(API, (route) => route.abort("internetdisconnected"));
    await ctx.routeWebSocket(/\/split\/api\//, (ws) => void ws.close());
  }
  await ctx.route("https://open.er-api.com/**", (route) => route.abort("internetdisconnected"));
  return ctx;
};
const signedIn = new WeakSet<BrowserContext>();
/**
 * This phone is signed in to changle.ca from its first page on, as `account` (a new one of its own
 * unless given): what the site keeps on a phone that is. Once: signing out on it later stays so.
 */
const signIn = async (ctx: BrowserContext, account = anAccount()) => {
  signedIn.add(ctx);
  await ctx.addInitScript(
    ([s, session, m, me]) => {
      try {
        if (localStorage.getItem("check.signed")) return;
        localStorage.setItem("check.signed", "1");
        localStorage.setItem(s, session);
        localStorage.setItem(m, me);
      } catch {
        /* (a page with no storage of its own) */
      }
    },
    [SESSION, sessionOf(account), ME, JSON.stringify(userOf(account))] as const,
  );
  return account;
};
/** The site's own sign-in sheet, open on the page: an email, the code (the stand-in's comes filled in), and signed in as a new account. */
const viaSheet = async (page: Page, lang: Lang) => {
  await page.locator("#si-email").fill("check@example.com");
  await page.getByRole("button", { name: lang === "zh" ? "发验证码" : "Send me a code", exact: true }).click();
  await page.getByRole("button", { name: lang === "zh" ? "确认" : "Confirm", exact: true }).click();
  await page.locator("#si-email, .otp-input").waitFor({ state: "detached" });
};
/** Who the page is signed in as, by what the site keeps (null: nobody). */
const signedAs = async (page: Page) => /^test-account-(.+)$/.exec(String(await page.evaluate(`localStorage.getItem(${JSON.stringify(SESSION)})`)))?.[1] ?? null;
/** Signed out, as the site does it (what it keeps of the sign-in comes off the phone), or signed in again as `account`; then the page loaded afresh. */
const signTo = async (page: Page, account: string | null) => {
  await page.evaluate(
    account
      ? `localStorage.setItem(${JSON.stringify(SESSION)}, ${JSON.stringify(sessionOf(account))}); localStorage.setItem(${JSON.stringify(ME)}, ${JSON.stringify(JSON.stringify(userOf(account)))})`
      : `localStorage.removeItem(${JSON.stringify(SESSION)}); localStorage.removeItem(${JSON.stringify(ME)})`,
  );
  await page.reload();
};
/** The signed-in account's ledgers as the server keeps them ("my ledgers"), asked for with the page's sign-in. */
const myLedgers = async (page: Page) =>
  (await page.evaluate(`fetch("/split/api/me/ledgers", { headers: { authorization: "Bearer " + localStorage.getItem(${JSON.stringify(SESSION)}) } }).then((r) => (r.ok ? r.json() : { ledgers: [] }))`)) as { ledgers: { id: string; key: string; owner?: string; me?: string }[] };
/** From here on this phone gets no rates from anywhere, and has none kept. */
const noRates = async (ctx: BrowserContext, page: Page) => {
  await ctx.route(FX, (route) => route.abort("internetdisconnected"));
  // (on a busy machine the last ones asked for come in late, and are kept again)
  await page.waitForTimeout(400);
  await page.evaluate(`localStorage.removeItem(${JSON.stringify(FX_KEPT)})`);
};
/** What a phone keeps of its ledgers (src/split/store.ts). */
type Kept = { held: { key: string; owner?: string; next?: string; acct?: string; made: boolean; seq: number; server: { id: string; name: string; members: { id: string; name: string }[]; entries: unknown[] }; waiting: unknown[]; lost: unknown[] }[]; me: Record<string, string> };
const keptBy = async (page: Page): Promise<Kept> => JSON.parse(String(await page.evaluate(`localStorage.getItem(${JSON.stringify(KEPT)})`))) as Kept;
/** A phone that already holds these ledgers when it opens the site (as it will after joining by a link). */
const holding = (ctx: BrowserContext, kept: unknown) =>
  ctx.addInitScript(
    ([k, v]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, v);
    },
    [KEPT, JSON.stringify(kept)] as const,
  );
/** What the server holds of a ledger, asked for with the key the phone keeps. */
const onServer = async (page: Page, id: string, key: string) =>
  (await page.evaluate(`fetch("/split/api/ledgers/${id}", { headers: { "x-split-key": ${JSON.stringify(key)} } }).then((r) => (r.ok ? r.json() : { seq: -1, ledger: { entries: [], members: [], name: String(r.status) } }))`)) as { seq: number; ledger: { name: string; entries: { id: string; gone?: number }[]; members: { name: string }[] } };
/** The line a ledger's page says about the server, or null when it says nothing. */
const syncSaid = async (page: Page) => ((await page.locator(".split-page > .split-sync").count()) ? ((await page.locator(".split-page > .split-sync").textContent()) ?? "") : null);
/** The site in this language (its own setting, which a phone's language only sets the first time). */
const speak = (ctx: BrowserContext, lang: Lang) =>
  ctx.addInitScript((settings) => {
    if (!localStorage.getItem("lazysusan.settings.v1")) localStorage.setItem("lazysusan.settings.v1", settings);
  }, JSON.stringify({ lang, players: [], sound: false, music: false, customPenalty: "" }));
/** A line without its spaces and line breaks: where it is broken is the page's business (parts.tsx, Sentences). */
const solid = (s: string) => s.replace(/\s/g, "");
const re = (s: string) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
/** Every sheet is shut (one sheet opening another leaves two open for a moment). */
/** 结清's transfers, a line each, as they read. */
const planOf = async (page: Page) => (await page.locator("#split-settle .split-due .split-row").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim());
const closed = (page: Page) => page.waitForFunction(`!document.querySelector("dialog[open]")`);
// 记一笔's note is in the 详情 sheet, which the line under 分摊 opens (Steve, 2026-11-19)
const detailsLine = (page: Page) => page.locator(".split-details-line");
const noteInSheet = (page: Page) => page.locator("dialog[open] .split-details > label.split-field:first-child input");
async function setNote(page: Page, text: string | ((was: string) => string)) {
  await detailsLine(page).click();
  const field = noteInSheet(page);
  await field.waitFor();
  await field.fill(typeof text === "string" ? text : text(await field.inputValue()));
  await page.keyboard.press("Escape");
  await closed(page);
}
/** On an open transfer, its one button: 收到了 on money for you, 转好了 on yours to send, 标成已转 on anyone else's. */
const marking = (page: Page) => page.getByRole("dialog").getByRole("button", { name: new RegExp(`^(${(["receivedIt", "sentIt", "markPaid"] as const).flatMap((k) => [W[k].zh, W[k].en]).map((x) => re(x).source).join("|")})$`) });
/**
 * A 查看链接 opened for the first time on a phone asks which of them is looking (looking.ts): one of them, by name, or nobody in
 * particular (先看看账本).
 */
async function lookingAs(page: Page, who?: string) {
  const asks = page.locator("dialog[open]").filter({ has: page.locator(".split-looks") });
  await asks.waitFor({ timeout: 15_000 });
  await (who ? asks.locator(".split-looks-one", { hasText: who }).first() : asks.locator(".ui-sheet-footer .ui-button")).click();
  await closed(page);
}
/** In a reminder, the fields for a text or an email unfolded (open already for someone reached that way before). */
async function fieldsIn(page: Page) {
  const more = page.locator("dialog[open] .split-remind .split-more");
  await more.waitFor();
  if ((await more.getAttribute("aria-expanded")) === "false") await more.click();
}
/** In 详情, 更多 opened: the shop, the place, what paid, the tip and tax, 退款 (open already when some of it is filled in). */
async function moreIn(page: Page) {
  const more = page.locator("dialog[open] .split-more");
  await more.waitFor();
  if ((await more.getAttribute("aria-expanded")) === "false") await more.click();
}
async function noteOf(page: Page) {
  await detailsLine(page).click();
  const field = noteInSheet(page);
  await field.waitFor();
  const note = await field.inputValue();
  await page.keyboard.press("Escape");
  await closed(page);
  return note;
}
/**
 * On a ledger just started the phone asks by itself whether to bring over what an earlier one has left (Import.tsx): put
 * away, for what comes next. (A dot on 导入账单 says there is something; with no signal it doesn't come up.)
 */
const notNow = async (page: Page) => {
  if (!(await page.locator(".split-import-icon > i").count())) return;
  const sheet = page.locator("dialog[open]", { has: page.locator(".split-carry") });
  if (!(await sheet.waitFor({ timeout: 10_000 }).then(() => true, () => false))) return;
  await sheet.locator(".ui-sheet-footer .ui-button-quiet").click();
  await closed(page);
};
/** A ledger just started comes up with its invitation open: closed, for what comes next (`came`: which is the sheet that then comes up by itself). */
const pastInvite = async (page: Page, came = false) => {
  await page.locator("dialog[open] .split-invite-all").waitFor();
  await page.keyboard.press("Escape");
  await closed(page);
  if (!came) await notNow(page);
};
const key = (page: Page, d: string) => (d === "+" ? page.locator(".split-key.is-plus") : page.locator(".split-key", { hasText: new RegExp(`^${d === "." ? "\\." : d}$`) })).click();
const type = async (page: Page, digits: string) => {
  for (const d of digits) await key(page, d);
};
const path = (page: Page) => new URL(page.url()).pathname;
/**
 * A receipt as a phone's camera takes one (3024 by 4032, a few MB): a JPEG drawn in the page, so the
 * page's own shrinking has a real photo to make smaller. `mark` is printed on it, to tell two apart.
 */
const receipt = async (page: Page, mark = "1", width = 3024, height = 4032) =>
  Buffer.from(
    String(
      await page.evaluate(`(async () => {
        const w = ${width}, h = ${height};
        const c = new OffscreenCanvas(w, h);
        const g = c.getContext("2d");
        g.fillStyle = "#efe9dc"; g.fillRect(0, 0, w, h);
        // (a camera's noise, so the JPEG is as big as a photo's)
        for (let i = 0; i < 9000; i++) { g.fillStyle = "rgba(60,50,40," + (Math.random() * 0.25) + ")"; g.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 30, 6 + Math.random() * 30); }
        g.fillStyle = "#2a2622"; g.textAlign = "center"; g.font = "bold " + Math.round(w / 11) + "px sans-serif";
        g.fillText("CAFE ${mark}", w / 2, h * 0.12);
        g.textAlign = "left"; g.font = Math.round(w / 20) + "px monospace";
        ["2 x Poutine     24.00", "1 x Burger      18.50", "3 x Beer        27.00", "Tax              9.10", "TOTAL           78.60"].forEach((l, i) => g.fillText(l, w * 0.1, h * (0.3 + i * 0.09)));
        const b = await c.convertToBlob({ type: "image/jpeg", quality: 0.92 });
        const bytes = new Uint8Array(await b.arrayBuffer());
        let s = "";
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(s);
      })()`),
    ),
    "base64",
  );
/** A PDF, as far as its first bytes go (the server looks at those). */
const aPdf = (mark = "1") => Buffer.from(`%PDF-1.7\n% invoice ${mark}\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n`);
/** A ledger's photos as the server lists them, asked for with the key. */
const filesOn = async (page: Page, id: string, key: string) =>
  (await page.evaluate(`fetch("/split/api/ledgers/${id}/files", { headers: { "x-split-key": ${JSON.stringify(key)} } }).then((r) => (r.ok ? r.json() : { files: [], status: r.status }))`)) as { files: { id: string; size: number; type: string }[]; status?: number };

// ---------- walk: every screen, looked at and checked ----------
async function walk(lang: Lang, width: number, height: number) {
  const t = (k: Word) => W[k][lang];
  const ctx = await phone(width, height, lang);
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
  await speak(ctx, lang);
  const page = await ctx.newPage();
  // (this walk takes the signal away on purpose, further down)
  watch(page, true);
  const findings: string[] = [];
  const button = (k: Word) => page.getByRole("button", { name: t(k), exact: true });

  let shots = 0;
  const shot = async (name: string, on: Page = page) => {
    shots++;
    await on.waitForTimeout(350);
    // the way back at the bar's own start (once, in Safari's engine, the whole bar had moved a place along: 18-missing, 2026-12-22)
    const along = await on.evaluate(() => {
      const bar = [...document.querySelectorAll<HTMLElement>(".split-bar")].find((b) => b.getClientRects().length);
      const by = bar ? bar.firstElementChild!.getBoundingClientRect().left - bar.getBoundingClientRect().left : 0;
      return Math.abs(by) > 1 ? `${Math.round(by)}px: ${bar!.childNodes.length} in it, ${getComputedStyle(bar!).gridTemplateColumns} / ${getComputedStyle(bar!).gridTemplateRows}, ${bar!.outerHTML.slice(0, 300)}` : "";
    });
    if (along) findings.push(`${name}: the top bar has moved along by ${along}`);
    await on.screenshot({ path: join(out, `${name}-${lang}-${width}x${height}.png`) });
    const results = await new AxeBuilder({ page: on }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    for (const v of results.violations) for (const n of v.nodes) findings.push(`${name}: axe ${v.impact} ${v.id} ${JSON.stringify(n.target)}`);
    const wide = await on.evaluate(() => {
      const w = document.documentElement.clientWidth;
      const found: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>("body *")) {
        const r = el.getBoundingClientRect();
        // (what scrolls sideways inside a row of its own, like 记一笔's names, may run past the edge)
        let inRow = false;
        for (let up = el.parentElement; up && up !== document.body && !inRow; up = up.parentElement) inRow = ["auto", "scroll"].includes(getComputedStyle(up).overflowX);
        // (nor what can't be seen, waiting at the side: whether the page is wider for it is measured below)
        if (r.width && (r.right > w + 0.5 || r.left < -0.5) && !el.closest(".ui-visually-hidden") && !inRow && el.checkVisibility({ opacityProperty: true })) found.push(`${el.tagName.toLowerCase()}.${el.className} ${Math.round(r.left)}..${Math.round(r.right)}`);
      }
      return { scroll: document.documentElement.scrollWidth - w, found: found.slice(0, 4) };
    });
    if (wide.scroll > 0 || wide.found.length) findings.push(`${name}: wider than the phone by ${wide.scroll}px ${wide.found.join(" | ")}`);
    const small = await on.evaluate(() => {
      const found: string[] = [];
      const top = document.querySelector("dialog[open]") ?? document.body;
      for (const el of top.querySelectorAll<HTMLElement>("button, a[href], input, [role=radio], [role=checkbox], [role=tab]")) {
        // (hidden on purpose, as the photo picker a button opens: nothing to press)
        if (el.closest(".ui-visually-hidden")) continue;
        const r = el.getBoundingClientRect();
        if (r.width && r.height && (r.height < 43.5 || r.width < 43.5)) found.push(`${el.tagName.toLowerCase()}.${el.className} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 16)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      return found;
    });
    for (const s of small) findings.push(`${name}: smaller than 44px: ${s}`);
    // what a button or a tab says: turned at a space if it must be, never in the middle of a word ("Add expens e", 2026-12-21)
    const broken = await on.evaluate(() => {
      const found: string[] = [];
      const range = document.createRange();
      const walker = document.createTreeWalker(document.querySelector("dialog[open]") ?? document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const text = walker.currentNode as Text;
        const el = text.parentElement;
        if (!el?.closest(".ui-button, [role=tab], [role=radio], .split-dock-way") || el.closest(".ui-visually-hidden")) continue;
        for (const word of text.data.matchAll(/[A-Za-z][A-Za-z']{2,}/g)) {
          range.setStart(text, word.index);
          range.setEnd(text, word.index + word[0].length);
          if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) found.push(`"${word[0]}" of "${text.data}"`);
        }
      }
      return found;
    });
    for (const b of broken) findings.push(`${name}: a word broken in two: ${b}`);
  };

  /** 开一个账本's sheet, filled in (`press`: opened by its button; or already open) */
  const startSheet = async (name: string, me: string, others: string[], currency?: string, press = true) => {
    if (press) await button("start").click();
    const sheet = page.getByRole("dialog");
    await sheet.locator("input").nth(0).fill(name);
    await nameMe(sheet, me);
    for (const n of others) {
      await sheet.locator("#split-who-else").fill(n);
      await sheet.getByRole("button", { name: t("add"), exact: true }).click();
    }
    if (currency) {
      await sheet.locator("button.split-field[aria-expanded]").click();
      await sheet.getByRole("button", { name: currency, exact: true }).click();
    }
    return sheet;
  };
  let payerShot = false;
  const fill = async (amount: string, payer: string | null, note: string | null) => {
    await button("addExpense").click();
    await type(page, amount);
    // (the first one in the sheet the words open, the others by their face on the page)
    if (payer && !payerShot) {
      payerShot = true;
      await page.getByRole("button", { name: re(t("payer")) }).click();
      await shot("04a-payer");
      await page.getByRole("dialog").getByRole("radio", { name: re(payer) }).click();
      await closed(page);
    } else if (payer) await page.locator(".is-payers").getByRole("radio", { name: re(payer) }).click();
    if (note) await setNote(page, note);
  };

  await page.goto(`${base}/split`);
  await button("start").waitFor();
  await shot("01-empty");
  // nobody has to sign in to start one: the sheet opens, and asks for the name this phone has none of
  await button("start").click();
  await page.getByRole("dialog").locator("#split-who-me").waitFor();
  await shot("01a-start-signed-out");
  await page.keyboard.press("Escape");
  await closed(page);
  // whoever has ledgers in an account signs in from here, in the site's own sheet
  await button("signInMine").click();
  await page.locator("#si-email").waitFor();
  await shot("01b-sign-in");
  await viaSheet(page, lang);
  await button("signInMine").waitFor({ state: "detached" });
  ok(!!(await signedAs(page)) && (await page.getByRole("dialog").count()) === 0, `${lang} ${width}x${height}: signed in from 两清's list, and nothing opens by itself`);
  await shot("01c-empty-signed-in");
  let sheet = await startSheet("惠斯勒周末", "Steve", ["小王", "阿美", "Jason", "小李"]);
  // a friend on changle.ca, picked: the name typed is them now, and they get an invitation as it starts
  await sheet.getByRole("button", { name: "Jason", exact: true, pressed: false }).click();
  await sheet.getByText(t("pickedNote").split("\n")[0]).waitFor();
  await shot("02-start");
  await sheet.getByRole("button", { name: t("startIt"), exact: true }).click();
  // it comes up with its invitation open: the friend picked is invited as soon as the server has the ledger
  if (local) {
    await page.locator("dialog[open] .split-friend-row").getByRole("button", { name: `Jason ${t("friendInvited")}`, exact: true }).waitFor({ timeout: 15_000 });
    await page.locator("dialog[open] .split-qr").waitFor();
  } else await page.locator("dialog[open] .split-invite-all").waitFor();
  await shot("02b-started");
  if (local) {
    const me = (await signedAs(page)) ?? "";
    const told = chats.filter((c) => c.from === me && c.to === friendOf(me, "Jason"));
    ok(told.length === 1 && told[0].body.includes("惠斯勒周末") && told[0].body.includes("changle.ca/split"), `${lang} ${width}x${height}: the friend picked is told in the site's chat, once: the ledger's name, and where to find it`);
    const jasonsId = (await keptBy(page)).held[0].server.members.find((m) => m.name === "Jason")?.id;
    const waiting = (await page.evaluate(`fetch("/split/api/me/invites", { headers: { authorization: "Bearer ${sessionOf(friendOf(me, "Jason"))}" } }).then((r) => r.json())`)) as { invites: { name: string; member?: string; from: { name: string } }[] };
    ok(waiting.invites.length === 1 && waiting.invites[0].name === "惠斯勒周末" && waiting.invites[0].member === jasonsId && waiting.invites[0].from.name === "Check", `${lang} ${width}x${height}: and the invitation waits in their account, from Check, for the Jason in the ledger`);
  }
  await page.keyboard.press("Escape");
  await closed(page);
  if (local) {
    // the friend picked when the ledger started, on their own phone: the invitation waits on their
    // page of ledgers; 加入, and the ledger opens, with them as the Jason in it, nothing asked
    const me = (await signedAs(page)) ?? "";
    const jasons = await phone(width, height, lang);
    await speak(jasons, lang);
    await signIn(jasons, friendOf(me, "Jason"));
    const jp = await jasons.newPage();
    watch(jp, true);
    await jp.goto(`${base}/split`);
    await jp.locator(".split-invitation").waitFor();
    await shot("14b-invitation", jp);
    await jp.locator(".split-invitation").getByRole("button", { name: t("inviteJoin"), exact: true }).click();
    await jp.locator(".split-seats").waitFor();
    const theirs = await keptBy(jp);
    const there = theirs.held.find((h) => h.server.name === "惠斯勒周末");
    ok(!!there && theirs.me[there.server.id] === there.server.members.find((m) => m.name === "Jason")?.id, `${lang} ${width}x${height}: 加入 opens the ledger on the friend's phone, as the Jason in it, without asking`);
    await shot("14c-invitation-joined", jp);
    await jp.goto(`${base}/split`);
    await jp.locator(MINE).first().waitFor();
    await jp.waitForTimeout(800);
    ok((await jp.locator(".split-invitation").count()) === 0, `${lang} ${width}x${height}: and the invitation is used up: the ledger is on their list instead`);
    await jasons.close();
  }
  await button("addExpense").waitFor();
  await shot("03-ledger-empty");
  await page.getByRole("tab", { name: t("settle") }).click();
  await shot("03b-settle-empty");
  await page.getByRole("tab", { name: t("expenses") }).click();

  // a new expense with nothing typed: the line saying a receipt fills it in, and the screen still whole
  await button("addExpense").click();
  await page.locator(".split-add-hint", { hasText: t("readHint") }).waitFor({ timeout: 8000 });
  const fit = (await page.evaluate(`(() => ({ scrolls: document.scrollingElement.scrollHeight - innerHeight, key: document.querySelector(".split-key").getBoundingClientRect().height }))()`)) as { scrolls: number; key: number };
  // (shorter than 535 the page scrolls on purpose: split.css)
  ok(height < 535 || (fit.scrolls <= 0 && fit.key >= 44), `${lang} ${width}x${height}: a new expense says a receipt fills it in, and nothing scrolls, keys ${Math.round(fit.key)}px`);
  await shot("04-add-hint");
  await button("close").first().click();
  await page.locator(".split-keys").waitFor({ state: "hidden" });

  // the plan's three expenses
  await fill("186", "小王", "晚饭");
  await shot("04-add");
  await button("done").click();
  await fill("120", null, "油费");
  await button("done").click();
  // (breakfast typed as two amounts, with the keypad's +: it comes to the same $81.50)
  await fill("60+21.50", "阿美", "早餐");
  await shot("04b-add-sum");
  const summed = { figure: await page.locator(".split-add-amount .split-figure").innerText(), line: (await page.locator(".split-add-sum").innerText()).replace(/\s+/g, " ").trim(), keys: await page.locator(".split-key").count() };
  ok(summed.figure === "$81.50" && summed.line === `$60 + $21.50 · ${say(lang, "eachOf", { amount: "$16.30" })}` && summed.keys === 13, `${lang} ${width}x${height}: 60 + 21.50 on the keypad comes to ${summed.figure}, the amounts under it (${summed.line}), thirteen keys`);
  await button("done").click();
  await button("addExpense").waitFor();
  await shot("05-ledger");
  ok((await page.locator(".split-figure").textContent())?.includes("$42.50"), `${lang} ${width}x${height}: the plan's weekend leaves Steve owed $42.50`);

  // sharing, three ways
  await button("addExpense").click();
  await type(page, "86.40");
  await page.getByRole("button", { name: re(t("sharedBy")) }).click();
  await shot("06-share-even");
  await page.getByRole("dialog").getByRole("checkbox").nth(4).click();
  await shot("06b-share-four");
  await page.getByRole("radio", { name: t("shares"), exact: true }).click();
  await page.getByRole("button", { name: re(t("oneMore").replace("{who}", "Steve")) }).click();
  await shot("07-share-shares");
  await page.getByRole("radio", { name: t("amounts"), exact: true }).click();
  await page.getByRole("dialog").locator(".split-person-field input").first().fill("40");
  await shot("08-share-amounts");
  await page.getByRole("dialog").getByRole("button", { name: t("ok"), exact: true }).click();
  await closed(page);
  await shot("08b-add-not-adding-up");
  await button("close").first().click();

  // settling
  await page.getByRole("tab", { name: t("settle") }).click();
  await shot("09-settle");
  // 提醒还没转的人, all of them in one go
  await page.locator("#split-settle .split-all-row").click();
  await page.getByRole("dialog").getByRole("heading", { name: t("askTitle") }).waitFor();
  await shot("09a-remind-everyone");
  await page.keyboard.press("Escape");
  await closed(page);
  // 过几天没转，自动提醒一次 (the site's to do: signed in, with the ledger on the server)
  if (local) {
    await page.locator("#split-settle .split-auto-row").click();
    await page.getByRole("dialog").getByRole("heading", { name: t("autoRow") }).waitFor();
    await shot("09b-remind-itself");
    await page.keyboard.press("Escape");
    await closed(page);
  }
  // (one to send: money for you has a reminder in its place)
  const toSend = page.locator(".split-rows").first().locator("button.split-row:not(:has(.split-row-amount.is-owed))").first();
  const sum = ((await toSend.locator(".split-row-amount").innerText()).match(/[\d.,]+/)?.[0] ?? "").replace(/,/g, "");
  await toSend.click();
  await shot("10-step");
  await page.getByRole("button", { name: re(t("copyAmount")) }).click();
  await shot("10b-step-copied");
  ok(/^\d+\.\d\d$/.test(sum) && (await page.evaluate(() => navigator.clipboard.readText())) === sum, `${lang} ${width}x${height}: 复制金额 copies the bare amount (${sum})`);
  await marking(page).click();
  await closed(page);
  await shot("11-settle-one-paid");
  await page.locator("button.split-row").first().click();
  await shot("11b-step-paid");
  await page.keyboard.press("Escape");
  await closed(page);
  // 每个人 (2026-11-26): everyone's sums under the plan; a row opens that person's statement, whose last line is the row's
  const everyone = page.locator(".split-people .split-row");
  await page.getByRole("heading", { name: t("eachPerson"), exact: true }).evaluate((h) => h.scrollIntoView({ block: "start" }));
  await shot("11b2-everyone");
  const rowSays = ((await everyone.first().locator(".split-row-amount").innerText()) ?? "").replace(/\s+/g, " ").trim();
  await everyone.first().click();
  const statement = page.getByRole("dialog").locator(".split-statement");
  await statement.waitFor();
  await shot("11b3-statement");
  const totalSays = ((await statement.locator(".is-total").innerText()) ?? "").replace(/\s+/g, " ").trim();
  ok((await everyone.count()) >= 3 && rowSays.length > 0 && totalSays === rowSays, `${lang} ${width}x${height}: 每个人 has a row each, and a statement ends where its row stands (${rowSays})`);
  await page.keyboard.press("Escape");
  await closed(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  // the plan as a picture, for the group chat: as this browser has it (no share sheet: the picture is saved as a file)
  await button("sendPicture").click();
  const picture = page.getByRole("dialog").locator(".split-picture img");
  await picture.waitFor({ timeout: 15_000 });
  await page.waitForTimeout(300);
  await shot("11c-picture");
  const png = (await picture.evaluate((img) => ({ src: (img as HTMLImageElement).src, w: (img as HTMLImageElement).naturalWidth, h: (img as HTMLImageElement).naturalHeight }))) as { src: string; w: number; h: number };
  ok(png.src.startsWith("data:image/png;base64,") && png.w === 1080 && png.h > 1000, `${lang} ${width}x${height}: 结清图 is a PNG 1080 wide (${png.w}x${png.h}), saved beside the screens`);
  writeFileSync(join(out, `11e-picture-image-${lang}-${width}x${height}.png`), Buffer.from(png.src.slice(png.src.indexOf(",") + 1), "base64"));
  await page.getByRole("dialog").getByRole("button", { name: re(t("copyAsText")) }).click();
  await shot("11d-picture-copied");
  ok((await page.evaluate(() => navigator.clipboard.readText())).split("\n").length === 5, `${lang} ${width}x${height}: 复制成文字 copies the name and four transfers`);
  await page.keyboard.press("Escape");
  await closed(page);
  // as a phone has it: a share sheet of its own
  await page.evaluate("navigator.share = async () => {}; navigator.canShare = () => true");
  await button("sendPicture").click();
  await page.getByRole("dialog").getByRole("button", { name: t("pictureShare"), exact: true }).waitFor({ timeout: 15_000 });
  await page.waitForTimeout(300);
  await shot("11f-picture-phone");
  await page.evaluate("delete navigator.share; delete navigator.canShare");
  await page.keyboard.press("Escape");
  await closed(page);
  // the picture out of date (here the phone's note of it is made to say other transfers; behave records a real expense)
  await page.evaluate(`(() => { const k = ${JSON.stringify(KEPT)}; const s = JSON.parse(localStorage.getItem(k)); for (const id in s.pictures) s.pictures[id].print = "x"; localStorage.setItem(k, JSON.stringify(s)); window.dispatchEvent(new StorageEvent("storage", { key: k })); })()`);
  await page.locator(".split-stale").waitFor();
  await shot("11g-picture-stale");
  await button("sendPicture").click();
  await picture.waitFor({ timeout: 15_000 });
  await page.keyboard.press("Escape");
  await closed(page);
  ok((await page.locator(".split-stale").count()) === 0, `${lang} ${width}x${height}: a new picture made, the settle tab no longer says it is out of date`);
  // 查看链接 (Steve, 2026-11-23): beside 把结清图发到群里, on one line with it, as tall as it is
  const dock = await page.evaluate(() => {
    const row = document.querySelector(".split-dock .split-dock-row");
    const pill = row?.querySelector(".split-view-button");
    const big = row?.querySelector(".ui-button");
    const label = pill?.querySelector(".split-view-label");
    if (!pill || !big || !label) return null;
    const [p, b] = [pill.getBoundingClientRect(), big.getBoundingClientRect()];
    const shown = label.getBoundingClientRect().width > 1;
    // how many lines each one's words take: the tops of the boxes its text is drawn in
    // (no named functions in here: the page has none of the helpers tsx would wrap them in)
    const lines = [label, big].map((el) => {
      const tops = new Set<number>();
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) if (r.width > 0) tops.add(Math.round(r.top));
      }
      return tops.size;
    });
    return { top: Math.abs(p.top - b.top), tall: Math.abs(p.height - b.height), lines: [shown ? lines[0] : 1, lines[1]], shown, h: Math.round(b.height) };
  });
  ok(!!dock && dock.top < 1 && dock.tall < 1 && dock.lines.every((n) => n === 1), `${lang} ${width}x${height}: 查看链接 sits beside 发结清图, as tall (${dock?.h}px), each on one line (${dock?.lines.join(", ")} lines${dock?.shown ? "" : "; 查看链接 its link alone"})`);
  await button("viewLink").click();
  let viewing = "";
  if (local) {
    await page.getByRole("dialog").getByRole("button", { name: t("copyLink"), exact: true }).waitFor({ timeout: 15_000 });
    await shot("11h-view-link");
    await page.getByRole("dialog").getByRole("button", { name: t("copyLink"), exact: true }).click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    viewing = copied.split("\n").pop() ?? "";
    ok(copied.startsWith(`${say(lang, "viewLine", { name: "惠斯勒周末" })}\n`) && /\/split\/[A-Za-z0-9_-]{22}\/snow\?from=friend#v=[A-Za-z0-9_-]{43}$/.test(viewing), `${lang} ${width}x${height}: 复制链接 copies what it is, then the ledger's address with the link's own key after the #`);
  } else {
    await page.getByRole("dialog").getByText(t("viewLinkNotYet")).waitFor();
    await shot("11h-view-link-not-yet");
  }
  await page.keyboard.press("Escape");
  await closed(page);
  if (local) {
    // as a phone shows it (a share sheet of its own): 复制链接 and 发到群里 side by side, each on one line
    await page.evaluate("navigator.share = async () => {}");
    await button("viewLink").click();
    await page.getByRole("dialog").getByRole("button", { name: t("sendViewLink"), exact: true }).waitFor({ timeout: 15_000 });
    await shot("11h2-view-link-phone");
    const tall = (await page.evaluate(`[...document.querySelectorAll("dialog[open] .split-pair .ui-button")].map((b) => b.getBoundingClientRect().height)`)) as number[];
    ok(tall.length === 2 && tall.every((h) => h < 56), `${lang} ${width}x${height}: 复制链接 and 发到群里 sit side by side, each on one line (${tall.map(Math.round).join(", ")}px tall)`);
    await page.evaluate("delete navigator.share");
    await page.keyboard.press("Escape");
    await closed(page);
  }
  if (local) {
    // the link opened on a phone that isn't in the ledger: the ledger to look at, and nothing on the page changes it
    const v = await phone(width, height, lang);
    await speak(v, lang);
    const looker = await v.newPage();
    watch(looker, true);
    await looker.goto(viewing);
    await looker.locator(".split-viewing").waitFor({ timeout: 15_000 });
    // who is looking, first: everyone on one sheet, each a tap
    await looker.locator("dialog[open] .split-looks").waitFor({ timeout: 15_000 });
    await shot("11i0-viewing-who", looker);
    const faces = await looker.locator("dialog[open] .split-looks-one").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.left), Math.round(r.right)]; }));
    ok(faces.length > 1 && faces.every(([w, h, left, right]) => w >= 48 && h >= 48 && left >= 0 && right <= width), `${lang} ${width}x${height}: by 查看链接 it asks who is looking, everyone a tap (${faces.length}, the least ${Math.min(...faces.map((f) => f[0]))}x${Math.min(...faces.map((f) => f[1]))}px)`);
    // (its face first, a letter of the name, then the name)
    const friend = (await looker.locator("dialog[open] .split-looks-one").nth(1).innerText()).split("\n").at(-1)!.trim();
    await lookingAs(looker, friend);
    await shot("11i-viewing", looker);
    const seen = await looker.evaluate(() => ({
      title: document.querySelector(".split-page h1, .split-page .split-bar-title")?.textContent ?? "",
      rows: document.querySelectorAll(".split-row").length,
      // (a face shows that person's statement, the glass finds an expense, a row opens one to read, and what somebody paid in all is counted up: none changes a thing)
      buttons: [...document.querySelectorAll(".split-panel button:not(.split-seat, .split-day-top button, .split-row, .split-outlay), .split-dock button")].map((b) => b.textContent),
      parts: [...document.querySelectorAll("#split-list button.split-row")].filter((row) => !row.querySelector(".split-row-part")?.textContent).length,
      address: location.hash.startsWith("#v="),
    }));
    ok(seen.title.includes("惠斯勒周末") && seen.rows > 0 && seen.buttons.length === 0 && seen.address && (await looker.getByRole("button", { name: t("addExpense") }).count()) === 0 && (await looker.getByRole("button", { name: t("more") }).count()) === 0, `${lang} ${width}x${height}: 查看链接 opens the ledger, its name and ${seen.rows} rows, with nothing that changes it and no 记一笔 or ⋯ (the link stays in the address)`);
    // and every expense says whether they are in on it and for how much; one opens to read, with nothing in it to change
    ok(seen.parts === 0, `${lang} ${width}x${height}: every expense says what ${friend}'s part of it is, or that they have none (${seen.parts} don't)`);
    await looker.locator("#split-list button.split-row").filter({ has: looker.locator(".split-row-part.is-owing") }).first().click();
    await looker.locator("dialog[open] .split-look").waitFor();
    await shot("11i2-viewing-expense", looker);
    const read = await looker.evaluate(() => {
      const sheet = document.querySelector("dialog[open]")!;
      return { mine: sheet.querySelector(".split-look-mine")?.textContent ?? "", people: sheet.querySelectorAll(".split-look-people li").length, me: sheet.querySelectorAll(".split-look-people .is-me").length, changes: sheet.querySelectorAll("input, textarea, .ui-sheet-footer button").length, wide: sheet.scrollWidth <= sheet.clientWidth };
    });
    ok(read.mine.startsWith(t("lookMine")) && read.people >= 2 && read.me >= 1 && !read.changes && read.wide, `${lang} ${width}x${height}: an expense opens to read: their part first (${read.mine}), who paid and who shares it, and nothing to change`);
    await looker.keyboard.press("Escape");
    await closed(looker);
    await looker.getByRole("tab", { name: t("settle") }).click();
    await looker.locator("#split-settle .split-row").first().waitFor();
    await shot("11j-viewing-settle", looker);
    await looker.locator("#split-settle .split-row", { hasText: t("notPaid") }).first().click();
    await looker.getByRole("dialog").getByRole("button", { name: re(t("copyAmount")) }).waitFor();
    await shot("11k-viewing-step", looker);
    const step = looker.getByRole("dialog");
    ok((await marking(looker).count()) === 0 && (await step.getByRole("button", { name: t("undoPaid") }).count()) === 0 && (await step.getByText(t("viewOnlyPaid"), { exact: true }).count()) === 1, `${lang} ${width}x${height}: a transfer opened by 查看链接 can be copied, not marked (and says who marks it)`);
    // (one made already: when, and nothing to take back)
    await looker.keyboard.press("Escape");
    await closed(looker);
    const gone = looker.locator("#split-settle .split-row").filter({ has: looker.locator(".is-paid") }).first();
    if (await gone.count()) {
      await gone.click();
      await step.locator(".split-from-to").waitFor();
      await shot("11l-viewing-paid", looker);
      ok((await step.locator(".ui-sheet-footer button").count()) === 0 && (await step.getByRole("button", { name: t("undoPaid") }).count()) === 0 && (await step.locator(".split-note").count()) >= 1, `${lang} ${width}x${height}: one paid already says when, and there is nothing there to take it back with`);
    }
    await v.close();
  }

  // the ⋯ sheet: the invitation, then the people
  await button("more").click();
  await shot("13-menu");
  await page.getByRole("button", { name: re(t("invite")) }).click();
  await page.getByRole("dialog").getByText(local ? t("inviteHow").split("\n")[0] : t("inviteNotYet")).waitFor();
  await shot("13c-invite");
  let invitation = "";
  if (local) {
    await page.getByRole("dialog").getByRole("button", { name: re(t("copyInvite")) }).click();
    await shot("13d-invite-copied");
    invitation = (await page.evaluate(() => navigator.clipboard.readText())).split("\n").pop() ?? "";
    ok(/\/split\/[A-Za-z0-9_-]{22}\/snow\?from=friend#k=[A-Za-z0-9_-]{43}$/.test(invitation), `${lang} ${width}x${height}: 复制邀请链接 copies the ledger's address, the little world it stands on, ?from=friend, then its key after the #`);
  }
  await page.keyboard.press("Escape");
  await closed(page);
  if (local) {
    // as a phone shows it: phones have a share sheet of their own, which this browser doesn't, so two buttons sit side by side
    await page.evaluate("navigator.share = async () => {}");
    await button("more").click();
    await page.getByRole("button", { name: re(t("invite")) }).click();
    await page.getByRole("dialog").getByRole("button", { name: t("sendInvite"), exact: true }).waitFor();
    await shot("13e-invite-phone");
    await page.getByRole("dialog").getByRole("button", { name: t("copyLink"), exact: true }).click();
    await shot("13f-invite-phone-copied");
    const row = (await page.evaluate(`[...document.querySelectorAll("dialog[open] .split-dock-row > *")].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height), Math.round(r.right)]; })`)) as number[][];
    ok(row.length === 3 && row.every(([top, tall, right]) => top === row[0][0] && tall === row[0][1] && tall < 72 && right <= width), `${lang} ${width}x${height}: 复制链接, 存成图 and 发给朋友 side by side, all as tall (${row.map((r) => r[1]).join(", ")}px)`);
    await page.evaluate("delete navigator.share");
    await page.keyboard.press("Escape");
    await closed(page);

    // the owner's two (this phone started the ledger). Locked: every screen can be read, and nothing on it changes the ledger
    await button("more").click();
    await page.getByRole("button", { name: re(t("lockIt")) }).click();
    await page.getByRole("button", { name: re(t("unlockIt")) }).waitFor();
    await shot("31-menu-locked");
    await page.getByRole("button", { name: re(t("members")) }).click();
    await page.getByRole("dialog").getByText(t("lockedPeople")).waitFor();
    await shot("31b-people-locked");
    await page.keyboard.press("Escape");
    await closed(page);
    await shot("31c-settle-locked");
    // (a transfer nobody has marked yet: it can be looked at, its amount copied, and that is all)
    await page.locator(".split-row", { hasNotText: t("paid") }).first().click();
    await page.getByRole("dialog").getByText(t("locked")).waitFor();
    await shot("31d-step-locked");
    await page.keyboard.press("Escape");
    await closed(page);
    await page.getByRole("tab", { name: t("expenses") }).click();
    await shot("31e-ledger-locked");
    // (an expense still opens, to read: Look.tsx)
    await page.locator("#split-list button.split-row").first().click();
    await page.locator("dialog[open] .split-look").waitFor();
    await shot("31e2-expense-locked");
    const changes = await page.locator("dialog[open] .ui-sheet-footer button, dialog[open] input").count();
    await page.keyboard.press("Escape");
    await closed(page);
    ok((await button("addExpense").count()) === 0 && (await page.locator(".split-swipe").count()) === 0 && !changes, `${lang} ${width}x${height}: locked, the ledger has no 记一笔, its rows don't slide, and one only opens to read`);
    await page.goto(`${base}/split`);
    await page.locator(".split-ledger-flag").waitFor();
    await shot("31f-ledgers-locked");
    await page.locator(MINE).first().click();
    await button("more").click();
    await page.getByRole("button", { name: re(t("unlockIt")) }).click();
    await page.getByRole("button", { name: re(t("lockIt")) }).waitFor();
    // a new key for the invitation: asked about first, then the new code and link
    await page.getByRole("button", { name: re(t("rekey")) }).click();
    await page.getByRole("dialog").getByRole("button", { name: t("rekeyYes"), exact: true }).waitFor();
    await shot("32-rekey-ask");
    await page.getByRole("dialog").getByRole("button", { name: t("rekeyYes"), exact: true }).click();
    await page.getByRole("dialog").getByText(t("rekeyDone")).waitFor({ timeout: 8000 });
    await shot("32b-rekey-done");
    await page.getByRole("dialog").getByRole("button", { name: re(t("copyInvite")) }).click();
    const renewed = (await page.evaluate(() => navigator.clipboard.readText())).split("\n").pop() ?? "";
    ok(renewed !== invitation && renewed.split("#")[0] === invitation.split("#")[0] && /#k=[A-Za-z0-9_-]{43}$/.test(renewed), `${lang} ${width}x${height}: 换邀请链接 leaves the ledger's address as it was and gives it another key`);
    invitation = renewed;
    await page.keyboard.press("Escape");
    await closed(page);
    // the owner's third: deleting the ledger for everyone, asked about first
    await button("more").click();
    await page.getByRole("button", { name: re(t("eraseIt")) }).click();
    await page.getByRole("dialog").getByRole("button", { name: t("eraseYes"), exact: true }).waitFor();
    await shot("35-erase-ask");
    await page.getByRole("dialog").getByRole("button", { name: t("keep"), exact: true }).click();
    await page.keyboard.press("Escape");
    await closed(page);
    await page.getByRole("tab", { name: t("settle") }).click();
  }
  await button("more").click();
  await page.getByRole("button", { name: re(t("members")) }).click();
  await page.getByRole("dialog").getByText(t("addPerson")).waitFor();
  await shot("15-people");
  await page.getByRole("dialog").locator("#split-add-person").fill("老陈");
  await page.getByRole("dialog").getByRole("button", { name: t("add"), exact: true }).click();
  await page.locator("dialog[open] .split-answer").first().waitFor();
  await shot("15a-people-came");
  await page.locator("dialog[open] .split-answer", { hasText: t("countInLater") }).click();
  await page.locator("dialog[open] .split-answer").first().waitFor({ state: "detached" }).catch(() => undefined);
  await page.getByRole("button", { name: re(`${t("renamePerson")} 老陈`) }).click();
  await shot("15b-people-open-new");
  await page.getByRole("button", { name: re(`${t("renamePerson")} 小王`) }).click();
  await shot("15c-people-open-fixed");
  // 大家的邮箱, from its foot (signed in, with the ledger on the server: nobody else has the line): one that isn't an email, and what a mail says
  if (local) {
    await page.getByRole("dialog").locator(".split-mails-row").click();
    const emails = page.locator("dialog[open] .split-mails-list input");
    await emails.first().waitFor();
    await emails.first().fill("xiaowang@");
    await emails.first().blur();
    await shot("15d-mails");
    await page.getByRole("button", { name: t("mailsLook") }).click();
    await page.locator("#split-mails-look").scrollIntoViewIfNeeded();
    await shot("15e-mails-letter");
  }
  await page.keyboard.press("Escape");
  await closed(page);
  await button("more").click();
  // (signed in, once the server has it the ledger is in the account's ledgers, and comes off those)
  await page.getByRole("button", { name: re(t(local ? "removeMine" : "deleteLedger")) }).click();
  await shot("13b-menu-delete-ask");
  await button("keep").click();
  await page.keyboard.press("Escape");
  await closed(page);

  // changing an expense, deleting it, taking that back
  await page.getByRole("tab", { name: t("expenses") }).click();
  // (a payment's row opens too, on a sheet of its own: 已转)
  await page.locator("button.split-row:not(:has(.lucide-arrow-right-left))").first().click();
  await shot("16-edit");
  await button("deleteExpense").click();
  await shot("17-deleted");
  await button("undo").click();
  await page.waitForTimeout(200);
  await shot("17b-put-back");
  // its note changed, for the record to say what changed; and, where there is a server to keep them, a receipt's photo and a PDF on it
  await page.locator("button.split-row:not(:has(.lucide-arrow-right-left))").first().click();
  await setNote(page, (was) => `${was}和酒`);
  const picker = page.locator(".split-note-row input[type=file]");
  if (local) {
    await picker.setInputFiles({ name: "IMG_2041.jpg", mimeType: "image/jpeg", buffer: await receipt(page) });
    await page.locator(".split-photo-button img").waitFor({ timeout: 20_000 });
    await shot("16c-edit-photo");
    await page.locator(".split-photo-button").click();
    await page.locator(".split-photo-tile img").waitFor();
    await shot("16d-photos");
    await page.locator(".split-photo-tile").first().click();
    await page.locator(".split-view img").waitFor();
    await shot("16e-photo-whole");
    const whole = (await page.locator(".split-view img").evaluate((img) => [(img as HTMLImageElement).naturalWidth, (img as HTMLImageElement).naturalHeight])) as number[];
    ok(whole.join("x") === "1200x1600", `${lang} ${width}x${height}: a camera's photo of a receipt goes 1600 on its long side (${whole.join("x")})`);
    await page.keyboard.press("Escape");
    await page.locator(".split-photo-tile").first().waitFor();
    await page.locator("dialog[open] input[type=file]").setInputFiles({ name: "invoice.pdf", mimeType: "application/pdf", buffer: aPdf() });
    await page.locator(".split-photo-tile .split-thumb.is-pdf").waitFor({ timeout: 20_000 });
    await shot("16f-photos-two");
    await page.locator(".split-photo-tile").nth(1).click();
    await page.getByRole("dialog").getByRole("button", { name: t("photoOpen"), exact: true }).waitFor();
    await shot("16g-photo-pdf");
    await page.keyboard.press("Escape");
    await page.locator(".split-photo-tile").first().waitFor();
    await page.keyboard.press("Escape");
    await closed(page);
    await page.locator(".split-photo-count").waitFor();
    await shot("16h-edit-photos");
  } else {
    // (no server to keep it: said at once)
    await picker.setInputFiles({ name: "IMG_2041.jpg", mimeType: "image/jpeg", buffer: await receipt(page) });
    await page.locator(".ui-toast", { hasText: t("photoNotYet") }).waitFor();
    await shot("16c-photo-not-yet");
  }
  await button("saveChanges").click();
  await page.locator(".split-keys").waitFor({ state: "hidden" });
  if (local) ok((await page.locator(".split-row .lucide-paperclip").count()) === 1, `${lang} ${width}x${height}: saved, the expense's row has a paperclip`);

  // a receipt read for its amount (the server reads with its stand-in for Google here: FAKE_READ),
  // being read and read; then closed without recording it
  if (local) {
    await button("addExpense").click();
    let hold = true;
    const at = "**/split/api/ledgers/*/files/*/read";
    await ctx.route(at, async (route) => {
      while (hold) await new Promise((r) => setTimeout(r, 100));
      await route.fallback();
    });
    await page.locator(".split-note-row input[type=file]").setInputFiles({ name: "receipt.pdf", mimeType: "application/pdf", buffer: aPdf("receipt:42.50 CAD Tim Hortons") });
    await page.locator(".split-add-read", { hasText: t("readingReceipt") }).waitFor({ timeout: 15_000 });
    await shot("16m-read-busy");
    hold = false;
    await page.locator(".split-add-extras", { hasText: "Tim Hortons" }).waitFor({ timeout: 15_000 });
    await shot("16n-read-done");
    ok((await page.locator(".split-add-amount output").textContent()) === "$42.50", `${lang} ${width}x${height}: the receipt read fills in the amount`);
    await ctx.unroute(at);
    await button("close").first().click();
    await page.locator(".split-keys").waitFor({ state: "hidden" });
  }

  // 照片空间 (signed in, in ⋯): how much of the room the photos take, and where they are
  const openStorage = async () => {
    await button("more").click();
    await page.getByRole("dialog").getByRole("button", { name: re(t("storage")) }).click();
  };
  await openStorage();
  if (local) {
    await page.locator(".split-storage-used").waitFor({ timeout: 10_000 });
    await shot("16i-storage");
    // (and as the server would say it weeks on: most of the room used, photos no expense uses, clearing them)
    const MB = 1024 * 1024;
    const here = path(page).split("/").pop()!;
    const nothing = { count: 0, bytes: 0 };
    const weeksOn = { used: 412 * MB, quota: 500 * MB, unused: { count: 3, bytes: 2 * MB }, ledgers: [{ id: "a-ledger-elsewhere", count: 1_300, bytes: 400 * MB, unused: nothing }, { id: here, count: 14, bytes: 12 * MB, unused: { count: 3, bytes: 2 * MB } }] };
    await page.route("**/split/api/me/files", (route) => route.fulfill({ json: weeksOn }));
    await page.route("**/split/api/me/files/unused", (route) => route.fulfill({ json: { ...weeksOn, used: 410 * MB, unused: nothing, ledgers: [weeksOn.ledgers[0], { id: here, count: 11, bytes: 10 * MB, unused: nothing }] } }));
    await page.keyboard.press("Escape");
    await closed(page);
    await openStorage();
    await page.locator(".split-storage-ledgers").getByText(t("storageElsewhere")).waitFor();
    await shot("16j-storage-unused");
    await page.getByRole("dialog").getByRole("button", { name: t("storageClear"), exact: true }).click();
    await page.getByRole("dialog").getByText(t("storageClearAsk")).waitFor();
    await shot("16k-storage-ask");
    await page.getByRole("dialog").getByRole("button", { name: t("storageClearYes"), exact: true }).click();
    await page.getByRole("dialog").locator(".split-note", { hasText: say(lang, "storageCleared", { mb: "2" }) }).waitFor();
    await shot("16l-storage-cleared");
    await page.unroute("**/split/api/me/files");
    await page.unroute("**/split/api/me/files/unused");
  } else {
    await page.getByRole("dialog").getByText(t("storageAway")).waitFor();
    await shot("16i-storage-away");
  }
  await page.keyboard.press("Escape");
  await closed(page);

  // everyone pays
  await page.getByRole("tab", { name: t("settle") }).click();
  for (let i = 0; i < 8; i++) {
    const next = page.locator(".split-rows").first().locator(".split-row", { hasNotText: t("paid") });
    if (!(await next.count())) break;
    await next.first().click();
    await marking(page).click();
    await closed(page);
  }
  await shot("12-all-square");
  ok((await page.locator(".split-seal").count()) === 1, `${lang} ${width}x${height}: all four marked, the page is stamped 两清`);
  await page.getByRole("tab", { name: t("expenses") }).click();
  await shot("12b-ledger-square");

  // the record: what was done, by whom, when; with no server to ask, what this phone has waiting, and why there is no more
  await button("more").click();
  await page.getByRole("button", { name: re(t("history")) }).click();
  const record = page.getByRole("dialog").locator(".split-history-line").first();
  await record.waitFor({ timeout: 15_000 });
  await page.waitForTimeout(300);
  await shot(local ? "37-history" : "37-history-unreached");
  ok((await page.getByRole("dialog").getByRole("button", { name: t("revert"), exact: true }).count()) === 1 && (await page.getByRole("dialog").getByText(t("historyEdit").split("{")[0], { exact: false }).count()) >= 1, `${lang} ${width}x${height}: 改动记录 has the note's change, and offers to change it back`);
  await page.keyboard.press("Escape");
  await closed(page);

  // 导出账目: what the file holds; this browser saves it, a phone shares it
  await button("more").click();
  await page.getByRole("button", { name: re(t("export")) }).click();
  await page.getByRole("dialog").getByRole("button", { name: t("exportSave"), exact: true }).waitFor();
  await shot("38-export");
  await page.keyboard.press("Escape");
  await closed(page);
  await page.evaluate("navigator.share = async () => {}; navigator.canShare = () => true");
  await button("more").click();
  await page.getByRole("button", { name: re(t("export")) }).click();
  await page.getByRole("dialog").getByRole("button", { name: t("exportShare"), exact: true }).waitFor();
  await shot("38b-export-phone");
  await page.evaluate("delete navigator.share; delete navigator.canShare");
  await page.keyboard.press("Escape");
  await closed(page);
  await page.goto(`${base}/split`);
  await button("start").waitFor();
  await shot("14-ledgers");

  await page.goto(`${base}/split/aaaaaaaaaaaaaaaaaaaaaa`);
  await button("myLedgers").waitFor();
  await shot("18-missing");
  await button("myLedgers").click();

  // the server, when there is something to say about it (while all is well the pages above say nothing)
  if (local) {
    // no signal: what is recorded waits, and the page, the ⋯ sheet and the list say so
    await page.locator(MINE).first().click();
    await button("addExpense").waitFor();
    await ctx.setOffline(true);
    await fill("12.50", null, "停车");
    await button("done").click();
    await page.locator(".split-page > .split-sync").waitFor({ timeout: 15_000 });
    await shot("26-unsent");
    await button("more").click();
    await shot("26b-menu-unsent");
    // taking it off my ledgers needs the server: with no signal, nothing changes, and the sheet says so
    await page.getByRole("button", { name: re(t("removeMine")) }).click();
    await page.getByRole("dialog").getByRole("button", { name: t("removeMineYes"), exact: true }).click();
    await page.getByRole("dialog").locator(".split-note", { hasText: t("removeFailed") }).waitFor({ timeout: 20_000 });
    await shot("26d-remove-failed");
    await page.keyboard.press("Escape");
    await closed(page);
    // the record needs the server too: it says so, with what this phone has waiting under it
    await button("more").click();
    await page.getByRole("button", { name: re(t("history")) }).click();
    await page.getByRole("dialog").getByText(t("historyFailed")).waitFor({ timeout: 20_000 });
    await shot("26e-history-failed");
    ok((await page.getByRole("dialog").getByText(t("notSentYet"), { exact: false }).count()) >= 1, `${lang} ${width}x${height}: with no signal, 改动记录 says it can't be read, and shows what is waiting on this phone`);
    await page.keyboard.press("Escape");
    await closed(page);
    await button("back").click();
    await page.locator(".split-ledger-flag").waitFor();
    await shot("26c-ledgers-unsent");
    await ctx.setOffline(false);
    await page.evaluate("window.dispatchEvent(new Event('online'))");
    await page.locator(".split-ledger-flag").waitFor({ state: "detached", timeout: 15_000 });

    // changes that didn't stick, as another phone getting there first leaves them: each named, with why, until 知道了
    const kept = await keptBy(page);
    const [m0, m1] = kept.held[0].server.members;
    kept.held[0].lost = [
      { id: "lost-1", at: 1, change: { do: "expense", expense: { kind: "expense", id: "lost-e1", at: 1, payer: m0.id, amount: 18600, note: "晚饭，海鲜和两瓶酒，Wilhelmina 也来了", split: { how: "equal", among: [m0.id, m1.id] }, rot: 0 } } },
      { id: "lost-2", at: 2, change: { do: "rename", member: m1.id, name: "Wilhelmina Featherstone" } },
      { id: "lost-3", at: 3, change: { do: "transfer", transfer: { id: "lost-t1", at: 3, from: m1.id, to: m0.id, amount: 7750 } } },
      { id: "lost-4", at: 4, change: { do: "member", member: { id: "lost-m1", name: "老陈" } } },
      { id: "lost-5", at: 5, change: { do: "title", name: "x" } },
    ];
    await page.evaluate(`localStorage.setItem(${JSON.stringify(KEPT)}, ${JSON.stringify(JSON.stringify(kept))})`);
    await page.reload();
    await page.locator(".split-ledger-flag").waitFor();
    await shot("27-ledgers-lost");
    await page.locator(MINE).first().click();
    await page.locator(".split-lost").waitFor();
    await shot("27b-lost");
    await page.getByRole("tab", { name: t("settle") }).click();
    await shot("27c-lost-settle");
    await button("gotIt").click();
    await page.locator(".split-lost").waitFor({ state: "detached" });
    await page.getByRole("tab", { name: t("expenses") }).click();
    await button("back").click();
    await button("start").waitFor();

    // today's allowance of new ledgers used up: said in the strong voice, on the page and in the ⋯ sheet
    await ctx.route("**/split/api/ledgers", (route) => (route.request().method() === "POST" ? route.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "limit" }) }) : route.fallback()));
    sheet = await startSheet("周二晚饭", "Steve", ["小王"]);
    await sheet.getByRole("button", { name: t("startIt"), exact: true }).click();
    // (its invitation can't be ready: the sheet says why, and is closed)
    await page.getByRole("dialog").getByText(t("inviteNotYet")).waitFor();
    await page.keyboard.press("Escape");
    await closed(page);
    await page.locator(".split-page > .split-sync.is-loud").waitFor();
    await shot("28-trouble");
    await button("more").click();
    await shot("28b-menu-trouble");
    await page.keyboard.press("Escape");
    await closed(page);
    await ctx.unroute("**/split/api/ledgers");
    await button("back").click();
    await button("start").waitFor();

    // someone else's phone, opening the invitation: asked which one they are, then in
    askOwn = true;
    const guest = await phone(width, height, lang);
    askOwn = false;
    await speak(guest, lang);
    const theirs = await guest.newPage();
    watch(theirs, true);
    let hold = false;
    await guest.route(API, async (route) => {
      // (held back while the page that waits for the server is looked at)
      while (hold) await new Promise((r) => setTimeout(r, 100));
      await route.fallback();
    });
    hold = true;
    await theirs.goto(invitation);
    await theirs.locator(".ui-skeleton-slow").waitFor({ timeout: 5000 });
    await shot("29-joining", theirs);
    hold = false;
    await theirs.locator(".split-who").waitFor();
    await shot("29b-who", theirs);
    await theirs.locator("#split-add-me").fill("Jason");
    await shot("29c-who-listed", theirs);
    await theirs.locator("#split-add-me").fill("Wilhelmina Featherstone");
    await shot("29d-who-new", theirs);
    await theirs.getByRole("button", { name: t("justLook"), exact: true }).click();
    await theirs.locator(".split-rows").first().waitFor();
    await shot("29e-just-looking", theirs);
    await theirs.reload();
    await theirs.locator(".split-who").getByRole("button", { name: re("小王") }).click();
    await theirs.locator(".split-standing").waitFor();
    // 朋友自己留的邮箱: asked for theirs over the ledger they are in; one that isn't an email; and once they would rather not, its line on 结清
    if (local) {
      const asks = theirs.locator("dialog[open]");
      await asks.locator("input[type=email]").fill("xiaowang@");
      await asks.getByRole("button", { name: t("ownLeave"), exact: true }).click();
      await asks.getByText(t("mailWrong")).waitFor();
      await shot("29f1-own-mail", theirs);
      await asks.getByRole("button", { name: t("ownNo"), exact: true }).click();
      await closed(theirs);
      await theirs.getByRole("tab", { name: t("settle") }).click();
      await theirs.locator("#split-settle .split-mails-row").scrollIntoViewIfNeeded();
      await shot("29f2-settle-friend", theirs);
      await theirs.getByRole("tab", { name: t("expenses") }).click();
    }
    await shot("29f-joined", theirs);
    // nobody signed in on it, and enough in its ledger: under the list, a line on having it on any phone
    await theirs.getByRole("button", { name: t("back"), exact: true }).click();
    await theirs.locator(".split-keep").waitFor();
    await shot("29fa-list-signed-out", theirs);
    await theirs.locator(MINE).click();
    await theirs.locator(".split-standing").waitFor();
    // (joined signed out: not the owner, and the ledger is that phone's alone)
    await theirs.getByRole("button", { name: t("more"), exact: true }).click();
    await theirs.getByRole("dialog").getByRole("button", { name: re(t("deleteLedger")) }).click();
    await theirs.getByRole("dialog").getByRole("button", { name: t("deleteYes"), exact: true }).waitFor();
    await shot("29g-menu-guest", theirs);
    await theirs.getByRole("dialog").getByRole("button", { name: t("keep"), exact: true }).click();
    await theirs.keyboard.press("Escape");
    await closed(theirs);
    // the receipts on a friend's phone: seen with the key; adding one needs a sign-in
    await theirs.locator("button.split-row:has(.lucide-paperclip)").click();
    await theirs.locator(".split-photo-button img").waitFor({ timeout: 15_000 });
    await shot("29h-friend-photo", theirs);
    await theirs.locator(".split-photo-button").click();
    await theirs.getByRole("dialog").getByText(t("photoSignIn")).waitFor();
    await theirs.locator(".split-photo-tile img").waitFor();
    await shot("29i-friend-photos", theirs);
    await theirs.keyboard.press("Escape");
    await closed(theirs);
    await theirs.getByRole("button", { name: t("close"), exact: true }).first().click();
    await theirs.locator(".split-keys").waitFor({ state: "hidden" });

    // the owner locks the ledger: a friend's phone says so, and has nothing to press; someone new can still say who they are
    await page.locator(MINE, { hasText: "惠斯勒周末" }).click();
    await button("more").click();
    await page.getByRole("button", { name: re(t("lockIt")) }).click();
    await page.getByRole("button", { name: re(t("unlockIt")) }).waitFor();
    await theirs.locator(".split-page > .split-sync").waitFor({ timeout: 8000 });
    await shot("33-locked-friend", theirs);
    const late = await phone(width, height, lang);
    await speak(late, lang);
    const latecomer = await late.newPage();
    watch(latecomer, true);
    await latecomer.goto(invitation);
    await latecomer.getByText(t("whoLocked")).waitFor({ timeout: 8000 });
    await shot("33b-who-locked", latecomer);
    await late.close();
    // opened again, and then a new key: the friend's phone is shut out, and says what puts it right
    await page.getByRole("button", { name: re(t("unlockIt")) }).click();
    await page.getByRole("button", { name: re(t("lockIt")) }).waitFor();
    await page.getByRole("button", { name: re(t("rekey")) }).click();
    await page.getByRole("dialog").getByRole("button", { name: t("rekeyYes"), exact: true }).click();
    await page.getByRole("dialog").getByText(t("rekeyDone")).waitFor({ timeout: 8000 });
    await page.getByRole("dialog").getByRole("button", { name: re(t("copyInvite")) }).click();
    invitation = (await page.evaluate(() => navigator.clipboard.readText())).split("\n").pop() ?? "";
    await page.keyboard.press("Escape");
    await closed(page);
    await theirs.locator(".split-page > .split-sync.is-loud").waitFor({ timeout: 15_000 });
    await shot("34-key-changed", theirs);
    {
      // the 查看链接 made with the old key: changing the key turned it off too
      const v = await phone(width, height, lang);
      await speak(v, lang);
      const looker = await v.newPage();
      watch(looker, true);
      await looker.goto(viewing);
      await looker.getByText(t("viewGone")).waitFor({ timeout: 15_000 });
      await shot("34c-view-gone", looker);
      await v.close();
    }
    // the link differs in its query too (?from=friend), so this is a whole new page, not a new hash
    await theirs.goto(invitation);
    const back = await theirs.locator(".split-standing").waitFor({ timeout: 15_000 }).then(() => true, () => false);
    await theirs.locator(".split-page > .split-sync").waitFor({ state: "detached", timeout: 8000 });
    ok(back && (await theirs.locator(".split-standing").count()) === 1, `${lang} ${width}x${height}: a friend shut out by a new key opens the new invitation and is in again`);
    await button("back").click();
    await button("start").waitFor();
    // invitations that don't get in: a key that doesn't open the ledger, a ledger that isn't there, no signal
    await theirs.goto(invitation.replace(/#k=.{6}/, "#k=aaaaaa").replace(/\/split\/.{4}/, "/split/zzzz"));
    await theirs.getByText(t("joinGone")).waitFor();
    await shot("30-join-gone", theirs);
    const elsewhere = await phone(width, height, lang);
    await speak(elsewhere, lang);
    const other = await elsewhere.newPage();
    watch(other, true);
    await other.goto(invitation.replace(/#k=.{6}/, "#k=aaaaaa"));
    await other.getByText(t("joinKey")).waitFor();
    await shot("30b-join-key", other);
    await elsewhere.route(API, (route) => route.abort("internetdisconnected"));
    await other.goto(`${base}/split`);
    await other.goto(invitation);
    await other.getByText(t("joinAway")).waitFor();
    await shot("30c-join-away", other);
    await elsewhere.close();

    // its owner deletes the ledger: gone from the owner's list, and a friend's page says so
    await theirs.goto(invitation);
    await theirs.locator(".split-standing").waitFor();
    await page.locator(MINE, { hasText: "惠斯勒周末" }).click();
    await button("more").click();
    await page.getByRole("button", { name: re(t("eraseIt")) }).click();
    await page.getByRole("dialog").getByRole("button", { name: t("eraseYes"), exact: true }).click();
    await page.getByText(t("erased")).waitFor({ timeout: 8000 });
    await shot("36-erased");
    await theirs.locator(".split-page > .split-sync.is-loud").waitFor({ timeout: 15_000 });
    await shot("36b-erased-friend", theirs);
    await guest.close();
  }

  // yen (no decimals), the longest names, the most an entry can be
  sheet = await startSheet("Hokkaido ski trip with the whole office", "Bartholomew-Alexander", ["Wilhelmina Featherstone", "欧阳娜娜的朋友小明同学"], lang === "zh" ? "日元" : "JPY");
  await shot("19-start-long");
  await sheet.getByRole("button", { name: t("startIt"), exact: true }).click();
  await pastInvite(page);
  await fill("9999999999", "Wilhelmina", "Lift passes, four days, the whole group x");
  await shot("20-add-yen");
  await button("done").click();
  await fill("1000", null, null);
  await button("done").click();
  await button("addExpense").waitFor();
  await shot("21-ledger-yen");
  await page.getByRole("tab", { name: t("settle") }).click();
  await shot("22-settle-yen");
  await page.locator("button.split-row").first().click();
  await shot("23-step-yen");
  await page.keyboard.press("Escape");
  await closed(page);
  await page.getByRole("tab", { name: t("expenses") }).click();
  await button("addExpense").click();
  await type(page, "100");
  await page.getByRole("button", { name: re(t("sharedBy")) }).click();
  await page.getByRole("radio", { name: t("shares"), exact: true }).click();
  await shot("24-shares-long");
  await page.getByRole("radio", { name: t("amounts"), exact: true }).click();
  await shot("25-amounts-long");

  // another currency: the button in the corner, the currencies, what the amount comes to, the rate
  await page.getByRole("dialog").getByRole("button", { name: t("ok"), exact: true }).click();
  await closed(page);
  await button("close").first().click();
  await button("back").click();
  await button("start").waitFor();
  sheet = await startSheet(lang === "zh" ? "东京五天" : "Five days in Tokyo", lang === "zh" ? "我" : "Me", lang === "zh" ? ["小王", "阿美"] : ["Wang", "Mei"]);
  await sheet.getByRole("button", { name: t("startIt"), exact: true }).click();
  await pastInvite(page);
  const cur = (zh: string, code: string) => page.getByRole("dialog").getByRole("button", { name: lang === "zh" ? zh : code, exact: true });
  const corner = page.locator(".split-currency button");
  const comes = page.locator(".split-add-comes");
  const whole = async (what: string) => {
    const m = (await page.evaluate(`(() => { const t = document.querySelector(".split-bar-title"); return { cut: t.scrollWidth - t.clientWidth, scrolls: document.scrollingElement.scrollHeight - innerHeight, key: document.querySelector(".split-key").getBoundingClientRect().height }; })()`)) as { cut: number; scrolls: number; key: number };
    // (shorter than 535 the page scrolls on purpose: split.css)
    ok(m.cut <= 0 && (height < 535 || (m.scrolls <= 0 && m.key >= 44)), `${lang} ${width}x${height}: ${what}: the title shows whole, nothing scrolls, keys ${Math.round(m.key)}px${m.cut > 0 ? `, but the title is cut by ${m.cut}px` : ""}${m.scrolls > 0 ? `, but the page scrolls ${m.scrolls}px` : ""}`);
  };
  await button("addExpense").click();
  await type(page, "86.40");
  await corner.click();
  await cur("美元", "USD").waitFor();
  await shot("40-currencies");
  await cur("美元", "USD").click();
  await closed(page);
  await comes.waitFor();
  await shot("41-abroad");
  await whole("paid in another currency");
  await comes.click();
  await page.getByRole("dialog").locator("input").waitFor();
  await shot("42-rate");
  await page.getByRole("dialog").locator("input").fill("1.38");
  await shot("42b-rate-typed");
  await page.getByRole("dialog").getByRole("button", { name: t("ok"), exact: true }).click();
  await closed(page);
  await page.getByRole("button", { name: re(t("sharedBy")) }).click();
  await shot("43-share-abroad");
  await page.getByRole("radio", { name: t("amounts"), exact: true }).click();
  await page.getByRole("dialog").locator(".split-person-field input").first().fill("40");
  await shot("43b-amounts-abroad");
  await page.getByRole("radio", { name: t("evenly"), exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: t("ok"), exact: true }).click();
  await closed(page);
  await button("done").click();
  await button("addExpense").waitFor();
  await shot("44-ledger-abroad");
  await page.locator("button.split-row:not(:has(.lucide-arrow-right-left))").first().click();
  await comes.waitFor();
  await shot("45-edit-abroad");
  await whole("an expense paid in another currency, being changed (the currency and the bin share the corner)");
  await button("close").first().click();
  await button("addExpense").click();
  await comes.waitFor();
  await shot("46-next-abroad");
  await corner.click();
  await cur("日元", "JPY").click();
  await closed(page);
  await type(page, "9999999999");
  await shot("47-yen-most");
  await whole("the most yen there can be");
  for (let i = 0; i < 10; i++) await page.locator(".split-key.is-back").click();
  await corner.click();
  await cur("韩元", "KRW").click();
  await closed(page);
  await type(page, "1");
  await page.locator(".split-add-comes.is-loud").waitFor();
  await shot("48-too-little");
  // no rates to be had (the screen is opened afresh: it had today's from the last sheet)
  await button("close").first().click();
  await noRates(ctx, page);
  await button("addExpense").click();
  await type(page, "20");
  await corner.click();
  await cur("欧元", "EUR").click();
  await closed(page);
  await page.locator(".split-add-comes.is-loud").waitFor({ timeout: 20_000 });
  await shot("49-needs-rate");
  await comes.click();
  await page.getByRole("dialog").locator("input").waitFor();
  await shot("49b-rate-none");

  const unique = [...new Set(findings)];
  ok(!unique.length, `${lang} ${width}x${height}: ${shots} screens, nothing found by axe, nothing too wide, nothing too small to press, no word broken in two${unique.length ? `\n     ${unique.join("\n     ")}` : ""}`);
  await ctx.close();
}

// ---------- fits: 记一笔 on the screen a phone really gives it ----------
async function fits() {
  const sizes: [number, number, string][] = [
    [390, 844, "an iPhone 14, added to the home screen"],
    [414, 715, "an iPhone 11 in Safari"],
    [390, 664, "an iPhone 14 in Safari, its bars showing"],
    [393, 659, "a Pixel in Chrome"],
    [375, 629, "an iPhone 13 mini in Safari"],
    [360, 560, "a small Android in Chrome"],
    [375, 553, "an iPhone SE or 8 in Safari, its bars showing"],
  ];
  // a ledger this phone opened and hasn't sent yet, with one expense whose typed parts can be made not to
  // add up, so the line that says so is on the screen too (its id and key are made up afresh each run)
  const id = randomBytes(16).toString("base64url");
  const saved = {
    held: [
      {
        key: randomBytes(32).toString("base64url"),
        made: false,
        seq: 0,
        server: { id, name: "惠斯勒周末", currency: "CAD", members: [{ id: "a", name: "Steve" }, { id: "b", name: "小王" }, { id: "c", name: "阿美" }], entries: [] },
        waiting: [{ id: "c1", at: 1, change: { do: "expense", expense: { kind: "expense", id: "e1", at: 1, payer: "a", amount: 10000, note: "x", split: { how: "exact", amounts: { a: 5000, b: 5000 } }, rot: 0 } } }],
        lost: [],
      },
    ],
    me: { [id]: "a" },
  };
  // the first page, to someone new: the picture gives way, so that its three buttons are there without a scroll, and the head of 先练练手 under them
  const tall: [number, number, string][] = [[430, 739, "an iPhone 14 Pro Max in Safari"], [412, 732, "a Galaxy in Chrome"], [402, 678, "an iPhone 16 Pro in Safari"]];
  for (const lang of ["zh", "en"] as const) {
    for (const [w, h, phoneName] of [...sizes, ...tall]) {
      const ctx = await phone(w, h, lang);
      await speak(ctx, lang);
      const page = await ctx.newPage();
      watch(page);
      await page.goto(`${base}/split`);
      await page.locator(".split-first-actions").waitFor();
      await page.waitForTimeout(400);
      const m = (await page.evaluate(`(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect();
        const name = document.querySelector(".split-show-one strong");
        return {
          under: Math.round(window.innerHeight - box(".split-first-actions").bottom),
          more: Math.round(window.innerHeight - box(".split-practice h2").top),
          picture: Math.round(box(".split-show").width),
          lines: Math.round(name.getBoundingClientRect().height / parseFloat(getComputedStyle(name).lineHeight)),
        };
      })()`)) as { under: number; more: number; picture: number; lines: number };
      ok(m.under >= 0 && m.more >= 20 && m.picture >= 136 && m.lines === 1, `${lang} ${w}x${h} (${phoneName}): the first page's buttons are in sight (${m.under}px to spare), and the head of what comes under them (${m.more}px), its picture ${m.picture}px`);
      await ctx.close();
    }
  }
  for (const lang of ["zh", "en"] as const) {
    for (const [w, h, phoneName] of sizes) {
      const ctx = await phone(w, h, lang);
      await speak(ctx, lang);
      await holding(ctx, saved);
      const page = await ctx.newPage();
      watch(page);
      await page.goto(`${base}/split/${id}`);
      await page.locator("button.split-row").first().click();
      await page.locator(".split-key").first().waitFor();
      for (let i = 0; i < 4; i++) await page.locator(".split-key.is-back").click(); // 100.00 becomes 10
      await page.waitForTimeout(200);
      const m = (await page.evaluate(`(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect();
        return {
          scrolls: document.scrollingElement.scrollHeight - window.innerHeight,
          linesEnd: Math.round(box(".split-note-row").bottom),
          keysStart: Math.round(box(".split-keys").top),
          key: Math.round(box(".split-key").height),
          said: !!document.querySelector(".split-field strong svg"),
        };
      })()`)) as { scrolls: number; linesEnd: number; keysStart: number; key: number; said: boolean };
      ok(m.scrolls <= 0 && m.linesEnd <= m.keysStart && m.key >= 44 && m.said, `${lang} ${w}x${h} (${phoneName}): 记一笔 shows whole, keys ${m.key}px tall, ${m.keysStart - m.linesEnd}px to spare${m.scrolls > 0 ? `, but the page scrolls ${m.scrolls}px` : ""}${m.said ? "" : ", but it doesn't say the parts don't add up"}`);
      await page.screenshot({ path: join(out, `fits-${lang}-${w}x${h}.png`) });
      // the same expense paid in another currency: a line more under the amount, and the screen is an expense being changed, so the currency and the bin share the corner
      await page.locator(".split-currency button").click();
      await page.getByRole("dialog").getByRole("button", { name: lang === "zh" ? "美元" : "USD", exact: true }).click();
      await closed(page);
      await page.locator(".split-add-comes").waitFor();
      await page.waitForTimeout(200);
      const a = (await page.evaluate(`(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect();
        const title = document.querySelector(".split-bar-title");
        return {
          scrolls: document.scrollingElement.scrollHeight - window.innerHeight,
          linesEnd: Math.round(box(".split-note-row").bottom),
          keysStart: Math.round(box(".split-keys").top),
          key: Math.floor(box(".split-key").height),
          line: Math.floor(box(".split-add-comes").height),
          cut: title.scrollWidth - title.clientWidth,
        };
      })()`)) as { scrolls: number; linesEnd: number; keysStart: number; key: number; line: number; cut: number };
      ok(a.scrolls <= 0 && a.linesEnd <= a.keysStart && a.key >= 44 && a.line >= 44 && a.cut <= 0, `${lang} ${w}x${h} (${phoneName}): paid in another currency it still shows whole, keys ${a.key}px tall, the amount and its line ${a.line}px to press${a.scrolls > 0 ? `, but the page scrolls ${a.scrolls}px` : ""}${a.cut > 0 ? `, but the title is cut by ${a.cut}px` : ""}`);
      await page.screenshot({ path: join(out, `fits-abroad-${lang}-${w}x${h}.png`) });
      await ctx.close();
    }
  }
}

// ---------- what behave and gate share: a phone in 中文 ----------
const t = (k: Word) => W[k].zh;
const button = (page: Page, k: Word) => page.getByRole("button", { name: t(k), exact: true });
/** Your own name in 开一个账本: asked for only when the site knows none, or behind your face. */
const nameMe = async (sheet: Locator, name: string) => {
  const field = sheet.locator("#split-who-me");
  if (!(await field.count())) await sheet.locator(".split-party-me button").click();
  await field.fill(name);
};
/** `came`: that sheet is what is looked at next. */
const start = async (page: Page, name = "测试", people = ["阿甲", "阿乙"], came = false) => {
  await button(page, "start").click();
  const sheet = page.getByRole("dialog");
  await sheet.locator("input").nth(0).fill(name);
  await nameMe(sheet, "我");
  for (const n of people) {
    await sheet.locator("#split-who-else").fill(n);
    await sheet.getByRole("button", { name: t("add"), exact: true }).click();
  }
  await sheet.getByRole("button", { name: t("startIt"), exact: true }).click();
  await pastInvite(page, came);
  await button(page, "addExpense").waitFor();
};
/** 两清's list, on a phone signed in; `signed` false: on one that isn't */
const open = async (ctx: BrowserContext, signalMayGo?: boolean, signed = true) => {
  if (signed && !signedIn.has(ctx)) await signIn(ctx);
  const page = await ctx.newPage();
  watch(page, signalMayGo);
  await page.goto(`${base}/split`);
  await button(page, "start").waitFor();
  return page;
};
const amountShown = (page: Page) => page.locator(".split-add-amount output").textContent();
const spend = async (page: Page, digits: string) => {
  await button(page, "addExpense").click();
  await type(page, digits);
  await button(page, "done").click();
  await page.locator(".split-keys").waitFor({ state: "hidden" });
};
/** The people's own sheet (their names, 收款方式, adding one): ⋯, then 成员. (A face on the page opens that person's statement.) */
const openPeople = async (page: Page, lang: Lang = "zh") => {
  await page.getByRole("button", { name: W.more[lang], exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: re(W.members[lang]) }).click();
};
/** 搜索账目, put away behind its glass beside the first day until it is wanted. */
const openSearch = async (page: Page, lang: Lang = "zh") => {
  await page.getByRole("button", { name: W.search[lang], exact: true }).click();
  await page.locator(".split-search input").waitFor();
};
const amounts = async (page: Page) => (await page.locator(".split-row-amount").allTextContents()).join(" ");

// ---------- photos: receipt photos, part of behave (and alone: `photos`) ----------
/** Receipt photos: made smaller and kept on the server, on a friend's phone too; taken off, changed back; what can't go, and why. */
/**
 * The viewer (PhotoView.tsx), on an expense with ten photos and their sheet open: a photo opens whole
 * above the sheet; two taps zoom in about where they land and two more go back; two fingers zoom and
 * the photo stays under them; zoomed, one finger moves it, rubber past its edge, settling inside; a
 * swipe across goes to the next photo, the first one won't go back past itself; a swipe down closes
 * it (the sheet under it never moved), and the focus is on its tile again; Esc closes it; axe; with
 * less motion two taps zoom at once.
 */
async function photoView(pa: Page) {
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const f = await fingers(pa);
  const view = async () => (await pa.evaluate(`(() => { const m = new DOMMatrix(getComputedStyle(document.querySelector(".split-view-content")).transform); return { s: m.a, x: m.e, y: m.f }; })()`)) as { s: number; x: number; y: number };
  const near = (a: number, b: number, by = 1.5) => Math.abs(a - b) <= by;
  const said = () => pa.locator(".split-view-bar > span").textContent();
  const tap = async (x: number, y: number) => {
    await f.down(0, x, y);
    await nap(30);
    await f.up(0);
  };
  const drag = async (id: number, from: [number, number], to: [number, number], steps = 6, ms = 16) => {
    await f.down(id, ...from);
    for (let i = 1; i <= steps; i++) {
      await nap(ms);
      await f.move(id, from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps);
    }
  };
  await pa.locator("dialog[open] .split-photo-tile").first().click();
  await pa.locator(".split-view img").waitFor();
  await nap(400);
  const fr = (await pa.locator(".split-view-frame").boundingBox())!;
  const [cx, cy] = [fr.x + fr.width / 2, fr.y + fr.height / 2];
  const v0 = await view();
  ok(near(v0.s, 1, 0.001) && near(v0.x, 0) && near(v0.y, 0) && (await said()) === "1 / 10" && (await pa.locator("dialog.split-view[open]").count()) === 1, `a tile opens its photo whole, above the sheet, fitted (${JSON.stringify(v0)}), 1 / 10`);

  // two taps: 2.5 times, the point under the finger stays put; two more: back
  await tap(cx + 40, cy + 40);
  await nap(80);
  await tap(cx + 40, cy + 40);
  await nap(900);
  let v = await view();
  ok(near(v.s, 2.5, 0.01) && near(v.x, -60, 2) && near(v.y, -60, 2), `two taps 40px right of and below the middle: zoomed 2.5 times about them (${v.s.toFixed(2)}, ${v.x.toFixed(1)}, ${v.y.toFixed(1)})`);
  await tap(cx, cy);
  await nap(80);
  await tap(cx, cy);
  await nap(900);
  v = await view();
  ok(near(v.s, 1, 0.01) && near(v.x, 0) && near(v.y, 0), `two taps again: fitted again (${v.s.toFixed(2)})`);
  await tap(cx, cy);
  await nap(500);
  ok(near((await view()).s, 1, 0.001), "one tap alone: nothing");

  // two fingers: from 60px apart to 180px, three times as big, and still 3 once they lift
  await f.down(0, cx - 30, cy);
  await f.down(1, cx + 30, cy);
  for (let i = 1; i <= 6; i++) {
    await nap(16);
    await f.move(0, cx - 30 - i * 10, cy);
    await f.move(1, cx + 30 + i * 10, cy);
  }
  await nap(50);
  const pinched = await view();
  await f.up(1);
  await f.up(0);
  await nap(900);
  v = await view();
  ok(near(pinched.s, 3, 0.05) && near(v.s, pinched.s, 0.02) && near(v.x, 0, 3) && near(v.y, 0, 3), `two fingers spread three times as far: three times as big under them (${pinched.s.toFixed(2)}), and so it stays (${v.s.toFixed(2)})`);

  // zoomed, one finger moves it; past its edge, less than the finger; let go, at its edge
  await drag(0, [cx, cy], [cx - 100, cy]);
  await nap(50);
  const moved = await view();
  await f.up(0);
  await nap(900);
  ok(near(moved.x, v.x - 100, 3), `zoomed, a finger 100px left moves it 100px (${(moved.x - v.x).toFixed(1)})`);
  // (twice 360px to the right: the second goes past its edge)
  await drag(0, [cx - 180, cy], [cx + 180, cy], 10, 16);
  await f.up(0);
  await nap(1000);
  const before = await view();
  // (its edge: how much wider the photo, at this size, is than the frame, each side)
  const edge = (before.s * ((await pa.locator(".split-view img").evaluate((i) => parseFloat((i as HTMLImageElement).style.width))) as number) - fr.width) / 2;
  await drag(0, [cx - 180, cy], [cx + 180, cy], 10, 16);
  await nap(50);
  const over = await view();
  await f.up(0);
  await nap(1000);
  const back = await view();
  ok(before.x + 360 > edge + 20 && over.x > edge && over.x < before.x + 340 && near(back.x, edge, 2), `dragged past its edge (${edge.toFixed(0)}), it goes on less than the finger (${over.x.toFixed(0)}, not ${(before.x + 360).toFixed(0)}); let go, at its edge (${back.x.toFixed(1)})`);

  // two fingers pinched together past fitted: let go, fitted
  await f.down(0, cx - 90, cy);
  await f.down(1, cx + 90, cy);
  for (let i = 1; i <= 8; i++) {
    await nap(16);
    await f.move(0, cx - 90 + i * 10, cy);
    await f.move(1, cx + 90 - i * 10, cy);
  }
  await nap(50);
  const small = await view();
  await f.up(1);
  await f.up(0);
  await nap(1000);
  v = await view();
  ok(small.s < 1 && small.s > 0.5 && near(v.s, 1, 0.01) && near(v.x, 0) && near(v.y, 0), `pinched smaller than fitted, it gives a little (${small.s.toFixed(2)}); let go, fitted again`);

  // across: the next photo; the first one goes no further back
  await drag(0, [cx + 100, cy], [cx - 60, cy], 3, 16);
  await f.up(0);
  await nap(900);
  ok((await said()) === "2 / 10" && near((await view()).x, 0), `thrown left: the second photo, in the middle (${await said()})`);
  await drag(0, [cx - 100, cy], [cx + 60, cy], 3, 16);
  await f.up(0);
  await nap(900);
  ok((await said()) === "1 / 10", `thrown right: the first again (${await said()})`);
  await drag(0, [cx - 100, cy], [cx + 100, cy], 8, 16);
  await nap(50);
  const held = await view();
  await f.up(0);
  await nap(900);
  ok((await said()) === "1 / 10" && held.x > 0 && held.x < 100 && near((await view()).x, 0), `the first one, dragged right 200px: it gives less (${held.x.toFixed(0)}), and stays`);

  // caught on its way back from past an edge by a tap: let go, it goes on back (DeepSeek, 12-12)
  await tap(cx, cy);
  await nap(80);
  await tap(cx, cy);
  await nap(900);
  const zoomed = await view();
  const far = (zoomed.s * ((await pa.locator(".split-view img").evaluate((i) => parseFloat((i as HTMLImageElement).style.width))) as number) - fr.width) / 2;
  await drag(0, [cx - 150, cy], [cx + 150, cy], 10, 16);
  await f.up(0);
  await nap(60);
  await tap(cx, cy + 60);
  await nap(1000);
  const caught = await view();
  ok(zoomed.s > 2 && near(caught.x, far, 2), `zoomed, dragged past its edge and caught by a tap on its way back: it still goes back to its edge (${caught.x.toFixed(1)}, edge ${far.toFixed(0)})`);
  await tap(cx, cy);
  await nap(80);
  await tap(cx, cy);
  await nap(900);

  // the screen's edges are the viewer's: a swipe from there pages, Safari's back and forward never get it;
  // a touch anywhere on the photo ends with no double-tap zoom of the page's own
  await pa.evaluate(`window.held = []; window.addEventListener("touchstart", (e) => window.held.push(["start", Math.round(e.touches[0].clientX), e.defaultPrevented])); window.addEventListener("touchend", (e) => window.held.push(["end", e.defaultPrevented]))`);
  await drag(0, [fr.x + 10, cy], [fr.x + 170, cy], 3, 16);
  await f.up(0);
  await nap(900);
  await tap(cx, cy);
  await nap(400);
  const touched = (await pa.evaluate("window.held")) as (string | number | boolean)[][];
  const fromEdge = touched.find((h) => h[0] === "start" && (h[1] as number) < 24);
  const fromMiddle = touched.find((h) => h[0] === "start" && (h[1] as number) > 100);
  ok(fromEdge?.[2] === true && fromMiddle?.[2] === false && touched.filter((h) => h[0] === "end").every((h) => h[1] === true), `a swipe from the screen's edge is the viewer's (${JSON.stringify(fromEdge)}), one from the middle is not held (${JSON.stringify(fromMiddle)}), and a touch's end never leaves the page a double tap`);

  // turned (the frame resized) while a photo is on its way out: it still goes, and the next one answers
  // (the second is a PDF: from it to the third, a photo)
  await drag(0, [cx + 100, cy], [cx - 60, cy], 3, 16);
  await f.up(0);
  await nap(900);
  await drag(0, [cx + 100, cy], [cx - 60, cy], 3, 16);
  await f.up(0);
  await nap(40);
  await pa.setViewportSize({ width: 390, height: 600 });
  await nap(900);
  const turned = await said();
  const shorter = (await pa.locator(".split-view-frame").boundingBox())!;
  const [sx, sy] = [shorter.x + shorter.width / 2, shorter.y + shorter.height / 2];
  await tap(sx, sy);
  await nap(80);
  await tap(sx, sy);
  await nap(900);
  const answers = await view();
  await tap(sx, sy);
  await nap(80);
  await tap(sx, sy);
  await nap(900);
  await pa.setViewportSize({ width: 390, height: 664 });
  await nap(400);
  ok(turned === "3 / 10" && answers.s > 2, `the screen changed size as a photo went: the next one came (${turned}) and answers two taps (${answers.s.toFixed(2)})`);
  for (let i = 0; i < 2; i++) {
    await drag(0, [cx - 100, cy], [cx + 60, cy], 3, 16);
    await f.up(0);
    await nap(900);
  }

  // down: it closes; the sheet under it never moved; the focus is on its tile
  await drag(0, [cx, cy - 100], [cx, cy + 150], 6, 16);
  await nap(50);
  const going = await view();
  await f.up(0);
  await nap(1000);
  const tile = (await pa.evaluate(`document.activeElement === document.querySelector("dialog[open] .split-photo-tile")`)) as boolean;
  const sheet = (await pa.evaluate(`(() => { const d = document.querySelector("dialog.ui-sheet[open]"); return d && !d.classList.contains("sheet-held") && getComputedStyle(d).translate === "none"; })()`)) as boolean;
  ok(going.y > 100 && going.s < 1 && (await pa.locator("dialog.split-view[open]").count()) === 0 && tile && sheet, `pulled down it follows (${going.y.toFixed(0)}px, ${going.s.toFixed(2)}), let go it closes; the sheet under it didn't move, and the focus is on the photo's tile`);

  // Esc closes it; axe on it
  await pa.locator("dialog[open] .split-photo-tile").first().click();
  await pa.locator(".split-view img").waitFor();
  await nap(400);
  await pa.screenshot({ path: join(out, "photo-view-zh-390x664.png") });
  const found = (await new AxeBuilder({ page: pa }).include(".split-view").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((x) => x.nodes.map((n) => `${x.id} ${JSON.stringify(n.target)}`));
  ok(!found.length, `a photo whole: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  await pa.keyboard.press("Escape");
  await nap(500);
  ok((await pa.locator("dialog.split-view[open]").count()) === 0 && (await pa.locator("dialog.ui-sheet[open]").count()) === 1, "Esc closes the photo, and only the photo");

  // out of its tile and back into it (motion allowed): opened, the photo starts at its tile, cut to its
  // square, and grows; closed (✕, or pulled down), it goes back to its tile before the viewer goes
  await pa.emulateMedia({ reducedMotion: "no-preference" });
  const thumb = (await pa.locator("dialog[open] .split-photo-tile .split-thumb").first().boundingBox())!;
  await pa.locator("dialog[open] .split-photo-tile").first().click();
  await pa.locator(".split-view img").waitFor();
  await nap(120);
  type Moved = { from: string; to: string; clip: string | null; going: boolean };
  const anim = () =>
    pa.evaluate(`(() => {
      const a = document.querySelector(".split-view-content").getAnimations().find((x) => x.effect.getKeyframes()[0].transform);
      const c = document.querySelector(".split-view img").getAnimations()[0];
      return a ? { from: a.effect.getKeyframes()[0].transform, to: a.effect.getKeyframes().at(-1).transform, clip: c ? c.effect.getKeyframes()[0].clipPath : null, going: a.playState === "running" || a.playState === "finished" } : null;
    })()`) as Promise<Moved | null>;
  const frameNow = (await pa.locator(".split-view-frame").boundingBox())!;
  const pw = (await pa.locator(".split-view img").evaluate((i) => parseFloat((i as HTMLImageElement).style.width))) as number;
  const ph = (await pa.locator(".split-view img").evaluate((i) => parseFloat((i as HTMLImageElement).style.height))) as number;
  const wantScale = Math.max(thumb.width / pw, thumb.height / ph);
  const wantX = thumb.x + thumb.width / 2 - (frameNow.x + frameNow.width / 2);
  const wantY = thumb.y + thumb.height / 2 - (frameNow.y + frameNow.height / 2);
  const opening = await anim();
  const parsed = opening?.from.match(/translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([\d.]+)\)/);
  ok(!!parsed && near(Number(parsed[1]), wantX, 2) && near(Number(parsed[2]), wantY, 2) && near(Number(parsed[3]), wantScale, 0.01) && !!opening?.clip?.startsWith("inset(") && /scale\(1\)/.test(opening.to), `opened, the photo grows out of its tile: from its tile's middle (${parsed?.[1]}, ${parsed?.[2]}, want ${wantX.toFixed(1)}, ${wantY.toFixed(1)}) at its size (${parsed?.[3]}, want ${wantScale.toFixed(3)}), cut to its square (${opening?.clip})`);
  await nap(600);
  ok(near((await view()).s, 1, 0.001) && (await pa.locator(".split-view-content").evaluate((el) => getComputedStyle(el).opacity)) === "1", "and once grown, it is the photo whole, as before");
  await pa.locator(".split-view-bar").getByRole("button", { name: t("photoViewClose"), exact: true }).click();
  await nap(80);
  const closing = await anim();
  const backTo = closing?.to.match(/translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([\d.]+)\)/);
  const stillOpen = await pa.locator("dialog.split-view[open]").count();
  await nap(700);
  ok(!!backTo && near(Number(backTo[1]), wantX, 2) && near(Number(backTo[3]), wantScale, 0.01) && stillOpen === 1 && (await pa.locator("dialog.split-view[open]").count()) === 0, `✕: it goes back into its tile (${backTo?.[1]}, scale ${backTo?.[3]}) before the viewer goes`);
  await pa.locator("dialog[open] .split-photo-tile").first().click();
  await pa.locator(".split-view img").waitFor();
  await nap(700);
  await drag(0, [cx, cy - 100], [cx, cy + 150], 6, 16);
  await f.up(0);
  await nap(80);
  const pulled = await anim();
  await nap(700);
  ok(!!pulled && /scale\(0\./.test(pulled.to) && (await pa.locator("dialog.split-view[open]").count()) === 0, `pulled down: into its tile too (${pulled?.to})`);

  // with less motion: two taps zoom at once
  await pa.emulateMedia({ reducedMotion: "reduce" });
  await pa.locator("dialog[open] .split-photo-tile").first().click();
  await pa.locator(".split-view img").waitFor();
  await nap(400);
  const fr2 = (await pa.locator(".split-view-frame").boundingBox())!;
  const [rx, ry] = [fr2.x + fr2.width / 2, fr2.y + fr2.height / 2];
  await tap(rx, ry);
  await nap(80);
  await tap(rx, ry);
  await nap(40);
  ok(near((await view()).s, 2.5, 0.01), `with less motion, two taps: zoomed at once (${(await view()).s.toFixed(2)})`);
  await pa.keyboard.press("Escape");
  await nap(400);
  await pa.emulateMedia({ reducedMotion: "no-preference" });
}

async function photos() {
  const until = async (check: () => Promise<boolean>, ms = 10_000) => {
    for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 200))) if (await check()) return true;
    return false;
  };
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "小票", ["阿甲"]);
  await spend(pa, "78.60");
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0 && JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made`);
  const kept = (await keptBy(pa)).held[0];
  const id = kept.server.id;
  const listed = async () => (await filesOn(pa, id, kept.key)).files;
  const kept1 = async () => ((await onServer(pa, id, kept.key)).ledger.entries as { files?: string[] }[])[0]?.files ?? [];
  const sheetNote = (page: Page) => page.locator("dialog[open] .split-photos-foot [role=status]");
  /** The next photo this phone sends waits at the door: what comes back lets it through, once it has come. */
  const holdNext = async () => {
    const at = `**/split/api/ledgers/${id}/files/*`;
    let came!: () => void;
    let go!: () => void;
    const arrived = new Promise<void>((r) => (came = r));
    const through = new Promise<void>((r) => (go = r));
    await a.route(at, async (route) => {
      if (route.request().method() === "PUT") {
        came();
        await through;
      }
      await route.fallback();
    });
    return async () => {
      await arrived;
      go();
      await a.unroute(at);
    };
  };

  // the camera, pressed with nothing on the expense yet: the phone's picker, straight away; busy while it goes
  await pa.locator("button.split-row").first().click();
  let release = await holdNext();
  const choosing = pa.waitForEvent("filechooser");
  await pa.locator(".split-photo-button").click();
  const original = await receipt(pa, "A");
  await (await choosing).setFiles({ name: "IMG_0001.jpg", mimeType: "image/jpeg", buffer: original });
  await pa.locator(".split-photo-button[aria-busy=true] .ui-button-progress").waitFor();
  ok(await button(pa, "saveChanges").isDisabled(), "the camera with no photo yet opens the phone's picker; while the photo goes, the button turns and 改好了 waits");
  await release();
  await pa.locator(".split-photo-button img").waitFor({ timeout: 20_000 });
  const [jpeg] = await listed();
  const served = (await pa.evaluate(`fetch("/split/api/ledgers/${id}/files/${jpeg?.id}", { headers: { "x-split-key": ${JSON.stringify(kept.key)} } }).then(async (r) => { const b = await r.blob(); const i = await createImageBitmap(b); return { type: r.headers.get("content-type"), csp: r.headers.get("content-security-policy") ?? "", sniff: r.headers.get("x-content-type-options"), size: b.size, w: i.width, h: i.height }; })`)) as { type: string; csp: string; sniff: string; size: number; w: number; h: number };
  ok(jpeg?.type === "image/jpeg" && served.w === 1200 && served.h === 1600 && served.size === jpeg.size && served.size < original.length / 2 && served.csp.includes("sandbox") && served.sniff === "nosniff", `the server keeps it as the phone made it: a JPEG ${served.w}x${served.h}, ${Math.round(served.size / 1024)} KB of the camera's ${Math.round(original.length / 1024)} KB, given back only to be looked at`);
  ok((await kept1()).length === 0, "and the expense has no photo until 改好了");
  await button(pa, "saveChanges").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  ok(await until(async () => (await kept1()).join() === jpeg?.id), "改好了: the expense keeps the photo's id on the server");
  ok((await pa.locator("button.split-row .lucide-paperclip").count()) === 1 && (await pa.locator("button.split-row").first().textContent())?.includes(t("photoMark")), "and its row has a paperclip, which a screen reader reads");

  // a friend's phone (joined by the link, signed out): sees it, and adding one needs a sign-in, which the sheet gives
  const b = await phone(390, 664, "zh");
  const pb = await b.newPage();
  watch(pb, true);
  await pb.goto(`${base}/split/${id}#k=${kept.key}`);
  await pb.locator(".split-who").getByRole("button", { name: re("阿甲") }).click();
  // (signed out, a new expense doesn't say a receipt fills it in: reading one needs a sign-in)
  await button(pb, "addExpense").click();
  await pb.locator(".split-keys").waitFor();
  await pb.waitForTimeout(300);
  ok((await pb.locator(".split-add-hint", { hasText: t("readHint") }).count()) === 0 && (await pb.locator(".split-add-hint", { hasText: t("sentenceOpen") }).count()) === 1, "a friend's phone, signed out: a new expense doesn't offer a receipt's photo (reading one needs a sign-in), only 一句话记一笔");
  await button(pb, "close").first().click();
  await pb.locator(".split-keys").waitFor({ state: "hidden" });
  await pb.locator("button.split-row:has(.lucide-paperclip)").click();
  await pb.locator(".split-photo-button img").waitFor({ timeout: 15_000 });
  await pb.locator(".split-photo-button").click();
  await pb.getByRole("dialog").getByText(t("photoSignIn")).waitFor();
  ok((await pb.locator("dialog[open] .split-photo-tile img").count()) === 1 && (await pb.locator("dialog[open] .split-photos-foot").getByRole("button", { name: t("addPhoto"), exact: true }).count()) === 0, "a friend's phone, signed out, sees the photo with the key; the sheet says adding one needs a sign-in, and has no button for it");
  // (closed without signing in, it stays closed)
  await pb.locator("dialog[open] .split-photos-foot").getByRole("button", { name: t("signIn"), exact: true }).click();
  await closed(pb);
  await pb.locator("#si-email").waitFor();
  await pb.keyboard.press("Escape");
  await pb.locator("#si-email").waitFor({ state: "detached" });
  await pb.waitForTimeout(500);
  ok((await pb.locator("dialog[open]").count()) === 0 && (await pb.locator(".split-keys").isVisible()), "登录 in the sheet, the sign-in closed without signing in: back on the expense, the sheet stays closed");
  await pb.locator(".split-photo-button").click();
  await pb.locator("dialog[open] .split-photos-foot").getByRole("button", { name: t("signIn"), exact: true }).click();
  await closed(pb);
  await viaSheet(pb, "zh");
  await pb.locator("dialog[open] .split-photos-foot").getByRole("button", { name: t("addAnother"), exact: true }).waitFor();
  ok(true, "登录 there: the sheet gives way to the site's sign-in, and once signed in it is back, with 再加一张");
  const pdf = aPdf("B");
  const fromSheet = pb.waitForEvent("filechooser");
  await pb.locator("dialog[open] .split-photos-foot").getByRole("button", { name: t("addAnother"), exact: true }).click();
  await (await fromSheet).setFiles({ name: "invoice.pdf", mimeType: "application/pdf", buffer: pdf });
  await pb.locator("dialog[open] .split-photo-tile .split-thumb.is-pdf").waitFor({ timeout: 15_000 });
  // the PDF opens in the phone's own viewer
  await pb.locator("dialog[open] .split-photo-tile").nth(1).click();
  const viewer = b.waitForEvent("page");
  await pb.getByRole("dialog").getByRole("button", { name: t("photoOpen"), exact: true }).click();
  const shown = await viewer;
  // (Safari's engine on this machine has no PDF viewer: the tab is there, and empty)
  ok(WEBKIT || shown.url().startsWith("blob:"), `再加一张 opens the picker from the sheet; a PDF goes as it is, and 打开 PDF opens it in a tab of its own (${shown.url().slice(0, 5)})`);
  await shown.close();
  await pb.keyboard.press("Escape");
  await pb.locator("dialog[open] .split-photo-tile").first().waitFor();
  await pb.keyboard.press("Escape");
  await closed(pb);
  await button(pb, "saveChanges").click();
  await pb.locator(".split-keys").waitFor({ state: "hidden" });
  const theirs = (await pb.evaluate(`fetch("/split/api/me/files", { headers: { authorization: "Bearer " + localStorage.getItem(${JSON.stringify(SESSION)}) } }).then((r) => r.json())`)) as { used: number; ledgers: { id: string; count: number }[] };
  ok(await until(async () => (await kept1()).length === 2), "saved on the friend's phone, the expense keeps both");
  ok(theirs.used === pdf.length && theirs.ledgers[0]?.id === id && theirs.ledgers[0]?.count === 1, `and the PDF takes the friend's room, not the owner's (${theirs.used} bytes)`);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].server.entries[0].files?.length === 2`, null, { timeout: 10_000 });
  await pa.locator("button.split-row").first().click();
  await pa.locator(".split-photo-count", { hasText: "2" }).waitFor({ timeout: 10_000 });
  ok(true, "the owner's phone has the friend's PDF too, without touching anything");

  // through a 查看链接 too (Steve, 2027-01-02: 别的玩家点进去某个账单，应该能看到我上传的receipt): in the expense, big at a tap, and
  // from the sum it is part of
  await b.grantPermissions(["clipboard-read", "clipboard-write"]);
  await pb.getByRole("tab", { name: t("settle") }).click();
  await button(pb, "viewLink").click();
  const copyLook = pb.getByRole("dialog").getByRole("button", { name: t("copyLink"), exact: true });
  await copyLook.waitFor({ timeout: 15_000 });
  ok((await pb.getByRole("dialog").innerText()).includes(t("viewLinkNote")), "做查看链接: it says receipt photos show there");
  await copyLook.click();
  const lookLink = (await pb.evaluate(() => navigator.clipboard.readText())).split("\n").pop() ?? "";
  await pb.keyboard.press("Escape");
  await closed(pb);
  await pb.getByRole("tab", { name: t("expenses") }).click();
  const v = await phone(390, 664, "zh");
  const pv = await v.newPage();
  watch(pv, true);
  await pv.goto(lookLink);
  await pv.locator(".split-viewing").waitFor({ timeout: 15_000 });
  await lookingAs(pv, "阿甲");
  const clips = () => pv.locator("dialog[open] .split-look .split-photo-tile");
  await pv.locator("#split-list button.split-row").first().click();
  await clips().first().locator("img").waitFor({ timeout: 15_000 });
  const drawn = (await clips().first().locator("img").evaluate((i) => (i as HTMLImageElement).naturalWidth)) as number;
  ok((await clips().count()) === 2 && drawn > 0 && (await pv.locator("dialog[open] input, dialog[open] .split-photos-foot").count()) === 0, `through a 查看链接 the expense has both of its receipts, to look at (${drawn} px wide)`);
  await pv.waitForTimeout(300);
  await pv.screenshot({ path: join(out, "photos-view-zh-390x664.png") });
  await clips().first().click();
  await pv.locator(".split-view-frame img").first().waitFor({ timeout: 15_000 });
  ok((await pv.getByRole("button", { name: t("photoRemove"), exact: true }).count()) === 0, "big at a tap, and nothing takes it off");
  await pv.keyboard.press("Escape");
  await clips().first().waitFor();
  await pv.keyboard.press("Escape");
  await closed(pv);
  await pv.getByRole("tab", { name: t("settle") }).click();
  await pv.locator("#split-settle .split-row").first().click();
  const inSum = pv.locator("dialog[open] .split-worked button.split-row");
  await inSum.first().waitFor();
  ok((await inSum.locator(".lucide-paperclip").count()) === 1, "and in how theirs adds up that bill has its paperclip");
  await inSum.first().click();
  await clips().first().locator("img").waitFor({ timeout: 15_000 });
  ok((await clips().count()) === 2, "which opens the same receipts");
  await v.close();

  // taken off: off the expense, still on the server (改回去 brings it back), and the record says so
  await pa.locator(".split-photo-button").click();
  await pa.locator("dialog[open] .split-photo-tile").nth(1).click();
  await pa.getByRole("dialog").getByRole("button", { name: t("photoRemove"), exact: true }).click();
  await pa.locator("dialog[open] .split-photo-tile").first().waitFor();
  ok((await pa.locator("dialog[open] .split-photo-tile").count()) === 1, "去掉这张 takes it off the sheet");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await button(pa, "saveChanges").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  ok(await until(async () => (await kept1()).length === 1), "saved, the expense keeps the one");
  ok((await listed()).length === 2, "and the PDF stays on the server: the record can bring it back");
  await button(pa, "more").click();
  await pa.getByRole("button", { name: re(t("history")) }).click();
  await pa.getByRole("dialog").getByText(t("historyFilesRemoved")).waitFor({ timeout: 10_000 });
  await pa.getByRole("dialog").getByRole("button", { name: t("revert"), exact: true }).first().click();
  ok(await until(async () => (await kept1()).length === 2), "改动记录 says a photo was taken off; 改回去 puts it back on the expense");
  await pa.keyboard.press("Escape");
  await closed(pa);

  // sent and never saved: gone from the server again, however the screen is left
  await pa.locator("button.split-row").first().click();
  await pa.locator(".split-note-row input[type=file]").setInputFiles({ name: "IMG_0002.jpg", mimeType: "image/jpeg", buffer: await receipt(pa, "C", 900, 1200) });
  await pa.locator(".split-photo-count", { hasText: "3" }).waitFor({ timeout: 15_000 });
  ok((await listed()).length === 3, "a third photo goes to the server as it is chosen");
  await button(pa, "close").first().click();
  ok(await until(async () => (await listed()).length === 2), "the screen closed without 改好了: it goes from the server again");
  await pa.locator("button.split-row").first().click();
  await pa.locator(".split-note-row input[type=file]").setInputFiles({ name: "IMG_0003.jpg", mimeType: "image/jpeg", buffer: await receipt(pa, "D", 900, 1200) });
  await pa.locator(".split-photo-count", { hasText: "3" }).waitFor({ timeout: 15_000 });
  await pa.locator(".split-photo-button").click();
  await pa.locator("dialog[open] .split-photo-tile").nth(2).click();
  await pa.getByRole("dialog").getByRole("button", { name: t("photoRemove"), exact: true }).click();
  ok(await until(async () => (await listed()).length === 2), "one sent and taken off again before saving goes at once");
  await pa.keyboard.press("Escape");
  await closed(pa);
  // (and one still on its way when the screen closes, as it lands)
  release = await holdNext();
  await pa.locator(".split-note-row input[type=file]").setInputFiles({ name: "IMG_0004.jpg", mimeType: "image/jpeg", buffer: await receipt(pa, "E", 900, 1200) });
  await pa.locator(".split-photo-button[aria-busy=true]").waitFor();
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await release();
  await pa.waitForTimeout(1500);
  ok((await listed()).length === 2 && (await kept1()).length === 2, "one still on its way when the screen closed goes again once it lands; the expense keeps its two");

  // what can't go, said in the sheet while it is open (a toast would be under it), and nothing is sent
  await pa.locator("button.split-row").first().click();
  await pa.locator(".split-photo-button").click();
  const sheetPicker = pa.locator("dialog[open] input[type=file]");
  const said = async (file: { name: string; mimeType: string; buffer: Buffer }, word: Word) => {
    await sheetPicker.setInputFiles(file);
    await sheetNote(pa).filter({ hasText: W[word].zh }).waitFor({ timeout: 15_000 });
    return (await pa.locator(".ui-toast").count()) === 0;
  };
  const before = (await listed()).length;
  ok(await said({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("just words") }, "photoBad"), "a file that is neither a photo nor a PDF: said in the sheet, in its strong voice");
  ok(await said({ name: "huge.pdf", mimeType: "application/pdf", buffer: Buffer.concat([aPdf("F"), Buffer.alloc(10 * 1024 * 1024)]) }, "photoBig"), "a PDF over 10 MB: said in the sheet");
  await a.setOffline(true);
  ok(await said({ name: "IMG_0005.jpg", mimeType: "image/jpeg", buffer: await receipt(pa, "G", 600, 800) }, "photoAway"), "no signal: said in the sheet");
  await a.setOffline(false);
  ok((await listed()).length === before, "and none of the three went to the server");
  // the server's own refusals (made up here: this server has room for them all)
  const refuse = async (status: number, error: string) =>
    a.route(`**/split/api/ledgers/${id}/files/*`, (route) => (route.request().method() === "PUT" ? route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ error }) }) : route.fallback()));
  await refuse(413, "quota");
  ok(await said({ name: "IMG_0006.jpg", mimeType: "image/jpeg", buffer: await receipt(pa, "H", 600, 800) }, "photoQuota"), "the account's 500 MB used up: said in the sheet");
  await a.unroute(`**/split/api/ledgers/${id}/files/*`);
  await refuse(429, "limit");
  ok(await said({ name: "IMG_0007.jpg", mimeType: "image/jpeg", buffer: await receipt(pa, "I", 600, 800) }, "photoLimit"), "today's 200 sent: said in the sheet");
  await a.unroute(`**/split/api/ledgers/${id}/files/*`);
  await refuse(401, "signin");
  await sheetPicker.setInputFiles({ name: "IMG_0008.jpg", mimeType: "image/jpeg", buffer: await receipt(pa, "J", 600, 800) });
  await pa.locator("dialog[open] .split-photos-foot").getByRole("button", { name: t("signIn"), exact: true }).waitFor({ timeout: 15_000 });
  ok((await pa.locator("dialog[open] .split-photos-foot").getByText(t("photoSignIn")).count()) === 1, "the sign-in run out on the server: the sheet asks for it again, with 登录");
  await a.unroute(`**/split/api/ledgers/${id}/files/*`);
  // filling up: said once, until the account is under it again
  let used = 420 * 1024 * 1024;
  await a.route(`**/split/api/ledgers/${id}/files/*`, (route) => (route.request().method() === "PUT" ? route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ file: { id: route.request().url().split("/").pop(), size: 1, type: "image/jpeg", at: 1 }, used, quota: 500 * 1024 * 1024 }) }) : route.fallback()));
  await pa.keyboard.press("Escape");
  await closed(pa);
  const sendOne = async (mark: string) => {
    const n = await pa.locator(".split-photo-count").textContent();
    await pa.locator(".split-note-row input[type=file]").setInputFiles({ name: `IMG_${mark}.jpg`, mimeType: "image/jpeg", buffer: await receipt(pa, mark, 300, 400) });
    await pa.waitForFunction(`document.querySelector(".split-photo-count")?.textContent !== ${JSON.stringify(n)}`, null, { timeout: 10_000 });
    await pa.waitForTimeout(300);
    return (await pa.locator(".ui-toast", { hasText: say("zh", "photoWarn", { used: "420" }) }).count()) === 1;
  };
  ok(await sendOne("K"), "past 400 MB: a toast says how much is used");
  await pa.locator(".ui-toast").waitFor({ state: "detached", timeout: 10_000 });
  ok(!(await sendOne("L")), "and doesn't say it again with the next photo");
  used = 100 * 1024 * 1024;
  await sendOne("M");
  used = 420 * 1024 * 1024;
  await pa.locator(".ui-toast").waitFor({ state: "detached", timeout: 10_000 });
  ok(await sendOne("N"), "under it again, then over: said again");
  // 10 at most: the sheet says so, and has no button
  while (Number(await pa.locator(".split-photo-count").textContent()) < 10) await sendOne(`O${await pa.locator(".split-photo-count").textContent()}`);
  await pa.locator(".split-photo-button").click();
  await sheetNote(pa).filter({ hasText: t("photoMax") }).waitFor();
  ok((await pa.locator("dialog[open] .split-photos-foot .ui-button").count()) === 0 && (await pa.locator("dialog[open] .split-photo-tile").count()) === 10, "ten on an expense: the sheet says that is the most, and has no button for more");
  await upToAFinger(() => photoView(pa));
  // the back button: the photo, then the sheet, then 记一笔, each closed in turn
  await pa.locator("dialog[open] .split-photo-tile").first().click();
  await pa.locator(".split-view img").waitFor();
  await pa.goBack();
  // (with motion, it goes back into its tile first)
  await pa.locator(".split-view img").waitFor({ state: "hidden" });
  await pa.locator("dialog[open] .split-photo-tile").first().waitFor();
  ok((await pa.locator(".split-view img").isVisible()) === false, "back on a photo seen whole: the sheet of photos again");
  await pa.goBack();
  await closed(pa);
  ok(await pa.locator(".split-keys").isVisible(), "back again: the sheet closes, 记一笔 stays");
  await pa.goBack();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  ok(path(pa) === `/split/${id}`, "and again: 记一笔 closes, on the ledger (nothing saved, so the eight it sent go again)");
  await a.unroute(`**/split/api/ledgers/${id}/files/*`);
  ok((await kept1()).length === 2, "the expense still keeps its two");

  // locked, the expense opens to read, and its photos with it: seen whole, and never taken off
  await button(pa, "more").click();
  await pa.getByRole("button", { name: re(t("lockIt")) }).click();
  await pa.getByRole("button", { name: re(t("unlockIt")) }).waitFor();
  await pa.keyboard.press("Escape");
  await closed(pa);
  await pa.locator("#split-list button.split-row").first().click();
  const toRead = pa.locator("dialog[open]").filter({ has: pa.locator(".split-look") });
  await toRead.locator(".split-photo-tile img").first().waitFor({ timeout: 10_000 });
  await toRead.locator(".split-photos").scrollIntoViewIfNeeded();
  await pa.waitForTimeout(300);
  await pa.screenshot({ path: join(out, "photos-locked-zh-390x664.png") });
  const tiles = await toRead.locator(".split-photo-tile").count();
  await toRead.locator(".split-photo-tile").first().click();
  await pa.locator(".split-view img").waitFor();
  const taken = await pa.getByRole("button", { name: t("photoRemove"), exact: true }).count();
  await pa.goBack();
  await pa.locator(".split-view img").waitFor({ state: "hidden" });
  ok(tiles === 2 && !taken && (await toRead.count()) === 1, `locked, its photos are there to read (${tiles}), one opens whole with no way to take it off, and back is the expense again`);
  await pa.keyboard.press("Escape");
  await closed(pa);
  await button(pa, "more").click();
  await pa.getByRole("button", { name: re(t("unlockIt")) }).click();
  await pa.getByRole("button", { name: re(t("lockIt")) }).waitFor();
  await pa.keyboard.press("Escape");
  await closed(pa);

  // a ledger not on the server yet: no photo, said at once
  await a.setOffline(true);
  await button(pa, "back").click();
  await start(pa, "还没存上", ["阿乙"]);
  await spend(pa, "12");
  await pa.locator("button.split-row").first().click();
  const notYet = pa.waitForEvent("filechooser");
  await pa.locator(".split-photo-button").click();
  await (await notYet).setFiles({ name: "IMG_0009.jpg", mimeType: "image/jpeg", buffer: await receipt(pa, "P", 600, 800) });
  await pa.locator(".ui-toast", { hasText: t("photoNotYet") }).waitFor({ timeout: 10_000 });
  ok(true, "a ledger not saved online yet: the toast says photos wait for a signal");
  await a.setOffline(false);
  for (const ctx of [a, b]) await ctx.close();

  // 照片空间 (⋯, signed in): the room as the server keeps it; photos no expense uses, cleared after asking
  const c = await phone(390, 664, "zh");
  const pc = await open(c, true);
  const settled = (page: Page) => page.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => h.made && !h.waiting.length)`, null, { timeout: 15_000 });
  await start(pc, "空间", ["阿丙"]);
  await spend(pc, "20");
  await settled(pc);
  const space = (await keptBy(pc)).held.find((h) => h.server.name === "空间")!;
  const spaceFiles = async () => (await filesOn(pc, space.server.id, space.key)).files;
  await pc.locator("button.split-row").first().click();
  await pc.locator(".split-note-row input[type=file]").setInputFiles([
    { name: "IMG_0101.jpg", mimeType: "image/jpeg", buffer: await receipt(pc, "S", 900, 1200) },
    { name: "bill.pdf", mimeType: "application/pdf", buffer: aPdf("S") },
  ]);
  await pc.locator(".split-photo-count", { hasText: "2" }).waitFor({ timeout: 15_000 });
  await button(pc, "saveChanges").click();
  await pc.locator(".split-keys").waitFor({ state: "hidden" });
  const storageRow = () => pc.getByRole("dialog").getByRole("button", { name: re(t("storage")) });
  const openStorage = async () => {
    await button(pc, "more").click();
    await storageRow().click();
  };
  await openStorage();
  await pc.locator(".split-storage-ledgers li").first().waitFor({ timeout: 10_000 });
  const keptBytes = (await spaceFiles()).reduce((n, f) => n + f.size, 0);
  const meter = await pc.locator("[role=meter]").getAttribute("aria-valuenow");
  const line = await pc.locator(".split-storage-ledgers li").first().textContent();
  ok(Number(meter) === keptBytes && line?.includes("空间") && line.includes(t("storageThis")) && line.includes("2 张") && (await pc.getByRole("dialog").getByRole("button", { name: t("storageClear"), exact: true }).count()) === 0, `the storage sheet: the bar is the bytes the server keeps (${meter}), this ledger by its name, 2 张, and nothing to clear`);
  await pc.keyboard.press("Escape");
  await closed(pc);

  // one taken off; the server asked as of two hours on (what was just stored has settled by then: ledger.ts, SETTLING_MS)
  await pc.locator("button.split-row").first().click();
  await pc.locator(".split-photo-button").click();
  await pc.locator("dialog[open] .split-photo-tile").nth(1).click();
  await pc.getByRole("dialog").getByRole("button", { name: t("photoRemove"), exact: true }).click();
  await pc.locator("dialog[open] .split-photo-tile").first().waitFor();
  await pc.keyboard.press("Escape");
  await closed(pc);
  await button(pc, "saveChanges").click();
  await pc.locator(".split-keys").waitFor({ state: "hidden" });
  await settled(pc);
  await c.route("**/split/api/me/files**", (route) => route.continue({ url: `${route.request().url().split("?")[0]}?at=${Date.now() + 2 * 60 * 60 * 1000}` }));
  await openStorage();
  await pc.getByRole("dialog").getByText(say("zh", "storageUnused", { n: 1, mb: "1" })).waitFor({ timeout: 10_000 });
  await pc.getByRole("dialog").getByRole("button", { name: t("storageClear"), exact: true }).click();
  await pc.getByRole("dialog").getByText(t("storageClearAsk")).waitFor();
  await pc.getByRole("dialog").getByRole("button", { name: t("keep"), exact: true }).click();
  await pc.getByRole("dialog").getByRole("button", { name: t("storageClear"), exact: true }).waitFor();
  ok((await spaceFiles()).length === 2, "one taken off an expense and settled: the sheet says it is on no expense; 现在清掉 asks first, and 先留着 clears nothing");
  await pc.getByRole("dialog").getByRole("button", { name: t("storageClear"), exact: true }).click();
  await pc.getByRole("dialog").getByRole("button", { name: t("storageClearYes"), exact: true }).click();
  await pc.getByRole("dialog").locator(".split-note", { hasText: say("zh", "storageCleared", { mb: "1" }) }).waitFor({ timeout: 10_000 });
  const after = await spaceFiles();
  ok(after.length === 1 && after[0].type === "image/jpeg" && Number(await pc.locator("[role=meter]").getAttribute("aria-valuenow")) === after[0].size && (await pc.getByRole("dialog").getByRole("button", { name: t("storageClear"), exact: true }).count()) === 0, "清掉: the PDF goes from the server, the bar is the photo left, and there is nothing more to clear");
  await c.unroute("**/split/api/me/files**");
  await pc.keyboard.press("Escape");
  await closed(pc);

  // a ledger taken off this phone, with a photo in it still: named as one not on this phone
  await button(pc, "more").click();
  await pc.getByRole("button", { name: re(t("removeMine")) }).click();
  await button(pc, "removeMineYes").click();
  await button(pc, "start").waitFor();
  await start(pc, "第二个", ["阿丁"]);
  await settled(pc);
  await openStorage();
  await pc.locator(".split-storage-ledgers li").first().waitFor({ timeout: 10_000 });
  ok((await pc.locator(".split-storage-ledgers li").first().textContent())?.startsWith(t("storageElsewhere")) === true, "a ledger taken off this phone, with a photo of the account's still in it: named as one not on this phone");
  await pc.keyboard.press("Escape");
  await closed(pc);

  // no signal: said, with 再试一次
  await c.setOffline(true);
  await openStorage();
  await pc.getByRole("dialog").getByText(t("storageAway")).waitFor({ timeout: 10_000 });
  await c.setOffline(false);
  await pc.getByRole("dialog").getByRole("button", { name: t("retry"), exact: true }).click();
  await pc.locator(".split-storage-used").waitFor({ timeout: 10_000 });
  ok(true, "no signal: the sheet says it can't see the room; 再试一次 with a signal, it can");
  await pc.keyboard.press("Escape");
  await closed(pc);

  // the sign-in run out: the sheet says so, and makes way for the site's sign-in
  await c.route("**/split/api/me/files", (route) => route.fulfill({ status: 401, json: { error: "signin" } }));
  await openStorage();
  await pc.getByRole("dialog").getByText(t("storageSignIn")).waitFor({ timeout: 10_000 });
  await pc.getByRole("dialog").getByRole("button", { name: t("signIn"), exact: true }).click();
  await closed(pc);
  await pc.locator("#si-email").waitFor();
  ok(true, "the sign-in run out: the sheet says so; 登录 there gives way to the site's sign-in");
  await pc.keyboard.press("Escape");
  await c.unroute("**/split/api/me/files");

  // signed out (a friend who joined by the link): no storage in ⋯
  const second = (await keptBy(pc)).held.find((h) => h.server.name === "第二个")!;
  const d = await phone(390, 664, "zh");
  const pd = await d.newPage();
  watch(pd, true);
  await pd.goto(`${base}/split/${second.server.id}#k=${second.key}`);
  await pd.locator(".split-who").getByRole("button", { name: re("阿丁") }).click();
  await pd.getByRole("button", { name: t("more"), exact: true }).click();
  await pd.getByRole("dialog").getByRole("button", { name: re(t("export")) }).waitFor();
  ok((await pd.getByRole("dialog").getByRole("button", { name: re(t("storage")) }).count()) === 0, "signed out, ⋯ has no 照片空间");
  for (const ctx of [c, d]) await ctx.close();
}

// ---------- behave: what it does, beyond how it looks ----------
async function behave() {
  const rename = async (page: Page, who: string, to: string) => {
    await button(page, "more").click();
    await page.getByRole("button", { name: re(t("members")) }).click();
    await page.getByRole("dialog").getByText(t("addPerson")).waitFor();
    await page.getByRole("button", { name: re(`${t("renamePerson")} ${who}`) }).click();
    await page.getByRole("dialog").locator(".split-person-edit .field input").fill(to);
    await page.getByRole("dialog").locator(".split-person-edit").getByRole("button", { name: t("save"), exact: true }).click();
    await page.getByRole("dialog").locator(".split-person-edit").waitFor({ state: "detached" });
    await page.keyboard.press("Escape");
    await closed(page);
  };

  // the back button, links, a reload
  {
    const ctx = await phone(390, 664, "zh");
    await signIn(ctx);
    const page = await ctx.newPage();
    watch(page);
    await page.goto(`${base}/`);
    await page.goto(`${base}/split`);
    await button(page, "start").waitFor();
    await page.evaluate("window.__same = 1");
    await start(page);
    const ledger = path(page);
    ok(/^\/split\/[A-Za-z0-9_-]{22}$/.test(ledger), `a new ledger has an address of its own (${ledger})`);
    ok((await page.title()).includes("两清"), `the tab is titled for 两清 (${await page.title()})`);

    await button(page, "addExpense").click();
    await page.locator(".split-keys").waitFor();
    await page.goBack();
    await page.locator(".split-keys").waitFor({ state: "hidden" });
    ok(path(page) === ledger, "back on 记一笔 closes it and stays on the ledger");

    await button(page, "addExpense").click();
    await type(page, "30");
    await page.getByRole("button", { name: re(t("payer")) }).click();
    await page.getByRole("dialog").waitFor();
    await page.goBack();
    await closed(page);
    ok(await page.locator(".split-keys").isVisible(), "back on the 谁付的 sheet closes the sheet and leaves 记一笔 open");
    ok((await amountShown(page)) === "$30", "and the amount typed is still there");
    await button(page, "done").click();
    await page.locator(".split-row").first().waitFor();
    ok((await page.locator(".split-row").count()) === 1 && path(page) === ledger, "saving puts the expense in the list and stays on the ledger");

    await button(page, "back").click();
    await page.locator(MINE).waitFor();
    ok(path(page) === "/split", "‹ on a ledger goes to the list of ledgers");
    await page.locator(MINE).click();
    await button(page, "addExpense").waitFor();
    ok(path(page) === ledger && (await page.evaluate("window.__same")) === 1, "a ledger's card opens it without loading the site again");
    await page.goBack();
    await page.locator(MINE).waitFor();
    ok(path(page) === "/split", "the phone's back button on a ledger goes to the list");
    await page.goForward();
    await button(page, "addExpense").waitFor();

    await page.reload();
    await page.locator(".split-row").first().waitFor();
    ok((await page.locator(".split-row-amount").first().textContent()) === "$30.00", "a reload keeps the ledger and its expense");

    await page.getByRole("tab", { name: t("settle") }).click();
    await page.locator("button.split-row").first().click();
    await page.getByRole("dialog").waitFor();
    await page.goBack();
    await closed(page);
    ok(path(page) === ledger && (await page.getByRole("tab", { name: t("settle") }).getAttribute("aria-selected")) === "true", "back on a transfer's sheet closes it and stays on 结清");

    await button(page, "more").click();
    // (signed in, a ledger the server has is in the account's ledgers: it comes off those)
    await page.getByRole("button", { name: re(t(local ? "removeMine" : "deleteLedger")) }).click();
    await button(page, local ? "removeMineYes" : "deleteYes").click();
    await button(page, "start").waitFor();
    ok(path(page) === "/split" && (await page.locator(MINE).count()) === 0, "taking a ledger off lands on the list, and the ledger is gone from it");
    await page.goBack();
    await page.waitForTimeout(600);
    ok(path(page) !== ledger, `back after deleting doesn't open the deleted ledger (now at ${path(page)})`);
    await ctx.close();
  }

  // a ledger opened straight from its address; two tabs
  {
    const ctx = await phone(390, 664, "zh");
    const page = await open(ctx);
    await start(page);
    const ledger = path(page);
    const direct = await ctx.newPage();
    watch(direct);
    await direct.goto(`${base}${ledger}`);
    await button(direct, "addExpense").waitFor();
    await button(direct, "back").click();
    await direct.locator(MINE).waitFor();
    ok(path(direct) === "/split", "‹ on a ledger opened from its address goes to the list, not off the site");

    await page.bringToFront();
    await button(page, "addExpense").click();
    await key(page, "9");
    await button(page, "done").click();
    await direct.locator(MINE).click();
    await direct.locator(".split-row").first().waitFor();
    ok((await direct.locator(".split-row-amount").first().textContent()) === "$9.00", "another tab shows what this one recorded");
    await page.locator("button.split-row").first().click();
    await button(page, "deleteExpense").click();
    await direct.locator(".split-row").first().waitFor({ state: "hidden" });
    await button(page, "undo").click();
    await direct.locator(".split-row").first().waitFor();
    ok(true, "and loses the row when it is deleted there, and gets it back on undo");
    await ctx.close();
  }

  // a browser that won't store anything (a private window)
  {
    const ctx = await phone(390, 664, "zh");
    // (signed in before storing stops: what the site keeps of a sign-in is there to read)
    await signIn(ctx);
    await ctx.addInitScript("Storage.prototype.setItem = function () { throw new DOMException('no', 'QuotaExceededError'); };");
    const page = await open(ctx);
    await start(page);
    await button(page, "addExpense").click();
    await key(page, "5");
    await button(page, "done").click();
    await page.locator(".split-row").first().waitFor();
    await button(page, "back").click();
    await page.locator(MINE).waitFor();
    ok(await page.getByRole("alert").filter({ hasText: W.notKept.zh }).isVisible(), "with storage refused a ledger still works while the page is open, and the list says it won't be kept");
    await ctx.close();
  }

  // a browser without the clipboard API (some in-app browsers)
  {
    const ctx = await phone(390, 664, "zh");
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
    const page = await open(ctx);
    await start(page, "复制", ["阿甲"]);
    await button(page, "addExpense").click();
    // (paid by 阿甲, so it is yours to send)
    await page.locator(".is-payers .split-cell").nth(1).click();
    await key(page, "7");
    await button(page, "done").click();
    await page.getByRole("tab", { name: t("settle") }).click();
    await page.evaluate("Object.defineProperty(navigator.clipboard, 'writeText', { value: () => Promise.reject(new Error('no')) }); 0");
    await page.locator("button.split-row").first().click();
    await page.getByRole("button", { name: re(t("copyAmount")) }).click();
    await page.getByRole("button", { name: re(t("copied")) }).waitFor({ timeout: 2000 });
    ok((await page.evaluate("navigator.clipboard.readText()")) === "3.50", "without the clipboard API the amount is still copied, from inside the open sheet");
    await page.keyboard.press("Escape");
    await closed(page);
    await button(page, "sendPicture").click();
    await page.getByRole("dialog").getByRole("button", { name: re(t("copyAsText")) }).click();
    await page.getByRole("dialog").getByRole("button", { name: re(t("copied")) }).waitFor({ timeout: 2000 });
    ok(String(await page.evaluate("navigator.clipboard.readText()")).startsWith("复制 · 结清"), "and so is the plan as text, from the picture's sheet");
    await ctx.close();
  }

  // a real keyboard, on a computer
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "zh-CN", reducedMotion: "reduce", serviceWorkers: "block" });
    await rooms(ctx);
    const page = await open(ctx);
    await start(page);
    await button(page, "addExpense").click();
    await page.locator(".split-keys").waitFor();
    await page.keyboard.type("12.345");
    ok((await amountShown(page)) === "$12.34", "typing on a keyboard fills the amount, to the cent");
    await page.keyboard.press("Backspace");
    ok((await amountShown(page)) === "$12.3", "Backspace takes a digit off");
    await detailsLine(page).click();
    await noteInSheet(page).click();
    await page.keyboard.type("12 个饺子");
    await page.keyboard.press("Escape");
    await closed(page);
    ok((await amountShown(page)) === "$12.3" && (await detailsLine(page).innerText()).includes("12 个饺子"), "typing the note (in 详情) leaves the amount alone, and the 详情 line says it");
    await button(page, "done").click();
    await page.locator(".split-row").first().waitFor();
    ok((await page.locator(".split-row-text strong").first().textContent()) === "12 个饺子", "the note is on the row");
    await page.keyboard.press("Tab");
    const seen: string[] = [];
    // (the page that had the focus has gone: Chrome goes on from where it was, Safari from the top of this one)
    for (let i = 0; i < 24; i++) {
      seen.push(String(await page.evaluate("(document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent || '').trim().slice(0, 12)")));
      await page.keyboard.press("Tab");
    }
    ok(seen.some((s) => s.includes(t("addExpense"))) && seen.some((s) => s.includes("12 个饺子")), "Tab reaches the row and the button");
    const wide = Number(await page.evaluate("document.querySelector('.split-page').getBoundingClientRect().width"));
    ok(wide <= 560, `on a computer the page keeps to one column (${wide}px wide)`);
    await ctx.close();
  }

  // an expense paid in another currency (on the phone: the server has its own turn further down)
  {
    const ctx = await phone(390, 664, "zh");
    const page = await open(ctx, true);
    const asked: string[] = [];
    page.on("request", (r) => FX.test(new URL(r.url()).pathname) && asked.push(r.url()));
    await start(page, "东京", ["阿甲", "阿乙"]);
    await spend(page, "30");
    ok(asked.length === 0, "an expense in the ledger's own currency asks nothing about rates");
    const corner = page.locator(".split-currency button");
    const comes = page.locator(".split-add-comes");
    const said = async () => ((await comes.textContent()) ?? "").replace(/\s+/g, " ");
    const pick = async (name: string) => {
      await corner.click();
      await page.getByRole("dialog").getByRole("button", { name, exact: true }).click();
      await closed(page);
    };
    const wipe = async (digits: number) => {
      for (let i = 0; i < digits; i++) await page.locator(".split-key.is-back").click();
    };
    const top = async () => ((await page.locator(".split-row-amount").first().textContent()) ?? "").replace(/\s+/g, "");

    await button(page, "addExpense").click();
    ok((await corner.textContent())?.includes("加元") && (await comes.count()) === 0, "记一笔 says in its corner what the amount is typed in: the ledger's currency, and nothing about a rate");
    await corner.click();
    await page.getByRole("dialog").getByRole("button", { name: "日元", exact: true }).waitFor();
    await page.goBack();
    await closed(page);
    ok(await page.locator(".split-keys").isVisible(), "the phone's back button closes the currencies, and 记一笔 is still there");
    await type(page, "3000.5");
    await pick("日元");
    await comes.waitFor();
    ok(asked.length >= 1, "opening the currencies asks for today's rates");
    ok((await amountShown(page)) === "JP¥3,000" && (await said()).includes("折合 $27.37") && (await said()).includes("汇率 0.0091224"), `yen picked: the digits before the point stay, and the line under the amount says what it comes to and at what rate (${await amountShown(page)}, ${await said()})`);
    ok(await page.locator(".split-key", { hasText: /^\.$/ }).isDisabled(), "yen has no cents, so the point is off");
    await button(page, "done").click();
    await page.locator(".split-row").first().waitFor();
    ok((await top()) === "$27.37JP¥3,000" && (await page.locator(".split-standing-sub").textContent())?.includes("$57.37"), `the row says what it counts for, and under it what was paid; the total is in the ledger's currency (${await top()})`);

    // the next one
    const before = asked.length;
    await button(page, "addExpense").click();
    await comes.waitFor();
    ok((await amountShown(page)) === "JP¥0" && (await corner.textContent())?.includes("日元") && (await said()).includes("1 日元 = 0.0091224 加元") && asked.length === before, `the next expense starts in yen at the same rate, and asks nothing (${await said()})`);
    await type(page, "1000");

    // the rate, by hand
    await comes.click();
    const rate = page.getByRole("dialog").locator("input");
    ok((await rate.inputValue()) === "0.0091224", "the line under the amount opens the rate");
    await rate.fill("0,01x");
    ok((await rate.inputValue()) === "0.01" && (await page.getByRole("dialog").getByText(say("zh", "comesToFrom", { paid: "JP¥1,000", amount: "$10.00" })).count()) === 1, "a rate typed with a comma is a rate, and what the amount comes to at it shows at once");
    await page.getByRole("dialog").getByRole("button", { name: say("zh", "useToday", { rate: "0.0091224" }), exact: true }).click();
    ok((await rate.inputValue()) === "0.0091224", "用今天的汇率 puts today's back");
    await rate.fill("0.01");
    await page.getByRole("dialog").getByRole("button", { name: t("ok"), exact: true }).click();
    await closed(page);
    ok((await said()).includes("折合 $10.00") && (await said()).includes("汇率 0.01"), "the line says the new rate");
    await button(page, "done").click();
    await page.locator(".split-keys").waitFor({ state: "hidden" });
    ok((await top()) === "$10.00JP¥1,000", "recorded at the rate that was typed");

    // changed
    await page.locator("button.split-row").first().click();
    await comes.waitFor();
    ok((await amountShown(page)) === "JP¥1,000" && (await said()).includes("汇率 0.01"), "opened again, it is in yen at the rate it was recorded at, not today's");
    await wipe(4);
    await type(page, "2500");
    await button(page, "saveChanges").click();
    await page.locator(".split-keys").waitFor({ state: "hidden" });
    ok((await top()) === "$25.00JP¥2,500", "changed to 2,500 yen: it counts for 25.00 at its own rate");
    await page.locator("button.split-row").first().click();
    await pick("加元");
    ok((await amountShown(page)) === "$2,500" && (await comes.count()) === 0, "put back into the ledger's currency: the digits stay, and the line about the rate goes");
    await wipe(4);
    await type(page, "45");
    await button(page, "saveChanges").click();
    await page.locator(".split-keys").waitFor({ state: "hidden" });
    ok((await top()) === "$45.00", "and it is an expense of 45.00 with no other currency to it");

    // no rates to be had
    await noRates(ctx, page);
    await button(page, "addExpense").click();
    ok((await amountShown(page)) === "$0", "the last expense being in the ledger's currency, the next starts there");
    await type(page, "20");
    await pick("欧元");
    await page.locator(".split-add-comes.is-loud").waitFor({ timeout: 20_000 });
    ok((await said()).includes(t("needRate")) && (await button(page, "done").isDisabled()), "with no rates to be had, and no expense in euros before, it says a rate is needed and can't be recorded yet");
    await comes.click();
    ok(await page.getByRole("dialog").getByText(t("rateNone")).waitFor({ timeout: 20_000 }).then(() => true, () => false), "the rate's sheet says why there is none, and to type one");
    await page.getByRole("dialog").locator("input").fill("1.5");
    await page.getByRole("dialog").getByRole("button", { name: t("ok"), exact: true }).click();
    await closed(page);
    ok((await said()).includes("折合 $30.00") && (await button(page, "done").isEnabled()), "a rate typed in, it comes to 30.00 and can be recorded");
    await button(page, "done").click();
    await page.locator(".split-keys").waitFor({ state: "hidden" });
    await button(page, "addExpense").click();
    await comes.waitFor();
    ok((await amountShown(page)) === "€0" && (await said()).includes("1 欧元 = 1.5 加元"), "and the next one starts in euros at that rate, still with no rates from anywhere");
    await ctx.close();
  }

  // what the first sample kept on the phone alone is not carried over (decided 2026-11-13)
  {
    const ctx = await phone(390, 664, "zh");
    await ctx.addInitScript(() => {
      if (sessionStorage.getItem("planted")) return;
      sessionStorage.setItem("planted", "1");
      localStorage.setItem("changle.split.v1", JSON.stringify({ ledgers: [{ id: "old", name: "x", currency: "CAD", members: [{ id: "a", name: "A" }, { id: "b", name: "B" }], entries: [] }], me: {} }));
    });
    const page = await open(ctx);
    ok((await page.locator(MINE).count()) === 0 && (await page.evaluate("localStorage.getItem('changle.split.v1')")) === null, "the first sample's ledgers, kept on the phone alone, are not carried over, and the old record is off the phone");
    await ctx.close();
  }

  // ---------- a ledger kept on the server (these need one: skipped away from this machine) ----------
  if (local) {
    // started here, kept there; no signal, and the signal back
    {
      const ctx = await phone(390, 664, "zh");
      const page = await open(ctx, true);
      await start(page);
      await spend(page, "30");
      await page.waitForTimeout(800);
      const id = path(page).split("/").pop() ?? "";
      const kept = (await keptBy(page)).held[0];
      const there = await onServer(page, id, kept.key);
      ok(kept.made && kept.waiting.length === 0 && there.seq === 1 && there.ledger.entries.length === 1 && there.ledger.members.length === 3, `a ledger started and an expense recorded are on the server a moment later (${there.ledger.entries.length} entry, change ${there.seq})`);
      ok((await syncSaid(page)) === null, "and the page says nothing about it: all is well");
      await button(page, "more").click();
      ok(await page.getByRole("dialog").getByText(W.synced.zh).isVisible(), "the ⋯ sheet, asked, says it is saved online");
      await page.keyboard.press("Escape");
      await closed(page);
      const wrong = await onServer(page, id, "x".repeat(43));
      ok(wrong.seq === -1 && wrong.ledger.name === "403", "and the server gives it to nobody without the key this phone keeps");

      await ctx.setOffline(true);
      await spend(page, "12");
      await spend(page, "7");
      ok((await amounts(page)) === "$7.00 $12.00 $30.00", "with no signal two more are recorded, and on the screen at once");
      await page.locator(".split-page > .split-sync").waitFor({ timeout: 15_000 });
      ok((await syncSaid(page)) === say("zh", "unsent", { n: 2 }) && !(await page.locator(".split-page > .split-sync.is-loud").count()), `a moment later the page says so, quietly (${await syncSaid(page)})`);
      ok((await page.locator(".split-figure").textContent())?.includes("$32.66"), "what you are owed counts them already");
      await button(page, "back").click();
      await page.locator(".split-ledger-flag").waitFor();
      ok((await page.locator(".split-ledger-flag").textContent()) === W.cardUnsent.zh, "and so does the ledger's card in the list");
      await page.locator(MINE).click();
      await button(page, "addExpense").waitFor();
      await ctx.setOffline(false);
      await page.evaluate("window.dispatchEvent(new Event('online'))");
      await page.locator(".split-page > .split-sync").waitFor({ state: "detached", timeout: 15_000 });
      await page.waitForTimeout(300);
      const after = await onServer(page, id, kept.key);
      ok(after.ledger.entries.length === 3 && new Set(after.ledger.entries.map((e) => e.id)).size === 3 && (await keptBy(page)).held[0].waiting.length === 0, `the signal back: both go up, each once, and the line goes away (${after.ledger.entries.length} entries on the server)`);
      await ctx.close();
    }

    // two phones on one ledger (the second holds it the way joining by a link will give it: with the same key)
    {
      const a = await phone(390, 664, "zh");
      const pa = await open(a, true);
      await start(pa, "两部手机", ["阿甲", "阿乙"]);
      await spend(pa, "30");
      await pa.waitForTimeout(600);
      const first = (await keptBy(pa)).held[0];
      const id = first.server.id;
      const b = await phone(390, 664, "zh");
      // (as joining gives it: the key, and neither the owner's key nor the first phone's account)
      await holding(b, { held: [{ ...first, owner: undefined, acct: undefined, waiting: [], lost: [] }], me: { [id]: first.server.members[1].id } });
      const pb = await b.newPage();
      watch(pb, true);
      await pb.goto(`${base}/split/${id}`);
      await pb.locator(".split-row").first().waitFor();
      ok((await amounts(pb)) === "$30.00" && (await pb.locator(".split-standing-words").textContent()) === W.youOwe.zh, "a second phone holding the ledger's key opens it, and stands where its own owner stands (owing)");
      await spend(pa, "99");
      await pb.locator(".split-row-amount", { hasText: "$99.00" }).waitFor({ timeout: 5000 });
      await spend(pb, "5");
      await pa.locator(".split-row-amount", { hasText: "$5.00" }).waitFor({ timeout: 5000 });
      ok((await amounts(pa)) === (await amounts(pb)) && (await amounts(pa)) === "$5.00 $99.00 $30.00", `what one records the other sees without touching anything (${await amounts(pa)})`);

      // one of them loses its signal, renames someone and records an expense; meanwhile the other takes that name
      await b.setOffline(true);
      await rename(pb, "阿乙", "Zed");
      await spend(pb, "41");
      await rename(pa, "我", "Zed");
      await pa.waitForTimeout(400);
      await b.setOffline(false);
      await pb.evaluate("window.dispatchEvent(new Event('online'))");
      await pb.locator(".split-lost").waitFor({ timeout: 15_000 });
      const said = await pb.locator(".split-lost").innerText();
      ok(said.includes(W.lostOne.zh) && said.includes(say("zh", "lostRename", { who: "阿乙", name: "Zed" })) && said.includes(W.lostWhy.zh), `back with a signal, the phone that lost the name is told which change didn't stick, and why (${said.split("\n").filter(Boolean).slice(0, 2).join(" / ")})`);
      await pa.locator(".split-row-amount", { hasText: "$41.00" }).waitFor({ timeout: 5000 });
      const there = await onServer(pa, id, first.key);
      ok(there.ledger.members.map((m) => m.name).join() === "Zed,阿甲,阿乙" && there.ledger.entries.length === 4 && (await amounts(pa)) === (await amounts(pb)), "while the expense it recorded with no signal reached the server and the other phone, and both show the same ledger");
      await button(pb, "back").click();
      await pb.locator(".split-ledger-flag").waitFor();
      ok((await pb.locator(".split-ledger-flag").textContent()) === W.cardLost.zh, "the list flags the ledger that has something that didn't stick");
      await pb.locator(MINE).click();
      await button(pb, "gotIt").click();
      await pb.locator(".split-lost").waitFor({ state: "detached" });
      await pb.reload();
      await pb.locator(".split-row").first().waitFor();
      ok((await pb.locator(".split-lost").count()) === 0, "知道了 puts the notice away, and it stays away after a reload");
      await a.close();
      await b.close();
    }

    // a day's allowance of new ledgers used up
    {
      const ctx = await phone(390, 664, "zh");
      await ctx.route("**/split/api/ledgers", (route) => (route.request().method() === "POST" ? route.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "limit" }) }) : route.fallback()));
      const page = await open(ctx, true);
      await start(page);
      await page.locator(".split-page > .split-sync.is-loud").waitFor({ timeout: 5000 });
      ok((await syncSaid(page)) === W.troubleLimit.zh, "the day's allowance of new ledgers used up: the page says so, in its strong voice");
      await spend(page, "8");
      ok((await amounts(page)) === "$8.00" && (await keptBy(page)).held[0].waiting.length === 1, "and the phone records all the same, keeping it for later");
      await ctx.unroute("**/split/api/ledgers");
      await page.evaluate("document.dispatchEvent(new Event('visibilitychange'))");
      await page.locator(".split-page > .split-sync").waitFor({ state: "detached", timeout: 10_000 });
      await page.waitForTimeout(300);
      const kept = (await keptBy(page)).held[0];
      const there = await onServer(page, kept.server.id, kept.key);
      ok(kept.made && kept.waiting.length === 0 && there.ledger.entries.length === 1, "the next day, the page back in front: the ledger is made and what was kept goes up");
      await ctx.close();
    }

    // an answer that isn't the server's
    {
      const ctx = await phone(390, 664, "zh");
      await ctx.route(API, (route) => route.fulfill({ status: 403, contentType: "text/html", body: "<html>Sign in to the hotel Wi-Fi</html>" }));
      const page = await open(ctx, true);
      await start(page);
      await page.locator(".split-page > .split-sync").waitFor({ timeout: 15_000 });
      ok((await syncSaid(page)) === W.notMade.zh && !(await page.locator(".split-page > .split-sync.is-loud").count()), "a refusal that isn't the server's (a hotel's sign-in page answering 403) is no signal, not a wrong key: the ledger waits");
      await ctx.unroute(API);
      await page.evaluate("window.dispatchEvent(new Event('online'))");
      await page.locator(".split-page > .split-sync").waitFor({ state: "detached", timeout: 15_000 });
      ok((await keptBy(page)).held[0].made, "and is made when the real server answers");
      await ctx.close();
    }

    // an invitation: sent from one phone, opened on others
    {
      const a = await phone(390, 664, "zh");
      await a.grantPermissions(["clipboard-read", "clipboard-write"]);
      const pa = await open(a, true);
      await start(pa, "邀请", ["阿甲", "阿乙"]);
      await spend(pa, "30");
      await button(pa, "more").click();
      await pa.getByRole("button", { name: re(t("invite")) }).click();
      await pa.getByRole("dialog").getByText(t("inviteHow").split("\n")[0]).waitFor();
      const code = await pa.getByRole("dialog").locator(".split-qr svg").evaluate((svg) => ({ box: svg.getAttribute("viewBox") ?? "", squares: (svg.querySelector("path")?.getAttribute("d") ?? "").split("M").length - 1, name: svg.getAttribute("aria-label") }));
      ok(Number(code.box.split(" ")[2]) >= 21 && code.squares > 100 && code.name === t("qrLabel"), `the invitation shows a code to scan (${code.box.split(" ")[2]} squares wide)`);
      await pa.getByRole("dialog").getByRole("button", { name: re(t("copyInvite")) }).click();
      await pa.getByRole("dialog").getByRole("button", { name: re(t("copied")) }).waitFor({ timeout: 2000 });
      const pasted = String(await pa.evaluate("navigator.clipboard.readText()")).split("\n");
      const link = pasted[pasted.length - 1];
      const mine = (await keptBy(pa)).held[0];
      ok(pasted.length === 2 && pasted[0] === say("zh", "inviteLine", { name: "邀请" }) && link === `${base}/split/${mine.server.id}?from=friend#k=${mine.key}`, "复制邀请链接 copies a line saying what it is, then the ledger's address (?from=friend, U3) with its key after the #");
      await pa.keyboard.press("Escape");
      await closed(pa);

      // a friend opens it
      const b = await phone(390, 664, "zh");
      const pb = await b.newPage();
      watch(pb, true);
      const asked: string[] = [];
      pb.on("request", (r) => r.url().includes("/split/api/") && asked.push(r.url()));
      await pb.goto(link);
      await pb.locator(".split-who").waitFor({ timeout: 8000 });
      const theirs = await keptBy(pb);
      ok(theirs.held[0].key === mine.key && theirs.held[0].made && theirs.me[mine.server.id] === undefined, "opened on another phone: the ledger is read from the server and held there, and the page asks which one they are");
      ok(pb.url() === `${base}/split/${mine.server.id}` && asked.length > 0 && asked.every((u) => !u.includes(mine.key)), "the key is off the address once it is in, and was in no address the server was asked at");
      await pb.locator("#split-add-me").fill("阿乙");
      ok((await pb.locator("#split-add-me-note").textContent()) === t("nameListed") && (await pb.getByRole("button", { name: t("addMe"), exact: true }).isDisabled()), "typing a name that is on the list points back at the list");
      await pb.locator(".split-who").getByRole("button", { name: re("阿甲") }).click();
      await pb.locator(".split-standing").waitFor();
      ok((await pb.locator(".split-standing-words").textContent()) === t("youOwe") && (await pb.locator(".split-figure").textContent())?.includes("$10.00"), "one tap on their name and they are in, seeing what they owe");
      await pb.reload();
      await pb.locator(".split-standing").waitFor();
      ok((await pb.locator(".split-who").count()) === 0, "a reload doesn't ask again");

      // another friend, whose chat app handed the address over with things of its own added
      const c = await phone(390, 664, "zh");
      const pc = await c.newPage();
      watch(pc, true);
      await pc.goto(link.replace("#", "/?from=singlemessage&isappinstalled=0#"));
      await pc.locator(".split-who").waitFor({ timeout: 8000 });
      ok(pc.url() === `${base}/split/${mine.server.id}`, "an address a chat app added to (a slash, a ?from=…) still gets in, and is tidied");
      await pc.locator("#split-add-me").fill("老陈");
      await pc.getByRole("button", { name: t("addMe"), exact: true }).click();
      await pc.locator(".split-standing").waitFor();
      await pa.locator(".split-seats > li:not(.is-empty)").nth(3).waitFor({ timeout: 5000 });
      ok((await pc.locator(".split-standing-lead").textContent()) === t("youSquare"), "someone the ledger didn't have adds themselves, is in, and the first phone sees four people");

      // only a look
      const d = await phone(390, 664, "zh");
      const pd = await d.newPage();
      watch(pd, true);
      await pd.goto(link);
      await pd.getByRole("button", { name: t("justLook"), exact: true }).click();
      await pd.locator(".split-row").first().waitFor();
      ok((await pd.locator(".split-standing-lead").textContent())?.includes("$30.00") && (await pd.locator(".split-standing-words").count()) === 0, "someone who only wants a look gets one: what was spent, and nothing about \"you\"");
      await pd.reload();
      ok(await pd.locator(".split-who").waitFor({ timeout: 8000 }).then(() => true, () => false), "and is asked again the next time");

      // the phone that sent it opens its own invitation
      await pa.goto(link);
      await pa.locator(".split-row").first().waitFor();
      await pa.waitForFunction("!location.hash");
      ok(pa.url() === `${base}/split/${mine.server.id}` && (await keptBy(pa)).held.length === 1, "a phone that already holds the ledger just opens it, and the key comes off the address");

      // the list asks after its ledgers
      await button(pb, "back").click();
      await pb.locator(".split-ledger-standing").waitFor();
      await spend(pa, "60");
      await pb.evaluate("document.dispatchEvent(new Event('visibilitychange'))");
      // 阿甲 owed a third of 30; the 60 is split among the four there are now
      const card = pb.locator(".split-ledger-standing", { hasText: "$25.00" });
      ok(await card.waitFor({ timeout: 8000 }).then(() => true, () => false), `on the list, a ledger's card says what you owe after what someone else recorded, without opening it (${(await pb.locator(".split-ledger-standing").first().textContent()) ?? ""})`);

      // invitations that don't get in
      const e = await phone(390, 664, "zh");
      const pe = await e.newPage();
      watch(pe, true);
      await pe.goto(`${base}/split/${mine.server.id}#k=${"a".repeat(43)}`);
      await pe.getByText(t("joinKey")).waitFor({ timeout: 8000 });
      ok((await keptBy(pe).catch(() => null))?.held.length !== 1, "a link whose key doesn't open the ledger says so, and leaves nothing on the phone");
      await pe.goto(`${base}/split`);
      await pe.goto(`${base}/split/${"z".repeat(22)}#k=${mine.key}`);
      await pe.getByText(t("joinGone")).waitFor({ timeout: 8000 });
      ok(true, "one to a ledger that isn't there says that");
      await e.route(API, (route) => route.abort("internetdisconnected"));
      await pe.goto(`${base}/split`);
      await pe.goto(link);
      await pe.getByText(t("joinAway")).waitFor({ timeout: 8000 });
      await e.unroute(API);
      await button(pe, "retry").click();
      await pe.locator(".split-who").waitFor({ timeout: 8000 });
      ok(true, "with no signal it says so and waits: 再试一次, with the signal back, gets in");
      for (const ctx of [a, b, c, d, e]) await ctx.close();
    }

    // the owner's two: the lock, and a new key for the invitation
    {
      const a = await phone(390, 664, "zh");
      await a.grantPermissions(["clipboard-read", "clipboard-write"]);
      const pa = await open(a, true);
      await start(pa, "主人", ["阿甲", "阿乙"]);
      await spend(pa, "30");
      const mine = (await keptBy(pa)).held[0];
      const id = mine.server.id;
      const link = `${base}/split/${id}#k=${mine.key}`;
      const b = await phone(390, 664, "zh");
      const pb = await b.newPage();
      watch(pb, true);
      await pb.goto(link);
      await pb.locator(".split-who").getByRole("button", { name: re("阿甲") }).click();
      await pb.locator(".split-standing").waitFor();
      const line = async (page: Page) => (await page.locator(".split-page > .split-sync").textContent()) ?? "";

      await button(pb, "more").click();
      ok((await pb.getByRole("button", { name: re(t("lockIt")) }).count()) === 0 && (await pb.getByRole("button", { name: re(t("rekey")) }).count()) === 0 && (await keptBy(pb)).held[0].owner === undefined, "a friend's phone has no owner's key, and its ⋯ has neither of the owner's lines");
      await pb.keyboard.press("Escape");
      await closed(pb);
      ok(!!mine.owner && mine.owner !== mine.key, "the phone that started the ledger has one, which isn't the invitation's");

      // the friend records something with no signal, and the owner locks the ledger meanwhile
      await b.setOffline(true);
      await spend(pb, "8");
      await button(pa, "more").click();
      await pa.getByRole("button", { name: re(t("lockIt")) }).click();
      await pa.getByRole("button", { name: re(t("unlockIt")) }).waitFor({ timeout: 8000 });
      await pa.keyboard.press("Escape");
      await closed(pa);
      ok((await line(pa)) === t("lockedOwner") && (await button(pa, "addExpense").count()) === 0 && (await pa.locator(".split-swipe").count()) === 0, "the owner locks it with one tap: the page says so, and has no 记一笔 and no row that slides");
      ok(typeof ((await onServer(pa, id, mine.key)).ledger as { locked?: number }).locked === "number", "and the server holds it locked");
      await b.setOffline(false);
      await pb.evaluate("window.dispatchEvent(new Event('online'))");
      await pb.locator(".split-page > .split-sync.is-loud").waitFor({ timeout: 15_000 });
      ok((await line(pb)) === t("lockedUnsentOne") && (await keptBy(pb)).held[0].waiting.length === 1 && (await pb.locator(".split-row").count()) === 2 && (await button(pb, "addExpense").count()) === 0, "the friend's phone comes back: what it recorded stays on it and on its screen, and the page says the ledger is locked and one change can't go up");
      ok((await onServer(pa, id, mine.key)).ledger.entries.length === 1, "nothing got into the locked ledger");
      await pb.getByRole("tab", { name: t("settle") }).click();
      await pb.locator("button.split-row").first().click();
      ok((await marking(pb).count()) === 0 && (await pb.getByRole("dialog").getByText(t("locked")).count()) === 1, "a transfer can be looked at and its amount copied, and not marked as paid");
      await pb.keyboard.press("Escape");
      await closed(pb);
      await pb.getByRole("tab", { name: t("expenses") }).click();

      // opened again: what waited goes up by itself
      await button(pa, "more").click();
      await pa.getByRole("button", { name: re(t("unlockIt")) }).click();
      await pa.getByRole("button", { name: re(t("lockIt")) }).waitFor({ timeout: 8000 });
      await pa.keyboard.press("Escape");
      await closed(pa);
      await pb.locator(".split-page > .split-sync").waitFor({ state: "detached", timeout: 15_000 });
      await pa.locator(".split-row").nth(1).waitFor({ timeout: 8000 });
      ok((await onServer(pa, id, mine.key)).ledger.entries.length === 2 && (await keptBy(pb)).held[0].waiting.length === 0 && (await button(pb, "addExpense").count()) === 1 && (await button(pa, "addExpense").count()) === 1, "the owner opens it again: the friend's expense goes up without anyone touching that phone, and both can record");

      // a new key
      await button(pa, "more").click();
      await pa.getByRole("button", { name: re(t("rekey")) }).click();
      await pa.getByRole("dialog").getByRole("button", { name: t("rekeyNo"), exact: true }).click();
      await closed(pa);
      ok((await keptBy(pa)).held[0].key === mine.key, "换邀请链接 asks first, and 不换了 changes nothing");
      await button(pa, "more").click();
      await pa.getByRole("button", { name: re(t("rekey")) }).click();
      await pa.getByRole("dialog").getByRole("button", { name: t("rekeyYes"), exact: true }).click();
      await pa.getByRole("dialog").getByText(t("rekeyDone")).waitFor({ timeout: 8000 });
      await pa.getByRole("dialog").getByRole("button", { name: re(t("copyInvite")) }).click();
      const link2 = String(await pa.evaluate("navigator.clipboard.readText()")).split("\n").pop() ?? "";
      await pa.keyboard.press("Escape");
      await closed(pa);
      const now = (await keptBy(pa)).held[0];
      ok(now.key !== mine.key && now.owner === mine.owner && now.next === undefined && link2 === `${base}/split/${id}?from=friend#k=${now.key}`, "said yes to: the phone holds a new key, the same owner's key, and the invitation it copies carries the new one");
      ok((await onServer(pa, id, mine.key)).ledger.name === "403" && (await onServer(pa, id, now.key)).ledger.entries.length === 2, "the server turns the old key away and opens to the new one, with everything in the ledger");
      ok(await pa.locator(".split-page > .split-sync").count().then((n) => n === 0), "the owner's own page carries on with nothing to say");

      // the friend: shut out, told why, still recording; then let in by the new invitation
      await pb.locator(".split-page > .split-sync.is-loud").waitFor({ timeout: 15_000 });
      ok((await line(pb)) === t("troubleKey"), "the friend's page says the link was changed, and what to do");
      await spend(pb, "5");
      ok((await keptBy(pb)).held[0].waiting.length === 1 && (await pb.locator(".split-row").count()) === 3, "it still records, on the phone");
      await pb.goto(link2);
      await pb.locator(".split-page > .split-sync").waitFor({ state: "detached", timeout: 15_000 });
      await pa.locator(".split-row").nth(2).waitFor({ timeout: 8000 });
      // (the owner hears it over the live line the moment the server has it, which can be before the answer reaches the phone that sent it)
      await pb.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0`, undefined, { timeout: 8000 });
      const theirsNow = await keptBy(pb);
      const parts = { address: pb.url() === `${base}/split/${id}`, key: theirsNow.held[0].key === now.key, sent: theirsNow.held[0].waiting.length === 0, there: (await onServer(pa, id, now.key)).ledger.entries.length === 3, who: theirsNow.me[id] !== undefined };
      ok(Object.values(parts).every(Boolean), `the new invitation opened on it: the phone takes the new key, is still who it was, and what it kept goes up; the owner sees it${Object.values(parts).every(Boolean) ? "" : ` → ${JSON.stringify(parts)}`}`);
      const c = await phone(390, 664, "zh");
      const pc = await c.newPage();
      watch(pc, true);
      await pc.goto(link);
      await pc.getByText(t("joinKey")).waitFor({ timeout: 8000 });
      ok(true, "someone opening the old invitation is told it doesn't open the ledger");

      // taking the ledger off the owner's ledgers says what goes with it
      await button(pa, "more").click();
      await pa.getByRole("button", { name: re(t("removeMine")) }).click();
      ok((await pa.getByRole("dialog").getByText(t("removeMineOwner")).count()) === 1, "taking the ledger off its owner's ledgers says that the lock, the link and deleting it go with it");
      await button(pb, "more").click();
      await pb.getByRole("button", { name: re(t("deleteLedger")) }).click();
      ok((await pb.getByRole("dialog").getByText(t("deleteOwner")).count()) === 0 && (await pb.getByRole("dialog").getByText(t("removeMineOwner")).count()) === 0, "(a friend's phone, signed out, takes it off that phone only, and is told no such thing)");
      for (const ctx of [a, b, c]) await ctx.close();
    }

    // an expense paid in another currency: what the server holds, and what another phone shows and changes
    {
      const a = await phone(390, 664, "zh");
      const pa = await open(a, true);
      await start(pa, "货币", ["阿甲", "阿乙"]);
      const mine = (await keptBy(pa)).held[0];
      const id = mine.server.id;
      const b = await phone(390, 664, "zh");
      const pb = await b.newPage();
      watch(pb, true);
      await pb.goto(`${base}/split/${id}#k=${mine.key}`);
      await pb.locator(".split-who").getByRole("button", { name: re("阿甲") }).click();
      await button(pb, "addExpense").waitFor();
      type Abroad = { amount: number; paidIn?: { currency: string; amount: number; rate: string } };
      const first = async () => (await onServer(pa, id, mine.key)).ledger.entries[0] as unknown as Abroad;
      const pick = async (page: Page, name: string) => {
        await page.locator(".split-currency button").click();
        await page.getByRole("dialog").getByRole("button", { name, exact: true }).click();
        await closed(page);
      };
      const top = async (page: Page) => ((await page.locator(".split-row-amount").first().textContent()) ?? "").replace(/\s+/g, "");

      await button(pa, "addExpense").click();
      await type(pa, "3000");
      await pick(pa, "日元");
      await button(pa, "done").click();
      await pb.locator(".split-row-amount small").waitFor({ timeout: 8000 });
      eqJson(await first(), { amount: 2737, paidIn: { currency: "JPY", amount: 3000, rate: "0.0091224" } }, "3,000 yen recorded on one phone: the server holds what it counts for, what was paid, and the rate");
      ok((await top(pb)) === "$27.37JP¥3,000" && (await pb.locator(".split-figure").textContent())?.includes("$9.12"), "the other phone shows both amounts, and owes its third of what it counts for");

      await pb.locator("button.split-row").first().click();
      await pb.locator(".split-add-comes").waitFor();
      for (let i = 0; i < 4; i++) await pb.locator(".split-key.is-back").click();
      await type(pb, "5000");
      await button(pb, "saveChanges").click();
      await pa.locator(".split-row-amount", { hasText: "JP¥5,000" }).waitFor({ timeout: 8000 });
      eqJson(await first(), { amount: 4561, paidIn: { currency: "JPY", amount: 5000, rate: "0.0091224" } }, "changed to 5,000 yen on the other phone: both amounts change on the server, at the same rate");

      await pa.locator("button.split-row").first().click();
      await pick(pa, "加元");
      for (let i = 0; i < 4; i++) await pa.locator(".split-key.is-back").click();
      await type(pa, "45");
      await button(pa, "saveChanges").click();
      await pb.locator(".split-row-amount", { hasText: /^\$45\.00$/ }).waitFor({ timeout: 8000 });
      const plain = await first();
      ok(plain.amount === 4500 && !("paidIn" in plain) && (await pb.locator(".split-row-amount small").count()) === 0, "put back into the ledger's currency: the server holds 45.00 and no other currency, and the other phone's row has one amount");
      for (const ctx of [a, b]) await ctx.close();
    }

    // signed in: the account's ledgers
    {
      // signing in from the list, through the site's own sheet
      const a = await phone(390, 664, "zh");
      const pa = await open(a, true, false);
      await button(pa, "signInMine").click();
      await pa.locator("#si-email").waitFor();
      await pa.keyboard.press("Escape");
      await closed(pa);
      ok(!(await signedAs(pa)) && (await pa.getByRole("dialog").count()) === 0, "the sign-in closed without signing in: nothing else opens");
      await button(pa, "signInMine").click();
      await viaSheet(pa, "zh");
      await button(pa, "signInMine").waitFor({ state: "detached" });
      const account = (await signedAs(pa)) ?? "";
      ok(!!account, "signed in through it, the list has nothing more to say about signing in");
      await button(pa, "start").click();
      const sheet = pa.getByRole("dialog");
      await sheet.locator("#split-who-else").waitFor();
      await sheet.locator("input").nth(0).fill("账号");
      await nameMe(sheet, "我");
      for (const n of ["阿甲", "阿乙"]) {
        await sheet.locator("#split-who-else").fill(n);
        await sheet.getByRole("button", { name: t("add"), exact: true }).click();
      }
      await sheet.getByRole("button", { name: t("startIt"), exact: true }).click();
      await pastInvite(pa);
      await button(pa, "addExpense").waitFor();
      await spend(pa, "30");
      await pa.waitForTimeout(800);
      const kept = await keptBy(pa);
      const first = kept.held[0];
      const id = first.server.id;
      const listed = (await myLedgers(pa)).ledgers;
      ok(listed.length === 1 && listed[0].id === id && listed[0].key === first.key && !!first.owner && listed[0].owner === first.owner && listed[0].me === kept.me[id] && first.acct === account,
        "made signed in: the server keeps it in the account's ledgers, with the owner's key and who they are in it, and the phone holds it as the account's");

      // the same account, signed in on another phone
      const a2 = await phone(390, 664, "zh");
      await signIn(a2, account);
      const pa2 = await open(a2, true);
      await pa2.locator(MINE).click({ timeout: 8000 });
      await pa2.locator(".split-row").first().waitFor();
      const second = await keptBy(pa2);
      ok(second.held.length === 1 && second.held[0].owner === first.owner && second.held[0].acct === account && second.me[id] === kept.me[id] && (await amounts(pa2)) === "$30.00",
        "another phone signed in to the same account has the ledger, with what was recorded, as its owner, and as the same person in it");
      await button(pa2, "more").click();
      ok((await pa2.getByRole("button", { name: re(t("lockIt")) }).count()) === 1 && (await pa2.getByRole("button", { name: re(t("eraseIt")) }).count()) === 1, "and its ⋯ has the owner's lines");
      await pa2.keyboard.press("Escape");
      await closed(pa2);

      // a friend joins signed out, and signs in later
      const g = await phone(390, 664, "zh");
      const pg = await g.newPage();
      watch(pg, true);
      await pg.goto(`${base}/split/${id}#k=${first.key}`);
      await pg.locator(".split-who").getByRole("button", { name: re("阿甲") }).click();
      await pg.locator(".split-standing").waitFor();
      ok((await keptBy(pg)).held[0].acct === undefined && !(await signedAs(pg)), "a friend signed out joins by the invitation: the ledger is that phone's alone");
      const friend = anAccount();
      await signTo(pg, friend);
      await pg.locator(".split-standing").waitFor();
      await pg.waitForTimeout(800);
      const theirs = (await myLedgers(pg)).ledgers;
      ok(theirs.length === 1 && theirs[0].id === id && theirs[0].me === (await keptBy(pg)).me[id] && theirs[0].owner === undefined && (await keptBy(pg)).held[0].acct === friend,
        "signed in, it goes to their account, with who they are in it, and no owner's key");

      // taken off my ledgers on one phone: off the account, and then off its other phone; the ledger stays for the others
      await a2.setOffline(true);
      await button(pa2, "more").click();
      await pa2.getByRole("button", { name: re(t("removeMine")) }).click();
      await pa2.getByRole("dialog").getByRole("button", { name: t("removeMineYes"), exact: true }).click();
      await pa2.getByRole("dialog").locator(".split-note", { hasText: t("removeFailed") }).waitFor({ timeout: 20_000 });
      ok((await keptBy(pa2)).held.length === 1, "with no signal it can't come off the account's ledgers: the sheet says so, and nothing changes");
      await a2.setOffline(false);
      await pa2.getByRole("button", { name: re(t("removeMine")) }).click();
      await pa2.getByRole("dialog").getByRole("button", { name: t("removeMineYes"), exact: true }).click();
      await button(pa2, "start").waitFor();
      ok((await pa2.locator(MINE).count()) === 0 && (await keptBy(pa2)).held.length === 0 && (await myLedgers(pa2)).ledgers.length === 0, "with one, it comes off this phone and off the account");
      await button(pa, "back").click();
      await pa.locator(MINE).waitFor();
      await pa.evaluate("document.dispatchEvent(new Event('visibilitychange'))");
      await pa.locator(MINE).waitFor({ state: "detached", timeout: 8000 });
      ok((await keptBy(pa)).held.length === 0, "the account's other phone takes it off too, the next time it comes to the front");
      ok((await onServer(pg, id, first.key)).ledger.entries.length === 1 && (await keptBy(pg)).held.length === 1, "and the ledger is still there for the others");

      // its owner deletes one, for everyone
      await start(pa, "删掉", ["阿甲"]);
      await spend(pa, "12");
      const doomed = (await keptBy(pa)).held.find((h) => h.server.name === "删掉")!;
      const gone = doomed.server.id;
      await pg.goto(`${base}/split/${gone}#k=${doomed.key}`);
      await pg.locator(".split-who").getByRole("button", { name: re("阿甲") }).click();
      await pg.locator(".split-standing").waitFor();
      await pg.waitForTimeout(800);
      ok((await myLedgers(pg)).ledgers.some((m) => m.id === gone), "(a friend signed in joins it: it is in their account too)");
      await button(pa, "more").click();
      await pa.getByRole("button", { name: re(t("eraseIt")) }).click();
      await pa.getByRole("dialog").getByRole("button", { name: t("keep"), exact: true }).click();
      ok((await keptBy(pa)).held.some((h) => h.server.id === gone) && (await onServer(pa, gone, doomed.key)).ledger.entries.length === 1, "删掉账本 asks first, and 先留着 changes nothing");
      await pa.getByRole("button", { name: re(t("eraseIt")) }).click();
      await pa.getByRole("dialog").getByRole("button", { name: t("eraseYes"), exact: true }).click();
      await pa.getByText(t("erased")).waitFor({ timeout: 8000 });
      ok(path(pa) === "/split" && !(await keptBy(pa)).held.some((h) => h.server.id === gone) && !(await myLedgers(pa)).ledgers.some((m) => m.id === gone), "deleted: the owner's page goes to the list and says so, and it is off the phone and the account");
      ok((await onServer(pa, gone, doomed.key)).ledger.name === "404", "and the server has it no more");
      await pg.locator(".split-page > .split-sync.is-loud").waitFor({ timeout: 15_000 });
      ok((await syncSaid(pg)) === t("troubleGone") && (await pg.locator(".split-row").count()) === 1, "a friend's page open on it says it was deleted, and keeps what it shows");

      // signed out: the account's ledgers leave the list; another account on the same phone doesn't see them; signed in again, they are back
      await start(pa, "留下", ["阿甲"]);
      // (on the server, and so in the account, before signing out: one that isn't yet goes up with whoever signs in next)
      await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.some((h) => h.server.name === "留下" && h.acct)`);
      await button(pa, "back").click();
      await pa.locator(MINE).waitFor();
      await signTo(pa, null);
      await button(pa, "signInMine").waitFor();
      ok((await pa.locator(MINE).count()) === 0 && (await keptBy(pa)).held.length === 1, "signed out, the account's ledgers leave the list (they stay on the phone, out of sight)");
      await signTo(pa, anAccount());
      await button(pa, "start").waitFor();
      await pa.waitForTimeout(500);
      ok((await pa.locator(MINE).count()) === 0, "signed in on the same phone as someone else, they stay out of sight");
      await signTo(pa, account);
      await pa.locator(MINE, { hasText: "留下" }).waitFor({ timeout: 8000 });
      ok((await pa.locator(MINE).count()) === 1, "signed in again as the account, they are back");
      for (const ctx of [a, a2, g]) await ctx.close();
    }

    // the record (改动记录): who did what; an edit changed back, a deleted expense brought back, from another phone
    {
      const a = await phone(390, 664, "zh");
      const pa = await open(a, true);
      await start(pa, "记录", ["阿甲"]);
      await spend(pa, "30");
      await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0 && JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made`);
      const kept = (await keptBy(pa)).held[0];
      const b = await phone(390, 664, "zh");
      const pb = await b.newPage();
      watch(pb, true);
      await pb.goto(`${base}/split/${kept.server.id}#k=${kept.key}`);
      await pb.locator(".split-who").getByRole("button", { name: re("阿甲") }).click();
      await button(pb, "addExpense").waitFor();
      const openRecord = async (page: Page) => {
        await button(page, "more").click();
        await page.getByRole("button", { name: re(t("history")) }).click();
      };
      const recordLines = async (page: Page) => (await page.getByRole("dialog").locator(".split-history-line").allTextContents()).map((x) => x.replace(/\s+/g, " ").trim());
      await openRecord(pb);
      await pb.getByRole("dialog").locator(".split-history-line").first().waitFor();
      const first = await recordLines(pb);
      ok(first.length === 1 && first[0].startsWith(`${say("zh", "historyExpense", { what: `${t("noNote")} $30.00` })}我 · ${t("today").split(" ")[0]}`), `another phone's record: what was done, by whom (by name), and when → ${first[0]}`);

      // changed on the first phone while the record is open on the second: it reads it again
      await pa.locator("button.split-row").first().click();
      await pa.locator(".split-keys").waitFor();
      while (((await amountShown(pa)) ?? "").replace(/[^0-9.]/g, "") !== "0") await pa.locator(".split-key.is-back").click();
      await type(pa, "45");
      await button(pa, "saveChanges").click();
      await pa.locator(".split-keys").waitFor({ state: "hidden" });
      await pb.getByRole("dialog").getByText(say("zh", "historyAmount", { from: "$30.00", to: "$45.00" })).waitFor({ timeout: 10_000 });
      ok((await recordLines(pb))[0].startsWith(say("zh", "historyEdit", { what: `${t("noNote")} $45.00` })), "changed on the other phone, with the record open: the record reads it again, and says what changed");

      // changed back from the record
      await pb.getByRole("dialog").getByRole("button", { name: t("revert"), exact: true }).click();
      await pa.locator(".split-row-amount", { hasText: "$30.00" }).waitFor({ timeout: 10_000 });
      await pb.getByRole("dialog").getByText(say("zh", "historyAmount", { from: "$45.00", to: "$30.00" })).waitFor({ timeout: 10_000 });
      // (what this phone did is on top while it is on its way, and once it is there)
      const yours = await pb.waitForFunction(`(document.querySelector("dialog[open] .split-history-line")?.textContent ?? "").includes(${JSON.stringify(`${t("you")} · `)})`, null, { timeout: 10_000 }).then(() => true, () => false);
      const reverted = (await recordLines(pb))[0];
      ok(yours, `改回去: the expense is what it was, on both phones, and the record's newest line is yours → ${reverted}`);
      await pb.keyboard.press("Escape");
      await closed(pb);

      // deleted on the first phone, brought back from the record on the second
      await pa.locator("button.split-row").first().click();
      await button(pa, "deleteExpense").click();
      await pa.locator(".split-row").waitFor({ state: "detached", timeout: 5000 });
      await pb.locator(".split-row").waitFor({ state: "detached", timeout: 10_000 });
      await openRecord(pb);
      await pb.getByRole("dialog").getByRole("button", { name: t("restore"), exact: true }).click();
      await pa.locator(".split-row-amount", { hasText: "$30.00" }).waitFor({ timeout: 10_000 });
      await pb.getByRole("dialog").getByText(say("zh", "historyBack", { what: `${t("noNote")} $30.00` })).waitFor({ timeout: 10_000 });
      ok((await onServer(pa, kept.server.id, kept.key)).ledger.entries.filter((e) => e.gone === undefined).length === 1, "恢复: the deleted expense is back, on the server and both phones, and the record says so");
      await pb.keyboard.press("Escape");
      await closed(pb);

      // no signal: the record can't be read, and says so; with one again, 再试一次 reads it
      await b.setOffline(true);
      await openRecord(pb);
      await pb.getByRole("dialog").getByText(t("historyFailed")).waitFor({ timeout: 20_000 });
      await b.setOffline(false);
      await pb.getByRole("dialog").getByRole("button", { name: t("retry"), exact: true }).click();
      await pb.getByRole("dialog").locator(".split-history-line").first().waitFor({ timeout: 10_000 });
      ok((await pb.getByRole("dialog").getByText(t("historyFailed")).count()) === 0 && (await recordLines(pb)).length === 5, "no signal: the record says it can't be read; 再试一次 with a signal reads all five lines");
      await pb.keyboard.press("Escape");
      await closed(pb);
      for (const ctx of [a, b]) await ctx.close();
    }

    await photos();

    // the 结清图: through a phone's share sheet; held, in WeChat; saved, on a computer; out of date once the plan changes
    {
      const sheet = (page: Page) => page.getByRole("dialog");
      const makePicture = async (page: Page) => {
        await button(page, "sendPicture").click();
        await sheet(page).locator(".split-picture img").waitFor({ timeout: 15_000 });
      };
      const a = await phone(390, 664, "zh");
      // a phone with a share sheet: what it is given is kept to look at, and it can be made to refuse once
      // (as a script of its own: a function from here would bring along a helper the page doesn't have)
      await a.addInitScript(`
        window.shared = [];
        Object.defineProperty(navigator, "canShare", { configurable: true, value: (d) => !!(d && d.files && d.files.length) });
        Object.defineProperty(navigator, "share", { configurable: true, value: async (d) => {
          const no = window.refuse;
          window.refuse = undefined;
          if (no) throw new DOMException("not sent", no);
          for (const f of d.files || []) {
            const head = [...new Uint8Array(await f.slice(0, 3).arrayBuffer())];
            window.shared.push({ name: f.name, type: f.type, size: f.size, bom: head.join() === "239,187,191", text: f.type === "text/csv" ? await f.text() : "" });
          }
        } });
      `);
      const pa = await open(a);
      await start(pa, "结清图", ["阿甲"]);
      await spend(pa, "30");
      await pa.getByRole("tab", { name: t("settle") }).click();
      ok((await pa.locator(".split-stale").count()) === 0, "no picture made yet: nothing is out of date");
      await makePicture(pa);
      const drawn = (await sheet(pa).locator(".split-picture img").evaluate((img) => [(img as HTMLImageElement).naturalWidth, (img as HTMLImageElement).naturalHeight])) as number[];
      await sheet(pa).getByRole("button", { name: t("pictureShare"), exact: true }).click();
      await pa.waitForFunction("window.shared.length === 1");
      const shared = (await pa.evaluate("window.shared")) as { name: string; type: string; size: number }[];
      ok(/^all-square-\d{4}-\d{2}-\d{2}\.png$/.test(shared[0].name) && shared[0].type === "image/png" && shared[0].size > 10_000 && drawn[0] === 1080, `a phone with a share sheet: 发给朋友 hands it one picture, a PNG 1080 wide (${drawn.join("x")}, ${shared[0].size} bytes)`);
      ok((await sheet(pa).getByText(t("pictureHoldToo")).count()) === 1 && (await sheet(pa).getByRole("button", { name: t("pictureSave"), exact: true }).count()) === 0, "and says it can be held to save it, with no button to save it as a file");
      await pa.evaluate("window.refuse = 'AbortError'");
      await sheet(pa).getByRole("button", { name: t("pictureShare"), exact: true }).click();
      await pa.waitForTimeout(300);
      ok((await sheet(pa).locator(".split-picture-hint.is-loud").count()) === 0, "the share sheet closed without sending: nothing more is said");
      await pa.evaluate("window.refuse = 'NotAllowedError'");
      await sheet(pa).getByRole("button", { name: t("pictureShare"), exact: true }).click();
      await sheet(pa).locator(".split-picture-hint.is-loud", { hasText: t("pictureHold") }).waitFor({ timeout: 5000 });
      ok((await sheet(pa).getByRole("button", { name: t("pictureShare"), exact: true }).count()) === 0 && (await sheet(pa).getByRole("button", { name: t("pictureSave"), exact: true }).count()) === 1, "the phone wouldn't share it: the sheet says to hold the picture, and offers to save it");
      await pa.keyboard.press("Escape");
      await closed(pa);

      // out of date: an expense recorded since; still so after the page is opened again; a new picture puts it right
      await pa.getByRole("tab", { name: t("expenses") }).click();
      await spend(pa, "12");
      await pa.getByRole("tab", { name: t("settle") }).click();
      await pa.locator(".split-stale", { hasText: t("pictureStale") }).waitFor({ timeout: 5000 });
      await pa.reload();
      await button(pa, "addExpense").waitFor();
      await pa.getByRole("tab", { name: t("settle") }).click();
      await pa.locator(".split-stale").waitFor({ timeout: 5000 });
      ok(((await pa.locator(".split-stale").textContent()) ?? "").includes(say("zh", "today", { time: "" }).trim()), "an expense recorded since: the settle tab says the picture is out of date, and when it was made; so it does when the page is opened again");
      await makePicture(pa);
      await pa.keyboard.press("Escape");
      await closed(pa);
      await pa.locator("button.split-row").first().click();
      await marking(pa).click();
      await closed(pa);
      await pa.waitForTimeout(500);
      ok((await pa.locator(".split-stale").count()) === 0 && (await pa.locator(".split-rows:not(.split-people) .split-row", { hasText: t("paid") }).count()) === 1, "a new picture: up to date; a transfer marked as paid since doesn't put it out of date");

      // 导出账目 through the same share sheet: the ledger as one CSV file
      await button(pa, "more").click();
      await pa.getByRole("button", { name: re(t("export")) }).click();
      await sheet(pa).getByRole("button", { name: t("exportShare"), exact: true }).click();
      // (the page was opened again since the picture was shared: what the share sheet was given starts afresh)
      await pa.waitForFunction(`window.shared.some((f) => f.type === "text/csv")`);
      // (its first three bytes are the byte-order mark; reading it as text takes them off)
      const csv = ((await pa.evaluate("window.shared")) as { name: string; type: string; bom: boolean; text: string }[]).find((f) => f.type === "text/csv")!;
      const csvLines = csv.text.split("\r\n");
      ok(/^all-square-\d{4}-\d{2}-\d{2}\.csv$/.test(csv.name) && csv.type === "text/csv" && csv.bom && csv.text.startsWith(`${t("csvWhen")},`) && csvLines.length === 6 && csvLines[4].startsWith(`,${t("csvTotal")},`), `导出账目 on a phone: one CSV file to the share sheet (${csv.name}): the headings, two expenses and the payment, the totals`);
      await pa.evaluate("window.refuse = 'NotAllowedError'");
      await sheet(pa).getByRole("button", { name: t("exportShare"), exact: true }).click();
      await sheet(pa).getByRole("button", { name: t("exportSave"), exact: true }).waitFor({ timeout: 5000 });
      ok((await sheet(pa).getByRole("button", { name: t("exportShare"), exact: true }).count()) === 0, "the phone wouldn't take it: the sheet offers to save it instead");
      await pa.keyboard.press("Escape");
      await closed(pa);
      await a.close();

      // WeChat's own browser: no share sheet; the picture is held to send it or save it
      const w = await phone(390, 664, "zh");
      await w.addInitScript(`
        const ua = navigator.userAgent;
        Object.defineProperty(Navigator.prototype, "userAgent", { configurable: true, get: () => ua + " MicroMessenger/8.0.47(0x18002f2c) NetType/WIFI Language/zh_CN" });
      `);
      const pw = await open(w);
      await start(pw, "微信", ["阿甲"]);
      await spend(pw, "30");
      await pw.getByRole("tab", { name: t("settle") }).click();
      await makePicture(pw);
      ok((await sheet(pw).locator(".split-picture-hint.is-loud", { hasText: t("pictureHold") }).count()) === 1 && (await sheet(pw).getByRole("button", { name: t("pictureShare"), exact: true }).count()) === 0 && (await sheet(pw).getByRole("button", { name: t("pictureSave"), exact: true }).count()) === 0, "in WeChat: hold the picture to send it or save it, said over the picture; no button to share it or to save it as a file (neither works there)");
      ok((await sheet(pw).getByRole("button", { name: re(t("copyAsText")) }).count()) === 1, "and the plan can still be copied as text");
      await pw.keyboard.press("Escape");
      await closed(pw);
      await button(pw, "more").click();
      await pw.getByRole("button", { name: re(t("export")) }).click();
      await sheet(pw).getByText(t("exportWeChat")).waitFor({ timeout: 5000 });
      ok((await sheet(pw).getByRole("button", { name: t("exportShare"), exact: true }).count()) === 0 && (await sheet(pw).getByRole("button", { name: t("exportSave"), exact: true }).count()) === 0, "导出账目 in WeChat: it says to open 两清 in the phone's browser and export there, with no button that can't work in WeChat");
      await w.close();

      // a computer: no share sheet and no long press; the picture is saved as a file
      const d = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "zh-CN", reducedMotion: "reduce", serviceWorkers: "block", acceptDownloads: true });
      await rooms(d);
      const pd = await open(d);
      await start(pd, "电脑", ["阿甲"]);
      await button(pd, "more").click();
      await pd.getByRole("button", { name: re(t("export")) }).click();
      await sheet(pd).getByText(t("exportEmpty")).waitFor({ timeout: 5000 });
      ok((await sheet(pd).getByRole("button", { name: t("exportSave"), exact: true }).count()) === 0, "导出账目 with nothing recorded: it says so, and there is nothing to save");
      await pd.keyboard.press("Escape");
      await closed(pd);
      await spend(pd, "30");
      await pd.getByRole("tab", { name: t("settle") }).click();
      await makePicture(pd);
      const saving = pd.waitForEvent("download");
      await sheet(pd).getByRole("button", { name: t("pictureSave"), exact: true }).click();
      const file = await saving;
      ok(/^all-square-\d{4}-\d{2}-\d{2}\.png$/.test(file.suggestedFilename()) && (await sheet(pd).locator(".split-picture-hint").count()) === 0, `a computer: 存图片 saves it as a file (${file.suggestedFilename()}), with nothing said about holding it`);
      await pd.keyboard.press("Escape");
      await closed(pd);
      await button(pd, "more").click();
      await pd.getByRole("button", { name: re(t("export")) }).click();
      const exporting = pd.waitForEvent("download");
      await sheet(pd).getByRole("button", { name: t("exportSave"), exact: true }).click();
      const csvFile = await exporting;
      const saved = readFileSync(await csvFile.path(), "utf8");
      ok(/^all-square-\d{4}-\d{2}-\d{2}\.csv$/.test(csvFile.suggestedFilename()) && saved.startsWith("\uFEFF") && saved.split("\r\n").length === 4, `导出账目 on a computer: saved as a file (${csvFile.suggestedFilename()}): the headings, the expense, the totals`);
      await d.close();
    }
  }

  // the three motions, with motion allowed
  {
    const ctx = await phone(390, 664, "zh", "no-preference");
    const page = await open(ctx);
    await start(page, "动效", ["阿甲"]);
    await button(page, "addExpense").click();
    await type(page, "80");
    // (the figure is hidden from screen readers and rolls; beside it, one line they hear: LedgerPage, Balance. What
    // it says is written down as it changes, by the page itself)
    await page.evaluate(`window.rolled = []; new MutationObserver(() => { const f = document.querySelector(".split-standing .split-figure")?.textContent; if (f && f !== window.rolled.at(-1)) window.rolled.push(f); }).observe(document.body, { subtree: true, childList: true, characterData: true }); 0`);
    await button(page, "done").click();
    await page.locator(".split-rows > .is-landing").waitFor({ timeout: 1000 });
    ok(true, "motion 1: a recorded expense lands in the list");
    await page.waitForTimeout(900);
    const rolled = (await page.evaluate("window.rolled")) as string[];
    ok(new Set(rolled).size > 2 && rolled.at(-1) === "$40.00", `motion 2: the figure rolls to its amount (${[...new Set(rolled)].slice(0, 4).join(" → ")} … ${rolled.at(-1)})`);
    const heard = await page.locator(".split-standing .ui-visually-hidden[role=status]").textContent();
    ok((await page.locator(".split-standing .split-figure").getAttribute("aria-hidden")) === "true" && heard === `${say("zh", "youGet")} $40.00`, `and a screen reader hears the amount once, not every step (${heard})`);
    await page.locator(".split-rows > .is-landing").waitFor({ state: "detached", timeout: 3000 });
    ok(true, "the landing mark comes off the row when the landing is over");
    await page.getByRole("tab", { name: t("settle") }).click();
    await page.locator("button.split-row").first().click();
    await marking(page).click();
    await page.locator(".split-square.is-stamping").waitFor({ timeout: 1500 });
    ok(true, "motion 3: the last transfer marked, the page is stamped 两清");
    await page.getByRole("tab", { name: t("expenses") }).click();
    await page.getByRole("tab", { name: t("settle") }).click();
    ok((await page.locator(".split-square").count()) === 1 && (await page.locator(".split-square.is-stamping").count()) === 0, "coming back to a ledger already square shows the seal without stamping it again");
    await ctx.close();
  }
}

// ---------- gate: stage two's gate, as far as phones on this machine can take it ----------
// Five phones on one ledger, recording at the same time, end up showing what the server holds, the
// same on all five. One with no signal records three, and they go up once each; one whose answers
// are lost on the way back sends again, and nothing counts twice. Two people changing one expense
// at once: all five show whichever the server took last. The one who paid and the one paid both
// mark the payment, with no signal: it is recorded once. (On real phones, and in WeChat: Steve.)
async function gate() {
  if (!local) {
    console.log("gate: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const people = ["阿甲", "阿乙", "阿丙", "阿丁"];
  const ctxs: BrowserContext[] = [];
  const pages: Page[] = [];
  // the one who starts it, signed in; four friends by the invitation, two of them signed in
  const first = await phone(390, 664, "zh");
  ctxs.push(first);
  const po = await open(first, true);
  await start(po, "五部手机", people);
  await po.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  const started = (await keptBy(po)).held[0];
  const id = started.server.id;
  const key = started.key;
  pages.push(po);
  for (const [i, name] of people.entries()) {
    const ctx = await phone(390, 664, "zh");
    if (i < 2) await signIn(ctx);
    ctxs.push(ctx);
    const page = await ctx.newPage();
    watch(page, true);
    await page.goto(`${base}/split/${id}#k=${key}`);
    await page.locator(".split-who").getByRole("button", { name: re(name) }).click();
    await button(page, "addExpense").waitFor();
    pages.push(page);
  }
  const ledgerOn = async (page: Page) => (await keptBy(page)).held.find((h) => h.server.id === id)!;
  ok((await Promise.all(pages.map(ledgerOn))).every((h) => h.server.members.length === 5), "five phones on one ledger: the one who started it, and four by the invitation (two signed in, two not)");

  // 阿乙's phone: the server takes what it sends, and the answer is lost on the way back, three times
  let lose = 3;
  await ctxs[2].route("**/split/api/ledgers/*/changes", async (route) => {
    if (lose <= 0) return route.fallback();
    lose--;
    await route.fetch();
    await route.abort("connectionreset");
  });
  // all five record at once, six each (phone p's j-th is p·10 + j dollars, so each is its own)
  const amountsOf = (p: number, n: number) => Array.from({ length: n }, (_, j) => (p + 1) * 10 + j + 1);
  await Promise.all(pages.map(async (page, p) => {
    for (const d of amountsOf(p, 6)) await spend(page, String(d));
  }));
  ok(lose === 0, "(阿乙's phone lost the answer to three of its sends)");
  // 阿丙's phone, with no signal, records three; two others record one more each meanwhile
  await ctxs[3].setOffline(true);
  await Promise.all([
    (async () => {
      for (const d of [37, 38, 39]) await spend(pages[3], String(d));
    })(),
    spend(pages[0], "17"),
    spend(pages[1], "27"),
  ]);
  ok((await ledgerOn(pages[3])).waiting.length === 3, "阿丙's phone, with no signal, recorded three: they wait on the phone");
  await ctxs[3].setOffline(false);

  /** Everyone has sent what they had, and holds the server's ledger as it is: the server's, then. */
  const settled = async () => {
    for (let tries = 0; tries < 80; tries++) {
      const server = await onServer(po, id, key);
      const all = await Promise.all(pages.map(ledgerOn));
      if (all.every((h) => h.waiting.length === 0 && h.seq === server.seq)) return server;
      await po.waitForTimeout(400);
    }
    return null;
  };
  let server = await settled();
  const recorded = [...pages.flatMap((_, p) => amountsOf(p, 6)), 37, 38, 39, 17, 27].map((d) => d * 100).sort((x, y) => x - y);
  const live = (entries: { gone?: number; kind?: string; amount?: number }[]) => entries.filter((e) => e.kind === "expense" && e.gone === undefined);
  const onIt = server ? live(server.ledger.entries as { gone?: number; kind?: string; amount?: number }[]).map((e) => e.amount!).sort((x, y) => x - y) : [];
  ok(!!server && JSON.stringify(onIt) === JSON.stringify(recorded), `everything recorded is on the server once: ${onIt.length} of ${recorded.length}, none twice, none missing`);
  const same = async () => {
    const all = await Promise.all(pages.map(ledgerOn));
    const theirs = JSON.stringify(server?.ledger.entries);
    return all.every((h) => JSON.stringify(h.server.entries) === theirs && h.lost.length === 0);
  };
  ok(await same(), "all five hold the server's ledger, entry for entry, and none says anything didn't stick");
  const rows = await Promise.all(pages.map(async (page) => (await page.locator(".split-row-amount").allTextContents()).sort().join(" ")));
  ok(rows.every((r) => r === rows[0]) && rows[0].split(" ").length === recorded.length, "and all five screens show the same rows");

  // two people change one expense at the same moment
  const change = async (page: Page, from: string, to: string) => {
    // (by its own amount: a row's 借入 / 借出 line can carry the same figure, U1)
    await page.locator("button.split-row").filter({ has: page.locator(".split-row-amount", { hasText: new RegExp(`^${from.replace(/[$.]/g, "\\$&")}$`) }) }).click();
    await page.locator(".split-keys").waitFor();
    // (an expense opened again shows its amount with its cents: "11.00")
    while (((await amountShown(page)) ?? "").replace(/[^0-9.]/g, "") !== "0") await page.locator(".split-key.is-back").click();
    await type(page, to);
    await button(page, "saveChanges").click();
    await page.locator(".split-keys").waitFor({ state: "hidden" });
  };
  await Promise.all([change(pages[0], "$11.00", "71"), change(pages[1], "$11.00", "72")]);
  server = await settled();
  const changed = server ? live(server.ledger.entries as { gone?: number; kind?: string; amount?: number }[]).filter((e) => e.amount === 7100 || e.amount === 7200) : [];
  ok(changed.length === 1 && (await same()), `two people change one expense at once: it is the one the server took last (${(changed[0]?.amount ?? 0) / 100}) on all five`);

  // the one who paid and the one paid both mark the payment as made, neither with a signal
  const settleTab = async (page: Page) => {
    await page.getByRole("tab", { name: t("settle") }).click();
    await page.locator(".split-row").first().waitFor();
  };
  for (const page of pages) await settleTab(page);
  const plans = await Promise.all(pages.map(async (page) => (await page.locator(".split-row").allTextContents()).length));
  ok(plans.every((n) => n === plans[0] && n > 0), `the plan to settle up has the same ${plans[0]} lines on all five`);
  // (the first line of the plan names its two people; the phones that are theirs mark it)
  const firstLine = (await pages[0].locator(".split-row").first().textContent()) ?? "";
  const names = ["我", ...people];
  const whose = names.map((n, i) => ({ n, i })).filter(({ n }) => firstLine.includes(n === "我" ? "你" : n)).map(({ i }) => i);
  const pair = whose.length === 2 ? whose : [0, 1];
  for (const i of pair) await ctxs[i].setOffline(true);
  for (const i of pair) {
    await pages[i].locator("button.split-row").first().click();
    await marking(pages[i]).click();
    await closed(pages[i]);
  }
  for (const i of pair) await ctxs[i].setOffline(false);
  server = await settled();
  const transfers = server ? (server.ledger.entries as { kind?: string; gone?: number }[]).filter((e) => e.kind === "transfer" && e.gone === undefined) : [];
  ok(transfers.length === 1 && (await same()), `the payment, marked on both its people's phones with no signal: recorded once (${transfers.length}), and all five show it so`);
  for (const ctx of ctxs) await ctx.close();
}

// ---------- friends: inviting friends on changle.ca, and their invitations ----------
async function friends() {
  /** The invitations waiting for an account, as the server keeps them. */
  const waitingFor = async (page: Page, account: string) =>
    ((await page.evaluate(`fetch("/split/api/me/invites", { headers: { authorization: "Bearer ${sessionOf(account)}" } }).then((r) => r.json())`)) as { invites: { ledger: string; name: string; member?: string; from: { id: string; name: string } }[] }).invites;
  const sheet = (page: Page) => page.locator("dialog[open]");
  /** a friend's face in the invitation: one button, their name and what it says */
  const friendly = (page: Page, name: string, said: "friendInvited" | "inviteShort" | "add") => sheet(page).locator(".split-friend-row").getByRole("button", { name: `${name} ${t(said)}`, exact: true });

  const ctx = await phone(390, 664, "zh");
  const steve = await signIn(ctx);
  // (a refusal on purpose, and the link changed further down, each leave the browser saying a request was refused)
  const page = await open(ctx, true);
  // starting one: a name typed, and two friends picked (one picked, taken back, and picked again)
  await button(page, "start").click();
  const starting = page.getByRole("dialog");
  await starting.locator("input").nth(0).fill("周五火锅");
  await nameMe(starting, "我");
  await starting.locator("#split-who-else").fill("阿甲");
  await starting.getByRole("button", { name: t("add"), exact: true }).click();
  const pills = starting.locator("fieldset", { hasText: t("pickFriends") }).getByRole("button");
  ok((await pills.allTextContents()).join(",") === CAST.map(([, name]) => name).join(","), `开一个账本: the friends on changle.ca to pick, every one (${(await pills.allTextContents()).join(",")})`);
  await starting.getByRole("button", { name: "阿美", exact: true, pressed: false }).click();
  await starting.getByRole("button", { name: "Mia", exact: true, pressed: false }).click();
  await starting.getByRole("button", { name: "Mia", exact: true, pressed: true }).click();
  const chips = () => starting.locator(".split-chips li:not(.split-party-me) .ui-roster-name").allTextContents();
  ok((await chips()).join(",") === "阿甲,阿美", `picked, a friend is one of the people; picked again, taken back (${(await chips()).join(",")})`);
  await starting.getByRole("button", { name: "Mia", exact: true, pressed: false }).click();
  await starting.getByText(t("pickedNote").split("\n")[0]).waitFor();
  await starting.getByRole("button", { name: t("startIt"), exact: true }).click();

  // it comes up with the invitation open: the two picked are invited as the server has the ledger, and told in the chat
  await friendly(page, "阿美", "friendInvited").waitFor({ timeout: 15_000 });
  await friendly(page, "Mia", "friendInvited").waitFor();
  const kept = await keptBy(page);
  const ledger = kept.held[0].server;
  const idOf = (name: string) => ledger.members.find((m) => m.name === name)?.id;
  const amy = friendOf(steve, "Amy");
  const mia = friendOf(steve, "Mia");
  const wang = friendOf(steve, "Wang");
  const toAmy = await waitingFor(page, amy);
  const toMia = await waitingFor(page, mia);
  ok(toAmy.length === 1 && toAmy[0].ledger === ledger.id && toAmy[0].member === idOf("阿美") && toMia[0]?.member === idOf("Mia") && toAmy[0].from.id === steve, "each friend picked has the invitation waiting in their account, for the person made for them");
  const told = chats.filter((c) => c.from === steve);
  ok(told.length === 2 && told.some((c) => c.to === amy) && told.some((c) => c.to === mia) && told.every((c) => c.body.includes("周五火锅")), `and each is told once in the site's chat (${told.length})`);

  // one invited from the sheet: someone who isn't in the ledger, so nobody in it is said for them
  await friendly(page, "小王", "inviteShort").click();
  await friendly(page, "小王", "friendInvited").waitFor();
  ok((await friendly(page, "小王", "friendInvited").isDisabled()) && (await waitingFor(page, wang))[0]?.member === undefined, "a friend's face tapped: invited (it says so, and can't be tapped again); nobody in the ledger is said for them");
  ok(chats.filter((c) => c.from === steve && c.to === wang).length === 1, "told in the chat too");
  // a friend who isn't one any more, as the server says
  await page.route("**/split/api/ledgers/*/invites", (route) => route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: "friends" }) }));
  await friendly(page, "Jason", "inviteShort").click();
  await sheet(page).getByText(t("friendNotFriend").replace("{who}", "Jason")).waitFor();
  ok((await friendly(page, "Jason", "inviteShort").isEnabled()) && !chats.some((c) => c.to === friendOf(steve, "Jason")), "not a friend any more: said under the faces, by name; it can be tried again, and nobody is told");
  await page.unroute("**/split/api/ledgers/*/invites");
  await page.keyboard.press("Escape");
  await closed(page);

  // the ledger's page: a face opens that person's statement, and from there the people; 邀请 the invitation, which still knows who was invited
  await page.locator(".split-seat").nth(1).click();
  await page.getByRole("dialog").getByRole("button", { name: t("personEdit"), exact: true }).click();
  await page.getByRole("dialog").getByText(t("addPerson")).waitFor();
  ok(true, "a face opens their statement, and from there the people");
  // and there a friend can be put in a ledger that is going already: one tap adds the person, and invites them as that person
  await sheet(page).getByText(t("friendsAddHead")).waitFor();
  await friendly(page, "Jason", "add").click();
  await friendly(page, "Jason", "friendInvited").waitFor();
  const roster = (await keptBy(page)).held[0].server.members;
  const jason = roster.filter((m) => m.name === "Jason");
  ok(jason.length === 1 && (await waitingFor(page, friendOf(steve, "Jason")))[0]?.member === jason[0].id, "among the people, a friend tapped is in the ledger, once, and invited as that person");
  ok((await friendly(page, "小王", "friendInvited").isDisabled()) && !roster.some((m) => m.name === "小王"), "one invited earlier is said to be, and isn't put in by the way");
  await page.keyboard.press("Escape");
  await closed(page);
  await page.locator(".split-seats").getByRole("button", { name: t("inviteShort"), exact: true }).click();
  await friendly(page, "小王", "friendInvited").waitFor();
  ok(true, "邀请 opens the invitation, and a friend invited earlier is still said to be");
  await page.keyboard.press("Escape");
  await closed(page);

  // 小王's phone: the invitation waits on the page of ledgers; joined, they say which one they are (nobody was said)
  const wangs = await phone(390, 664, "zh");
  await signIn(wangs, wang);
  const wp = await wangs.newPage();
  // (their phone is let go when the link changes, further down: the browser says a request was refused)
  watch(wp, true);
  await wp.goto(`${base}/split`);
  const card = wp.locator(".split-invitation", { hasText: "周五火锅" });
  await card.waitFor();
  ok((await card.textContent())?.includes(t("invitedBy").replace("{who}", "Check")), "the invitation says who sent it");
  ok((await wp.locator(".ui-empty").count()) === 0, "and with it on the page, the page isn't empty");
  await wp.waitForFunction(() => (document.querySelector(".split-invitation img") as HTMLImageElement | null)?.naturalWidth);
  const mains = await wp.locator(".ui-button-primary:visible").allTextContents();
  ok((await card.locator(".split-invitation-by .avatar").count()) === 1 && mains.length === 1 && mains[0].trim() === t("inviteJoin"), `it stands on the ledger's world, with the friend's face, and 加入 is the page's one main button (${mains.join(", ")})`);
  await card.getByRole("button", { name: t("inviteJoin"), exact: true }).click();
  await wp.locator(".split-who").waitFor();
  await wp.locator("#split-add-me").fill("小王");
  await wp.getByRole("button", { name: t("addMe"), exact: true }).click();
  await wp.locator(".split-seats").waitFor();
  await wp.waitForTimeout(1500);
  ok((await waitingFor(wp, wang)).length === 0 && (await myLedgers(wp)).ledgers.some((l) => l.id === ledger.id), "joined: the ledger is in 小王's account, and the invitation is used up");

  // Mia's phone: turned down
  const mias = await phone(390, 664, "zh");
  await signIn(mias, mia);
  const mp = await mias.newPage();
  watch(mp);
  await mp.goto(`${base}/split`);
  await mp.locator(".split-invitation").getByRole("button", { name: t("inviteNo").replace("{name}", "周五火锅"), exact: true }).click();
  await mp.locator(".split-invitation").waitFor({ state: "detached" });
  await mp.waitForTimeout(800);
  await mp.reload();
  await button(mp, "start").waitFor();
  await mp.waitForTimeout(1500);
  ok((await mp.locator(".split-invitation").count()) === 0 && (await waitingFor(mp, mia)).length === 0, "turned down: gone from the page, and from the account");

  // a phone with the link, signed out: the invitation sheet says signing in brings friends
  const link = `${base}/split/${ledger.id}#k=${kept.held[0].key}`;
  const guests = await phone(390, 664, "zh");
  const gp = await guests.newPage();
  watch(gp);
  await gp.goto(link);
  await gp.getByRole("button", { name: t("justLook"), exact: true }).click();
  await gp.locator(".split-seats").getByRole("button", { name: t("inviteShort"), exact: true }).click();
  await sheet(gp).getByText(t("friendsSignIn")).waitFor();
  ok((await sheet(gp).getByRole("button", { name: t("signIn"), exact: true }).count()) === 1 && (await sheet(gp).locator(".split-qr").count()) === 1, "signed out: a line saying signing in brings your friends, a way to, and the code and link as ever");
  await guests.close();

  // the owner changes the link: 阿美's invitation no longer opens the ledger, and says so
  await button(page, "more").click();
  await page.getByRole("button", { name: re(t("rekey")) }).click();
  await page.getByRole("dialog").getByRole("button", { name: t("rekeyYes"), exact: true }).click();
  await page.getByRole("dialog").getByText(t("rekeyDone")).waitFor({ timeout: 15_000 });
  await friendly(page, "小王", "inviteShort").waitFor();
  ok(true, "the link changed: the friends invited with the old one can be invited again");
  await page.keyboard.press("Escape");
  await closed(page);
  const amys = await phone(390, 664, "zh");
  await signIn(amys, amy);
  const ap = await amys.newPage();
  watch(ap, true);
  await ap.goto(`${base}/split`);
  await ap.locator(".split-invitation").getByRole("button", { name: t("inviteJoin"), exact: true }).click();
  await ap.locator(".split-invitation").getByText(t("inviteStale")).waitFor();
  await ap.waitForTimeout(800);
  ok((await ap.locator(".split-invitation").getByRole("button", { name: t("inviteJoin"), exact: true }).count()) === 0 && (await waitingFor(ap, amy)).length === 0, "阿美 opens hers: it says it no longer opens the ledger, and is gone from her account");

  // locked: nobody new, so no 邀请 (the faces still open the people)
  await button(page, "more").click();
  await page.getByRole("button", { name: re(t("lockIt")) }).click();
  await page.getByRole("button", { name: re(t("unlockIt")) }).waitFor();
  await page.keyboard.press("Escape");
  await closed(page);
  ok((await page.locator(".split-seats > .is-empty").count()) === 0 && (await page.locator(".split-seat").count()) > 1, "a locked ledger: the faces, and no 邀请");

  // an account with no friends on changle.ca: nothing to pick, and the invitation is the ticket alone
  const lone = await phone(390, 664, "zh");
  await signIn(lone, `lone${randomBytes(6).toString("hex")}`);
  const lp = await open(lone);
  await button(lp, "start").click();
  await lp.getByRole("dialog").locator("#split-who-else").waitFor();
  await lp.waitForTimeout(800);
  ok((await lp.getByRole("dialog").getByText(t("pickFriends")).count()) === 0, "no friends: nothing to pick while starting");
  await lp.keyboard.press("Escape");
  await closed(lp);
  await start(lp, "独自", ["阿甲"]).catch(() => undefined);
  await lp.locator(".split-seats").getByRole("button", { name: t("inviteShort"), exact: true }).click();
  await sheet(lp).locator(".split-ticket .split-qr svg").waitFor();
  await lp.waitForTimeout(800);
  ok((await sheet(lp).locator(".split-friends").count()) === 0 && (await sheet(lp).locator(".split-ticket").innerText()).includes("独自"), "and the invitation is the ticket alone: the ledger's name, and the code");
  for (const c of [ctx, wangs, mias, amys, lone]) await c.close();
}

// ---------- reading: a receipt read for its amount ----------
/** What an AI does is the members' (Steve, 2026-12-22): for anyone else a receipt's photo is kept, the amount is typed, and where the reading would be there is the way in. */
async function forMembers() {
  for (const [w, h, lang] of [[390, 664, "zh"], [320, 568, "en"]] as const) {
    const at = `${lang} ${w}x${h}`;
    const word = (k: Word) => W[k][lang];
    const press = (page: Page, k: Word) => page.getByRole("button", { name: word(k), exact: true });
    const a = await phone(w, h, lang);
    const account = anAccount("Free");
    await signIn(a, account);
    const pa = await a.newPage();
    watch(pa, true); // (the server's own "no" is said by the browser too)
    const asked: number[] = [];
    pa.on("response", (r) => {
      if (/\/files\/[^/]+\/(read|items)$/.test(new URL(r.url()).pathname)) asked.push(r.status());
    });
    const axe = async (name: string) => {
      const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
      ok(!found.length, `${at}: axe has nothing to say about ${name}${found.length ? ` (${found.slice(0, 3).join("; ")})` : ""}`);
    };
    const attach = (...texts: string[]) => pa.locator(".split-note-row input[type=file]").setInputFiles(texts.map((text, i) => ({ name: `receipt${i}.pdf`, mimeType: "application/pdf", buffer: aPdf(text) })));
    const line = pa.locator(".members-ai-line");
    const sheet = pa.getByRole("dialog");
    /** the way in: where it leads, beside the page, and a tap's height */
    const wayIn = async () => {
      const [href, target, box] = [await line.getAttribute("href"), await line.getAttribute("target"), await line.boundingBox()];
      return href === "/member" && target === "_blank" && !!box && box.height >= 44 && box.x >= 0 && box.x + box.width <= w;
    };
    await pa.goto(`${base}/split`);
    await press(pa, "start").click();
    await sheet.locator("input").nth(0).fill(lang === "zh" ? "小票" : "Receipts");
    await sheet.locator("#split-who-else").fill("Amy");
    await sheet.getByRole("button", { name: word("startIt"), exact: true }).click();
    await sheet.locator(".split-qr").waitFor({ timeout: 15_000 });
    await pa.keyboard.press("Escape");
    await closed(pa);
    await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made`);

    // one receipt, in 记一笔
    await press(pa, "addExpense").click();
    await pa.locator(".split-keys").waitFor();
    await attach("receipt:42.50 CAD Tim Hortons");
    await line.waitFor({ timeout: 15_000 });
    await pa.waitForTimeout(300);
    await pa.screenshot({ path: join(out, `members-add-${lang}-${w}x${h}.png`) });
    const scrolls = Number(await pa.evaluate("document.scrollingElement.scrollHeight - innerHeight"));
    ok((await line.innerText()).trim() === word("readMembers") && (await wayIn()) && !asked.length && (await pa.locator(".split-photo-button .split-thumb").count()) === 1 && (await pa.locator(".split-scan").count()) === 0,
      `${at}: a receipt's photo is kept, nobody asks to have it read, and the line says what a member has and leads to /member${scrolls > 0 ? ` (the page scrolls ${scrolls}px)` : ""}`);
    await axe("the line in 记一笔");
    await type(pa, "42.5");
    ok((await line.count()) === 0 && (await pa.locator(".split-add-amount output").textContent()) === "$42.5", `${at}: the amount is typed, and the line gives way`);

    // 按小票, with that photo
    await pa.getByRole("button", { name: re(word("sharedBy")) }).click();
    await sheet.getByRole("radio", { name: word("itemsTab"), exact: true }).click();
    await line.waitFor();
    await pa.waitForTimeout(300);
    await pa.screenshot({ path: join(out, `members-items-${lang}-${w}x${h}.png`) });
    ok((await line.innerText()).trim() === word("itemsMembers") && (await wayIn()) && (await sheet.getByRole("button", { name: word("itemsButton"), exact: true }).count()) === 0, `${at}: 按小票 says what it does, and that reading the lines is the members'`);
    await axe("按小票");
    await sheet.getByRole("radio", { name: word("evenly"), exact: true }).click();
    await sheet.getByRole("button", { name: word("ok"), exact: true }).click();
    await closed(pa);
    await press(pa, "done").click();
    await pa.locator(".split-keys").waitFor({ state: "hidden" });
    /** so many recorded, as the server has them */
    const recorded = (n: number) => pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].server.entries.length === ${n}`);
    await recorded(1);
    const kept = (await keptBy(pa)).held[0].server.entries as { amount: number; files?: string[] }[];
    ok(kept.length === 1 && kept[0].amount === 4250 && kept[0].files?.length === 1, `${at}: recorded, with its photo`);

    // several at once
    await press(pa, "addExpense").click();
    await pa.locator(".split-keys").waitFor();
    await attach("receipt:12.00 CAD Deli", "receipt:30.00 CAD Bakery");
    await sheet.getByRole("button", { name: word("severalApart").replace("{n}", "2"), exact: true }).click();
    const rows = pa.locator(".split-batch-row");
    await rows.nth(1).locator("input").waitFor({ timeout: 15_000 });
    await pa.waitForTimeout(300);
    await pa.screenshot({ path: join(out, `members-several-${lang}-${w}x${h}.png`) });
    ok((await pa.locator(".split-batch-lead").innerText()) === word("receiptsLeadType") && (await wayIn()) && (await rows.locator("strong").allInnerTexts()).every((x) => x === word("receiptsType")) && !asked.length, `${at}: 几张小票: each photo is there with an amount to type, and nothing was read`);
    await axe("几张小票");
    await rows.nth(0).locator("input").fill("12");
    await pa.getByRole("button", { name: word("receiptsSaveOne"), exact: true }).click();
    await rows.first().waitFor({ state: "detached" });
    await recorded(2);
    await pa.waitForTimeout(500);
    ok((await keptBy(pa)).held[0].server.entries.length === 2, `${at}: the one with an amount is recorded, the other is left out`);

    // a membership that ran out, with the page still thinking it runs: the server says so, and so does the line
    lapsed.add(account);
    await signTo(pa, account);
    await press(pa, "addExpense").click();
    await pa.locator(".split-keys").waitFor();
    await attach("receipt:8.00 CAD Cafe");
    await line.waitFor({ timeout: 15_000 });
    ok(asked.join() === "403" && (await pa.locator(".split-scan").count()) === 0, `${at}: the page thinks there is a membership and the server knows better: the scan stops, and the line says whose reading is`);
    await a.close();
  }
}

async function reading() {
  const a = await phone(390, 664, "zh");
  // (one read refused on purpose, further down, leaves the browser saying so)
  const pa = await open(a, true);
  await start(pa, "小票", ["阿甲"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made`);
  const asked: string[] = [];
  pa.on("request", (r) => {
    if (/\/files\/[^/]+\/read$/.test(new URL(r.url()).pathname)) asked.push(r.method());
  });
  const amount = () => pa.locator(".split-add-amount output").textContent();
  // (what the reading says; what each one's part comes to has a line of its own there)
  const line = pa.locator(".split-add-read:not(.split-add-sum)");
  const attach = (text: string) => pa.locator(".split-note-row input[type=file]").setInputFiles({ name: "receipt.pdf", mimeType: "application/pdf", buffer: aPdf(text) });
  const hint = pa.locator(".split-add-hint", { hasText: t("readHint") });
  /** 记一笔, from nothing: closed unsaved, it comes back with what was typed (T7), and 重新来 lets that go. */
  const anew = async (page: Page) => {
    await button(page, "addExpense").click();
    await page.locator(".split-keys").waitFor();
    const back = page.getByRole("button", { name: t("draftFresh"), exact: true });
    if (await back.count()) await back.click();
  };
  const another = () => anew(pa);

  // a new expense with nothing typed says a receipt can fill it in; the line opens the camera
  await another();
  await hint.filter({ hasText: t("readHint") }).waitFor();
  await pa.screenshot({ path: join(out, "read-hint-zh-390x664.png") });
  const box = await hint.boundingBox();
  ok(!!box && box.height >= 44, `a new expense says a receipt fills the amount in, on a block big enough to press (${Math.round(box?.height ?? 0)}px)`);
  let hold = true;
  let through = 0; // reads let past the hold, one each
  await a.route("**/split/api/ledgers/*/files/*/read", async (route) => {
    while (hold && through === 0) await new Promise((r) => setTimeout(r, 100));
    if (hold) through--;
    await route.fallback();
  });
  const [chooser] = await Promise.all([pa.waitForEvent("filechooser"), hint.click()]);
  await chooser.setFiles({ name: "receipt.pdf", mimeType: "application/pdf", buffer: aPdf("receipt:42.50 CAD Tim Hortons") });
  ok(true, "and pressing it opens the photo picker, as the camera button does");
  await line.filter({ hasText: t("readingReceipt") }).waitFor({ timeout: 15_000 });
  await pa.locator(".split-photo-button.is-scanning .split-thumb").waitFor({ timeout: 15_000 });
  await pa.screenshot({ path: join(out, "read-busy-zh-390x664.png") });
  ok(true, "while it is read, the line under the amount says Google is reading it");
  // (this phone asks for less motion: the scan's corners only, round the amount as it is)
  const quiet = await pa.evaluate(() => {
    const scan = document.querySelector(".split-add-amount.is-scanning > .split-scan");
    const roll = document.querySelector(".split-scan-digit > :last-child");
    if (!scan || !roll) return null;
    return {
      corners: getComputedStyle(scan, "::before").backgroundImage.split("linear-gradient").length - 1,
      sweep: getComputedStyle(scan, "::after").display,
      thumb: getComputedStyle(document.querySelector(".split-photo-button")!, "::after").display,
      roll: getComputedStyle(roll).animationName,
      shown: getComputedStyle(document.querySelector(".split-add-amount > output")!).opacity,
    };
  });
  ok(!!quiet && quiet.corners === 8 && quiet.sweep === "none" && quiet.thumb === "none" && quiet.roll === "none" && quiet.shown === "1", `with less motion asked for, the scan is its corners round the amount as it is: nothing sweeps or rolls (${JSON.stringify(quiet)})`);
  hold = false;
  const extras = pa.locator(".split-add-extras");
  await extras.filter({ hasText: "Tim Hortons" }).waitFor({ timeout: 15_000 });
  await pa.screenshot({ path: join(out, "read-done-zh-390x664.png") });
  ok((await amount()) === "$42.50" && (await extras.textContent())?.startsWith("从小票读的：Tim Hortons") && (await noteOf(pa)) === "" && asked.length === 1, `read: the amount ($42.50), and the line says the business it read (the note stays the person's own) (${await extras.textContent()}, asked ${asked.length} time)`);
  await pa.keyboard.press("Backspace");
  ok((await line.count()) === 0 && (await amount()) !== "$42.50", `the amount changed: it is the person's now, and the line goes (${await amount()})`);
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });

  // an amount typed first: nothing is read
  await another();
  await hint.waitFor();
  await type(pa, "9");
  ok((await hint.count()) === 0, "a key pressed: the hint gives way to the amount");
  await attach("receipt:42.50 CAD Tim Hortons");
  await pa.locator(".split-photo-button img, .split-photo-button .split-thumb").first().waitFor({ timeout: 15_000 });
  await pa.waitForTimeout(800);
  ok(asked.length === 1 && (await amount()) === "$9", "with an amount typed first, the receipt isn't read: what was typed stands");
  await pa.locator(".split-key.is-back").click();
  await pa.waitForTimeout(300);
  ok(!(await amount())?.match(/[1-9]/) && (await hint.count()) === 0, "a receipt already there, the amount taken back to nothing: no hint");
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });

  // an expense being changed (no photo), its amount taken back to nothing: no hint either
  await another();
  await type(pa, "3");
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await pa.locator("button.split-row").first().click();
  await pa.locator(".split-keys").waitFor();
  for (let i = 0; i < 6; i++) await pa.locator(".split-key.is-back").click();
  await pa.waitForTimeout(300);
  ok(!(await amount())?.match(/[1-9]/) && (await hint.count()) === 0, "an expense being changed, its amount taken back to nothing: no hint");
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });

  // an amount typed while it is being read: what was typed stands, and nothing of the reading goes in
  await another();
  hold = true;
  await attach("receipt:42.50 CAD Tim Hortons");
  await line.filter({ hasText: t("readingReceipt") }).waitFor({ timeout: 15_000 });
  // (there, and being read: typed while it is still going, it wouldn't be read at all)
  await pa.locator(".split-photo-button:not(.is-sending) .split-thumb").waitFor({ timeout: 15_000 });
  await type(pa, "8");
  const answered = pa.waitForResponse((r) => /\/files\/[^/]+\/read$/.test(new URL(r.url()).pathname));
  hold = false;
  await answered;
  await pa.waitForTimeout(400);
  const note = await noteOf(pa);
  ok((await amount()) === "$8" && !note && (await line.count()) === 0, `typed while it was being read: what was typed stands, the note stays empty, the line goes (${await amount()} ${JSON.stringify(note)})`);
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });

  // nothing on it to read: said, until a key is pressed
  await another();
  await attach("receipt:none");
  await line.filter({ hasText: t("readNothing") }).waitFor({ timeout: 15_000 });
  ok((await amount()) === "$0" || !(await amount())?.match(/[1-9]/), "nothing read: the amount stays empty, and the line says to type it");
  await type(pa, "5");
  ok((await line.count()) === 0, "a key pressed: the line goes");
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });

  // nothing read off one: the next photo is read
  await another();
  await attach("receipt:none");
  await line.filter({ hasText: t("readNothing") }).waitFor({ timeout: 15_000 });
  await attach("receipt:7.25 CAD Second Cup");
  await extras.filter({ hasText: "Second Cup" }).waitFor({ timeout: 15_000 });
  ok((await amount()) === "$7.25", `nothing read off the first: the next photo is read (${await amount()})`);
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });

  // paid in another currency: the currency is the receipt's, at a rate, and the rate's line is said instead
  await another();
  await attach("receipt:3200 JPY Ichiran Ramen");
  await pa.locator(".split-add-comes").waitFor({ timeout: 15_000 });
  ok((await amount()) === "JP¥3,200" && (await pa.locator(".split-currency").textContent())?.includes("日元") && (await line.count()) === 0, `in yen: the currency changes to the receipt's, the rate's line is said, not the receipt's (${await amount()})`);
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });

  // a receipt with a tip, tax and a day in it: kept with the expense, said under the amount, beside
  // 记好了 and on its row, put right in the sheet with the day, the tip and the tax; summed up at the foot of 结清
  const today = localDay(Date.now());
  const ago = (days: number) => localDay(Date.now() - days * 86_400_000);
  const dayButton = detailsLine(pa);
  await another();
  ok((await dayButton.innerText()).includes(t("dayToday")), `a new expense is spent today (${await dayButton.innerText()})`);
  await attach(`receipt:123.00 CAD Joe's Diner tip=18.00 tax=5.25 date=${ago(5)}`);
  await extras.filter({ hasText: "Joe's Diner" }).waitFor({ timeout: 15_000 });
  ok((await amount()) === "$123.00" && (await extras.textContent())?.includes("从小票读的：Joe's Diner · 含小费 $18.00 · 税 $5.25"), `a receipt with a tip and tax: the amount, and the line says what of it was tip and tax (${await extras.textContent()})`);
  ok((await dayButton.innerText()).includes(dayLabel(ago(5), today, "zh")), `and beside 记好了, the day on the receipt (${await dayButton.innerText()})`);
  await pa.screenshot({ path: join(out, "read-extras-zh-390x664.png") });
  await extras.click();
  const fields = pa.locator("dialog[open] .split-extras input");
  const dayField = pa.locator('dialog[open] input[type="date"]');
  await fields.first().waitFor();
  ok((await fields.nth(0).inputValue()) === "18.00" && (await fields.nth(1).inputValue()) === "5.25" && (await dayField.inputValue()) === ago(5), "pressing it opens the sheet with the day, the tip and the tax, to put right");
  ok((await dayField.getAttribute("max")) === today, "no day after today can be picked");
  await pa.screenshot({ path: join(out, "read-extras-sheet-zh-390x664.png") });
  await fields.nth(0).fill("200");
  await pa.locator("dialog[open] .split-extras .split-note").waitFor();
  ok(true, "a tip that with the tax comes to more than the expense: the sheet says it won't be kept");
  await pa.screenshot({ path: join(out, "read-extras-over-zh-390x664.png") });
  await fields.nth(0).fill("20,5");
  ok((await fields.nth(0).inputValue()) === "20.5" && (await pa.locator("dialog[open] .split-extras .split-note").count()) === 0, "put right (a comma typed is a dot): nothing said");
  await dayField.fill(ago(6));
  await pa.keyboard.press("Escape");
  await closed(pa);
  ok((await extras.textContent())?.includes("含小费 $20.50 · 税 $5.25"), `back on the expense, the line says the tip as put right (${await extras.textContent()})`);
  ok((await dayButton.innerText()).includes(dayLabel(ago(6), today, "zh")), `and the day picked (${await dayButton.innerText()})`);
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await pa.locator(".split-row-extras", { hasText: "小费 $20.50 · 税 $5.25" }).waitFor();
  ok(true, "its row says the tip and tax");
  const dayOf = (note: string) => pa.locator(".split-day", { has: pa.locator(".split-row", { hasText: note }) }).locator(".split-day-head").innerText();
  ok((await dayOf("Joe's Diner")) === dayLabel(ago(6), today, "zh", true) && (await dayOf(t("noNote"))) === dayLabel(today, today, "zh", true), `and it is under its own day, the one recorded today under 今天 (${await dayOf("Joe's Diner")}, ${await dayOf(t("noNote"))})`);
  await pa.screenshot({ path: join(out, "read-extras-row-zh-390x664.png") });
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0`);
  const onServer = (await keptBy(pa)).held[0].server.entries as { note?: string; tip?: number; tax?: number; date?: string }[];
  const joes = onServer.find((e) => (e as { merchant?: string }).merchant === "Joe's Diner");
  ok(joes?.tip === 2050 && joes?.tax === 525 && joes?.date === ago(6), `the server keeps them, and the day (${joes?.tip}, ${joes?.tax}, ${joes?.date})`);
  await pa.locator(".split-row", { hasText: "Joe's Diner" }).click();
  await pa.locator(".split-keys").waitFor();
  ok((await extras.textContent())?.includes("含小费 $20.50 · 税 $5.25") && !(await extras.textContent())?.includes("从小票"), "opened again, the line says the tip and tax it keeps");
  for (let i = 0; i < 6; i++) await pa.locator(".split-key.is-back").click();
  await type(pa, "10");
  ok(!(await extras.isVisible()) && (await detailsLine(pa).innerText()).includes("Joe's Diner"), "the amount typed down below them: the line under it isn't seen (they wouldn't be kept), the business stays on the 详情 line");
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });

  // a day picked first stays when a receipt with another day is read
  await another();
  await dayButton.click();
  await dayField.waitFor();
  await dayField.fill(ago(3));
  await pa.keyboard.press("Escape");
  await closed(pa);
  await attach(`receipt:9.00 CAD Kiosk date=${ago(8)}`);
  await extras.or(pa.locator(".split-add-read")).first().waitFor({ timeout: 15_000 });
  await pa.waitForFunction(`!document.querySelector(".split-add-read")?.textContent?.includes(${JSON.stringify(t("readingReceipt"))})`);
  ok((await amount()) === "$9.00" && (await dayButton.innerText()).includes(dayLabel(ago(3), today, "zh")), `a day picked by hand stays when a receipt with another day is read (${await dayButton.innerText()})`);
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });

  // no receipt: a tip typed in the same sheet, from the button beside 记好了
  await another();
  await type(pa, "50");
  await dayButton.click();
  await moreIn(pa);
  await fields.first().waitFor();
  await fields.nth(0).fill("5");
  await pa.keyboard.press("Escape");
  await closed(pa);
  ok((await extras.textContent())?.includes("含小费 $5.00"), `no receipt: a tip typed in the sheet, said under the amount (${await extras.textContent()})`);
  await pa.screenshot({ path: join(out, "read-tip-typed-zh-390x664.png") });
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await pa.locator(".split-row-extras", { hasText: "小费 $5.00" }).waitFor();
  ok(true, "and on its row");

  await pa.getByRole("tab", { name: t("settle") }).click();
  const summary = pa.locator(".split-summary");
  await summary.waitFor();
  const summed = async (k: Word) => (await summary.locator("div", { has: pa.locator("dt", { hasText: new RegExp(`^${t(k)}$`) }) }).locator("dd").innerText()).replace(/\s+/g, " ");
  const got = [await summed("summarySpent"), await summed("summaryTips"), await summed("summaryTax"), await summed("summaryPaidMost"), await summed("summarySpentMost")];
  ok(JSON.stringify(got) === JSON.stringify(["$176.00 3 笔", "$25.50 2 笔里的", "$5.25 1 笔里的", "你 $176.00", "一样多 每人 $88.00"]), `结清 ends with the summary: spent, tips, tax, who paid the most, whose share came to the most (both: 一样多) (${got.join(" | ")})`);
  await summary.scrollIntoViewIfNeeded();
  await pa.screenshot({ path: join(out, "read-summary-zh-390x664.png") });
  await pa.getByRole("tab", { name: t("expenses") }).click();

  // where it was bought and how it was paid (Steve, 2026-11-18): the business named under the amount;
  // all three in the details sheet, where one typed before is never replaced; kept by the server; the
  // row says the business when there is no note; emptied in the sheet, taken off
  const lines3 = pa.locator("dialog[open] .split-more-lines > .split-field input");
  await another();
  await dayButton.click();
  ok(!(await lines3.first().isVisible()) && (await pa.locator("dialog[open] .split-more").innerText()).includes(t("moreDetailsHint")), "the shop, the tip, the tax and 退款 are folded away behind 更多 while there is none of it");
  await moreIn(pa);
  await lines3.first().waitFor();
  ok((await pa.locator("dialog[open] h2").first().innerText()) === t("details") && (await lines3.count()) === 3 && (await noteInSheet(pa).count()) === 1, `the sheet the 详情 line opens is the expense's details: the note first, a name, a place and what paid, with the day and the tip and tax (${await pa.locator("dialog[open] h2").first().innerText()})`);
  await lines3.nth(2).fill("Visa");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await attach("receipt:20.00 CAD McDonald's place=Aldergrove,_BC paid=Mastercard tax=1.38");
  await extras.filter({ hasText: "McDonald's" }).waitFor({ timeout: 15_000 });
  ok((await extras.textContent())?.startsWith("从小票读的：McDonald's · 含税 $1.38"), `read: the line names the business before the tax (${await extras.textContent()})`);
  await extras.click();
  await lines3.first().waitFor();
  const shown3 = [await lines3.nth(0).inputValue(), await lines3.nth(1).inputValue(), await lines3.nth(2).inputValue()];
  ok(JSON.stringify(shown3) === JSON.stringify(["McDonald's", "Aldergrove, BC", "Visa"]), `the sheet has the business and the place read off it, and what paid as typed before it was read (${shown3.join(" / ")})`);
  await pa.screenshot({ path: join(out, "read-details-zh-390x664.png") });
  await lines3.nth(2).fill("Mastercard");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  const mcd = pa.locator(".split-row", { hasText: "McDonald's" });
  await mcd.waitFor();
  ok(!(await mcd.locator("strong").first().getAttribute("class"))?.includes("is-quiet"), "its row says the business, there being no note");
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0`);
  const kept3 = ((await keptBy(pa)).held[0].server.entries as { merchant?: string; place?: string; payment?: string }[]).find((e) => e.merchant === "McDonald's");
  ok(kept3?.place === "Aldergrove, BC" && kept3?.payment === "Mastercard", `the server keeps all three (${JSON.stringify(kept3 && [kept3.merchant, kept3.place, kept3.payment])})`);
  await mcd.click();
  await pa.locator(".split-keys").waitFor();
  await dayButton.click();
  await lines3.first().waitFor();
  await lines3.nth(1).fill("");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await button(pa, "saveChanges").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0`);
  const after3 = ((await keptBy(pa)).held[0].server.entries as { merchant?: string; place?: string; payment?: string }[]).find((e) => e.merchant === "McDonald's");
  ok(after3 && after3.place === undefined && after3.payment === "Mastercard", `opened again and its place emptied: the place is taken off, the rest stays (${JSON.stringify(after3 && [after3.merchant, after3.place, after3.payment])})`);

  // several receipts at once, an expense each (Steve, 2026-11-18): chosen together from the button
  // beside 记一笔; each goes, is read and scans while it is; each row says what was read and its
  // amount, to put right or type; one cleared is left out; one button records the rest, each with its photo
  const receiptsButton = pa.locator(".split-receipts-button");
  ok((await receiptsButton.innerText()).includes(t("wayReceipt")), "beside 记一笔, a button for receipts");
  hold = true;
  const [many] = await Promise.all([pa.waitForEvent("filechooser"), receiptsButton.click()]);
  await many.setFiles([
    { name: "a.pdf", mimeType: "application/pdf", buffer: aPdf(`receipt:20.00 CAD McDonald's place=Aldergrove,_BC paid=Mastercard date=${ago(2)}`) },
    { name: "b.pdf", mimeType: "application/pdf", buffer: aPdf(`receipt:8.50 CAD Tim Hortons date=${ago(1)}`) },
    { name: "c.pdf", mimeType: "application/pdf", buffer: aPdf("receipt:10.00 USD Starbucks") },
    { name: "d.pdf", mimeType: "application/pdf", buffer: aPdf("receipt:15.00 CAD Kiosk") },
    { name: "e.pdf", mimeType: "application/pdf", buffer: aPdf("receipt:none") },
    { name: "f.pdf", mimeType: "application/pdf", buffer: aPdf(`receipt:20.00 CAD McDonald's place=Aldergrove,_BC paid=Mastercard date=${ago(2)}`) },
  ]);
  const batch = pa.locator(".split-batch-row");
  const record4 = pa.locator(".split-batch .split-dock button");
  await batch.nth(5).waitFor();
  await pa.locator(".split-batch-thumb.is-scanning").first().waitFor();
  ok((await batch.count()) === 6 && (await record4.isDisabled()) && (await record4.innerText()) === t("receiptsReading"), "a row for each, scanning while it goes and is read; nothing to record yet, the button says so");
  await pa.screenshot({ path: join(out, "receipts-busy-zh-390x664.png") });
  through = 1;
  await pa.waitForFunction(`document.querySelectorAll(".split-batch-thumb.is-scanning").length === 5`, null, { timeout: 30_000 });
  ok((await record4.isDisabled()) && (await record4.innerText()) === t("receiptsReading"), "one read, the rest still going: nothing can be recorded until all are read");
  hold = false;
  await pa.waitForFunction(`!document.querySelector(".split-batch-thumb.is-scanning")`, null, { timeout: 30_000 });
  const said4 = async (n: number) => (await batch.nth(n).locator(".split-batch-what").innerText()).replace(/\s+/g, " ");
  const amount4 = (n: number) => batch.nth(n).locator("input");
  const rows4 = [await said4(0), await said4(1), await said4(2), await said4(3), await said4(4), await said4(5)];
  const amounts4 = [await amount4(0).inputValue(), await amount4(1).inputValue(), await amount4(2).inputValue(), await amount4(3).inputValue(), await amount4(4).inputValue(), await amount4(5).inputValue()];
  ok(
    rows4[0].includes("McDonald's") && rows4[0].includes(dayLabel(ago(2), today, "zh")) && rows4[0].includes("Aldergrove, BC") && rows4[1].includes("Tim Hortons") && rows4[2].includes("Starbucks") && rows4[3].includes("Kiosk") && rows4[4] === t("receiptsNone") && JSON.stringify(amounts4) === JSON.stringify(["20.00", "8.50", "10.00", "15.00", "", ""]),
    `each row: the business, its day and place, and the amount read; the one not read asks for its amount (${rows4.join(" | ")}; ${amounts4.join(", ")})`,
  );
  ok(rows4[5].includes("McDonald's") && rows4[5].includes("和第 1 张合成一笔") && amounts4[5] === "", `the same receipt twice: one bill, the second taken into the first, its row saying so (${rows4[5]}; ${JSON.stringify(amounts4[5])})`);
  await pa.screenshot({ path: join(out, "receipts-read-zh-390x664.png") });
  await amount4(4).fill("12");
  await amount4(3).fill("");
  ok((await record4.innerText()) === "记上 4 笔" && !(await record4.isDisabled()), `one typed, one cleared: four to record (${await record4.innerText()})`);
  const dropped4: string[] = [];
  pa.on("request", (r) => {
    if (r.method() === "DELETE" && /\/files\/[^/]+$/.test(new URL(r.url()).pathname)) dropped4.push(r.url());
  });
  await record4.click();
  await pa.locator(".split-batch").waitFor({ state: "detached" });
  await pa.waitForTimeout(600);
  ok(dropped4.length === 1, `the photo of the one cleared goes from the server again; the four recorded stay, the McDonald's twice on its one expense (${dropped4.length} taken off)`);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0`);
  type Kept4 = { amount: number; note: string; payer: string; merchant?: string; place?: string; payment?: string; date?: string; files?: string[]; split?: { how: string }; paidIn?: { currency: string; amount: number } };
  const all4 = (await keptBy(pa)).held[0].server.entries as Kept4[];
  const mine4 = all4.slice(-4);
  ok(
    mine4.map((e) => `${e.amount} ${e.merchant ?? "-"} ${e.date ?? "-"} ${e.files?.length ?? 0}`).join(" | ") === `2000 McDonald's ${ago(2)} 2 | 850 Tim Hortons ${ago(1)} 1 | ${Math.round(1000 * RATES.CAD)} Starbucks ${today} 1 | 1200 - ${today} 1` &&
      mine4[2].paidIn?.currency === "USD" &&
      mine4[2].paidIn?.amount === 1000 &&
      mine4[0].place === "Aldergrove, BC" &&
      mine4[0].payment === "Mastercard" &&
      mine4.every((e) => e.split?.how === "equal") &&
      !all4.some((e) => e.merchant === "Kiosk"),
    `recorded in the order chosen, each with its photo, what was read and the day (today, for the one typed); the one in US dollars converted at today's rate; the cleared one left out (${mine4.map((e) => `${e.amount} ${e.merchant ?? "-"} ${e.date ?? "-"} ${e.files?.length ?? 0}`).join(" | ")})`,
  );
  await pa.locator(".split-row", { hasText: "Tim Hortons" }).waitFor();
  ok(true, "and they are in the ledger's list");
  await pa.screenshot({ path: join(out, "receipts-done-zh-390x664.png") });

  // the same receipt read in 记一笔 once it is recorded (Steve, 2026-11-19: 提示是不是有重复的 receipt):
  // said in place of the line under the amount, the amount still filled in; typed over, it goes
  await another();
  await pa.locator(".split-keys").waitFor();
  await attach(`receipt:20.00 CAD McDonald's place=Aldergrove,_BC paid=Mastercard date=${ago(2)}`);
  const twinLine = pa.locator(".split-add-read.is-twin");
  await twinLine.waitFor({ timeout: 15_000 });
  ok((await twinLine.innerText()) === `像是记过了：${dayLabel(ago(2), today, "zh")} McDonald's $20.00` && (await amount()) === "$20.00", `a receipt read that looks like one recorded: said where the line was, the amount still filled in (${await twinLine.innerText()})`);
  await pa.screenshot({ path: join(out, "read-twin-zh-390x664.png") });
  await pa.keyboard.press("Backspace");
  ok((await twinLine.count()) === 0 && (await amount()) === "$20.0", `the amount changed: it is the person's, and nothing is said (${await amount()})`);
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });

  // several photos chosen at once in 记一笔 (Steve, 2026-11-19: 加入了三个 receipt，只显示了一个): asked
  // first whether they are an expense each (几张小票 in its place) or all this one's
  const two = [
    { name: "s1.pdf", mimeType: "application/pdf", buffer: aPdf("receipt:7.00 CAD Subway") },
    { name: "s2.pdf", mimeType: "application/pdf", buffer: aPdf("receipt:9.00 CAD Wendy's") },
  ];
  const ask = pa.getByRole("dialog");
  await another();
  await pa.locator(".split-keys").waitFor();
  await pa.locator(".split-note-row input[type=file]").setInputFiles(two);
  await ask.getByRole("button", { name: "分开记 2 笔", exact: true }).waitFor();
  ok((await ask.locator("h2").first().innerText()) === "2 张照片" && (await pa.locator(".split-photo-button .split-thumb").count()) === 0, "two photos chosen at once for a new expense: asked first, nothing sent yet");
  await pa.screenshot({ path: join(out, "several-ask-zh-390x664.png") });
  await ask.getByRole("button", { name: "分开记 2 笔", exact: true }).click();
  await batch.nth(1).waitFor();
  await pa.waitForFunction(`!document.querySelector(".split-batch-thumb.is-scanning")`, null, { timeout: 30_000 });
  ok((await batch.count()) === 2 && (await said4(0)).includes("Subway") && (await said4(1)).includes("Wendy's") && (await record4.innerText()) === "记上 2 笔", "分开记: 几张小票 in its place, a row each, each read");
  await pa.goBack();
  await pa.locator(".split-batch").waitFor({ state: "detached" });
  await pa.waitForTimeout(300);
  ok((await pa.locator(".split-receipts-button").count()) === 1 && (await pa.locator(".split-keys").count()) === 0, "the phone's back closes it: back on the ledger's list, not on 记一笔");
  await another();
  await pa.locator(".split-keys").waitFor();
  await pa.locator(".split-note-row input[type=file]").setInputFiles(two);
  await ask.getByRole("button", { name: t("severalOne"), exact: true }).click();
  await closed(pa);
  await extras.filter({ hasText: "Subway" }).waitFor({ timeout: 15_000 });
  await pa.locator(".split-photo-button:not(.is-sending) .split-photo-count").waitFor({ timeout: 15_000 });
  ok((await amount()) === "$7.00" && (await pa.locator(".split-photo-count").innerText()) === "2", "都放在这一笔: both photos on the one expense; two bills, so the first read for its amount");
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });

  // an itemized receipt and the card slip that adds the tip are one bill (Steve, 2026-11-21: Deer Garden,
  // "supposed to be 1 bill based on the time, amount, name of the place"): in 记一笔 as this one's photos,
  // both read and put together; in 几张小票, the first row takes the second in
  const bill = [
    { name: "r.pdf", mimeType: "application/pdf", buffer: aPdf("receipt:40.45 CAD Deer Garden tax=1.93 date=2026-10-15 time=21:01 place=Vancouver,_BC") },
    { name: "t.pdf", mimeType: "application/pdf", buffer: aPdf("receipt:45.30 CAD DEER GARDEN SIGNATURE tip=4.85 date=2026-10-15 time=21:04 paid=Debit") },
  ];
  await another();
  await pa.locator(".split-keys").waitFor();
  await pa.locator(".split-note-row input[type=file]").setInputFiles(bill);
  await ask.getByRole("button", { name: t("severalOne"), exact: true }).click();
  await closed(pa);
  await extras.filter({ hasText: "Deer Garden" }).waitFor({ timeout: 15_000 });
  const billLine = await extras.innerText();
  const billDetails = await detailsLine(pa).innerText();
  ok(
    (await amount()) === "$45.30" && billLine.includes("小费 $4.85") && billLine.includes("税 $1.93") && billDetails.includes("Deer Garden") && billDetails.includes("Debit") && !billDetails.includes("Signature"),
    `都放在这一笔, a receipt and its card slip: both read and put together, the total with the tip, the tax, the shorter name, how it was paid (${await amount()}; ${billLine}; ${billDetails})`,
  );
  await pa.screenshot({ path: join(out, "bill-one-zh-390x664.png") });
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  const [chooser5] = await Promise.all([pa.waitForEvent("filechooser"), pa.locator(".split-receipts-button").click()]);
  await chooser5.setFiles(bill);
  await batch.nth(1).waitFor();
  await pa.waitForFunction(`!document.querySelector(".split-batch-thumb.is-scanning")`, null, { timeout: 30_000 });
  const billRows = [await said4(0), await said4(1)];
  ok(
    billRows[0].includes("Deer Garden") && billRows[0].includes("小费 $4.85") && (await amount4(0).inputValue()) === "45.30" && billRows[1].includes("和第 1 张合成一笔") && (await amount4(1).inputValue()) === "" && (await record4.innerText()) === t("receiptsSaveOne"),
    `几张小票: the slip taken into its receipt's row, the total with the tip; its own row says so (${billRows.join(" / ")})`,
  );
  await pa.screenshot({ path: join(out, "bill-rows-zh-390x664.png") });
  await record4.click();
  await pa.locator(".split-batch").waitFor({ state: "detached" });
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0`);
  const deer = ((await keptBy(pa)).held[0].server.entries as (Kept4 & { tip?: number; tax?: number })[]).at(-1);
  ok(
    deer?.amount === 4530 && deer.tip === 485 && deer.tax === 193 && deer.merchant === "Deer Garden" && deer.payment === "Debit" && deer.place === "Vancouver, BC" && deer.date === "2026-10-15" && deer.files?.length === 2,
    `recorded as one bill: $45.30 with its tip and tax, the name, how and where it was paid, both photos (${JSON.stringify(deer && { ...deer, files: deer.files?.length })})`,
  );

  // reading not to be had (no key, the month spent): nothing said, and not asked again on this page
  await a.unroute("**/split/api/ledgers/*/files/*/read");
  await a.route("**/split/api/ledgers/*/files/*/read", (route) => route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ error: "off" }) }));
  const before = asked.length;
  const hinted: boolean[] = [];
  for (const mark of ["receipt:12.00 CAD A", "receipt:13.00 CAD B"]) {
    await another();
    await pa.locator(".split-keys").waitFor();
    await pa.waitForTimeout(300);
    hinted.push((await hint.count()) > 0);
    await attach(mark);
    await pa.locator(".split-photo-button .split-thumb, .split-photo-button img").first().waitFor({ timeout: 15_000 });
    await pa.waitForTimeout(800);
    ok((await line.count()) === 0 && !(await amount())?.match(/[1-9]/), `no reading to be had: nothing said, nothing filled in (${mark.slice(-1)})`);
    await button(pa, "close").first().click();
    await pa.locator(".split-keys").waitFor({ state: "hidden" });
  }
  ok(asked.length === before + 1, `and asked once on this page, not again (${asked.length - before})`);
  ok(hinted[0] && !hinted[1], "and once it isn't to be had, a new expense no longer says a receipt fills it in");
  await a.close();

  // The scan, on a phone with its motion (Steve, 2026-11-18: 看起来有科技感). From the moment a photo
  // that is going to be read goes, until the reading is back, the amount's place is a scanner's
  // window: four corners of the light, a band of it sweeping down, an amount's digits rolling; the
  // photo has the band too. The read amount lands lit and settles. (`--video <folder>` films it.)
  const b = await phone(390, 664, "zh", "no-preference", flag("--video"));
  const pb = await open(b, true);
  await start(pb, "扫描", ["阿乙"]);
  await pb.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made`);
  let held = true;
  // (held until let go, then answered as Google would for this photo: TOTAL 78.60, Tax 9.10)
  await b.route("**/split/api/ledgers/*/files/*/read", async (route) => {
    while (held) await new Promise((r) => setTimeout(r, 100));
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ read: { total: "78.60", currency: "CAD", merchant: "Cafe Miku", tip: null, tax: "9.10", date: null } }) });
  });
  // (and the photo itself: going as it would, held on its way, or not getting there)
  let going: "go" | "hold" | "fail" = "go";
  await b.route("**/split/api/ledgers/*/files/*", async (route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    while (going === "hold") await new Promise((r) => setTimeout(r, 100));
    if (going === "fail") return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "trouble" }) });
    await route.fallback();
  });
  const scan = pb.locator(".split-add-amount.is-scanning > .split-scan");
  const shot = pb.locator(".split-add-amount > output");
  const receiptLine = pb.locator(".split-add-read:not(.split-add-sum)");
  await anew(pb);
  await pb.locator(".split-keys").waitFor();
  const resting = (await pb.locator(".split-add-amount").boundingBox())?.height ?? 0;
  if (flag("--video")) await pb.waitForTimeout(1200);
  going = "hold";
  await pb.locator(".split-note-row input[type=file]").setInputFiles({ name: "IMG_3107.jpg", mimeType: "image/jpeg", buffer: await receipt(pb, "MIKU", 900, 1200) });
  await pb.locator(".split-photo-button.is-sending").waitFor({ timeout: 15_000 });
  ok((await scan.isVisible()) && (await receiptLine.textContent()) === t("readingReceipt"), "the scan starts as the photo goes, before it has got there");
  if (flag("--video")) await pb.waitForTimeout(900);
  going = "go";
  await pb.locator(".split-photo-button.is-scanning:not(.is-sending) .split-thumb").waitFor({ timeout: 15_000 });
  await pb.waitForTimeout(700);
  await pb.screenshot({ path: join(out, "read-scan-zh-390x664.png") });
  const look = await pb.evaluate(() => {
    const s = document.querySelector(".split-scan")!;
    const rolls = [...document.querySelectorAll(".split-scan-digit > :last-child")].map((d) => getComputedStyle(d));
    return {
      corners: getComputedStyle(s, "::before").backgroundImage.split("linear-gradient").length - 1,
      sweep: getComputedStyle(s, "::after").animationName,
      thumb: getComputedStyle(document.querySelector(".split-photo-button")!, "::after").animationName,
      rolls: rolls.map((r) => r.animationName),
      paces: new Set(rolls.map((r) => `${r.animationDuration} ${r.animationDirection}`)).size,
      shown: getComputedStyle(document.querySelector(".split-add-amount > output")!).opacity,
      unheard: s.getAttribute("aria-hidden"),
    };
  });
  ok(look.corners === 8 && look.sweep === "split-scan-sweep", `while it goes and is read, four corners of the light frame where the amount will be, and a band of it sweeps down (${JSON.stringify(look)})`);
  ok(look.rolls.length === 4 && look.rolls.every((r) => r === "split-scan-roll") && look.paces >= 3, `an amount's digits roll there, no two side by side at one pace (${look.rolls.length} digits, ${look.paces} paces)`);
  ok(look.thumb === "split-scan-sweep", "and the band sweeps over the photo being read");
  ok(look.shown === "0" && look.unheard === "true" && (await pb.locator(".split-add-read:not(.split-add-sum)").textContent()) === t("readingReceipt"), "the window takes the amount's place, unheard by a screen reader, which is told by the line under it");
  const scanBox = await scan.boundingBox();
  const shotBox = await shot.boundingBox();
  const scanning = (await pb.locator(".split-add-amount").boundingBox())?.height ?? 0;
  ok(!!scanBox && !!shotBox && Math.abs(scanBox.height - shotBox.height) < 1 && Math.abs(scanning - resting) < 1, `the window is the amount's height, and nothing on the screen moves for it (${Math.round(scanBox?.height ?? 0)} / ${Math.round(shotBox?.height ?? 0)}px, ${Math.round(resting)} → ${Math.round(scanning)}px)`);
  if (flag("--video")) await pb.waitForTimeout(2600);
  held = false;
  const lit = pb.locator(".split-add-amount > output.is-just-read");
  await lit.waitFor({ timeout: 15_000 });
  await pb.waitForTimeout(120);
  await pb.screenshot({ path: join(out, "read-lit-zh-390x664.png") });
  // (its tax said under it, where 正在读小票… was)
  ok((await scan.count()) === 0 && (await shot.textContent()) === "$78.60" && (await pb.locator(".split-add-read:not(.split-add-sum)").count()) === 0 && (await pb.locator(".split-add-extras").count()) === 1, `read: the window goes, and the amount lands lit (${await shot.textContent()})`);
  await lit.waitFor({ state: "detached", timeout: 5_000 });
  ok(true, "and settles into the page's own white");
  if (flag("--video")) await pb.waitForTimeout(1500);
  await button(pb, "close").first().click();
  await pb.locator(".split-keys").waitFor({ state: "hidden" });

  // a key pressed while it is read: the scan stops there (what is typed stands); taken back to
  // nothing while it is still being read, the scan is there again, and the reading goes in
  held = true;
  await anew(pb);
  await pb.locator(".split-keys").waitFor();
  await pb.locator(".split-note-row input[type=file]").setInputFiles({ name: "IMG_3108.jpg", mimeType: "image/jpeg", buffer: await receipt(pb, "MIKU", 900, 1200) });
  // (there, and being read: a key pressed while it is still going means the amount is typed, and it isn't read at all)
  await pb.locator(".split-photo-button.is-scanning:not(.is-sending) .split-thumb").waitFor({ timeout: 15_000 });
  await type(pb, "5");
  ok((await scan.count()) === 0 && (await pb.locator(".split-add-read:not(.split-add-sum)").count()) === 0 && (await shot.textContent()) === "$5", "a key pressed while it is read: the scan stops there, and what is typed stands");
  await pb.locator(".split-key.is-back").click();
  await scan.waitFor({ timeout: 5_000 });
  ok(true, "taken back to nothing while it is still being read: the scan is there again");
  held = false;
  await lit.waitFor({ timeout: 15_000 });
  ok((await shot.textContent()) === "$78.60", "and what was read goes in");
  await button(pb, "close").first().click();
  await pb.locator(".split-keys").waitFor({ state: "hidden" });

  // a key pressed while the photo is still going: the amount is typed, so the photo isn't read, and
  // taking the amount back to nothing later doesn't bring a scan back that nothing will end
  going = "hold";
  await anew(pb);
  await pb.locator(".split-keys").waitFor();
  await pb.locator(".split-note-row input[type=file]").setInputFiles({ name: "IMG_3110.jpg", mimeType: "image/jpeg", buffer: await receipt(pb, "MIKU", 900, 1200) });
  await pb.locator(".split-photo-button.is-sending").waitFor({ timeout: 15_000 });
  await type(pb, "4");
  going = "go";
  await pb.locator(".split-photo-button:not(.is-sending) .split-thumb").waitFor({ timeout: 15_000 });
  await pb.locator(".split-key.is-back").click();
  await pb.waitForTimeout(400);
  ok((await scan.count()) === 0 && (await receiptLine.count()) === 0 && (await shot.textContent()) === "$0", "a key pressed while the photo was still going: it isn't read, and no scan is left waiting once the amount is taken back");
  await button(pb, "close").first().click();
  await pb.locator(".split-keys").waitFor({ state: "hidden" });

  // a photo that doesn't get there: the scan stops, and nothing goes on saying it is being read
  going = "fail";
  await anew(pb);
  await pb.locator(".split-keys").waitFor();
  await pb.locator(".split-note-row input[type=file]").setInputFiles({ name: "IMG_3109.jpg", mimeType: "image/jpeg", buffer: await receipt(pb, "MIKU", 900, 1200) });
  await pb.locator(".split-photo-button.is-sending").waitFor({ state: "detached", timeout: 15_000 });
  await pb.waitForTimeout(300);
  ok((await scan.count()) === 0 && (await receiptLine.count()) === 0 && (await shot.textContent()) === "$0", "a photo that doesn't get there: the scan stops, and nothing says it is being read");
  await b.close();
}

// ---------- view: 查看链接, end to end ----------
/**
 * 查看链接 (Steve, 2026-11-23): made from 结清, the same link each time; opened on another phone, the
 * ledger to look at, coming up to date when the page comes back to the front; opened on a phone in
 * the ledger, its own page; made on a locked ledger too; a new key turns it off, and a new link
 * opens again; a link cut short opens nothing.
 */
async function viewing() {
  if (!local) {
    console.log("view: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  await a.grantPermissions(["clipboard-read", "clipboard-write"]);
  const pa = await open(a, true);
  await start(pa, "看账", ["阿甲"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pa, "60");
  await pa.getByRole("tab", { name: t("settle") }).click();
  const made = async (from?: () => Promise<void>) => {
    await (from ? from() : button(pa, "viewLink").click());
    const copy = pa.locator("dialog[open]", { hasText: t("viewLinkNote") }).getByRole("button", { name: t("copyLink"), exact: true });
    await copy.waitFor({ timeout: 15_000 });
    await copy.click();
    const link = (await pa.evaluate(() => navigator.clipboard.readText())).split("\n").pop() ?? "";
    await pa.keyboard.press("Escape");
    await closed(pa);
    return link;
  };
  const link = await made();
  const kept = (await keptBy(pa)).held[0];
  const viewKey = new URL(link).hash.slice(3);
  ok(viewKey.length === 43 && viewKey !== kept.key && !link.includes(kept.key), "the link carries a key of its own, not the ledger's");
  ok((await made()) === link, "made again, it is the same link");
  // where friends are invited, for whoever isn't to change anything
  const fromInvite = await made(async () => {
    await button(pa, "more").click();
    await pa.getByRole("dialog").getByRole("button", { name: t("invite"), exact: true }).click();
    await button(pa, "inviteLook").waitFor({ timeout: 15_000 });
    await pa.screenshot({ path: join(out, "view-invite-zh-390x664.png") });
    await button(pa, "inviteLook").click();
  });
  ok(fromInvite === link && (await pa.locator(".split-view-button").count()) === 1, "「只给看」 on the invitation leads to the same link, and closed again it is the page it was");

  // opened on another phone: the ledger, to look at
  const b = await phone(390, 664, "zh");
  const pb = await b.newPage();
  watch(pb, true);
  await pb.goto(link);
  await pb.locator(".split-viewing").waitFor({ timeout: 15_000 });
  // who is looking, before anything else; nobody in particular, and the ledger is there as it was
  await pb.locator("dialog[open] .split-looks").waitFor({ timeout: 15_000 });
  const faces = (await pb.locator("dialog[open] .split-looks-one").allInnerTexts()).map((x) => x.trim());
  ok(faces.length === 2 && faces.some((x) => x.endsWith("阿甲")), `opened on another phone it asks which of them is looking (${faces.join(", ").replace(/\s+/g, " ")})`);
  await pb.screenshot({ path: join(out, "view-who-zh-390x664.png") });
  const axe = async (where: string) => {
    const found = (await new AxeBuilder({ page: pb }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${where}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  };
  await axe("who is looking");
  await lookingAs(pb);
  const whoever = pb.locator(".split-viewing-as");
  const flatten = (x: string) => x.replace(/\s+/g, " ").trim();
  ok((await amounts(pb)).includes("60") && (await pb.getByText(t("viewOnly")).count()) === 1 && (await pb.locator("#split-list .split-row-part").count()) === 0 && (await whoever.innerText()).trim() === t("viewPick"), "nobody in particular: the ledger, and that it can only be looked at; no row speaks of a 你, and a button says who you are after all");
  const keptOf = async () => JSON.stringify(JSON.parse(String(await pb.evaluate(`localStorage.getItem("changle.split.looking.v1") ?? "{}"`))));
  const onIt = async () => {
    const all = String(await pb.evaluate("JSON.stringify({ ...localStorage })"));
    return { key: all.includes(viewKey), money: all.includes("6000") || all.includes("阿甲") || all.includes("看账") };
  };
  const at = new URL(link).pathname.split("/")[2];
  ok((await keptOf()) === JSON.stringify({ [at]: "" }) && Object.values(await onIt()).every((x) => !x), "and that phone keeps that it only looks, and nothing of the ledger: not its key, nobody in it, no sum");
  await pb.reload();
  await pb.locator(".split-viewing .split-hero").waitFor({ timeout: 15_000 });
  await pb.waitForTimeout(600);
  ok((await pb.locator("dialog[open]").count()) === 0, "opened again: not asked a second time");
  // an expense, to read: who paid, who is in on it
  await pb.locator("#split-list button.split-row").first().click();
  const readIt = pb.locator("dialog[open] .split-look");
  await readIt.waitFor();
  ok((await readIt.locator(".split-look-mine").count()) === 0 && (await readIt.locator(".split-look-people").nth(1).locator("li").count()) === 2 && (await pb.locator("dialog[open] .ui-sheet-footer button, dialog[open] input").count()) === 0, "a tap on an expense: who paid it and the two it is shared by, and nothing to change");
  await pb.keyboard.press("Escape");
  await closed(pb);
  // 阿甲 says so: the same ledger, theirs
  await whoever.click();
  await lookingAs(pb, "阿甲");
  const mine = async () => ((await pb.locator("#split-list .split-row-part").allInnerTexts()).join(" | "));
  ok((await mine()) === say("zh", "rowBorrowed", { amount: "$30.00" }) && flatten(await whoever.innerText()).includes(say("zh", "viewAs", { who: "阿甲" })) && (await pb.locator(".split-hero").innerText()).includes("$30.00"), `阿甲 says so: the expense says their part (${await mine()}), and the top of the page what they owe in all`);
  await pb.screenshot({ path: join(out, "view-mine-zh-390x664.png") });
  await axe("the ledger, 阿甲's");
  await pb.locator("#split-list button.split-row").first().click();
  await readIt.waitFor();
  ok(flatten(await readIt.locator(".split-look-mine").innerText()) === `${t("lookMine")} $30.00` && (await readIt.locator(".is-me").count()) === 1, "and the expense itself too, first of all");
  await pb.screenshot({ path: join(out, "view-expense-zh-390x664.png") });
  await axe("an expense, to read");
  await pb.keyboard.press("Escape");
  await closed(pb);
  ok((await keptOf()) !== JSON.stringify({ [at]: "" }) && !(await onIt()).key && !(await onIt()).money, "the phone keeps which of them they said, and still nothing of the ledger");
  await pb.getByRole("tab", { name: t("settle") }).click();
  // 怎么算出来的 (Steve, 2027-01-02: 点了自己的名字后能看到自己都involve了哪些账单，他要付的钱是怎么计算出来的): theirs says so on its
  // row, and opened has every bill they are in on and what it comes to; a bill opens over it, and back leads to the sum
  const theirs = pb.locator("#split-settle .split-row").first();
  ok(flatten(await theirs.innerText()).includes(t("rowWhy")), `their own transfer says what opening it is for (${flatten(await theirs.innerText())})`);
  await theirs.click();
  await pb.getByRole("dialog").getByText(t("viewOnlyPaid")).waitFor();
  ok((await marking(pb).count()) === 0, "a transfer on it can't be marked paid: it says someone in the ledger marks it");
  const sum = pb.locator("dialog[open] .split-worked");
  const lines = (await sum.locator(".split-row").allInnerTexts()).map(flatten);
  ok(lines.length === 1 && lines[0].includes(say("zh", "workedEven", { amount: "$60.00", n: 2 })) && lines[0].endsWith("$30.00") && flatten(await sum.locator(".split-worked-total").innerText()).endsWith("$30.00"), `and how it adds up: every bill they are in on, down to the sum over it (${flatten(await sum.innerText())})`);
  await sum.scrollIntoViewIfNeeded();
  await pb.waitForTimeout(300);
  await pb.screenshot({ path: join(out, "view-worked-zh-390x664.png") });
  await axe("how it adds up");
  await sum.locator("button.split-row").first().click();
  await readIt.waitFor();
  ok((await pb.locator("dialog[open]").count()) === 2 && flatten(await readIt.locator(".split-look-mine").innerText()) === `${t("lookMine")} $30.00`, "a bill in it opens over it, to read");
  await pb.goBack();
  await readIt.waitFor({ state: "hidden" });
  await pb.waitForTimeout(300);
  ok((await pb.locator("dialog[open]").count()) === 1 && (await sum.isVisible()), "back leads to the sum again");
  await pb.keyboard.press("Escape");
  await closed(pb);
  await pb.locator(".split-people .split-row").first().click();
  await pb.getByRole("dialog").locator(".split-statement .is-total").waitFor();
  ok(true, "and everyone's statement opens on it too");
  await pb.keyboard.press("Escape");
  await closed(pb);
  // the picture takes a tap as well, and says so: their own face, and the amount on their line (点了自己的名字后)
  const jia = kept.server.members.find((m) => m.name === "阿甲")!.id;
  const touched = async (where: string) => {
    const at = pb.locator(where).first();
    await at.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await pb.waitForTimeout(150);
    const r = (await at.boundingBox())!;
    await pb.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
    await pb.getByRole("dialog").locator(".split-worked").waitFor({ timeout: 5000 });
    const said = flatten(await pb.getByRole("dialog").innerText());
    await pb.keyboard.press("Escape");
    await closed(pb);
    return said;
  };
  const hint = flatten(await pb.locator(".split-graph-hint").innerText());
  const face = await touched(`.split-graph-node[data-member="${jia}"] .split-graph-grip`);
  const amount = await touched(".split-graph-label > rect");
  ok(hint === t("graphHint") && face.startsWith("你 ") && face.includes(t("personShare")) && face.includes("$30.00") && amount.startsWith("你 给 ") && amount.includes("$30.00"), `「${hint}」: their face has their own sums (${face.slice(0, 60)}…), the amount its transfer (${amount.slice(0, 40)}…)`);
  await pb.getByRole("tab", { name: t("expenses") }).click();
  const refused = await pb.evaluate(
    ([id, key]) => fetch(`/split/api/ledgers/${id}/changes`, { method: "POST", headers: { "x-split-key": key, "content-type": "application/json" }, body: JSON.stringify({ changes: [] }) }).then((r) => r.status),
    [kept.server.id, viewKey] as const,
  );
  ok(refused === 403, `its key sends nothing to the ledger (the server says ${refused})`);

  // up to date when it comes back to the front
  await pa.getByRole("tab", { name: t("expenses") }).click();
  await spend(pa, "25");
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0`);
  await pb.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await pb.locator(".split-row-amount", { hasText: "25" }).waitFor({ timeout: 10_000 });
  ok(true, "an expense recorded on the ledger's own phone shows on the one looking when it comes back to the front");

  // a phone in the ledger opens its own page, and the link comes off the address
  const own = await a.newPage();
  watch(own, true);
  await own.goto(link);
  await button(own, "addExpense").waitFor({ timeout: 15_000 });
  const off = await own.waitForFunction("location.hash === ''", undefined, { timeout: 3000 }).then(() => true, () => false);
  ok((await own.locator(".split-viewing").count()) === 0 && off, "opened on a phone in the ledger: its own page, and the link off the address");
  await own.close();

  // locked, a link can still be made (the same one), and it still opens
  await button(pa, "more").click();
  await pa.getByRole("button", { name: re(t("lockIt")) }).click();
  await pa.getByRole("button", { name: re(t("unlockIt")) }).waitFor();
  await pa.keyboard.press("Escape");
  await closed(pa);
  await pa.getByRole("tab", { name: t("expenses") }).click();
  await pa.locator("#split-list button.split-row").first().click();
  await pa.locator("dialog[open] .split-look").waitFor();
  ok((await pa.locator("dialog[open] .split-look-mine").count()) === 1 && (await pa.locator("dialog[open] .ui-sheet-footer button, dialog[open] input").count()) === 0, "locked, an expense still opens, to read: nothing in it changes the ledger");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await pa.getByRole("tab", { name: t("settle") }).click();
  ok((await made()) === link, "a locked ledger has its 查看链接 too, the same");
  await pb.reload();
  await pb.locator(".split-viewing").waitFor({ timeout: 15_000 });
  await button(pa, "more").click();
  await pa.getByRole("button", { name: re(t("unlockIt")) }).click();
  await pa.getByRole("button", { name: re(t("lockIt")) }).waitFor();

  // a new key turns it off; the link made after it is another, and opens
  await pa.getByRole("button", { name: re(t("rekey")) }).click();
  await pa.getByRole("dialog").getByRole("button", { name: t("rekeyYes"), exact: true }).click();
  await pa.getByRole("dialog").getByText(t("rekeyDone")).waitFor({ timeout: 8000 });
  await pa.keyboard.press("Escape");
  await closed(pa);
  await pb.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await pb.getByText(t("viewGone")).waitFor({ timeout: 10_000 });
  ok(true, "the ledger's key changed: the page looking at it says the link no longer opens");
  const again = await made();
  ok(again !== link && /#v=[A-Za-z0-9_-]{43}$/.test(again), "the link made after the new key is another one");
  await pb.goto(again);
  await pb.locator(".split-viewing").waitFor({ timeout: 15_000 });
  await pb.waitForTimeout(600);
  ok((await amounts(pb)).includes("25") && (await pb.locator("dialog[open]").count()) === 0 && (await whoever.innerText()).includes("阿甲"), "and it opens the ledger, still 阿甲's");

  // a link cut short, and one to a ledger that isn't there
  await pb.goto(again.slice(0, -10));
  await pb.getByText(t("viewGone")).waitFor({ timeout: 10_000 });
  await pb.goto(again.replace(/\/split\/[^#]{4}/, "/split/zzzz"));
  await pb.getByText(t("viewGone")).waitFor({ timeout: 10_000 });
  ok(true, "a link cut short, or to a ledger that isn't there, says the link doesn't open");
  await b.close();
  await a.close();
}

// ---------- search: 搜索账目 ----------
/**
 * 搜索账目 (2026-11-26): from six expenses on, a field over the list. A note, a business, a sum, who
 * paid: each finds its own, and the page says how many; nothing found says so; cleared, all are back.
 * Shown in English on the narrowest phone too.
 */
async function searching() {
  if (!local) {
    console.log("search: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "搜一搜", ["阿甲"]);
  const field = pa.getByRole("textbox", { name: t("search") });
  const notes = ["早餐", "油费", "晚饭", "Tim Hortons", "门票", "停车"];
  const sums = ["16.50", "60", "42.50", "7.80", "120", "15"];
  for (let i = 0; i < notes.length; i++) {
    if (i === 5) ok((await field.count()) === 0, "with five expenses there is no search: the list is short enough to see");
    await button(pa, "addExpense").click();
    await type(pa, sums[i]);
    await setNote(pa, notes[i]);
    await button(pa, "done").click();
    await pa.locator(".split-keys").waitFor({ state: "hidden" });
  }
  ok((await field.count()) === 0, "with six there is a glass beside the first day, and no field until it is wanted");
  await openSearch(pa);
  ok(await field.evaluate((el) => el === document.activeElement), "a tap on it: the field, ready to type in");
  const rows = pa.locator("#split-list .split-row");
  const found = async (typed: string, want: string[], line: string) => {
    await field.fill(typed);
    await pa.waitForFunction((n) => document.querySelectorAll("#split-list .split-row").length === n, want.length);
    const titles = (await rows.locator("strong").allTextContents()).sort();
    ok(JSON.stringify(titles) === JSON.stringify([...want].sort()) && (await pa.locator(".split-found").innerText()) === line, `"${typed}" finds ${want.length ? want.join(", ") : "nothing"} (${line})`);
  };
  await found("晚", ["晚饭"], say("zh", "searchFoundOne"));
  await pa.screenshot({ path: join(out, "search-found-zh-390x664.png") });
  await found("TIM", ["Tim Hortons"], say("zh", "searchFoundOne"));
  await found("42.5", ["晚饭"], say("zh", "searchFoundOne"));
  await found("$60", ["油费"], say("zh", "searchFoundOne"));
  await found("你", notes, say("zh", "searchFound", { n: 6 }));
  await found("zzz", [], say("zh", "searchNone"));
  await pa.screenshot({ path: join(out, "search-none-zh-390x664.png") });
  await pa.getByRole("button", { name: t("searchClear"), exact: true }).click();
  ok((await field.inputValue()) === "" && (await rows.count()) === 6 && (await pa.locator(".split-found").count()) === 0, "清空 empties the field, and all six are back");
  await field.fill("tim");
  await field.press("Enter");
  ok(await pa.evaluate(() => document.activeElement?.tagName !== "INPUT"), "the keyboard's search key puts the keyboard away");
  // in English, on the narrowest phone
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  const en = pa.getByRole("textbox", { name: say("en", "search") });
  await openSearch(pa, "en");
  await en.waitFor();
  await en.fill("tim");
  await pa.locator(".split-found").waitFor();
  await pa.screenshot({ path: join(out, "search-found-en-320x568.png") });
  const wide = await pa.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  ok(wide && (await pa.locator(".split-found").innerText()) === say("en", "searchFoundOne"), "in English on a 320 phone: the field fits, and says 1 found");
  await a.close();
}

// ---------- pay: 收款方式 ----------
/**
 * 收款方式 (2026-11-26): added from a transfer to you, changed in the list of people; shown to whoever
 * pays you, with a button to copy it; in the plan copied as text; never on a 查看链接's page.
 */
async function paying() {
  if (!local) {
    console.log("pay: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  await a.grantPermissions(["clipboard-read", "clipboard-write"]);
  const pa = await open(a, true);
  await start(pa, "收款", ["阿甲"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pa, "60");
  const synced = () => pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0`);
  await pa.getByRole("tab", { name: t("settle") }).click();
  const planRow = (p: Page) => p.locator(".split-rows:not(.split-people) .split-row").first();
  await planRow(pa).click();
  const sheet = pa.getByRole("dialog");
  // a transfer to you, and you haven't said how you take money: a line to say it
  const field = sheet.getByPlaceholder(t("payHint"));
  await field.waitFor();
  ok((await sheet.getByText(t("payAddMine")).count()) === 1, "a transfer to you, with no 收款方式 yet: a line to add yours");
  await pa.screenshot({ path: join(out, "pay-add-zh-390x664.png") });
  await field.fill("  me@example.com ");
  await sheet.getByRole("button", { name: t("paySave"), exact: true }).click();
  await sheet.locator(".split-pay-line strong").waitFor();
  ok((await sheet.locator(".split-pay-line strong").innerText()) === "me@example.com" && (await sheet.locator(".split-pay-label").innerText()) === t("payOfYou"), "saved: it says it, tidied, as yours");
  await sheet.getByRole("button", { name: t("copyPay"), exact: true }).click();
  ok((await pa.evaluate(() => navigator.clipboard.readText())) === "me@example.com", "复制 copies it as it is");
  await pa.screenshot({ path: join(out, "pay-shown-zh-390x664.png") });
  await pa.keyboard.press("Escape");
  await closed(pa);
  // in the list of people: under the name, and changed there
  await pa.getByRole("tab", { name: t("expenses") }).click();
  await openPeople(pa);
  const people = pa.getByRole("dialog");
  await people.locator(".split-person-pay", { hasText: "me@example.com" }).waitFor();
  await people.locator(".split-person", { hasText: "me@example.com" }).click();
  const input = people.getByPlaceholder(t("payHint"));
  ok((await input.inputValue()) === "me@example.com", "opened in the list of people, it is there to change");
  await pa.screenshot({ path: join(out, "pay-people-zh-390x664.png") });
  await input.fill("604 555 0101");
  await people.getByRole("button", { name: t("save"), exact: true }).click();
  await people.locator(".split-person-pay", { hasText: "604 555 0101" }).waitFor();
  ok(true, "changed there: the list says the new one");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await synced();
  // the plan as text, for the group: who takes money how
  await pa.getByRole("tab", { name: t("settle") }).click();
  await button(pa, "sendPicture").click();
  await pa.getByRole("dialog").locator(".split-picture img").waitFor({ timeout: 15_000 });
  await pa.getByRole("dialog").getByRole("button", { name: re(t("copyAsText")) }).click();
  const text = String(await pa.evaluate("navigator.clipboard.readText()"));
  ok(text.split("\n").includes(say("zh", "planPay", { who: "我", pay: "604 555 0101" })), "the plan copied as text says how the one to be paid takes money");
  await pa.keyboard.press("Escape");
  await closed(pa);
  // a friend's phone: the transfer they make, with it to copy
  await button(pa, "more").click();
  await pa.getByRole("button", { name: re(t("invite")) }).click();
  await pa.getByRole("dialog").getByRole("button", { name: re(t("copyInvite")) }).click();
  const invite = String(await pa.evaluate("navigator.clipboard.readText()")).split("\n").pop() ?? "";
  await pa.keyboard.press("Escape");
  await closed(pa);
  const b = await phone(390, 664, "zh");
  await b.grantPermissions(["clipboard-read", "clipboard-write"]);
  const pb = await b.newPage();
  watch(pb, true);
  await pb.goto(invite);
  await pb.locator(".split-who").getByRole("button", { name: re("阿甲") }).click();
  await pb.locator(".split-standing").waitFor();
  await pb.getByRole("tab", { name: t("settle") }).click();
  await planRow(pb).click();
  await pb.getByRole("dialog").locator(".split-pay-line strong").waitFor();
  ok((await pb.getByRole("dialog").locator(".split-pay-line strong").innerText()) === "604 555 0101" && (await pb.getByRole("dialog").locator(".split-pay-label").innerText()) === say("zh", "payOf", { who: "我" }), "on the phone of the one paying: whose it is, and what it says");
  await pb.getByRole("dialog").getByRole("button", { name: t("copyPay"), exact: true }).click();
  ok((await pb.evaluate(() => navigator.clipboard.readText())) === "604 555 0101", "and they copy it");
  await pb.screenshot({ path: join(out, "pay-friend-zh-390x664.png") });
  await pb.keyboard.press("Escape");
  await closed(pb);
  // a 查看链接: nobody's, on the page or in what the server sends it
  await button(pa, "viewLink").click();
  await pa.getByRole("dialog").getByRole("button", { name: t("copyLink"), exact: true }).click();
  const viewLinkText = String(await pa.evaluate("navigator.clipboard.readText()")).split("\n").pop() ?? "";
  await pa.keyboard.press("Escape");
  await closed(pa);
  const c = await phone(390, 664, "zh");
  const pc = await c.newPage();
  watch(pc, true);
  await pc.goto(viewLinkText);
  await pc.locator(".split-viewing").waitFor({ timeout: 15_000 });
  // (said to be the very one who pays)
  await lookingAs(pc, "阿甲");
  await pc.getByRole("tab", { name: t("settle") }).click();
  await planRow(pc).click();
  await pc.getByRole("dialog").getByRole("button", { name: re(t("copyAmount")) }).waitFor();
  const onPage = await pc.getByRole("dialog").locator(".split-pay").count();
  const url = new URL(viewLinkText);
  const sent = (await pc.evaluate(
    ([id, key]) => fetch(`/split/api/ledgers/${id}`, { headers: { "x-split-key": key } }).then((r) => r.text()),
    [url.pathname.split("/").pop() ?? "", url.hash.slice(3)] as const,
  )) as string;
  ok(onPage === 0 && !sent.includes("604 555 0101") && !sent.includes('"pay"'), "a 查看链接: nobody's 收款方式 on the transfer, nor in what the server sends it");
  await c.close();
  await b.close();
  await a.close();
}

// ---------- kinds: 分类 ----------
/**
 * 分类 (2026-11-26): each expense's kind at the start of its row (what its words say, picked in 详情,
 * or read off its receipt); a pick let go with a second tap; the record says so; 按分类 in 总结.
 */
async function kinding() {
  if (!local) {
    console.log("kinds: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "分类", ["阿甲"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  const synced = () => pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0`);
  const icon = async (has: string) => (await pa.locator("#split-list .split-row", { hasText: has }).locator(".split-kind-mark svg").getAttribute("class")) ?? "";
  const sheet = pa.getByRole("dialog");
  const pill = (k: Word) => sheet.getByRole("button", { name: t(k), exact: true });
  const said = () => sheet.locator(".split-kinds .split-note").innerText();
  // a note that says what it was: counted as that, with its picture
  await button(pa, "addExpense").click();
  await type(pa, "60");
  await setNote(pa, "晚饭");
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  ok((await icon("晚饭")).includes("lucide-utensils-crossed"), "晚饭: counted as 餐饮, its picture at the start of the row");
  // in 详情: what it would count as, then one picked over it, said on the line under 分摊
  await button(pa, "addExpense").click();
  await type(pa, "45");
  await detailsLine(pa).click();
  await noteInSheet(pa).fill("停车");
  ok((await said()) === say("zh", "categoryGuess", { kind: t("catTransport") }) && (await sheet.locator(".split-kinds [aria-pressed=true]").count()) === 0, "none picked: it says what its note makes it (交通)");
  const heights = await sheet.locator(".split-kinds .ui-pill-toggle").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  ok(heights.length === 7 && heights.every((h) => h >= 48), `seven to pick from, each a crowded target's height (${heights.map(Math.round).join(", ")})`);
  await pill("catFun").click();
  ok((await pill("catFun").getAttribute("aria-pressed")) === "true" && (await said()) === t("categoryUnpick"), "玩乐 picked: it is lit, and the line says a second tap lets it go");
  await pa.screenshot({ path: join(out, "kinds-pick-zh-390x664.png") });
  await pa.keyboard.press("Escape");
  await closed(pa);
  ok((await detailsLine(pa).innerText()).includes(t("catFun")), "the line under 分摊 says the kind picked");
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  ok((await icon("停车")).includes("lucide-ticket"), "saved: the row has the picked kind's picture, not its words'");
  // opened again: picked there; a second tap lets it go, and the record says so
  await pa.locator("#split-list .split-row", { hasText: "停车" }).click();
  await detailsLine(pa).click();
  ok((await pill("catFun").getAttribute("aria-pressed")) === "true", "opened again, 玩乐 is still the one picked");
  await pill("catFun").click();
  ok((await sheet.locator(".split-kinds [aria-pressed=true]").count()) === 0 && (await said()) === say("zh", "categoryGuess", { kind: t("catTransport") }), "tapped again: none picked, and it counts as its note says once more");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await button(pa, "saveChanges").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  ok((await icon("停车")).includes("lucide-car"), "saved: the row is 交通's again");
  await synced();
  await button(pa, "more").click();
  await pa.getByRole("button", { name: re(t("history")) }).click();
  await sheet.getByText(t("historyCategoryGone")).waitFor({ timeout: 10_000 });
  ok((await sheet.getByText(say("zh", "historyCategory", { kind: t("catFun") })).count()) === 0, "改动记录 says the kind was taken off");
  await pa.keyboard.press("Escape");
  await closed(pa);
  // read off a receipt: the kind it says, picked for it
  await button(pa, "addExpense").click();
  await pa.locator(".split-note-row input[type=file]").setInputFiles({ name: "receipt.pdf", mimeType: "application/pdf", buffer: aPdf("receipt:120.00 CAD Hilton Whistler kind=lodging") });
  await pa.locator(".split-add-extras", { hasText: "Hilton Whistler" }).waitFor({ timeout: 15_000 });
  ok((await detailsLine(pa).innerText()).includes(t("catLodging")), "a receipt read as a hotel: the line under 分摊 says 住宿");
  await detailsLine(pa).click();
  ok((await pill("catLodging").getAttribute("aria-pressed")) === "true", "and in 详情 住宿 is the one picked");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  ok((await icon("Hilton")).includes("lucide-bed-double"), "saved: a bed at the start of its row");
  await synced();
  // 总结: what each kind came to, the most first
  await pa.getByRole("tab", { name: t("settle") }).click();
  const lines = pa.locator(".split-kinds-spent > li");
  await lines.first().waitFor();
  const rows = await lines.evaluateAll((els) => els.map((li) => ({ name: li.querySelector(".split-kinds-spent-name")?.firstChild?.textContent ?? "", sum: li.querySelector(".split-kinds-spent-sum")?.firstChild?.textContent ?? "", share: li.querySelector(".split-kinds-spent-sum small")?.textContent ?? "", bar: Number(li.querySelector(".split-kinds-spent-bar rect + rect")?.getAttribute("width")) })));
  const wanted = [
    { name: t("catLodging"), sum: "$120.00", share: "53%", bar: 53 },
    { name: t("catFood"), sum: "$60.00", share: "27%", bar: 27 },
    { name: t("catTransport"), sum: "$45.00", share: "20%", bar: 20 },
  ];
  ok(rows.length === 3 && rows.every((r, i) => r.name === wanted[i].name && r.sum === wanted[i].sum && r.share === wanted[i].share && Math.round(r.bar) === wanted[i].bar), `按分类: 住宿 $120.00 53%, 餐饮 $60.00 27%, 交通 $45.00 20%, each bar as long as its share (${JSON.stringify(rows)})`);
  await lines.first().scrollIntoViewIfNeeded();
  await pa.screenshot({ path: join(out, "kinds-summary-zh-390x664.png") });
  // in English, on the narrowest phone: the seven fit, and so does 按分类
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await pa.getByRole("tab", { name: say("en", "settle") }).click();
  await lines.first().scrollIntoViewIfNeeded();
  await pa.screenshot({ path: join(out, "kinds-summary-en-320x568.png") });
  const fitsWide = () => pa.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const cut = await lines.evaluateAll((els) => els.filter((li) => li.scrollWidth > li.clientWidth + 1).length);
  ok((await fitsWide()) && cut === 0, "in English on a 320 phone, 按分类 fits");
  await pa.getByRole("tab", { name: say("en", "expenses") }).click();
  await pa.locator("#split-list .split-row", { hasText: "晚饭" }).click();
  await detailsLine(pa).click();
  await sheet.locator(".split-kinds").scrollIntoViewIfNeeded();
  await pa.screenshot({ path: join(out, "kinds-pick-en-320x568.png") });
  const out320 = await sheet.locator(".split-kinds .ui-pill-toggle").evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().right > window.innerWidth || e.scrollWidth > e.clientWidth + 1).length);
  ok((await fitsWide()) && out320 === 0 && (await said()) === say("en", "categoryGuess", { kind: say("en", "catFood") }), "and the seven to pick from fit, saying what its note makes it in English");
  await a.close();
}

// ---------- refund: 退款 ----------
/**
 * 退款 (2026-11-26): turned on in 详情 (no tip or tax then); the add screen says so; its row says who
 * got it, with a minus; 共花 and 总结 less it; the statement says what came back; turned off again.
 */
async function refunding() {
  if (!local) {
    console.log("refund: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "退款", ["阿甲"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  const synced = () => pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0`);
  const sheet = pa.getByRole("dialog");
  const toggle = sheet.getByRole("button", { name: t("refundToggle"), exact: true });
  const title = () => pa.locator(".split-bar-title").innerText();
  await button(pa, "addExpense").click();
  await type(pa, "300");
  await setNote(pa, "酒店");
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  // turned on in 详情: the tip and tax go, and the screen says it is a refund
  await button(pa, "addExpense").click();
  await type(pa, "90");
  await detailsLine(pa).click();
  await noteInSheet(pa).fill("退了一晚");
  await moreIn(pa);
  ok((await toggle.getAttribute("aria-pressed")) === "false" && (await sheet.locator(".split-extras").isVisible()), "详情: not a refund to start with, and the tip and tax are there");
  await toggle.click();
  const tall = (await toggle.boundingBox())?.height ?? 0;
  ok((await toggle.getAttribute("aria-pressed")) === "true" && !(await sheet.locator(".split-extras").isVisible()) && tall >= 48, `turned on: lit, a crowded target's height (${Math.round(tall)}px), and no tip or tax for a refund`);
  await pa.screenshot({ path: join(out, "refund-on-zh-390x664.png") });
  await pa.keyboard.press("Escape");
  await closed(pa);
  ok((await title()) === t("addRefund") && (await pa.locator(".split-field", { hasText: t("payerRefund") }).count()) === 1 && (await detailsLine(pa).innerText()).includes(`${t("refund")} · 退了一晚`), "the screen says 记一笔退款, 谁收到的, and 退款 on the 详情 line");
  await pa.screenshot({ path: join(out, "refund-add-zh-390x664.png") });
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  // its row: who got it, with a minus; 共花 less it
  const row = pa.locator("#split-list .split-row", { hasText: "退了一晚" });
  ok((await row.locator(".split-row-amount").innerText()).includes("\u2212$90.00") && (await row.innerText()).includes(t("receivedByYou")), "its row: 你收到, and \u2212$90.00");
  ok((await pa.getByText(say("zh", "spent", { amount: "$210.00" })).count()) === 1, "共花 $210.00: what was spent, less what came back");
  await pa.screenshot({ path: join(out, "refund-list-zh-390x664.png") });
  await synced();
  // 总结 and the statement
  await pa.getByRole("tab", { name: t("settle") }).click();
  const summary = pa.locator("dl.split-summary").last();
  await summary.waitFor();
  const said = await summary.innerText();
  ok(said.includes(t("summaryRefunds")) && said.includes("$90.00") && said.includes("$210.00"), "总结: 一共花了 $210.00, and 退回来的 $90.00");
  await pa.locator(".split-people .split-row").first().click();
  const statement = await sheet.locator(".split-statement").innerText();
  ok(statement.includes(say("zh", "workedGot", { paid: "$90.00" })) && statement.includes("$90.00 ÷ 2 人 = $45.00"), "my statement: the refund I got ($90.00), and my part of it ($45.00)");
  await pa.screenshot({ path: join(out, "refund-statement-zh-390x664.png") });
  await pa.keyboard.press("Escape");
  await closed(pa);
  // opened again: a refund; turned off, an expense again, and the record says so
  await pa.getByRole("tab", { name: t("expenses") }).click();
  await row.click();
  ok((await title()) === t("editRefund"), "opened again: 改这一笔退款");
  await detailsLine(pa).click();
  await toggle.click();
  await pa.keyboard.press("Escape");
  await closed(pa);
  ok((await title()) === t("editExpense"), "turned off: 改这一笔");
  await button(pa, "saveChanges").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  ok((await row.locator(".split-row-amount").innerText()).trim() === "$90.00" && (await pa.getByText(say("zh", "spent", { amount: "$390.00" })).count()) === 1, "saved: $90.00 spent, and 共花 $390.00");
  await synced();
  await button(pa, "more").click();
  await pa.getByRole("button", { name: re(t("history")) }).click();
  await sheet.getByText(t("historyRefundOff")).waitFor({ timeout: 10_000 });
  ok((await sheet.getByText(say("zh", "historyRefund", { what: "退了一晚 $90.00" })).count()) === 1, "改动记录: 记了一笔退款, then 改成花销");
  await pa.keyboard.press("Escape");
  await closed(pa);
  // in English, on the narrowest phone: the toggle and what a refund is fit
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await row.click();
  await detailsLine(pa).click();
  const en = sheet.getByRole("button", { name: say("en", "refundToggle"), exact: true });
  await moreIn(pa);
  await en.click();
  await sheet.locator(".split-refund").scrollIntoViewIfNeeded();
  await pa.screenshot({ path: join(out, "refund-on-en-320x568.png") });
  const fits = await pa.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll("dialog[open] .split-refund *")].every((e) => e.getBoundingClientRect().right <= window.innerWidth));
  ok(fits && (await en.getAttribute("aria-pressed")) === "true", "in English on a 320 phone: the toggle and what a refund is fit");
  await a.close();
}

// ---------- payers: 几个人一起付 ----------
/**
 * 几个人一起付 (2026-11-27): the payer sheet's 几个人, what each paid typed; the payer's line says who,
 * or what doesn't add up (and 记好了 waits); the row says who paid together; one person again.
 */
async function paying2() {
  if (!local) {
    console.log("payers: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "一起付", ["阿甲", "阿乙"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  const synced = () => pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0`);
  const sheet = pa.getByRole("dialog");
  const payerLine = pa.locator(".split-field", { hasText: t("payer") }).first();
  const paid = (who: string) => sheet.getByRole("textbox", { name: say("zh", "paidFor", { who }) });
  const status = () => sheet.locator(".split-note[role=status]").innerText();
  await button(pa, "addExpense").click();
  await type(pa, "186");
  await payerLine.click();
  await sheet.getByRole("radio", { name: t("paySeveral"), exact: true }).click();
  ok((await paid("我").inputValue()) === "186.00" && (await status()) === t("paidFew"), "几个人: whoever paid starts with all of it, and it says two or more have to pay");
  await paid("我").fill("100");
  await paid("阿甲").fill("80");
  ok((await status()) === say("zh", "paidLeft", { amount: "$6.00" }), "$100 and $80 of $186: still $6.00 to pay");
  await paid("阿甲").fill("90");
  ok((await status()) === say("zh", "over", { amount: "$4.00" }), "$100 and $90: $4.00 too much");
  await paid("阿甲").fill("86");
  ok((await status()) === t("addsUp"), "$100 and $86: it adds up");
  const tall = await sheet.locator(".split-person-field input").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  ok(tall.every((h) => h >= 44), `each amount a target big enough to press (${tall.map(Math.round).join(", ")})`);
  await pa.screenshot({ path: join(out, "payers-sheet-zh-390x664.png") });
  await sheet.getByRole("button", { name: t("ok"), exact: true }).click();
  await closed(pa);
  ok((await payerLine.innerText()).includes("你、阿甲"), "the payer's line says who: 你、阿甲");
  await setNote(pa, "晚饭");
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  const row = pa.locator("#split-list .split-row", { hasText: "晚饭" });
  ok((await row.innerText()).includes(say("zh", "paidByMany", { who: "你、阿甲" })), "its row: 你、阿甲一起付");
  ok((await pa.locator(".split-standing").innerText()).includes("$38.00"), "and I'm owed what I paid less my $62: $38.00");
  await pa.screenshot({ path: join(out, "payers-list-zh-390x664.png") });
  await synced();
  // opened again: what doesn't add up is said on the payer's line, and 保存 waits
  await row.click();
  await payerLine.click();
  ok((await paid("阿甲").inputValue()) === "86.00", "opened again: what each paid is there");
  await paid("阿甲").fill("80");
  await sheet.getByRole("button", { name: t("ok"), exact: true }).click();
  await closed(pa);
  ok((await payerLine.locator("strong svg").count()) === 1 && (await pa.locator(".split-caution").innerText()).trim() === say("zh", "whyPaidLeft", { amount: "$6.00" }) && (await button(pa, "saveChanges").isDisabled()), "not adding up: 谁付的 has a mark, and over 保存, which can't be pressed, what is $6.00 short");
  await pa.screenshot({ path: join(out, "payers-off-zh-390x664.png") });
  // one person again: 阿乙
  await payerLine.click();
  await sheet.getByRole("radio", { name: t("payOne"), exact: true }).click();
  await sheet.getByRole("radio", { name: re("阿乙") }).click();
  await closed(pa);
  ok((await payerLine.innerText()).includes("阿乙") && !(await button(pa, "saveChanges").isDisabled()), "一个人 again: 阿乙, and it can be saved");
  await button(pa, "saveChanges").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  ok((await row.innerText()).includes(say("zh", "paidBy", { who: "阿乙" })), "its row: 阿乙付");
  await synced();
  await button(pa, "more").click();
  await pa.getByRole("button", { name: re(t("history")) }).click();
  await sheet.getByText(say("zh", "historyPayer", { who: "阿乙" })).waitFor({ timeout: 10_000 });
  ok(true, "改动记录 says it is 阿乙's again");
  await pa.keyboard.press("Escape");
  await closed(pa);
  // in English, on the narrowest phone
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await row.click();
  await pa.locator(".split-field", { hasText: say("en", "payer") }).first().click();
  await sheet.getByRole("radio", { name: say("en", "paySeveral"), exact: true }).click();
  await pa.screenshot({ path: join(out, "payers-sheet-en-320x568.png") });
  const fits = await pa.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll("dialog[open] .split-person, dialog[open] .split-people ~ *, dialog[open] [role=radiogroup] [role=radio]")].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 0.5));
  ok(fits, "in English on a 320 phone: the two ways and each one's amount fit");
  await a.close();
}

// ---------- items: 一起认领 ----------
/**
 * 一起认领 (2026-12-02): 按小票 on the 记一笔 sheet, a receipt's lines read off its photo and tapped
 * for whoever had them (nothing tapped: the split to the cent); saved, the row says so; then two
 * phones on the claiming sheet at once, each tap on one turning up on the other, and both counted.
 */
async function itemizing() {
  if (!local) {
    console.log("items: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  await a.grantPermissions(["clipboard-read", "clipboard-write"]);
  // (what the phone was asked to vibrate: as text, so the build's helpers stay out of the page)
  await a.addInitScript({ content: `window.buzzed = []; Object.defineProperty(navigator, "vibrate", { configurable: true, value: function (p) { window.buzzed.push(p); return true; } });` });
  const pa = await open(a, true);
  await start(pa, "逐项", ["阿甲", "阿乙"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  const synced = (page: Page) => page.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0`);
  const sheet = pa.getByRole("dialog");
  await button(pa, "addExpense").click();
  await pa.locator(".split-note-row input[type=file]").setInputFiles({ name: "receipt.pdf", mimeType: "application/pdf", buffer: aPdf("receipt:78.60 CAD Cafe items=Poutine:24.00|Burger:18.50|Beer:27.00") });
  await pa.locator(".split-add-extras", { hasText: "Cafe" }).waitFor({ timeout: 15_000 });
  await pa.locator(".split-field", { hasText: t("sharedBy") }).first().click();
  await sheet.getByRole("radio", { name: t("itemsTab"), exact: true }).click();
  await sheet.getByRole("button", { name: t("itemsButton") }).click();
  const lines = sheet.locator(".split-claim");
  await lines.nth(2).waitFor({ timeout: 15_000 });
  // what you come to, in the footer: the figure it settles on (it rolls there), and how far it has got
  const summary = sheet.locator(".split-claim-total");
  const youPay = async (amount: string) => {
    await pa.waitForFunction((a) => document.querySelector("dialog[open] .split-claim-total .split-claim-part strong > [aria-hidden]")?.textContent === a, amount, { timeout: 5_000 }).catch(() => undefined);
    const part = await summary.locator(".split-claim-part").innerText();
    return part.startsWith(say("zh", "claimPartYou")) && (await summary.locator(".split-claim-part .ui-visually-hidden").innerText()) === amount;
  };
  ok(
    (await lines.count()) === 3 && (await lines.nth(1).innerText()).includes("Burger") && (await lines.nth(1).innerText()).includes("$18.50") && (await sheet.locator(".split-claim-tap[aria-pressed=true]").count()) === 0 && (await youPay("$26.20")),
    "three lines read, nobody's yet: so far it is shared evenly, $26.20 each, to the cent",
  );
  const line = (k: number) => lines.nth(k).locator(".split-claim-tap");
  const tapFor = (who: string) => sheet.locator(".split-claim-whos").getByRole("button", { name: who, exact: true }).click();
  const ticks = async () => ((await pa.evaluate(() => (window as unknown as { buzzed: unknown[] }).buzzed)) as unknown[]).length;
  const before = await ticks();
  await line(0).click();
  ok((await ticks()) === before + 1, "a line tapped: a tick you feel");
  ok((await line(0).getAttribute("aria-pressed")) === "true" && (await youPay("$44.30")), "the poutine tapped: yours, and what you come to rolls to $44.30 (the rest still three ways)");
  await tapFor("阿甲");
  await line(1).click();
  await tapFor("阿乙");
  await line(2).click();
  await tapFor(t("you"));
  await line(2).click();
  const said = await summary.innerText();
  ok((await youPay("$42.42")) && said.includes(say("zh", "claimAll")), `the burger 阿甲's, the beer yours and 阿乙's: you come to $42.42, and every line is someone's (${said.split("\n").join(" / ")})`);
  // each face its own: 阿甲 and 阿乙 by 甲 and 乙, in colors of their own, the same in the names above the lines
  const faces = await sheet.locator(".split-claim-whos .split-face").evaluateAll((els) => els.map((e) => [e.textContent, e.className, getComputedStyle(e).backgroundColor]));
  ok(faces.map((f) => f[0]).join("") === "我甲乙" && new Set(faces.map((f) => f[2])).size === 3 && faces.every((f) => /is-tone-\d/.test(String(f[1]))), `the faces say 我, 甲 and 乙, each on a color of their own (${faces.map((f) => f[2]).join(", ")})`);
  const tall = await sheet.locator(".split-claim-tap, .split-claim-count .ui-button, .split-claim-whos .ui-pill-toggle").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  ok(tall.length >= 8 && tall.every((h) => h >= 48), `each line, − and +, and each name above them a crowded target's height (${[...new Set(tall.map(Math.round))].join(", ")})`);
  await pa.waitForTimeout(400);
  await pa.screenshot({ path: join(out, "items-zh-390x664.png") });
  const axe = async (page: Page, name: string) => {
    const found = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${name}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  };
  await axe(pa, "按小票 on the 记一笔 sheet");
  await sheet.getByRole("button", { name: t("ok"), exact: true }).click();
  await closed(pa);
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  const row = pa.locator("#split-list .split-row", { hasText: "Cafe" });
  ok((await pa.locator(".split-standing").innerText()).includes("$36.18") && (await row.innerText()).includes(t("claimRowDone")), "saved: I paid $78.60 and had $42.42 of it, so I'm owed $36.18; its row says it is by item");
  await synced(pa);
  // a friend's phone: they join, open the row, and it opens on who had what
  await button(pa, "more").click();
  await pa.getByRole("button", { name: re(t("invite")) }).click();
  await pa.getByRole("dialog").getByRole("button", { name: re(t("copyInvite")) }).click();
  const invite = String(await pa.evaluate("navigator.clipboard.readText()")).split("\n").pop() ?? "";
  await pa.keyboard.press("Escape");
  await closed(pa);
  const b = await phone(390, 664, "zh");
  const pb = await b.newPage();
  watch(pb, true);
  await pb.goto(invite);
  await pb.locator(".split-who").getByRole("button", { name: re("阿甲") }).click();
  await pb.locator(".split-standing").waitFor();
  await pb.locator("#split-list .split-row", { hasText: "Cafe" }).click();
  const theirs = pb.getByRole("dialog");
  await theirs.locator(".split-claim").nth(2).waitFor();
  ok((await theirs.getByRole("heading").first().innerText()) === say("zh", "claimTitle", { what: "Cafe" }) && (await theirs.locator(".split-claim-tap[aria-pressed=true]").count()) === 1, "on 阿甲's phone the row opens on who had what: the burger is theirs");
  // both on it at once: 阿甲 had some of the poutine too, and I had two of the beer
  await row.click();
  await sheet.locator(".split-claim").nth(2).waitFor();
  await Promise.all([theirs.locator(".split-claim-tap").nth(0).click(), sheet.locator(".split-claim").nth(2).getByRole("button", { name: t("claimMore"), exact: true }).click()]);
  const hidden = (page: Page, k: number) => page.getByRole("dialog").locator(".split-claim").nth(k).locator(".split-claim-who .ui-visually-hidden");
  await pa.waitForFunction((who) => document.querySelector("dialog[open] .split-claim .split-claim-who .ui-visually-hidden")?.textContent?.includes(who), "阿甲", { timeout: 15_000 });
  await pb.waitForFunction((n) => document.querySelectorAll("dialog[open] .split-claim")[2]?.querySelector(".split-claim-who .ui-visually-hidden")?.textContent?.includes(n), "2", { timeout: 15_000 });
  const mine = await summary.innerText();
  ok(
    (await hidden(pa, 0).innerText()).includes("阿甲") && (await hidden(pb, 2).innerText()).includes(say("zh", "claimTimes", { who: "我", n: 2 })) && (await youPay("$33.93")),
    `each tap turned up on the other phone, and both count: 阿甲 on the poutine here, my two beers there, and I come to $33.93 (${mine.split("\n").join(" / ")})`,
  );
  await pb.waitForTimeout(400);
  await pb.screenshot({ path: join(out, "claim-zh-390x664.png") });
  await axe(pb, "the claiming sheet");
  // on mine, for 阿乙, who has no phone: they had half the burger; the footer says what they come to
  await sheet.locator(".split-claim-whos").getByRole("button", { name: "阿乙", exact: true }).click();
  await sheet.locator(".split-claim-tap").nth(1).click();
  await pb.waitForFunction(() => document.querySelectorAll("dialog[open] .split-claim")[1]?.querySelector(".split-claim-who .ui-visually-hidden")?.textContent?.includes("阿乙"), undefined, { timeout: 15_000 });
  await pa.waitForFunction(() => document.querySelector("dialog[open] .split-claim-total .split-claim-part .ui-visually-hidden")?.textContent === "$20.63", undefined, { timeout: 5_000 }).catch(() => undefined);
  ok(
    (await summary.locator(".split-claim-part").innerText()).startsWith(say("zh", "claimPart", { who: "阿乙" })) && (await summary.locator(".split-claim-part .ui-visually-hidden").innerText()) === "$20.63",
    "tapped for 阿乙: the burger is 阿乙's too (on 阿甲's phone as well), and the footer says 阿乙 comes to $20.63",
  );
  await sheet.getByRole("button", { name: t("ok"), exact: true }).click();
  await closed(pa);
  await synced(pa);
  ok((await pa.locator(".split-standing").innerText()).includes("$44.67"), "and the ledger has it: I paid $78.60 and had $33.93, so I'm owed $44.67");
  // in English, on the narrowest phone
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await pa.locator("#split-list .split-row", { hasText: "Cafe" }).click();
  await sheet.locator(".split-claim").nth(2).waitFor();
  await pa.waitForTimeout(400);
  await pa.screenshot({ path: join(out, "claim-en-320x568.png") });
  const fits = await pa.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll("dialog[open] .split-claim *, dialog[open] .split-claim-whos *, dialog[open] .split-claim-total *, dialog[open] .split-pair *")].every((e) => e.closest(".ui-visually-hidden") || e.getBoundingClientRect().right <= window.innerWidth + 0.5));
  ok(fits && (await sheet.getByRole("heading").first().innerText()) === say("en", "claimTitle", { what: "Cafe" }), "in English on a 320 phone: the names, the lines, what you come to and the two buttons fit");
  await b.close();
  await a.close();
}

// ---------- sentence: 一句话记账 ----------
/**
 * 一句话记账 (2026-12-02): under an empty amount, 拍张小票 and 一句话记一笔 side by side; the sheet,
 * ready to type into; a sentence read into pills as it is typed; 填上 (or Enter) puts it into 记一笔
 * and it saves as any other; in English on the narrowest phone it all fits.
 */
async function sentencing() {
  if (!local) {
    console.log("sentence: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "一句话", ["阿甲", "阿乙"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  const sheet = pa.getByRole("dialog");
  await button(pa, "addExpense").click();
  const hints = pa.locator(".split-add-hints .split-add-hint");
  await hints.first().waitFor();
  const sizes = await hints.evaluateAll((els) => els.map((e) => [e.textContent, Math.round(e.getBoundingClientRect().height)]));
  ok(sizes.length === 2 && sizes[0][0] === t("readHint") && sizes[1][0] === t("sentenceOpen") && sizes.every((x) => Number(x[1]) >= 44), `under the empty amount, side by side: ${sizes.map((x) => `${x[0]} (${x[1]}px)`).join(", ")}`);
  await pa.screenshot({ path: join(out, "sentence-hints-zh-390x664.png") });
  await hints.nth(1).click();
  const field = sheet.locator(".split-sentence-field textarea");
  await field.waitFor();
  ok(await field.evaluate((e) => e === document.activeElement), "一句话记一笔 opens ready to type into");
  ok((await sheet.locator(".split-sentence-none").innerText()) === t("sentenceNothing") && (await sheet.getByRole("button", { name: t("sentenceFill") }).isDisabled()), "nothing typed: nothing read, and 填上 can't be pressed");
  await field.pressSequentially("昨天 晚饭 186 阿甲付的 我和阿乙平分", { delay: 15 });
  const pills = () => sheet.locator(".split-sentence-parts li").allInnerTexts();
  const read = await pills();
  ok(JSON.stringify(read) === JSON.stringify(["$186", "阿甲付", "你、阿乙平分", "昨天", "晚饭"]), `read as it is typed: ${read.join(" · ")}`);
  await pa.waitForTimeout(400);
  await pa.screenshot({ path: join(out, "sentence-zh-390x664.png") });
  const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
  ok(!found.length, `the sentence sheet: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  await field.press("Enter");
  await closed(pa);
  const rows = await pa.locator(".split-fields .split-field strong").allInnerTexts();
  ok(
    (await pa.locator(".split-add-amount output").textContent()) === "$186" && rows[0] === "阿甲" && rows[1] === say("zh", "someEven", { n: 2 }) && rows[2].startsWith("昨天") && rows[2].includes("晚饭"),
    `Enter fills it in: $186, 阿甲 paid, 2 people evenly, yesterday · 晚饭 (${rows.join(" / ")})`,
  );
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  ok((await pa.locator("#split-list .split-row", { hasText: "晚饭" }).count()) === 1 && (await pa.locator(".split-standing").innerText()).includes("$93"), "saved as any other: its row, and I owe 阿甲 $93 (half of $186)");
  // in English, on the narrowest phone, and paid in yen
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await pa.getByRole("button", { name: say("en", "addExpense"), exact: true }).click();
  await hints.first().waitFor();
  const line = await pa.evaluate(() => [...document.querySelectorAll(".split-add-hints .split-add-hint")].map((e) => e.getBoundingClientRect()).map((r) => [Math.round(r.left), Math.round(r.right), Math.round(r.top)]));
  ok(line.length === 2 && line.every((r) => r[0] >= 0 && r[1] <= 320) && line[0][2] === line[1][2], `in English at 320 the two sit on one line, inside the screen (${JSON.stringify(line)})`);
  await pa.screenshot({ path: join(out, "sentence-hints-en-320x568.png") });
  await hints.nth(1).click();
  await field.waitFor();
  await field.pressSequentially("Ramen 1500 yen, 阿乙 paid, split with 阿甲", { delay: 10 });
  const en = await pills();
  ok(en.join("|") === ["JP¥1,500", "Japanese yen", "阿乙 paid", "You, 阿甲, evenly", "Ramen"].join("|"), `read in English: ${en.join(" · ")}`);
  await pa.waitForTimeout(400);
  await pa.screenshot({ path: join(out, "sentence-en-320x568.png") });
  const fits = await pa.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll("dialog[open] *")].every((e) => e.closest(".ui-visually-hidden") || e.getBoundingClientRect().right <= window.innerWidth + 0.5));
  ok(fits, "in English on a 320 phone, the sheet and its pills fit");
  await sheet.getByRole("button", { name: say("en", "sentenceFill") }).click();
  await closed(pa);
  ok((await pa.locator(".split-add-amount output").textContent()) === "JP¥1,500" && (await pa.locator(".split-currency").innerText()).includes("JPY"), "填上 in yen: the amount in yen, and the currency picked as if by hand");
  await a.close();
}

// ---------- say: 一句话 at the ledger's foot ----------
/**
 * 一句话 at the ledger's foot (SayIt.tsx, 2026-12-22): over the ledger, ready to type into; the row it will be under the
 * words as they come; recorded from there and taken back; several at once, a line each, held against what the list says
 * they come to; who owes whom from something else, which is no expense; 改一改 to 记一笔; no amount, another currency, no rates; shut in one step, however; what Enter does on a
 * phone and on a computer; over a small phone's keyboard the row still in sight; and what is recorded lands where it can
 * be seen, wherever the list was.
 */
async function sayingIt() {
  if (!local) {
    console.log("say: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "一句话", ["阿甲", "阿乙"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  const sheet = pa.getByRole("dialog");
  const field = sheet.locator("textarea");
  const way = pa.locator(".split-dock .split-dock-way", { hasText: t("waySentence") });
  const flat = (texts: string[]) => texts.map((x) => x.replace(/\s+/g, " ").trim());
  const rows = async () => flat(await sheet.locator(".split-say-rows > li").allInnerTexts());
  const listed = async () => flat(await pa.locator("#split-list .split-rows .split-row").allInnerTexts());
  const notes = async () => flat(await sheet.locator(".split-say-note").allInnerTexts());
  const save = sheet.locator(".ui-sheet-footer .ui-button-primary");
  const edit = sheet.locator(".ui-sheet-footer .split-dock-way");
  const tidy = async (on: Page = pa) => (await new AxeBuilder({ page: on }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
  /** On the ledger, with nothing open over it and no entry of anything's left on the history. */
  const onLedger = async () => {
    await way.waitFor();
    await closed(pa);
    await pa.waitForTimeout(300);
    return !(await pa.locator(".split-keys").count()) && !(await pa.evaluate("history.state?.sheet"));
  };

  await way.click();
  await field.waitFor();
  ok((await field.evaluate((e) => e === document.activeElement)) && !(await pa.locator(".split-keys").count()), "一句话 opens over the ledger, ready to type into");
  ok((await notes()).length === 2 && (await save.isDisabled()) && (await edit.isDisabled()), `nothing typed: how it works, and nothing to press (${(await notes()).join(" ")})`);
  await field.pressSequentially("晚饭", { delay: 10 });
  ok(!(await rows()).length && (await notes()).join() === t("sayAmount") && (await save.isDisabled()) && (await edit.isEnabled()), `no amount yet: ${(await notes()).join()} (what it was can go to 记一笔 all the same)`);
  await field.pressSequentially(" 186 阿甲付的 我和阿乙平分", { delay: 10 });
  const [dinner] = await rows();
  ok((await rows()).length === 1 && dinner === "晚饭 阿甲付 · 2 人平分 · 餐饮 $186.00 借入 $93.00", `the row it will be, as in the list: ${dinner}`);
  await pa.waitForTimeout(400);
  await pa.screenshot({ path: join(out, "say-zh-390x664.png") });
  let found = await tidy();
  ok(!found.length, `the sheet: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  await save.click();
  await pa.locator("#split-list .split-row").first().waitFor();
  ok((await onLedger()) && (await listed()).join() === dinner, "记好了: that row is in the list, and nothing is left open");
  await pa.screenshot({ path: join(out, "say-saved-zh-390x664.png") });
  await pa.getByRole("button", { name: t("undo"), exact: true }).click();
  await pa.locator("#split-list .split-row").first().waitFor({ state: "detached" });
  ok(true, "撤销 on the toast takes it back");

  // a name by itself is who paid, in one line too
  await way.click();
  await field.fill("晚饭 186 阿甲");
  ok((await rows()).join().startsWith("晚饭 阿甲付 · 3 人平分"), `a name right after the sum: ${(await rows()).join()}`);
  await field.fill("打车 24 我");
  ok((await rows()).join().startsWith("打车 你付"), `我, and nothing more: ${(await rows()).join()}`);
  await pa.keyboard.press("Escape");
  await onLedger();

  // several in one breath, as the line under the field shows with their own names: who got what
  await way.click();
  ok((await notes())[1]?.includes("火鸡 180 阿甲买的，红酒 60 阿乙带的"), `how to, with the people in it: ${(await notes())[1]}`);
  await field.fill("火鸡 180 阿甲买的，红酒 60 阿乙带的，打车 25 我付的，大家平分");
  const breath = await rows();
  ok(breath.length === 3 && breath[0].startsWith("火鸡 阿甲付 · 3 人平分") && breath[1].startsWith("红酒 阿乙付 · 3 人平分") && breath[2].startsWith("打车 你付 · 3 人平分") && (await save.innerText()).trim() === say("zh", "sayDoneMany", { n: 3 }), `three in one breath, a row each: ${breath.join(" | ")}`);
  await pa.screenshot({ path: join(out, "say-breath-zh-390x664.png") });
  await field.fill("小费 30 帮阿甲付的");
  ok((await rows()).join().startsWith("小费 你付 · 阿甲一个人的"), `one paid for somebody else: ${(await rows()).join()}`);
  await pa.keyboard.press("Escape");
  await onLedger();

  // who owes whom from something else (2026-12-25): no expense, the line 改金额 makes, and what was spent stays what it was
  await way.click();
  await field.fill("之前欠阿甲");
  ok(!(await rows()).length && flat(await sheet.locator(".split-sentence-parts li").allInnerTexts()).join() === say("zh", "offsetLine", { from: "你", to: "阿甲" }) && (await notes()).join() === t("sayAmount") && !(await edit.count()), `之前欠阿甲: between whom, and how much is still to say (${(await notes()).join()}); it is nothing for 记一笔`);
  await field.fill("打车 60 我付的 大家平分，之前欠阿甲 5，上次奶茶");
  const owes = await rows();
  ok(owes.length === 2 && owes[0].startsWith("打车 你付 · 3 人平分") && owes[1] === `上次奶茶 ${say("zh", "offsetLine", { from: "你", to: "阿甲" })} $5.00 借入 $5.00`, `said with something else, a line of its own: ${owes.join(" | ")}`);
  await pa.waitForTimeout(400);
  await pa.screenshot({ path: join(out, "say-owes-zh-390x664.png") });
  await save.click();
  await pa.locator("#split-list .split-row", { hasText: "打车" }).waitFor();
  await onLedger();
  ok((await listed()).length === 1, `账目 has the bill and not the other (${(await listed()).join(" | ")})`);
  await pa.getByRole("tab", { name: t("settle") }).evaluate((b: HTMLElement) => b.click());
  await pa.locator("#split-settle .split-row").first().waitFor();
  const plan = flat(await pa.locator("#split-settle .split-rows").first().locator(".split-row").allInnerTexts());
  const spent = flat([await pa.locator(".split-summary").innerText()])[0];
  ok(plan.some((x) => x.startsWith("阿甲 给 你") && x.includes(`${say("zh", "adjustedLess", { amount: "$5.00" })} $15.00`)) && plan.some((x) => x.startsWith("阿乙 给 你") && x.includes("$20.00")) && spent.includes("$60.00"), `结清: 阿甲 pays that much less, 阿乙 what they did, and $60 was spent (${plan.join(" | ")})`);
  await pa.getByRole("tab", { name: t("expenses") }).evaluate((b: HTMLElement) => b.click());
  await pa.getByRole("button", { name: t("undo"), exact: true }).click();
  await pa.locator("#split-list .split-row").first().waitFor({ state: "detached" });
  // by itself: no bill, so 结清 comes up, where it shows
  await way.click();
  await field.fill("之前欠阿甲 5");
  await save.click();
  await closed(pa);
  await pa.locator("#split-settle .split-row").first().waitFor();
  const alone = flat(await pa.locator("#split-settle .split-rows").first().locator(".split-row").allInnerTexts());
  ok((await pa.getByRole("tab", { name: t("settle") }).getAttribute("aria-selected")) === "true" && alone.length === 1 && alone[0].startsWith("你 给 阿甲") && alone[0].includes("$5.00"), `之前欠阿甲 5 by itself: 结清 comes up with it (${alone.join(" | ")})`);
  await pa.getByRole("button", { name: t("undo"), exact: true }).click();
  await pa.locator("#split-settle .split-row").first().waitFor({ state: "detached" });
  await pa.getByRole("tab", { name: t("expenses") }).evaluate((b: HTMLElement) => b.click());

  // several at once: a list as it stands in a chat
  await way.click();
  await field.fill("周末账单\n1. 酒店 420 阿甲\n2. 超市 138.6 我\n3. 加油 72 阿乙 昨天\n合计 630.6");
  const three = await rows();
  ok(three.length === 3 && three[0].startsWith("酒店 阿甲付 · 3 人平分") && three[1].startsWith("超市 你付") && three[2].startsWith("加油 昨天 · 阿乙付"), `a line each: ${three.join(" | ")}`);
  const said = await notes();
  ok(said.length === 2 && said[0] === say("zh", "saySumRight", { sum: "$630.60" }) && said[1] === say("zh", "sayUnread", { what: "周末账单" }), `and under them: ${said.join(" ")}`);
  ok((await save.innerText()).trim() === say("zh", "sayDoneMany", { n: 3 }) && !(await edit.count()), `the button says how many: ${(await save.innerText()).trim()}`);
  await pa.waitForTimeout(400);
  await pa.screenshot({ path: join(out, "say-several-zh-390x664.png") });
  found = await tidy();
  ok(!found.length, `several rows: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  await field.fill("酒店 100 阿甲\n超市 50 我\n合计 600");
  ok((await notes()).join() === say("zh", "saySumOff", { sum: "$150.00", total: "$600.00" }), `a list that doesn't add up says so: ${(await notes()).join()}`);
  await save.click();
  await pa.locator("#split-list .split-row", { hasText: "超市" }).waitFor();
  ok((await onLedger()) && (await listed()).length === 2, "both recorded at once");
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0`);
  const [first, second] = (await keptBy(pa)).held[0].server.entries.slice(-2) as { rot: number; at: number }[];
  ok(second.rot === first.rot + 1 && second.at > first.at, `each with its own turn for the odd cents, in the order they were said (${first.rot}, ${second.rot})`);
  await pa.getByRole("button", { name: t("undo"), exact: true }).click();
  await pa.locator("#split-list .split-row").first().waitFor({ state: "detached" });
  ok(true, "and taken back at once");

  // 改一改: into 记一笔, filled in, and back from there
  await way.click();
  await field.fill("12月1日 打车 24 阿乙付的");
  await edit.click();
  await closed(pa);
  await pa.locator(".split-keys").waitFor();
  const fields = await pa.locator(".split-fields .split-field strong").allInnerTexts();
  ok((await pa.locator(".split-add-amount output").allTextContents()).join() === "$24" && fields[0] === "阿乙" && fields[2].includes("打车") && fields[2].includes("12"), `改一改: 记一笔 filled in, to be looked over (${fields.join(" / ")})`);
  await button(pa, "done").click();
  await pa.locator("#split-list .split-row", { hasText: "打车" }).waitFor();
  ok(await onLedger(), "saved there: its row on the ledger, and nothing left open");
  await way.click();
  await pa.waitForTimeout(400);
  await pa.screenshot({ path: join(out, "say-how-zh-390x664.png") });
  ok((await notes()).length === 3 && (await notes())[2] === say("zh", "sayOwes", { who: "阿甲" }), `once there is something in it, that old debts can be said too: ${(await notes())[2]}`);
  await field.fill("停车 6");
  await edit.click();
  await pa.locator(".split-keys").waitFor();
  await pa.goBack();
  ok(await onLedger(), "not saved there, the phone's back leads to the ledger");

  // shut in one step, whichever way
  await way.click();
  await field.fill("咖啡 5");
  await pa.keyboard.press("Escape");
  ok((await onLedger()) && (await listed()).length === 1, "Esc: back on the ledger, nothing recorded");
  await way.click();
  await field.waitFor();
  await pa.goBack();
  ok(await onLedger(), "and so by the phone's own back");
  await way.click();
  ok((await field.inputValue()) === "", "opened again it is empty");

  // in another currency, with rates and with none to be had
  await field.fill("拉面 1500 日元 我付的");
  await sheet.locator(".split-say-rows").waitFor();
  ok((await rows())[0].includes("JP¥1,500") && (await save.isEnabled()), `in yen, by today's rate: ${(await rows())[0]}`);
  await pa.keyboard.press("Escape");
  await closed(pa);
  await noRates(a, pa);
  await pa.reload();
  await way.click();
  await field.fill("拉面 1500 日元 我付的");
  await sheet.locator(".split-say-note", { hasText: t("sayNoRate") }).waitFor({ timeout: 15_000 });
  ok((await save.isDisabled()) && (await edit.isEnabled()), "with no rate to be had: it says so, and 记一笔 can take it from there");
  await pa.keyboard.press("Escape");
  await closed(pa);

  // Enter: on a phone the next line
  await way.click();
  await field.fill("咖啡 5");
  await field.press("Enter");
  ok((await field.inputValue()) === "咖啡 5\n" && (await sheet.isVisible()), "on a phone Enter starts the next line");
  // over a small phone's keyboard the row it makes is still in sight
  await pa.setViewportSize({ width: 375, height: 553 });
  await field.fill("昨天 晚饭 186 阿甲付的");
  await pa.evaluate(() => {
    const vv = window.visualViewport!;
    Object.defineProperty(vv, "height", { configurable: true, value: document.documentElement.clientHeight - 280 });
    vv.dispatchEvent(new Event("resize"));
  });
  await pa.waitForTimeout(500);
  if (WEBKIT) {
    // (only on an iPhone does a sheet stand on the keyboard: ui/screenAnchor)
    const seen = await pa.evaluate(() => {
      const row = document.querySelector(".split-say-rows")!.getBoundingClientRect();
      const body = document.querySelector("dialog[open] .ui-sheet-body")!.getBoundingClientRect();
      const x = document.querySelector("dialog[open] .ui-sheet-heading button")!.getBoundingClientRect();
      const foot = document.querySelector("dialog[open] .ui-sheet-footer")!.getBoundingClientRect();
      return { row: row.bottom <= body.bottom + 0.5 && row.top >= body.top, foot: foot.bottom <= 273.5, x: Math.round(x.width) + "x" + Math.round(x.height), at: `${Math.round(row.top)}–${Math.round(row.bottom)} in ${Math.round(body.top)}–${Math.round(body.bottom)}` };
    });
    ok(seen.row && seen.foot && seen.x === "44x44", `375×553 with the keyboard up: the row whole over the button (${seen.at}), ✕ still ${seen.x}`);
    await pa.screenshot({ path: join(out, "say-keyboard-zh-375x553.png"), clip: { x: 0, y: 0, width: 375, height: 273 } });
  }
  await a.close();

  // recorded from wherever the list is, the new rows come to rest where they can be seen: under the toast, over the dock.
  // (a phone's keyboard is still on its way out then: they landed behind the toast on an Android phone, 2026-12-22)
  const l = await phone(412, 783, "zh", "no-preference");
  const pl = await open(l, true);
  await start(pl, "长一点", ["阿甲"]);
  const said3 = pl.getByRole("dialog").locator("textarea");
  const record = pl.locator("dialog[open] .ui-sheet-footer .ui-button-primary");
  await pl.locator(".split-dock-way").nth(1).click();
  await said3.fill(["早饭 12", "咖啡 9", "缆车票 258", "午饭 64", "租雪板 90", "超市 138", "加油 72", "停车 30", "晚饭 168", "酒店 420", "药 14", "热巧克力 18"].map((x) => `${x} 我 昨天`).join("\n"));
  await record.click();
  await closed(pl);
  await pl.waitForTimeout(1200);
  const far = (await pl.evaluate("document.documentElement.scrollHeight - innerHeight")) as number;
  for (const from of [0, Math.round(far / 2), far]) {
    await pl.evaluate((y) => window.scrollTo(0, y), from);
    await pl.locator(".split-dock-way").nth(1).click();
    await said3.fill("奶茶 13 阿甲\n打车 24 我");
    await pl.waitForTimeout(400);
    // (what is seen as it is pressed: the part over the keyboard, the page moved down to the field)
    await pl.evaluate(() => {
      for (const [k, v] of [["height", 471], ["offsetTop", 312]] as const) Object.defineProperty(window.visualViewport!, k, { configurable: true, value: v });
    });
    await record.click();
    await pl.locator(".ui-toast").waitFor();
    await closed(pl);
    await pl.waitForTimeout(900);
    const at = await pl.evaluate(() => {
      const on = [...document.querySelectorAll("#split-list .split-rows > li")].filter((li) => /打车|奶茶/.test(li.textContent ?? "")).slice(0, 2).map((li) => li.getBoundingClientRect());
      return { from: Math.round(on[0].top), to: Math.round(on[1].bottom), toast: Math.round(document.querySelector(".ui-toast")!.getBoundingClientRect().bottom), dock: Math.round(document.querySelector(".split-dock-row")!.getBoundingClientRect().top) };
    });
    ok(at.from >= at.toast && at.to <= at.dock, `two recorded with the list ${from} px down: both rows between the toast and the dock (${at.from}–${at.to} in ${at.toast}–${at.dock})`);
    if (from === far) await pl.screenshot({ path: join(out, "say-landed-zh-412x783.png") });
    await pl.getByRole("button", { name: t("undo"), exact: true }).click();
    await pl.locator("#split-list .split-row", { hasText: "打车" }).waitFor({ state: "detached" });
    await pl.locator(".ui-toast").waitFor({ state: "detached" }).catch(() => undefined);
  }
  await l.close();

  // on a computer Enter records it, and Shift with it starts the next line
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "zh-CN", reducedMotion: "reduce", serviceWorkers: "block" });
  await rooms(c);
  const pc = await open(c, true);
  await start(pc, "电脑", ["阿甲"]);
  await pc.locator(".split-dock-way").nth(1).click();
  const line = pc.getByRole("dialog").locator("textarea");
  await line.pressSequentially("晚饭 186 阿甲付", { delay: 5 });
  await line.press("Shift+Enter");
  await line.pressSequentially("打车 24 我付", { delay: 5 });
  ok((await pc.getByRole("dialog").locator(".split-say-rows > li").count()) === 2, "on a computer Shift+Enter starts the next line");
  await line.press("Enter");
  await closed(pc);
  const both = flat(await pc.locator("#split-list .split-rows .split-row").allInnerTexts());
  ok(both.length === 2 && both[0].startsWith("打车 你付") && both[1].startsWith("晚饭 阿甲付"), `and Enter records them: ${both.join(" | ")}`);
  await c.close();

  // English at 320: the rows and what is under them inside the phone
  const e = await phone(320, 568, "zh");
  const pe = await open(e, true);
  await start(pe, "Weekend", ["Wilhelmina", "Dave"]);
  await pe.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pe.reload();
  await pe.locator(".split-dock-way").nth(1).click();
  await pe.getByRole("dialog").locator("textarea").fill("Weekend\ncabin 1420.50 Wilhelmina\nTotal 1500");
  await pe.waitForTimeout(400);
  await pe.screenshot({ path: join(out, "say-en-320x568.png") });
  const inside = await pe.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll("dialog[open] *")].every((el) => el.closest(".ui-visually-hidden") || el.getBoundingClientRect().right <= window.innerWidth + 0.5));
  ok(inside, `in English on a 320 phone it all fits (${flat(await pe.locator("dialog[open] .split-say-note").allInnerTexts()).join(" ")})`);
  found = await tidy(pe);
  ok(!found.length, `in English: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  await e.close();
}

// ---------- monthly: 每月的账 ----------
/** 每月的账 (2026-12-22): the rent and the internet of a month ago, said as they are due again, one after the other, and what is done with each. */
async function monthing() {
  if (!local) {
    console.log("monthly: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const today = localDay(Date.now());
  // (a month back: the same date, or the last of a shorter month; either way its next one has come today at the latest)
  const [y, m, d] = today.split("-").map(Number);
  const back = new Date(Date.UTC(y, m - 2, Math.min(d, new Date(Date.UTC(y, m - 1, 0)).getUTCDate()))).toISOString().slice(0, 10);
  const [, bm, bd] = back.split("-").map(Number);
  for (const [lang, width, height] of [["zh", 390, 664], ["en", 320, 568]] as const) {
    const a = await phone(width, height, "zh");
    const pa = await open(a, true);
    await start(pa, "合租", ["阿甲", "阿乙"]);
    if (lang === "en") {
      await pa.evaluate(() => {
        const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
        localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
      });
      await pa.reload();
    }
    const line = pa.locator(".split-settle-nudge");
    const asked = async () => (await line.allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim());
    await pa.locator(".split-dock-way").nth(1).click();
    await pa.locator("dialog[open] textarea").fill(`${bm}月${bd}日 ${bm}月房租 1800 阿甲付的\n${bm}月${bd}日 网费 85 我付的\n${bm}月${bd}日 火锅 90 我付的`);
    await pa.locator("dialog[open] .ui-sheet-footer .ui-button-primary").click();
    await closed(pa);
    const now = `${m}月房租`;
    await line.waitFor();
    ok((await line.count()) === 1 && (await asked())[0].startsWith(`${say(lang, "monthlyDue", { name: now })} ${say(lang, "monthlyLast", { day: dayLabel(back, today, lang), amount: "$1,800.00" })}`), `${lang}, a month on: ${(await asked()).join(" | ")}`);
    await pa.waitForTimeout(500);
    await pa.screenshot({ path: join(out, `monthly-${lang}-${width}x${height}.png`) });
    const found = (await new AxeBuilder({ page: pa }).include(".split-settle-nudge").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
    const box = (await line.boundingBox())!;
    ok(box.x >= 0 && box.x + box.width <= width && box.height <= 100, `it stands on the phone in ${Math.round(box.height)} px`);
    await line.getByRole("button", { name: W.monthlyAdd[lang], exact: true }).click();
    await pa.locator(".split-keys").waitFor();
    const fields = await pa.locator(".split-fields .split-field strong").allInnerTexts();
    ok((await amountShown(pa)) === "$1,800.00" && fields[0] === "阿甲" && fields.some((f) => f.includes(now)), `into 记一笔 as it was, under this month's name: ${await amountShown(pa)}, ${fields.join(" / ")}`);
    await pa.getByRole("button", { name: W.done[lang], exact: true }).click();
    await pa.locator("#split-list .split-row", { hasText: now }).waitFor();
    type Saved = { id: string; note: string; date?: string };
    const kept = (await keptBy(pa)).held[0].server.entries as Saved[];
    const waiting = (await keptBy(pa)).held[0].waiting as { change?: { expense?: Saved } }[];
    // (for a moment one can be in both: the live line brings the ledger with it before what was sent is answered)
    const saved = [...new Map([...kept, ...waiting.flatMap((w) => w.change?.expense ?? [])].filter((e) => e.note === now).map((e) => [e.id, e])).values()];
    ok(saved.length === 1 && saved[0].date === today, `saved on the day it was due (${saved.map((e) => e.date).join()})`);
    ok((await asked()).length === 1 && (await asked())[0].startsWith(`${say(lang, "monthlyDue", { name: "网费" })} ${say(lang, "monthlyLast", { day: dayLabel(back, today, lang), amount: "$85.00" })}`), `then the next one: ${(await asked()).join(" | ")}`);
    await line.getByRole("button", { name: W.close[lang], exact: true }).click();
    ok(!(await line.count()), "left for this month: gone, and nothing asks for the hotpot");
    await pa.reload();
    await pa.locator("#split-list .split-row").first().waitFor();
    ok(!(await line.count()), "and it stays away on this phone");
    await a.close();
  }
}

// ---------- count: how far people get ----------
/** Steve's back office counts how far people get in 两清 (2026-12-23): made, opened by a friend, in, all square. Totals only: what is sent says the step and the tool, never a ledger, a name or a phone. */
async function counting() {
  if (!local) {
    console.log("count: skipped (it starts ledgers, so it needs the server on this machine)");
    return;
  }
  const sent: string[] = [];
  /** a phone that doesn't say a script drives it (one that does isn't counted), whose counts end here */
  const counted = async () => {
    const c = await phone(390, 664, "zh");
    await c.addInitScript({ content: `Object.defineProperty(navigator, "webdriver", { get: () => false });` });
    await c.route("**/api/ev", (route) => {
      const said = route.request().postDataJSON() as Record<string, string>;
      if (said.e !== "visit") sent.push(`${said.e} ${said.i} ${said.m}`);
      ok(Object.keys(said).sort().join() === "e,i,m,s" && Object.values(said).every((v) => /^[a-z-]{1,16}$/.test(v)), `counted: ${JSON.stringify(said)}, nothing else`);
      return route.fulfill({ status: 204 });
    });
    return c;
  };
  const a = await counted();
  const pa = await open(a, true);
  await start(pa, "数一数", ["阿甲"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  ok(sent.splice(0).join() === "start split -", "a first ledger: made");
  await spend(pa, "90");
  const { server, key } = (await keptBy(pa)).held[0];
  const link = `${base}/split/${server.id}#k=${key}`;
  await pa.goto(`${base}/split`);
  await start(pa, "又一本", ["阿乙"]);
  ok(sent.splice(0).join() === "again split -", "a second one on the same phone: again");
  // a friend, on a phone of their own
  const b = await counted();
  const pb = await b.newPage();
  watch(pb, true);
  await pb.goto(link);
  await pb.getByRole("button", { name: re("阿甲") }).first().waitFor();
  ok(sent.splice(0).join() === "open split net", "a friend taps the link: opened");
  await pb.reload();
  await pb.getByRole("button", { name: re("阿甲") }).first().click();
  await button(pb, "addExpense").waitFor();
  ok(sent.splice(0).join() === "fill split net", "says which one they are: in (and the page opened again counts nothing)");
  await pb.goto(link);
  await button(pb, "addExpense").waitFor();
  ok(!sent.splice(0).length, "the link tapped once more: nothing, they are in");
  // the last transfer marked: all square
  await pb.getByRole("tab", { name: t("settle") }).click();
  await pb.locator(".split-rows").first().locator(".split-row", { hasNotText: t("paid") }).first().click();
  await marking(pb).click();
  await closed(pb);
  await pb.locator(".split-square").waitFor();
  await pb.waitForTimeout(600);
  ok(sent.splice(0).join() === "set split -", "the last one paid: all square");
  await a.close();
  await b.close();
  // somebody new: an example opened, changed, squared, left for a ledger of their own; then the lesson. Each once, and none of it as 两清's own
  const c = await counted();
  const pc = await open(c, true, false);
  const said = (...what: string[]) => {
    const got = sent.splice(0);
    return ok(got.join() === what.join(), `${what.length ? what.join(", ") : "nothing"}: ${got.join(", ") || "nothing"}`);
  };
  const examples = pc.locator(".split-practice .split-ledger");
  await examples.nth(2).click();
  await pc.locator(".split-sample-band").waitFor();
  await pc.waitForTimeout(300);
  said("open split-try one");
  await spend(pc, "90");
  await pc.waitForTimeout(300);
  said("fill split-try one");
  await pc.getByRole("tab", { name: t("settle") }).click();
  for (const ring = pc.locator("#split-settle .split-due-ring:not(.is-paid)"); await ring.count(); await pc.waitForTimeout(900)) await ring.first().click();
  await pc.locator(".split-square").waitFor();
  await pc.waitForTimeout(600);
  said();
  await pc.goBack();
  await examples.first().click();
  await button(pc, "sampleOwn").click();
  await pc.locator("dialog[open] #split-who-me").waitFor();
  said("set split-try one");
  await pc.keyboard.press("Escape");
  await closed(pc);
  await pc.goto(`${base}/split`);
  await pc.locator(".split-lesson-card").click();
  await button(pc, "lessonShow").click();
  await pc.locator(".split-coach.is-done").waitFor({ timeout: 60_000 });
  await pc.waitForTimeout(300);
  said("open split-lesson one", "fill split-lesson one");
  await pc.locator(".split-coach-card").getByRole("button", { name: t("sampleStart"), exact: true }).click();
  await pc.locator("dialog[open] #split-who-me").waitFor();
  said("set split-lesson one");
  await c.close();
}

// ---------- table: 算账, from 约时间's ticket ----------
/**
 * A gathering's ticket hands over who was there (2026-12-23, src/split/table.ts), and 记一笔 is up with all
 * of them in it. Nothing is kept until something is recorded; then the ticket hears of it, and is the page
 * again. With no signal, or with another ledger on the ticket, the ledger's own page is. Opened from the
 * ticket later on, it knows who you are and whether you came to pay. The ticket is stood in for: it is
 * another Worker's (tools/when), and its own browser tests are there.
 */
async function tabling() {
  if (!local) {
    console.log("table: skipped (it starts ledgers, so it needs the server on this machine)");
    return;
  }
  const NAMES = ["小美", "老王", "阿May", "小北", "Kevin", "佳佳"];
  const table = { code: "abcd2345", key: "w".repeat(43), name: "周五火锅", day: localDay(Date.now()), me: "p2", people: NAMES.map((name, i) => ({ id: `p${i + 1}`, name })) };
  /** a phone on the ticket; `answer`: what the gathering's server says when it is told */
  const atTable = async (lang: Lang, w = 390, h = 664, signed = false) => {
    const ctx = await phone(w, h, lang);
    if (signed) await signIn(ctx);
    const told: { key: string | undefined; body: { id: string; key: string; people: string[]; instead?: boolean } }[] = [];
    const its = { ctx, told, answer: 200, page: await ctx.newPage() };
    await ctx.route("**/when/abcd2345", (route) => route.fulfill({ contentType: "text/html", body: "<meta name=viewport content='width=device-width'><h1>ticket</h1>" }));
    await ctx.route("**/when/api/e/abcd2345/ledger", (route) => {
      told.push({ key: route.request().headers()["x-when-key"], body: route.request().postDataJSON() as (typeof told)[number]["body"] });
      return route.fulfill({ status: its.answer, contentType: "application/json", body: its.answer < 300 ? '{"ok":true}' : '{"error":"exists"}' });
    });
    watch(its.page, true);
    await its.page.goto(`${base}/when/abcd2345`);
    return its;
  };
  /** 算账, tapped */
  const tapped = async (page: Page, more: object = {}) => {
    await page.evaluate(`sessionStorage.setItem("changle.split.table", ${JSON.stringify(JSON.stringify({ ...table, ...more }))}.replace(/}$/, ',"at":' + Date.now() + '}')); location.assign("/split")`);
    await page.locator(".split-key").first().waitFor();
  };
  const onTicket = (page: Page) => page.waitForURL(/\/when\/abcd2345$/, { timeout: 8000 }).then(() => true, () => false);
  const keeps = async (page: Page) => ((await page.evaluate(`localStorage.getItem(${JSON.stringify(KEPT)})`)) === null ? 0 : (await keptBy(page)).held.length);

  for (const [lang, w, h] of [["zh", 390, 664], ["en", 320, 568]] as const) {
    const a = await atTable(lang, w, h);
    const pa = a.page;
    await tapped(pa);
    const all = await pa.evaluate(`document.body.innerText`) as string;
    ok(all.includes("周五火锅") && NAMES.filter((n) => n !== "老王").every((n) => all.includes(n)), `${lang}: 记一笔 at once, called what the gathering was, with everyone in it`);
    ok((await keeps(pa)) === 0, `${lang}: and nothing kept yet`);
    await pa.screenshot({ path: join(out, `table-${lang}-${w}x${h}.png`) });
    const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${lang}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
    // closed, and gone back from: as if it had never been
    await pa.locator(".split-bar button").first().click();
    ok((await onTicket(pa)) && (await keeps(pa)) === 0 && !a.told.length, `${lang}: closed with nothing recorded: the ticket again, and nothing left behind`);
    await tapped(pa);
    await pa.goBack();
    ok((await onTicket(pa)) && (await keeps(pa)) === 0, `${lang}: the phone's own back button does the same`);
    // recorded
    await tapped(pa);
    await type(pa, "212.40");
    await pa.getByRole("button", { name: W.done[lang], exact: true }).click();
    ok(await onTicket(pa), `${lang}: recorded: the ticket again, by itself`);
    const { held, me } = await keptBy(pa);
    const { server, key: opens } = held[0];
    ok(a.told.length === 1 && a.told[0].key === table.key && a.told[0].body.id === server.id && a.told[0].body.key === opens && a.told[0].body.people.join() === "p2,p1,p3,p4,p5,p6", `${lang}: which has heard which ledger it is, what opens it and who is in it`);
    ok(me[server.id] === "p2" && server.members.length === 6, `${lang}: the phone holds it, as 老王`);
    const there = await onServer(pa, server.id, opens);
    ok(there.ledger.entries.length === 1 && there.ledger.name === "周五火锅", `${lang}: and so does the server`);
    // forward again: there is nothing more to do there
    await pa.goForward();
    await pa.locator(".split-cards, #split-list, .split-list").first().waitFor({ timeout: 8000 }).catch(() => undefined);
    ok((await pa.locator(".split-key").count()) === 0 && (await keeps(pa)) === 1, `${lang}: forward again: 两清's list, not a second one to fill in`);

    // a friend, from their own ticket: straight to 结清, as themselves
    const b = await atTable(lang, w, h);
    const pb = b.page;
    await pb.evaluate(`sessionStorage.setItem("changle.split.seat", JSON.stringify({ ledger: ${JSON.stringify(server.id)}, me: "p5", view: "settle", at: Date.now() })); location.assign(${JSON.stringify(`/split/${server.id}#k=${opens}`)})`);
    await pb.locator('.split-tabs .ui-tab[aria-selected="true"]').waitFor();
    await pb.waitForTimeout(700);
    ok((await pb.locator('.split-tabs .ui-tab[aria-selected="true"]').innerText()).trim() === W.settle[lang] && !(await pb.locator("dialog[open]").count()), `${lang}: a friend from their own ticket: 结清 at once, and nobody asks who they are`);
    ok((await keptBy(pb)).me[server.id] === "p5" && !pb.url().includes("#k="), `${lang}: they are Kevin, and the key is off the address`);
    await pb.screenshot({ path: join(out, `table-seat-${lang}-${w}x${h}.png`) });

    // 再记一笔 there: 记一笔 alone, of that day, and then the ticket again; the first time in the ledger on this phone, too
    const d = await atTable(lang, w, h);
    const pd = d.page;
    const night = localDay(Date.now() - 864e5);
    const more = () => pd.evaluate(`sessionStorage.setItem("changle.split.seat", JSON.stringify({ ...${JSON.stringify({ ledger: server.id, me: "p6", view: "add", day: night })}, at: Date.now() })); location.assign(${JSON.stringify(`/split/${server.id}#k=${opens}`)})`);
    const spent = async () => (await onServer(pd, server.id, opens)).ledger.entries;
    const before = (await spent()).length;
    await more();
    await pd.locator(".split-key").first().waitFor();
    await pd.waitForTimeout(500);
    ok((await pd.locator(".split-tabs").count()) === 0 && (await pd.locator(".split-bar").innerText()).includes(table.name), `${lang}: 再记一笔: 记一笔 at once, called what the gathering was`);
    await pd.screenshot({ path: join(out, `table-more-${lang}-${w}x${h}.png`) });
    await type(pd, "36");
    await pd.getByRole("button", { name: W.done[lang], exact: true }).click();
    ok(await onTicket(pd), `${lang}: recorded: the ticket again`);
    const now = await spent();
    const it = now.at(-1) as unknown as { amount: number; payer: string; date?: string; split: { how: string; among: string[] } };
    ok(now.length === before + 1 && it.amount === 3600 && it.payer === "p6" && it.date === night && it.split.how === "equal" && it.split.among.length === NAMES.length, `${lang}: with the rest on the server: what they paid, for everyone, on that day`);
    await more();
    await pd.locator(".split-key").first().waitFor();
    await pd.locator(".split-bar button").first().click();
    ok((await onTicket(pd)) && (await spent()).length === before + 1, `${lang}: closed with nothing recorded: the ticket again`);
    await more();
    await pd.locator(".split-key").first().waitFor();
    await pd.waitForTimeout(500);
    await pd.goBack();
    ok(await onTicket(pd), `${lang}: the phone's own back button does the same, in one step`);
    await a.ctx.close();
    await b.ctx.close();
    await d.ctx.close();
  }

  // the ticket was being read in English, on a phone that speaks Chinese: so is 记一笔, and what's said after it
  const f = await atTable("zh");
  await tapped(f.page, { lang: "en" });
  ok((await f.page.getByRole("button", { name: W.done.en, exact: true }).count()) === 1 && (await f.page.locator("html").getAttribute("lang")) === "en", "read in English on the ticket: in English here too");
  await f.ctx.close();

  // another ledger is on the ticket already
  const c = await atTable("zh");
  c.answer = 409;
  await tapped(c.page);
  await type(c.page, "60");
  await button(c.page, "done").click();
  await c.page.waitForURL(/\/split\/[\w-]+$/);
  await c.page.getByText(t("tableOther")).waitFor();
  ok((await c.page.locator(".split-row").count()) > 0, "another ledger is on the ticket already: said, on this one's own page, with what was recorded in it");
  await c.page.goBack();
  ok(await onTicket(c.page), "and back from there is the ticket");
  await c.ctx.close();

  // no signal
  const d = await atTable("zh");
  await tapped(d.page);
  await d.ctx.route(API, (route) => route.abort("internetdisconnected"));
  await type(d.page, "60");
  await button(d.page, "done").click();
  await d.page.waitForURL(/\/split\/[\w-]+$/, { timeout: 12_000 });
  ok(!d.told.length && (await keeps(d.page)) === 1, "with no signal: recorded on the phone, on the ledger's own page, and the ticket not told yet");
  await d.ctx.unroute(API);
  await d.page.evaluate(`dispatchEvent(new Event("online"))`);
  for (let i = 0; i < 40 && !d.told.length; i++) await d.page.waitForTimeout(250);
  ok(d.told.length === 1 && d.told[0].body.people.length === 6, "up from the basement with that page still open: the ticket hears of it");
  await d.ctx.close();

  // the receipt first: the ledger starts with it, is on the server before the photo is, and goes with it when closed
  const e = await atTable("zh", 390, 664, true);
  await tapped(e.page);
  await e.page.locator(".split-note-row input[type=file]").setInputFiles({ name: "receipt.pdf", mimeType: "application/pdf", buffer: aPdf("receipt:42.50 CAD Tim Hortons") });
  await e.page.waitForFunction(`document.querySelector(".split-amount, .split-figure")?.textContent?.includes("42.50")`, undefined, { timeout: 20_000 });
  ok((await keeps(e.page)) === 1, "a receipt first: the ledger starts with it, and the amount is read off it");
  const { server: begun, key: with_ } = (await keptBy(e.page)).held[0];
  await e.page.locator(".split-bar button").first().click();
  ok((await onTicket(e.page)) && (await keeps(e.page)) === 0, "closed all the same: nothing on the phone");
  for (let i = 0; i < 20 && (await onServer(e.page, begun.id, with_)).seq !== -1; i++) await e.page.waitForTimeout(200);
  ok((await onServer(e.page, begun.id, with_)).seq === -1 && !e.told.length, "nor on the server");
  await tapped(e.page);
  await e.page.locator(".split-note-row input[type=file]").setInputFiles({ name: "receipt.pdf", mimeType: "application/pdf", buffer: aPdf("receipt:42.50 CAD Tim Hortons") });
  await e.page.waitForFunction(`document.querySelector(".split-amount, .split-figure")?.textContent?.includes("42.50")`, undefined, { timeout: 20_000 });
  await button(e.page, "done").click();
  ok((await onTicket(e.page)) && e.told.length === 1, "and kept, with its receipt: the ticket hears of it");
  const kept = (await keptBy(e.page)).held[0];
  ok((await filesOn(e.page, kept.server.id, kept.key)).files.length === 1, "the receipt is with it on the server");
  await e.ctx.close();
}

// ---------- movein: 从 Splitwise 搬过来 ----------
/** A group's file from Splitwise becomes a ledger where everyone stands as they did (splitwise.ts; its sums are tests/split-movein.test.ts's). */
async function movingIn() {
  if (!local) {
    console.log("movein: skipped (it starts ledgers, so it needs the server on this machine)");
    return;
  }
  const HEAD = "Date,Description,Category,Cost,Currency,Steve Jiang,小王,Amy Wong,Jason\n\n";
  const file = (name: string, body: string) => ({ name, mimeType: "text/csv", buffer: Buffer.from(body, "utf8") });
  const trip = file(
    "whistler-trip_2026-12-20_export.csv",
    `${HEAD}2026-12-12,Cabin,Hotel,840.00,CAD,630.00,-210.00,-210.00,-210.00
2026-12-12,"Dinner, at Araxi",Dining out,248.00,CAD,-62.00,186.00,-62.00,-62.00
2026-12-13,加油,Gas/fuel,72.35,CAD,-18.09,-18.09,54.27,-18.09
2026-12-13,Groceries,Groceries,100.00,CAD,-20.00,-30.00,-50.00,100.00
2026-12-14,Jason paid Steve J.,Payment,60.00,CAD,-60.00,0.00,0.00,60.00

2026-12-20,Total balance, , ,CAD,469.91,-72.09,-267.73,-130.09
`,
  );
  for (const [lang, width, height] of [["zh", 390, 664], ["en", 320, 568]] as const) {
    const t = (w: Word) => W[w][lang];
    const a = await phone(width, height, lang);
    const pa = await a.newPage();
    watch(pa, true);
    await pa.goto(`${base}/split`);
    await pa.getByRole("button", { name: t("start"), exact: true }).first().click();
    const sheet = pa.getByRole("dialog");
    const way = sheet.getByRole("button", { name: t("moveIn") });
    await way.scrollIntoViewIfNeeded();
    await pa.waitForTimeout(500);
    await pa.screenshot({ path: join(out, `movein-0-${lang}-${width}x${height}.png`) });
    await way.click();
    await sheet.getByText(t("moveInWhy")).waitFor();
    await pa.waitForTimeout(500);
    const go = sheet.locator(".ui-sheet-footer .ui-button-primary");
    ok((await go.innerText()).trim() === t("moveInChoose") && (await sheet.locator(".split-steps li").count()) === 3, `${lang}: how to get it, in three lines, and one button`);
    await pa.screenshot({ path: join(out, `movein-1-${lang}-${width}x${height}.png`) });
    const pick = sheet.locator('input[type="file"]');
    await pick.setInputFiles(file("notes.csv", "Name,Phone\nA,1\n"));
    await sheet.getByText(t("moveInNotIt")).waitFor();
    ok(true, `${lang}: another file says it isn't one, and asks again`);
    await pick.setInputFiles(trip);
    await sheet.locator(".split-seats.is-picking").waitFor();
    await pa.waitForTimeout(600);
    const seats = async () => (await sheet.locator(".split-seat").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim());
    const stood = (await sheet.locator(".split-seat-stands").allInnerTexts()).map((x) => x.trim());
    ok(stood.join(" ") === "+$469.91 −$72.09 −$267.73 −$130.09", `${lang}: everyone, with what they stood at: ${(await seats()).join(" | ")}`);
    ok((await sheet.locator("input:not([type=file])").inputValue()) === "Whistler trip" && !!(await sheet.locator(".is-world-snow").count()), `${lang}: called what its file is, on the snowy mountain`);
    ok(await go.isDisabled(), `${lang}: ${(await go.innerText()).trim()}`);
    await pa.screenshot({ path: join(out, `movein-2-${lang}-${width}x${height}.png`) });
    await sheet.locator(".split-seat").first().click();
    ok((await go.innerText()).trim() === t("moveInDo") && (await go.isEnabled()), `${lang}: a tap says which one you are`);
    await sheet.locator(".split-move-sum").scrollIntoViewIfNeeded();
    await pa.waitForTimeout(300);
    console.log(`     ${(await sheet.locator(".split-move-sum").innerText()).replace(/\s+/g, " ")}`);
    await pa.screenshot({ path: join(out, `movein-3-${lang}-${width}x${height}.png`) });
    const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${lang}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
    await go.click();
    await pa.locator("#split-list .split-row").first().waitFor({ state: "attached" });
    await pa.getByRole("dialog").getByText(say(lang, "inviteTitle")).first().waitFor();
    ok(true, `${lang}: its page is up, with the invitation open`);
    await pa.waitForFunction(`(() => { const h = JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0]; return h.made && h.waiting.length === 0; })()`);
    const held = (await keptBy(pa)).held[0];
    ok(held.server.entries.length === 5 && !held.lost.length, `${lang}: all five are on the server, none refused`);
    await pa.keyboard.press("Escape");
    await closed(pa);
    await pa.waitForTimeout(900);
    await pa.screenshot({ path: join(out, `movein-4-${lang}-${width}x${height}.png`) });
    const now = (await pa.locator(".split-seats .split-seat-stands").allInnerTexts()).map((x) => x.trim());
    ok(now.join(" ") === stood.join(" "), `${lang}: and everyone stands there: ${now.join(" ")}`);
    await a.close();
  }

  // six hundred lines, some of them in yen: moved at once, and all of them taken by the server
  const a = await phone(390, 664, "zh");
  await a.route("**/fx", (r) => r.fulfill({ json: { rates: { USD: 1, CAD: 1.4, JPY: 150, CNY: 7.1 }, at: Date.now(), source: "a stand-in" } }));
  const pa = await open(a, true);
  await pa.goto(`${base}/split`);
  await pa.getByRole("button", { name: W.start.zh, exact: true }).first().click();
  const sheet = pa.getByRole("dialog");
  await sheet.getByRole("button", { name: W.moveIn.zh }).click();
  const many = Array.from({ length: 600 }, (_, i) => (i % 5 ? `2026-${String(1 + (i % 11)).padStart(2, "0")}-15,Lunch ${i},Dining out,40.00,CAD,-10.00,30.00,-10.00,-10.00` : `2026-03-15,Ramen ${i},Dining out,4000,JPY,3000,-1000,-1000,-1000`)).join("\n");
  await sheet.locator('input[type="file"]').setInputFiles(file("export.csv", `${HEAD}${many}\n2026-03-16,Tuk-tuk,Taxi,300,LKR,225,-75,-75,-75\n`));
  await sheet.locator(".split-seats.is-picking").waitFor();
  await sheet.getByText(say("zh", "moveInStrange", { n: 1, codes: "LKR" })).waitFor();
  await sheet.locator(".split-seat").nth(1).click();
  console.log(`     ${(await sheet.locator(".split-move-sum").innerText()).replace(/\s+/g, " ")}`);
  await pa.screenshot({ path: join(out, "movein-many-zh-390x664.png") });
  const began = Date.now();
  await sheet.locator(".ui-sheet-footer .ui-button-primary").click();
  await pa.locator("#split-list .split-row").first().waitFor({ state: "attached" });
  const shown = Date.now() - began;
  await pa.waitForFunction(`(() => { const h = JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0]; return h.made && h.waiting.length === 0; })()`, undefined, { timeout: 30000 });
  const held = (await keptBy(pa)).held[0];
  ok(held.server.entries.length === 600 && !held.lost.length, `600 lines: its page after ${shown} ms, all of them on the server after ${Date.now() - began} ms`);
  await a.close();
}

// ---------- trips: the money of the places people go ----------
async function trips() {
  if (!local) {
    console.log("trips: skipped (it starts ledgers, so it needs the server on this machine)");
    return;
  }
  /** Everything it did is on the server, and none of it was refused. */
  const kept = async (page: Page) => {
    await page.waitForFunction(`(() => { const h = JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0]; return h.made && h.waiting.length === 0 && !h.lost.length; })()`);
    return (await keptBy(page)).held[0].server as { currency: string; entries: { amount: number; paidIn?: { currency: string; amount: number; rate: string } }[] };
  };
  const cut = (page: Page) => page.evaluate(`(() => { const t = document.querySelector(".split-bar-title"); return t.scrollWidth - t.clientWidth; })()`);
  // a phone in Cancún, on a ledger in Canadian dollars
  for (const [lang, width, height] of [["zh", 320, 568], ["en", 390, 664]] as const) {
    const w = (k: Word) => W[k][lang];
    const a = await phone(width, height, lang, "reduce", undefined, undefined, "America/Cancun");
    const pa = await a.newPage();
    watch(pa, true);
    await pa.goto(`${base}/split`);
    await pa.getByRole("button", { name: w("start"), exact: true }).first().click();
    const sheet = pa.getByRole("dialog");
    await sheet.locator("input").first().fill(lang === "zh" ? "坎昆" : "Cancun");
    await sheet.locator("#split-who-me").fill("Me");
    await sheet.locator("#split-who-else").fill("Ana, Bo,");
    await sheet.getByRole("button", { name: w("startIt"), exact: true }).click();
    await pastInvite(pa);
    await pa.getByRole("button", { name: w("addExpense"), exact: true }).click();
    const here = pa.locator(".split-here");
    await here.waitFor();
    const offer = (await here.getAttribute("aria-label"))!;
    ok(offer === (lang === "zh" ? "在墨西哥？用比索" : "In Mexico? Use MXN"), `${lang}: ${offer}`);
    await type(pa, "250");
    await here.click();
    const comes = pa.locator(".split-add-comes");
    await comes.waitFor();
    ok((await pa.locator(".split-add-amount output").textContent()) === "MX$250.00" || (await pa.locator(".split-add-amount output").textContent()) === "MX$250", `${lang}: in pesos: ${await pa.locator(".split-add-amount output").textContent()}, ${(await comes.innerText()).replace(/\s+/g, " ")}`);
    ok((await cut(pa)) === 0, `${lang}: ${(await pa.locator(".split-currency").innerText()).trim().replace(/\s+/g, " ")} in the corner, and the title whole`);
    await pa.screenshot({ path: join(out, `trips-pesos-${lang}-${width}x${height}.png`) });
    await pa.locator(".split-currency button").click();
    const pills = sheet.locator(".split-pills .ui-pill");
    ok((await pills.count()) === 12, `${lang}: the pesos of where it is are among the eleven at hand`);
    await sheet.getByRole("button", { name: w("moreCurrencies"), exact: true }).click();
    ok((await pills.count()) === 36, `${lang}: 更多 brings the others: ${(await pills.allInnerTexts()).slice(12).map((x) => x.trim()).join(" ")}`);
    await pa.waitForTimeout(300);
    await pa.screenshot({ path: join(out, `trips-more-${lang}-${width}x${height}.png`) });
    const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${lang}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
    // the longest name there is, and the title stays whole
    await sheet.getByRole("button", { name: lang === "zh" ? "马来西亚林吉特" : "MYR", exact: true }).click();
    await closed(pa);
    ok((await cut(pa)) === 0, `${lang}: ${(await pa.locator(".split-currency").innerText()).trim().replace(/\s+/g, " ")}: the title still whole`);
    await pa.getByRole("button", { name: w("done"), exact: true }).click();
    await pa.locator(".split-keys").waitFor({ state: "hidden" });
    const [e] = (await kept(pa)).entries;
    ok(e.paidIn?.currency === "MYR" && e.paidIn.amount === 25000 && e.amount > 0, `${lang}: kept on the server in ringgit, and in dollars: ${JSON.stringify(e.paidIn)} ${e.amount}`);
    await pa.getByRole("button", { name: w("addExpense"), exact: true }).click();
    await pa.locator(".split-currency button").click();
    ok((await pills.nth(1).innerText()).trim() === (lang === "zh" ? "马来西亚林吉特" : "MYR"), `${lang}: next time it is the second one there, after the ledger's own`);
    await a.close();
  }

  // a ledger that settles in baht, and dong in one sentence
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await pa.goto(`${base}/split`);
  await button(pa, "start").first().click();
  const sheet = pa.getByRole("dialog");
  await sheet.locator("input").first().fill("曼谷五天");
  await sheet.locator("#split-who-else").fill("小美，");
  await sheet.locator(".split-choice > button", { hasText: t("settleIn") }).click();
  await sheet.getByRole("button", { name: t("moreCurrencies"), exact: true }).click();
  await sheet.getByRole("button", { name: "泰铢", exact: true }).click();
  await pa.waitForTimeout(300);
  await pa.screenshot({ path: join(out, "trips-start-zh-390x664.png") });
  await sheet.getByRole("button", { name: t("startIt"), exact: true }).click();
  await pastInvite(pa);
  await spend(pa, "320");
  await pa.locator(".split-dock .split-dock-way", { hasText: t("waySentence") }).click();
  await sheet.locator("textarea").fill("机票 一百二十万越南盾 小美");
  // (its row is there once today's rate is)
  await sheet.locator(".split-say-rows > li").first().waitFor();
  const said = (await sheet.locator(".split-say-rows > li").allInnerTexts()).join().replace(/\s+/g, " ");
  ok(said.includes("小美付") && said.includes("₫1,200,000") && said.includes("฿"), `a sentence in dong: ${said}`);
  await sheet.locator(".ui-sheet-footer .ui-button-primary").click();
  await closed(pa);
  const l = await kept(pa);
  ok(l.currency === "THB" && l.entries.length === 2 && l.entries[1].paidIn?.currency === "VND" && l.entries[1].paidIn.amount === 1_200_000, `the server keeps a ledger in baht: ${JSON.stringify(l.entries.map((e) => [e.amount, e.paidIn]))}`);
  await pa.waitForTimeout(2500);
  await pa.screenshot({ path: join(out, "trips-baht-zh-390x664.png") });
  await a.close();
}

// ---------- moment: 两清时刻 ----------
/**
 * 两清时刻 (2026-12-02): the last transfer marked, the seal comes down in red ink with a thud the
 * phone can feel; the bar's button is then 发两清图, and the picture it opens is a poster: the seal,
 * the ledger's name, what it came to. In English on the narrowest phone too.
 */
async function momenting() {
  if (!local) {
    console.log("moment: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  // (what the phone was asked to vibrate)
  // (as text: a function written here would carry the build's helpers into the page)
  await a.addInitScript({ content: `window.buzzed = []; Object.defineProperty(navigator, "vibrate", { configurable: true, value: function (p) { window.buzzed.push(p); return true; } });` });
  const pa = await open(a, true);
  await start(pa, "惠斯勒周末", ["阿甲", "阿乙"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pa, "90");
  const buzz = async () => (await pa.evaluate(() => (window as unknown as { buzzed: unknown[] }).buzzed)) as unknown[];
  ok((await buzz()).at(-1) === 12, "记好了: a tick you feel as it lands (12 ms)");
  // the list: its card has its people's faces, and owing, no seal
  await pa.goto(`${base}/split`);
  const owing = pa.locator(MINE, { hasText: "惠斯勒周末" });
  await owing.waitFor();
  ok((await owing.locator(".split-crew-pile .split-face").count()) === 3 && (await owing.locator(".split-ledger-seal").count()) === 0, "in the list, still owing: its three faces, no seal");
  await owing.click();
  await pa.getByRole("tab", { name: t("settle") }).click();
  ok((await button(pa, "sendPicture").count()) === 1 && (await button(pa, "momentSend").count()) === 0, "still owing: the bar sends the plan");
  for (let i = 0; i < 4; i++) {
    const next = pa.locator(".split-rows").first().locator(".split-row", { hasNotText: t("paid") });
    if (!(await next.count())) break;
    await next.first().click();
    await marking(pa).click();
    await closed(pa);
  }
  await pa.locator(".split-square.is-stamping").waitFor({ timeout: 2000 });
  await pa.waitForTimeout(700);
  const buzzed = await buzz();
  ok(buzzed.filter((x) => x === 12).length === 2, `each of the two transfers marked ticks too (${JSON.stringify(buzzed.slice(-4))})`);
  const ink = await pa.locator(".split-seal").evaluate((e) => getComputedStyle(e).color);
  ok(JSON.stringify(buzzed.at(-1)) === JSON.stringify([24, 40, 12]) && ink === "rgb(255, 107, 94)", `the last one marked: the seal comes down in red ink (${ink}) and the phone thuds (${JSON.stringify(buzzed.at(-1))})`);
  await pa.screenshot({ path: join(out, "moment-stamped-zh-390x664.png") });
  await button(pa, "momentSend").click();
  const sheet = pa.getByRole("dialog");
  const img = sheet.locator(".split-picture img");
  await img.waitFor({ timeout: 15_000 });
  const poster = await img.evaluate((e) => ({ w: (e as HTMLImageElement).naturalWidth, h: (e as HTMLImageElement).naturalHeight, alt: (e as HTMLImageElement).alt, src: (e as HTMLImageElement).src }));
  ok(poster.w === 1080 && poster.h === 1440 && poster.alt.split("\n")[0] === "惠斯勒周末" && poster.alt.includes(say("zh", "momentSpent", { amount: "$90.00" })) && poster.alt.includes(say("zh", "momentTransfers", { n: 2 })), `发两清图: a poster, 1080 by 1440, that says the ledger, what it came to and how few transfers (${poster.alt.split("\n").join(" / ")})`);
  writeFileSync(join(out, "moment-poster-zh.png"), Buffer.from(poster.src.split(",")[1], "base64"));
  // (on the poster: its world, lit, with the seal's red ink on its edge; light words under it; and the code's paper at the foot)
  // (no functions of its own inside: the build would carry its helpers into the page)
  const inked = await img.evaluate((e) => {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1440;
    const x = c.getContext("2d")!;
    x.drawImage(e as HTMLImageElement, 0, 0);
    const share = { world: 0, red: 0, name: 0, sum: 0, paper: 0 };
    const places: [keyof typeof share, number, number, number, number][] = [["world", 220, 160, 420, 520], ["red", 634, 479, 300, 300], ["name", 300, 900, 480, 70], ["sum", 300, 996, 480, 44], ["paper", 76, 1204, 160, 160]];
    for (const [what, left, top, width, height] of places) {
      const at = x.getImageData(left, top, width, height).data;
      for (let i = 0; i < at.length; i += 4) {
        const [r, g, b] = [at[i], at[i + 1], at[i + 2]];
        if (what === "red" ? r > 200 && g < 140 && b < 130 : what === "world" ? r + g + b > 240 : r > 200 && g > 200 && b > 200) share[what] += 4 / at.length;
      }
    }
    return share;
  });
  const part = (n: number) => `${(n * 100).toFixed(1)}%`;
  ok(inked.world > 0.3 && inked.red > 0.1 && inked.name > 0.06 && inked.sum > 0.06 && inked.paper > 0.4, `and it is painted so: its world lit (${part(inked.world)}), red ink where the seal is (${part(inked.red)}), the name under it (${part(inked.name)}), then what it came to (${part(inked.sum)}), and the code on its paper (${part(inked.paper)})`);
  await pa.waitForTimeout(300);
  await pa.screenshot({ path: join(out, "moment-sheet-zh-390x664.png") });
  const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
  ok(!found.length, `两清图's sheet: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  await sheet.getByRole("button", { name: t("ok"), exact: true }).click();
  await closed(pa);
  // in English, on the narrowest phone
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await pa.getByRole("tab", { name: say("en", "settle") }).click();
  ok((await pa.locator(".split-square.is-stamping").count()) === 0, "opened again already square: the seal is simply there");
  await pa.getByRole("button", { name: say("en", "momentSend"), exact: true }).click();
  await img.waitFor({ timeout: 15_000 });
  const en = await img.evaluate((e) => ({ alt: (e as HTMLImageElement).alt, src: (e as HTMLImageElement).src }));
  writeFileSync(join(out, "moment-poster-en.png"), Buffer.from(en.src.split(",")[1], "base64"));
  await pa.waitForTimeout(300);
  await pa.screenshot({ path: join(out, "moment-sheet-en-320x568.png") });
  const fits = await pa.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll("dialog[open] *")].every((e) => e.closest(".ui-visually-hidden") || e.getBoundingClientRect().right <= window.innerWidth + 0.5));
  ok(en.alt.includes(say("en", "momentSpent", { amount: "$90.00" })) && fits, `in English (${en.alt.split("\n").slice(2, 4).join(" / ")}), and on a 320 phone it fits`);
  // the list of ledgers: its card has its people's faces, and squared, the little red seal
  await pa.getByRole("dialog").getByRole("button", { name: say("en", "ok"), exact: true }).click();
  await closed(pa);
  await pa.goto(`${base}/split`);
  const card = pa.locator(MINE, { hasText: "惠斯勒周末" });
  await card.waitFor();
  const look = await card.evaluate((e) => ({ faces: e.querySelectorAll(".split-crew-pile .split-face").length, seal: e.querySelector(".split-ledger-seal")?.textContent ?? "", wide: e.getBoundingClientRect().right <= window.innerWidth + 0.5 && [...e.querySelectorAll("*")].every((x) => x.getBoundingClientRect().right <= window.innerWidth + 0.5) }));
  ok(look.faces === 3 && look.seal === "两清" && look.wide, `its card in the list: the three faces, the seal (${look.seal}), and on a 320 phone it fits`);
  await pa.screenshot({ path: join(out, "moment-ledgers-en-320x568.png") });
  await a.close();
}

// ---------- graph: 结清关系图 ----------
/**
 * 结清关系图 (2026-12-02): over the plan's list, who pays whom as a picture: those who pay on the
 * left, those paid on the right, a curve each with its amount, faint once paid; nothing crossing in
 * a plan as plain as this one, every amount clear of the others; in English at 320 it fits.
 */
async function graphing() {
  if (!local) {
    console.log("graph: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "关系图", ["阿甲", "阿乙", "阿丙"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pa, "90");
  // (阿甲 paid one too: said in a sentence)
  await button(pa, "addExpense").click();
  await pa.locator(".split-add-hint", { hasText: t("sentenceOpen") }).click();
  await pa.getByRole("dialog").locator("textarea").fill("午饭 60 阿甲付的 大家平分");
  await pa.getByRole("dialog").locator("textarea").press("Enter");
  await closed(pa);
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await pa.getByRole("tab", { name: t("settle") }).click();
  const graph = pa.locator("svg.split-graph");
  await graph.waitFor();
  const drawn = await graph.evaluate((svg) => {
    const box = svg.getBoundingClientRect();
    const labels = [...svg.querySelectorAll(".split-graph-label > rect:first-child")].map((r) => r.getBoundingClientRect());
    let clash = 0;
    for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) if (labels[i].left < labels[j].right && labels[j].left < labels[i].right && labels[i].top < labels[j].bottom && labels[j].top < labels[i].bottom) clash++;
    return {
      nodes: [...svg.querySelectorAll(".split-graph-node")].map((g) => g.querySelector(".split-graph-name")?.textContent),
      edges: svg.querySelectorAll(".split-graph-edge").length,
      amounts: [...svg.querySelectorAll(".split-graph-label text")].map((t) => t.textContent),
      clash,
      inside: [...svg.querySelectorAll("*")].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 0.5 && e.getBoundingClientRect().left >= -0.5),
      hidden: svg.getAttribute("aria-hidden"),
      wide: Math.round(box.width),
    };
  });
  const rows = await pa.locator(".split-rows").first().locator(".split-row").count();
  ok(drawn.edges === rows && drawn.edges >= 2 && drawn.amounts.length === rows && drawn.clash === 0 && drawn.inside && drawn.hidden === "true", `over the list, the picture: ${drawn.nodes.join(", ")}; ${drawn.edges} curves (${drawn.amounts.join(", ")}), no amount on another, all inside the page (${drawn.wide}px), and not read out (the list says it)`);
  await pa.waitForTimeout(300);
  await pa.screenshot({ path: join(out, "graph-zh-390x664.png") });
  const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
  ok(!found.length, `the settle page with its picture: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  // a face in it, tapped: that one's own sums. Nothing is marked by it
  const jia = (await keptBy(pa)).held[0].server.members.find((m) => m.name === "阿甲")!.id;
  const grip = graph.locator(`.split-graph-node[data-member="${jia}"] .split-graph-grip`);
  const box = (await grip.boundingBox())!;
  await pa.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await pa.getByRole("dialog").locator(".split-statement").waitFor({ timeout: 5000 });
  ok(box.width >= 44 && box.height >= 44 && (await pa.getByRole("dialog").locator("h2").innerText()).trim() === "阿甲" && (await pa.getByRole("dialog").count()) === 1, `阿甲's face, tapped (${Math.round(box.width)}x${Math.round(box.height)}): what they paid, their share, and how it adds up`);
  await pa.keyboard.press("Escape");
  await closed(pa);
  ok((await graph.locator(".is-paid").count()) === 0, "and nothing is marked by that");
  // one marked: its curve goes faint
  await pa.locator(".split-rows").first().locator("button.split-row").first().click();
  await marking(pa).click();
  await closed(pa);
  await pa.waitForTimeout(300);
  ok((await graph.locator(".split-graph-edge.is-paid").count()) === 1 && (await graph.locator(".split-graph-label.is-paid").count()) === 1, "one marked paid: its curve and its amount go faint");
  // in English, on the narrowest phone
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await pa.getByRole("tab", { name: say("en", "settle") }).click();
  await graph.waitFor();
  await pa.waitForTimeout(300);
  await pa.screenshot({ path: join(out, "graph-en-320x568.png") });
  const fits = await graph.evaluate((svg) => [...svg.querySelectorAll("*")].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 0.5 && e.getBoundingClientRect().left >= -0.5));
  ok(fits, "in English on a 320 phone the picture fits");
  await a.close();
}

// ---------- crowd: 结清关系图 of a big table ----------
/**
 * A big table (Steve, 2026-12-25: fourteen of them, and only the six who pay him in the picture). Everybody is in it,
 * whoever looks: names beside their faces, the amounts under each other, nothing on anything else, whole on a phone's
 * screen; an amount pushed across is paid and stays; through one person the same; by a 查看链接 the same; in English on
 * the narrowest phone; axe. And what 发结清图 sends of it is about a screen long, where it was more than two.
 */
async function crowding() {
  if (!local) {
    console.log("crowd: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const a = await phone(393, 852, "zh");
  await a.grantPermissions(["clipboard-read", "clipboard-write"]);
  const pa = await open(a, true);
  const others = ["小美", "阿杰", "老王", "小林", "阿强", "阿芳", "Kevin", "Jason", "Bartholomew", "欧阳娜娜", "小雨", "Leo", "小周"];
  await start(pa, "跨年大餐", others);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pa, "723");
  await button(pa, "addExpense").click();
  await pa.locator(".split-add-hint", { hasText: t("sentenceOpen") }).click();
  await pa.getByRole("dialog").locator("textarea").fill("晚饭 516.60 小美付的 大家平分");
  await pa.getByRole("dialog").locator("textarea").press("Enter");
  await closed(pa);
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await pa.getByRole("tab", { name: t("settle") }).click();
  /** who is drawn, the lines, and whatever lies on something else (as it is on the glass) */
  const seen = (page: Page) =>
    page.locator("svg.split-graph").evaluate((svg) => {
      const boxes = [...svg.querySelectorAll(".split-graph-dot, .split-graph-name, .split-graph-label > rect:first-child")].map((e) => ({ e, r: e.getBoundingClientRect() }));
      const on: string[] = [];
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const [p, q] = [boxes[i].r, boxes[j].r];
          if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) on.push(`${boxes[i].e.textContent || boxes[i].e.getAttribute("class")} / ${boxes[j].e.textContent || boxes[j].e.getAttribute("class")}`);
        }
      const all = svg.getBoundingClientRect();
      return {
        names: [...svg.querySelectorAll(".split-graph-name")].map((n) => n.textContent ?? ""),
        lines: svg.querySelectorAll(".split-graph-edge").length,
        paid: svg.querySelectorAll(".split-graph-label.is-paid").length,
        on,
        inside: boxes.every(({ r }) => r.left >= -0.5 && r.right <= window.innerWidth + 0.5),
        tall: Math.round(all.height),
        small: Math.round(Math.min(...[...svg.querySelectorAll("text")].map((x) => (parseFloat(getComputedStyle(x).fontSize) * all.width) / (svg as SVGSVGElement).viewBox.baseVal.width)) * 10) / 10,
      };
    });
  await pa.locator("svg.split-graph").waitFor();
  await nap(400);
  const few = await seen(pa);
  const rows = await pa.locator(".split-due").count();
  ok(few.names.length === 14 && new Set(few.names).size === 14 && few.lines === rows && rows === 13, `fourteen at the table: all of them in the picture (${few.names.length}), and every one of its ${rows} transfers (${few.lines})`);
  ok(!few.on.length && few.inside && few.tall < 600, `nothing on anything else${few.on.length ? `: ${few.on.slice(0, 4).join("; ")}` : ""}, inside the page, and whole on a phone's screen (${few.tall}px tall)`);
  ok((await pa.getByText("图里只画").count()) === 0, "nothing under it says that somebody was left out");
  await pa.screenshot({ path: join(out, "crowd-zh-393x852.png") });
  const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
  ok(!found.length, `nothing found by axe${found.length ? `\n     ${found.slice(0, 4).join("\n     ")}` : ""}`);
  /** 发结清图: how large what goes to the group comes out, and it kept beside the screens */
  const sent = async (name: string) => {
    await button(pa, "sendPicture").click();
    const picture = pa.getByRole("dialog").locator(".split-picture img");
    await picture.waitFor({ timeout: 15_000 });
    const png = (await picture.evaluate((img) => {
      const { naturalWidth: w, naturalHeight: h } = img as HTMLImageElement;
      const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
      canvas.getContext("2d")?.drawImage(img as HTMLImageElement, 0, 0);
      return { src: canvas.toDataURL("image/png"), w, h, alt: (img as HTMLImageElement).alt };
    })) as { src: string; w: number; h: number; alt: string };
    writeFileSync(join(out, name), Buffer.from(png.src.slice(png.src.indexOf(",") + 1), "base64"));
    await pa.keyboard.press("Escape");
    await closed(pa);
    return png;
  };
  const group = await sent("crowd-sent-zh.png");
  ok(group.w === 1080 && group.h < 2.35 * group.w, `what goes to the group has all thirteen on about one screen of a phone (${group.w}x${group.h}; it was more than two)`);
  // someone who only looks, by the link: the same picture (it was none at all)
  await button(pa, "viewLink").click();
  await pa.getByRole("dialog").getByRole("button", { name: re(t("copyLink")) }).first().click();
  const link = (await pa.evaluate(() => navigator.clipboard.readText())).split("\n").pop() ?? "";
  await pa.keyboard.press("Escape");
  await closed(pa);
  const b = await phone(360, 740, "zh");
  const pb = await b.newPage();
  watch(pb, true);
  await pb.goto(link);
  await lookingAs(pb);
  await pb.getByRole("tab", { name: t("settle") }).click();
  await pb.locator("svg.split-graph").waitFor();
  await nap(400);
  const looked = await seen(pb);
  ok(looked.names.length === 14 && looked.lines === 13 && !looked.on.length && looked.inside, `by a 查看链接, on a smaller phone: the same fourteen and thirteen (${looked.names.length}, ${looked.lines})${looked.on.length ? `: ${looked.on.slice(0, 4).join("; ")}` : ""}`);
  await b.close();
  // through one person
  await pa.getByRole("button", { name: t("wayHub"), exact: true }).or(pa.getByRole("radio", { name: t("wayHub"), exact: true })).or(pa.getByRole("tab", { name: t("wayHub"), exact: true })).first().click();
  await nap(1200);
  const one = await seen(pa);
  ok(one.names.length === 14 && one.lines === 13 && !one.on.length && one.inside && one.small >= 10, `都转给一个人: all fourteen again${one.on.length ? `: ${one.on.slice(0, 4).join("; ")}` : ""}, nothing smaller than ${one.small}px`);
  const all = await sent("crowd-one-sent-zh.png");
  ok(all.w === 1080 && all.h < 2.35 * all.w, `and what goes to the group (${all.w}x${all.h})`);
  await pa.evaluate(() => window.scrollTo(0, 0));
  await pa.screenshot({ path: join(out, "crowd-one-zh-393x852.png") });
  await pa.setViewportSize({ width: 320, height: 568 });
  await nap(400);
  const narrow = await seen(pa);
  ok(!narrow.on.length && narrow.inside, `on the narrowest phone too${narrow.on.length ? `: ${narrow.on.slice(0, 4).join("; ")}` : ""}`);
  await pa.screenshot({ path: join(out, "crowd-one-zh-320x568.png") });
  await pa.setViewportSize({ width: 393, height: 852 });
  await nap(300);
  // an amount in the middle of them, pushed across by a finger: that one is paid, and everybody stays
  const pill = pa.locator(".split-graph-label[data-push]").nth(6);
  const key = await pill.getAttribute("data-push");
  await pa.evaluate(() => window.scrollTo(0, 0));
  const at = (await pill.locator("rect").first().boundingBox())!;
  const f = await finger(pa);
  const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];
  await f.down(x, y);
  await f.to(x + 12, y, 2, 16);
  await f.to(x + 118, y + 4, 9, 16);
  await pa.screenshot({ path: join(out, "crowd-push-zh-393x852.png") });
  await nap(120);
  await f.up();
  await nap(900);
  const after = await seen(pa);
  ok(after.paid === 1 && after.names.length === 14 && after.lines === 13 && !after.on.length && (await pa.locator(`.split-graph-label[data-push='${key}']`).count()) === 0, `one of them pushed across: paid, checked, and all fourteen still there (${after.paid} paid, ${after.names.length})`);
  await pa.screenshot({ path: join(out, "crowd-paid-zh-393x852.png") });
  await a.close();
}

// ---------- adjust: 改金额 ----------
/**
 * 改金额 (Steve, 2026-12-25: 我之前在别的事情上欠了 20 刀，那我可以在这边抵消). On a transfer: less, more, or a sum, typed on
 * 两清's own keys; what they then pay is said as it is typed; saved, that one line changes and 撤销 is in the toast.
 * Under 账目 it is a line of its own that says who makes it up, counted in nothing that was spent; on the transfer it can
 * be taken off again. Between two others, who makes it up is asked where it can be you. From somebody's face, all they
 * pay. The picture for the group and a 查看链接 have it to read; a friend on the narrowest phone, in English, sees it
 * and changes one too. Axe.
 */
async function adjusting() {
  if (!local) {
    console.log("adjust: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const flat = (x: string) => x.replace(/\s+/g, " ").trim();
  const a = await phone(390, 844, "zh");
  await a.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
  const pa = await open(a, true);
  await start(pa, "跨年大餐", ["小美", "阿杰", "老王", "小林"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pa, "250");
  await button(pa, "addExpense").click();
  await pa.locator(".split-add-hint", { hasText: t("sentenceOpen") }).click();
  await pa.getByRole("dialog").locator("textarea").fill("甜点 100 小美付的 大家平分");
  await pa.getByRole("dialog").locator("textarea").press("Enter");
  await closed(pa);
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  const tab = async (page: Page, to: "settle" | "expenses", lang: Lang = "zh") => {
    await page.getByRole("tab", { name: W[to][lang] }).evaluate((b: HTMLElement) => b.click());
    await nap(350);
  };
  const rowsOf = async (page: Page) => (await page.locator("#split-settle .split-rows").first().locator(".split-row").allInnerTexts()).map(flat);
  const rows = () => rowsOf(pa);
  const row = (who: string) => pa.locator(".split-due .split-row", { hasText: who });
  const drawnAs = async () => (await pa.locator("svg.split-graph .split-graph-label").allTextContents()).map(flat);
  const sheet = pa.getByRole("dialog");
  const axe = async (page: Page, what: string) => {
    const found = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${what}: nothing found by axe${found.length ? `\n     ${found.slice(0, 4).join("\n     ")}` : ""}`);
  };
  const keys = async (page: Page, digits: string) => {
    for (const d of digits) await page.getByRole("dialog").locator(".split-key", { hasText: d }).first().click();
  };
  const says = async (page = pa) => flat(await page.locator("dialog[open] .split-adjust-is").innerText());
  /** the sheet's list: how much of it is out of sight, how small the smallest thing to tap is, and whether anything runs out at a side */
  const room = (page: Page) =>
    page.locator("dialog[open]").evaluate((d) => {
      const list = d.querySelector(".ui-sheet-body")!;
      const shown = [...d.querySelectorAll("button, input")].map((b) => b.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1);
      return { over: list.scrollHeight - list.clientHeight, small: Math.round(Math.min(...shown.map((r) => r.height))), wide: Math.max(0, ...shown.map((r) => Math.round(r.right - innerWidth)), list.scrollWidth - list.clientWidth) };
    });
  await tab(pa, "settle");
  await pa.getByRole("radio", { name: t("wayHub") }).click();
  await pa.locator(".split-hub-line").waitFor();
  const before = await rows();
  ok(before.length === 4 && before.filter((x) => x.includes("$70.00")).length === 3, `everyone pays you, $70 each (${before.join(" | ")})`);

  // 1. less
  await row("老王").click();
  await sheet.getByRole("button", { name: t("adjust"), exact: true }).click();
  await sheet.locator(".split-adjust").waitFor();
  const save = sheet.getByRole("button", { name: t("adjustSave"), exact: true });
  ok((await says()) === say("zh", "adjustWas", { amount: "$70.00" }) && (await save.isDisabled()), `改金额: what it is now, and nothing to save yet (${await says()})`);
  await keys(pa, "20");
  ok(flat(await sheet.locator(".split-figure").innerText()) === "\u2212$20" && (await says()) === `老王 给 你 $50.00 ${say("zh", "adjustWas", { amount: "$70.00" })}`, `20 less: what 老王 then pays, and what it was (${await says()})`);
  const big = await room(pa);
  ok(big.over <= 1 && big.small >= 44 && big.wide <= 0, `all of it on the sheet at once (${big.over}), nothing to tap under 44px (${big.small})`);
  await pa.screenshot({ path: join(out, "adjust-zh-390x844.png") });
  await axe(pa, "changing an amount");
  // in a phone's browser, and on a small phone's: the amount, what comes of it and the keys together, whatever is under the sheet's edge
  const seenAt = async (width: number, height: number) => {
    await pa.setViewportSize({ width, height });
    await nap(300);
    await pa.screenshot({ path: join(out, `adjust-zh-${width}x${height}.png`) });
    return pa.locator("dialog[open]").evaluate((d) => {
      const list = d.querySelector(".ui-sheet-body")!.getBoundingClientRect();
      const spots = [".split-figure", ".split-adjust-is", ".split-keys"].map((q) => d.querySelector(q)!.getBoundingClientRect());
      return { cut: Math.round(Math.max(...spots.map((r) => Math.max(list.top - r.top, r.bottom - list.bottom, 0)))), over: d.querySelector(".ui-sheet-body")!.scrollHeight - d.querySelector(".ui-sheet-body")!.clientHeight };
    });
  };
  const browser = await seenAt(390, 664);
  const little = await seenAt(375, 553);
  await pa.setViewportSize({ width: 390, height: 844 });
  await nap(300);
  ok(browser.over <= 1 && little.cut <= 1, `in a phone's browser all of it is there at once too (${browser.over}); on a small one the amount and its keys are (${little.cut} cut off, ${little.over} to scroll)`);
  await sheet.getByRole("textbox", { name: t("adjustNote") }).fill("上次打车");
  await save.click();
  await closed(pa);
  const toast = pa.locator(".ui-toast");
  await toast.waitFor();
  await nap(700);
  const told = flat(await toast.innerText());
  const less = await rows();
  ok(told.includes(say("zh", "adjustDone", { line: "老王 给 你 $50.00" })) && less.find((x) => x.includes("老王"))!.includes(`${say("zh", "adjustedLess", { amount: "$20.00" })} $50.00`) && less.filter((x) => x.includes("$70.00")).length === 2, `saved: said, its row says so, and nobody else's changed (${told}; ${less.join(" | ")})`);
  ok((await drawnAs()).filter((x) => x.includes("$50.00")).length === 1, `the picture too (${(await drawnAs()).join(", ")})`);
  await pa.screenshot({ path: join(out, "adjust-saved-zh-390x844.png") });
  await toast.getByRole("button", { name: t("undo") }).click();
  await nap(500);
  ok((await rows()).join() === before.join(), "撤销: as it was");

  // 2. again, and under 账目
  const change = async (who: string, way: "adjustLess" | "adjustMore" | "adjustTo", digits: string, why = "") => {
    await row(who).first().click();
    await sheet.getByRole("button", { name: t("adjust"), exact: true }).click();
    await sheet.getByRole("radio", { name: t(way), exact: true }).click();
    await keys(pa, digits);
    if (why) await sheet.getByRole("textbox", { name: t("adjustNote") }).fill(why);
    await save.click();
    await closed(pa);
    await nap(500);
  };
  await change("老王", "adjustLess", "20", "上次打车");
  await tab(pa, "expenses");
  const bills = (await pa.locator("#split-list .split-row").allInnerTexts()).map(flat);
  ok(bills.length === 2 && !bills.some((x) => x.includes("上次打车")), `账目 is only the bills (${bills.join(" | ")})`);
  await tab(pa, "settle");
  // 怎么算出来的 under it: shut until it is asked for, and the change is a line of it
  await row("老王").first().click();
  const unfold = sheet.locator(".split-worked-open");
  ok((await unfold.getAttribute("aria-expanded")) === "false" && (await sheet.locator(".split-worked .split-row").count()) === 0, "a transfer to you: how it adds up waits to be asked for");
  await unfold.click();
  await nap(350);
  const sums = (await sheet.locator(".split-worked .split-row").allInnerTexts()).map(flat);
  const total = flat(await sheet.locator(".split-worked-total").innerText());
  ok(sums.length === 3 && sums.some((x) => x.startsWith("上次打车") && x.includes(say("zh", "offsetLine", { from: "你", to: "老王" })) && x.endsWith("\u2212$20.00")) && total.endsWith("$50.00"), `asked for: two bills, and what was changed (${sums.join(" | ")} | ${total})`);
  await pa.screenshot({ path: join(out, "adjust-worked-zh-390x844.png") });
  await axe(pa, "how it adds up");
  await pa.keyboard.press("Escape");
  await closed(pa);
  const spentAll = flat(await pa.locator(".split-summary").innerText());
  ok(spentAll.includes("$350.00") && spentAll.includes("2 笔"), `总结: what was spent is what it was (${spentAll.slice(0, 60)})`);

  // 3. more, and so much in all; taken off on the transfer itself
  await change("阿杰", "adjustMore", "5");
  await change("小林", "adjustTo", "30");
  const three = await rows();
  ok(three.find((x) => x.includes("阿杰"))!.includes(`${say("zh", "adjustedMore", { amount: "$5.00" })} $75.00`) && three.find((x) => x.includes("小林"))!.includes(`${say("zh", "adjustedLess", { amount: "$40.00" })} $30.00`), `5 more, and set to 30 (${three.join(" | ")})`);
  await row("小林").click();
  const off = sheet.locator(".split-changed button");
  await off.waitFor();
  await nap(350);
  await pa.screenshot({ path: join(out, "adjust-changed-zh-390x844.png") });
  await off.click();
  await sheet.locator(".split-changed").waitFor({ state: "detached" });
  ok(flat(await sheet.locator(".split-figure").innerText()) === "$70.00", "taken off on the transfer: its amount goes back there and then");
  // more than they owe: it goes the other way
  await sheet.getByRole("button", { name: t("adjust"), exact: true }).click();
  await keys(pa, "85");
  ok((await says()).startsWith("你 给 小林 $15.00"), `more than they owe: you pay them (${await says()})`);
  await sheet.getByRole("radio", { name: t("adjustTo"), exact: true }).click();
  for (let i = 0; i < 2; i++) await sheet.getByRole("button", { name: t("backspace") }).click();
  await keys(pa, "0");
  ok((await says()).startsWith(t("adjustNoneHere")), `down to nothing: no need for it (${await says()})`);
  // a computer's keyboard types it too; delete held on the keypad goes on deleting
  for (const k of ["Backspace", "1", "2", ".", "5"]) await pa.keyboard.press(k);
  const typed = flat(await sheet.locator(".split-figure").innerText());
  await sheet.getByRole("button", { name: t("backspace") }).dispatchEvent("pointerdown", { button: 0, pointerId: 7 });
  await nap(1500);
  await sheet.getByRole("button", { name: t("backspace") }).dispatchEvent("pointerup", { button: 0, pointerId: 7 });
  const held = flat(await sheet.locator(".split-figure").innerText());
  const at = () => pa.evaluate("document.activeElement?.textContent ?? ''") as Promise<string>;
  await sheet.getByRole("button", { name: t("adjustBack"), exact: true }).click();
  await nap(200);
  ok(typed === "$12.5" && held === "$0" && (await sheet.getByRole("button", { name: t("receivedIt") }).isVisible()) && (await at()).includes(t("adjust")), `typed on a computer's keyboard (${typed}), delete held down (${held}); 不改了: the transfer again, and a screen reader is where it was (${await at()})`);
  await pa.keyboard.press("Escape");
  await closed(pa);
  // turned round, and taken off where it turned: the sheet goes round with it
  await change("小林", "adjustLess", "85");
  const turned = (await rows()).find((x) => x.includes("小林")) ?? "";
  await row("小林").click();
  await off.waitFor();
  const between = flat(await sheet.locator(".split-changed").innerText());
  await off.click();
  await sheet.locator(".split-changed").waitFor({ state: "detached" });
  const round = flat(await sheet.innerText());
  ok(turned.includes("你 给 小林") && turned.includes("$15.00") && turned.includes(t("adjusted")) && between.includes(`${say("zh", "offsetLine", { from: "你", to: "小林" })} $85.00`) && round.includes("小林 给 你") && round.includes("$70.00"), `turned round, it says between whom (${turned}; ${between}); taken off, the transfer on the sheet is theirs again`);
  await pa.keyboard.press("Escape");
  await closed(pa);

  // the picture for the group says it as well: whoever looks at it can tell why 老王 pays less than the others
  await button(pa, "sendPicture").click();
  await sheet.locator(".split-picture img").waitFor();
  await nap(500);
  const picture = flat((await sheet.locator(".split-picture img").getAttribute("alt")) ?? "");
  ok(picture.includes(`老王 给 我 $50.00${say("zh", "planChanged", { what: say("zh", "adjustedLess", { amount: "$20.00" }) })}`), `发结清图: it says so there too (${picture.slice(0, 120)}…)`);
  await sheet.locator(".split-picture img").screenshot({ path: join(out, "adjust-picture-zh.png") });
  await pa.keyboard.press("Escape");
  await closed(pa);

  // 4. by a 查看链接: there to read
  await button(pa, "viewLink").click();
  await sheet.getByRole("button", { name: re(t("copyLink")) }).first().click();
  const look = (await pa.evaluate(() => navigator.clipboard.readText())).split("\n").pop() ?? "";
  await pa.keyboard.press("Escape");
  await closed(pa);
  const c = await phone(390, 664, "zh");
  const pc = await c.newPage();
  watch(pc, true);
  await pc.goto(look);
  await lookingAs(pc);
  await pc.getByRole("tab", { name: t("settle") }).click();
  await pc.locator("#split-settle .split-row").first().waitFor();
  const seen = await rowsOf(pc);
  await pc.locator("#split-settle .split-row", { hasText: "老王" }).first().click();
  await pc.getByRole("dialog").locator(".split-changed").waitFor();
  const reads = [await pc.getByRole("dialog").getByRole("button", { name: t("adjust"), exact: true }).count(), await pc.getByRole("dialog").locator(".split-changed button").count()];
  ok(seen.some((x) => x.includes("老王") && x.includes(`${say("zh", "adjustedLess", { amount: "$20.00" })} $50.00`)) && reads.join() === "0,0", `by a 查看链接: what was changed is there to read, and nothing to change (${seen.join(" | ")})`);
  await c.close();

  // 5. the fewest transfers, and one between two others, who pays you too: it is between the two of them
  await pa.getByRole("radio", { name: t("wayFewest") }).click();
  await nap(500);
  const fewest = await rows();
  const theirs = pa.locator(".split-due .split-row").filter({ hasNotText: "你" }).first();
  const whose = flat(await theirs.innerText());
  await theirs.click();
  await sheet.getByRole("button", { name: t("adjust"), exact: true }).click();
  await keys(pa, "10");
  const byThem = await says();
  ok(whose.startsWith("小林 给 小美") && (await sheet.getByRole("radiogroup", { name: t("adjustWho") }).count()) === 0 && byThem === `小林 给 小美 $20.00 ${say("zh", "adjustWas", { amount: "$30.00" })}`, `between two others (${whose}), and 小林 pays you as well: made up by whoever is paid, nothing to ask (${byThem})`);
  await save.click();
  await closed(pa);
  await nap(500);
  const after = await rows();
  const others = (list: string[]) => list.filter((x) => !x.startsWith("小林 给 小美")).join();
  ok(others(after) === others(fewest) && after.join() !== fewest.join(), `that one changes, and the others stay as they were (${after.join(" | ")})`);

  // 6. from their face: all they pay; not from your own
  await tab(pa, "expenses");
  const seat = (name: string) => pa.locator(".split-seat", { hasText: name });
  await seat("阿杰").click();
  await sheet.locator(".split-statement").waitFor();
  await nap(350);
  await pa.screenshot({ path: join(out, "adjust-person-zh-390x844.png") });
  await axe(pa, "somebody's statement");
  await sheet.getByRole("button", { name: t("adjust"), exact: true }).click();
  await sheet.getByRole("radio", { name: t("adjustTo"), exact: true }).click();
  await keys(pa, "50");
  const inAll = await says();
  await save.click();
  await closed(pa);
  await nap(500);
  ok(inAll.includes("$50.00") && flat(await seat("阿杰").innerText()).includes("\u2212$50.00"), `from a face: what they pay in all, set to 50 (${inAll}), and their seat says so (${flat(await seat("阿杰").innerText())})`);
  await seat("阿杰").click();
  await sheet.locator(".split-changed").waitFor();
  const all = flat(await sheet.locator(".split-changed").innerText());
  await pa.keyboard.press("Escape");
  await closed(pa);
  await pa.locator('.split-seat[data-seat="me"], .split-seat').first().click();
  await sheet.locator(".split-statement").waitFor();
  const own = await sheet.getByRole("button", { name: t("adjust"), exact: true }).count();
  ok(all.includes("$25.00") && all.includes("$5.00") && own === 0, `their statement says what was changed (${all}); on your own there is nothing to change (${own})`);
  await pa.keyboard.press("Escape");
  await closed(pa);

  // 7. a friend, in English on the narrowest phone
  await button(pa, "more").click();
  await sheet.getByRole("button", { name: re(t("invite")) }).click();
  await sheet.getByRole("button", { name: re(t("copyInvite")) }).click();
  const invite = String(await pa.evaluate("navigator.clipboard.readText()")).split("\n").pop() ?? "";
  await pa.keyboard.press("Escape");
  await closed(pa);
  const e = await phone(320, 568, "en");
  await speak(e, "en");
  const pe = await e.newPage();
  watch(pe, true);
  await pe.goto(invite);
  await pe.locator(".split-who").getByRole("button", { name: re("老王") }).click();
  await pe.locator(".split-standing").waitFor();
  await tab(pe, "settle", "en");
  const hers = pe.getByRole("dialog");
  const mine = await rowsOf(pe);
  ok(mine[0].includes("You pay") && mine[0].includes(say("en", "adjustedLess", { amount: "$20.00" })), `老王's own phone, in English: what they pay, and that it was changed (${mine[0]})`);
  await pe.locator("#split-settle .split-row").first().click();
  await hers.locator(".split-changed").waitFor();
  await nap(350);
  await pe.screenshot({ path: join(out, "adjust-changed-en-320x568.png") });
  await hers.getByRole("button", { name: W.adjust.en, exact: true }).click();
  await keys(pe, "12.5");
  await nap(200);
  const tight = await room(pe);
  await pe.screenshot({ path: join(out, "adjust-en-320x568.png") });
  ok(tight.small >= 44 && tight.wide <= 0 && (await says(pe)).includes("$37.50"), `on 320 by 568 too: nothing under 44px (${tight.small}) or out at the sides (${tight.wide}), ${tight.over}px to scroll (${await says(pe)})`);
  await axe(pe, "in English");
  await hers.getByRole("button", { name: W.adjustSave.en, exact: true }).click();
  await pe.waitForFunction(`!document.querySelector("dialog[open]")`);
  // one between two others, who pays somebody 老王 pays as well: who makes it up is asked, 老王 first
  await pe.locator("#split-settle .split-row", { hasText: "阿杰 pays 我" }).first().click();
  await hers.getByRole("button", { name: W.adjust.en, exact: true }).click();
  const who = hers.getByRole("radiogroup", { name: W.adjustWho.en });
  // (what comes of it is said over the keys, in a sheet as tall as the phone: they stay where they were, a finger is on its way to the next one)
  const spot = async (k: string) => {
    const r = (await hers.locator(".split-key", { hasText: k }).first().boundingBox())!;
    return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] as const;
  };
  const were = [await spot("1"), await spot("5")];
  for (const [x, y] of were) {
    await pe.touchscreen.tap(x, y);
    await nap(150);
  }
  const are = [await spot("1"), await spot("5")];
  const fig = flat(await hers.locator(".split-figure").innerText());
  ok(fig === "\u2212$15" && were.every(([x, y], i) => Math.abs(x - are[i][0]) <= 1 && Math.abs(y - are[i][1]) <= 1), `the keys stay under the finger as more is said over them (${fig}; ${were.join(" ")} → ${are.join(" ")})`);
  await hers.getByRole("button", { name: W.backspace.en }).click();
  await keys(pe, "0");
  const byYou = await says(pe);
  const picks = (await who.getByRole("radio").allInnerTexts()).map(flat);
  await nap(200);
  await pe.screenshot({ path: join(out, "adjust-others-en-320x568.png") });
  await who.getByRole("radio").nth(1).click();
  const byThem2 = await says(pe);
  ok(picks.join() === [W.adjustWhoYou.en, say("en", "adjustWhoThey", { who: "我" })].join() && byYou.includes("You pay 我") && !byThem2.includes("You pay 我") && byYou.includes("$40.00") && byThem2.includes("$40.00"), `between two others: who makes it up is asked (${picks.join(", ")}). ${byYou} / ${byThem2}`);
  await hers.getByRole("button", { name: W.adjustBack.en, exact: true }).click();
  await pe.keyboard.press("Escape");
  await pe.waitForFunction(`!document.querySelector("dialog[open]")`);
  await tab(pa, "settle");
  await pa.locator(".split-due .split-row", { hasText: "老王" }).filter({ hasText: "$37.50" }).waitFor({ timeout: 15_000 });
  ok((await rows()).find((x) => x.includes("老王"))!.includes(`${say("zh", "adjustedLess", { amount: "$32.50" })} $37.50`), "and your phone has it a moment later");
  // (the record says who did it)
  await button(pa, "more").click();
  await sheet.getByRole("button", { name: re(t("history")) }).click();
  await sheet.locator(".split-history-line").first().waitFor();
  const first = flat(await sheet.locator(".split-history-line").first().innerText());
  ok(first.includes("老王") && first.includes("$12.50"), `改动记录: ${first}`);
  await pa.keyboard.press("Escape");
  await closed(pa);
  // paid as it was changed: ticked, and the rest as they were
  const rest = (await rows()).filter((x) => !x.includes("老王"));
  await pa.locator(".split-due", { hasText: "老王" }).first().locator("button.split-due-ring").click();
  await nap(700);
  const paid = await rows();
  ok(paid.some((x) => x.includes("老王") && x.includes("$37.50") && x.includes(t("paid"))) && paid.filter((x) => !x.includes("老王")).join() === rest.join(), `paid as it was changed: ticked off, and the others stay as they were (${paid.join(" | ")})`);
  await e.close();
  await a.close();
}

// ---------- hub: 都转给一个人 ----------
/**
 * 都转给一个人 (Steve, 2026-12-20): under 结清's heading, 最少几笔 or 都转给一个人. One tap on the second and
 * everyone pays whoever is owed the most (2026-12-24: only who it makes sense to pay); 换人 asks who
 * collects, of those who are owed and nobody else, the best first and saying so (rows of 48px or more).
 * Then every transfer is theirs, the picture puts them in the middle, the line says who everyone pays;
 * the record says it; a reload keeps it; back to the fewest; axe; in English at 320 it fits. A tick made
 * one way doesn't stay in the picture of another (his screenshot of 12-24: amounts over faces).
 */
async function hubbing() {
  if (!local) {
    console.log("hub: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  await a.grantPermissions(["clipboard-read", "clipboard-write"]);
  const pa = await open(a, true);
  await start(pa, "都转给", ["阿甲", "阿乙", "阿丙"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pa, "90");
  await button(pa, "addExpense").click();
  await pa.locator(".split-add-hint", { hasText: t("sentenceOpen") }).click();
  await pa.getByRole("dialog").locator("textarea").fill("午饭 60 阿甲付的 大家平分");
  await pa.getByRole("dialog").locator("textarea").press("Enter");
  await closed(pa);
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await pa.getByRole("tab", { name: t("settle") }).click();
  const way = pa.getByRole("radiogroup", { name: t("settleWay") });
  await way.waitFor();
  const rows = async () => (await pa.locator(".split-rows").first().locator(".split-row").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim());
  const fewest = await rows();
  ok((await way.getByRole("radio", { name: t("wayFewest") }).getAttribute("aria-checked")) === "true" && fewest.length === 3 && (await pa.locator(".split-hub-line").count()) === 0, `结清: 最少几笔 to begin with, ${fewest.length} transfers (${fewest.join(" | ")})`);
  // 都转给一个人: one tap, and it is you, who are owed the most
  await way.getByRole("radio", { name: t("wayHub") }).click();
  await pa.locator(".split-hub-line").waitFor();
  const best = (await pa.locator(".split-hub-line").innerText()).replace(/\s+/g, " ");
  ok(!(await pa.getByRole("dialog").count()) && best.includes(say("zh", "hubOnYou", { why: t("hubMost") })) && (await rows()).every((x) => x.includes("你")), `都转给一个人: nothing asked, everyone pays whoever is owed the most (${best})`);
  // 换人: whoever else is owed, and nobody who isn't
  await pa.locator(".split-hub-change").click();
  const sheet = pa.getByRole("dialog");
  await sheet.getByRole("heading", { name: t("hubPick") }).waitFor();
  const people = await sheet.locator(".split-hub-person").evaluateAll((list) => list.map((r) => ({ name: r.querySelector(".split-hub-name")?.textContent, stands: r.querySelector(".split-hub-stands")?.textContent, best: !!r.querySelector(".split-hub-best"), on: r.classList.contains("is-on"), tall: Math.round(r.getBoundingClientRect().height) })));
  ok(people.map((p) => p.name).join() === "你,阿甲" && people[0].best && people[0].on && !people[1].best && people.every((p) => p.tall >= 48 && p.stands?.startsWith(t("personGets"))), `谁来收钱？ only those who are owed, the one owed the most first and recommended, 48px or more (${people.map((p) => `${p.name} ${p.stands}${p.best ? " 推荐" : ""} ${p.tall}px`).join(", ")})`);
  await pa.waitForTimeout(300);
  await pa.screenshot({ path: join(out, "hub-pick-zh-390x664.png") });
  await sheet.locator(".split-hub-person", { hasText: "阿甲" }).click();
  await closed(pa);
  await pa.waitForFunction(`document.querySelector(".split-hub-line")?.textContent.includes("都转给阿甲")`);
  const through = await rows();
  ok(through.length === 3 && through.every((x) => x.includes("阿甲")) && (await way.getByRole("radio", { name: t("wayHub") }).getAttribute("aria-checked")) === "true", `都转给阿甲: every transfer is 阿甲's (${through.join(" | ")})`);
  // 转入、转出 (Steve, 2026-12-20): each amount's way (to you, from you, neither) and the colour it is drawn in
  const tones = async () =>
    await pa.locator(".split-rows").first().locator(".split-row").evaluateAll((list) =>
      list.map((r) => {
        const amount = r.querySelector(".split-row-amount");
        return { line: (r.querySelector("strong")?.textContent ?? "").trim(), way: amount?.classList.contains("is-owed") ? "in" : amount?.classList.contains("is-owing") ? "out" : "-", color: amount ? getComputedStyle(amount).color : "" };
      }),
    );
  const toned = await tones();
  const comes = toned.find((x) => x.way === "in")?.color;
  const plain = toned.find((x) => x.way === "-")?.color;
  ok(toned.length === 3 && toned.every((x) => (x.line === say("zh", "paysYou", { from: "阿甲" }) ? x.way === "in" : x.way === "-")) && !!comes && !!plain && comes !== plain, `转入: what comes to you in the colour of what you are owed, the others' as they were (${toned.map((x) => `${x.line} ${x.way} ${x.color}`).join(" | ")})`);
  const line = (await pa.locator(".split-hub-line").innerText()).replace(/\s+/g, " ");
  ok(line.includes(say("zh", "hubOn", { who: "阿甲", why: "" })) && line.includes(t("hubChange")), `the line says who everyone pays, and 换人 (${line})`);
  const graph = pa.locator("svg.split-graph");
  await graph.waitFor();
  await pa.waitForTimeout(400);
  const drawn = await graph.evaluate((svg) => {
    // (no named arrows in here: tsx names them with a helper the page doesn't have)
    const w = (svg as SVGSVGElement).viewBox.baseVal.width;
    const names = [...svg.querySelectorAll(".split-graph-node")].map((g) => ({ name: g.querySelector(".split-graph-name")?.textContent, x: Number(g.querySelector(".split-graph-dot")?.getAttribute("cx")) / w }));
    const labels = [...svg.querySelectorAll(".split-graph-label > rect:first-child")].map((r) => r.getBoundingClientRect());
    let clash = 0;
    for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) if (labels[i].left < labels[j].right && labels[j].left < labels[i].right && labels[i].top < labels[j].bottom && labels[j].top < labels[i].bottom) clash++;
    return { names: names.map((n) => n.name), middle: names.filter((n) => n.name === "阿甲").map((n) => n.x), edges: svg.querySelectorAll(".split-graph-edge").length, clash, inside: [...svg.querySelectorAll("*")].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 0.5 && e.getBoundingClientRect().left >= -0.5) };
  });
  ok(drawn.middle.length === 1 && Math.abs(drawn.middle[0] - 0.5) < 0.01 && drawn.edges === 3 && drawn.names.length === 4 && drawn.clash === 0 && drawn.inside, `the picture: 阿甲 once, in the middle (${drawn.middle.map((x) => x.toFixed(2)).join()}), everyone else at the sides (${drawn.names.join(", ")}), 3 curves, no amount on another, all inside`);
  await pa.screenshot({ path: join(out, "hub-zh-390x664.png") });
  const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
  ok(!found.length, `结清 through one person: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  // the record says it
  await button(pa, "more").click();
  await pa.getByRole("button", { name: new RegExp(t("history")) }).click();
  await pa.getByRole("dialog").locator(".split-history-line").first().waitFor({ timeout: 15_000 });
  const record = (await pa.getByRole("dialog").locator(".split-history-line").allInnerTexts()).map((x) => x.replace(/\s+/g, " "));
  ok(record.some((x) => x.includes(say("zh", "historyHub", { who: "阿甲" }))), `改动记录: ${say("zh", "historyHub", { who: "阿甲" })} (${record[0]})`);
  await pa.keyboard.press("Escape");
  await closed(pa);
  // on a view link: who everyone pays, nothing to change
  await button(pa, "viewLink").click();
  const copy = pa.getByRole("dialog").getByRole("button", { name: t("copyLink"), exact: true });
  await copy.waitFor({ timeout: 15_000 });
  await copy.click();
  const link = (await pa.evaluate(() => navigator.clipboard.readText())).split("\n").pop() ?? "";
  await pa.keyboard.press("Escape");
  await closed(pa);
  const b = await phone(390, 664, "zh");
  const pb = await b.newPage();
  watch(pb, true);
  await pb.goto(link);
  await pb.locator(".split-viewing").waitFor({ timeout: 15_000 });
  await lookingAs(pb);
  await pb.getByRole("tab", { name: t("settle") }).click();
  await pb.locator(".split-hub-line").waitFor();
  const seen = await pb.locator("#split-settle .split-rows").first().locator(".split-row").allInnerTexts();
  const viewLine = (await pb.locator(".split-hub-line").innerText()).replace(/\s+/g, " ");
  const choices = (await pb.getByRole("radiogroup").count()) + (await pb.locator(".split-hub-change").count());
  ok(viewLine.includes(say("zh", "hubOn", { who: "阿甲", why: "" })) && !choices && seen.length === 3 && seen.every((x) => x.includes("阿甲")), `on a view link: everyone pays 阿甲, the same three transfers, and nothing there to change it (${viewLine}; ${seen.length} rows; ${choices} to change)`);
  const coloured = await pb.locator("#split-settle .split-rows").first().locator(".split-row-amount.is-owed, .split-row-amount.is-owing").count();
  ok(coloured === 0, `on a view link, nobody in particular looking, no one is 你, so no amount takes the colour of coming or going (${coloured})`);
  await pb.screenshot({ path: join(out, "hub-view-zh-390x664.png") });
  await b.close();
  // 最少几笔 and back again: still whoever was picked, not the one owed the most (Steve, 2026-12-30: 再回来就又变成另一个人了); after the page is opened again too
  for (const fresh of [false, true]) {
    await way.getByRole("radio", { name: t("wayFewest") }).click();
    await pa.locator(".split-hub-line").waitFor({ state: "detached" });
    if (fresh) {
      await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => !h.waiting.length)`);
      await pa.reload();
      await pa.getByRole("tab", { name: t("settle") }).click();
      await way.waitFor();
    }
    await way.getByRole("radio", { name: t("wayHub") }).click();
    await pa.locator(".split-hub-line").waitFor();
    ok((await pa.locator(".split-hub-line").innerText()).includes("都转给阿甲"), `最少几笔 and back${fresh ? ", the page opened again in between" : ""}: still 都转给阿甲`);
  }
  // 换人: you collect
  await pa.locator(".split-hub-change").click();
  await sheet.getByRole("heading", { name: t("hubPick") }).waitFor();
  ok((await sheet.locator(".split-hub-person.is-on").innerText()).includes("阿甲"), "换人: 阿甲 is the one ticked");
  await sheet.locator(".split-hub-person").first().click();
  await closed(pa);
  await pa.waitForFunction(`document.querySelector(".split-hub-line")?.textContent.includes("都转给你")`);
  const mine = await rows();
  ok(mine.length === 3 && mine.every((x) => x.includes("你")), `都转给你: every transfer is yours (${mine.join(" | ")})`);
  const yours = await tones();
  ok(yours.length === 3 && yours.every((x) => (x.line === say("zh", "youPay", { to: "阿甲" }) ? x.way === "out" && x.color !== comes && x.color !== plain : x.way === "in" && x.color === comes)) && yours.some((x) => x.way === "out"), `转出: what you pay in the colour of what you owe, what comes to you in the colour of what you are owed (${yours.map((x) => `${x.line} ${x.way} ${x.color}`).join(" | ")})`);
  await pa.screenshot({ path: join(out, "hub-you-zh-390x664.png") });
  // a reload keeps it
  await pa.reload();
  await pa.getByRole("tab", { name: t("settle") }).click();
  await way.waitFor();
  ok((await way.getByRole("radio", { name: t("wayHub") }).getAttribute("aria-checked")) === "true" && (await pa.locator(".split-hub-line").innerText()).includes("都转给你"), "a reload: still 都转给你");
  // back to the fewest
  await way.getByRole("radio", { name: t("wayFewest") }).click();
  await pa.locator(".split-hub-line").waitFor({ state: "detached" });
  const again = await rows();
  ok(JSON.stringify(again) === JSON.stringify(fewest), `最少几笔 again: the same ${again.length} transfers as before`);
  // through you, one of them ticked as paid; then through 阿甲 on the same visit: the tick goes to 已经转了 under the plan
  // (in the picture it goes, faint, while there is room), and no amount sits on another or on a face
  await way.getByRole("radio", { name: t("wayHub") }).click();
  await pa.waitForFunction(`document.querySelector(".split-hub-line")?.textContent.includes("都转给你")`);
  await pa.locator(".split-due", { hasText: "阿乙 给 你" }).locator("button.split-due-ring:not(.is-paid)").click();
  await pa.locator(".split-hub-change").click();
  await sheet.getByRole("heading", { name: t("hubPick") }).waitFor();
  const has = (await sheet.locator(".split-hub-person").first().innerText()).replace(/\s+/g, " ");
  ok(has.includes("你") && has.includes(say("zh", "hubHas", { n: 1 })) && has.includes(t("hubBest")), `谁来收钱？ whoever has been collecting stays first (${has})`);
  await sheet.locator(".split-hub-person", { hasText: "阿甲" }).click();
  await closed(pa);
  await pa.waitForFunction(`document.querySelector(".split-hub-line")?.textContent.includes("都转给阿甲")`);
  await pa.waitForTimeout(1200);
  const turned = await graph.evaluate((svg) => {
    const boxes = [...svg.querySelectorAll(".split-graph-label > rect:first-child")].map((r) => r.getBoundingClientRect());
    const faces = [...svg.querySelectorAll(".split-graph-dot")].map((r) => r.getBoundingClientRect());
    let bad = 0;
    for (const [i, p] of boxes.entries()) for (const [j, q] of [...boxes, ...faces].entries()) if (i !== j && p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) bad++;
    return { bad, amounts: boxes.length };
  });
  const plan = (await pa.locator(".split-plan .split-rows .split-row").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim());
  ok(turned.bad === 0 && plan.every((x) => x.includes("阿甲")) && (await pa.locator("#split-settle .split-subhead", { hasText: t("alreadyPaid") }).count()) === 1, `换人 with one already ticked: ${turned.amounts} amounts, each clear of the rest (${turned.bad}); the plan is 阿甲's alone, the tick is under 已经转了 (${plan.join(" | ")})`);
  await pa.screenshot({ path: join(out, "hub-turned-zh-390x664.png") });
  // in English, on the narrowest phone
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await pa.getByRole("tab", { name: say("en", "settle") }).click();
  await pa.locator(".split-hub-line").waitFor();
  await pa.waitForTimeout(400);
  await pa.screenshot({ path: join(out, "hub-en-320x568.png") });
  const fits = await pa.evaluate(() => [...document.querySelectorAll(".split-hub, .split-hub *, svg.split-graph *")].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 0.5 && e.getBoundingClientRect().left >= -0.5 && (e as HTMLElement).scrollWidth <= (e as HTMLElement).clientWidth + 1));
  const en = (await pa.locator(".split-hub-line").innerText()).replace(/\s+/g, " ");
  ok(fits && en.includes("Everyone pays 阿甲") && en.includes(say("en", "hubChange")), `in English on a 320 phone it fits (${en})`);
  await a.close();
}

// ---------- cover: 代付 ----------
/**
 * 代付 (Steve, 2026-12-25; 2026-12-30: 里面只会有一个谁替他付的选项，并且点完后在主界面会把他们两个人合成同一个; Cover.tsx). Five at a
 * dinner you paid: 阿甲 pays for 阿乙, and the two are one from then on, on every phone and of what is bought later, until they
 * are split up; you let 阿丁's go. Each said before it is saved.
 */
/** 替别人付 over the faces (Steve, 2027-01-01: 这个上面应该要有一个替别人支付的选项). */
async function payingForOthers() {
  if (!local) {
    console.log("others: skipped (it starts ledgers, so it needs the server on this machine)");
    return;
  }
  const flat = (x: string) => x.replace(/\s+/g, " ").trim();
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  for (const [lang, w, h] of [["zh", 390, 664], ["en", 320, 568]] as const) {
    const T = (k: Word, fill?: Record<string, string | number>) => say(lang, k, fill);
    const at = `${lang} ${w}x${h}`;
    const a = await phone(w, h, "zh");
    await a.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
    const pa = await open(a, true);
    const synced = () => pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => h.made && !h.waiting.length)`);
    await start(pa, "跨年", ["小北", "小李", "小美", "阿杰"]);
    await synced();
    const opener = (page: Page) => page.locator(".split-seats-head .ui-button");
    ok((await opener(pa).count()) === 0, `${at}: nothing recorded yet: no 替别人付`);
    await spend(pa, "250");
    await synced();
    if (lang === "en") {
      await pa.evaluate(`localStorage.setItem("lazysusan.settings.v1", ${JSON.stringify(JSON.stringify({ lang, players: [], sound: false, music: false, customPenalty: "" }))})`);
      await pa.reload();
    }
    await opener(pa).waitFor();
    const { page: pb, ctx: b } = lang === "zh" ? await friendIn(pa, "小北") : { page: null, ctx: null };
    const sheet = pa.getByRole("dialog");
    const seats = async (page = pa) => (await page.locator(".split-seats .split-seat:not(.is-empty)").allInnerTexts()).map(flat);
    const line = await pa.evaluate(`(() => {
      const box = (q) => document.querySelector(q).getBoundingClientRect();
      const [all, pay] = [box(".split-seats-all"), box(".split-seats-head .ui-button")];
      return { same: Math.abs(all.top + all.height / 2 - pay.top - pay.height / 2) < 1, apart: Math.round(pay.left - all.right), right: Math.round(innerWidth - pay.right), tall: Math.round(Math.min(all.height, pay.height)), lines: Math.round(box(".split-seats-all strong").height) };
    })()`) as { same: boolean; apart: number; right: number; tall: number; lines: number };
    ok(line.same && line.apart >= 0 && line.right >= 0 && line.tall >= 44 && line.lines < 30, `${at}: over the faces, how many at one end and ${T("coverFor")} at the other, on one line (${JSON.stringify(line)})`);
    await pa.screenshot({ path: join(out, `others-page-${at.replace(" ", "-")}.png`) });

    // 1. it opens with you paying, and everybody who owes, each with what they have to pay
    await opener(pa).click();
    const save = sheet.getByRole("button", { name: T("coverSave"), exact: true });
    const payer = () => sheet.locator('[role=radio][aria-checked="true"]').innerText().then(flat);
    const face = (who: string) => sheet.locator("[role=radio]", { hasText: who });
    const picks = async () => (await sheet.locator(".split-pick").allInnerTexts()).map(flat);
    const pick = (who: string) => sheet.locator(".split-pick", { hasText: who }).first();
    const ticked = () => sheet.locator('.split-pick[aria-pressed="true"]').count();
    const says = async () => flat(await sheet.locator(".split-adjust-is").innerText());
    await save.waitFor();
    await nap(400);
    const first = await picks();
    ok((await payer()).endsWith(T("youInList")) || (await payer()).endsWith(lang === "zh" ? "你" : "You"), `${at}: you are who pays, to begin with (${await payer()})`);
    ok(first.length === 4 && first.every((x) => x.includes("$50.00")) && (await save.isDisabled()) && (await says()) === T("coverForPick"), `${at}: the four who owe, $50 each, and nothing to save yet (${first.join(" | ")})`);

    // 2. for two of them: what comes of it, over the button
    await pick("小美").click();
    await pick("阿杰").click();
    const two = await says();
    const you = lang === "zh" ? "你" : "You";
    ok(two.startsWith(T("coverForUs", { who: you, whom: ["小美", "阿杰"].join(T("nameAnd")), amount: "$100.00" })) && (await save.isEnabled()), `${at}: two of them: ${two}`);
    await pa.screenshot({ path: join(out, `others-two-${at.replace(" ", "-")}.png`) });
    const room = await pa.locator("dialog[open]").evaluate((d) => {
      const shown = [...d.querySelectorAll("button")].map((x) => x.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1);
      return { small: Math.round(Math.min(...shown.map((r) => r.height))), wide: Math.max(0, ...[...d.querySelectorAll(".ui-sheet-footer *, .split-picks *, .split-cover-head *")].map((e) => Math.round(e.getBoundingClientRect().right - innerWidth))) };
    });
    ok(room.small >= 44 && room.wide <= 0, `${at}: nothing to tap under 44px (${room.small}), nothing out at a side (${room.wide})`);
    const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${at}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);

    // 3. somebody else pays: they are off the list, and whoever else was picked stays
    await face("小美").click();
    const other = await picks();
    ok(other.length === 3 && !other.some((x) => x.includes("小美")) && (await ticked()) === 1 && (await says()).startsWith(T("coverForOne", { who: "小美", whom: "阿杰", amount: "$50.00" })), `${at}: 小美 pays instead: not for herself, still for 阿杰 (${await says()})`);
    // all of them: 全选, and off again
    await face(lang === "zh" ? "你" : "You").click();
    const all = sheet.getByRole("button", { name: T("everyone"), exact: true });
    await all.click();
    ok((await ticked()) === 4 && (await all.getAttribute("aria-pressed")) === "true" && (await says()).startsWith(T("coverForUs", { who: you, whom: T("coverMany", { n: 4 }), amount: "$200.00" })), `${at}: all of them: ${await says()}`);
    await all.click();
    ok((await ticked()) === 0 && (await save.isDisabled()), `${at}: and none again`);

    // 4. saved: one face and one sum, here and on a friend's phone; 撤销 takes all of it back
    await pick("小美").click();
    await pick("阿杰").click();
    await save.click();
    await closed(pa);
    const one = T("oneOfMany", { who: lang === "zh" ? "你" : "You", n: 2 });
    await pa.waitForFunction(`document.querySelectorAll(".split-seats .split-seat").length === 4`);
    const after = await seats();
    ok(after.some((x) => x.includes(one) && x.includes("+$100")) && after.length === 4, `${at}: saved: one face for the three (${after.join(" | ")})`);
    await pa.screenshot({ path: join(out, `others-done-${at.replace(" ", "-")}.png`) });
    if (pb) {
      await pb.waitForFunction(`document.querySelectorAll(".split-seats .split-seat").length === 4`, null, { timeout: 15_000 });
      ok((await seats(pb)).some((x) => x.includes("我和另外 2 人") && x.includes("+$100")), `${at}: on a friend's phone too (${(await seats(pb)).join(" | ")})`);
    }
    await pa.locator(".ui-toast").getByRole("button", { name: T("undo"), exact: true }).click();
    await pa.waitForFunction(`document.querySelectorAll(".split-seats .split-seat").length === 6`);
    await synced();
    ok((await seats()).every((x) => !x.includes(one)), `${at}: taken back: everyone on their own again (${(await seats()).join(" | ")})`);

    // 5. nobody else with anything to pay, or locked: it isn't there
    if (pb && b) {
      await opener(pa).click();
      await all.click();
      await save.click();
      await closed(pa);
      await opener(pa).waitFor({ state: "detached" });
      await opener(pb).waitFor({ state: "detached" });
      ok(true, `${at}: all four paid for: nothing left to pay for, and it's gone`);
      await pa.locator(".ui-toast").getByRole("button", { name: T("undo"), exact: true }).click();
      await opener(pb).waitFor();
      await button(pa, "more").click();
      await sheet.getByRole("button", { name: re(t("lockIt")) }).click();
      await opener(pb).waitFor({ state: "detached", timeout: 15_000 });
      ok(true, `${at}: locked: it isn't there, on a friend's phone either`);
      await b.close();
    }
    await a.close();
  }
}

async function covering() {
  if (!local) {
    console.log("cover: skipped (it starts ledgers, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const flat = (x: string) => x.replace(/\s+/g, " ").trim();
  const a = await phone(390, 664, "zh");
  await a.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
  const pa = await open(a, true);
  const synced = () => pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => h.made && !h.waiting.length)`);
  await start(pa, "圣诞大餐", ["阿甲", "阿乙", "阿丙", "阿丁"]);
  await synced();
  await spend(pa, "250");
  await synced();
  const sheet = pa.getByRole("dialog");
  const tab = async (page: Page, to: "settle" | "expenses", lang: Lang = "zh") => {
    await page.getByRole("tab", { name: W[to][lang] }).evaluate((b: HTMLElement) => b.click());
    await nap(350);
  };
  const rows = async (page = pa) => (await page.locator("#split-settle .split-rows").first().locator(".split-row").allInnerTexts()).map(flat);
  const row = (who: string, page = pa) => page.locator(".split-due .split-row", { hasText: who }).first();
  const says = async () => flat(await pa.locator("dialog[open] .split-adjust-is").innerText());
  const toast = pa.locator(".ui-toast");
  const gone = async () => {
    // (the mouse this check has instead of a finger is on the toast, which stays while it is)
    await pa.mouse.move(200, 330);
    await toast.waitFor({ state: "detached" });
  };
  const axe = async (where: string, page = pa) => {
    const found = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${where}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  };
  /** the smallest thing to tap on the sheet, and whether anything runs out at a side */
  const room = (page = pa) =>
    page.locator("dialog[open]").evaluate((d) => {
      const shown = [...d.querySelectorAll("button")].map((b) => b.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1);
      return { small: Math.round(Math.min(...shown.map((r) => r.height))), wide: Math.max(0, ...[...d.querySelectorAll("*:not(.ui-visually-hidden)")].map((e) => Math.round(e.getBoundingClientRect().right - innerWidth))) };
    });
  /** the faces of the picture: how many, and the names under those of two colours */
  const faces = async (page = pa) => ({ all: await page.locator(".split-graph-node").count(), one: (await page.locator(".split-graph-node", { has: page.locator(".split-graph-dot.is-one") }).locator(".split-graph-name").allTextContents()).map(flat) });
  // a friend's phone, in it too
  await button(pa, "more").click();
  await sheet.getByRole("button", { name: re(t("invite")) }).click();
  await sheet.getByRole("button", { name: re(t("copyInvite")) }).click();
  const invite = String(await pa.evaluate("navigator.clipboard.readText()")).split("\n").pop() ?? "";
  await pa.keyboard.press("Escape");
  await closed(pa);
  const b = await phone(390, 664, "zh");
  const pb = await b.newPage();
  watch(pb, true);
  await pb.goto(invite);
  await pb.locator(".split-who").getByRole("button", { name: re("阿乙") }).click();
  await pb.locator(".split-standing").waitFor();
  await tab(pb, "settle");
  await tab(pa, "settle");
  const before = await rows();
  ok(before.length === 4 && before.every((x) => x.includes("$50.00")) && (await faces()).all === 5, `four to pay you $50 each (${before.join(" | ")})`);

  // 1. who pays for 阿乙: 阿甲
  const begin = async (who: string) => {
    await row(who).click();
    await sheet.getByRole("button", { name: t("cover"), exact: true }).click();
    await sheet.locator(".split-cover").waitFor();
    await nap(350);
  };
  const save = sheet.getByRole("button", { name: t("coverSave"), exact: true });
  const pick = (who: string) => sheet.locator(".split-pick", { hasText: who }).first();
  const both = "阿甲和阿乙";
  await begin("阿乙");
  const asked = (await sheet.locator(".split-pick").allInnerTexts()).map(flat);
  ok(
    flat(await sheet.locator(".split-cover .split-subhead").innerText()) === say("zh", "coverWho", { who: "阿乙" }) && (await sheet.locator("[role=tab], .ui-tabs").count()) === 0 && asked.length === 4 && asked[0].endsWith(`你 ${t("coverSelf")}`) && (await says()) === t("coverPick") && (await save.isDisabled()),
    `代付 asks one thing, who pays for them: you first, then the others (${asked.join(" | ")}; ${await says()})`,
  );
  await pick("阿丙").click();
  await pick("阿甲").click();
  const one = await says();
  ok(one === `${both} 给 你 $100.00 ${say("zh", "coverOne", { who: both })}` && (await sheet.locator('.split-pick[aria-checked="true"]').count()) === 1, `阿甲, one of them at a time: what the two then pay, and that they are one (${one})`);
  const size = await room();
  ok(size.small >= 44 && size.wide <= 0, `nothing to tap under 44px, nothing out at a side (${size.small}, ${size.wide})`);
  await pa.screenshot({ path: join(out, "cover-zh-390x664.png") });
  await axe("who pays");
  await save.click();
  await closed(pa);
  await toast.waitFor();
  await nap(600);
  const told = flat(await toast.innerText());
  const saved = await rows();
  const drawn = await faces();
  ok(told.includes(say("zh", "coverDone", { line: `${both} 给 你 $100.00` })) && saved.length === 3 && saved.some((x) => x.startsWith(`${both} 给 你`) && x.includes("$100.00") && x.includes(say("zh", "coverIn", { who: "阿乙", amount: "$50.00" }))) && saved.filter((x) => x.includes("$50.00") && !x.includes("$100.00")).length === 2, `saved: one transfer of the two, saying whose is in it, and the others' as they were (${told}; ${saved.join(" | ")})`);
  ok(drawn.all === 4 && drawn.one.join() === both, `and one face for the two in the picture (${drawn.all}, ${drawn.one.join()})`);
  await pa.evaluate(() => window.scrollTo(0, 0));
  await nap(500);
  await pa.screenshot({ path: join(out, "cover-saved-zh-390x664.png") });
  await toast.getByRole("button", { name: t("undo"), exact: true }).click();
  await nap(500);
  ok((await rows()).join() === before.join() && (await faces()).all === 5, "撤销: as it was");
  await gone();
  await begin("阿乙");
  await pick("阿甲").click();
  await save.click();
  await closed(pa);
  await gone();
  await synced();
  // on 阿乙's own phone: whose it is to pay
  await pb.waitForFunction(`document.querySelectorAll("#split-settle .split-due").length === 3`);
  const theirs = await rows(pb);
  await tab(pb, "expenses");
  const hero = flat(await pb.locator(".split-standing").innerText());
  ok(theirs[0].startsWith("你和阿甲 给") && theirs[0].includes(say("zh", "coverIn", { who: "你", amount: "$50.00" })) && theirs[0].includes(say("zh", "coverMover", { who: "阿甲" })) && hero.startsWith(`${say("zh", "coverYou", { who: "阿甲" })} $50.00`), `on 阿乙's own phone: 阿甲 pays for them (${hero}; ${theirs[0]})`);
  // one seat at the table, one sheet for the two
  await tab(pa, "expenses");
  const seat = pa.locator(".split-seats > .is-one");
  ok((await seat.count()) === 1 && flat(await seat.innerText()).includes(`${both} \u2212$100.00`) && (await pa.locator(".split-seat[data-seat]").count()) === 4, `one seat for the two, with what they come to (${flat(await seat.first().innerText())})`);
  await pa.evaluate(() => window.scrollTo(0, 0));
  await nap(300);
  await pa.screenshot({ path: join(out, "cover-seat-zh-390x664.png") });
  await axe("the table with two who are one");
  await seat.locator("button").click();
  await sheet.locator(".split-one").waitFor();
  await nap(400);
  const parts = (await sheet.locator(".split-one li").allInnerTexts()).map(flat);
  ok(flat(await sheet.locator("h2").first().innerText()) === both && parts.length === 2 && parts.every((x) => x.includes("$50.00")) && (await sheet.locator(".split-one button").count()) === 1 && flat(await sheet.locator(".split-summary .is-total").innerText()).includes("$100.00"), `their sheet: whose is what, and what they come to (${parts.join(" | ")})`);
  await pa.screenshot({ path: join(out, "cover-one-zh-390x664.png") });
  await axe("the sheet of the two");
  await sheet.locator(".split-one button").click();
  await sheet.locator(".split-one").waitFor({ state: "detached" });
  ok((await pa.locator(".split-seat[data-seat]").count()) === 5, "拆开: two seats again");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await toast.getByRole("button", { name: t("undo"), exact: true }).click();
  await seat.waitFor();
  await gone();
  ok(flat(await seat.innerText()).includes("\u2212$100.00"), "撤销: one again");
  // no line of it under 账目: the bills are there, and who pays for whom is what 结清 and the seat say
  const listed = pa.locator("#split-list .split-row");
  ok((await listed.count()) === 1, `账目 is only the bill (${(await listed.allInnerTexts()).map(flat).join(" | ")})`);
  // bought afterwards: theirs as one too
  await synced();
  await spend(pa, "50");
  await synced();
  ok(flat(await seat.innerText()).includes("\u2212$120.00") && (await listed.count()) === 2, `something bought later: the two of them owe that as one as well (${flat(await seat.innerText())})`);
  // split up on the transfer itself, and put together again
  await tab(pa, "settle");
  await row(both).click();
  await sheet.locator(".split-changed button").waitFor();
  await nap(300);
  await pa.screenshot({ path: join(out, "cover-on-zh-390x664.png") });
  await sheet.locator(".split-changed button").click();
  await sheet.locator(".split-changed").waitFor({ state: "detached" });
  ok(flat(await sheet.locator(".split-figure").innerText()) === "$60.00", "split up on the transfer: each pays their own again");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await begin("阿乙");
  await pick("阿甲").click();
  await save.click();
  await closed(pa);
  await gone();

  // 2. you let 阿丁's go: you are the one who pays it
  await begin("阿丁");
  ok((await sheet.locator(".split-pick").allInnerTexts()).map(flat).some((x) => x.includes(both)), "the two are one to pick, too");
  await sheet.locator(".split-pick", { hasText: t("coverSelf") }).click();
  ok((await says()).includes(say("zh", "coverOne", { who: "你和阿丁" })), `you let it go (${await says()})`);
  await save.click();
  await closed(pa);
  await gone();
  const left = await rows();
  ok(left.length === 2 && left.some((x) => x.includes(both) && x.includes("$120.00")) && left.some((x) => x.includes("阿丙") && x.includes("$60.00")), `two left to pay (${left.join(" | ")})`);
  // paid: ticked off as any other
  for (let i = 0; i < 2; i++) {
    await pa.locator(".split-due button.split-due-ring:not(.is-paid)").first().click();
    await nap(500);
  }
  await pa.locator(".split-square").waitFor();
  await synced();
  const people = (await pa.locator(".split-people .split-row").allInnerTexts()).map(flat);
  ok(people.length === 3 && people.some((x) => x.includes(both)) && people.some((x) => x.includes("你和阿丁")) && people.every((x) => x.includes(t("personSquare"))), `每个人 has a row for each two who are one, everyone square (${people.join(" | ")})`);
  await nap(1200);
  await pa.evaluate(() => window.scrollTo(0, 0));
  await pa.screenshot({ path: join(out, "cover-square-zh-390x664.png") });

  // 3. the next dinner: whoever paid for them before is ticked to begin with; from their statement, in English on the narrowest phone
  await pa.locator(".split-bar button").first().click();
  await start(pa, "跨年", ["阿甲", "阿乙", "阿丙", "阿丁"]);
  await synced();
  await spend(pa, "100");
  await synced();
  await pa.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...settings, lang: "en" }));
  });
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.reload();
  await pa.locator(".split-seat", { hasText: "阿乙" }).click();
  await sheet.getByRole("button", { name: W.cover.en, exact: true }).click();
  await sheet.locator(".split-cover").waitFor();
  await nap(400);
  const ticked = (await sheet.locator('.split-pick[aria-checked="true"]').allInnerTexts()).map(flat);
  ok(ticked.length === 1 && ticked[0].includes("阿甲") && ticked[0].includes(W.coverAgain.en) && (await says()).startsWith("阿甲 & 阿乙 pay you $40.00"), `the next ledger knows who paid for them (${ticked.join()}; ${await says()})`);
  const narrow = await room();
  ok(narrow.small >= 44 && narrow.wide <= 0, `in English at 320 nothing runs out at a side (${narrow.wide}), nothing to tap under 44px (${narrow.small})`);
  await pa.screenshot({ path: join(out, "cover-en-320x568.png") });
  await axe("in English, on the narrowest phone");
  await sheet.getByRole("button", { name: W.coverSave.en, exact: true }).click();
  await closed(pa);
  await nap(500);
  const fits = await pa.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(fits <= 0 && flat(await pa.locator(".split-seats > .is-one").innerText()).includes("阿甲 & 阿乙"), `and the page with the two as one fits there (${fits})`);
  await pa.screenshot({ path: join(out, "cover-seat-en-320x568.png") });
  await b.close();
  await a.close();
}

// ---------- carry: 上一本没转的带过来 ----------
/**
 * 上一本没转的带过来 (Steve, 2026-12-24). A dinner not settled, then the next ledger with the same people: over its list,
 * how much is left in the last one; a look shows who is owed and who owes, after asking that ledger how it stands now
 * (a friend has paid since). One tap: one row here, which counts in what everyone owes and not in what was spent; the old
 * one is square, and says where it went, on the friend's phone too, who can't send it back from there. Sent back, both are as
 * they were. With no signal it waits. Dismissed, it is still under ⋯. From a ledger in another money, at today's rate.
 */
async function carrying() {
  if (!local) {
    console.log("carry: skipped (it starts ledgers, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const flat = (x: string) => x.replace(/\s+/g, " ").trim();
  const a = await phone(390, 664, "zh");
  await a.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
  const pa = await open(a, true);
  const synced = () => pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => h.made && !h.waiting.length)`);
  await start(pa, "生日聚餐", ["阿甲", "阿乙", "阿丙"]);
  await synced();
  // you paid 120 and 阿甲 80, for the four of them: you are owed 70, 阿甲 30; 阿乙 and 阿丙 owe 50 each
  await spend(pa, "120");
  await pa.locator(".split-dock .split-dock-way", { hasText: t("waySentence") }).click();
  await pa.getByRole("dialog").locator("textarea").fill("蛋糕 80 阿甲付的 大家平分");
  await pa.getByRole("dialog").locator(".ui-sheet-footer .ui-button-primary").click();
  await closed(pa);
  await synced();
  const oldId = path(pa).split("/").pop()!;
  /** a friend's phone, in the ledger open on this one */
  const friend = async (who: string) => {
    await button(pa, "more").click();
    await pa.getByRole("dialog").getByRole("button", { name: re(t("invite")) }).click();
    await pa.getByRole("dialog").getByRole("button", { name: re(t("copyInvite")) }).click();
    const invite = String(await pa.evaluate("navigator.clipboard.readText()")).split("\n").pop() ?? "";
    await pa.keyboard.press("Escape");
    await closed(pa);
    const theirs = await phone(390, 664, "zh");
    const p = await theirs.newPage();
    watch(p, true);
    await p.goto(invite);
    await p.locator(".split-who").getByRole("button", { name: re(who) }).click();
    await p.locator(".split-standing").waitFor();
    return { theirs, p };
  };
  const way = (page = pa) => page.locator(".split-dock .split-import-button");
  const dot = (page = pa) => way(page).locator(".split-import-icon > i");
  ok((await way().count()) === 0, "with one ledger, there is nothing to import from, and no button for it");
  const { theirs: b, p: pb } = await friend("阿乙");
  // the next one, with the same people: the sheet comes up by itself (Steve, 2026-12-25: 会给你一个弹窗提示)
  await pa.locator(".split-bar button").first().click();
  await start(pa, "圣诞大餐", ["阿甲", "阿乙", "阿丙"], true);
  await synced();
  const newId = path(pa).split("/").pop()!;
  const sheet = pa.getByRole("dialog");
  const bring = sheet.locator(".ui-sheet-footer .ui-button-primary");
  const ready = () => pa.waitForFunction(`document.querySelector("dialog[open] .ui-sheet-footer .ui-button-primary")?.disabled === false`);
  await sheet.getByRole("heading", { name: t("importCame") }).waitFor();
  await ready();
  const cameWith = flat(await sheet.innerText());
  ok(cameWith.includes("生日聚餐") && cameWith.includes(say("zh", "importLeft", { amount: "$100.00" })) && flat(await bring.innerText()) === say("zh", "carryDo", { amount: "$100.00" }), `the next ledger asks by itself about what is left in the last one (${cameWith})`);
  await nap(400);
  await pa.screenshot({ path: join(out, "carry-came-zh-390x664.png") });
  const axe = async (where: string, page = pa) => {
    const found = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${where}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  };
  await axe("the sheet, come up by itself");
  await sheet.getByRole("button", { name: t("ownNo"), exact: true }).click();
  await closed(pa);
  await nap(1500);
  const cameAgain = await pa.locator("dialog[open]").count();
  await pa.reload();
  await pa.locator(".split-dock").waitFor();
  await nap(2000);
  ok(!cameAgain && (await pa.locator("dialog[open]").count()) === 0 && (await dot().count()) === 1 && (await pa.locator(".split-settle-nudge", { hasText: "没转完" }).count()) === 0, "put away: it doesn't come up again, nor say it over the list; 导入账单 beside 记一笔 has a dot");
  await pa.screenshot({ path: join(out, "carry-way-zh-390x664.png") });
  // meanwhile the friend has paid you: this phone, on the new ledger, hasn't heard
  await pb.getByRole("tab", { name: t("settle") }).click();
  await pb.locator(".split-due", { hasText: "你 给 我" }).locator("button.split-due-ring:not(.is-paid)").click();
  await pb.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => !h.waiting.length)`);
  await way().click();
  await sheet.getByRole("heading", { name: t("carryTitle") }).waitFor();
  await sheet.locator(".split-picks li").first().waitFor();
  await ready();
  const sides = (await sheet.locator(".split-picks li").allInnerTexts()).map(flat);
  const paidBefore = (await planOf(pb)).filter((x) => x.includes("已转"));
  ok(sides.length >= 1 && !sides.some((x) => x.includes("阿乙")) && flat(await bring.innerText()) === say("zh", "carryDo", { amount: "$50.00" }), `it asks the old ledger first: 阿乙 has paid, and what is left is $50.00 (${sides.join(" | ")}; ${flat(await bring.innerText())}; on the friend's phone: ${paidBefore.join()})`);
  await nap(400);
  await pa.screenshot({ path: join(out, "carry-sheet-zh-390x664.png") });
  await axe("the sheet");
  await bring.click();
  await closed(pa);
  const row = pa.locator("#split-list .split-row", { hasText: "《生日聚餐》没转的" });
  await row.waitFor();
  await synced();
  const said = flat(await row.innerText());
  ok(said.includes("$50.00") && said.includes("该给") && (await dot().count()) === 0, `one row in the new ledger (${said}), and the dot is gone`);
  await pa.screenshot({ path: join(out, "carry-done-zh-390x664.png") });
  const kept = await keptBy(pa);
  const keyOf = (id: string) => kept.held.find((h) => h.server.id === id)!.key;
  const there = (await onServer(pa, newId, keyOf(newId))).ledger.entries as { kind?: string; carried?: { from: string; name: string } }[];
  const old = (await onServer(pa, oldId, keyOf(oldId))).ledger.entries as { kind?: string; moved?: { to: string; name: string } }[];
  ok(there.length === 1 && there[0].carried?.from === oldId && old.filter((e) => e.moved?.to === newId && e.moved.name === "圣诞大餐").length >= 1, `the server has both ends of it (${JSON.stringify(there[0].carried)}; ${old.filter((e) => e.moved).length} ticked in the old one)`);
  // an expense of its own: what was spent is that alone
  await spend(pa, "200");
  await synced();
  const total = flat(await pa.locator(".split-standing").first().innerText());
  ok(total.includes("$200.00") && !total.includes("$250.00"), `spent: only what was bought here (${total})`);
  await pa.getByRole("tab", { name: t("settle") }).click();
  await pa.locator("svg.split-graph").waitFor();
  await nap(400);
  ok((await planOf(pa)).length === 3, `结清: the two dinners in one round (${(await planOf(pa)).join(" | ")})`);
  await pa.screenshot({ path: join(out, "carry-settle-zh-390x664.png") });
  // on the friend's phone the old ledger is square, and says where it went
  await pb.waitForFunction(`document.querySelector(".split-square")`);
  await nap(700);
  const square = flat(await pb.locator(".split-square").innerText());
  const plan = await planOf(pb);
  ok(square.includes(say("zh", "movedAll", { name: "圣诞大餐" })) && plan.some((x) => x.includes(say("zh", "movedTo", { name: "圣诞大餐" }))), `the old one is square, and says where what was left went (${square}; ${plan.join(" | ")})`);
  await pb.evaluate(() => window.scrollTo(0, 0));
  await pb.screenshot({ path: join(out, "carry-old-zh-390x664.png") });
  await axe("the old ledger, square", pb);
  await pb.locator(".split-due", { hasText: "已导入" }).first().locator("button.split-row").click();
  await pb.getByRole("dialog").waitFor();
  ok(flat(await pb.getByRole("dialog").innerText()).includes(say("zh", "movedElsewhere", { name: "圣诞大餐" })) && (await pb.getByRole("dialog").locator(".ui-sheet-footer button").count()) === 0, "opened there: nobody paid, and it can't be sent back from a phone without the new ledger");
  await pb.keyboard.press("Escape");
  await closed(pb);
  // sent back: the row opened, and both are as they were
  await pa.getByRole("tab", { name: t("expenses") }).click();
  await row.click();
  await sheet.getByRole("heading", { name: "《生日聚餐》没转的" }).waitFor();
  await nap(300);
  await pa.screenshot({ path: join(out, "carry-opened-zh-390x664.png") });
  await axe("the row, opened");
  // one of them paid by itself (Steve, 2026-12-25: 我导入了上一份账单，这个人临时给我转了上一份的钱): ticked, and 结清 has that much less
  const parts = sheet.locator(".split-pick");
  const theirs20 = parts.filter({ hasText: "$20.00" });
  ok((await parts.count()) === 2 && (await theirs20.getAttribute("aria-pressed")) === "false", `opened: each transfer it stands for, to tick (${(await parts.allInnerTexts()).map(flat).join(" | ")})`);
  await theirs20.click();
  await sheet.getByText(say("zh", "partSome", { all: "$50.00", paid: "$20.00" })).waitFor();
  ok(flat(await sheet.locator(".split-figure").innerText()) === "$30.00" && (await theirs20.getAttribute("aria-pressed")) === "true", `ticked: $30.00 left of it (${flat(await sheet.locator(".split-carry").innerText())})`);
  await nap(400);
  await pa.screenshot({ path: join(out, "carry-part-zh-390x664.png") });
  await axe("one of them ticked");
  await nap(1000);
  await theirs20.click();
  await pa.waitForFunction(`document.querySelector("dialog[open] .split-figure")?.textContent === "$50.00"`);
  ok(true, "tapped again: taken back");
  await theirs20.click();
  await pa.waitForFunction(`document.querySelector("dialog[open] .split-figure")?.textContent === "$30.00"`);
  await pa.keyboard.press("Escape");
  await closed(pa);
  const listed = flat(await row.innerText());
  ok(listed.includes(say("zh", "partRow", { amount: "$30.00" })) && (await pa.locator("#split-list .split-row", { hasText: say("zh", "paidPart", { name: "生日聚餐" }) }).count()) === 0, `账目: what is left of it, and the payment isn't a bill (${listed})`);
  await pa.screenshot({ path: join(out, "carry-part-list-zh-390x664.png") });
  await pa.getByRole("tab", { name: t("settle") }).click();
  await nap(500);
  const paidRow = pa.locator("#split-settle .split-row", { hasText: say("zh", "paidPart", { name: "生日聚餐" }) });
  ok((await paidRow.count()) === 1, `结清 has the payment (${flat(await paidRow.innerText())})`);
  const less = await planOf(pa);
  ok(less.some((x) => x.includes("阿丙") && x.includes("$80.00")) && !less.some((x) => x.includes("$100.00")), `结清: 阿丙 has that much less to pay (${less.join(" | ")})`);
  await pa.screenshot({ path: join(out, "carry-part-settle-zh-390x664.png") });
  await pa.getByRole("tab", { name: t("expenses") }).click();
  await row.click();
  await sheet.getByRole("heading", { name: "《生日聚餐》没转的" }).waitFor();
  ok(flat(await sheet.innerText()).includes(t("carriedBackPaid")), "undoing it says what becomes of the one that was paid");
  await sheet.getByRole("button", { name: t("carriedBack"), exact: true }).click();
  await closed(pa);
  await row.waitFor({ state: "detached" });
  await pb.waitForFunction(`!document.querySelector(".split-square")`);
  await pb.waitForFunction(`!document.querySelector("#split-settle .split-due")?.parentElement?.textContent.includes("已导入")`);
  await pb.waitForFunction(`document.querySelector("#split-settle")?.textContent.match(/已转/g)?.length >= 2`);
  ok((await planOf(pb)).filter((x) => !x.includes("已转")).length === 1, `undone: gone from here; there the one that was paid is paid, and the other is to be paid again (${(await planOf(pb)).join(" | ")})`);
  // (taken back there, for the rest of this)
  await pb.locator(".split-due", { hasText: "$20.00" }).locator("button.split-due-ring.is-paid").click();
  await pb.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => !h.waiting.length)`);
  await dot().waitFor();
  // no signal: it waits
  await nap(4000);
  await a.setOffline(true);
  await way().click();
  await sheet.getByText(t("carryAway")).waitFor({ timeout: 15_000 });
  ok((await sheet.getByRole("button", { name: t("retry"), exact: true }).count()) === 1 && (await bring.count()) === 0, "with no signal: it says why, and only 再试一次");
  await a.setOffline(false);
  await sheet.getByRole("button", { name: t("retry"), exact: true }).click();
  await pa.waitForFunction(`document.querySelector("dialog[open] .ui-sheet-footer .ui-button-primary")?.disabled === false`);
  ok(true, "and again with one: ready");
  await pa.keyboard.press("Escape");
  await closed(pa);
  // a friend who is in both and started neither: a line over the list says so, and nothing comes up by itself
  await button(pa, "more").click();
  await sheet.getByRole("button", { name: re(t("invite")) }).click();
  await sheet.getByRole("button", { name: re(t("copyInvite")) }).click();
  const second = String(await pa.evaluate("navigator.clipboard.readText()")).split("\n").pop() ?? "";
  await pa.keyboard.press("Escape");
  await closed(pa);
  const oldPage = pb.url();
  await pb.goto("about:blank");
  await pb.goto(second);
  await pb.locator(".split-who").getByRole("button", { name: re("阿乙") }).click();
  const nudge = pb.locator(".split-settle-nudge", { hasText: "生日聚餐" });
  await nudge.waitFor();
  await nap(2000);
  ok(flat(await nudge.innerText()).includes(say("zh", "carryNudge", { name: "生日聚餐", amount: "$50.00" })) && (await pb.locator("dialog[open]", { has: pb.locator(".split-carry") }).count()) === 0, `a friend in both: a line over the list, no sheet by itself (${flat(await nudge.innerText())})`);
  await pb.screenshot({ path: join(out, "carry-nudge-zh-390x664.png") });
  await axe("the word over the list", pb);
  await nudge.getByRole("button", { name: t("close"), exact: true }).click();
  await pb.reload();
  await pb.locator(".split-dock").waitFor();
  await nap(500);
  ok((await nudge.count()) === 0 && (await dot(pb).count()) === 1, "dismissed: it isn't said again, and the button is there");
  await pb.goto("about:blank");
  await pb.goto(oldPage);
  await pb.getByRole("tab", { name: t("settle") }).click();
  await pb.locator("#split-settle .split-due").first().waitFor();
  await button(pa, "more").click();
  await pa.getByRole("dialog").getByRole("button", { name: re(t("carryRow")) }).click();
  await sheet.getByRole("heading", { name: t("carryTitle") }).waitFor();
  await pa.waitForFunction(`document.querySelector("dialog[open] .ui-sheet-footer .ui-button-primary")?.disabled === false`);
  await bring.click();
  await closed(pa);
  await row.waitFor();
  // 撤销 on the toast
  await pa.locator(".ui-toast").getByRole("button", { name: t("undo"), exact: true }).click();
  await row.waitFor({ state: "detached" });
  ok(true, "from ⋯ too, and 撤销 on the toast sends it back");
  // (the mouse this check has instead of a finger is still on the toast, which stays while it is)
  await pa.mouse.move(200, 640);
  await pa.locator(".ui-toast").waitFor({ state: "detached" });
  await synced();
  // carried again. A phone that only has the new ledger: slid aside, it says what can be done there, and it can be deleted
  const again = async () => {
    await button(pa, "more").click();
    await pa.getByRole("dialog").getByRole("button", { name: re(t("carryRow")) }).click();
    await sheet.getByRole("heading", { name: t("carryTitle") }).waitFor();
    await pa.waitForFunction(`document.querySelector("dialog[open] .ui-sheet-footer .ui-button-primary")?.disabled === false`);
    await bring.click();
    await closed(pa);
    await row.waitFor();
    await synced();
  };
  await again();
  const { theirs: c, p: pc } = await friend("阿丙");
  const theirRow = pc.locator("#split-list .split-row", { hasText: "《生日聚餐》没转的" });
  await theirRow.click();
  const theirSheet = pc.getByRole("dialog");
  await theirSheet.getByText(say("zh", "carriedAway", { name: "生日聚餐" })).waitFor();
  ok((await theirSheet.getByRole("button", { name: t("carriedBack"), exact: true }).count()) === 0, "a phone without the old ledger can't send it back, and says who can");
  await nap(300);
  await pc.screenshot({ path: join(out, "carry-away-zh-390x664.png") });
  await axe("there, opened", pc);
  await theirSheet.getByRole("button", { name: t("deleteExpense"), exact: true }).click();
  await closed(pc);
  await theirRow.waitFor({ state: "detached" });
  await row.waitFor({ state: "detached" });
  ok((await pb.locator(".split-square").count()) === 1, "deleted there: gone from the new ledger, and the old one still says it went");
  // from the old one it comes back all the same
  await pb.locator(".split-due", { hasText: "已导入" }).first().waitFor();
  await pa.locator(".split-bar button").first().click();
  await pa.locator(MINE, { hasText: "生日聚餐" }).click();
  await pa.getByRole("tab", { name: t("settle") }).click();
  await pa.locator(".split-due", { hasText: "已导入" }).first().locator("button.split-row").click();
  await sheet.getByRole("button", { name: t("movedBack"), exact: true }).click();
  await closed(pa);
  await pb.waitForFunction(`!document.querySelector(".split-square")`);
  ok((await planOf(pb)).filter((x) => !x.includes("已转")).length === 2, "and brought back from the old one, it is unpaid there again");
  // the new ledger deleted for everyone: what had come to it goes back first
  await pa.mouse.move(200, 640);
  await pa.locator(".ui-toast").waitFor({ state: "detached" });
  await pa.locator(".split-bar button").first().click();
  await pa.locator(MINE, { hasText: "圣诞大餐" }).click();
  await pa.locator(".split-standing").first().waitFor();
  await again();
  await pb.waitForFunction(`document.querySelector(".split-square")`);
  await pa.mouse.move(200, 640);
  await pa.locator(".ui-toast").waitFor({ state: "detached" });
  await button(pa, "more").click();
  await pa.getByRole("dialog").getByRole("button", { name: re(t("eraseIt")) }).click();
  await pa.getByRole("dialog").getByText(say("zh", "eraseSendsBack", { name: "生日聚餐" })).waitFor();
  await nap(600);
  await pa.screenshot({ path: join(out, "carry-erase-zh-390x664.png") });
  const yes = pa.getByRole("dialog").getByRole("button", { name: t("eraseYes"), exact: true });
  const asked = await yes.boundingBox();
  ok(!!asked && asked.y + asked.height <= 664, `deleting is asked about in sight, down to its buttons (${asked ? Math.round(asked.y + asked.height) : "?"} of 664)`);
  await yes.click();
  await pa.locator(MINE).first().waitFor();
  await pb.waitForFunction(`!document.querySelector(".split-square")`);
  ok((await planOf(pb)).filter((x) => !x.includes("已转")).length === 2 && (await pa.locator(MINE).count()) === 1, "the new ledger deleted for everyone: unpaid in the old one again");
  await c.close();
  // and a new one, with something left in it too
  await start(pa, "跨年", ["阿甲", "阿乙", "阿丙"]);
  await synced();
  await spend(pa, "200");
  await synced();
  // a third ledger, in US dollars, in English on the narrowest phone: at today's rate
  await pa.locator(".split-bar button").first().click();
  await start(pa, "西雅图", ["阿甲", "阿乙", "阿丙"]);
  await synced();
  await pa.evaluate((id) => {
    const kept = JSON.parse(localStorage.getItem("changle.split.v2")!);
    for (const h of kept.held) if (h.server.id === id) h.server.currency = "USD";
    localStorage.setItem("changle.split.v2", JSON.stringify(kept));
    const settings = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...settings, lang: "en" }));
  }, path(pa).split("/").pop()!);
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.reload();
  // (two have something left now: the last one used comes first, and the sheet offers both)
  await way().click();
  const which = sheet.getByRole("list", { name: say("en", "carryWhich") }).getByRole("button");
  await which.first().waitFor();
  ok((await which.count()) === 2, `two ledgers with something left, to choose from (${(await which.allInnerTexts()).map(flat).join(" | ")})`);
  await which.filter({ hasText: "生日聚餐" }).click();
  await pa.waitForFunction(`document.querySelector("dialog[open] .ui-sheet-footer .ui-button-primary")?.disabled === false`);
  await nap(400);
  const usd = flat(await sheet.innerText());
  ok(usd.includes("At today's rate: 1 CAD = ") && /Import (US)?\$35\.\d\d/.test(usd), `from Canadian dollars to US ones, at today's rate (${usd.slice(-160)})`);
  await pa.screenshot({ path: join(out, "carry-usd-en-320x568.png") });
  const wide = await pa.evaluate(() => [...document.querySelectorAll("dialog[open] *")].filter((e) => { const r = e.getBoundingClientRect(); return !e.closest(".split-books") && r.width > 1 && (r.right > innerWidth + 0.5 || r.left < -0.5); }).length);
  ok(wide === 0, "in English at 320 nothing is wider than the phone (the ledgers slide in a row of their own)");
  await b.close();
  await a.close();
}

// ---------- import: 导入之前的账单, people under other names ----------
/**
 * 导入之前的账单 where the names don't agree (Steve, 2026-12-25: 人的名字在每个账单会有不同的情况…你要先问用户这个是上次那个账单的…吗;
 * Import.tsx, alike.ts): the sheet that comes up by itself asks about each one, brings along who isn't there, leaves out what
 * is ticked off, and remembers what it was told. Then with nothing left anywhere, with ten people, and in English on the
 * narrowest phone.
 */
async function importing() {
  if (!local) {
    console.log("import: skipped (it starts ledgers, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const flat = (x: string) => x.replace(/\s+/g, " ").trim();
  const a = await phone(390, 844, "zh");
  const pa = await open(a, true);
  const synced = (page = pa) => page.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => h.made && !h.waiting.length)`);
  const sheet = pa.getByRole("dialog");
  const bring = sheet.locator(".ui-sheet-footer .ui-button").last();
  const ready = () => pa.waitForFunction(`document.querySelector("dialog[open] .ui-sheet-footer .ui-button-primary")?.disabled === false`);
  const back = async (page = pa) => page.locator(".split-bar button").first().click();
  const picks = async () => (await sheet.locator(".split-pick").allInnerTexts()).map(flat);
  const axe = async (where: string, page = pa) => {
    const found = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${where}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  };
  /** the smallest thing to tap on the sheet, and whether anything runs out at a side (the ledgers' own row slides) */
  const room = (page = pa) =>
    page.locator("dialog[open]").evaluate((d) => {
      const shown = [...d.querySelectorAll("button:not(.ui-sheet-handle), select")].map((b) => b.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1);
      const out = [...d.querySelectorAll("*")].filter((e) => !e.closest(".split-books")).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 1);
      return { small: Math.round(Math.min(...shown.map((r) => r.height))), wide: Math.round(Math.max(0, ...out.map((r) => r.right - innerWidth), ...out.map((r) => -r.left))) };
    });

  // 1. five at the first dinner: four owe you $20. At the next, two of them under other names, and two who aren't there
  await start(pa, "跨年大餐", ["Kevin", "Emma", "小林", "阿强"]);
  await synced();
  await spend(pa, "100");
  await synced();
  await back();
  await start(pa, "圣诞大餐", ["Kevn", "艾玛", "小美"], true);
  await sheet.getByRole("heading", { name: t("importCame") }).waitFor();
  const same = sheet.locator(".split-same");
  await same.first().waitFor();
  const asked = (await same.allInnerTexts()).map(flat);
  const ask = (here: string, there: string) => `${say("zh", "importSame", { here, name: "跨年大餐", there })} ${say("zh", "importSameToo", { due: say("zh", "dueYou", { amount: "$20.00" }) })}`;
  ok(asked.length === 2 && asked[0].includes(ask("Kevn", "Kevin")) && asked[1].includes(ask("艾玛", "Emma")), `it asks about both, with what they still owe (${asked.join(" | ")})`);
  ok((await sheet.locator(".split-pick").count()) === 0 && (await bring.isDisabled()) && flat(await bring.innerText()) === t("importPick"), `nobody is taken for anybody: nothing goes until one is answered (${flat(await bring.innerText())})`);
  const line = flat(await sheet.locator(".split-absent-line").innerText());
  ok(line.includes(say("zh", "carryStay", { who: "小林、阿强", n: 2 })), `who isn't here is said in a line (${line})`);
  await nap(400);
  await pa.screenshot({ path: join(out, "import-names-zh-390x844.png") });
  await axe("asked about names");
  const first = await room();
  ok(first.small >= 44 && first.wide <= 0, `nothing to tap under 44px (${first.small}), nothing out at a side (${first.wide})`);
  // one is; the other isn't, comes along by her own name, and is, after all
  const answer = (i: number, yes: boolean) => same.nth(i).getByRole("button", { name: t(yes ? "importSameYes" : "importSameNo"), exact: true });
  await answer(0, true).click();
  await ready();
  ok((await picks()).join() === `${say("zh", "paysYou", { from: "Kevn" })} ${say("zh", "importAka", { name: "跨年大餐", there: "Kevin" })} $20.00` && flat(await bring.innerText()) === say("zh", "carryDo", { amount: "$20.00" }), `是 TA: hers goes, under the name here (${(await picks()).join(" | ")})`);
  await answer(1, false).click();
  const else1 = same.nth(1).locator("select");
  const choices = (await else1.locator("option").allInnerTexts()).map(flat);
  ok(choices.join() === [t("importLeave"), t("importJoin"), say("zh", "importIs", { name: "小美" })].join(), `不是: left out, brought along, or somebody else here (${choices.join(", ")})`);
  await else1.selectOption("+");
  ok((await picks()).some((x) => x === `${say("zh", "paysYou", { from: "Emma" })} $20.00`) && flat(await same.nth(1).innerText()).includes(say("zh", "importJoinWhy", { who: "Emma" })), `brought along: said what that does (${flat(await same.nth(1).innerText())})`);
  await answer(1, true).click();
  ok((await picks()).some((x) => x.startsWith(say("zh", "paysYou", { from: "艾玛" }))) && (await else1.count()) === 0 && (await answer(1, true).getAttribute("aria-pressed")) === "true", `and changed back: 艾玛 is Emma (${(await picks()).join(" | ")})`);
  // those who aren't here, one by one
  await sheet.getByRole("button", { name: t("importSort"), exact: true }).click();
  const absent = sheet.locator(".split-absent > li");
  ok((await absent.count()) === 2, "one line each for who isn't here");
  await absent.filter({ hasText: "小林" }).locator("select").selectOption("+");
  ok((await picks()).length === 3 && flat(await bring.innerText()) === say("zh", "carryDo", { amount: "$60.00" }), `小林 comes along: three transfers, $60.00 (${flat(await bring.innerText())})`);
  // one left out, and put back
  const kevn = sheet.locator("button.split-pick", { hasText: "Kevn" });
  await kevn.click();
  ok((await kevn.getAttribute("aria-pressed")) === "false" && flat(await bring.innerText()) === say("zh", "carryDo", { amount: "$40.00" }), `one left out: $40.00 (${flat(await bring.innerText())})`);
  await kevn.click();
  await absent.first().scrollIntoViewIfNeeded();
  await nap(400);
  await pa.screenshot({ path: join(out, "import-along-zh-390x844.png") });
  await axe("who comes along");
  await bring.click();
  await closed(pa);
  const brought = pa.locator("#split-list .split-row", { hasText: say("zh", "carriedTitle", { name: "跨年大餐" }) });
  await brought.waitFor();
  await synced();
  const seats = (await pa.locator(".split-seat-name").allInnerTexts()).map(flat);
  ok(flat(await brought.innerText()).includes("$60.00") && seats.includes("小林") && !seats.includes("Emma") && !seats.includes("阿强"), `brought over: $60.00, and 小林 has a seat (${flat(await brought.innerText())}; ${seats.join(", ")})`);
  await nap(400);
  await pa.screenshot({ path: join(out, "import-done-zh-390x844.png") });
  const secondId = path(pa).split("/").pop()!;
  const kept = await keptBy(pa);
  const held = kept.held.find((h) => h.server.id === secondId)!;
  const there = (await onServer(pa, secondId, held.key)).ledger as { members: { name: string }[]; entries: { carried?: { moves?: unknown[] } }[] };
  ok(there.members.length === 5 && there.entries.length === 1 && there.entries[0].carried?.moves?.length === 3, `the server has it so too (${there.members.map((m) => m.name).join(", ")}; ${there.entries[0].carried?.moves?.length} transfers)`);
  // the old one: only 阿强's is left
  await back();
  await pa.locator(MINE, { hasText: "跨年大餐" }).click();
  await pa.getByRole("tab", { name: t("settle") }).click();
  await pa.locator("#split-settle .split-due").first().waitFor();
  const oldPlan = await planOf(pa);
  ok(oldPlan.filter((x) => !x.includes(t("movedStatus")) && !x.includes("已导入")).length === 1 && oldPlan.some((x) => x.includes("阿强") && x.includes("$20.00")), `there, only 阿强's is still to be paid (${oldPlan.join(" | ")})`);
  await back();

  // 2. the third: Kevn is Kevin, which was said before, so it isn't asked again; and it can still be said that he isn't
  await start(pa, "年夜饭", ["Kevin", "艾玛"], true);
  await sheet.getByRole("heading", { name: t("importCame") }).waitFor();
  await sheet.locator(".split-pick").first().waitFor();
  const books = sheet.locator(".split-books button");
  if (await books.count()) await books.filter({ hasText: "圣诞大餐" }).click();
  await ready();
  const known = (await picks()).join(" | ");
  ok(known.includes(`${say("zh", "paysYou", { from: "Kevin" })} ${say("zh", "importAka", { name: "圣诞大餐", there: "Kevn" })}`) && (await same.count()) === 0, `said once, known from then on (${known})`);
  await nap(400);
  await pa.screenshot({ path: join(out, "import-known-zh-390x844.png") });
  await axe("known from before");
  await sheet.getByRole("button", { name: t("importNotThem"), exact: true }).click();
  ok(!(await picks()).some((x) => x.includes("Kevin")) && (await absent.filter({ hasText: "Kevn" }).count()) === 1, `不是同一个人: his stays there, and he can be pointed out (${(await picks()).join(" | ")})`);
  await absent.filter({ hasText: "Kevn" }).locator("select").selectOption({ label: say("zh", "importIs", { name: "Kevin" }) });
  ok((await picks()).some((x) => x.includes("Kevin")), `and pointed out again (${(await picks()).join(" | ")})`);
  await sheet.getByRole("button", { name: t("ownNo"), exact: true }).click();
  await closed(pa);
  // from the button beside 记一笔: the same, without 先不用; and the phone's back closes it
  await pa.locator(".split-import-button").click();
  await sheet.getByRole("heading", { name: t("carryTitle") }).waitFor();
  ok((await sheet.getByRole("button", { name: t("ownNo"), exact: true }).count()) === 0 && (await sheet.locator(".split-pick").count()) > 0, "from the button: the same sheet, and nothing to put off");
  await pa.goBack();
  await closed(pa);
  ok(path(pa).startsWith("/split/") && (await pa.locator(".split-dock").count()) === 1, "the phone's back closes it, and stays on the ledger");
  // a ledger the server wouldn't make (today's allowance used up): nothing goes to it, or the others would be told it went where nobody can look
  await a.route("**/split/api/ledgers", (route) => (route.request().method() === "POST" ? route.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "limit" }) }) : route.fallback()));
  await back();
  await start(pa, "周二晚饭", ["Kevn", "艾玛"], true);
  await nap(2500);
  const came = await pa.locator("dialog[open]").count();
  await pa.locator(".split-import-button").click();
  await sheet.locator(".split-pick").first().waitFor();
  await sheet.getByText(t("notMade")).waitFor();
  ok(came === 0 && (await bring.isDisabled()), "a ledger that isn't on the server yet: nothing comes up by itself, and from the button it says why nothing can go yet");
  await a.close();

  // 3. nothing left in any of them
  const b = await phone(390, 664, "zh");
  const pb = await open(b, true);
  await start(pb, "火锅局", ["小林"]);
  await synced(pb);
  await spend(pb, "50");
  await synced(pb);
  await pb.getByRole("tab", { name: t("settle") }).click();
  await pb.locator("button.split-due-ring:not(.is-paid)").click();
  await synced(pb);
  await back(pb);
  await start(pb, "早茶", ["小林"], true);
  await nap(2500);
  ok((await pb.locator("dialog[open]").count()) === 0 && (await pb.locator(".split-import-button").count()) === 1 && (await pb.locator(".split-import-icon > i").count()) === 0, "all paid there: nothing comes up, and the button has no dot");
  await pb.locator(".split-import-button").click();
  await pb.getByRole("dialog").getByText(t("importNone")).waitFor();
  await nap(400);
  await pb.screenshot({ path: join(out, "import-none-zh-390x664.png") });
  await axe("nothing to import", pb);
  await pb.getByRole("dialog").getByRole("button", { name: t("gotIt"), exact: true }).click();
  await closed(pb);
  await b.close();

  // 4. ten at both, on the smallest phone, in English
  const ten = ["Alex", "Bruno", "Chloe", "Dmitri", "Elena", "Farid", "Grace", "Hassan", "Ingrid"];
  const c = await phone(320, 568, "zh");
  const pc = await open(c, true);
  await start(pc, "Friendsgiving", ten);
  await synced(pc);
  await spend(pc, "300");
  await synced(pc);
  await back(pc);
  await start(pc, "New Year's Eve", ten.map((n, i) => (i === 3 ? "Dimitri" : n)));
  await synced(pc);
  await pc.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...settings, lang: "en" }));
  });
  await pc.reload();
  await pc.locator(".split-dock").waitFor();
  const dock = async (width: number, height: number) => {
    await pc.setViewportSize({ width, height });
    await nap(300);
    return pc.locator(".split-page > .split-dock > .split-dock-row").evaluate((d) => {
      const all = [...d.children].map((x) => x.getBoundingClientRect());
      const add = d.querySelector(".ui-button-content")!;
      return { small: Math.round(Math.min(...all.map((r) => Math.min(r.width, r.height)))), out: Math.round(Math.max(...all.map((r) => r.right)) - innerWidth), lines: Math.round(add.getBoundingClientRect().height / parseFloat(getComputedStyle(add).lineHeight)), n: all.length };
    });
  };
  const [usual, less, least] = [await dock(390, 664), await dock(360, 640), await dock(320, 568)];
  ok([usual, less, least].every((d) => d.n === 4 && d.small >= 44 && d.out <= 0) && usual.lines === 1 && less.lines === 1 && least.lines <= 2, `four at the thumb in English at 390, 360 and 320 (${JSON.stringify([usual, less, least])})`);
  await pc.screenshot({ path: join(out, "import-dock-en-320x568.png") });
  await pc.locator(".split-import-button").click();
  const theirs = pc.getByRole("dialog");
  await theirs.locator(".split-pick").first().waitFor();
  await pc.waitForFunction(`document.querySelector("dialog[open] .ui-sheet-footer .ui-button-primary")?.disabled === false`);
  await nap(400);
  await pc.screenshot({ path: join(out, "import-ten-en-320x568.png") });
  const small = await room(pc);
  ok((await theirs.locator(".split-pick").count()) === 8 && (await theirs.locator(".split-same").count()) === 1 && small.small >= 44 && small.wide <= 0, `ten people: eight go as they are, one is asked about (${await theirs.locator(".split-pick").count()}; ${JSON.stringify(small)})`);
  await axe("ten people, in English", pc);
  await theirs.getByRole("button", { name: say("en", "importSameYes"), exact: true }).click();
  const all = theirs.locator(".ui-sheet-footer .ui-button-primary");
  ok(flat(await all.innerText()) === say("en", "carryDo", { amount: "$270.00" }), `and all nine: ${flat(await all.innerText())}`);
  await all.click();
  await closed(pc);
  await pc.getByRole("tab", { name: say("en", "settle") }).click();
  await pc.locator("#split-settle .split-due").first().waitFor();
  ok((await planOf(pc)).length === 9, `nine to pay (${(await planOf(pc)).length})`);
  await c.close();

  // 5. the old one is settled through one person (Steve, 2026-12-26: 新的账单的算法和旧账单的算法没有保持一致): the same transfers here, line for line
  const d = await phone(390, 664, "zh");
  await d.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
  const pd = await open(d, true);
  const its = pd.getByRole("dialog");
  const go = its.locator(".ui-sheet-footer .ui-button-primary");
  const goes = () => pd.waitForFunction(`document.querySelector("dialog[open] .ui-sheet-footer .ui-button-primary")?.disabled === false`);
  const lines = async (page = pd) => (await page.getByRole("dialog").locator(".split-pick").allInnerTexts()).map(flat);
  type Entry = { id: string; kind: string; carried?: { moves?: { from: string; to: string; amount: number }[] }; moved?: object };
  const onIt = async (id: string) => (await onServer(pd, id, (await keptBy(pd)).held.find((h) => h.server.id === id)!.key)).ledger as unknown as { hub?: string; members: { id: string; name: string }[]; entries: Entry[] };
  await start(pd, "生日局", ["阿甲", "阿乙", "阿丙"]);
  await synced(pd);
  // you are owed 70 and 阿甲 30; through you, 阿乙 and 阿丙 pay you 50 each and you pay 阿甲. (In the fewest, one of them would pay 阿甲)
  await spend(pd, "120");
  await pd.locator(".split-dock .split-dock-way", { hasText: t("waySentence") }).click();
  await its.locator("textarea").fill("蛋糕 80 阿甲付的 大家平分");
  await its.locator(".ui-sheet-footer .ui-button-primary").click();
  await closed(pd);
  await pd.getByRole("tab", { name: t("settle") }).click();
  const fewest = await planOf(pd);
  await pd.getByRole("radiogroup", { name: t("settleWay") }).getByRole("radio", { name: t("wayHub") }).click();
  await pd.locator(".split-hub-line").waitFor();
  await synced(pd);
  const through = await planOf(pd);
  const want = [say("zh", "paysYou", { from: "阿乙" }), say("zh", "paysYou", { from: "阿丙" }), say("zh", "youPay", { to: "阿甲" })];
  ok(through.length === 3 && want.every((w) => through.some((x) => x.startsWith(w))) && !want.every((w) => fewest.some((x) => x.startsWith(w))), `the old ledger, all to you (${through.join(" | ")}; in the fewest: ${fewest.join(" | ")})`);
  await back(pd);
  await start(pd, "圣诞局", ["阿甲", "阿乙", "阿丙"], true);
  await its.getByRole("heading", { name: t("importCame") }).waitFor();
  await goes();
  const asIs = flat(await its.innerText());
  const same3 = (all: string[]) => all.length === 3 && [["阿乙", "$50.00"], ["阿丙", "$50.00"], ["阿甲", "$30.00"]].every(([who, much]) => all.some((x) => x.includes(who) && x.includes("你") && x.includes(much)));
  ok(same3(await lines()) && flat(await go.innerText()) === say("zh", "carryDo", { amount: "$100.00" }) && asIs.includes(say("zh", "passedOn", { who: "你", amount: "$30.00" })) && asIs.includes(say("zh", "carryHub", { who: "你" })), `the sheet: the same three, why they come to $100, and that everyone will pay you here too (${asIs})`);
  await nap(400);
  await pd.screenshot({ path: join(out, "import-hub-zh-390x664.png") });
  await axe("all to one person there", pd);
  await go.click();
  await closed(pd);
  const hubRow = pd.locator("#split-list .split-row", { hasText: say("zh", "carriedTitle", { name: "生日局" }) });
  await hubRow.waitFor();
  await synced(pd);
  const newId = path(pd).split("/").pop()!;
  const meThere = (await onIt(newId)).members[0].id;
  const toast = flat(await pd.locator(".ui-toast").innerText());
  ok(toast.includes(say("zh", "carryDoneHub", { who: "你" })) && (await onIt(newId)).hub === meThere, `imported: said so, and the server has it (${toast})`);
  await pd.locator(".ui-toast").getByRole("button", { name: t("undo"), exact: true }).click();
  await hubRow.waitFor({ state: "detached" });
  await synced(pd);
  ok(!(await onIt(newId)).hub, "撤销 takes both back");
  await pd.mouse.move(200, 640);
  await pd.locator(".ui-toast").waitFor({ state: "detached" });
  // again, as a page from before 2026-12-25's evening sent it: without the transfers it stands for. In English, on the narrowest phone
  let bare = 0;
  await d.route("**/split/api/ledgers/*/changes", async (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as { changes?: { change: { do: string; expense?: Entry } }[] };
    for (const { change } of body.changes ?? [])
      if (change.do === "expense" && change.expense?.carried?.moves) {
        delete change.expense.carried.moves;
        bare++;
      }
    await route.continue({ postData: JSON.stringify(body) });
  });
  await pd.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...settings, lang: "en" }));
  });
  await pd.setViewportSize({ width: 320, height: 568 });
  await pd.reload();
  await pd.locator(".split-import-button").click();
  await goes();
  await its.getByText(say("en", "carryHub", { who: "you" })).scrollIntoViewIfNeeded();
  await nap(400);
  await pd.screenshot({ path: join(out, "import-hub-en-320x568.png") });
  const tight = await room(pd);
  ok(tight.small >= 44 && tight.wide <= 0, `in English at 320: ${JSON.stringify(tight)}`);
  await go.click();
  await closed(pd);
  const row5 = pd.locator("#split-list .split-row", { hasText: say("en", "carriedTitle", { name: "生日局" }) });
  await row5.waitFor();
  await pd.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => !h.waiting.length && (h.server.name !== "圣诞局" || h.server.entries.some((e) => e.carried && e.gone === undefined && e.carried.moves)))`);
  const told = (await onIt(newId)).entries.find((e) => e.carried && !("gone" in e))!;
  ok(bare === 1 && told.carried!.moves!.length === 3 && told.carried!.moves!.filter((m) => m.to === meThere && m.amount === 5000).length === 2, `an entry without its transfers: this phone, which has the old ledger too, tells it them (${JSON.stringify(told.carried!.moves!.map((m) => m.amount))})`);
  await d.unroute("**/split/api/ledgers/*/changes");
  await row5.click();
  await its.getByRole("heading", { name: say("en", "carriedTitle", { name: "生日局" }) }).waitFor();
  const opened = flat(await its.innerText());
  ok((await lines()).length === 3 && opened.includes(say("en", "passedOn", { who: "you", amount: "$30.00" })) && flat(await its.locator(".split-figure").innerText()) === "$100.00", `opened: the old ledger's three (${opened})`);
  await its.locator(".split-pick", { hasText: "阿乙" }).click();
  await its.getByText(say("en", "partCount", { n: 3, paid: 1 })).waitFor();
  ok(flat(await its.locator(".split-figure").innerText()) === "$50.00", `阿乙 paid you: 1 of 3, and $50 left of it (${flat(await its.locator(".split-figure").innerText())})`);
  await nap(400);
  await pd.screenshot({ path: join(out, "import-hub-part-en-320x568.png") });
  await axe("the old ledger's transfers, one paid", pd);
  await nap(700);
  await its.locator(".split-pick", { hasText: "阿乙" }).click();
  await its.getByText(say("en", "partCount", { n: 3, paid: 1 })).waitFor({ state: "detached" });
  await pd.keyboard.press("Escape");
  await closed(pd);
  await synced(pd);
  // with nothing answering, it can't be told: it is shown so all the same
  await pd.evaluate((key) => {
    const kept = JSON.parse(localStorage.getItem(key)!) as { held: { server: { entries: Entry[] } }[] };
    for (const h of kept.held) for (const e of h.server.entries) if (e.carried) delete e.carried.moves;
    localStorage.setItem(key, JSON.stringify(kept));
  }, KEPT);
  await d.route(API, (route) => route.abort("internetdisconnected"));
  await d.routeWebSocket(/\/split\/api\//, (ws) => ws.close());
  await pd.reload();
  await row5.click();
  await its.locator(".split-pick").first().waitFor();
  const alone = await lines();
  ok(alone.length === 3 && alone.filter((x) => x.includes("$50.00")).length === 2 && alone.some((x) => x.includes("$30.00")) && !(await keptBy(pd)).held.some((h) => h.waiting.length), `no signal: the same three (${alone.join(" | ")})`);
  await d.close();
}

// ---------- sample: 示例账本, and 跟着手指学一遍 ----------
/**
 * 示例账本 and 跟着手指学一遍 (Steve, 2027-01-02: 做出来三个示例账单供玩家编辑，并且也做一个手势引导教玩家怎么用; Sample.tsx, Lesson.tsx), on a phone
 * that has no ledgers, in Chinese at 390 and in English at 320. An example is changed like any ledger, and is never anywhere
 * but on the phone: every request made meanwhile is looked at. The lesson is tapped through with the page's own buttons, which
 * only works while nothing of it is in their way; then it is left to tap by itself.
 */
async function sampling() {
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  for (const [lang, width, height] of [["zh", 390, 664], ["en", 320, 568]] as const) {
    const at = `${lang} ${width}x${height}`;
    const w = (k: Word) => W[k][lang];
    const a = await phone(width, height, lang);
    await a.grantPermissions(["clipboard-read", "clipboard-write"]);
    const pa = await a.newPage();
    watch(pa);
    /** whatever asks 两清's server for anything, but for the phone's own ledgers as the list opens; and whatever names an example, anywhere */
    const asked: string[] = [];
    pa.on("websocket", (s) => asked.push(s.url()));
    pa.on("request", (r) => {
      if (!["fetch", "xhr", "ping", "other"].includes(r.resourceType())) return;
      const u = new URL(r.url());
      if ((u.pathname.startsWith("/split/api/") && !u.pathname.endsWith("/phone/ledgers")) || /sample/.test(u.pathname + (r.postData() ?? ""))) asked.push(u.pathname);
    });
    const press = (k: Word) => pa.getByRole("button", { name: w(k), exact: true });
    const sheet = pa.locator("dialog[open]:not(.ui-sheet-leaving)");
    const wrong = async (name: string) => {
      const said = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.map((v) => `${v.id} ${v.nodes.slice(0, 3).map((n) => n.target).join(" ")}`);
      const small = await pa.evaluate(() => [...document.querySelectorAll<HTMLElement>(".split-page button, .split-page a, .split-coach button, dialog[open] button")].filter((b) => b.getClientRects().length && !b.closest("[inert]") && Math.min(b.offsetHeight, b.offsetWidth) < 44).map((b) => b.textContent || b.getAttribute("aria-label")));
      ok(!said.length && !small.length, `${at}: ${name}: nothing found by axe, nothing too small to press${said.length + small.length ? ` (${[...said, ...small].join("; ")})` : ""}`);
      await pa.screenshot({ path: join(out, `sample-${name.replace(/\W+/g, "-")}-${lang}-${width}x${height}.png`) });
    };
    const put = async (digits: string) => {
      await press("addExpense").click();
      await type(pa, digits);
      await press("done").click();
      await pa.locator(".split-keys").waitFor({ state: "hidden" });
    };
    const sums = async () => (await pa.locator("#split-list .split-row-amount").allTextContents()).map((x) => x.replace(/\s/g, ""));
    const mine = async () => ((await keptBy(pa)) as Kept | null)?.held.length ?? 0;

    // ---- the first page ----
    await pa.goto(`${base}/split`);
    await press("start").waitFor();
    const practice = pa.locator(".split-practice");
    const cards = practice.locator(".split-ledger");
    await cards.nth(2).waitFor();
    const metas = await cards.locator(".split-ledger-meta").allInnerTexts();
    const names = await cards.locator("strong").allInnerTexts();
    const fits = await pa.evaluate(() => Math.round(innerHeight - document.querySelector(".split-first-actions .ui-button-primary")!.getBoundingClientRect().bottom));
    ok(metas.length === 3 && metas.every((x) => x.startsWith(w("sampleTag"))) && new Set(names).size === 3 && (await practice.locator(".split-lesson-card").count()) === 1 && fits >= 0, `${at}: a phone with no ledgers: under 开一个账本 (${fits}px left of the first screen) the lesson and three examples, each said to be one (${names.join(" | ")})`);
    await wrong("the first page");

    // ---- one of them, changed ----
    await cards.nth(1).click();
    const band = pa.locator(".split-sample-band");
    await band.waitFor();
    const before = await sums();
    ok(path(pa) === "/split/sample-hotpot" && before.length === 3 && (await press("sampleAgain").count()) === 0 && (await pa.locator(".split-page > .split-sync").count()) === 0, `${at}: it opens as any ledger does, said to be an example; nothing to start over yet (${before.join(" ")})`);
    await wrong("an example");
    await put("42");
    ok((await sums()).length === 4 && (await sums()).some((x) => x.includes("42.00")) && (await press("sampleAgain").count()) === 1, `${at}: an expense goes in like in any other, and then it can be started over`);
    // what it can't do: said, and the way to a ledger that can
    const needs = async (said: Word, look = false) => {
      const why = sheet.filter({ hasText: w(said) });
      await why.waitFor();
      ok((await why.getByRole("button", { name: w("sampleStart"), exact: true }).count()) === 1, `${at}: 「${w(said)}」, and the way to one`);
      if (look) await wrong("what it can't do");
      await pa.keyboard.press("Escape");
      await closed(pa);
    };
    await press("more").click();
    await sheet.getByRole("button", { name: w("invite"), exact: true }).click();
    await needs("sampleNoInvite");
    await pa.locator(".split-receipts-button").click();
    await needs("sampleNoPhoto", true);
    await press("more").click();
    const menu = (await sheet.innerText()).replace(/\s+/g, " ");
    ok(![w("storage"), w("signInHint"), w("removeMine"), w("synced")].some((x) => menu.includes(x)) && menu.includes(w("history")), `${at}: its ⋯ has nothing about an account, a server or a list it isn't on`);
    await sheet.getByRole("button", { name: re(w("history")) }).click();
    await sheet.locator(".split-log li, .split-history li").first().waitFor();
    ok((await sheet.innerText()).includes("42.00"), `${at}: 改动记录 has what was done to it`);
    await pa.keyboard.press("Escape");
    await closed(pa);
    // settled, the first of it: a ring
    await pa.getByRole("tab", { name: w("settle") }).click();
    const rings = pa.locator("#split-settle .split-due-ring");
    await rings.first().waitFor();
    const left = await pa.locator("#split-settle .split-due-ring:not(.is-paid)").count();
    await pa.locator("#split-settle .split-due-ring:not(.is-paid)").first().click();
    await nap(700);
    ok((await pa.locator("#split-settle .split-due-ring:not(.is-paid)").count()) === left - 1, `${at}: a transfer ticked off (${left} to go before it)`);
    await pa.locator(".split-view-button").click();
    await needs("sampleNoLink");
    // closed and opened again: as it was left, and in nobody's list
    await pa.reload();
    await band.waitFor();
    ok((await sums()).some((x) => x.includes("42.00")) && (await mine()) === 0, `${at}: loaded again it is as it was left, and it is none of the phone's ledgers`);
    await press("sampleAgain").click();
    await press("undo").waitFor();
    const fresh = await sums();
    await press("undo").click();
    await nap(300);
    ok(fresh.join() === before.join() && (await sums()).some((x) => x.includes("42.00")), `${at}: 重新来过: as new; and 撤销 has it back as it was`);
    await press("sampleAgain").click();
    await nap(300);
    await pa.goto(`${base}/split`);
    await cards.nth(2).waitFor();
    ok((await practice.count()) === 1 && (await press("start").count()) === 1, `${at}: the list is still the first page: nothing of an example is on it`);

    // ---- the lesson, tapped ----
    const coach = pa.locator(".split-coach"), card = pa.locator(".split-coach-card");
    /** the step's line is up, its place is lit and in sight, the card is whole and not over what is to be tapped */
    const step = async (k: Word, b?: Word, tapped?: string) => {
      const line = b ? w(k).replace("{button}", w(b)) : w(k);
      await card.getByText(line, { exact: true }).waitFor({ timeout: 8000 });
      await nap(350);
      const m = (await pa.evaluate(`(() => {
        const box = (q) => document.querySelector(q).getBoundingClientRect();
        const c = box(".split-coach-card"), l = box(".split-coach-light"), h = box(".split-coach-hand");
        const t = ${tapped ? `box(${JSON.stringify(tapped)})` : "null"};
        return {
          whole: c.top >= 0 && c.bottom <= innerHeight && c.left >= 0 && c.right <= innerWidth,
          lit: l.width > 20 && l.height > 20 && l.bottom > 0 && l.top < innerHeight,
          clear: !t || c.right <= t.left || t.right <= c.left || c.bottom <= t.top || t.bottom <= c.top,
          on: !t || (h.left >= t.left - 2 && h.left <= t.right + 2 && h.top >= t.top - 2 && h.top <= t.bottom + 2),
        };
      })()`)) as { whole: boolean; lit: boolean; clear: boolean; on: boolean };
      ok(m.whole && m.lit && m.clear && m.on, `${at}: 「${line}」${m.whole ? "" : ", but its card is cut off"}${m.lit ? "" : ", but nothing is lit"}${m.clear ? "" : ", but the card is over what to tap"}${m.on ? "" : ", but the finger points elsewhere"}`);
    };
    await practice.locator(".split-lesson-card").click();
    await step("lessonRecord", "addExpense", "#split-list ~ .split-dock .ui-button-primary");
    await wrong("the lesson, to tap");
    await press("addExpense").click();
    await step("lessonAmount", undefined, ".split-add .split-keys");
    await type(pa, "60");
    await step("lessonWho");
    await wrong("the lesson, to read");
    await press("lessonNext").click();
    await step("lessonSave", "done", ".split-add .split-dock > .ui-button-primary");
    await press("done").click();
    await step("lessonStands");
    await press("lessonNext").click();
    await step("lessonSwipe");
    await press("lessonNext").click();
    await step("lessonSettle", "settle");
    await pa.getByRole("tab", { name: w("settle") }).click();
    await step("lessonPlan");
    await press("lessonNext").click();
    await step("lessonMark", undefined, "#split-settle .split-due:has(> .split-due-ring:not(.is-paid)) .split-due-ring");
    await pa.locator("#split-settle .split-due-ring:not(.is-paid)").first().click();
    await pa.locator(".split-coach.is-done").waitFor({ timeout: 8000 });
    await nap(300);
    ok((await card.innerText()).includes(w("lessonDone")) && (await card.getByRole("button", { name: w("sampleStart"), exact: true }).count()) === 1, `${at}: and that is all of it, with the way to a ledger of one's own`);
    await wrong("the lesson, over");
    await press("lessonStay").click();
    await coach.waitFor({ state: "detached" });
    ok((await band.count()) === 1 && path(pa) === "/split/sample", `${at}: 接着玩示例: the example is there to go on with`);

    // ---- shown, left half way, and its sheet ----
    await pa.goto(`${base}/split`);
    await practice.locator(".split-lesson-card").click();
    await press("lessonShow").click();
    const since = Date.now();
    await pa.locator(".split-coach.is-done").waitFor({ timeout: 60_000 });
    ok(true, `${at}: 放给我看: it goes through all of it by itself (${Math.round((Date.now() - since) / 1000)} s)`);
    await card.getByRole("button", { name: w("sampleStart"), exact: true }).click();
    await sheet.locator("#split-who-me").waitFor();
    ok((await coach.count()) === 0, `${at}: 开一个自己的账本, at its end: the lesson is over and the sheet is up`);
    await pa.keyboard.press("Escape");
    await closed(pa);
    await pa.goto(`${base}/split`);
    await practice.locator(".split-lesson-card").click();
    await card.waitFor();
    await pa.goBack();
    await practice.waitFor();
    await nap(1800);
    await pa.goForward();
    await band.waitFor();
    await nap(600);
    ok((await coach.count()) === 0, `${at}: left by the phone's back button, it is over, and doesn't come up again`);
    // sent to somebody by its own address
    await pa.goto(`${base}/split/learn`);
    await step("lessonRecord", "addExpense", "#split-list ~ .split-dock .ui-button-primary");
    ok(path(pa) === "/split/sample", `${at}: changle.ca/split/learn begins it at once, on the example's own page`);
    await press("lessonSkip").click();
    await coach.waitFor({ state: "detached" });
    await press("back").click();
    await practice.waitFor();
    ok(path(pa) === "/split" && (await coach.count()) === 0, `${at}: 不学了, and back: the first page, and no lesson`);

    ok(!asked.length && (await mine()) === 0, `${at}: in all this nothing of an example was asked of a server, and the phone has no ledger more${asked.length ? ` (${[...new Set(asked)].join(", ")})` : ""}`);
    await a.close();
  }

  // ---- a phone with a ledger: its list says who sees it, and both are in 怎么用 ----
  if (!local) return;
  const b = await phone(390, 664, "zh");
  const pb = await open(b, true);
  await start(pb, "周五火锅", ["阿甲"]);
  await button(pb, "back").click();
  await pb.locator(MINE).waitFor();
  ok((await pb.getByText(t("listYours"), { exact: true }).count()) === 1 && (await pb.locator(".split-practice").count()) === 0, "a phone with a ledger: its list says who sees it, and has no examples among them");
  await pb.screenshot({ path: join(out, "sample-list.png") });
  await button(pb, "guide").click();
  await pb.locator(".split-manual-quick .split-lesson-card").waitFor();
  ok((await pb.locator(".split-practice .split-ledger").count()) === 3 && (await pb.locator(".split-lesson-card").count()) === 1, "怎么用 has the lesson with its three steps, and the examples at its foot");
  await pb.locator(".split-lesson-card").click();
  await pb.locator(".split-coach-card").waitFor();
  await button(pb, "lessonSkip").click();
  await pb.locator(".split-coach").waitFor({ state: "detached" });
  await pb.goBack();
  await pb.locator(".split-manual-quick").waitFor();
  ok(path(pb) === "/split/guide", "from there back: 怎么用 again");
  await b.close();
}

// ---------- manual: 怎么用 ----------
/**
 * 怎么用 (Steve, 2026-12-25: 做一个 user manual 来给新用户引导该怎么用这个软件; Manual.tsx, at /split/guide), on a phone that has never
 * been here, in Chinese at 390 and in English at 320. What it says is manualWords.ts, and tests/split-manual.test.ts holds that to
 * the words on the buttons; here it is the page: everything in it opens, is there and can be read, and there is a way in and out.
 */
async function manualing() {
  const { ASKS, GUIDE } = await import("../src/split/manualWords");
  const { SHOTS } = await import("../src/split/manualShots");
  const topics = GUIDE.flatMap((p) => p.topics);
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  for (const [lang, width, height] of [["zh", 390, 844], ["en", 320, 568]] as const) {
    const at = `${lang} ${width}x${height}`;
    const w = (k: Word) => W[k][lang];
    const a = await phone(width, height, lang);
    await a.grantPermissions(["clipboard-read", "clipboard-write"]);
    const pa = await a.newPage();
    watch(pa);
    /** its pictures, as they come */
    const came = new Map<string, number>();
    pa.on("response", (r) => {
      const file = /\/art\/split-manual\/([^/]+)$/.exec(new URL(r.url()).pathname)?.[1];
      if (file) came.set(file, r.status());
    });
    const page = pa.locator(".split-manual");
    const fold = (id: string) => page.locator(`#${id}`);
    const isOpen = (id: string) => fold(id).evaluate((el) => el.classList.contains("is-open"));
    /** where something is on the glass, against the foot of the chips; and which chip is lit */
    const under = async (id: string) => {
      await nap(500);
      return pa.evaluate((x) => {
        const chips = document.querySelector(".split-manual-chips")!.getBoundingClientRect();
        return { by: Math.round(document.getElementById(x)!.getBoundingClientRect().top - chips.bottom), lit: document.querySelector('.split-manual-chips [aria-current="true"]')?.textContent ?? "" };
      }, id);
    };
    const wrong = async (name: string) => {
      const said = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.map((v) => `${v.id} ${v.nodes.slice(0, 3).map((n) => n.target).join(" ")}`);
      const small = await pa.evaluate(() => [...document.querySelectorAll<HTMLElement>(".split-manual button")].filter((b) => b.getClientRects().length && Math.min(b.offsetHeight, b.offsetWidth) < 44).map((b) => b.textContent));
      const wide = await pa.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(!said.length && !small.length && wide <= 0, `${at}: ${name}: nothing found by axe, nothing too small to press, nothing too wide${said.length + small.length ? ` (${[...said, ...small].join("; ")})` : ""}`);
    };

    // from the first page, where nobody has a ledger yet
    await pa.goto(`${base}/split`);
    const way = pa.getByRole("button", { name: w("guide"), exact: true });
    await way.click();
    await page.waitFor();
    ok(new URL(pa.url()).pathname === "/split/guide" && (await pa.locator(".split-manual-fold").count()) === topics.length + ASKS.length && (await pa.locator(".split-manual-fold.is-open").count()) === 0, `${at}: from the first page to ${topics.length} topics and ${ASKS.length} questions, all of them shut`);
    ok((await page.locator(".split-manual-how").evaluateAll((all) => all.every((el) => (el as HTMLElement).inert && el.getBoundingClientRect().height < 1))) && came.size === 0, `${at}: what is in them is neither read out nor fetched`);
    await pa.screenshot({ path: join(out, `manual-${lang}-${width}x${height}.png`) });
    await wrong("shut");

    // one of the three steps: its topic opens, under the chips
    await page.locator(".split-manual-quick button").nth(1).click();
    await nap(500);
    const add = await under("add");
    ok((await isOpen("add")) && add.by >= 0 && add.by < 120, `${at}: a tap on the second step opens 记一笔, in sight under the chips (${add.by}px)`);

    // every topic, by a finger
    const missing: string[] = [];
    for (const t of topics) {
      if (!(await isOpen(t.id))) await fold(t.id).locator("> button").click();
      const [steps, pictures] = [await fold(t.id).locator(".split-manual-steps > li").count(), await fold(t.id).locator("svg image").count()];
      if (!(await isOpen(t.id)) || steps !== t.how.length || pictures !== (t.shots ?? []).length || !pictures) missing.push(`${t.id}: ${steps} steps, ${pictures} pictures`);
    }
    for (let i = 1; i <= ASKS.length; i++) await fold(`ask${i}`).locator("> button").click();
    ok(!missing.length && (await pa.locator(".split-manual-fold.is-open").count()) === topics.length + ASKS.length, `${at}: each opens, with its steps and its pictures${missing.length ? ` (not ${missing.join("; ")})` : ""}`);
    const wanted = topics.flatMap((t) => t.shots ?? []).map((n) => SHOTS[n][lang].file);
    for (let i = 0; i < 40 && wanted.some((f) => !came.has(f)); i++) await nap(250);
    ok(wanted.every((f) => came.get(f) === 200), `${at}: ${wanted.length} pictures, every one of them there${wanted.every((f) => came.get(f) === 200) ? "" : ` (not ${wanted.filter((f) => came.get(f) !== 200).join(", ")})`}`);
    const torn = await page.locator(".split-manual-steps b > span, .split-manual-note b > span").evaluateAll((all) => all.filter((el) => el.getClientRects().length > 1 || el.getBoundingClientRect().right > el.closest("li, p")!.getBoundingClientRect().right + 1).map((el) => el.textContent));
    ok(!torn.length, `${at}: what a button says stays in one piece${torn.length ? ` (not ${torn.join("; ")})` : ""}`);
    await wrong("everything open");

    // the chips, and the way back in one step, however much was opened
    await page.locator(".split-manual-chips button").last().click();
    const asks = await under("asks");
    ok(asks.lit === (await page.locator(".split-manual-chips button").last().innerText()) && asks.by < height / 2, `${at}: the last chip goes to the questions and is lit (${asks.lit}, ${asks.by}px)`);
    await pa.goBack();
    await page.waitFor({ state: "detached" });
    ok(new URL(pa.url()).pathname === "/split", `${at}: the phone's back button leaves it in one step`);

    // sent on: by its link, with the topic that is open
    await pa.goto(`${base}/split/guide?from=friend#cover`);
    await page.waitFor();
    const cover = await under("cover");
    ok((await isOpen("cover")) && cover.by >= 0 && cover.by < 40 && cover.lit === GUIDE.find((p) => p.topics.some((t) => t.id === "cover"))!.name[lang], `${at}: a topic by its address: open, right under the chips (${cover.by}px), and its part's chip lit (${cover.lit})`);
    await pa.evaluate(() => void (location.hash = "import"));
    const before = await under("before");
    ok((await isOpen("import")) && before.by >= -20 && before.by < 60, `${at}: the first of its part comes with the part's name over it (${before.by}px)`);
    await page.getByRole("button", { name: lang === "zh" ? "发给朋友" : "Send to a friend", exact: true }).click();
    await pa.locator(".ui-toast").waitFor();
    const link = await pa.evaluate(() => navigator.clipboard.readText());
    ok(link === `${site}/split/guide?from=friend#import`, `${at}: sent on, the link opens there too (${link})`);
    // (what was said lies over the bar until it has been read; a mouse left on it would hold it there)
    await pa.mouse.move(width / 2, height / 2);
    await pa.locator(".ui-toast").waitFor({ state: "detached" });
    // opened by a link there is nothing to go back to in here: the arrow leads to 两清's own first page
    await pa.getByRole("button", { name: w("back"), exact: true }).click();
    await page.waitFor({ state: "detached" });
    ok(new URL(pa.url()).pathname === "/split" && (await pa.getByRole("button", { name: w("start"), exact: true }).count()) > 0, `${at}: from a link, the arrow leads to 两清's first page`);
    await a.close();
  }

  // started from its foot; from the new ledger and from its ⋯, and back on the ledger
  if (local) {
    const b = await phone(390, 664, "zh");
    const pb = await b.newPage();
    watch(pb);
    await pb.goto(`${base}/split/guide`);
    await pb.locator(".split-manual-end button").first().click();
    const sheet = pb.getByRole("dialog");
    await sheet.locator("input").nth(0).fill("聚餐");
    await nameMe(sheet, "我");
    await sheet.getByRole("button", { name: t("startIt"), exact: true }).click();
    await pastInvite(pb);
    await button(pb, "addExpense").waitFor();
    const ledger = new URL(pb.url()).pathname;
    ok(/^\/split\/[\w-]{20,}/.test(ledger), "one started from the foot of it");
    await pb.locator(".split-howto").click();
    await pb.locator(".split-manual").waitFor();
    await pb.locator(".split-manual-fold > button").nth(3).click();
    await pb.goBack();
    await button(pb, "addExpense").waitFor();
    ok(new URL(pb.url()).pathname === ledger, "怎么用 under a new ledger's first steps, and back on the ledger");
    await spend(pb, "30");
    ok((await pb.locator(".split-howto").count()) === 0, "once something is recorded it is out of the way");
    await button(pb, "more").click();
    await pb.getByRole("dialog").getByRole("button", { name: re(t("guide")) }).click();
    await pb.locator(".split-manual").waitFor();
    await button(pb, "back").click();
    await button(pb, "addExpense").waitFor();
    ok(new URL(pb.url()).pathname === ledger && (await pb.locator("dialog[open]").count()) === 0, "and in its ⋯: the arrow leads back to the ledger, with nothing over it");
    await b.close();
  }

  // no signal as it is asked for: said, and it opens by itself once there is one (the site's own guard)
  const c = await phone(390, 664, "zh");
  const pc = await c.newPage();
  watch(pc, true);
  await pc.goto(`${base}/split`);
  await button(pc, "guide").waitFor();
  await nap(600);
  const asked = errors.length;
  await c.setOffline(true);
  await button(pc, "guide").click();
  await pc.locator(".broken").waitFor({ timeout: 20_000 });
  await pc.waitForFunction(`/没连上/.test(document.querySelector(".broken")?.textContent ?? "")`, undefined, { timeout: 20_000 });
  await c.setOffline(false);
  await pc.locator(".split-manual").waitFor({ timeout: 40_000 });
  // (the browser says each time that the file didn't come: meant here)
  errors.splice(asked);
  ok(new URL(pc.url()).pathname === "/split/guide", "no signal: it says so, and opens by itself once there is one");
  await c.close();
}

// ---------- late: 过几天没转加利息 ----------
/**
 * 过几天没转加利息 (Steve, 2026-12-24; Late.tsx) on a ledger that is ten days old: this phone's clock is ten days behind while
 * the dinner is recorded and the interest switched on (three days, then 0.05% a day), and a friend's phone is on time: a week
 * late, $100.00 is $100.35 everywhere it is said. Paid, it is kept beside what it squares; the one who is owed can let it off.
 */
async function lateness() {
  if (!local) {
    console.log("late: skipped (it starts ledgers, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const flat = (x: string) => x.replace(/\s+/g, " ").trim();
  const TEN = 10 * 86_400_000;
  let behind = TEN;
  const a = await phone(390, 664, "zh");
  await a.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
  await a.clock.setSystemTime(Date.now() - behind);
  const pa = await open(a, true);
  const synced = () => pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => h.made && !h.waiting.length)`);
  const axe = async (where: string, page = pa) => {
    const found = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${where}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  };
  await start(pa, "圣诞大餐", ["阿甲", "阿乙"]);
  await synced();
  await spend(pa, "300");
  await synced();
  await pa.getByRole("tab", { name: t("settle") }).click();
  const row = pa.locator(".split-late");
  await row.scrollIntoViewIfNeeded();
  ok(flat(await row.innerText()) === `${t("lateRow")} ${t("lateRowOff")} ${t("lateOff")}` && ((await row.boundingBox())?.height ?? 0) >= 44, `off to begin with, a line under the list (${flat(await row.innerText())})`);
  await pa.screenshot({ path: join(out, "late-off-zh-390x664.png") });
  await row.click();
  const sheet = pa.getByRole("dialog");
  await sheet.getByRole("heading", { name: t("lateRow") }).waitFor();
  await nap(300);
  const shown = async () => (await sheet.locator(".split-late-set output").allInnerTexts()).map(flat).join(", ");
  const day = (after: number, lang: Lang = "zh") => {
    // (the days as the page counts them: in B.C., from the day the dinner was recorded there; and the year only when it isn't
    // the phone's own, which is ten days behind until its clock is put right)
    const n = Math.floor((Date.now() - TEN - 7 * 3_600_000) / 86_400_000) + after;
    return dayName(new Date(n * 86_400_000).toISOString().slice(0, 10), lang, new Date(Date.now() - behind - 7 * 3_600_000).getUTCFullYear());
  };
  const example = flat(await sheet.locator(".split-late-example").innerText());
  ok((await shown()) === "3 天, 0.05%" && (await sheet.locator(".split-late-best").count()) === 1 && flat(await sheet.innerText()).includes("一年 18.25%") && example.includes("$101.50") && example.includes(day(3)), `opened at what we'd pick, with what it does to a transfer of this ledger (${example})`);
  await pa.screenshot({ path: join(out, "late-sheet-zh-390x664.png") });
  await axe("the sheet");
  const press = async (w: Word, times: number) => {
    for (let i = 0; i < times; i++) await sheet.getByRole("button", { name: t(w), exact: true }).click();
  };
  await press("lateHigher", 4);
  const most = await sheet.getByRole("button", { name: t("lateHigher"), exact: true }).isDisabled();
  await press("lateMore", 6);
  ok(most && (await shown()) === "14 天, 0.09%" && flat(await sheet.innerText()).includes("一年 32.85%"), `no more than 0.09% a day, 32.85% a year; the days by one for a week, then by the ones people say (${await shown()})`);
  await press("lateLower", 8);
  ok(await sheet.getByRole("button", { name: t("lateLower"), exact: true }).isDisabled(), "and no less than 0.01%");
  await sheet.getByRole("button", { name: say("zh", "lateUseBest", { days: 3, rate: "0.05%" }), exact: true }).click();
  ok((await shown()) === "3 天, 0.05%", "one tap goes back to what we'd pick");
  await sheet.getByRole("button", { name: t("lateTurnOn"), exact: true }).click();
  await closed(pa);
  await synced();
  await pa.locator(".ui-toast", { hasText: say("zh", "lateIsOn", { day: day(3) }) }).waitFor();
  ok(flat(await row.innerText()) === `${say("zh", "lateUntil", { day: day(3) })} ${say("zh", "lateAfter", { rate: "0.05%", year: "18.25%" })}`, `on: by when there is none, and what comes after (${flat(await row.innerText())})`);
  const id = path(pa).split("/").pop()!;
  const key = (await keptBy(pa)).held[0].key;
  type There = { late?: { days: number; rate: number }; entries: { kind?: string; amount: number; late?: number; from?: string; gone?: number }[] };
  const there = async () => (await onServer(pa, id, key)).ledger as unknown as There;
  const kept = (await there()).late;
  ok(kept?.days === 3 && kept.rate === 5, `for everyone: the server has it (${JSON.stringify(kept)})`);
  await axe("结清 with it on");
  // a friend, on time: a week late
  await button(pa, "more").click();
  await pa.getByRole("dialog").getByRole("button", { name: re(t("invite")) }).click();
  await pa.getByRole("dialog").getByRole("button", { name: re(t("copyInvite")) }).click();
  const invite = String(await pa.evaluate("navigator.clipboard.readText()")).split("\n").pop() ?? "";
  await pa.keyboard.press("Escape");
  await closed(pa);
  const b = await phone(390, 664, "zh");
  const pb = await b.newPage();
  watch(pb, true);
  await pb.goto(invite);
  await pb.locator(".split-who").getByRole("button", { name: re("阿甲") }).click();
  await pb.locator(".split-standing").waitFor();
  const word = pb.locator(".split-settle-nudge", { hasText: say("zh", "lateMany", { n: 7 }) });
  await word.waitFor();
  await pb.screenshot({ path: join(out, "late-list-zh-390x664.png") });
  await word.getByRole("button", { name: t("settleSee"), exact: true }).click();
  await pb.locator("svg.split-graph").waitFor();
  await nap(700);
  const plan = await planOf(pb);
  const labels = (await pb.locator(".split-graph-label text").allTextContents()).map(flat);
  const rowB = pb.locator(".split-late");
  ok(plan.length === 2 && plan.every((x) => x.includes("$100.35") && x.includes(say("zh", "lateIn", { amount: "$0.35" }))) && labels.every((x) => x === "$100.35") && flat(await rowB.innerText()).startsWith(say("zh", "lateNow", { days: say("zh", "lateMany", { n: 7 }) })), `a friend's phone a week late: 35 cents on each, in the list and in the picture (${plan.join(" | ")}; ${labels.join()}; ${flat(await rowB.innerText())})`);
  await pb.evaluate(() => window.scrollTo(0, 0));
  await pb.screenshot({ path: join(out, "late-graph-zh-390x664.png") });
  await rowB.scrollIntoViewIfNeeded();
  await pb.screenshot({ path: join(out, "late-on-zh-390x664.png") });
  await axe("a week late", pb);
  // theirs, opened: what of it is interest; whoever pays can't let themselves off
  await pb.locator(".split-due", { hasText: "你 给 我" }).locator("button.split-row").click();
  const theirs = pb.getByRole("dialog");
  await theirs.getByText(say("zh", "latePart", { amount: "$100.00", late: "$0.35", days: say("zh", "lateMany", { n: 7 }) })).waitFor();
  ok((await theirs.getByRole("button", { name: say("zh", "lateWaive", { amount: "$100.00" }) }).count()) === 0, "their own, opened: $100.00 and 35 cents; and no letting oneself off");
  const adds = (await theirs.locator(".split-worked .split-row").allInnerTexts()).map(flat);
  const total = flat(await theirs.locator(".split-worked-total").innerText());
  ok(adds.at(-1) === `${t("workedLate")} ${say("zh", "lateMany", { n: 7 })} $0.35` && total.endsWith("$100.35"), `how it adds up has the interest too (${adds.join(" | ")} | ${total})`);
  await nap(300);
  await pb.screenshot({ path: join(out, "late-theirs-zh-390x664.png") });
  await theirs.getByRole("button", { name: t("sentIt"), exact: true }).click();
  await closed(pb);
  await pb.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => !h.waiting.length)`);
  const paid = (await there()).entries.filter((e) => e.kind === "transfer");
  ok(paid.length === 1 && paid[0].amount === 10_000 && paid[0].late === 35, `paid: $100.00 squared, and 35 cents kept beside it (${JSON.stringify(paid.map(({ amount, late }) => ({ amount, late })))})`);
  // the ten days are over on this phone too: its page finds out as it comes back to the front
  behind = 0;
  await a.clock.setSystemTime(Date.now());
  await pa.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await pa.locator(".split-late.is-late").waitFor();
  const mine = await planOf(pa);
  ok(mine.some((x) => x.includes("阿甲") && x.includes("已转") && x.includes("$100.35")) && mine.some((x) => x.includes("阿乙") && x.includes("$100.35") && !x.includes("已转")), `on this phone: one paid with its 35 cents, one still growing (${mine.join(" | ")})`);
  // the picture that goes to the group says it
  await button(pa, "sendPicture").click();
  const poster = pa.getByRole("dialog");
  await poster.locator(".split-picture img").waitFor({ timeout: 20_000 });
  const read = flat((await poster.locator(".split-picture img").getAttribute("alt")) ?? "");
  ok(read.includes(say("zh", "lateTermsNow", { days: say("zh", "lateMany", { n: 7 }), today: day(10), rate: "0.05%", year: "18.25%" })), `the picture for the group says how late, and how much a day and a year (${read.slice(0, 160)}…)`);
  await nap(500);
  await pa.screenshot({ path: join(out, "late-picture-zh-390x664.png") });
  writeFileSync(join(out, "late-poster-zh.png"), Buffer.from(await poster.locator(".split-picture img").evaluate(async (img) => [...new Uint8Array(await (await fetch((img as HTMLImageElement).src)).arrayBuffer())])));
  await pa.keyboard.press("Escape");
  await closed(pa);
  // through a 查看链接: it says how it stands, and there is nothing to press
  await button(pa, "viewLink").click();
  await pa.getByRole("dialog").getByRole("button", { name: t("copyLink"), exact: true }).click();
  const link = String(await pa.evaluate("navigator.clipboard.readText()")).split("\n").pop() ?? "";
  await pa.keyboard.press("Escape");
  await closed(pa);
  const c = await phone(390, 664, "zh");
  const pc = await c.newPage();
  watch(pc, true);
  await pc.goto(link);
  await pc.locator(".split-viewing").waitFor({ timeout: 15_000 });
  await lookingAs(pc);
  await pc.getByRole("tab", { name: t("settle") }).click();
  const read3 = await pc.locator(".split-late").evaluate((e) => ({ tag: e.tagName, text: (e as HTMLElement).innerText.replace(/\s+/g, " ").trim() }));
  ok(read3.tag === "P" && read3.text.startsWith(say("zh", "lateNow", { days: say("zh", "lateMany", { n: 7 }) })), `through a 查看链接: said, and nothing to press (${read3.text})`);
  await c.close();
  // the other one: a reminder says it, and it can be let off
  await pa.locator(".split-due", { hasText: "阿乙 给 你" }).locator("button.split-row").click();
  await sheet.locator(".split-remind-text").waitFor();
  const asked = flat(await sheet.locator(".split-remind-text").innerText());
  ok(asked.includes("$100.35") && asked.includes(say("zh", "remindTextLate", { late: "$0.35", days: say("zh", "lateMany", { n: 7 }) })), `a reminder says how much of it is interest (${asked})`);
  await nap(300);
  await pa.screenshot({ path: join(out, "late-waive-zh-390x664.png") });
  await axe("a late one, opened");
  await sheet.getByRole("button", { name: say("zh", "lateWaive", { amount: "$100.00" }), exact: true }).click();
  await closed(pa);
  await synced();
  await pa.locator(".split-square").waitFor();
  const all = (await there()).entries.filter((e) => e.kind === "transfer" && e.gone === undefined);
  ok(all.length === 2 && all.filter((e) => e.late).length === 1 && (await row.count()) === 0, `let off: just the $100.00, everyone is square, and nothing is left to say about interest (${JSON.stringify(all.map(({ amount, late }) => ({ amount, late })))})`);
  // in what has been paid, and in the record
  const list = (await pa.locator("#split-settle .split-due").allInnerTexts()).map(flat);
  ok(list.some((x) => x.includes("$100.35") && x.includes(say("zh", "lateIn", { amount: "$0.35" }))) && list.some((x) => x.includes("阿乙") && x.includes("$100.00") && !x.includes("利息")), `已经转过的: what was paid, and how much of it was interest (${list.join(" | ")})`);
  await pa.getByRole("tab", { name: t("expenses") }).click();
  ok(!(await pa.locator("#split-list").innerText()).includes("利息"), "账目 is only the bills");
  await button(pa, "more").click();
  await pa.getByRole("button", { name: re(t("history")) }).click();
  await pa.getByRole("dialog").locator(".split-history-line").first().waitFor({ timeout: 15_000 });
  const record = (await pa.getByRole("dialog").locator(".split-history-line").allInnerTexts()).map(flat);
  ok(record.some((x) => x.includes(say("zh", "historyLate", { days: "3 天", rate: "0.05%", year: "18.25%" }))) && record.some((x) => x.includes(say("zh", "planLate", { amount: "$0.35" }))), `改动记录 says both (${record.slice(0, 3).join(" | ")})`);
  await pa.keyboard.press("Escape");
  await closed(pa);
  // in English on the narrowest phone, with the last one taken back; and off again
  await pb.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...settings, lang: "en" }));
  });
  await pa.getByRole("tab", { name: t("settle") }).click();
  await pa.locator(".split-due", { hasText: "阿乙" }).locator("button.split-due-ring").click();
  await pa.locator(".split-late.is-late").waitFor();
  await synced();
  await pb.setViewportSize({ width: 320, height: 568 });
  await pb.reload();
  await pb.locator("#split-tab-settle, [role=tab]").nth(1).click();
  await rowB.scrollIntoViewIfNeeded();
  ok(flat(await rowB.innerText()) === `${say("en", "lateNow", { days: say("en", "lateMany", { n: 7 }) })} ${say("en", "lateEach", { rate: "0.05%", year: "18.25%" })}`, `in English (${flat(await rowB.innerText())})`);
  await nap(300);
  await pb.screenshot({ path: join(out, "late-on-en-320x568.png") });
  await rowB.click();
  await pb.getByRole("dialog").getByRole("heading", { name: say("en", "lateRow") }).waitFor();
  await nap(300);
  await pb.screenshot({ path: join(out, "late-sheet-en-320x568.png") });
  const wide = await pb.evaluate(() => [...document.querySelectorAll("dialog[open] *, .split-late, .split-late *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && (r.right > innerWidth + 0.5 || r.left < -0.5); }).length);
  ok(wide === 0, "at 320 nothing is wider than the phone");
  await pb.getByRole("dialog").getByRole("button", { name: say("en", "lateTurnOff"), exact: true }).click();
  await closed(pb);
  await pa.waitForFunction(`!document.querySelector(".split-late.is-late")`);
  const off = await planOf(pa);
  ok((await there()).late === undefined && off.some((x) => x.includes("阿乙") && x.includes("$100.00")) && off.some((x) => x.includes("阿甲") && x.includes("$100.35")), `switched off on one phone, off on the other: what is unpaid is what it was, what was paid stays (${off.join(" | ")})`);
  await b.close();
  await a.close();
}

// ---------- worst: the worst a group can type ----------
/**
 * The worst a group can type (2026-12-20): a ledger's name as long as it can be, twelve people with
 * names as long and as wide as they can be (Latin, Chinese, accents, an emoji) and one-letter ones,
 * the biggest amount there is and the smallest, a note as long as it can be. Every main screen, in
 * Chinese at 390×664 and in English at 320×568: nothing wider than the phone, no words cut off
 * without a "…", the picture inside its box, and a picture of each.
 */
async function worsting() {
  if (!local) {
    console.log("worst: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const ledgerName = "温哥华惠斯勒滑雪周末超长的账本名字测试一二三四五六七八九十";
  const people = ["Bartholomew Fitzgera", "欧阳娜娜娜娜娜娜娜娜娜娜娜娜娜娜娜娜娜娜", "Wolfgang Wilhelmsson", "Zoë", "李", "🦊小狐狸", "José María Álvarez", "Abdurrahman Hashimi", "Anna-Lena Müller", "小明", "W"];
  const note = "和大家一起在山顶餐厅吃的非常非常贵的一顿午饭还有饮料和甜点以及小费一共四十个字啊";
  // (a string, not a function: tsx would name a function's arrows with a helper the page doesn't have)
  const SPILLS = `(() => {
    const w = document.documentElement.clientWidth;
    const found = [];
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      // (what is hidden but read out, a narrow phone's labels beside their icons, is 1px on purpose)
      if (r.width <= 1 || r.height <= 1 || el.closest(".ui-visually-hidden") || el.closest("svg")) continue;
      const s = getComputedStyle(el);
      if (s.visibility === "hidden") continue;
      let inRow = false;
      for (let up = el.parentElement; up && up !== document.body && !inRow; up = up.parentElement) inRow = ["auto", "scroll"].includes(getComputedStyle(up).overflowX);
      if (inRow) continue;
      const name = el.tagName.toLowerCase() + "." + String(el.className).split(" ").join(".");
      if (r.right > w + 0.5 || r.left < -0.5) found.push("wide " + name + " " + Math.round(r.left) + ".." + Math.round(r.right));
      const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      // (a column with no room left: words a letter or two wide, one under the other. Steve's picture, 2027-01-02)
      const letter = parseFloat(s.fontSize);
      if (text && el.textContent.trim().length > 5 && r.width < letter * 2.5 && r.height > letter * 4) found.push("squeezed " + name + " " + JSON.stringify(el.textContent.slice(0, 24)) + " " + Math.round(r.width) + "x" + Math.round(r.height));
      if (text && el.scrollWidth > el.clientWidth + 1 && s.textOverflow !== "ellipsis" && s.overflowX === "hidden") found.push("cut " + name + " " + JSON.stringify(el.textContent.slice(0, 24)));
    }
    for (const svg of document.querySelectorAll("svg.split-graph")) {
      const b = svg.getBoundingClientRect();
      for (const t of svg.querySelectorAll("text, rect, circle")) {
        const r = t.getBoundingClientRect();
        if (r.left < b.left - 1 || r.right > b.right + 1) found.push("graph " + t.tagName + " " + JSON.stringify(t.textContent.slice(0, 16)) + " " + Math.round(r.left) + ".." + Math.round(r.right) + " in " + Math.round(b.left) + ".." + Math.round(b.right));
      }
      const labels = [...svg.querySelectorAll(".split-graph-label > rect:first-child")].map((x) => x.getBoundingClientRect());
      const dots = [...svg.querySelectorAll(".split-graph-dot")].map((x) => x.getBoundingClientRect());
      for (const l of labels) for (const d of dots) if (l.left < d.right - 2 && d.left < l.right - 2 && l.top < d.bottom - 2 && d.top < l.bottom - 2) found.push("graph an amount over a face");
    }
    return [...new Set(found)].slice(0, 8);
  })()`;
  const look = async (page: Page, name: string, lang: Lang, size: string) => {
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(out, `worst-${name}-${lang}-${size}.png`) });
    const found = (await page.evaluate(SPILLS)) as string[];
    ok(!found.length, `worst case, ${name} (${lang} ${size}): nothing wider than the phone, nothing cut off${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  };
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, ledgerName, people);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pa, "99999999.99");
  for (const line of [`滑雪票 99999999.98 ${people[1]}付的 大家平分`, `咖啡 0.01 ${people[0]}付的 大家平分`, `油费 88.88 ${people[2]}付的 大家平分`]) {
    await button(pa, "addExpense").click();
    await pa.locator(".split-add-hint", { hasText: t("sentenceOpen") }).click();
    await pa.getByRole("dialog").locator("textarea").fill(line);
    await pa.getByRole("dialog").locator("textarea").press("Enter");
    await closed(pa);
    await button(pa, "done").click();
    await pa.locator(".split-keys").waitFor({ state: "hidden" });
  }
  await pa.locator(".split-row").last().click();
  await setNote(pa, note);
  await button(pa, "saveChanges").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  // two with long names are one (代付): both names, and whose is in it, on one row (Steve's picture, 2027-01-02)
  await pa.locator(".split-seats-head .ui-button").click();
  await pa.getByRole("dialog").locator("[role=radio]", { hasText: people[7] }).click();
  await pa.getByRole("dialog").locator(".split-pick", { hasText: people[6] }).first().click();
  await pa.getByRole("dialog").getByRole("button", { name: t("coverSave"), exact: true }).click();
  await closed(pa);
  await pa.locator(".split-seat.is-one, .split-seats > .is-one").first().waitFor();
  for (const [lang, w, h] of [["zh", 390, 664], ["en", 320, 568]] as const) {
    const size = `${w}x${h}`;
    if (lang === "en") {
      await pa.setViewportSize({ width: w, height: h });
      await pa.evaluate(() => {
        const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
        localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
      });
      await pa.reload();
    }
    const T = (k: Word) => say(lang, k);
    await pa.locator(".split-row").first().waitFor({ timeout: 8000 }).catch(async () => {
      await pa.screenshot({ path: join(out, `worst-stuck-${lang}.png`) });
      throw new Error(`worst case: no rows on the ledger (${lang}); see worst-stuck-${lang}.png`);
    });
    await look(pa, "ledger", lang, size);
    await pa.locator(".split-row").last().click();
    await pa.locator(".split-keys").waitFor();
    await look(pa, "expense", lang, size);
    await pa.getByRole("button", { name: T("close"), exact: true }).first().click();
    await pa.locator(".split-keys").waitFor({ state: "hidden" });
    await pa.getByRole("tab", { name: T("settle") }).click();
    await pa.locator("svg.split-graph, .split-rows").first().waitFor();
    await look(pa, "settle", lang, size);
    const two = pa.locator("#split-settle .split-due", { hasText: people[7] }).filter({ hasText: people[6] }).first();
    await two.scrollIntoViewIfNeeded();
    await look(pa, "settle-two", lang, size);
    await two.locator("button.split-row").click();
    await pa.locator("dialog[open] .split-step").waitFor();
    const folded = pa.locator('dialog[open] .split-worked-open[aria-expanded="false"]');
    if (await folded.count()) await folded.click();
    const total = pa.locator("dialog[open] .split-worked-total");
    await total.scrollIntoViewIfNeeded();
    await look(pa, "worked", lang, size);
    ok((await pa.locator("dialog[open] .split-worked-one").count()) === 2 && ((await total.locator("small").textContent()) ?? "").includes(" = "), `worst case, two who are one: each of them by themselves, then together (${lang}: ${((await total.textContent()) ?? "").trim()})`);
    await pa.keyboard.press("Escape");
    await closed(pa);
    await pa.locator("ul.split-rows.split-people").first().scrollIntoViewIfNeeded();
    await look(pa, "settle-people", lang, size);
    await pa.getByRole("radiogroup", { name: T("settleWay") }).getByRole("radio", { name: T("wayHub") }).click();
    await pa.locator(".split-hub-change").click();
    await pa.getByRole("dialog").getByRole("heading", { name: T("hubPick") }).waitFor();
    await look(pa, "hub-pick", lang, size);
    await pa.getByRole("dialog").locator(".split-hub-person", { hasText: people[1] }).click();
    await closed(pa);
    await pa.locator(".split-hub-line").waitFor();
    await pa.evaluate(() => window.scrollTo(0, 0));
    await look(pa, "settle-hub", lang, size);
    await pa.getByRole("radiogroup", { name: T("settleWay") }).getByRole("radio", { name: T("wayFewest") }).click();
    await pa.locator(".split-hub-line").waitFor({ state: "detached" });
    await pa.getByRole("button", { name: T("sendPicture"), exact: true }).click();
    await pa.getByRole("dialog").waitFor();
    await pa.waitForTimeout(800);
    await look(pa, "poster", lang, size);
    await pa.keyboard.press("Escape");
    await closed(pa);
    await pa.getByRole("tab", { name: T("expenses") }).click();
  }
  await pa.goto(`${base}/split`);
  await pa.locator(".split-ledger, .split-card, .split-ledgers li").first().waitFor();
  await look(pa, "list", "en", "320x568");
  await a.close();
  // a smaller one, so the picture is drawn: the biggest amounts and the longest names, the fewest
  // transfers and then through one person, at 390 and at 320
  const b = await phone(390, 664, "zh");
  const pb = await open(b, true);
  await start(pb, "大额", [people[0], people[1], "W"]);
  await pb.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pb, "99999999.99");
  await button(pb, "addExpense").click();
  await pb.locator(".split-add-hint", { hasText: t("sentenceOpen") }).click();
  await pb.getByRole("dialog").locator("textarea").fill("油费 99999999.98 W付的 大家平分");
  await pb.getByRole("dialog").locator("textarea").press("Enter");
  await closed(pb);
  await button(pb, "done").click();
  await pb.locator(".split-keys").waitFor({ state: "hidden" });
  await pb.getByRole("tab", { name: t("settle") }).click();
  await pb.locator("svg.split-graph").waitFor();
  for (const [w, h] of [[390, 664], [320, 568]]) {
    await pb.setViewportSize({ width: w, height: h });
    await pb.evaluate(() => window.scrollTo(0, 0));
    await look(pb, "graph", "zh", `${w}x${h}`);
  }
  await pb.getByRole("radiogroup", { name: t("settleWay") }).getByRole("radio", { name: t("wayHub") }).click();
  await pb.locator(".split-hub-line").waitFor();
  for (const [w, h] of [[390, 664], [320, 568]]) {
    await pb.setViewportSize({ width: w, height: h });
    await pb.evaluate(() => window.scrollTo(0, 0));
    await look(pb, "graph-hub", "zh", `${w}x${h}`);
  }
  await b.close();
}

// ---------- total: 你一共付了多少 ----------
// ---------- faces: 谁付的、分给谁, two rows of faces on 记一笔 ----------
/**
 * 点脸 (2026-12-21): who paid is one lit face and who shares it the lit ones under it, each with what
 * they bear as the amount is typed; a tap lights one or puts it out; nobody left, it says so over
 * 记好了; the empty place adds someone who is in on it at once; by amounts, the ones left blank share
 * the rest, and what is over when nobody is goes on in proportion; axe finds nothing; in English at 320 it fits.
 */
async function facing() {
  if (!local) {
    console.log("faces: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "点脸", ["阿甲", "阿乙"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await button(pa, "addExpense").click();
  const payers = pa.locator(".is-payers .split-cell");
  const sharers = pa.locator(".is-sharers .split-cell:not(.is-empty)");
  const parts = async () => (await sharers.locator(".split-cell-part").allInnerTexts()).join(" ");
  const heads = async () => (await pa.locator(".split-head strong").allInnerTexts()).map((x) => x.trim()).join(" / ");
  const lit = async (row: Locator) => (await row.evaluateAll((els) => els.map((e) => Number(!!e.querySelector(".split-cell-face.is-lit"))))).join("");
  ok((await lit(payers)) === "100" && (await lit(sharers)) === "111" && (await parts()).trim() === "", "to start: you lit as the one who paid, everyone lit as sharing it, no amounts yet");
  const before = (await pa.locator(".split-sharing").boundingBox())!.y;
  await type(pa, "90");
  ok((await parts()) === "$30.00 $30.00 $30.00" && (await heads()) === `你 / ${say("zh", "someEven", { n: 3 })}`, `$90 typed: $30.00 under each face (${await parts()}; ${await heads()})`);
  ok((await pa.locator(".split-sharing").boundingBox())!.y === before, "and nothing moved as the line under the amount came");
  const sizes = await pa.locator(".split-cell").evaluateAll((els) => els.map((e) => [e.getBoundingClientRect().width, e.getBoundingClientRect().height]));
  ok(sizes.every(([w, h]) => w >= 44 && h >= 44), `each face a target big enough to press (the smallest ${Math.min(...sizes.flat()).toFixed(0)}px)`);
  await sharers.nth(2).click();
  ok((await parts()) === `$45.00 $45.00 ${t("outOfIt")}` && (await lit(sharers)) === "110" && (await heads()).endsWith(say("zh", "someEven", { n: 2 })), `a tap on 阿乙: out of it, and the others take it up (${await parts()})`);
  await payers.nth(1).click();
  ok((await lit(payers)) === "010" && (await heads()).startsWith("阿甲") && (await payers.nth(1).getAttribute("aria-checked")) === "true", `a tap on 阿甲 over there: paid by 阿甲 (${await heads()})`);
  await sharers.nth(0).click();
  await sharers.nth(1).click();
  ok((await pa.locator(".split-caution").innerText()).trim() === t("whyNobody") && (await button(pa, "done").isDisabled()), `nobody lit: over 记好了, which can't be pressed, what to do about it (${(await pa.locator(".split-caution").innerText()).trim()})`);
  for (let i = 0; i < 3; i++) await sharers.nth(i).click();
  // someone who isn't in the ledger yet
  await pa.locator(".split-cell.is-empty").click();
  const sheet = pa.getByRole("dialog");
  await sheet.locator("input").fill("阿甲");
  ok(await sheet.getByRole("button", { name: t("add"), exact: true }).isDisabled(), "a name somebody has can't be added");
  await sheet.locator("input").fill("老陈");
  await sheet.locator("input").press("Enter");
  await closed(pa);
  await sharers.nth(3).waitFor();
  ok((await lit(sharers)) === "1111" && (await parts()) === "$22.50 $22.50 $22.50 $22.50", `老陈 added from here, and in on it (${await parts()})`);
  await pa.waitForTimeout(400);
  await pa.screenshot({ path: join(out, "faces-zh-390x664.png") });
  const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
  ok(!found.length, `记一笔 with its faces: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  // by amounts: one typed, the others share the rest
  await pa.locator(".split-head").nth(1).click();
  await sheet.getByRole("radio", { name: t("amounts"), exact: true }).click();
  const typed = sheet.locator(".split-person-field input");
  await typed.nth(0).fill("30");
  const hints = await typed.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value || (e as HTMLInputElement).placeholder));
  ok(hints.join(" ") === "30 20.00 20.00 20.00" && (await sheet.locator(".split-amount-status").innerText()).includes(t("addsUp")), `按金额, one typed: the others share the rest, and it adds up (${hints.join(" ")})`);
  for (const [i, n] of [[1, "10"], [2, "20"], [3, "15"]] as const) await typed.nth(i).fill(n);
  const spread = sheet.getByRole("button", { name: say("zh", "spreadRest", { amount: "$15.00" }), exact: true });
  await spread.click();
  const after = await typed.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  ok(after.join(" ") === "36.00 12.00 24.00 18.00" && (await spread.count()) === 0, `everyone's typed and $15 over (tax, tip): one tap spreads it in proportion (${after.join(" ")})`);
  await pa.keyboard.press("Escape");
  await closed(pa);
  ok((await parts()) === "$36.00 $12.00 $24.00 $18.00" && (await heads()).endsWith(t("byAmounts")), `and under the faces, the same (${await parts()})`);
  // (shared this way, a face opens the sheet: a tap can't say how much)
  await sharers.nth(1).click();
  ok((await sheet.locator(".split-person-field input").count()) === 4 && (await parts()) === "$36.00 $12.00 $24.00 $18.00", "a face now opens the sheet, and changes nothing by itself");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  const saved = (await pa.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0]`)) as { server: { members: { id: string; name: string }[] }; waiting: { change: { do: string; expense?: { payer: string; split: { how: string; amounts: Record<string, number> } } } }[] };
  const row = pa.locator("#split-list .split-row").first();
  ok((await row.innerText()).includes("$90.00") && (await row.innerText()).includes("阿甲"), `saved: ${(await row.innerText()).replace(/\s+/g, " ")}${saved ? "" : "?"}`);
  // in English, on the narrowest phone
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await pa.getByRole("button", { name: say("en", "addExpense"), exact: true }).click();
  await type(pa, "1234.5");
  await pa.waitForTimeout(300);
  await pa.screenshot({ path: join(out, "faces-en-320x568.png") });
  const fits = await pa.evaluate(() => ({ wide: document.documentElement.scrollWidth - window.innerWidth, tall: document.scrollingElement!.scrollHeight - window.innerHeight, cut: [...document.querySelectorAll(".split-cell-part, .split-head span")].filter((e) => e.scrollWidth > e.clientWidth + 1).length }));
  ok(fits.wide <= 0 && fits.tall <= 0 && fits.cut === 0, `in English on a 320 phone: it all shows, no figure cut short (${JSON.stringify(fits)})`);
  await a.close();
}

/**
 * 你一共付了多少 (Steve, 2026-12-30: 这个去掉，改成我总共付了多少钱。记得也要加入替别人支付的金额), where 下一笔该谁付 was: nothing while
 * nothing is recorded; still to pay; paid at the till, with what of it is yours and what is laid out for the rest; somebody
 * you pay for, by name. A tap opens your statement. Whose turn it is is still said where 谁付的 is picked. Axe finds nothing;
 * in English at 320 it fits.
 */
async function totalling() {
  if (!local) {
    console.log("total: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const flat = (x: string) => x.replace(/\s+/g, " ").trim();
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "一共付了", ["阿甲", "阿乙", "阿丙"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  const card = pa.locator(".split-outlay");
  const said = async () => flat(await card.innerText());
  ok((await card.count()) === 0, "nothing recorded: nothing about what you paid");
  // 阿甲 paid lunch for everyone (said in a sentence): a quarter of it is yours to pay
  await button(pa, "addExpense").click();
  await pa.locator(".split-add-hint", { hasText: t("sentenceOpen") }).click();
  await pa.getByRole("dialog").locator("textarea").fill("午饭 60 阿甲付的 大家平分");
  await pa.getByRole("dialog").locator("textarea").press("Enter");
  await closed(pa);
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await card.waitFor();
  ok((await said()) === say("zh", "outlayDue", { amount: "$15.00" }), `阿甲 paid for four: 你一共要付 $15.00, and no more to say of it (${await said()})`);
  // you pay for everyone
  await spend(pa, "90");
  await pa.waitForFunction(`document.querySelector(".split-outlay")?.textContent.includes("$90.00")`);
  const mine = [say("zh", "outlay", { amount: "$90.00" }), say("zh", "outlayOwn", { amount: "$37.50" }), say("zh", "outlayLent", { amount: "$52.50" })];
  ok(mine.every((x) => mine.length && x) && (await said()).startsWith(mine[0]) && (await said()).includes(mine[1]) && (await said()).includes(mine[2]), `you paid 90 for four: all of it, what is yours and what is for the rest (${await said()})`);
  ok((await pa.locator(".split-next, .split-seat .split-seat-next").count()) === 0, "and nothing about whose turn it is, here or on a face");
  const box = await card.boundingBox();
  ok(!!box && box.height >= 44, `it is a tap target (${Math.round(box?.height ?? 0)}px high)`);
  // you pay 阿乙's too
  await pa.locator(".split-seat", { hasText: "阿乙" }).click();
  await pa.getByRole("dialog").getByRole("button", { name: t("cover"), exact: true }).click();
  await pa.locator("dialog[open] .split-pick", { hasText: "你" }).first().click();
  await pa.getByRole("dialog").getByRole("button", { name: t("coverSave"), exact: true }).click();
  await closed(pa);
  await pa.waitForFunction(`document.querySelector(".split-outlay")?.textContent.includes("阿乙")`);
  const with2 = await said();
  ok([say("zh", "outlay", { amount: "$90.00" }), say("zh", "outlayOwn", { amount: "$37.50" }), say("zh", "outlayFor", { who: "阿乙", amount: "$37.50" }), say("zh", "outlayLent", { amount: "$15.00" })].every((x) => with2.includes(x)), `and what you pay for 阿乙 is in it, by name (${with2})`);
  await pa.mouse.move(200, 90);
  await pa.locator(".ui-toast").waitFor({ state: "detached" });
  await pa.waitForTimeout(300);
  await pa.screenshot({ path: join(out, "total-zh-390x664.png") });
  const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
  ok(!found.length, `the page with it: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  await card.click();
  await pa.locator("dialog[open] .split-statement").waitFor();
  ok(flat(await pa.locator("dialog[open] h2").first().innerText()) === "你和阿乙" && flat(await pa.locator("dialog[open] .split-summary").innerText()).includes("$90.00"), "a tap: your statement, every line of it");
  await pa.keyboard.press("Escape");
  await closed(pa);
  // whose turn it is: still tagged in 谁付的
  await button(pa, "addExpense").click();
  await pa.locator(".split-keys").waitFor();
  await pa.locator(".split-field", { hasText: t("payer") }).click();
  const tags = await pa.locator("dialog[open] .split-person").evaluateAll((all) => all.filter((r) => r.querySelector(".split-next-tag")).map((r) => r.querySelector(".split-person-name")?.firstChild?.textContent));
  ok(JSON.stringify(tags) === JSON.stringify(["阿丙"]), `谁付的 still tags whoever owes the most, and only them (${JSON.stringify(tags)})`);
  await pa.keyboard.press("Escape");
  await closed(pa);
  await pa.goBack();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  // in English, on the narrowest phone
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await card.waitFor();
  await pa.waitForTimeout(300);
  await pa.screenshot({ path: join(out, "total-en-320x568.png") });
  const fits = await card.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().right <= window.innerWidth + 0.5);
  ok((await said()).startsWith(say("en", "outlay", { amount: "$90.00" })) && (await said()).includes(say("en", "outlayFor", { who: "阿乙", amount: "$37.50" })) && fits, `in English on a 320 phone: ${await said()}, and it fits`);
  await a.close();
}

// ---------- people: 所有人 ----------
/** The ledger's invitation, off its ⋯, and a friend's phone in it as one of them. */
async function friendIn(pa: Page, who: string): Promise<{ ctx: BrowserContext; page: Page }> {
  await button(pa, "more").click();
  const sheet = pa.locator("dialog[open]").last();
  await sheet.getByRole("button", { name: re(t("invite")) }).click();
  await sheet.getByRole("button", { name: re(t("copyInvite")) }).click();
  const invite = String(await pa.evaluate("navigator.clipboard.readText()")).split("\n").pop() ?? "";
  await pa.keyboard.press("Escape");
  await closed(pa);
  const ctx = await phone(390, 664, "zh");
  const page = await ctx.newPage();
  watch(page, true);
  await page.goto(invite);
  await page.locator(".split-who").getByRole("button", { name: re(who) }).click();
  await page.locator(".split-standing").waitFor();
  return { ctx, page };
}
async function everybody() {
  if (!local) {
    console.log("people: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const flat = (x: string) => x.replace(/\s+/g, " ").trim();
  const a = await phone(390, 664, "zh");
  await a.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
  const pa = await open(a, true);
  const nap = (ms: number) => pa.waitForTimeout(ms);
  await start(pa, "所有人", ["阿甲", "阿乙", "阿丙"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  type L = { members: { id: string; name: string; away?: true }[]; entries: { id: string; note: string; gone?: number; split: { how: string; among?: string[] } }[] };
  /** the ledger as the server has it, once nothing here waits to be sent */
  const there = async (page = pa): Promise<L> => {
    await page.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => !h.waiting.length)`);
    const h = (await keptBy(page)).held[0];
    return (await onServer(page, h.server.id, h.key)).ledger as unknown as L;
  };
  const names = (l: L) => l.members.map((m) => m.name).join();
  const among = (l: L, note: string) => (l.entries.find((e) => e.note === note && e.gone === undefined)?.split.among ?? []).map((id) => l.members.find((m) => m.id === id)?.name).join();
  const tell = async (text: string) => {
    await button(pa, "addExpense").click();
    await pa.locator(".split-add-hint", { hasText: t("sentenceOpen") }).click();
    await pa.getByRole("dialog").locator("textarea").fill(text);
    await pa.getByRole("dialog").locator("textarea").press("Enter");
    await closed(pa);
    await button(pa, "done").click();
    await pa.locator(".split-keys").waitFor({ state: "hidden" });
  };
  const axe = async (what: string) => {
    const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${what}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  };
  const me = names(await there()).split(",")[0];
  // (nothing recorded yet: somebody new is in, and nothing is asked)
  const line = pa.locator(".split-seats-all");
  ok(flat(await line.innerText()).startsWith("4 个人") && Math.round((await line.boundingBox())?.height ?? 0) >= 44, `over the faces, how many they are, to tap (${flat(await line.innerText())})`);
  await tell("火锅 80 我付的 大家平分");
  await tell("奶茶 20 我和阿甲平分 我付的");
  await tell("打车 40 阿丙付的 大家平分");
  // everybody on one sheet
  await line.click();
  const sheet = pa.locator("dialog[open]").last();
  const roll = pa.locator("dialog[open] .split-roll-row");
  await roll.first().waitFor();
  await nap(300);
  const rows = async () => (await roll.allInnerTexts()).map(flat);
  const bins = async () => await pa.locator("dialog[open] .split-roll-row > .ui-button-icon").evaluateAll((all) => all.map((b) => [Math.round(b.getBoundingClientRect().width), Math.round(b.getBoundingClientRect().height)]));
  ok((await rows()).length === 4 && (await bins()).length === 3 && (await bins()).every(([w, h]) => w >= 44 && h >= 44), `four lines, each with where they stand, and a bin for all but you, 44px or more (${(await rows()).join(" | ")}; ${(await bins()).join(" ")})`);
  await pa.screenshot({ path: join(out, "people-zh-390x664.png") });
  await axe("everybody on one sheet");
  // somebody new: in at once, and one question
  const field = pa.locator("#split-add-person");
  const answers = pa.locator("dialog[open] .split-answer");
  const done = pa.locator("dialog[open] .split-roll-done");
  const undo = () => done.getByRole("button", { name: t("undo"), exact: true }).click();
  await field.fill("老王");
  await field.press("Enter");
  await answers.first().waitFor();
  await nap(400);
  const asked = (await answers.allInnerTexts()).map(flat);
  ok(flat(await sheet.locator("h2").innerText()) === say("zh", "countInAsk", { who: "老王" }) && asked.length === 3 && asked[0] === `${t("countInAll")} ${say("zh", "countInAllNote", { n: 2, who: "老王", amount: "$24.00" })}` && asked[1].startsWith(t("countInLater")), `前面的账也算上老王吗: both that everybody shares, and what that comes to for him (${asked.join(" | ")})`);
  await pa.screenshot({ path: join(out, "people-came-zh-390x664.png") });
  await axe("the question");
  // picked one by one
  await answers.last().click();
  const picks = pa.locator("dialog[open] .split-pick");
  await picks.first().waitFor();
  await nap(300);
  const ticked = async () => (await picks.evaluateAll((all) => all.map((x) => `${x.querySelector("strong")?.textContent} ${x.getAttribute("aria-pressed")}`))).join();
  ok((await ticked()) === "打车 true,奶茶 false,火锅 true", `自己挑: everybody's are ticked, what two shared isn't (${await ticked()})`);
  await picks.nth(1).click();
  await picks.nth(0).click();
  ok(flat(await sheet.locator(".split-ask-sum").innerText()) === say("zh", "countInComes", { who: "老王", amount: "$22.66" }), `what it comes to, as it is ticked (${flat(await sheet.locator(".split-ask-sum").innerText())})`);
  await pa.screenshot({ path: join(out, "people-pick-zh-390x664.png") });
  await axe("picking");
  await sheet.getByRole("button", { name: t("back"), exact: true }).click();
  await answers.first().click();
  await done.waitFor();
  let l = await there();
  ok(flat(await done.innerText()).startsWith(say("zh", "countedIn", { n: 2, who: "老王" })) && names(l) === `${me},阿甲,阿乙,阿丙,老王` && among(l, "火锅") === names(l) && among(l, "打车") === names(l) && among(l, "奶茶") === `${me},阿甲`, `都算上: in on both, not on the milk tea, on the server too (${flat(await done.innerText())}; ${among(l, "火锅")}; ${among(l, "奶茶")})`);
  await nap(300);
  await pa.screenshot({ path: join(out, "people-counted-zh-390x664.png") });
  await undo();
  l = await there();
  ok(names(l) === `${me},阿甲,阿乙,阿丙` && among(l, "火锅") === names(l) && among(l, "打车") === names(l) && (await done.count()) === 0, "撤销: out of both, and off the ledger");
  // two at once, only from now on
  await field.fill("小丁、小戊");
  await field.press("Enter");
  await answers.first().waitFor();
  ok(flat(await sheet.locator("h2").innerText()).includes("小丁、小戊"), "two at once: asked about together");
  await answers.nth(1).click();
  await answers.first().waitFor({ state: "detached" }).catch(() => undefined);
  await nap(400);
  l = await there();
  ok(names(l).endsWith("小丁,小戊") && among(l, "火锅") === `${me},阿甲,阿乙,阿丙`, "只算以后的: on the ledger, and nothing there changes");
  // somebody nothing names: off at once
  const bin = (who: string) => roll.filter({ hasText: who }).locator(".ui-button-icon");
  await bin("小戊").click();
  await done.waitFor();
  l = await there();
  ok((await answers.count()) === 0 && !names(l).includes("小戊") && flat(await done.innerText()).startsWith(say("zh", "tookOff", { who: "小戊" })), `somebody nothing names: one tap, and off (${flat(await done.innerText())})`);
  await undo();
  l = await there();
  ok(names(l) === `${me},阿甲,阿乙,阿丙,小丁,小戊`, "撤销: back, where they were");
  // somebody in what is there: out of it
  await bin("阿乙").click();
  await answers.first().waitFor();
  await nap(400);
  const leaves = (await answers.allInnerTexts()).map(flat);
  ok(flat(await sheet.locator("h2").innerText()) === say("zh", "goingAsk", { who: "阿乙" }) && flat(await sheet.locator(".split-ask-sum").innerText()) === say("zh", "goingIn", { who: "阿乙", n: 2, amount: "$30.00" }) && leaves.length === 2 && leaves[0].startsWith(t("goingAll")) && leaves[1].startsWith(t("goingLater")), `去掉阿乙: how many they are in on, and the two ways (${leaves.join(" | ")})`);
  await pa.screenshot({ path: join(out, "people-going-zh-390x664.png") });
  await axe("the other question");
  await answers.first().click();
  await done.waitFor();
  l = await there();
  ok(!names(l).includes("阿乙") && among(l, "火锅") === `${me},阿甲,阿丙` && among(l, "打车") === `${me},阿甲,阿丙`, `前面的账也去掉: the others share it (${among(l, "火锅")})`);
  await undo();
  l = await there();
  ok(names(l) === `${me},阿甲,阿乙,阿丙,小丁,小戊` && among(l, "火锅") === `${me},阿甲,阿乙,阿丙`, "撤销: back in all of it");
  // or only from now on
  await bin("阿乙").click();
  await answers.nth(1).click();
  await done.waitFor();
  l = await there();
  ok(!!l.members.find((m) => m.name === "阿乙")?.away && among(l, "火锅") === `${me},阿甲,阿乙,阿丙`, "前面的留着，以后不算: what is there stays");
  await pa.locator("dialog[open] .split-roll").last().scrollIntoViewIfNeeded();
  await nap(300);
  const out2 = flat(await pa.locator("dialog[open] .split-roll").last().innerText());
  ok(out2.includes("阿乙") && out2.includes(t("countAgain")) && (await rows()).length === 6, `under the rest, with a way to count them again (${out2})`);
  await pa.screenshot({ path: join(out, "people-away-zh-390x664.png") });
  await axe("with somebody left out from now on");
  // whoever paid something is held by it
  await bin("阿丙").click();
  await answers.first().waitFor();
  await nap(300);
  const held = flat(await sheet.locator(".split-ask-sum").innerText());
  ok(held === say("zh", "goingHeld", { who: "阿丙", why: say("zh", "heldPaid", { what: "打车" }) }) && (await answers.count()) === 1 && flat(await answers.first().innerText()).startsWith(say("zh", "goingOnly", { who: "阿丙" })), `阿丙 paid for the taxi: that has to stay, and only from now on is offered (${held})`);
  await pa.screenshot({ path: join(out, "people-held-zh-390x664.png") });
  await pa.keyboard.press("Escape");
  await nap(500);
  await pa.keyboard.press("Escape");
  await closed(pa);
  // on the page: still a seat for whoever has something to pay, after the others, and a new expense starts without them
  const seats = (await pa.locator(".split-seat[data-seat] .split-seat-name").allInnerTexts()).join();
  ok(seats === "你,阿甲,阿丙,小丁,小戊,阿乙" && flat(await line.innerText()).startsWith("5 个人"), `the row of faces: 阿乙 last, while there is something of hers to settle (${seats}; ${flat(await line.innerText())})`);
  await spend(pa, "50");
  l = await there();
  ok(among(l, "") === `${me},阿甲,阿丙,小丁,小戊`, `a new expense starts without her (${among(l, "")})`);
  // on a friend's phone
  const { ctx: b, page: pb } = await friendIn(pa, "阿甲");
  ok((await pb.locator(".split-seat[data-seat] .split-seat-name").allInnerTexts()).join() === "你,我,阿丙,小丁,小戊,阿乙".replace("我", me), `a friend's phone: the same, with them first (${(await pb.locator(".split-seat[data-seat] .split-seat-name").allInnerTexts()).join()})`);
  await pb.locator(".split-seats-all").click();
  await pb.locator("dialog[open] .split-roll-row").filter({ hasText: "阿乙" }).getByRole("button", { name: say("zh", "countAgainWho", { who: "阿乙" }) }).click();
  await pb.locator("dialog[open] .split-roll-done").waitFor();
  l = await there(pb);
  ok(!l.members.some((m) => m.away), "算回来, on the friend's phone: counted again");
  await pa.waitForFunction(`document.querySelector(".split-seats-all")?.textContent.startsWith("6")`);
  await b.close();
  // a friend who isn't on the list adds themselves by the link: asked about themselves, on the page
  await button(pa, "more").click();
  await pa.locator("dialog[open]").getByRole("button", { name: re(t("invite")) }).click();
  await pa.locator("dialog[open]").last().getByRole("button", { name: re(t("copyInvite")) }).click();
  const link = String(await pa.evaluate("navigator.clipboard.readText()")).split("\n").pop() ?? "";
  await pa.keyboard.press("Escape");
  await closed(pa);
  const c = await phone(390, 664, "zh");
  const pc = await c.newPage();
  watch(pc, true);
  await pc.goto(link);
  await pc.locator("#split-add-me").fill("小己");
  await pc.locator("#split-add-me").press("Enter");
  await pc.locator("dialog[open] .split-answer").first().waitFor();
  await pc.waitForTimeout(400);
  const self = (await pc.locator("dialog[open] .split-answer").allInnerTexts()).map(flat);
  ok(flat(await pc.locator("dialog[open] h2").innerText()) === t("countInAskYou") && self.length >= 2, `a friend who adds themselves by the link: 前面的账也算上你吗 (${self.join(" | ")})`);
  await pc.screenshot({ path: join(out, "people-self-zh-390x664.png") });
  await pc.locator("dialog[open] .split-answer").last().click();
  await pc.locator("dialog[open] .split-pick").last().click();
  await pc.locator("dialog[open]").getByRole("button", { name: t("countInTheseOne"), exact: true }).click();
  await pc.locator(".ui-toast", { hasText: t("countedInOneYou") }).waitFor();
  l = await there(pc);
  ok(among(l, "火锅").split(",").includes("小己"), `the one they picked: in on it (${among(l, "火锅")})`);
  await pc.locator(".ui-toast").getByRole("button", { name: t("undo"), exact: true }).click();
  l = await there(pc);
  ok(!among(l, "火锅").includes("小己") && names(l).endsWith("小己"), "撤销: out of it again, and still on the ledger");
  await c.close();
  await pa.waitForFunction(`document.querySelector(".split-seats-all")?.textContent.startsWith("7")`);
  // the record says it all
  await button(pa, "more").click();
  await pa.getByRole("button", { name: new RegExp(t("history")) }).click();
  await pa.locator("dialog[open] .split-history-line").first().waitFor({ timeout: 15_000 });
  const record = (await pa.locator("dialog[open] .split-history-line").allInnerTexts()).map(flat).join(" | ");
  ok(record.includes(say("zh", "historyAway", { who: "阿乙" })) && record.includes(say("zh", "historyAwayOff", { who: "阿乙" })), `改动记录: ${say("zh", "historyAway", { who: "阿乙" })}, ${say("zh", "historyAwayOff", { who: "阿乙" })}`);
  await pa.keyboard.press("Escape");
  await closed(pa);
  // locked: who they are, and nothing to change
  await button(pa, "more").click();
  await pa.getByRole("button", { name: re(t("lockIt")) }).click();
  await pa.getByRole("button", { name: re(t("unlockIt")) }).waitFor();
  await pa.keyboard.press("Escape");
  await closed(pa);
  await line.click();
  await pa.locator("dialog[open]").getByText(t("lockedPeople")).waitFor();
  ok((await pa.locator("dialog[open] .split-people > li").count()) === 7 && (await pa.locator("dialog[open] .ui-button-icon").count()) === 1 && (await field.count()) === 0, "a locked ledger: everybody, and nothing to add or take off");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await button(pa, "more").click();
  await pa.getByRole("button", { name: re(t("unlockIt")) }).click();
  await pa.getByRole("button", { name: re(t("lockIt")) }).waitFor();
  // in English, on the narrowest phone
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await line.waitFor();
  await line.click();
  await roll.first().waitFor();
  const fits = async () => await pa.locator("dialog[open]").last().evaluate((el) => [...el.querySelectorAll(".ui-sheet-body *")].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 1 && !x.closest(".split-known, .split-friend-row") && (r.right > window.innerWidth + 0.5 || r.left < -0.5); }).length);
  await field.fill("Alexandra");
  await field.press("Enter");
  await answers.first().waitFor();
  await nap(400);
  ok((await fits()) === 0, `in English on a 320 phone the question fits (${(await answers.allInnerTexts()).map(flat).join(" | ")})`);
  await pa.screenshot({ path: join(out, "people-came-en-320x568.png") });
  await answers.first().click();
  await done.waitFor();
  await nap(300);
  await pa.screenshot({ path: join(out, "people-en-320x568.png") });
  ok((await fits()) === 0, `and so does the sheet (${flat(await done.innerText())})`);
  await axe("in English at 320");
  await bin("阿丙").click();
  await answers.first().waitFor();
  await nap(300);
  await pa.screenshot({ path: join(out, "people-held-en-320x568.png") });
  ok((await fits()) === 0, `and the other question (${flat(await sheet.locator(".split-ask-sum").innerText())})`);
  await a.close();
}

// ---------- way: 锁定这种转法 ----------
async function keepingTheWay() {
  if (!local) {
    console.log("way: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const flat = (x: string) => x.replace(/\s+/g, " ").trim();
  const a = await phone(390, 664, "zh");
  await a.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
  const pa = await open(a, true);
  await start(pa, "锁定转法", ["阿甲", "阿乙", "阿丙"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pa, "90");
  await button(pa, "addExpense").click();
  await pa.locator(".split-add-hint", { hasText: t("sentenceOpen") }).click();
  await pa.getByRole("dialog").locator("textarea").fill("午饭 60 阿甲付的 大家平分");
  await pa.getByRole("dialog").locator("textarea").press("Enter");
  await closed(pa);
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  const { ctx: b, page: pb } = await friendIn(pa, "阿乙");
  for (const p of [pa, pb]) await p.getByRole("tab", { name: t("settle") }).click();
  const tabs = (p: Page) => p.getByRole("radiogroup", { name: t("settleWay") });
  const pick = (p: Page, w: "wayFewest" | "wayHub") => tabs(p).getByRole("radio", { name: t(w) }).click();
  await tabs(pa).waitFor();
  await tabs(pb).waitFor();
  const keep = pa.locator(".split-hub-keep .ui-switch");
  ok((await keep.getAttribute("aria-pressed")) === "false" && (await pb.locator(".split-hub-keep").count()) === 0, "whoever started the ledger has a switch to keep it; a friend can choose, and has none");
  // kept: the friend sees which way it is, and that it is settled
  await pick(pa, "wayHub");
  await pb.waitForFunction(`document.querySelector(".split-hub-line")?.textContent.includes("都转给")`);
  await keep.click();
  await pa.waitForFunction(`document.querySelector(".split-hub-keep .ui-switch")?.getAttribute("aria-pressed") === "true"`);
  const kept = pb.locator(".split-hub-kept");
  await kept.waitFor();
  const who = flat(await pb.locator(".split-hub").innerText());
  const plan = await planOf(pb);
  ok(who.includes("都转给") && who.includes(t("keptByOwner")) && (await tabs(pb).count()) === 0 && (await pb.locator(".split-hub-change").count()) === 0 && plan.length === 3, `the friend's phone: which way, who settled it, and nothing to press (${who}; ${plan.join(" | ")})`);
  await pa.waitForTimeout(300);
  await pa.screenshot({ path: join(out, "way-owner-zh-390x664.png") });
  await pb.screenshot({ path: join(out, "way-friend-zh-390x664.png") });
  for (const [p, what] of [[pa, "the switch"], [pb, "the friend's"]] as const) {
    const found = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${what}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  }
  // even a page that asks for it all the same (an older one) changes nothing
  const h = (await keptBy(pb)).held[0];
  const tried = (await pb.evaluate(`fetch("/split/api/ledgers/${h.server.id}/changes", { method: "POST", headers: { "x-split-key": ${JSON.stringify(h.key)}, "content-type": "application/json" }, body: JSON.stringify({ changes: [{ id: "x-hub", at: Date.now(), change: { do: "hub", member: null } }, { id: "x-way", at: Date.now(), change: { do: "way", member: null, kept: false } }] }) }).then((r) => r.json())`)) as { took: string[]; ledger: { hub?: string; kept?: boolean } };
  ok(tried.took.join() === "nothing,nothing" && !!tried.ledger.kept && !!tried.ledger.hub, `asked of the server all the same: neither is taken (${tried.took.join()})`);
  // the owner changes it, and it is kept that way
  await pick(pa, "wayFewest");
  await pb.waitForFunction(`document.querySelector(".split-hub-kept")?.textContent.includes(${JSON.stringify(t("keptFewest"))})`);
  ok((await keep.getAttribute("aria-pressed")) === "true", "the owner picks the other way: kept that way, on the friend's phone too");
  await pick(pa, "wayHub");
  // on a 查看链接 too
  await button(pa, "viewLink").click();
  const copy = pa.getByRole("dialog").getByRole("button", { name: t("copyLink"), exact: true });
  await copy.waitFor({ timeout: 15_000 });
  await copy.click();
  const link = (await pa.evaluate(() => navigator.clipboard.readText())).split("\n").pop() ?? "";
  await pa.keyboard.press("Escape");
  await closed(pa);
  const c = await phone(390, 664, "zh");
  const pc = await c.newPage();
  watch(pc, true);
  await pc.goto(link);
  await pc.locator(".split-viewing").waitFor({ timeout: 15_000 });
  await lookingAs(pc);
  await pc.getByRole("tab", { name: t("settle") }).click();
  await pc.locator(".split-hub-kept").waitFor();
  ok(flat(await pc.locator(".split-hub-kept").innerText()).includes("都转给") && (await pc.locator(".split-hub-keep").count()) === 0, `by a 查看链接: the way that was picked (${flat(await pc.locator(".split-hub-kept").innerText())})`);
  await c.close();
  // the record, and anybody's again
  await keep.click();
  await tabs(pb).waitFor();
  await pick(pb, "wayFewest");
  await pa.locator(".split-hub-line").waitFor({ state: "detached" });
  ok((await keep.getAttribute("aria-pressed")) === "false", "unlocked: the friend can change it again");
  await button(pa, "more").click();
  await pa.getByRole("button", { name: new RegExp(t("history")) }).click();
  await pa.locator("dialog[open] .split-history-line").first().waitFor({ timeout: 15_000 });
  const record = (await pa.locator("dialog[open] .split-history-line").allInnerTexts()).map(flat).join(" | ");
  ok(record.includes(t("historyWayOpen")) && record.includes(t("historyWayFewest")) && record.includes(say("zh", "historyWayHub", { who: "你" })), "改动记录 says each time it was kept, and that it is anybody's again");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await b.close();
  // in English, on the narrowest phone
  await pick(pa, "wayHub");
  await keep.click();
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await pa.getByRole("tab", { name: say("en", "settle") }).click();
  await keep.waitFor();
  await keep.scrollIntoViewIfNeeded();
  await pa.waitForTimeout(300);
  await pa.screenshot({ path: join(out, "way-en-320x568.png") });
  const fits = await pa.locator(".split-hub").evaluate((el) => [...el.querySelectorAll("*")].every((x) => x.getBoundingClientRect().right <= window.innerWidth + 0.5 && x.getBoundingClientRect().left >= -0.5));
  ok(fits && Math.round((await keep.boundingBox())?.height ?? 0) >= 44, `in English on a 320 phone it fits (${flat(await keep.innerText())})`);
  await a.close();
}

// ---------- code: 收款码 ----------
/** The text in the QR code of a picture the page shows (a data: address), read here as a scanner would. */
function scanned(src: string | null): string | null {
  if (!src?.startsWith("data:image/png;base64,")) return null;
  const { PNG } = createRequire(import.meta.url)("pngjs") as { PNG: { sync: { read: (b: Buffer) => { width: number; height: number; data: Buffer } } } };
  const png = PNG.sync.read(Buffer.from(src.slice(src.indexOf(",") + 1), "base64"));
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data ?? null;
}
/**
 * 收款码 (2026-12-02): on a transfer to you with none yet, the way to put yours on from a picture; a
 * picture of another kind of code, or none, says so and changes nothing; a WeChat code read off a
 * picture is drawn again and scans back to the same text, with no button to open (WeChat's is only
 * scanned); someone else's put on in 每个人 (Alipay's, in capitals), and on a transfer to them their
 * code, with 打开支付宝; axe finds nothing; in English at 320 it fits; taken off, it is gone.
 */
async function coding() {
  if (!local) {
    console.log("code: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const dir = mkdtempSync(join(tmpdir(), "split-code-"));
  const wx = "wxp://f2f0Ab3dEf-Gh_ij1KlMnOp2QrStUv";
  const ali = "HTTPS://QR.ALIPAY.COM/FKX18208ABCDEFGHIJ";
  const picture = async (name: string, text: string) => {
    const file = join(dir, name);
    await QRCode.toFile(file, text, { margin: 4, width: 600 });
    return file;
  };
  const wxPicture = await picture("wx.png", wx);
  const aliPicture = await picture("ali.png", ali);
  const otherPicture = await picture("other.png", "https://example.com/pay/me");
  const blank = join(dir, "blank.png");
  writeFileSync(blank, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));

  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "收款码", ["阿甲", "阿乙"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pa, "90");
  await pa.getByRole("tab", { name: t("settle") }).click();
  const rowFor = (words: string) => pa.locator(".split-rows").first().locator(".split-row", { hasText: words });
  await rowFor("阿甲").click();
  const sheet = pa.getByRole("dialog");
  const status = sheet.locator(".split-code-set .split-note");
  const choose = (file: string) => sheet.locator(".split-code-set input[type=file]").setInputFiles(file);
  // (since T4 the button says 放上收款码 and the line under it why: PaymentCode.tsx)
  ok((await sheet.getByRole("button", { name: t("codeAdd"), exact: true }).isVisible()) && (await sheet.getByText(t("codeAddMine"), { exact: true }).isVisible()), "a transfer to you, and you have no 收款码: the way to put yours on, and why");
  await choose(otherPicture);
  await status.filter({ hasText: t("codeWrong") }).waitFor();
  ok((await sheet.locator(".split-code img").count()) === 0, "a picture of a code of another kind: it says so, and nothing is put on");
  await choose(blank);
  await status.filter({ hasText: t("codeNone") }).waitFor();
  ok(true, "a picture with no code in it: it says so");
  await choose(wxPicture);
  const shown = sheet.locator(".split-code img");
  await shown.waitFor();
  await pa.waitForFunction(`document.querySelector("dialog[open] .split-code img")?.src.startsWith("data:")`);
  const src = await shown.getAttribute("src");
  ok(scanned(src) === wx && (await shown.getAttribute("alt")) === say("zh", "codeOfYou", { kind: t("codeWechat") }), `a WeChat code read off a picture: drawn again, scanning back to it (${scanned(src)}), named 你的微信收款码`);
  ok((await sheet.locator(".split-code a[download]").count()) === 1 && (await sheet.locator(".split-code a[target=_blank]").count()) === 0, "it can be saved, and has no button to open (WeChat's code is only scanned)");
  const found = (await new AxeBuilder({ page: pa }).include("dialog[open]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
  ok(!found.length, `the transfer with a 收款码: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  await pa.keyboard.press("Escape");
  await closed(pa);
  // 阿乙's put on in 每个人: Alipay's, in capitals as its codes are
  await pa.getByRole("tab", { name: t("expenses") }).click();
  await openPeople(pa);
  await sheet.locator(".split-person", { hasText: "阿乙" }).click();
  await choose(aliPicture);
  await sheet.locator(".split-code-have", { hasText: say("zh", "codeOf", { who: "阿乙", kind: t("codeAlipay") }) }).waitFor();
  ok(true, "in 每个人, 阿乙's put on from a picture: 阿乙的支付宝收款码");
  await pa.screenshot({ path: join(out, "code-people-zh-390x664.png") });
  await pa.keyboard.press("Escape");
  await closed(pa);
  // 阿乙 paid the tickets: you owe him, and on that transfer is his code
  await button(pa, "addExpense").click();
  await pa.locator(".split-add-hint", { hasText: t("sentenceOpen") }).click();
  await sheet.locator("textarea").fill("门票 300 阿乙付的 大家平分");
  await sheet.locator("textarea").press("Enter");
  await closed(pa);
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await pa.getByRole("tab", { name: t("settle") }).click();
  await rowFor(say("zh", "planLine", { from: t("you"), to: "阿乙", amount: "" }).trim()).first().click();
  await pa.waitForFunction(`document.querySelector("dialog[open] .split-code img")?.src.startsWith("data:")`);
  const his = await sheet.locator(".split-code img").getAttribute("src");
  const opens = await sheet.locator(".split-code a[target=_blank]").getAttribute("href");
  ok(scanned(his) === ali && opens === ali && (await sheet.getByText(t("codeOpenAlipay"), { exact: true }).isVisible()), `on what you pay 阿乙: his Alipay code, scanning back to it, and 打开支付宝 opening it (${opens})`);
  ok((await sheet.getByText(say("zh", "payMissing", { who: "阿乙" }), { exact: true }).count()) === 0, "and nothing says he has no 收款方式: his code is how");
  await pa.waitForTimeout(300);
  await pa.screenshot({ path: join(out, "code-zh-390x664.png") });
  await pa.keyboard.press("Escape");
  await closed(pa);
  // in English, on the narrowest phone
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await pa.getByRole("tab", { name: say("en", "settle") }).click();
  await pa.locator(".split-rows").first().locator(".split-row", { hasText: "阿乙" }).filter({ hasText: say("en", "you") }).first().click();
  await sheet.locator(".split-code img").waitFor();
  await pa.waitForTimeout(300);
  await pa.screenshot({ path: join(out, "code-en-320x568.png") });
  const fits = await pa.evaluate(() => [...document.querySelectorAll("dialog[open] .split-code *")].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 0.5));
  ok(fits && (await sheet.getByText(say("en", "codeOpenAlipay"), { exact: true }).isVisible()), "in English on a 320 phone it fits, with Open Alipay");
  await pa.keyboard.press("Escape");
  await closed(pa);
  // taken off in 每个人: gone, and the way to put one on is back
  await pa.getByRole("tab", { name: say("en", "expenses") }).click();
  await openPeople(pa, "en");
  await sheet.locator(".split-person", { hasText: "阿乙" }).click();
  await sheet.getByRole("button", { name: say("en", "codeRemove"), exact: true }).click();
  await sheet.getByRole("button", { name: say("en", "codeAdd"), exact: true }).waitFor();
  ok(true, "taken off in People: the way to add one is back");
  await a.close();
}

// ---------- review: 账本回顾 ----------
/**
 * 账本回顾 (2026-12-02): from the ledger's ⋯, its story a page at a time, each page coming into view
 * as it is scrolled to: the cover, what it came to (rolling up to it), where it went, the dearest
 * day (a bar a day), the dearest thing, who paid most, and how many transfers are left, with 去结清;
 * axe finds nothing; its picture is drawn, 3 by 4; 总结 on 结清 opens it too; in English at 320 it fits.
 */
async function reviewing() {
  if (!local) {
    console.log("review: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "回顾", ["阿甲", "阿乙"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  const said = async (sentence: string) => {
    await button(pa, "addExpense").click();
    await pa.locator(".split-add-hint", { hasText: t("sentenceOpen") }).click();
    await pa.getByRole("dialog").locator("textarea").fill(sentence);
    await pa.getByRole("dialog").locator("textarea").press("Enter");
    await closed(pa);
    await button(pa, "done").click();
    await pa.locator(".split-keys").waitFor({ state: "hidden" });
  };
  await said("昨天晚饭 186 阿甲付的 大家平分");
  await said("打车 45 大家平分");
  await said("门票 300 阿乙付的 大家平分");
  await pa.getByRole("button", { name: t("more"), exact: true }).click();
  await pa.getByRole("dialog").getByRole("button", { name: t("reviewTitle"), exact: true }).click();
  const story = pa.locator(".split-review");
  await story.waitFor();
  const pages = story.locator(".split-review-page");
  const count = await pages.count();
  await pa.waitForTimeout(500);
  await pa.screenshot({ path: join(out, "review-cover-zh-390x664.png") });
  const cover = (await pages.nth(0).innerText()).replace(/\s+/g, " ");
  ok(cover.includes("回顾") && cover.includes(say("zh", "reviewPeople", { n: 3, count: 3 })) && (await pages.nth(0).locator(".split-face").count()) === 3, `from ⋯, the cover: its name, 3 个人 · 3 笔, the three faces (${cover})`);
  // each page comes into view as it is scrolled to
  const texts: string[] = [];
  const steps: number[] = [];
  const rings: number[] = [];
  for (let i = 1; i < count; i++) {
    await pages.nth(i).scrollIntoViewIfNeeded();
    await pa.waitForFunction(`document.querySelectorAll(".split-review-page")[${i}].classList.contains("is-in")`);
    await pa.waitForTimeout(700);
    texts.push((await pages.nth(i).innerText()).replace(/\s+/g, " "));
    steps.push(await story.locator(".split-review-steps > .is-done").count());
    rings.push(await story.locator(".split-review-ring.is-on > g").count());
    if (i === 2) await pa.screenshot({ path: join(out, "review-kinds-zh-390x664.png") });
  }
  const all = texts.join(" | ");
  ok(count === 7 && steps.join() === "2,3,4,5,6,7", `seven pages (${count}), and over them how far along you are (${steps.join(", ")})`);
  ok(texts[0].includes("一共花了") && texts[0].includes("$531.00") && texts[0].includes("够买 71 杯奶茶") && texts[0].includes("$7.50"), `what it came to, rolled up to it, and in bubble teas: ${texts[0]}`);
  const kinds = await pages.nth(2).locator(".split-review-list > li").count();
  ok(/花得最多，占 \d+%/.test(texts[1]) && kinds === 3, `where it went, the most first: ${texts[1]}`);
  ok(rings.join() === `1,${kinds},0,0,3,0`, `round the turntable's edge: the whole, then a part for each kind (${kinds}), and for each who paid (3); nothing on the other pages (${rings.join(", ")})`);
  ok(texts[2].includes("哪天花得最多") && (await pages.nth(3).locator(".split-review-chart rect").count()) === 2 && (await pages.nth(3).locator(".split-review-chart .is-top rect").count()) === 1, `the dearest day, a bar a day, that one lit: ${texts[2]}`);
  ok(texts[3].includes("门票") && texts[3].includes("$300.00") && texts[3].includes("阿乙付"), `the dearest thing: ${texts[3]}`);
  ok(texts[4].includes("阿乙付了 56%"), `who paid most: ${texts[4]}`);
  ok(/还差 \d 次转账就两清/.test(texts[5]) && (await pages.nth(6).getByRole("button", { name: t("reviewToSettle"), exact: true }).count()) === 1, `how many transfers are left, and 去结清: ${texts[5]}`);
  await pa.screenshot({ path: join(out, "review-end-zh-390x664.png") });
  const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
  ok(!found.length, `账本回顾: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""} (${all.length} characters said)`);
  // the world turns with the scroll: half way from a page to the next it has its back to you, and it faces you on each
  await pa.emulateMedia({ reducedMotion: "no-preference" });
  const scroller = story.locator(".split-review-pages");
  const turned = async (at: number) => {
    await scroller.evaluate((e, y) => {
      e.style.scrollSnapType = "none";
      e.scrollTop = y * e.clientHeight;
    }, at);
    await pa.waitForTimeout(150);
    const world = story.locator(".split-turning");
    return (await world.evaluate((e) => e.classList.contains("is-turning"))) ? Number(await world.locator("canvas").getAttribute("data-side")) : 0;
  };
  await pa.waitForTimeout(2000);
  const sides = [await turned(3), await turned(3.25), await turned(3.5), await turned(3.75), await turned(4)];
  ok(sides.join() === "0,36,24,12,0", `scrolled from one page to the next, its world goes once round (sides ${sides.join(", ")})`);
  await scroller.evaluate((e) => {
    e.style.scrollSnapType = "";
    e.scrollTop = 0;
  });
  await pa.waitForTimeout(300);
  await scroller.focus();
  await pa.keyboard.press("PageDown");
  await pa.waitForTimeout(1200);
  ok((await story.locator(".split-review-steps > .is-done").count()) === 2, "PageDown turns the page too");
  await pa.emulateMedia({ reducedMotion: "reduce" });
  await pages.nth(6).scrollIntoViewIfNeeded();
  await pa.waitForTimeout(400);
  // its picture
  await pages.nth(6).getByRole("button", { name: t("reviewSend"), exact: true }).click();
  const img = pa.locator("dialog[open] .split-picture img");
  await img.waitFor({ timeout: 15_000 });
  const size = await img.evaluate((el: HTMLImageElement) => [el.naturalWidth, el.naturalHeight, el.alt.split("\n")[0]]);
  ok(size[0] === 1080 && size[1] === 1440 && size[2] === t("reviewTitle"), `its picture, 1080 by 1440, read out from 账本回顾 down (${size.join(", ")})`);
  // (kept beside the screens, to be looked at whole)
  const drawn = await img.getAttribute("src");
  if (drawn?.startsWith("data:image/png;base64,")) writeFileSync(join(out, "review-picture.png"), Buffer.from(drawn.slice(drawn.indexOf(",") + 1), "base64"));
  await pa.screenshot({ path: join(out, "review-picture-zh-390x664.png") });
  await pa.keyboard.press("Escape");
  await closed(pa);
  // 去结清: the ledger, on 结清; and 总结 there opens it again
  await pages.nth(6).getByRole("button", { name: t("reviewToSettle"), exact: true }).click();
  await story.waitFor({ state: "detached" });
  ok((await pa.getByRole("tab", { name: t("settle") }).getAttribute("aria-selected")) === "true", "去结清: back on the ledger, at 结清");
  await pa.getByRole("button", { name: t("reviewOpen"), exact: true }).click();
  await story.waitFor();
  await pa.goBack();
  await story.waitFor({ state: "detached" });
  ok(true, "总结 on 结清 opens it too, and the phone's back closes it");
  // in English, on the narrowest phone
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await pa.getByRole("button", { name: say("en", "more"), exact: true }).click();
  await pa.getByRole("dialog").getByRole("button", { name: say("en", "reviewTitle"), exact: true }).click();
  await story.waitFor();
  let fits = true;
  for (let i = 0; i < count; i++) {
    await pages.nth(i).scrollIntoViewIfNeeded();
    await pa.waitForTimeout(500);
    if (i === 0) await pa.screenshot({ path: join(out, "review-cover-en-320x568.png") });
    if (i === 5) await pa.screenshot({ path: join(out, "review-payers-en-320x568.png") });
    fits &&= await pages.nth(i).evaluate((el) => [...el.querySelectorAll("*")].every((x) => x.getBoundingClientRect().right <= window.innerWidth + 0.5));
  }
  ok(fits, "in English on a 320 phone every page fits");
  await a.close();
}

// ---------- remind: 催一下 ----------
/**
 * 催一下 (2026-11-27): on a transfer still to come to you, a friendly reminder: what it says (your
 * 收款方式 and the 查看链接 in it), their email in sight and their phone folded away, a text or an email
 * that opens with it, copied, and when it was sent on the row.
 */
/** The local 两清 server's stand-in mail door (tools/split/tests/rooms): what it was handed since last asked, and how it answers from now on. */
const serverTest = async (what: string, body: unknown) => (await fetch(`${base}/split/api/test/${what}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();
/** `by`: only those this account asked for (the thank-yous of a check run just before come out two minutes later, in the middle of the next). */
const mailsSent = async (by?: string) => ((await serverTest("mails", {})) as Record<string, unknown>[]).filter((m) => !by || m.by === by);
/** (full: with none left, and more in so many ms) */
const doorSays = (is: "open" | "full" | "down", more?: number) => serverTest("door", { is, ...(more === undefined ? {} : { in: more }) });
/** With no mails left: from when one can go again, to five minutes. */
const NONE_NOW = /^网站的邮件发完了，(今天|明天) \d\d:\d[05] 以后再发$/;

async function reminding() {
  if (!local) {
    console.log("remind: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  // (addresses of this run's own: one gets only so many mails a day, from this machine's server too)
  const tag = Date.now().toString(36);
  const [jia, jia3, yi, yi2] = ["jia", "jia3", "yi", "yi2"].map((x) => `${x}.${tag}@gmail.com`);
  const a = await phone(390, 664, "zh");
  await a.grantPermissions(["clipboard-read", "clipboard-write"]);
  const pa = await open(a, true);
  const me = (await signedAs(pa))!;
  await start(pa, "生日", ["阿甲", "阿乙"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pa, "90");
  const synced = () => pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0`);
  await synced();
  await pa.getByRole("tab", { name: t("settle") }).click();
  const row = pa.locator(".split-rows:not(.split-people) .split-row", { hasText: "阿甲" });
  await row.click();
  const sheet = pa.getByRole("dialog");
  const remind = sheet.locator(".split-remind");
  await remind.waitFor();
  const pair = await sheet.locator(".split-from-to > .split-face").allTextContents();
  ok(pair.length === 2 && pair[0] === "甲" && (await sheet.locator(".split-from-to .is-tip").count()) === 1, `the transfer opens on two faces, from the one who pays to the one who is paid (${pair.join(" → ")})`);
  // your 收款方式 first, so the reminder says it
  await sheet.getByPlaceholder(t("payHint")).fill("steve@gmail.com");
  await sheet.getByRole("button", { name: t("paySave"), exact: true }).click();
  await sheet.locator(".split-pay-line strong").waitFor();
  const words = sheet.locator(".split-remind-text");
  await pa.waitForFunction(() => document.querySelector("dialog[open] .split-remind-text")?.textContent?.includes("#v="), undefined, { timeout: 15_000 });
  const text = await words.innerText();
  const lines = text.split("\n");
  ok(
    (await remind.getAttribute("aria-label")) === say("zh", "remindTitle", { who: "阿甲" }) && lines[0] === say("zh", "remindText", { who: "阿甲", ledger: "生日", amount: "$30.00" }) && lines[1] === say("zh", "remindTextPay", { pay: "steve@gmail.com" }) && /^账目在这里：http:\/\/127\.0\.0\.1:\d+\/split\/[A-Za-z0-9_-]+\/party\?from=friend#v=[A-Za-z0-9_-]{43}&as=[A-Za-z0-9_-]{22}$/.test(lines[2] ?? ""),
    `提醒 阿甲: what it says, with your 收款方式 and the 查看链接 (${lines.join(" / ")})`,
  );
  // opened on 阿甲's phone, it knows whose it is
  {
    const c = await phone(390, 664, "zh");
    const pc = await c.newPage();
    watch(pc, true);
    await pc.goto(lines[2].slice(lines[2].indexOf("http")));
    await pc.locator(".split-viewing .split-hero").waitFor({ timeout: 15_000 });
    await pc.waitForTimeout(600);
    const as = (await pc.locator(".split-viewing-as").innerText()).replace(/\s+/g, " ");
    ok((await pc.locator("dialog[open]").count()) === 0 && as.includes(say("zh", "viewAs", { who: "阿甲" })) && (await pc.locator(".split-hero").innerText()).includes("$30.00"), `the link in it opens on what is 阿甲's, without asking who is looking (${as})`);
    ok((await pc.evaluate(`localStorage.getItem("changle.split.looking.v1")`)) === null, "and that isn't kept: passed on, the same link may be opened by others");
    await c.close();
  }
  ok(!(await remind.getByPlaceholder(t("remindPhoneHint")).isVisible()) && (await remind.getByPlaceholder(t("remindEmailHint")).isVisible()) && (await remind.locator(".split-pair .ui-button").count()) === 1, "with no share sheet in this browser, one button: it is copied; under it their email, and texts folded away");
  await fieldsIn(pa);
  const sms = remind.getByRole("link", { name: t("remindSms"), exact: true });
  const mail = remind.getByRole("button", { name: t("remindMail"), exact: true });
  ok((await sms.count()) === 0 && (await remind.getByRole("button", { name: t("remindSms"), exact: true }).isDisabled()) && (await mail.isDisabled()), "no phone or email yet: 发短信 and 发邮件 can't be pressed");
  await remind.getByPlaceholder(t("remindPhoneHint")).fill("604 555 0123");
  const smsHref = (await sms.getAttribute("href")) ?? "";
  ok(smsHref.startsWith("sms:6045550123?&body=") && decodeURIComponent(smsHref.split("&body=")[1]) === text, "a phone typed: 发短信 opens Messages to 6045550123 with the reminder written");
  await remind.getByPlaceholder(t("remindEmailHint")).fill("jia@gmail");
  ok(await mail.isDisabled(), "an email that isn't one yet: 发邮件 still can't be pressed");
  await remind.getByPlaceholder(t("remindEmailHint")).fill(jia);
  const hint = remind.locator(".split-mail-one .split-note");
  ok((await remind.getByRole("link", { name: t("remindMail"), exact: true }).count()) === 0 && !(await mail.isDisabled()) && solid(await hint.innerText()) === solid(say("zh", "mailThanks", { who: "阿甲" })), `signed in, the ledger on the server: 发邮件提醒 is the site's to send (not the phone's Mail), and under the field what else it is for (${await hint.innerText()})`);
  const tall = await remind.locator(".split-remind-send > *").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  ok(tall.length === 2 && tall.every((h) => h >= 48), `a text and an email, each a crowded target's height (${tall.map(Math.round).join(", ")})`);
  await pa.screenshot({ path: join(out, "remind-zh-390x664.png"), fullPage: false });
  // 发邮件: the site sends it (the local server's stand-in mail door keeps what it was handed)
  await doorSays("open");
  await mailsSent();
  const status = remind.locator(".split-remind-said");
  await mail.click();
  await pa.waitForFunction((want) => document.querySelector("dialog[open] .split-remind-said")?.textContent === want, say("zh", "remindSentTo", { to: jia }));
  const [went, ...more] = await mailsSent(me);
  ok(!more.length && went?.app === "split" && went.to === jia && went.lang === "zh" && went.subject === say("zh", "remindSubject", { ledger: "生日" }) && String(went.text).startsWith(`${lines[0]}\n${lines[1]}\n\n`) && /^https:\/\/changle\.ca\/split\/[A-Za-z0-9_-]+#v=[A-Za-z0-9_-]{43}&as=[A-Za-z0-9_-]{22}$/.test(String(went.link)), `发邮件: the site sent it, saying what the phone shows, the 查看链接 as its button; said under the buttons (${(await status.innerText()).trim()})`);
  ok((await pa.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("lazysusan.split.reminded.v1") ?? "{}")).length)) === 1, "and it counts as reminded, on this phone");
  await pa.screenshot({ path: join(out, "remind-sent-zh-390x664.png"), fullPage: false });
  // again today: the server says so, and the phone's own Mail is there instead
  await mail.click();
  await pa.waitForFunction((want) => document.querySelector("dialog[open] .split-remind-said")?.textContent === want, say("zh", "remindAgain", { who: "阿甲" }));
  const byPhone = remind.getByRole("link", { name: t("remindByPhone") });
  const phoneHref = (await byPhone.getAttribute("href")) ?? "";
  ok(phoneHref.startsWith(`mailto:${jia}?subject=`) && decodeURIComponent(/subject=([^&]*)/.exec(phoneHref)?.[1] ?? "") === say("zh", "remindSubject", { ledger: "生日" }) && decodeURIComponent(/body=([^&]*)/.exec(phoneHref)?.[1] ?? "") === text && !(await mailsSent(me)).length, "again today: the site says it reminded 阿甲 today, and 用手机发邮件 opens Mail to them with a subject and the reminder");
  ok(((await byPhone.boundingBox())?.height ?? 0) >= 48, "用手机发邮件 a crowded target's height too");
  await pa.screenshot({ path: join(out, "remind-again-zh-390x664.png"), fullPage: false });
  await remind.getByRole("button", { name: t("remindCopy") }).click();
  ok((await pa.evaluate(() => navigator.clipboard.readText())) === text, "复制这段话: the reminder, for WeChat or anything else");
  await pa.keyboard.press("Escape");
  await closed(pa);
  ok(/提醒过$/.test(await row.locator(".split-row-text > span").innerText()) && (await row.innerText()).includes("今天"), "its row: 今天 … 提醒过");
  // opened again: both are still here (the phone kept on this phone, by name; the email in the account)
  await row.click();
  await remind.waitFor();
  ok((await remind.getByPlaceholder(t("remindPhoneHint")).inputValue()) === "604 555 0123" && (await remind.getByPlaceholder(t("remindEmailHint")).inputValue()) === jia, "opened again: 阿甲's phone and email are kept");
  const lone = String(await pa.evaluate("localStorage.getItem('lazysusan.split.contacts.v1')"));
  ok(lone.includes("604 555 0123") && !lone.includes("jia."), `the phone on this phone; the email not, it is the account's (${lone})`);
  ok((await remind.locator(".split-remind-said").innerText()) === "" && (await remind.getByRole("link", { name: t("remindByPhone") }).count()) === 0, "and what came of the email before isn't said again");
  await pa.keyboard.press("Escape");
  await closed(pa);
  const other = pa.locator(".split-rows:not(.split-people) .split-row", { hasText: "阿乙" });
  ok(!/提醒过/.test(await other.innerText()), "阿乙, not reminded: nothing said");
  // 阿乙: the site's reminders for today used up, then the mail not going out: said, and nothing marked
  await other.click();
  await remind.waitFor();
  await fieldsIn(pa);
  await remind.getByPlaceholder(t("remindEmailHint")).fill(yi);
  await doorSays("full", 90 * 60_000);
  await mail.click();
  await remind.locator(".split-remind-said", { hasText: NONE_NOW }).waitFor();
  ok((await remind.getByRole("link", { name: t("remindByPhone") }).count()) === 1, `the site has no mails left: said so, and from when it has (${await remind.locator(".split-remind-said").innerText()}), with 用手机发邮件`);
  await pa.screenshot({ path: join(out, "remind-none-zh-390x664.png"), fullPage: false });
  await remind.getByPlaceholder(t("remindEmailHint")).fill(yi2);
  ok((await remind.getByRole("link", { name: t("remindByPhone") }).count()) === 0 && (await remind.locator(".split-remind-said").innerText()) === "", "another address typed: what came of the last one is said no more");
  await doorSays("down");
  await mail.click();
  await pa.waitForFunction((want) => document.querySelector("dialog[open] .split-remind-said")?.textContent === want, say("zh", "remindFailed"));
  ok((await remind.getByRole("link", { name: t("remindByPhone") }).count()) === 1, "the mail didn't go out: said so, try again, or 用手机发邮件");
  await doorSays("open");
  await pa.keyboard.press("Escape");
  await closed(pa);
  ok(!/提醒过/.test(await other.innerText()) && !(await mailsSent(me)).length, "and 阿乙's row still says nothing: none of those went");
  // in English, on the narrowest phone
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await pa.getByRole("tab", { name: say("en", "settle") }).click();
  await row.click();
  await remind.waitFor();
  await pa.waitForFunction((want) => document.querySelector<HTMLInputElement>("dialog[open] .split-mail-one input")?.value === want, jia);
  ok((await remind.getByPlaceholder(say("en", "remindPhoneHint")).inputValue()) === "604 555 0123", "after the page is opened again: still kept, the email from the account");
  await remind.scrollIntoViewIfNeeded();
  await pa.screenshot({ path: join(out, "remind-en-320x568.png") });
  const fits = await pa.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll("dialog[open] .split-remind *")].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 0.5));
  ok(fits && (await remind.getAttribute("aria-label")) === say("en", "remindTitle", { who: "阿甲" }), "in English on a 320 phone: the reminder, the fields and the three buttons fit");
  // signed out: the email goes from the phone's own Mail, as it does with the ledger only on this phone
  await pa.keyboard.press("Escape");
  await closed(pa);
  await pa.evaluate(() => localStorage.removeItem("changle.session"));
  await pa.reload();
  await pa.getByRole("tab", { name: say("en", "settle") }).click();
  await row.click();
  await remind.waitFor();
  const outField = remind.getByPlaceholder(say("en", "remindEmailHint"));
  ok((await outField.inputValue()) === "" && solid(await remind.locator(".split-mail-one .split-note").innerText()) === solid(say("en", "mailHere", { who: "阿甲" })), "signed out: the account's email is gone from this phone with it, and the note says one typed now stays here");
  await outField.fill(jia3);
  const outHref = (await remind.getByRole("link", { name: say("en", "remindMail"), exact: true }).getAttribute("href")) ?? "";
  await outField.blur();
  ok(outHref.startsWith(`mailto:${jia3}?subject=`) && String(await pa.evaluate("localStorage.getItem('lazysusan.split.contacts.v1')")).includes(jia3), "and the email opens the phone's own Mail again, kept on this phone");
  await a.close();
}

// ---------- thanks: 大家的邮箱, and a mail to whoever paid ----------
/**
 * 大家的邮箱 (Steve, 2026-12-24: 我希望我可以填写每个人的email，并且系统会记录。这样以后我点了结清之后，他们也会收到email，说谢谢
 * 已收到之类的). The two minutes a thank-you waits are the server's: it is asked to send as of later (its test hook), and the
 * local server's stand-in mail door keeps what it was handed.
 */
async function thanking() {
  if (!local) {
    console.log("thanks: skipped (it starts ledgers, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const flat = (x: string) => x.replace(/\s+/g, " ").trim();
  await doorSays("open");
  await mailsSent();
  const a = await phone(390, 844, "zh");
  const pa = await open(a, true);
  const me = (await signedAs(pa))!;
  const tag = me.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(-8);
  const at = (name: string) => `${name}.${tag}@example.com`;
  const synced = () => pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => h.made && !h.waiting.length)`);
  const axe = async (where: string, page = pa) => {
    const found = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${where}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  };
  /** what the account has at the server; how its thank-yous in the ledger open stand there; and those due by `later` from now sent */
  const asMe = async (path: string, init: RequestInit = {}) => (await fetch(`${base}/split/api${path}`, { ...init, headers: { authorization: `Bearer ${sessionOf(me)}`, "content-type": "application/json" } })).json();
  const book = async () => (await asMe("/me/people")) as { people: { ledger: string; member: string; name: string; email: string }[]; on: boolean };
  const here = () => path(pa).split("/").pop()!;
  const stand = async () => Object.values(((await asMe(`/ledgers/${here()}/thank`)) as { thanks: Record<string, { state: string }> }).thanks).map((x) => x.state).sort().join();
  const until = async (what: () => Promise<string>, want: string) => {
    for (let i = 0; i < 100 && (await what()) !== want; i++) await nap(100);
    return what();
  };
  const twoMinutesOn = (later = 121_000) => serverTest("thanks", { account: me, at: Date.now() + later }) as Promise<{ due: number }>;
  const toastOf = async (page = pa) => flat(await page.locator(".ui-toast-message").innerText());

  await start(pa, "圣诞大餐", ["阿甲", "阿乙", "阿丙"]);
  await synced();
  await spend(pa, "120");
  await synced();
  await pa.getByRole("tab", { name: t("settle") }).click();
  const line = pa.locator("#split-settle .split-mails-row");
  await line.scrollIntoViewIfNeeded();
  ok(flat(await line.innerText()) === `${t("mails")} ${t("mailsNone")}` && ((await line.boundingBox())?.height ?? 0) >= 44, `under the list on 结清, a line for everyone's email (${flat(await line.innerText())})`);
  await nap(400);
  await pa.screenshot({ path: join(out, "thanks-row-zh-390x844.png") });

  // ----- everyone's, typed once -----
  await line.click();
  const sheet = pa.getByRole("dialog");
  await sheet.getByRole("heading", { name: t("mails") }).waitFor();
  const field = (name: string, lang: Lang = "zh") => sheet.getByLabel(say(lang, "mailOf", { who: name }), { exact: true });
  const flip = sheet.getByRole("button", { name: t("mailsOn") });
  ok((await sheet.locator(".split-mails-list input").count()) === 3 && (await flip.getAttribute("aria-pressed")) === "true", "it opens on everyone but you, and thanking them by itself is on");
  await nap(300);
  await pa.screenshot({ path: join(out, "thanks-sheet-zh-390x844.png") });
  await axe("大家的邮箱, empty");
  await field("阿甲").fill(` ${at("jia").toUpperCase()} `);
  await field("阿乙").fill(`阿乙 <${at("yi")}>`);
  await field("阿丙").fill("bing@");
  await sheet.getByRole("button", { name: t("mailsSave"), exact: true }).click();
  await sheet.getByText(t("mailWrong")).waitFor();
  const cursor = await field("阿丙").evaluate((el) => el === document.activeElement);
  ok(cursor && (await field("阿丙").getAttribute("aria-invalid")) === "true" && (await field("阿甲").inputValue()) === at("jia") && (await field("阿乙").inputValue()) === at("yi"), `one that isn't an email holds 记住 up, said under it, the cursor on it; the others are put right (${await field("阿甲").inputValue()}, ${await field("阿乙").inputValue()})`);
  await nap(300);
  await pa.screenshot({ path: join(out, "thanks-wrong-zh-390x844.png") });
  await axe("大家的邮箱, one wrong");
  await field("阿丙").fill("");
  await sheet.getByRole("button", { name: t("mailsLook") }).click();
  const letter = flat(await sheet.locator(".split-mails-look .split-remind-text").innerText());
  ok(letter.includes(say("zh", "thanksSubject", { ledger: "圣诞大餐" })) && letter.includes("$30.00"), `what the mail says, on a payment of this very ledger (${letter})`);
  await sheet.locator(".split-mails-look").scrollIntoViewIfNeeded();
  await nap(300);
  await pa.screenshot({ path: join(out, "thanks-letter-zh-390x844.png") });
  await sheet.getByRole("button", { name: t("mailsSave"), exact: true }).click();
  await closed(pa);
  ok((await toastOf()) === t("mailsKept") && flat(await line.innerText()) === `${t("mails")} ${say("zh", "mailsSome", { n: 2 })}`, `记住: said, and the line counts them (${flat(await line.innerText())})`);
  const kept = await book();
  ok(kept.on && kept.people.length === 2 && kept.people.every((p) => p.ledger === here()) && kept.people.map((p) => `${p.name} ${p.email}`).sort().join() === [`阿乙 ${at("yi")}`, `阿甲 ${at("jia")}`].sort().join(), "in the account, for them in this ledger");
  ok(!JSON.stringify((await onServer(pa, here(), (await keptBy(pa)).held[0].key)).ledger).includes(tag) && !String(await pa.evaluate("JSON.stringify(localStorage)")).includes(at("jia")), "not in the ledger, which others open; nor left on this phone");

  // ----- marked as received, by its ring; and taken back in time -----
  const ring = (name: string) => pa.locator(".split-due", { hasText: name }).locator(".split-due-ring");
  await ring("阿甲").click();
  await pa.locator(".ui-toast-message", { hasText: say("zh", "receivedThanks", { who: "阿甲" }) }).waitFor();
  await nap(300);
  await pa.screenshot({ path: join(out, "thanks-toast-zh-390x844.png") });
  ok((await until(stand, "waiting")) === "waiting", `marked: 「${await toastOf()}」, and the server has it waiting`);
  await pa.locator(".ui-toast").getByRole("button", { name: t("undo"), exact: true }).click();
  await synced();
  await twoMinutesOn();
  ok(!(await mailsSent(me)).length && (await stand()) === "", "撤销 within the two minutes: no mail goes");
  await ring("阿甲").click();
  await until(stand, "waiting");
  await synced();
  await twoMinutesOn();
  const [first, ...rest] = await mailsSent(me);
  ok(
    !rest.length && first?.to === at("jia") && first.by === me && first.lang === "zh" && first.subject === say("zh", "thanksSubject", { ledger: "圣诞大餐" }) && String(first.text).startsWith(`${say("zh", "thanksText", { who: "阿甲", ledger: "圣诞大餐", amount: "$30.00" })}\n${t("thanksSquare")}\n\n`) && first.link === undefined,
    `marked again, and left: 阿甲 gets one mail (${flat(String(first?.text))})`,
  );
  // back on the page, the row and the payment say so
  await pa.getByRole("tab", { name: t("expenses") }).click();
  await pa.getByRole("tab", { name: t("settle") }).click();
  const rowOf = (name: string) => pa.locator(".split-due", { hasText: name }).locator("button.split-row");
  await rowOf("阿甲").getByText(t("paidThanked")).waitFor();
  await rowOf("阿甲").click();
  await sheet.getByText(say("zh", "thanksSent", { who: "阿甲" })).waitFor();
  await nap(300);
  await pa.screenshot({ path: join(out, "thanks-sent-zh-390x844.png") });
  await axe("a payment, its thank-you gone");
  await sheet.getByRole("button", { name: t("undoPaid"), exact: true }).click();
  await closed(pa);
  ok((await toastOf()) === t("paidUndoneMailed"), `its row and its sheet say it was thanked for; taken back now, that it had gone (${await toastOf()})`);
  await pa.locator(".ui-toast").getByRole("button", { name: t("paidAfterAll"), exact: true }).click();
  await synced();

  // ----- someone with no email: by hand, from the payment -----
  await ring("阿丙").click();
  await pa.locator(".ui-toast-message", { hasText: t("paidMarked") }).waitFor();
  await synced();
  ok((await stand()) === "sent", `阿丙, with none: marked as ever (${await toastOf()}), and nobody is written to`);
  await rowOf("阿丙").click();
  const thank = sheet.getByRole("button", { name: say("zh", "thanksSend", { who: "阿丙" }), exact: true });
  await thank.waitFor();
  const shut = await thank.isDisabled();
  await nap(300);
  await pa.screenshot({ path: join(out, "thanks-byhand-zh-390x844.png") });
  await axe("a payment not thanked for");
  await field("阿丙").fill(at("bing"));
  await thank.click();
  await sheet.getByText(say("zh", "thanksSent", { who: "阿丙" })).waitFor();
  const byHand = await mailsSent(me);
  ok(shut && byHand.length === 1 && byHand[0].to === at("bing"), "its payment opened: their email, and the button that thanks them now; and it is kept for next time");
  await pa.keyboard.press("Escape");
  await closed(pa);
  ok((await book()).people.length === 3 && flat(await line.innerText()).endsWith(say("zh", "mailsSome", { n: 3 })), "all three are kept");

  // ----- the last one, from its sheet: the seal, with the mail said under it -----
  await rowOf("阿乙").click();
  await sheet.locator(".split-remind").waitFor();
  const hint = flat(await sheet.locator(".split-mail-one .split-note").innerText());
  ok((await field("阿乙").inputValue()) === at("yi") && solid(hint) === solid(say("zh", "mailThanks", { who: "阿乙" })), `a transfer still to come, opened: their email in sight, and what 收到了 does (${hint})`);
  await nap(300);
  await pa.screenshot({ path: join(out, "thanks-transfer-zh-390x844.png") });
  await axe("a transfer still to come");
  await marking(pa).click();
  await closed(pa);
  await pa.locator(".split-square").waitFor();
  const seal = flat(await pa.locator(".split-square").innerText());
  ok(seal.includes(say("zh", "receivedThanks", { who: "阿乙" })) && seal.includes(t("undoLast")), `the last one: the seal, and under it that 阿乙 is about to be thanked, with 撤销 (${seal})`);
  await nap(1200);
  await pa.evaluate(() => window.scrollTo(0, 0));
  await pa.screenshot({ path: join(out, "thanks-seal-zh-390x844.png") });
  await until(stand, "sent,sent,waiting");
  await synced();
  await twoMinutesOn();
  ok((await mailsSent(me)).map((m) => m.to).join() === at("yi"), "and 阿乙's goes");

  // ----- the next ledger: 阿甲 is known by the name; another 阿乙 isn't the same one -----
  await pa.goto(`${base}/split`);
  await button(pa, "start").waitFor();
  await start(pa, "跨年", ["阿甲", "阿乙", "小林"]);
  await synced();
  await spend(pa, "80");
  await synced();
  await pa.getByRole("tab", { name: t("settle") }).click();
  await pa.locator("#split-settle .split-mails-row", { hasText: say("zh", "mailsSome", { n: 2 }) }).waitFor();
  await line.click();
  await field("阿乙").waitFor();
  const lent = [await field("阿甲").inputValue(), await field("阿乙").inputValue(), await field("小林").inputValue()];
  ok(lent.join() === [at("jia"), at("yi"), ""].join() && (await sheet.getByText(say("zh", "mailFromName", { who: "阿甲" })).count()) === 1, `the next ledger knows them by name, and says where from (${lent.join(", ")})`);
  await field("阿乙").fill(at("another"));
  await nap(200);
  await pa.screenshot({ path: join(out, "thanks-next-zh-390x844.png") });
  // (put away with a swipe or its ✕, what was typed is kept all the same)
  await pa.keyboard.press("Escape");
  await closed(pa);
  await pa.locator(".ui-toast-message", { hasText: t("mailsKept") }).waitFor();
  const two = (await book()).people.filter((p) => p.name === "阿乙").map((p) => p.email);
  ok(two.join() === [at("another"), at("yi")].join(), `another 阿乙 here: each keeps their own (${two.join(", ")})`);
  await ring("阿甲").click();
  const lentToast = say("zh", "receivedThanksTo", { who: "阿甲", to: at("jia") });
  await pa.locator(".ui-toast-message", { hasText: lentToast }).waitFor();
  await nap(300);
  await pa.screenshot({ path: join(out, "thanks-lent-zh-390x844.png") });
  ok(true, `an address that is only by the name is said as it is marked, in time to stop it (${lentToast})`);

  // ----- no signal: kept on the phone, told when there is one -----
  await until(stand, "waiting");
  await a.setOffline(true);
  await ring("阿乙").click();
  await pa.locator(".ui-toast-message", { hasText: say("zh", "receivedThanks", { who: "阿乙" }) }).waitFor();
  await line.click();
  await field("小林").fill(at("lin"));
  await sheet.getByRole("button", { name: t("mailsSave"), exact: true }).click();
  await sheet.getByRole("alert").getByText(t("mailsAway")).waitFor();
  await nap(200);
  await pa.screenshot({ path: join(out, "thanks-away-zh-390x844.png") });
  ok(true, "no signal: 记住 says it isn't saved yet, and the sheet stays");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await a.setOffline(false);
  await pa.evaluate(() => window.dispatchEvent(new Event("online")));
  ok((await until(async () => (await book()).people.map((p) => p.email).includes(at("lin")) + "", "true")) === "true" && (await until(stand, "waiting,waiting")) === "waiting,waiting", "a signal again: the email and the payment both get there by themselves");
  await synced();
  await twoMinutesOn();
  ok((await mailsSent(me)).map((m) => m.to).sort().join() === [at("another"), at("jia")].sort().join(), "and each 阿乙 gets their own mail: this one goes to the one here");

  // ----- switched off -----
  await line.click();
  await flip.click();
  ok((await until(async () => String((await book()).on), "false")) === "false" && (await flip.getAttribute("aria-pressed")) === "false", "the switch: off at once, in the account");
  await pa.keyboard.press("Escape");
  await closed(pa);
  ok(flat(await line.innerText()) === `${t("mails")} ${say("zh", "mailsOff", { n: 3 })}`, `and the line says so (${flat(await line.innerText())})`);
  await rowOf("小林").click();
  await sheet.locator(".split-remind").waitFor();
  ok(flat(await sheet.locator(".split-mail-one .split-note").innerText()) === t("mailKept"), "a transfer then promises nothing");
  await marking(pa).click();
  await closed(pa);
  await synced();
  await nap(600);
  ok(flat(await pa.locator(".split-square").innerText()).includes(t("allSquareBody")) && !(await stand()).includes("waiting"), "money marked then: nobody is written to");

  // ----- from 成员, in English on the narrowest phone; and signed out -----
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const was = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...was, lang: "en" }));
  });
  await pa.reload();
  await openPeople(pa, "en");
  await sheet.locator(".split-mails-row").click();
  await pa.waitForFunction((title) => [...document.querySelectorAll("dialog[open] h2")].some((h) => h.textContent === title) && document.querySelectorAll("dialog[open]").length === 1, say("en", "mails"));
  await field("小林", "en").waitFor();
  await nap(300);
  await pa.screenshot({ path: join(out, "thanks-sheet-en-320x568.png") });
  const fits = () => pa.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll("dialog[open] *")].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 0.5));
  ok((await fits()) && (await field("小林", "en").inputValue()) === at("lin"), "from 成员 too, in English on a 320 phone: it fits, and has what was typed");
  await axe("in English");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await signTo(pa, null);
  await pa.locator(".split-standing").waitFor();
  await openPeople(pa, "en");
  await sheet.locator(".split-people").waitFor();
  ok((await sheet.locator(".split-mails-row").count()) === 0, "signed out: no line for it, and nothing of it left here");
  await a.close();
}

// ---------- everyone: 提醒还没转的人, all of them in one go ----------
/**
 * 提醒还没转的人 (Steve, 2026-12-24, 一键提醒所有还没转的人; RemindAll.tsx): a line under the list once there is more than one to
 * remind; their emails typed there or known already, one left out, the mail to look at, and one button that has the site
 * mail each of them their own part. What the local server's stand-in mail door was handed is read back.
 */
async function askingEveryone() {
  if (!local) {
    console.log("everyone: skipped (it starts ledgers, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const flat = (x: string) => x.replace(/\s+/g, " ").trim();
  await doorSays("open");
  await mailsSent();
  const a = await phone(390, 844, "zh");
  await a.grantPermissions(["clipboard-read", "clipboard-write"]);
  const pa = await open(a, true);
  const me = (await signedAs(pa))!;
  const signed = me.slice(me.indexOf("_") + 1);
  const tag = me.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(-8);
  const at = (name: string) => `${name}.${tag}@example.com`;
  const synced = (page = pa) => page.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => h.made && !h.waiting.length)`);
  const axe = async (where: string, page = pa) => {
    const found = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${where}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  };
  const line = (page = pa) => page.locator("#split-settle .split-all-row");
  const says = async (page = pa) => flat(await line(page).innerText());
  const sheet = pa.getByRole("dialog");
  const field = (name: string, lang: Lang = "zh") => sheet.getByLabel(say(lang, "mailOf", { who: name }), { exact: true });
  const flip = (name: string) => sheet.getByRole("button", { name: say("zh", "remindTitle", { who: name }), exact: true });
  const on = async (name: string) => ((await flip(name).count()) ? await flip(name).getAttribute("aria-pressed") : "gone");
  const lineOf = async (name: string) => flat(await sheet.locator(".split-all-list > li", { hasText: name }).innerText());
  const go = sheet.locator(".ui-sheet-footer .ui-button").first();
  const toast = async (text: string) => {
    await pa.locator(".ui-toast-message", { hasText: text }).waitFor();
    return flat(await pa.locator(".ui-toast-message").innerText());
  };
  const rowOf = (name: string) => pa.locator(".split-due", { hasText: name }).locator("button.split-row");
  const settle = async (page = pa) => {
    await page.getByRole("tab", { name: t("settle") }).click();
    await page.locator("svg.split-graph").waitFor();
    await nap(400);
  };

  await start(pa, "圣诞大餐", ["小美", "阿杰", "小林"]);
  await synced();
  await spend(pa, "120");
  await synced();
  await settle();
  await line().scrollIntoViewIfNeeded();
  ok((await says()) === `${say("zh", "askAll", { n: 3 })} ${t("askHow")}` && ((await line().boundingBox())?.height ?? 0) >= 44 && !flat(await pa.locator("#split-settle .split-rows").first().innerText()).includes(t("rowRemind")), `three owe you: one line for all of them under the list, and the list doesn't say it three times over (${await says()})`);
  await nap(300);
  await pa.screenshot({ path: join(out, "everyone-row-zh-390x844.png") });

  // ----- who, how much, and where to -----
  await line().click();
  await sheet.getByRole("heading", { name: t("askTitle") }).waitFor();
  await nap(300);
  ok((await sheet.locator(".split-all-list > li").count()) === 3 && (await go.isDisabled()) && flat(await go.innerText()) === t("askNone") && (await flip("小美").isDisabled()) && (await lineOf("小美")).includes("$30.00"), `everyone, with their amount; no email yet, and nothing to press (${await lineOf("小美")}; ${flat(await go.innerText())})`);
  await pa.screenshot({ path: join(out, "everyone-empty-zh-390x844.png") });
  await axe("提醒还没转的人, no emails yet");
  await field("小美").fill(at("mei"));
  await field("阿杰").fill(`阿杰 <${at("jie").toUpperCase()}>`);
  await field("小林").fill("lin@");
  await field("小林").blur();
  ok((await on("小美")) === "true" && (await on("阿杰")) === "true" && (await flip("小林").isDisabled()) && flat(await go.innerText()) === say("zh", "askSend", { n: 2 }), `an email typed switches theirs on by itself (${flat(await go.innerText())})`);
  await go.click();
  await nap(150);
  ok((await field("小林").evaluate((el) => el === document.activeElement)) && (await lineOf("小林")).includes(t("mailWrong")) && !(await mailsSent(me)).length, "one that isn't an email holds it up, the cursor on it, and nothing goes");
  await pa.screenshot({ path: join(out, "everyone-wrong-zh-390x844.png") });
  await field("小林").fill("");
  await flip("阿杰").click();
  ok(flat(await go.innerText()) === say("zh", "askSendOne", { who: "小美" }), `阿杰 switched off: left out (${flat(await go.innerText())})`);
  await flip("阿杰").click();
  await sheet.getByRole("button", { name: t("mailsLook") }).click();
  const letter = flat(await sheet.locator("#split-all-look .split-remind-text").innerText());
  const first = (who: string, amount = "$30.00", ledger = "圣诞大餐") => say("zh", "remindText", { who, ledger, amount });
  const by = say("zh", "remindMailBy", { from: signed });
  ok(solid(letter) === solid(`${say("zh", "remindSubject", { ledger: "圣诞大餐" })}${first("小美")}${by}`), `the mail to look at: 小美's, word for word (${letter})`);
  await nap(200);
  await pa.screenshot({ path: join(out, "everyone-letter-zh-390x844.png") });
  await axe("提醒还没转的人, filled in");
  await sheet.getByRole("button", { name: t("mailsLook") }).click();
  await go.click();
  await closed(pa);
  const told = await toast(say("zh", "askSent", { n: 2 }));
  const went = await mailsSent(me);
  ok(
    went.length === 2 && went.map((m) => m.to).join() === [at("mei"), at("jie")].join() && went.every((m, i) => m.by === me && m.text === `${first(["小美", "阿杰"][i])}\n\n${by}` && /\/split\/[A-Za-z0-9_-]{22}#v=/.test(String(m.link))),
    `one tap: each gets a mail of their own, with their own amount and a link to look at the ledger (${told}; ${went.map((m) => m.to).join(", ")})`,
  );
  await rowOf("小美").getByText("提醒过").waitFor();
  ok(flat(await rowOf("阿杰").innerText()).includes("提醒过") && !flat(await rowOf("小林").innerText()).includes("提醒过") && (await says()) === `${say("zh", "askAll", { n: 3 })} ${say("zh", "askSome", { n: 2, left: 1 })}`, `the list says who was reminded, and the line how many (${await says()})`);
  await nap(300);
  await pa.screenshot({ path: join(out, "everyone-sent-zh-390x844.png") });

  // ----- the ones reminded today wait; the server's day says no; the site's mails run out -----
  await line().click();
  await sheet.getByRole("heading", { name: t("askTitle") }).waitFor();
  ok((await on("小美")) === "false" && (await field("小美").inputValue()) === at("mei") && (await lineOf("小美")).includes("提醒过") && flat(await go.innerText()) === t("remindMail") && (await go.isDisabled()), "again the same day: their emails are known, and they are off until you switch one on");
  await field("小林").fill(at("lin"));
  await doorSays("full", 90 * 60_000);
  await go.click();
  await sheet.getByText(NONE_NOW).waitFor();
  ok(!(await mailsSent(me)).length && flat(await go.innerText()) === t("ok"), `the site's mails for today used up: said on their line, the sheet stays, and the button is the way out (${await lineOf("小林")})`);
  await nap(200);
  await pa.screenshot({ path: join(out, "everyone-today-zh-390x844.png") });
  await doorSays("open");
  await flip("小林").click();
  await flip("小美").click();
  await go.click();
  await sheet.getByText(say("zh", "remindSentTo", { to: at("lin") })).waitFor();
  ok((await mailsSent(me)).map((m) => m.to).join() === at("lin") && (await lineOf("小美")).includes(say("zh", "remindAgain", { who: "小美" })) && (await on("小林")) === "gone" && flat(await go.innerText()) === t("ok"), `one goes and one was reminded today already: each line says its own (${await lineOf("小美")})`);
  await nap(200);
  await pa.screenshot({ path: join(out, "everyone-some-zh-390x844.png") });
  await axe("some sent, some not");
  await go.click();
  await closed(pa);
  ok((await says()) === `${say("zh", "askAll", { n: 3 })} ${t("askDone")}`, `all three reminded today: the line says so (${await says()})`);

  // ----- the same, once, for the group chat -----
  await line().click();
  await sheet.getByRole("button", { name: t("askGroup") }).click();
  await pa.waitForFunction(() => document.querySelector("#split-all-group .split-remind-text")?.textContent?.includes("#v="), undefined, { timeout: 15_000 });
  await sheet.locator("#split-all-group").getByRole("button", { name: t("remindCopy") }).click();
  const chat = String(await pa.evaluate("navigator.clipboard.readText()"));
  const step = (from: string) => say("zh", "planLine", { from, to: "我", amount: "$30.00" });
  ok(chat.split("\n").slice(0, 5).join("\n") === [say("zh", "groupAsk", { ledger: "圣诞大餐", n: 3 }), step("小美"), step("阿杰"), step("小林"), t("groupAskEnd")].join("\n") && /#v=[A-Za-z0-9_-]+$/.test(chat), `for the group: who still has to transfer what, and the link (${flat(chat)})`);
  await sheet.locator("#split-all-group").scrollIntoViewIfNeeded();
  await nap(200);
  await pa.screenshot({ path: join(out, "everyone-group-zh-390x844.png") });
  await pa.keyboard.press("Escape");
  await closed(pa);
  // (one of them pays: two left; both do: one, reminded from their own transfer)
  const ring = (name: string) => pa.locator(".split-due", { hasText: name }).locator(".split-due-ring");
  await ring("小美").click();
  await pa.waitForFunction((want) => document.querySelector("#split-settle .split-all-row strong")?.textContent === want, say("zh", "askAll", { n: 2 }));
  await ring("阿杰").click();
  await line().waitFor({ state: "detached" });
  ok(true, "two have paid: with one left there is no line for all, their own transfer has it");

  // ----- somebody else's money: whoever started the ledger reminds for it, and nobody else does -----
  await pa.goto(`${base}/split`);
  await button(pa, "start").waitFor();
  await start(pa, "滑雪", ["小美", "阿杰", "小林"]);
  await synced();
  const h = (await keptBy(pa)).held.find((x) => x.server.name === "滑雪")!;
  const ids = Object.fromEntries(h.server.members.map((m) => [m.name, m.id]));
  const push = async (...changes: unknown[]) => {
    const r = await fetch(`${base}/split/api/ledgers/${h.server.id}/changes`, { method: "POST", headers: { "content-type": "application/json", "x-split-key": h.key }, body: JSON.stringify({ changes: changes.map((change) => ({ id: `c-${randomBytes(12).toString("hex")}`, at: Date.now(), change })) }) });
    if (!r.ok) throw new Error(`changes: ${r.status}`);
  };
  const spent = (id: string, payer: string, amount: number, among: string[]) => ({ do: "expense", expense: { kind: "expense", id, at: Date.now(), payer: ids[payer], amount, note: "缆车票", split: { how: "equal", among: among.map((n) => ids[n]) }, rot: 0 } });
  // 小美 paid for everyone; I paid a little for 小林: 小林 has 小美 and nobody else to pay, 阿杰 too, and I have her as well
  await push(spent("x1", "小美", 40_000, ["我", "小美", "阿杰", "小林"]), { do: "pay", member: ids["小美"], pay: "604 555 0123" });
  await settle();
  await line().waitFor();
  ok((await says()).startsWith(say("zh", "askAll", { n: 2 })), `nothing of it is yours, and you owe too: the two others are still yours to remind, as whoever started it (${await says()})`);
  await line().click();
  await sheet.getByRole("heading", { name: t("askTitle") }).waitFor();
  const lent = [await field("阿杰").inputValue(), await field("小林").inputValue()];
  ok(lent.join() === [at("jie"), at("lin")].join() && (await lineOf("阿杰")).includes(say("zh", "askPart", { to: "小美" })) && (await lineOf("阿杰")).includes(say("zh", "mailFromName", { who: "阿杰" })) && (await on("阿杰")) === "true", `whom it is for is on their line, and an email from another ledger says so (${await lineOf("阿杰")})`);
  await nap(300);
  await pa.screenshot({ path: join(out, "everyone-others-zh-390x844.png") });
  await axe("money for somebody else");
  // no signal: it says so, and nothing is lost
  await a.setOffline(true);
  await go.click();
  await sheet.getByText(t("askAway")).waitFor({ timeout: 20_000 });
  await nap(200);
  await pa.screenshot({ path: join(out, "everyone-away-zh-390x844.png") });
  ok(!(await mailsSent(me)).length && flat(await go.innerText()) === say("zh", "askSend", { n: 2 }), "no signal: said, the sheet stays, and nothing went");
  await a.setOffline(false);
  await pa.evaluate(() => window.dispatchEvent(new Event("online")));
  await nap(600);
  await go.click();
  await closed(pa);
  const theirs = await mailsSent(me);
  ok(theirs.length === 2 && theirs[0].text === `${say("zh", "remindTextFor", { who: "阿杰", ledger: "滑雪", amount: "$100.00", to: "小美" })}\n${say("zh", "planPay", { who: "小美", pay: "604 555 0123" })}\n\n${by}`, `the mail says who it is for and how she takes it (${flat(String(theirs[0]?.text))})`);
  ok(flat(await pa.locator(".split-due", { hasText: "阿杰" }).innerText()).includes("提醒过"), "and the list says they were reminded");
  // through one person who isn't me: they pass mine on once everyone has paid them, so nobody chases them before
  await push(spent("x2", "我", 60_000, ["我", "小美", "阿杰", "小林"]), { do: "hub", member: ids["小美"] });
  await pa.waitForFunction((want) => document.querySelector(".split-hub-line")?.textContent?.includes(want), "小美");
  await nap(400);
  const through = (await planOf(pa)).join(" | ");
  ok(through.includes("小美 给 你") && (await says()).startsWith(say("zh", "askAll", { n: 2 })), `everything through 小美: the two who have to pay her, not her (${through}; ${await says()})`);
  await push({ do: "hub", member: null });
  await pa.waitForFunction(() => !document.querySelector(".split-hub-line"));

  // 小美's phone: only those who owe her, whoever started it
  const b = await phone(390, 844, "zh");
  await signIn(b);
  const pb = await b.newPage();
  watch(pb, true);
  await pb.goto(`${base}/split/${h.server.id}#k=${h.key}`);
  await pb.locator(".split-who").getByRole("button", { name: re("小美") }).click();
  await pb.locator(".split-standing").waitFor();
  await settle(pb);
  const plan = await planOf(pb);
  const hers = plan.filter((x) => x.includes("给 你")).length;
  ok(hers < plan.length && (hers > 1 ? (await says(pb)).startsWith(say("zh", "askAll", { n: hers })) : (await line(pb).count()) === 0), `on 小美's phone, only who owes her (${plan.join(" | ")}; ${(await line(pb).count()) ? await says(pb) : "no line"})`);
  await b.close();

  // ----- nobody signed in: the words for the group, and the way to have the site mail them -----
  await signTo(pa, null);
  await pa.locator(".split-standing").waitFor();
  await settle();
  ok((await says()).endsWith(t("askGroup")), `signed out: for the group chat (${await says()})`);
  await line().click();
  await sheet.getByRole("heading", { name: t("askTitle") }).waitFor();
  await nap(400);
  ok((await sheet.locator("input").count()) === 0 && (await sheet.getByRole("button", { name: t("remindCopy") }).count()) === 1 && (await sheet.getByRole("button", { name: t("signIn"), exact: true }).count()) === 1, "signed out: the words to send, and signing in to have each of them mailed");
  await pa.screenshot({ path: join(out, "everyone-out-zh-390x844.png") });
  await axe("signed out");
  await pa.keyboard.press("Escape");
  await closed(pa);

  // ----- in English on the narrowest phone -----
  await signTo(pa, me);
  // (the page writes down its settings as it starts: what is set before that is written over)
  await pa.locator(".split-standing").waitFor();
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const was = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...was, lang: "en" }));
  });
  await pa.reload();
  await pa.locator(".split-standing").waitFor();
  await pa.getByRole("tab", { name: say("en", "settle") }).click();
  await line().waitFor();
  await line().scrollIntoViewIfNeeded();
  await nap(300);
  await pa.screenshot({ path: join(out, "everyone-row-en-320x568.png") });
  await line().click();
  await field("小林", "en").waitFor();
  await nap(300);
  await pa.screenshot({ path: join(out, "everyone-sheet-en-320x568.png") });
  const fits = () => pa.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll("dialog[open] *")].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 0.5));
  ok(await fits(), "in English on a 320 phone it fits");
  await axe("in English");
  await a.close();
}

// ---------- auto: 过几天没转，自动提醒一次 ----------
/**
 * 过几天没转，自动提醒一次 (Steve, 2026-12-24; AutoRemind.tsx): off until it is switched on, on a line of its own; the day it
 * comes to and whom it goes to; the account told by mail the day before, whoever is ticked by then left alone, and everybody
 * else mailed once. The days go by on the server alone: it is asked to look at the ledgers as of eleven in the morning in
 * B.C. so many days from now (POST /test/thanks), and what its stand-in mail door was handed is read back.
 */
async function remindingItself() {
  if (!local) {
    console.log("auto: skipped (it starts ledgers, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const flat = (x: string) => x.replace(/\s+/g, " ").trim();
  await doorSays("open");
  await mailsSent();
  // (on B.C.'s time, whatever this machine's is)
  const a = await phone(390, 844, "zh", "reduce", undefined, undefined, "Etc/GMT+7");
  await a.grantPermissions(["clipboard-read", "clipboard-write"]);
  const pa = await open(a, true);
  const me = (await signedAs(pa))!;
  const signed = me.slice(me.indexOf("_") + 1);
  const tag = me.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(-8);
  const at = (name: string) => `${name}.${tag}@example.com`;
  const today = bcDay(Date.now());
  /** `on`: read on that day (days from now): one in another year than that says so */
  const day = (n: number, weekday = false, lang: Lang = "zh", on = 0) => dayCounted(today + n, Date.now() + on * 86_400_000, lang, weekday);
  /** The server's look, as of eleven (and a minute) so many days from now; and the mails it then sent for this account (a thank-you to somebody ticked meanwhile goes as well, and isn't this check's). */
  const elevenOn = async (n: number) => {
    await serverTest("thanks", { account: me, at: autoTime(today + n) + 60_000 });
    return ((await mailsSent(me)) as { to: string; subject: string; text: string; link?: string; lang: string }[]).filter((m) => m.subject !== say("zh", "thanksSubject", { ledger: "圣诞大餐" }));
  };
  const synced = (page = pa) => page.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => h.made && !h.waiting.length)`);
  const axe = async (where: string, page = pa) => {
    const found = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${where}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  };
  const shot = async (name: string, page = pa) => {
    await nap(300);
    await page.screenshot({ path: join(out, `auto-${name}.png`) });
  };
  const line = (page = pa) => page.locator("#split-settle .split-auto-row");
  const says = async (page = pa) => flat(await line(page).innerText());
  /** The line, once it says this. */
  const until = async (want: string, page = pa) => {
    const end = Date.now() + 10_000;
    while (((await line(page).count()) ? await says(page) : "") !== want && Date.now() < end) await nap(100);
    return (await line(page).count()) ? says(page) : "no line";
  };
  const sheet = pa.getByRole("dialog");
  const field = (name: string, lang: Lang = "zh") => sheet.getByLabel(say(lang, "mailOf", { who: name }), { exact: true });
  const flip = (name: string) => sheet.getByRole("button", { name: say("zh", "remindTitle", { who: name }), exact: true });
  const on = async (name: string) => ((await flip(name).count()) ? await flip(name).getAttribute("aria-pressed") : "gone");
  const lineOf = async (name: string) => flat(await sheet.locator(".split-all-list > li", { hasText: name }).innerText());
  const goes = async () => ((await sheet.locator(".split-auto-day[aria-live]").count()) ? flat(await sheet.locator(".split-auto-day[aria-live]").innerText()) : "");
  const goesOn = (d: string) => say("zh", "autoGoes", { day: d, hour: t("autoHour") });
  const press = (w: Word) => sheet.getByRole("button", { name: t(w), exact: true }).click();
  const isOff = (w: Word) => sheet.getByRole("button", { name: t(w), exact: true }).isDisabled();
  const openSheet = async () => {
    await line().click();
    await sheet.getByRole("heading", { name: t("autoRow") }).waitFor();
    await nap(300);
  };
  const toast = async (text: string) => {
    await pa.locator(".ui-toast-message", { hasText: text }).waitFor();
    return flat(await pa.locator(".ui-toast-message").innerText());
  };
  const settle = async (page = pa) => {
    await page.getByRole("tab", { name: t("settle") }).click();
    await page.locator("svg.split-graph").waitFor();
    await nap(400);
  };
  const again = async () => {
    await pa.reload();
    await pa.locator(".split-standing").waitFor();
    await settle();
  };
  const here = () => path(pa).split("/").pop()!;
  type Has = { days: number | null; skip: string[]; marks: Record<string, Record<string, number>> };
  const kept = async (id = here()) => (await pa.evaluate(`fetch("/split/api/ledgers/${id}/auto", { headers: { authorization: "Bearer " + localStorage.getItem(${JSON.stringify(SESSION)}) } }).then((r) => r.json())`)) as Has;

  // ----- off, on a line of its own; opened, what it would do in this very ledger -----
  await start(pa, "圣诞大餐", ["小美", "阿杰", "小林"]);
  await synced();
  await spend(pa, "120");
  await synced();
  await settle();
  const off = `${t("autoRow")} ${t("autoRowOff")} ${t("lateOff")}`;
  const boxes = [await pa.locator("#split-settle .split-all-row").boundingBox(), await line().boundingBox()];
  ok((await until(off)) === off && (boxes[1]?.height ?? 0) >= 44 && Math.abs(boxes[1]!.y - (boxes[0]!.y + boxes[0]!.height) - 1) < 0.6, `off to begin with, a line of its own joined to 提醒还没转的人 (${await says()})`);
  await line().scrollIntoViewIfNeeded();
  await shot("row-off-zh-390x844");
  await openSheet();
  const days = async () => flat(await sheet.locator(".split-late-set output").innerText());
  ok((await days()) === "3 天" && (await goes()) === goesOn(day(3, true)) && (await sheet.locator(".split-all-list > li").count()) === 3 && (await on("小美")) === "false" && !(await isOff("lateTurnOn")) && flat(await sheet.innerText()).includes(t("autoTold")), `opened: three days, and the day that is; nobody's email yet (${await goes()})`);
  await shot("empty-zh-390x844");
  await axe("no emails yet");
  await press("lateMore");
  const four = await goes();
  for (let i = 0; i < 3; i++) await press("lateFewer");
  ok(four === goesOn(day(4, true)) && (await days()) === "1 天" && (await isOff("lateFewer")) && (await goes()) === goesOn(t("autoTomorrow")) && flat(await sheet.innerText()).includes(t("autoToldSoon")), `a day more, a day later; one day is tomorrow, and then there is no mail before it: whoever has paid is to be ticked now (${four}; ${await goes()})`);
  await press("lateMore");
  await press("lateMore");
  await field("小美").fill(at("mei"));
  await field("阿杰").fill(`阿杰 <${at("jie").toUpperCase()}>`);
  await field("阿杰").blur();
  ok((await on("小美")) === "true" && (await on("阿杰")) === "true" && (await flip("小林").isDisabled()), "an email typed switches theirs on by itself");
  await press("mailsLook");
  const letter = await sheet.locator("#split-auto-look .split-remind-text").innerText();
  const by = (n: number) => `${say("zh", "autoMailBy", { from: signed, days: say("zh", "lateDaysMany", { n }) })}\n${say("zh", "autoMailPaid", { from: signed })}`;
  const asks = (who: string, amount = "$30.00", ledger = "圣诞大餐") => say("zh", "remindText", { who, ledger, amount });
  ok(solid(letter) === solid(`${say("zh", "remindSubject", { ledger: "圣诞大餐" })}${asks("小美")}${by(3)}`), `the mail to look at: 小美's, as it will read on the day (${flat(letter)})`);
  await sheet.locator("#split-auto-look").scrollIntoViewIfNeeded();
  await shot("letter-zh-390x844");
  await axe("filled in, the mail open");
  await press("lateTurnOn");
  await closed(pa);
  const said = await toast(say("zh", "autoIsOn", { day: day(3), hour: t("autoHour") }));
  const isOn = `${say("zh", "autoOnDay", { day: day(3) })} ${say("zh", "autoOnWho", { hour: t("autoHour"), who: "小美、阿杰" })} ${say("zh", "autoOnBare", { who: "小林" })}`;
  ok((await until(isOn)) === isOn, `on: said, and the line says when, to whom, and who has no email (${said}; ${await says()})`);
  await shot("row-on-zh-390x844");
  await axe("结清 with it on");
  const has = await kept();
  ok(has.days === 3 && !has.skip.length && !Object.keys(has.marks).length && !(await mailsSent(me)).length, "the server has it, and nothing has gone to anybody");

  // ----- the days go by -----
  const id = here();
  const early = await elevenOn(1);
  const [told, ...others] = await elevenOn(2);
  ok(
    !early.length && !others.length && told?.to === "self" && told.subject === say("zh", "autoTellSubject", { ledger: "圣诞大餐" }) && told.text.includes(`（${day(3, true, "zh", 2)}）`) && told.text.includes(`\n${say("zh", "autoTellAt", { line: "小美 $30.00", email: at("mei") })}\n${say("zh", "autoTellAt", { line: "阿杰 $30.00", email: at("jie") })}\n${say("zh", "autoTellBare", { line: "小林 $30.00" })}\n`) && told.link === `https://changle.ca/split/${here()}#settle`,
    `the day before, a mail to the account itself: who, how much, where to, and who has no email (${flat(String(told?.text))})`,
  );
  await pa.goto("about:blank");
  await pa.goto(`${base}/split/${id}#settle`);
  await pa.locator("#split-settle svg.split-graph").waitFor();
  // (asked of the page itself: Safari's engine tells of an address changed in place a little late)
  const address = () => pa.evaluate(() => window.location.pathname + window.location.search + window.location.hash);
  for (const end = Date.now() + 3_000; (await address()) !== `/split/${id}` && Date.now() < end; ) await nap(100);
  ok((await pa.getByRole("tab", { name: t("settle") }).getAttribute("aria-selected")) === "true" && (await address()) === `/split/${id}`, `its button opens the ledger on 结清, and the address is the ledger's again (${await address()})`);
  const ring = (name: string) => pa.locator(".split-due", { hasText: name }).locator(".split-due-ring");
  await ring("小美").click();
  await synced();
  const went = await elevenOn(3);
  ok(went.length === 1 && went[0].to === at("jie") && went[0].text === `${asks("阿杰")}\n\n${by(3)}` && /\/split\/[A-Za-z0-9_-]{22}#v=/.test(String(went[0].link)), `小美 was ticked in time: only 阿杰 gets one, saying it went by itself (${went.map((m) => m.to).join(", ")}: ${flat(String(went[0]?.text))})`);
  await again();
  const bare = `${t("autoRow")} ${say("zh", "autoOnBare", { who: "小林" })}`;
  ok((await until(bare)) === bare && flat(await pa.locator(".split-due", { hasText: "阿杰" }).innerText()).includes("提醒过"), `the list says 阿杰 was reminded, from any phone of yours; and 小林 still has no email (${await says()})`);
  await openSheet();
  const heads = (await sheet.locator(".split-auto-day").allInnerTexts()).map(flat);
  const lists = await Promise.all((await sheet.locator(".split-all-list").all()).map(async (l) => (await l.locator("li input").all()).length));
  ok((await lineOf("阿杰")).includes(say("zh", "autoSent", { day: day(3) })) && (await on("阿杰")) === "gone" && (await isOff("lateSave")) && heads.at(-1) === t("autoGone") && lists.join() === "1,1", `阿杰 has had his: under the rest, said on his line, with nothing to switch (${heads.join(" | ")}; ${await lineOf("阿杰")})`);
  await shot("gone-zh-390x844");
  await axe("one gone, one without an email");
  await field("小林").fill(at("lin"));
  await field("小林").blur();
  ok(!(await isOff("lateSave")), "an email for 小林: there is something to save");
  await press("lateSave");
  await closed(pa);
  const next = `${say("zh", "autoOnDay", { day: day(3) })} ${say("zh", "autoOnWho", { hour: t("autoHour"), who: "小林" })}`;
  ok((await until(next)) === next, `and theirs is the next to go (${await says()})`);
  const late = await elevenOn(4);
  const more = [...(await elevenOn(5)), ...(await elevenOn(9))];
  await again();
  const allGone = `${t("autoGone")} ${say("zh", "autoGoneWho", { day: day(4), who: "小林" })}`;
  ok(late.map((m) => m.to).join() === at("lin") && late[0].text.includes(say("zh", "lateDaysMany", { n: 4 })) && !more.length && (await until(allGone)) === allGone, `小林 the day after, and nobody twice (${await says()})`);

  // ----- an old bill: tomorrow; one left out, one reminded by hand meanwhile, an address that is no good -----
  await pa.goto(`${base}/split`);
  await button(pa, "start").waitFor();
  await start(pa, "滑雪", ["小美", "阿杰", "小林"]);
  await synced();
  const h = (await keptBy(pa)).held.find((x) => x.server.name === "滑雪")!;
  const ids = Object.fromEntries(h.server.members.map((m) => [m.name, m.id]));
  const ago = Date.now() - 5 * 86_400_000;
  const pushed = await fetch(`${base}/split/api/ledgers/${h.server.id}/changes`, { method: "POST", headers: { "content-type": "application/json", "x-split-key": h.key }, body: JSON.stringify({ changes: [{ id: `c-${randomBytes(12).toString("hex")}`, at: ago, change: { do: "expense", expense: { kind: "expense", id: "x1", at: ago, payer: ids["我"], amount: 40_000, note: "缆车票", split: { how: "equal", among: Object.values(ids) }, rot: 0 } } }] }) });
  ok(pushed.ok, "(a ledger whose last expense is five days old)");
  await pa.locator(".split-standing", { hasText: "$300.00" }).waitFor();
  await settle();
  await until(off);
  await openSheet();
  ok((await goes()) === goesOn(t("autoTomorrow")) && (await lineOf("小美")).includes(say("zh", "mailFromName", { who: "小美" })) && flat(await sheet.innerText()).includes(t("autoToldSoon")), `long due: tomorrow, not at once, and their emails are known from the other ledger (${await goes()})`);
  await flip("阿杰").click();
  await shot("tomorrow-zh-390x844");
  await press("lateTurnOn");
  await closed(pa);
  const both = (who: string) => `${say("zh", "autoOnDay", { day: t("autoTomorrow") })} ${say("zh", "autoOnWho", { hour: t("autoHour"), who })}`;
  ok((await until(both("小美、小林"))) === both("小美、小林") && (await kept()).skip.join() === ids["阿杰"], `阿杰 is left out (${await says()})`);
  await pa.locator(".split-due", { hasText: "小美" }).locator("button.split-row").click();
  await sheet.getByRole("button", { name: t("remindMail"), exact: true }).click();
  await sheet.getByText(say("zh", "remindSentTo", { to: at("mei") })).waitFor();
  await pa.keyboard.press("Escape");
  await closed(pa);
  await mailsSent(me);
  ok((await until(both("小林"))) === both("小林"), `小美 reminded by hand just now: not tomorrow as well (${await says()})`);
  await openSheet();
  ok((await lineOf("小美")).includes("提醒过") && (await lineOf("小美")).includes(`${day(3)}再发`) && (await on("小美")) === "true" && (await on("阿杰")) === "false", `hers is three days from now, and her line says why (${await lineOf("小美")})`);
  await shot("by-hand-zh-390x844");
  await axe("one later than the rest");
  await flip("阿杰").click();
  await field("阿杰").fill("jie@refused.example");
  await press("lateSave");
  await closed(pa);
  await until(both("阿杰、小林"));
  const some = await elevenOn(1);
  await again();
  const refused = `${say("zh", "autoOnDay", { day: day(3) })} ${say("zh", "autoOnWho", { hour: t("autoHour"), who: "小美" })} ${say("zh", "autoNo", { who: "阿杰" })}`;
  ok(some.map((m) => m.to).join() === at("lin") && (await until(refused)) === refused, `阿杰's address is no good: the line says so (${await says()})`);
  await openSheet();
  ok((await lineOf("阿杰")).includes(say("zh", "autoSentNo", { day: t("autoTomorrow") })), `and so does his (${await lineOf("阿杰")})`);
  await shot("refused-zh-390x844");
  await field("阿杰").fill(at("jie"));
  await field("阿杰").blur();
  ok(!(await lineOf("阿杰")).includes(say("zh", "autoSentNo", { day: t("autoTomorrow") })) && (await on("阿杰")) === "true" && !(await isOff("lateSave")), "another one typed: his is to go again");
  await press("lateSave");
  await closed(pa);
  ok((await elevenOn(2)).map((m) => m.to).sort().join() === [at("jie"), "self"].sort().join(), "and it does, at the next look (and the account is told of 小美, the day before hers)");

  // ----- changed, and off -----
  await again();
  await openSheet();
  await press("lateMore");
  await press("lateMore");
  const five = await goes();
  await press("lateSave");
  await closed(pa);
  ok(five === goesOn(day(5, true)) && (await kept()).days === 5, `five days instead: 小美's goes two days later (${five})`);
  await openSheet();
  await press("lateTurnOff");
  await closed(pa);
  await toast(t("autoIsOff"));
  ok((await until(off)) === off && (await kept()).days === null && !(await elevenOn(5)).length && !(await elevenOn(6)).length, `off: nothing more goes (${await says()})`);

  // ----- no signal -----
  await openSheet();
  await a.setOffline(true);
  await press("lateTurnOn");
  await sheet.locator(".split-note.is-off", { hasText: t("autoNot") }).waitFor({ timeout: 20_000 });
  await shot("away-zh-390x844");
  await a.setOffline(false);
  await pa.evaluate(() => window.dispatchEvent(new Event("online")));
  await nap(800);
  ok((await kept()).days === null, "no signal: said, the sheet stays, and nothing has changed");
  await press("lateTurnOn");
  await closed(pa);
  ok((await kept()).days === 3, "back again: on");

  // ----- on a phone in China: whose eleven o'clock it is -----
  const c = await phone(390, 844, "zh", "reduce", undefined, undefined, "Asia/Shanghai");
  await signIn(c, me);
  const pc = await c.newPage();
  watch(pc);
  await pc.goto(`${base}/split/${here()}`);
  await pc.locator(".split-standing").waitFor();
  await settle(pc);
  await line(pc).locator("strong", { hasText: /月/ }).waitFor();
  ok((await says(pc)).includes(t("autoHourBc")) && !(await says(pc)).includes(t("autoTomorrow")), `your other phone, in China: the same, with the date and that it is Vancouver's hour (${await says(pc)})`);
  await shot("row-china-zh-390x844", pc);
  await c.close();
  // (and on a small phone with its keyboard up for the last of them: what is at the foot steps aside, and the field is in sight over it)
  const k = await phone(390, 664, "zh", "reduce", undefined, WEBKIT ? undefined : devices["Pixel 7"].userAgent, "Etc/GMT+7");
  await signIn(k, me);
  const pk = await k.newPage();
  watch(pk);
  await pk.goto(`${base}/split/${here()}`);
  await pk.locator(".split-standing").waitFor();
  await settle(pk);
  await line(pk).click();
  const lin = pk.getByRole("dialog").getByLabel(say("zh", "mailOf", { who: "小林" }), { exact: true });
  await lin.waitFor();
  await nap(400);
  await lin.focus();
  await pk.evaluate(() => {
    const vv = window.visualViewport!;
    Object.defineProperty(vv, "height", { configurable: true, value: document.documentElement.clientHeight - 300 });
    vv.dispatchEvent(new Event("resize"));
  });
  await nap(800);
  const over = await pk.evaluate(() => {
    const [box, body] = [document.activeElement!.closest("label")!.getBoundingClientRect(), document.querySelector("dialog[open] .ui-sheet-body")!.getBoundingClientRect()];
    const vv = window.visualViewport!;
    return { ok: box.top >= body.top - 0.5 && box.bottom <= Math.min(body.bottom, vv.offsetTop + vv.height) + 0.5, at: `${Math.round(box.top)}–${Math.round(box.bottom)} of ${Math.round(vv.height)}` };
  });
  ok(over.ok && (await pk.locator("dialog[open] .ui-sheet-footer").count()) === 0, `a small phone's keyboard up: the field is in sight over it, and the buttons step aside (${over.at})`);
  await shot("keyboard-zh-390x664", pk);
  await k.close();

  // ----- who doesn't have it: 小美 with nobody owing her, a 查看链接, a locked ledger, nobody signed in -----
  const b = await phone(390, 844, "zh");
  await signIn(b);
  const pb = await b.newPage();
  watch(pb, true);
  await pb.goto(`${base}/split/${h.server.id}#k=${h.key}`);
  await pb.locator(".split-who").getByRole("button", { name: re("小美") }).click();
  await pb.locator(".split-standing").waitFor();
  await settle(pb);
  await nap(500);
  ok((await line(pb).count()) === 0, "on 小美's phone there is nobody to remind, and no line for it");
  await b.close();
  await signTo(pa, null);
  await pa.locator(".split-standing").waitFor();
  await settle();
  ok((await line().count()) === 0, "signed out: no line, the site has nobody to send for");

  // ----- in English on the narrowest phone -----
  await signTo(pa, me);
  // (the page writes down its settings as it starts: what is set before that is written over)
  await pa.locator(".split-standing").waitFor();
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const was = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...was, lang: "en" }));
  });
  await pa.reload();
  await pa.locator(".split-standing").waitFor();
  await pa.getByRole("tab", { name: say("en", "settle") }).click();
  await line().waitFor();
  await line().scrollIntoViewIfNeeded();
  await shot("row-en-320x568");
  await line().click();
  await field("小林", "en").waitFor();
  await shot("sheet-en-320x568");
  const fits = () => pa.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll("dialog[open] *")].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 0.5));
  ok(await fits(), "in English on a 320 phone it fits");
  await axe("in English");
  await pa.keyboard.press("Escape");
  await closed(pa);
  // (this page can be a few minutes newer than the server: one that doesn't know of it yet has no line for it)
  await pa.route("**/split/api/ledgers/*/auto", (r) => r.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "notfound" }) }));
  await pa.reload();
  await pa.getByRole("tab", { name: say("en", "settle") }).click();
  await pa.locator("#split-settle .split-all-row").waitFor();
  await line().waitFor({ state: "detached" });
  await pa.unroute("**/split/api/ledgers/*/auto");
  await pa.reload();
  await pa.getByRole("tab", { name: say("en", "settle") }).click();
  await line().waitFor();
  ok(true, "a server from before there was this: no line, until it is there");
  // locked: nothing goes while it is, and there is no line for it
  const lock = await fetch(`${base}/split/api/ledgers/${h.server.id}/lock`, { method: "POST", headers: { "content-type": "application/json", "x-split-owner": h.owner! }, body: JSON.stringify({ locked: true }) });
  await line().waitFor({ state: "detached" });
  ok(lock.ok && !(await elevenOn(1)).length && !(await elevenOn(2)).length, "locked: no line, and nothing goes");
  await a.close();
}

// ---------- ownmail: 朋友自己留的邮箱 ----------
/**
 * 朋友自己留的邮箱 (Steve, 2026-12-24; OwnMail.tsx): a friend who comes in by the link is asked once, over the ledger they are
 * already in, for an email of their own. It goes to whoever started the ledger, and to nobody else; 先不用 is for good; the
 * line for it stays; once is enough for the same person's next ledger, and a name proves nothing; and it goes along when
 * they say they are somebody else in the ledger after all.
 */
async function leavingMail() {
  if (!local) {
    console.log("ownmail: skipped (it starts ledgers, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const flat = (x: string) => x.replace(/\s+/g, " ").trim();
  await doorSays("open");
  const a = await phone(390, 844, "zh");
  const pa = await open(a, true);
  const me = (await signedAs(pa))!;
  const from = me.slice(me.indexOf("_") + 1);
  const tag = me.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(-8);
  const at = (name: string) => `${name}.${tag}@example.com`;
  const synced = (page: Page) => page.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => h.made && !h.waiting.length)`);
  type Kept = { ledger: string; member: string; name: string; email: string; self?: true };
  const asMe = async (path: string, who = me, init: RequestInit = {}) => (await fetch(`${base}/split/api${path}`, { ...init, headers: { authorization: `Bearer ${sessionOf(who)}`, "content-type": "application/json" } })).json();
  const book = async (who = me) => ((await asMe("/me/people", who)) as { people: Kept[] }).people;
  /** an account's emails for people of a ledger, by name (or of all its ledgers) */
  const inBook = async (link?: string, who = me) => (await book(who)).filter((p) => p.email && (!link || p.ledger === idOf(link))).map((p) => `${p.name} ${p.email.split(".")[0]}${p.self ? "" : "*"}`).sort().join(", ");
  const until = async (what: () => Promise<string>, want: string) => {
    for (let i = 0; i < 80 && (await what()) !== want; i++) await nap(100);
    return what();
  };
  const idOf = (link: string) => link.split("/split/")[1].split("?")[0];
  const axe = async (where: string, page: Page) => {
    const found = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${where}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  };
  /** A phone starts one with these people, and pays for something for them all; its link. */
  const starts = async (name: string, people: string[], page = pa, pays = true) => {
    await page.goto(`${base}/split`);
    await button(page, "start").waitFor();
    await start(page, name, people);
    await synced(page);
    if (pays) await spend(page, String(30 * (people.length + 1)));
    await synced(page);
    const h = (await keptBy(page)).held.find((x) => x.server.name === name)!;
    return `${base}/split/${h.server.id}?from=friend#k=${h.key}`;
  };
  /** A friend's phone, nobody signed in on it, that hasn't been asked before. */
  const friends: Page[] = [];
  const friend = async (width = 390, height = 844, lang: Lang = "zh", says?: string) => {
    askOwn = true;
    const ctx = await phone(width, height, lang, "reduce", undefined, says);
    askOwn = false;
    if (lang === "en") await speak(ctx, lang);
    const page = await ctx.newPage();
    watch(page, true);
    friends.push(page);
    return page;
  };
  const comesIn = async (page: Page, link: string, name: string) => {
    await page.goto(link);
    await page.locator(".split-who").getByRole("button", { name: re(name) }).click();
    await page.locator(".split-standing").waitFor();
  };
  const sheet = (page: Page) => page.locator("dialog[open]");
  const asked = (page: Page) => sheet(page).getByRole("heading", { name: t("ownTitle") }).waitFor();
  const notAsked = async (page: Page) => (await nap(2500), (await sheet(page).count()) === 0);
  const field = (page: Page) => sheet(page).locator("input[type=email]");
  const end = (page: Page, e: string) => sheet(page).getByRole("button", { name: `@${e}`, exact: true });
  const press = (page: Page, word: Parameters<typeof t>[0]) => sheet(page).getByRole("button", { name: t(word), exact: true }).click();
  const row = (page: Page) => page.locator("#split-settle .split-mails-row");
  const onSettle = async (page: Page) => {
    await page.getByRole("tab", { name: t("settle") }).click();
    await row(page).scrollIntoViewIfNeeded();
    return flat(await row(page).innerText());
  };
  const toast = (page: Page, text: string) => page.locator(".ui-toast-message", { hasText: text }).waitFor();
  /** says they are somebody else in the ledger after all: 成员, their name, 这是我 */
  const isReally = async (page: Page, name: string) => {
    await openPeople(page);
    await sheet(page).locator(".split-person", { hasText: name }).click();
    await press(page, "thisIsMe");
  };

  const dinner = await starts("圣诞大餐", ["小美", "阿杰", "小林", "老王", "Kevin", "阿强", "阿芳"]);

  // ----- 小美 comes in, and leaves hers -----
  const mei = await friend();
  await comesIn(mei, dinner, "小美");
  await asked(mei);
  const words = flat(await sheet(mei).innerText());
  ok([say("zh", "ownWhy", { from }), say("zh", "ownSeen", { from }), "小美"].every((x) => solid(words).includes(solid(x))) && (await sheet(mei).getByRole("button", { name: t("ownLeave"), exact: true }).isDisabled()), `the ledger open, and asked over it: for whom, and who sees it (${words})`);
  ok(flat(await mei.locator(".split-standing").innerText()).includes("$30.00") && (await keptBy(mei)).held.length === 1, "she is in already: nothing waits for an answer");
  await nap(400);
  await mei.screenshot({ path: join(out, "ownmail-ask-zh-390x844.png") });
  await axe("asked for her email", mei);
  const quiet = await end(mei, "gmail.com").isDisabled();
  await field(mei).pressSequentially(`Mei.${tag}`);
  const before = (await end(mei, "gmail.com").boundingBox())!;
  await end(mei, "gmail.com").click();
  const typed = [await field(mei).inputValue(), await end(mei, "gmail.com").getAttribute("aria-pressed"), String(await field(mei).evaluate((el) => el === document.activeElement))];
  await end(mei, "qq.com").click();
  ok(quiet && before.height >= 44 && typed.join() === `Mei.${tag}@gmail.com,true,true` && (await field(mei).inputValue()) === `Mei.${tag}@qq.com`, `the ends of an email are a tap away, the keyboard stays, and another tap changes it (${typed[0]}, then ${await field(mei).inputValue()})`);
  await field(mei).fill("mei@");
  await press(mei, "ownLeave");
  await sheet(mei).getByText(t("mailWrong")).waitFor();
  ok(!(await book()).length, "one that isn't an email is looked at again, and nothing goes");
  await nap(200);
  await mei.screenshot({ path: join(out, "ownmail-wrong-zh-390x844.png") });
  await field(mei).fill(`mei.${tag}@gmial.com`);
  await press(mei, "ownLeave");
  await sheet(mei).getByText(say("zh", "ownDoubt", { button: t("ownLeave") })).waitFor();
  await nap(200);
  await mei.screenshot({ path: join(out, "ownmail-slip-zh-390x844.png") });
  const gone = (await book()).length;
  await sheet(mei).getByRole("button", { name: say("zh", "ownNear", { end: "gmail.com" }), exact: true }).click();
  const letters = await field(mei).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  ok(!gone && (await field(mei).inputValue()) === `mei.${tag}@gmail.com` && !(await sheet(mei).getByText(say("zh", "ownDoubt", { button: t("ownLeave") })).count()) && letters >= 16, "gmial.com: held up once, and what was meant is a tap away (letters big enough that an iPhone doesn't zoom in on them)");
  await mei.context().setOffline(true);
  await field(mei).fill(at("mei"));
  await press(mei, "ownLeave");
  await sheet(mei).getByText(t("ownAway")).waitFor({ timeout: 20_000 });
  ok(!(await book()).length && (await field(mei).inputValue()) === at("mei"), "no signal: said, and what she typed is still there");
  await mei.context().setOffline(false);
  await press(mei, "ownLeave");
  await closed(mei);
  await toast(mei, t("ownDone"));
  const kept = await book();
  ok(kept.length === 1 && kept[0].email === at("mei") && kept[0].name === "小美" && kept[0].ledger === idOf(dinner) && kept[0].self === true, `left: it is with whoever started the ledger (${await inBook()})`);
  ok(!JSON.stringify((await onServer(mei, idOf(dinner), (await keptBy(mei)).held[0].key)).ledger).includes(tag), "and not in the ledger, which everyone in it can read");
  const line = await onSettle(mei);
  ok(line === `${t("ownYours")} ${say("zh", "ownRowLeft", { email: at("mei"), from })}`, `a line for it on 结清 (${line})`);
  await nap(300);
  await mei.screenshot({ path: join(out, "ownmail-row-zh-390x844.png") });
  await mei.reload();
  ok(await notAsked(mei), "opened again: not asked again");

  // ----- Steve sees it, and it is where his mails go -----
  await pa.getByRole("tab", { name: t("settle") }).click();
  await pa.locator("#split-settle .split-all-row").click();
  const steve = pa.getByRole("dialog");
  const hers = steve.getByLabel(say("zh", "mailOf", { who: "小美" }), { exact: true });
  await pa.waitForFunction((want) => [...document.querySelectorAll<HTMLInputElement>("dialog[open] .split-all-list input")].some((i) => i.value === want), at("mei"));
  ok((await hers.inputValue()) === at("mei") && flat(await steve.innerText()).includes(say("zh", "mailFromSelf", { who: "小美" })) && flat(await steve.locator(".ui-sheet-footer").innerText()) === say("zh", "askSendOne", { who: "小美" }), "on Steve's phone it is there by itself, says she left it, and she can be reminded");
  await nap(300);
  await pa.screenshot({ path: join(out, "ownmail-steve-zh-390x844.png") });
  await mailsSent();
  await steve.locator(".ui-sheet-footer .ui-button").click();
  await closed(pa);
  ok((await mailsSent(me)).map((m) => m.to).join() === at("mei"), "and the reminder goes there");
  await pa.locator("#split-settle .split-mails-row").click();
  await steve.getByRole("heading", { name: t("mails") }).waitFor();
  await nap(400);
  await pa.screenshot({ path: join(out, "ownmail-mails-zh-390x844.png") });
  // (Steve writes 小林's down himself)
  await steve.getByLabel(say("zh", "mailOf", { who: "小林" }), { exact: true }).fill(at("lin"));
  await press(pa, "mailsSave");
  await closed(pa);

  // ----- 阿杰 would rather not; 小林's is there already; somebody new puts their own name in -----
  const jie = await friend();
  await comesIn(jie, dinner, "阿杰");
  await asked(jie);
  await press(jie, "ownNo");
  await closed(jie);
  await jie.reload();
  ok((await notAsked(jie)) && !(await inBook()).includes("阿杰"), "先不用: away, nothing left, and not asked again");
  const change = await onSettle(jie);
  ok(change === `${t("ownRow")} ${say("zh", "ownRowHow", { from })}`, `the line is there for a change of mind (${change})`);
  const lin = await friend();
  await comesIn(lin, dinner, "小林");
  ok((await notAsked(lin)) && (await (async () => (await lin.getByRole("tab", { name: t("settle") }).click(), await nap(600), await row(lin).count()))()) === 0, "小林, whose Steve wrote down: not asked, and no line for it");
  const fresh = await friend();
  await fresh.goto(dinner);
  await fresh.locator("#split-add-me").fill("新朋友");
  await fresh.getByRole("button", { name: t("addMe"), exact: true }).click();
  // (first whether they are in on what is there already, Everyone.tsx; their email once that is answered)
  await sheet(fresh).getByRole("button", { name: re(t("countInLater")) }).click();
  await asked(fresh);
  await field(fresh).fill(`new.${tag}@hotmial.com`);
  await field(fresh).press("Enter");
  await sheet(fresh).getByText(say("zh", "ownDoubt", { button: t("ownLeave") })).waitFor();
  await field(fresh).press("Enter");
  await closed(fresh);
  ok((await until(async () => String((await inBook()).includes("新朋友 new")), "true")) === "true", "someone who wasn't on the list, and put themselves in, is asked too; the keyboard's 完成 leaves it, and the second time one that looked like a slip");

  // ----- one that didn't get through, and the sheet put away: that is no 先不用 -----
  const kevin = await friend();
  await comesIn(kevin, dinner, "Kevin");
  await asked(kevin);
  await kevin.context().setOffline(true);
  await field(kevin).fill(at("kevin"));
  await press(kevin, "ownLeave");
  await sheet(kevin).getByText(t("ownAway")).waitFor({ timeout: 20_000 });
  await kevin.keyboard.press("Escape");
  await closed(kevin);
  const left = await notAsked(kevin);
  await kevin.context().setOffline(false);
  await kevin.reload();
  await asked(kevin);
  ok(left && (await field(kevin).inputValue()) === at("kevin"), "no signal, and put away: left alone for now; asked again the next time, with what he typed there already");

  // ----- left a moment ago, with Steve's phone lying open on the table: his payment is thanked for all the same -----
  await press(kevin, "ownLeave");
  await closed(kevin);
  await pa.locator(".split-due", { hasText: "Kevin" }).locator(".split-due-ring").click();
  const stand = async () => Object.values(((await asMe(`/ledgers/${idOf(dinner)}/thank`)) as { thanks: Record<string, { state: string }> }).thanks).map((x) => x.state).join();
  const waiting = await until(stand, "waiting");
  await mailsSent();
  await serverTest("thanks", { account: me, at: Date.now() + 121_000 });
  ok(waiting === "waiting" && (await mailsSent(me)).map((m) => m.to).join() === at("kevin"), "Kevin leaves his while Steve's page is open, and Steve ticks his payment: he is thanked, two minutes later");

  // ----- the same person's next ledger: there by itself -----
  const eve = await starts("跨年", ["小美", "阿杰"]);
  await pa.getByRole("tab", { name: t("settle") }).click();
  await pa.locator("#split-settle .split-all-row").click();
  await hers.waitFor();
  ok((await hers.inputValue()) === at("mei") && flat(await steve.innerText()).includes(say("zh", "mailFromSelfThen", { who: "小美" })), "Steve's next ledger, before she has come in: hers by the name, and that she left it herself in another one");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await comesIn(mei, eve, "小美");
  await toast(mei, say("zh", "ownKnown", { from }));
  await nap(300);
  await mei.screenshot({ path: join(out, "ownmail-known-zh-390x844.png") });
  ok((await notAsked(mei)) && (await inBook(eve)) === "小美 mei", `小美 comes into it: told that ${from} has hers, not asked; and it is there for this ledger`);
  await comesIn(jie, eve, "阿杰");
  ok(await notAsked(jie), "阿杰, who said 先不用 before, isn't asked in the next one either");

  // ----- somebody else's ledger, who goes by the same name: asked for, typed already -----
  const b = await phone(390, 844, "zh");
  const pb = await open(b, true);
  const other = (await signedAs(pb))!;
  const picnic = await starts("野餐", ["小美", "老王"], pb);
  await comesIn(mei, picnic, "小美");
  await asked(mei);
  ok(other.endsWith(`_${from}`) && (await field(mei).inputValue()) === at("mei") && !(await book(other)).length, `another ${from}'s ledger: it goes nowhere by itself. She is asked, and it is typed already`);
  await field(mei).fill(at("mei2"));
  await press(mei, "ownLeave");
  await closed(mei);
  ok((await inBook(undefined, other)) === "小美 mei2" && (await inBook(eve)) === "小美 mei", "she leaves them another one: each has their own");

  // ----- changed, and taken back -----
  await mei.goto(`${base}/split/${idOf(eve)}`);
  await openPeople(mei);
  await sheet(mei).locator(".split-mails-row").click();
  await sheet(mei).getByRole("heading", { name: t("ownYours") }).waitFor();
  await nap(400);
  await mei.screenshot({ path: join(out, "ownmail-change-zh-390x844.png") });
  await axe("her email, to change", mei);
  ok((await field(mei).inputValue()) === at("mei") && !(await sheet(mei).locator(".split-ends").count()), "from 成员: the one that is there, to change; an email that ends some other way takes no room for the usual ends");
  await field(mei).fill(at("mei3"));
  await press(mei, "ownSave");
  await closed(mei);
  ok((await inBook(eve)) === "小美 mei3" && (await inBook(dinner)).includes("小美 mei3") && (await inBook(undefined, other)) === "小美 mei2", `changed in one of ${from}'s ledgers: in the other too, and not at anybody else's`);
  await mei.goto(`${base}/split/${idOf(dinner)}`);
  const there = await onSettle(mei);
  ok(there === `${t("ownYours")} ${say("zh", "ownRowThere", { from })}`, `there her phone says it is with ${from}, and not an old one (${there})`);
  await row(mei).click();
  await press(mei, "ownDrop");
  await closed(mei);
  await toast(mei, say("zh", "ownDropped", { from }));
  ok(!(await inBook()).includes("小美") && (await inBook(undefined, other)) === "小美 mei2", `删掉: gone from every ledger of ${from}'s; the other one's stays (${await inBook()})`);
  await mei.goto(`${base}/split/${idOf(eve)}`);
  ok((await notAsked(mei)) && (await onSettle(mei)).startsWith(t("ownRow")), "and she isn't asked again: the line is there");

  // ----- said they were somebody else at first -----
  const wei = await friend();
  await comesIn(wei, dinner, "老王");
  await asked(wei);
  await field(wei).fill(at("wei"));
  await press(wei, "ownLeave");
  await closed(wei);
  const wrong = await inBook(dinner);
  await isReally(wei, "阿强");
  ok(wrong.includes("老王 wei") && (await until(async () => String((await inBook(dinner)).includes("阿强 wei") && !(await inBook(dinner)).includes("老王")), "true")) === "true", `left as 老王, and he is 阿强 after all: it goes along (${await inBook(dinner)})`);
  await wei.keyboard.press("Escape");
  await closed(wei);
  ok((await notAsked(wei)) && (await onSettle(wei)).includes(at("wei")), "with nothing asked again");
  const fang = await friend();
  await comesIn(fang, dinner, "老王");
  await asked(fang);
  await press(fang, "ownNo");
  await closed(fang);
  await isReally(fang, "阿芳");
  await nap(1200);
  const held = (await sheet(fang).count()) === 1 && !(await sheet(fang).getByRole("heading", { name: t("ownTitle") }).count());
  await fang.keyboard.press("Escape");
  await asked(fang);
  ok(held && flat(await sheet(fang).innerText()).includes("阿芳"), "先不用 said under a name that wasn't hers was no answer: asked once more, once what she has open is away");
  await press(fang, "ownNo");
  await closed(fang);
  ok(await notAsked(fang), "and then no more");

  // ----- where nobody is asked -----
  const square = await starts("看电影", ["老王"]);
  await pa.getByRole("tab", { name: t("settle") }).click();
  await pa.locator(".split-due-ring").first().click();
  await synced(pa);
  const wang = await friend();
  await comesIn(wang, square, "老王");
  ok(await notAsked(wang), "a ledger where nobody has anything to transfer any more: nobody is asked");
  await openPeople(wang);
  ok((await sheet(wang).locator(".split-mails-row").count()) === 1, "(and 成员 has the line)");
  await wang.keyboard.press("Escape");
  await asMe("/me/people", me, { method: "PUT", body: JSON.stringify({ on: false }) });
  await comesIn(wang, dinner, "老王");
  ok(await notAsked(wang), "thank-yous switched off on Steve's phone: nobody is asked");
  const o = await phone(390, 844, "zh");
  const po = await open(o, true, false);
  const theirs = await starts("周末", ["老王"], po, false);
  await comesIn(wang, theirs, "老王");
  ok(await notAsked(wang), "started by someone who isn't signed in: nor there");
  // (they sign in: whoever is in it already is asked, the next time they open it)
  const amy = friendOf(me, "Amy");
  await signTo(po, amy);
  await po.goto(`${base}/split/${idOf(theirs)}`);
  await po.locator(".split-page").waitFor();
  await until(async () => String(((await asMe("/me/ledgers", amy)) as { ledgers: { id: string }[] }).ledgers.some((l) => l.id === idOf(theirs))), "true");
  await nap(800);
  await wang.reload();
  await asked(wang);
  ok(true, "until they sign in: then he is, though he has been in it a while and nothing is recorded yet");
  await b.close();
  await o.close();

  // ----- in English on the narrowest phone, and over a keyboard -----
  await asMe("/me/people", me, { method: "PUT", body: JSON.stringify({ on: true }) });
  const en = await friend(320, 568, "en");
  await en.goto(dinner);
  await en.locator(".split-who").getByRole("button", { name: re("老王") }).click();
  await sheet(en).getByRole("heading", { name: say("en", "ownTitle") }).waitFor();
  await nap(400);
  await en.screenshot({ path: join(out, "ownmail-ask-en-320x568.png") });
  const fits = await en.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll("dialog[open] *")].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 0.5));
  ok(fits, "in English on a 320 phone it fits");
  await axe("in English", en);
  /** a keyboard so high up: the part of the page that is seen (Chrome's own on Android lays it over the page), and what of the sheet is in it */
  const over = (page: Page, up: number) =>
    page.evaluate(async (up) => {
      const vv = window.visualViewport!;
      Object.defineProperty(vv, "height", { configurable: true, value: document.documentElement.clientHeight - up });
      vv.dispatchEvent(new Event("resize"));
      await new Promise((r) => setTimeout(r, 700));
      const to = vv.offsetTop + vv.height;
      const [list, ...rest] = [".ui-sheet-body", "input[type=email]", ".split-ends", ".ui-sheet-footer .ui-button-primary"].map((q) => document.querySelector(`dialog[open] ${q}`)!.getBoundingClientRect());
      const [input, ends, leave] = rest;
      return {
        field: input.top >= list.top - 0.5 && input.bottom <= Math.min(list.bottom, to) + 0.5,
        ends: ends.top >= list.top - 0.5 && ends.bottom <= Math.min(list.bottom, to) + 0.5,
        leave: leave.bottom <= to + 0.5,
        at: `field ${Math.round(input.top)}–${Math.round(input.bottom)}, ends to ${Math.round(ends.bottom)}, button ${Math.round(leave.top)}–${Math.round(leave.bottom)}, seen to ${Math.round(to)}`,
      };
    }, up);
  await field(en).fill("wang");
  await field(en).focus();
  const narrow = await over(en, 260);
  await en.screenshot({ path: join(out, "ownmail-keyboard-en-320x568.png"), clip: { x: 0, y: 0, width: 320, height: 308 } });
  ok(narrow.field, `with a keyboard up, the field is in sight (${narrow.at})`);
  const droid = await friend(412, 783, "zh", devices["Pixel 7"].userAgent);
  await comesIn(droid, dinner, "老王");
  await asked(droid);
  await field(droid).fill("wang");
  await field(droid).focus();
  const android = await over(droid, 360);
  await droid.screenshot({ path: join(out, "ownmail-keyboard-android-412x783.png"), clip: { x: 0, y: 0, width: 412, height: 423 } });
  ok(android.field && android.ends && android.leave, `on Android it stands on the keyboard, whole: the field, the usual ends and 留下 (${android.at})`);
  for (const p of friends) await p.context().close();
  await a.close();
}

/**
 * The keyboard over a transfer's fields, as an iPhone has it (Steve, 2026-11-27: the phone number
 * typed out of sight, under 标成已转). The page is told it is an iPhone, so the sheet stands on what
 * the keyboard leaves of the screen (ui/screenAnchor). The keyboard is played as Safari's is: the
 * screen the page is shown in (the visual viewport) made shorter, the page itself not. And on an
 * Android phone, whose Chrome plays it the same way: 开账本's sheet on it, its button in sight. And
 * the dock under a search.
 */
async function keyboarding() {
  if (!local) {
    console.log("keyboard: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 664 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "zh-CN",
    reducedMotion: "reduce",
    serviceWorkers: "block",
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1",
  });
  await rooms(ctx);
  const pa = await open(ctx, true);
  await start(pa, "生日", ["阿甲", "阿乙"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pa, "90");
  await pa.getByRole("tab", { name: t("settle") }).click();
  await pa.locator(".split-rows:not(.split-people) .split-row", { hasText: "阿甲" }).click();
  const sheet = pa.getByRole("dialog");
  const phoneField = sheet.getByPlaceholder(t("remindPhoneHint"));
  await fieldsIn(pa);
  await phoneField.waitFor();
  const mark = marking(pa);
  // (up: the keyboard's height; 0: put away)
  const keyboard = (up: number) =>
    pa.evaluate((up) => {
      const vv = window.visualViewport!;
      if (up) {
        const full = document.documentElement.clientHeight;
        Object.defineProperty(vv, "height", { configurable: true, value: full - up });
      } else delete (vv as unknown as Record<string, unknown>).height;
      vv.dispatchEvent(new Event("resize"));
    }, up);
  const inSight = () =>
    pa.evaluate(() => {
      const label = document.activeElement!.closest("label, form")!.getBoundingClientRect();
      const list = document.querySelector("dialog[open] .ui-sheet-body")!.getBoundingClientRect();
      const vv = window.visualViewport!;
      const to = Math.min(list.bottom, vv.offsetTop + vv.height);
      return { ok: label.top >= list.top - 0.5 && label.bottom <= to + 0.5, at: `${Math.round(label.top)}–${Math.round(label.bottom)} in ${Math.round(list.top)}–${Math.round(to)}` };
    });
  ok(await mark.isVisible(), "a transfer opened: 标成已转 at its foot");
  await phoneField.focus();
  ok(await mark.isVisible(), "a field tapped with no keyboard (a computer): 标成已转 stays");
  await keyboard(336);
  await pa.waitForTimeout(700);
  const tel = await inSight();
  ok((await mark.count()) === 0 && (await sheet.locator(".ui-sheet-footer").count()) === 0, "the keyboard up for the phone: 标成已转 steps aside, so nothing sits over the field");
  ok(tel.ok, `and the phone field and its name are in sight above the keyboard (${tel.at})`);
  await pa.screenshot({ path: join(out, "remind-keyboard-zh-390x664.png"), clip: { x: 0, y: 0, width: 390, height: 664 - 336 } });
  // on to the email with the keyboard still up: still aside, and the email field brought into sight in turn
  await sheet.getByPlaceholder(t("remindEmailHint")).focus();
  await pa.waitForTimeout(700);
  const mail = await inSight();
  ok((await mark.count()) === 0 && mail.ok, `from the phone up to the email: 标成已转 still aside, the email field in sight (${mail.at})`);
  // your 收款方式, saved with the keyboard up: the press lands, nothing having moved under it
  const pay = sheet.getByPlaceholder(t("payHint"));
  await pay.focus();
  await pa.waitForTimeout(700);
  const payAt = await inSight();
  ok(payAt.ok, `the 收款方式 field too, further down (${payAt.at})`);
  await pay.fill("steve@gmail.com");
  await sheet.getByRole("button", { name: t("paySave"), exact: true }).click();
  await sheet.locator(".split-pay-line strong").waitFor();
  ok((await mark.count()) === 0, "保存 pressed with the keyboard up: saved, and 标成已转 waits for the keyboard to go");
  // the keyboard put away: 标成已转 is back
  await pa.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await keyboard(0);
  await mark.waitFor();
  ok(await mark.isVisible(), "the keyboard put away: 标成已转 is back");
  await ctx.close();

  // Android: Chrome lays its keyboard over the page and moves the part that is seen to the field, so what a sheet has at
  // its foot, 开账本, was behind the keyboard (a finger on an Android phone, 2026-12-22). It stands on it now, wherever
  // that part is; with none up it is at the foot of the page, held there by nothing of ours
  for (const lang of ["zh", "en"] as const) {
    const g = await phone(412, 783, "zh", "reduce", undefined, devices["Pixel 7"].userAgent);
    const pg = await open(g, true);
    if (lang === "en") {
      await pg.evaluate(() => {
        const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
        localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
      });
      await pg.reload();
    }
    await pg.getByRole("button", { name: W.start[lang], exact: true }).click();
    await pg.locator("dialog[open] .ui-sheet-footer").waitFor();
    await pg.waitForTimeout(400);
    /** so much of the page seen, from so far down (Chrome's own numbers, from the emulator); `all`: no keyboard */
    const seen = (height: number, from: number) =>
      pg.evaluate(
        ([height, from]) => {
          const vv = window.visualViewport!;
          for (const [k, v] of [["height", height], ["offsetTop", from]] as const) Object.defineProperty(vv, k, { configurable: true, value: v });
          vv.dispatchEvent(new Event("resize"));
          vv.dispatchEvent(new Event("scroll"));
          const d = document.querySelector<HTMLElement>("dialog[open]")!;
          const [sheet, foot] = [d.getBoundingClientRect(), d.querySelector(".ui-sheet-footer .ui-button-primary")!.getBoundingClientRect()];
          return { top: Math.round(sheet.top), bottom: Math.round(sheet.bottom), foot: Math.round(foot.bottom), own: d.getAttribute("style") ?? "" };
        },
        [height, from] as const,
      );
    const before = await seen(783, 0);
    ok(before.bottom === 783 && !before.own, `Android, ${lang}, no keyboard: 开账本's sheet at the foot of the page (${before.top}–${before.bottom})`);
    for (const [height, from] of [[735, 0], [423, 0], [423, 176], [423, 360]] as const) {
      const at = await seen(height, from);
      ok(at.bottom === from + height && at.foot < from + height && at.top >= from, `a keyboard up, ${height} px seen from ${from}: the sheet on it, whole, its button too (${at.top}–${at.bottom})`);
    }
    await seen(423, 0);
    const box = pg.locator("dialog[open] input");
    await box.first().focus();
    await pg.waitForTimeout(500);
    /** which of these are whole between the ✕ and the button */
    const whole = (what: string) =>
      pg.evaluate((what) => {
        const room = document.querySelector("dialog[open] .ui-sheet-body")!.getBoundingClientRect();
        return [...document.querySelectorAll<HTMLElement>(what)].map((el) => el.getBoundingClientRect()).filter((r) => r.height > 0 && r.top >= room.top - 0.5 && r.bottom <= room.bottom + 0.5).length;
      }, what);
    ok((await whole("dialog[open] .split-start input")) >= 2 && !(await pg.locator(".split-start-world").isVisible()), "over it the picture steps aside, and the name's field and the next one are both in sight");
    await pg.screenshot({ path: join(out, `keyboard-android-start-${lang}.png`), clip: { x: 0, y: 0, width: 412, height: 423 } });
    // (a table's worth of names: the box is taller than what is left on a small phone, and what is being typed stays in sight)
    await nameMe(pg.locator("dialog[open]"), "Steve");
    await pg.locator("#split-who-else").focus();
    for (const names of ["阿美，小王，Jason，小李，", "Mia，Dave，Wilhelmina，"]) await pg.locator("#split-who-else").fill(names), await pg.waitForTimeout(700);
    await seen(330, 0);
    await pg.locator("#split-who-else").fill("大伟，");
    await pg.waitForTimeout(700);
    ok((await whole("#split-who-else")) === 1 && (await whole(".split-party button[type=submit]")) === 1, `and with ${await pg.locator(".split-party li").count()} people in the box, the one being typed is whole over the button`);
    await pg.screenshot({ path: join(out, `keyboard-android-who-${lang}.png`), clip: { x: 0, y: 0, width: 412, height: 330 } });
    const after = await seen(783, 0);
    // (the picture comes back with the page's next drawing: in Safari's engine this looked before it, two times in three)
    const pictured = await pg.locator(".split-start-world").waitFor({ timeout: 2000 }).then(() => true, () => false);
    ok(after.bottom === 783 && !after.own && pictured, `and put away: at the foot of the page again, its picture back, nothing left on it (${after.top}–${after.bottom}${pictured ? "" : ", no picture"}${after.own})`);
    await g.close();
  }

  // the search on a ledger's page: with the keyboard up the dock steps aside. An iPhone lifts it onto the keyboard, over
  // what is found and half under Safari's small address bar, which took the first tap on it (a finger there, 2026-12-22)
  const s = await phone(390, 664, "zh", "reduce", undefined, devices["iPhone 15 Pro"].userAgent);
  const ps = await open(s, true);
  await start(ps, "搜一搜", ["阿甲"]);
  await ps.locator(".split-dock-way").nth(1).click();
  await ps.locator("dialog[open] textarea").fill(["早饭 12", "咖啡 9", "午饭 64", "超市 138", "加油 72", "停车 30"].join("\n"));
  await ps.locator("dialog[open] .ui-sheet-footer .ui-button-primary").click();
  await closed(ps);
  await openSearch(ps);
  const dock = ps.locator(".split-dock");
  const upTo = (up: number) =>
    ps.evaluate((up) => {
      const vv = window.visualViewport!;
      if (up) Object.defineProperty(vv, "height", { configurable: true, value: document.documentElement.clientHeight - up });
      else delete (vv as unknown as Record<string, unknown>).height;
      vv.dispatchEvent(new Event("resize"));
    }, up);
  ok(await dock.isVisible(), "searching with no keyboard on the screen (a computer): the dock stays");
  await upTo(336);
  await dock.waitFor({ state: "hidden" });
  await ps.locator(".split-search input").fill("超市");
  ok((await dock.isHidden()) && (await ps.locator("#split-list .split-row").count()) === 1, "with a phone's keyboard up it steps aside, while it finds");
  await upTo(0);
  await dock.waitFor();
  ok(await dock.isVisible(), "and is back when the keyboard goes, whether or not the field is still in use");
  await s.close();
}

// ---------- sheet: the sheets under a finger ----------
/** A finger on the screen, through the browser's own input as a phone's touch screen sends it (so a list under it scrolls, as on a phone). */
const finger = async (page: Page) => {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: [number, number]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
  let now: [number, number] = [0, 0];
  return {
    down: async (x: number, y: number) => {
      now = [x, y];
      await send("touchStart", now);
    },
    /** to (x, y) from where it is, in `steps` moves `ms` apart */
    to: async (x: number, y: number, steps: number, ms: number) => {
      const [x0, y0] = now;
      for (let i = 1; i <= steps; i++) {
        await new Promise((r) => setTimeout(r, ms));
        now = [x0 + ((x - x0) * i) / steps, y0 + ((y - y0) * i) / steps];
        await send("touchMove", now);
      }
    },
    up: () => send("touchEnd"),
  };
};
type SheetSeen = { y: number; cls: string; backdrop: number; shadow: string; h: number; scroll: number } | null;
/** The open sheet: how far down it's shown, its classes, how dark the page behind is, its height, how far its list is scrolled. */
const sheetSeen = (page: Page) =>
  page.evaluate(`(() => {
    const d = [...document.querySelectorAll("dialog.ui-sheet")].find((x) => x.open);
    if (!d) return null;
    const t = getComputedStyle(d).transform;
    return { y: t === "none" ? 0 : new DOMMatrix(t).m42, cls: d.className, backdrop: Number(getComputedStyle(d, "::backdrop").opacity), shadow: d.style.boxShadow, h: d.getBoundingClientRect().height, scroll: d.querySelector(".ui-sheet-body").scrollTop };
  })()`) as Promise<SheetSeen>;

async function sheeting() {
  if (!local) {
    console.log("sheet: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  // 0. the page behind stays where it is while a sheet comes and goes. (An iPhone scrolled it to show the sheet's
  // foot, still a little below the screen as the focus went to it: ui/Sheet.css, scroll-margin-bottom)
  {
    const z = await phone(390, 664, "zh", "no-preference");
    const pz = await open(z, true);
    await start(pz, "不动", ["阿甲", "阿乙"]);
    for (const sum of ["12", "34", "56", "78"]) await spend(pz, sum);
    const at = () => pz.evaluate("scrollY") as Promise<number>;
    for (const from of [0, 40]) {
      await pz.evaluate((y) => window.scrollTo(0, y), from);
      await wait(200);
      const was = await at();
      // (tapped by the page itself: a script's own click may scroll to what it taps)
      await pz.locator(".split-page").getByRole("button", { name: t("more"), exact: true }).evaluate((b: HTMLElement) => b.click());
      await pz.locator("dialog[open]").waitFor();
      await wait(900);
      const up = await at();
      await pz.keyboard.press("Escape");
      await closed(pz);
      await wait(200);
      ok(was === from && up === was && (await at()) === was, `a sheet opened and shut, the page behind stays where it was (${was}, ${up}, ${await at()})`);
    }
    await z.close();
  }
  const a = await phone(390, 664, "zh", "no-preference");
  const pa = await open(a, true);
  await start(pa, "手感", ["阿甲", "阿乙"]);
  const f = await finger(pa);
  const menu = async () => {
    await button(pa, "more").click();
    await pa.locator("dialog[open]").waitFor();
    // (its way in played out)
    await pa.waitForFunction(`[...document.querySelectorAll("dialog[open]")].every((d) => !d.getAnimations().some((x) => x.playState === "running"))`);
  };
  const handle = async (): Promise<[number, number]> => {
    const b = (await pa.locator("dialog[open] .ui-sheet-handle").boundingBox())!;
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const pageState = await pa.evaluate("JSON.stringify(history.state)");

  // 1. by the handle, down a little, held, let go: it follows the finger, the page behind brightens, and back up it springs
  await menu();
  ok(/"sheet"/.test(String(await pa.evaluate("JSON.stringify(history.state)"))), "the menu is open, with a back entry of its own");
  let [hx, hy] = await handle();
  await f.down(hx, hy);
  await f.to(hx, hy + 80, 10, 16);
  await wait(50);
  const held = await sheetSeen(pa);
  ok(!!held && Math.abs(held.y - 80) <= 1.5, `held by its handle and dragged 80px down, it is 80px down (${held?.y.toFixed(1)})`);
  ok(!!held && held.backdrop < 0.95 && held.backdrop > 0.6, `...and the page behind it brightens with it (the backdrop at ${held?.backdrop.toFixed(2)} of its darkness, the sheet ${held?.h.toFixed(0)}px tall)`);
  await pa.screenshot({ path: join(out, "sheet-held-zh-390x664.png") });
  await wait(150);
  await f.up();
  await wait(60);
  const going = await sheetSeen(pa);
  ok(!!going && going.y > 1 && going.y < 79, `let go after holding still, it goes back up, not at once (${going?.y.toFixed(1)}px down 60ms on)`);
  await wait(700);
  const back = await sheetSeen(pa);
  ok(!!back && Math.abs(back.y) < 0.5 && back.backdrop > 0.99 && back.cls.includes("sheet-calm") && !back.cls.includes("sheet-held"), `...and is back where it stood, the page behind as dark as before (${JSON.stringify(back)})`);
  ok(/"sheet"/.test(String(await pa.evaluate("JSON.stringify(history.state)"))), "...still open, its back entry still there");
  const replays = (await pa.evaluate(`document.querySelector("dialog[open]").getAnimations({ subtree: true }).map((x) => x.animationName ?? "?")`)) as string[];
  ok(!replays.length, `...and its way in didn't play a second time once it was back (${JSON.stringify(replays)})`);

  // 2. pulled up by the handle: it gives a little, the sheet's colour under it, and goes back
  [hx, hy] = await handle();
  await f.down(hx, hy);
  await f.to(hx, hy - 160, 10, 16);
  const up = await sheetSeen(pa);
  ok(!!up && up.y < -5 && up.y >= -24, `pulled up 160px, it goes up a little and no more (${up?.y.toFixed(1)}px)`);
  ok(!!up && /var\(--color-sheet\)/.test(up.shadow), "...with the sheet's own colour filling the gap under it");
  await f.up();
  await wait(700);
  const down = await sheetSeen(pa);
  ok(!!down && Math.abs(down.y) < 0.5 && !down.shadow, `let go, it's back, nothing under it (${down?.y.toFixed(1)}px)`);

  // 3. caught while it springs back: it stays where the finger caught it. A finger on the page behind it doesn't catch it
  [hx, hy] = await handle();
  await f.down(hx, hy);
  await f.to(hx, hy + 200, 10, 16);
  await wait(150);
  await f.up();
  await wait(30);
  await f.down(hx, hy + 205);
  await wait(30);
  const caught = (await sheetSeen(pa))!.y;
  await wait(200);
  const later = (await sheetSeen(pa))!.y;
  ok(caught > 20 && Math.abs(later - caught) < 1.5, `caught while it springs back, it stops in the finger (${caught.toFixed(1)}px down, and ${later.toFixed(1)}px a fifth of a second on)`);
  await f.up();
  await wait(700);
  ok(Math.abs((await sheetSeen(pa))!.y) < 0.5, "let go again, back up it goes");
  await f.down(hx, hy);
  await f.to(hx, hy + 200, 10, 16);
  await wait(150);
  await f.up();
  await wait(30);
  await f.down(hx, 10);
  await wait(30);
  const passed = (await sheetSeen(pa))!.y;
  await wait(60);
  const passing = await sheetSeen(pa);
  await f.up();
  ok(!!passing && passing.y < passed, `a finger on the page behind it while it springs back doesn't catch it (${passed.toFixed(1)}px, then ${passing?.y.toFixed(1)}px)`);
  await wait(700);
  if (!(await pa.locator("dialog[open]").count())) await menu();

  // 4. thrown down by the handle: it leaves, quickly, and the menu is closed the way it closes (its back entry off again)
  [hx, hy] = await handle();
  await f.down(hx, hy);
  await f.to(hx, hy + 120, 3, 0);
  const thrown = Date.now();
  await f.up();
  const flying = await sheetSeen(pa);
  ok(!flying || flying.y > 110, `thrown, it goes on down the way it was thrown, from where the finger let go (${flying ? `${flying.y.toFixed(0)}px down` : "already gone"} a moment on)`);
  await closed(pa);
  const took = Date.now() - thrown;
  ok(took < 450, `thrown down (120px, as fast as the finger can be sent), it leaves (closed ${took}ms after the finger lifted)`);
  await pa.waitForFunction(`JSON.stringify(history.state) === ${JSON.stringify(pageState)}`);
  ok(true, "...and its back entry is off again: the ledger's page is where the back button leads");
  ok((await pa.locator(".split-page").count()) === 1 && (await button(pa, "addExpense").count()) === 1, "...the ledger's page still showing");

  // 5. open again: it comes in as it always does, nothing left on it from the drag
  await button(pa, "more").click();
  await pa.locator("dialog[open]").waitFor();
  const fresh = await pa.evaluate(`(() => { const d = document.querySelector("dialog[open]"); return { cls: d.className, transform: d.style.transform, anims: d.getAnimations().map((x) => x.animationName) }; })()`) as { cls: string; transform: string; anims: string[] };
  ok(!/split-sheet/.test(fresh.cls) && !fresh.transform && fresh.anims.includes("ui-sheet-in"), `opened again, it comes in its own way, nothing of the drag left on it (${JSON.stringify(fresh)})`);
  await pa.waitForFunction(`!document.querySelector("dialog[open]").getAnimations().some((x) => x.playState === "running")`);

  // 6. from a row in its list, down most of the way, put down: it leaves, and the row wasn't pressed
  const body = (await pa.locator("dialog[open] .ui-sheet-body").boundingBox())!;
  const tall = (await sheetSeen(pa))!.h;
  const [bx, by] = [body.x + body.width / 2, body.y + 24];
  await f.down(bx, by);
  await f.to(bx, by + tall * 0.7, 20, 16);
  await wait(150);
  await f.up();
  await closed(pa);
  await wait(500);
  ok((await pa.locator("dialog[open]").count()) === 0, "dragged down from a row of the menu most of the way and put down, it leaves, and the row wasn't pressed (no other sheet opened)");

  // 6b. from a row, a little way down (just past where a drag starts), put down: back up, and the row wasn't pressed
  await menu();
  await f.down(bx, by);
  await f.to(bx, by + 12, 3, 16);
  await wait(150);
  await f.up();
  await wait(700);
  ok((await pa.locator("dialog[open]").count()) === 1 && Math.abs((await sheetSeen(pa))!.y) < 0.5, "dragged a little way down from a row and put down: back up it goes, and the row wasn't pressed");
  await pa.keyboard.press("Escape");
  await closed(pa);

  // 7. across, on its list: not a drag
  await menu();
  await f.down(bx - 100, by);
  await f.to(bx + 100, by + 20, 10, 16);
  const across = await sheetSeen(pa);
  await f.up();
  ok(!!across && Math.abs(across.y) < 0.5, `across its list, it doesn't move (${across?.y.toFixed(1)}px)`);
  await wait(400);
  // (that finger may have pressed a row: whatever opened, closed again)
  while ((await pa.locator("dialog[open]").count()) > 1) {
    await pa.keyboard.press("Escape");
    await wait(300);
  }

  // 8. a list scrolled down: a drag down scrolls it, and the sheet stays
  await pa.keyboard.press("Escape");
  await closed(pa);
  await pa.setViewportSize({ width: 390, height: 420 });
  await menu();
  const room = (await pa.evaluate(`(() => { const b = document.querySelector("dialog[open] .ui-sheet-body"); return b.scrollHeight - b.clientHeight; })()`)) as number;
  if (room > 40) {
    await pa.evaluate(`document.querySelector("dialog[open] .ui-sheet-body").scrollTop = 40`);
    const b2 = (await pa.locator("dialog[open] .ui-sheet-body").boundingBox())!;
    await f.down(b2.x + b2.width / 2, b2.y + 30);
    await f.to(b2.x + b2.width / 2, b2.y + 130, 12, 16);
    const scrolled = await sheetSeen(pa);
    await f.up();
    ok(!!scrolled && Math.abs(scrolled.y) < 0.5 && scrolled.scroll < 40, `its list scrolled down 40px, a drag down scrolls the list back (now ${scrolled?.scroll.toFixed(0)}px), and the sheet stays where it is (${scrolled?.y.toFixed(1)}px)`);
  } else ok(false, `the menu on a phone 420px tall has a list to scroll (only ${room}px of it)`);
  await wait(600);
  await pa.keyboard.press("Escape");
  await closed(pa);
  await pa.setViewportSize({ width: 390, height: 664 });

  // 9. a tap on the handle closes it, as before
  await menu();
  [hx, hy] = await handle();
  await f.down(hx, hy);
  await wait(60);
  await f.up();
  await closed(pa);
  ok(true, "a tap on the handle closes it, as before");

  // 10. a mouse by the handle: followed; let go slowly, back it goes and stays open (the click that ends the drag doesn't close it); thrown, it leaves
  await menu();
  [hx, hy] = await handle();
  await pa.mouse.move(hx, hy);
  await pa.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await pa.mouse.move(hx, hy + i * 6);
    await wait(16);
  }
  const mouse = await sheetSeen(pa);
  await wait(150);
  await pa.mouse.up();
  await wait(700);
  ok(!!mouse && Math.abs(mouse.y - 60) <= 1.5 && (await pa.locator("dialog[open]").count()) === 1, `a mouse drags it by the handle (${mouse?.y.toFixed(1)}px), and let go it springs back and stays open`);
  await pa.mouse.move(hx, hy);
  await pa.mouse.down();
  for (let i = 1; i <= 3; i++) await pa.mouse.move(hx, hy + i * 40);
  await pa.mouse.up();
  await closed(pa);
  ok(true, "...and thrown with the mouse, it leaves");

  // 11. let go and sprung back, then closed with ✕: its own way out still plays
  await menu();
  [hx, hy] = await handle();
  await f.down(hx, hy);
  await f.to(hx, hy + 50, 5, 16);
  await wait(150);
  await f.up();
  await wait(700);
  await pa.locator("dialog[open] .ui-sheet-heading .ui-button").click();
  const leaving = (await pa.evaluate(`(() => { const d = document.querySelector("dialog.ui-sheet-leaving"); return d ? d.getAnimations().map((x) => x.animationName) : null; })()`)) as string[] | null;
  ok(!!leaving && leaving.includes("ui-sheet-in"), `after a drag it sprang back from, closed with ✕, it goes its own way out (${JSON.stringify(leaving)})`);
  await closed(pa);
  await a.close();

  // 12. a browser that can't fade a backdrop by hand (no animating ::backdrop): the sheet still follows and is thrown, and its own way out fades the page back
  const c = await phone(390, 664, "zh", "no-preference");
  await c.addInitScript(() => {
    const own = Element.prototype.animate;
    Element.prototype.animate = function (this: Element, k: Keyframe[] | PropertyIndexedKeyframes | null, o?: number | KeyframeAnimationOptions) {
      if (typeof o === "object" && o?.pseudoElement) throw new SyntaxError("not here");
      return own.call(this, k, o);
    };
  });
  const pc = await open(c, true);
  await start(pc, "没有", ["阿甲", "阿乙"]);
  const h = await finger(pc);
  await button(pc, "more").click();
  await pc.locator("dialog[open]").waitFor();
  await pc.waitForFunction(`!document.querySelector("dialog[open]").getAnimations().some((x) => x.playState === "running")`);
  const hc = (await pc.locator("dialog[open] .ui-sheet-handle").boundingBox())!;
  const [ex, ey] = [hc.x + hc.width / 2, hc.y + hc.height / 2];
  await h.down(ex, ey);
  await h.to(ex, ey + 80, 10, 16);
  const plain = await sheetSeen(pc);
  ok(!!plain && Math.abs(plain.y - 80) <= 1.5 && plain.backdrop > 0.99, `there, it still follows the finger (${plain?.y.toFixed(1)}px), the page behind as it was`);
  await wait(100);
  await h.to(ex, ey + 200, 3, 0);
  await h.up();
  // (two frames on: the sheet's own way out starts on the first one after the finger lifts)
  const away = (await pc.evaluate(`new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => { const d = document.querySelector("dialog.ui-sheet-leaving"); if (!d) return done(null); const t = getComputedStyle(d).transform; done({ y: t === "none" ? 0 : new DOMMatrix(t).m42, anims: d.getAnimations({ subtree: true }).map((x) => x.animationName) }); })))`)) as { y: number; anims: string[] } | null;
  ok(!!away && away.y > 190 && away.anims.includes("ui-sheet-fade") && !away.anims.includes("ui-sheet-in"), `...thrown, it goes on down as thrown, and the sheet's own way out fades the page behind (${JSON.stringify(away)})`);
  await closed(pc);
  await c.close();

  // 13. with less motion: still in the finger; let go, it's simply back, or simply gone
  const b = await phone(390, 664, "zh", "reduce");
  const pb = await open(b, true);
  await start(pb, "少动", ["阿甲", "阿乙"]);
  const g = await finger(pb);
  await button(pb, "more").click();
  await pb.locator("dialog[open]").waitFor();
  await wait(300);
  const hb = (await pb.locator("dialog[open] .ui-sheet-handle").boundingBox())!;
  const [cx, cy] = [hb.x + hb.width / 2, hb.y + hb.height / 2];
  await g.down(cx, cy);
  await g.to(cx, cy + 70, 7, 16);
  const still = await sheetSeen(pb);
  await wait(150);
  await g.up();
  await wait(50);
  const at = await sheetSeen(pb);
  ok(!!still && Math.abs(still.y - 70) <= 1.5 && !!at && Math.abs(at.y) < 0.5, `with less motion it still follows the finger (${still?.y.toFixed(1)}px), and let go it is back at once (${at?.y.toFixed(1)}px 50ms on)`);
  await g.down(cx, cy);
  await g.to(cx, cy + 120, 3, 0);
  await g.up();
  await closed(pb);
  ok(true, "...and thrown, it's gone");
  await b.close();
}
// ---------- keys: the keypad under a finger ----------
/** Fingers on the screen through the browser's own input: each a point, any number at once. */
const fingers = async (page: Page) => {
  const cdp = await page.context().newCDPSession(page);
  const on = new Map<number, [number, number]>();
  const send = (type: "touchStart" | "touchMove" | "touchEnd") => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: [...on].map(([id, [x, y]]) => ({ x, y, id })) });
  return {
    down: async (id: number, x: number, y: number) => {
      on.set(id, [x, y]);
      await send("touchStart");
    },
    move: async (id: number, x: number, y: number) => {
      on.set(id, [x, y]);
      await send("touchMove");
    },
    up: async (id: number) => {
      on.delete(id);
      await send("touchEnd");
    },
  };
};

async function keysing() {
  if (!local) {
    console.log("keys: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "键盘", ["阿甲", "阿乙"]);
  await button(pa, "addExpense").click();
  await pa.locator(".split-keys").waitFor();
  const f = await fingers(pa);
  const shown = async () => ((await amountShown(pa)) ?? "").replace(/[^\d.+]/g, "");
  const centre = async (d: string): Promise<[number, number]> => {
    const loc = d === "back" ? pa.locator(".split-key.is-back") : pa.locator(".split-key", { hasText: new RegExp(`^${d}$`) });
    const b = (await loc.boundingBox())!;
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const tap = async (d: string) => {
    const [x, y] = await centre(d);
    await f.down(0, x, y);
    await wait(40);
    await f.up(0);
    await wait(60);
  };
  const flips = () => pa.evaluate(`[...document.querySelectorAll(".split-key .split-tick input")].map((i) => i.checked)`) as Promise<boolean[]>;

  // 1. a tap: the key goes in once (as the finger came down; the tap that follows is the same press), and the hidden switch flips (an iPhone's tick)
  const before = await flips();
  await tap("1");
  ok((await shown()) === "1", `a tap on 1: 1, once (${await shown()})`);
  const after = await flips();
  ok(after.filter((x, i) => x !== before[i]).length === 1 && after[KEYS_AT.indexOf("1")] !== before[KEYS_AT.indexOf("1")], "...and the switch under that key, and only that one, was flipped by the tap (what an iPhone ticks for)");

  // 2. two thumbs: 2 comes down, 3 comes down before 2 lifts: both go in, in that order
  const [x2, y2] = await centre("2");
  const [x3, y3] = await centre("3");
  await f.down(0, x2, y2);
  await wait(30);
  await f.down(1, x3, y3);
  await wait(30);
  await f.up(0);
  await wait(30);
  await f.up(1);
  await wait(100);
  ok((await shown()) === "123", `two thumbs overlapping, 2 then 3: both go in (${await shown()})`);

  // 3. delete held: it goes on deleting, and stops when the finger lifts (and lifting deletes nothing more)
  for (const d of "4567") await tap(d);
  ok((await shown()) === "1234567", `four more taps: ${await shown()}`);
  const [xb, yb] = await centre("back");
  await f.down(0, xb, yb);
  await wait(760);
  const held = await shown();
  await f.up(0);
  await wait(400);
  const let_go = await shown();
  ok(held.length >= 1 && held.length <= 4 && let_go === held, `delete held three quarters of a second: ${7 - held.length} gone (one at once, then more), and letting go deletes no more (${held} → ${let_go})`);
  const one = await shown();
  await tap("back");
  ok((await shown()) === one.slice(0, -1), "a tap on delete: one digit");

  // 4. a key from a keyboard (or a screen reader): once
  await pa.locator(".split-key", { hasText: /^8$/ }).focus();
  await pa.keyboard.press("Enter");
  await wait(100);
  ok((await shown()) === one.slice(0, -1) + "8", `a key pressed from a keyboard goes in once (${await shown()})`);

  // 5. a swipe across the amount deletes its last digit; one from the screen's very edge is the phone's way back, not that
  for (const d of "456") await tap(d);
  const amt = (await pa.locator(".split-add-amount output").boundingBox())!;
  const ay = amt.y + amt.height / 2;
  const was = await shown();
  // (followed a little way, then thrown: what a thumb does)
  await f.down(0, 300, ay);
  for (let i = 1; i <= 5; i++) {
    await f.move(0, 300 - i * 12, ay + i);
    await wait(16);
  }
  await f.move(0, 200, ay + 6);
  await f.move(0, 140, ay + 7);
  await f.up(0);
  await wait(100);
  ok((await shown()) === was.slice(0, -1), `a swipe across the amount, right to left: its last digit gone (${was} → ${await shown()})`);
  // right after that throw, a tap on 谁付的 opens its sheet: a browser that took the throw as its own would swallow this tap
  // (the amount holds the page still while a finger goes across, so it doesn't)
  const field = (await pa.locator("button.split-field").first().boundingBox())!;
  await f.down(0, field.x + field.width / 2, field.y + field.height / 2);
  await wait(40);
  await f.up(0);
  await wait(500);
  const sheets = await pa.locator("dialog.ui-sheet[open]").count();
  ok(sheets === 1, `...and the very next tap, on 谁付的, opens its sheet (${sheets} open)`);
  if (sheets) {
    await pa.keyboard.press("Escape");
    await wait(600);
  }
  const was2 = await shown();
  await f.down(0, 140, ay);
  await f.move(0, 190, ay);
  await f.move(0, 240, ay);
  await f.up(0);
  await wait(100);
  ok((await shown()) === was2.slice(0, -1), "...left to right too");
  const was3 = await shown();
  const block = (await pa.locator(".split-add-amount").boundingBox())!;
  const edge = Math.max(block.x + 2, 4);
  await f.down(0, edge, ay);
  await f.move(0, edge + 50, ay);
  await f.move(0, edge + 100, ay);
  await f.up(0);
  await wait(100);
  ok(edge < 24 && (await shown()) === was3, `from the screen's edge (${edge.toFixed(0)}px in), nothing: that's the phone's own way back`);
  const was4 = await shown();
  await pa.mouse.move(200, ay);
  await pa.mouse.down();
  await pa.mouse.move(220, ay + 50);
  await pa.mouse.move(240, ay + 100);
  await pa.mouse.up();
  await wait(100);
  ok((await shown()) === was4, "40px across and 100px down: mostly down, nothing");

  // 6. a mouse: once a click
  await key(pa, "9");
  ok((await shown()) === was4 + "9", `a mouse click on 9: once (${await shown()})`);

  await pa.screenshot({ path: join(out, "keys-zh-390x664.png") });
  const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
  ok(!found.length, `记一笔 with the ticks under its keys: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);

  // 7. a phone too small for 记一笔 to fit (it scrolls): a tap still goes in once; a scroll that starts on a key types nothing
  await pa.setViewportSize({ width: 390, height: 480 });
  await wait(300);
  const scrolls = (await pa.evaluate("document.scrollingElement.scrollHeight - innerHeight")) as number;
  if (scrolls > 20) {
    const was5 = await shown();
    await pa.evaluate("window.scrollTo(0, document.scrollingElement.scrollHeight)");
    await wait(200);
    await tap("7");
    ok((await shown()) === was5 + "7", `on a page that scrolls, a tap on 7 goes in once (${await shown()})`);
    const top = (await pa.evaluate("window.scrollY")) as number;
    const [x5, y5] = await centre("5");
    await f.down(0, x5, y5);
    for (let i = 1; i <= 8; i++) {
      await f.move(0, x5, y5 + i * 12);
      await wait(16);
    }
    await f.up(0);
    await wait(500);
    const moved = (await pa.evaluate("window.scrollY")) as number;
    ok((await shown()) === was5 + "7" && moved < top, `a drag down that starts on 5 scrolls the page (${top} → ${moved}) and types nothing (${await shown()})`);
  } else ok(false, `记一笔 scrolls on a phone 480px tall (by ${scrolls}px)`);
  await a.close();
}
// ---------- amount: one that is there already, changed (Steve, 2027-01-01: 扫了小票就没办法再改金额) ----------
async function retyping() {
  if (!local) {
    console.log("amount: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const flat = (x: string | null) => (x ?? "").replace(/\s+/g, " ").trim();
  for (const [lang, w, h] of [["zh", 390, 664], ["en", 320, 568]] as const) {
    const T = (k: Word, fill?: Record<string, string | number>) => say(lang, k, fill);
    const at = `${lang} ${w}x${h}`;
    const a = await phone(w, h, "zh");
    const pa = await open(a, true);
    await start(pa, "跨年", ["小北", "小李", "小美"]);
    await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
    if (lang === "en") {
      await pa.evaluate(`localStorage.setItem("lazysusan.settings.v1", ${JSON.stringify(JSON.stringify({ lang, players: [], sound: false, music: false, customPenalty: "" }))})`);
      await pa.reload();
    }
    const btn = (k: Word) => pa.getByRole("button", { name: T(k), exact: true });
    await btn("addExpense").waitFor();
    const shown = async () => flat(await amountShown(pa));
    const attach = (text: string) => pa.locator(".split-note-row input[type=file]").setInputFiles({ name: "receipt.pdf", mimeType: "application/pdf", buffer: aPdf(text) });
    const pick = pa.locator(".split-add-pick");
    const picked = async () => (await pick.getAttribute("aria-pressed")) === "true";
    const back = () => pa.locator(".split-key.is-back").click();
    const sheets = () => pa.locator("dialog[open]").count();
    const gone = () => pa.locator(".split-keys").waitFor({ state: "hidden" });
    /** a finger on the digits themselves */
    const tapAmount = async () => {
      const b = (await pa.locator(".split-figure-said").boundingBox())!;
      await pa.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      await pa.waitForTimeout(120);
    };
    const later = () => pa.waitForTimeout(450);
    /** where the faces and the keys are */
    const spots = async () => (await pa.evaluate(`[".split-strip", ".split-keys"].map((q) => Math.round(document.querySelector(q).getBoundingClientRect().top))`)) as number[];

    // 1. read off a receipt: a digit takes its place, the next go on from that, and nothing under it moves
    await btn("addExpense").click();
    await attach("receipt:128.46 CAD Green Market tax=6.80");
    const line = pa.locator(".split-add-extras");
    await line.filter({ hasText: "Green Market" }).waitFor({ timeout: 15_000 });
    const was = await spots();
    await pa.waitForTimeout(300);
    await key(pa, "1");
    const one = { says: await shown(), at: await spots(), line: await line.isVisible() };
    await type(pa, "30.5");
    ok(one.says === "$1" && (await shown()) === "$130.5", `${at}: a receipt's $128.46, and 1 pressed: ${one.says}; 30.5 after it: ${await shown()}`);
    ok(one.at.join() === was.join() && (await spots()).join() === was.join() && !one.line && (await line.isVisible()), `${at}: less than its tax so far, that line is unseen and keeps its place: the faces and the keys stay where they were (${was.join()}, ${one.at.join()}, ${(await spots()).join()})`);
    for (let i = 0; i < 5; i++) await back();
    ok((await shown()) === "$128.46" && flat(await line.textContent()).includes("Green Market"), `${at}: all of it deleted again, one at a time: the receipt's amount is back (${await shown()})`);

    // 2. tapped: picked, and no sheet; a digit takes its place, delete takes all of it
    await tapAmount();
    ok((await picked()) && !(await sheets()), `${at}: a tap on the amount picks it, and opens nothing`);
    await pa.screenshot({ path: join(out, `amount-picked-${at.replace(" ", "-")}.png`) });
    await tapAmount();
    ok(await picked(), `${at}: a second tap right after the first is the same gesture: still picked`);
    await later();
    await tapAmount();
    ok(!(await picked()), `${at}: tapped again later: let go`);
    await later();
    await tapAmount();
    await back();
    ok(!/[1-9]/.test(await shown()) && !(await pick.count()), `${at}: picked and delete: all of it gone (${await shown()})`);
    await type(pa, "7");
    await back();
    ok(!/[1-9]/.test(await shown()), `${at}: and it stays gone`);

    // 3. typed here in full: a digit more has nowhere to go, and it says so
    await type(pa, "86.40");
    const before = await pa.locator(".split-figure-said.is-stuck").count();
    await key(pa, "5");
    ok(!before && (await shown()) === "$86.40" && (await pa.locator(".split-figure-said.is-stuck").count()) === 1, `${at}: $86.40 typed and 5 more: it stays, and shakes`);
    await tapAmount();
    await key(pa, "9");
    ok((await shown()) === "$9" && !(await picked()), `${at}: picked, 9 takes its place`);
    await back();
    ok((await shown()) === "$86.40", `${at}: and deleted, $86.40 is back`);
    await pa.locator(".split-key.is-plus").click();
    await key(pa, "5");
    ok((await shown()) === "$91.40", `${at}: + goes on from it (${await shown()})`);

    // 4. a mouse that swipes across it deletes a digit and picks nothing
    await back();
    await back();
    const box = (await pa.locator(".split-figure-said").boundingBox())!;
    const y = box.y + box.height / 2;
    await pa.mouse.move(w * 0.7, y);
    await pa.mouse.down();
    await pa.mouse.move(w * 0.5, y + 2, { steps: 3 });
    await pa.mouse.move(w * 0.35, y + 2, { steps: 2 });
    await pa.mouse.up();
    await pa.waitForTimeout(150);
    ok((await shown()) === "$86.4" && !(await picked()), `${at}: a swipe across it deletes its last digit, and picks nothing (${await shown()})`);

    // 5. picked, and on to something else: let go
    await tapAmount();
    const first = await picked();
    await pa.locator("button.split-head").first().click();
    await pa.locator("dialog[open]").waitFor();
    await pa.keyboard.press("Escape");
    await closed(pa);
    ok(first && !(await picked()), `${at}: picked, and then who paid looked at: let go`);
    const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${at}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
    await btn("done").click();
    await gone();

    // 6. saved, and opened again: the same, and saved it is the new one, on the server too
    await pa.locator("button.split-row").first().click();
    await pa.locator(".split-keys").waitFor();
    ok((await shown()) === "$86.40", `${at}: opened again: ${await shown()}`);
    await type(pa, "112.3");
    ok((await shown()) === "$112.3", `${at}: typed over: ${await shown()}`);
    // (the line under it is the details' own, and the amount isn't)
    const under = (await line.boundingBox())!;
    const fig = (await pick.boundingBox())!;
    ok(under.height >= 44 && fig.height >= 44 && under.y + 1 >= fig.y + fig.height - 13, `${at}: the amount ${Math.round(fig.height)}px to tap, the line under it ${Math.round(under.height)}px, each its own`);
    await pa.touchscreen.tap(w / 2, under.y + under.height - 12);
    await pa.locator("dialog[open]").waitFor();
    const tax = pa.getByRole("dialog").getByLabel(T("extrasTax"), { exact: true });
    ok((await tax.inputValue()) === "6.80", `${at}: a tap on the line opens the details, its tax there (${await tax.inputValue()})`);
    const days = await pa.evaluate(`[...document.querySelectorAll("dialog[open] .split-day-line .ui-pill")].map((p) => Math.round(p.getBoundingClientRect().height))`) as number[];
    ok(days.length === 2 && days.every((d) => d === 44), `${at}: 今天 and 昨天 each on one line (${days.join()})`);
    await pa.screenshot({ path: join(out, `amount-details-${at.replace(" ", "-")}.png`) });
    // (a field come to with an amount in it: what is typed takes its place)
    await tax.scrollIntoViewIfNeeded();
    await tax.click();
    await pa.waitForTimeout(120);
    await pa.keyboard.type("5.35");
    ok((await tax.inputValue()) === "5.35", `${at}: its tax typed over (${await tax.inputValue()})`);
    await pa.keyboard.press("Escape");
    await closed(pa);
    // (and by amounts, somebody's part)
    await pa.locator("button.split-head").nth(1).click();
    await pa.getByRole("radio", { name: T("amounts"), exact: true }).click();
    const part = pa.getByRole("dialog").getByLabel(T("amountFor", { who: "小北" }), { exact: true });
    await part.fill("40.25");
    await part.blur();
    await part.click();
    await pa.waitForTimeout(120);
    await pa.keyboard.type("30");
    ok((await part.inputValue()) === "30", `${at}: somebody's part typed over (${await part.inputValue()})`);
    await pa.getByRole("dialog").getByRole("radio", { name: T("evenly"), exact: true }).click();
    await pa.keyboard.press("Escape");
    await closed(pa);
    await btn("saveChanges").click();
    await gone();
    const id = (await keptBy(pa)).held[0].server.id;
    const k = (await keptBy(pa)).held[0].key;
    await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].waiting.length === 0`);
    const there = (await pa.evaluate(`fetch("/split/api/ledgers/${id}", { headers: { "x-split-key": ${JSON.stringify(k)} } }).then((r) => r.json())`)) as { ledger: { entries: { amount: number; tax?: number }[] } };
    ok(there.ledger.entries[0].amount === 11230 && there.ledger.entries[0].tax === 535, `${at}: saved: $112.30 with $5.35 tax, on the server too (${JSON.stringify(there.ledger.entries.map((e) => [e.amount, e.tax]))})`);

    // 7. paid in another currency: the same, and its line is the rate's
    await btn("addExpense").click();
    await attach("receipt:3200 JPY Ichiran Ramen");
    await pa.locator(".split-add-comes").waitFor({ timeout: 15_000 });
    await type(pa, "28");
    ok((await shown()) === "JP¥28", `${at}: a receipt in yen typed over (${await shown()})`);
    await type(pa, "00");
    const rate = (await pa.locator(".split-add-comes").boundingBox())!;
    await pa.touchscreen.tap(w / 2, rate.y + rate.height - 12);
    await pa.locator("dialog[open]").waitFor();
    const field = pa.getByRole("dialog").locator(".split-rate input");
    await field.click();
    await pa.waitForTimeout(120);
    await pa.keyboard.type("0.01");
    ok((await field.inputValue()) === "0.01" && (await shown()) === "JP¥2,800", `${at}: its line opens the rate, and the rate is typed over (${await field.inputValue()})`);
    await pa.keyboard.press("Escape");
    await closed(pa);
    await pa.screenshot({ path: join(out, `amount-yen-${at.replace(" ", "-")}.png`) });
    await btn("close").first().click();
    await gone();

    // 8. 几张小票: each row's amount, typed over
    await pa.locator("input[type=file][multiple]").first().setInputFiles(["receipt:18.20 CAD Blenz", "receipt:64.10 CAD Nando's"].map((x, i) => ({ name: `r${i}.pdf`, mimeType: "application/pdf", buffer: aPdf(x) })));
    const row = pa.locator(".split-batch-amount input").first();
    await row.waitFor({ timeout: 20_000 });
    await pa.waitForTimeout(600);
    await row.click();
    await pa.waitForTimeout(120);
    await pa.keyboard.type("19.05");
    ok((await row.inputValue()) === "19.05", `${at}: a row of several receipts typed over (${await row.inputValue()})`);
    await a.close();
  }
}
/** The keypad's keys in the order they are drawn (parts.tsx). */
const KEYS_AT = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back", "+"];

// ---------- swipe: an expense's row slid aside ----------
/** One finger on the screen through the browser's own input (a phone's touch screen). */
const oneFinger = async (page: Page) => {
  const cdp = await page.context().newCDPSession(page);
  let at: [number, number] = [0, 0];
  const send = (type: "touchStart" | "touchMove" | "touchEnd") => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: at[0], y: at[1] }] });
  return {
    down: async (x: number, y: number) => {
      at = [x, y];
      await send("touchStart");
    },
    to: async (x: number, y: number, steps: number, ms: number) => {
      const [x0, y0] = at;
      for (let i = 1; i <= steps; i++) {
        if (ms) await new Promise((r) => setTimeout(r, ms));
        at = [x0 + ((x - x0) * i) / steps, y0 + ((y - y0) * i) / steps];
        await send("touchMove");
      }
    },
    up: () => send("touchEnd"),
  };
};
/** How far across a row's face is shown. */
const faceX = (el: Element) => {
  const t = getComputedStyle(el).transform;
  return t === "none" ? 0 : new DOMMatrix(t).m41;
};

async function swiping() {
  if (!local) {
    console.log("swipe: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const a = await phone(390, 664, "zh", "no-preference");
  const pa = await open(a, true);
  await start(pa, "左滑", ["阿甲", "阿乙"]);
  for (const n of ["1200", "3400", "560", "780", "910", "2300"]) await spend(pa, n);
  const rows = pa.locator(".split-swipe");
  ok((await rows.count()) === 6, `six expenses, six rows that slide (${await rows.count()})`);
  const face = (i: number) => rows.nth(i).locator(".split-swipe-face");
  const xOf = (i: number) => face(i).evaluate(faceX);
  const width = (await rows.nth(0).locator(".split-swipe-acts").evaluate((el) => (el as HTMLElement).offsetWidth)) as number;

  // 1. once on a phone, the top row slides a little aside and back, to show it can (it already has, under the last 记一笔: shown again)
  await pa.evaluate(`localStorage.removeItem("changle.split.swipeHint")`);
  await pa.reload();
  await rows.first().waitFor();
  // (watched for two seconds, a frame at a time: how far aside it went)
  const nudged = (await pa.evaluate(`new Promise((done) => { let least = 0; const t0 = performance.now(); const look = () => { const el = document.querySelector(".split-swipe-face"); const t = el ? getComputedStyle(el).transform : "none"; least = Math.min(least, t === "none" ? 0 : new DOMMatrix(t).m41); if (performance.now() - t0 < 2000) requestAnimationFrame(look); else done(least); }; look(); })`)) as number;
  const after = await xOf(0);
  const hinted = await pa.evaluate(`localStorage.getItem("changle.split.swipeHint")`);
  ok(nudged < -5 && Math.abs(after) < 0.5 && hinted === "1", `the first time, the top row slides aside a little (${nudged.toFixed(0)}px) and back (${after.toFixed(1)}px), and the phone remembers it showed it`);
  await pa.reload();
  await rows.first().waitFor();
  await wait(900);
  ok(Math.abs(await xOf(0)) < 0.5, "...and not a second time");

  const f = await oneFinger(pa);
  // (a row in the middle of the screen, clear of the dock at its foot)
  const boxOf = async (i: number, centre = true) => {
    if (centre) {
      await face(i).evaluate((el) => el.scrollIntoView({ block: "center" }));
      await wait(250);
    }
    return (await face(i).boundingBox())!;
  };

  // 2. followed across, thrown open: the buttons in reach; the others behind closed rows out of reach
  let b = await boxOf(1);
  let [x, y] = [b.x + b.width - 40, b.y + b.height / 2];
  await f.down(x, y);
  await f.to(x - 60, y, 6, 16);
  await wait(50);
  const mid = await xOf(1);
  ok(Math.abs(mid + 60) <= 1.5, `slid 60px toward the start, the row is 60px aside (${mid.toFixed(1)})`);
  await f.to(x - 140, y, 2, 0);
  await f.up();
  await wait(600);
  const opened = await xOf(1);
  const reach = (await pa.evaluate(`[...document.querySelectorAll(".split-swipe-acts")].map((a) => !a.inert)`)) as boolean[];
  ok(Math.abs(opened + width) < 0.5, `thrown, it opens: ${width}px aside, its buttons in sight (${opened.toFixed(1)})`);
  ok(reach.filter(Boolean).length === 1 && reach[1], `...its buttons in reach, and only its (${JSON.stringify(reach)})`);
  await pa.screenshot({ path: join(out, "swipe-open-zh-390x664.png") });
  const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
  ok(!found.length, `a row open: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);

  // 3. a tap on the open row closes it, and opens nothing. Right after the throw that opened it: a browser that saw the
  // throw as its own would swallow this tap (the row holds the page still while it slides, so it doesn't)
  await f.down(b.x + 100, y);
  await wait(40);
  await f.up();
  await wait(600);
  ok(Math.abs(await xOf(1)) < 0.5 && (await pa.locator(".split-keys").count()) === 0, "a tap on the open row: it closes, and 记一笔 doesn't open");

  // (slid back from its buttons, where a finger may well start: it closes, and neither of them was pressed)
  await f.down(x, y);
  await f.to(x - 150, y, 3, 0);
  await f.up();
  await wait(600);
  const act = (await rows.nth(1).locator(".split-swipe-act").first().boundingBox())!;
  await f.down(act.x + act.width / 2, act.y + act.height / 2);
  await f.to(act.x + act.width / 2 + 150, act.y + act.height / 2, 8, 16);
  await f.up();
  await wait(600);
  ok(Math.abs(await xOf(1)) < 0.5 && (await pa.locator(".split-keys").count()) === 0 && (await rows.count()) === 6, `slid back from 再记一笔: closed (${(await xOf(1)).toFixed(1)}px), and nothing pressed`);

  // 4. let go a little way across: back it goes; and the drag didn't open the expense
  await f.down(x, y);
  await f.to(x - 30, y, 3, 16);
  await wait(120);
  await f.up();
  await wait(600);
  ok(Math.abs(await xOf(1)) < 0.5 && (await pa.locator(".split-keys").count()) === 0, "slid 30px and put down: back it goes, and 记一笔 doesn't open");

  // 5. one open at a time
  await f.down(x, y);
  await f.to(x - 150, y, 3, 0);
  await f.up();
  await wait(500);
  const b2 = await boxOf(2, false);
  await f.down(b2.x + b2.width - 40, b2.y + b2.height / 2);
  await f.to(b2.x + b2.width - 190, b2.y + b2.height / 2, 3, 0);
  await f.up();
  await wait(600);
  ok(Math.abs(await xOf(1)) < 0.5 && Math.abs((await xOf(2)) + width) < 0.5, "another row opened: the first one closed");

  // 6. Esc closes it; and a scroll does
  await pa.keyboard.press("Escape");
  await wait(600);
  ok(Math.abs(await xOf(2)) < 0.5, "Esc: it closes");
  await f.down(b2.x + b2.width - 40, b2.y + b2.height / 2);
  await f.to(b2.x + b2.width - 190, b2.y + b2.height / 2, 3, 0);
  await f.up();
  await wait(500);
  await pa.evaluate("window.scrollBy(0, 30)");
  await wait(600);
  ok(Math.abs(await xOf(2)) < 0.5, "the page scrolled: it closes");
  await pa.evaluate("window.scrollTo(0, 0)");
  await wait(300);

  // 7. up and down on a row is the page's: the row stays where it is
  b = await boxOf(3);
  await f.down(b.x + 150, b.y + b.height / 2);
  await f.to(b.x + 160, b.y + b.height / 2 - 120, 8, 16);
  const still = await xOf(3);
  await f.up();
  await wait(300);
  ok(Math.abs(still) < 0.5, `a drag up on a row: the row doesn't move (${still.toFixed(1)})`);
  await pa.evaluate("window.scrollTo(0, 0)");
  await wait(300);

  // 8. from the screen's edge: the phone's way back, not the row's
  b = await boxOf(0);
  const ex = Math.max(b.x + 2, 4);
  await f.down(ex, b.y + b.height / 2);
  await f.to(ex + 120, b.y + b.height / 2, 6, 16);
  const edge = await xOf(0);
  await f.up();
  await wait(400);
  ok(ex <= 24 && Math.abs(edge) < 0.5, `from the screen's edge (${ex.toFixed(0)}px in): the row doesn't move`);

  // 9. 删除: gone at once, said with 撤销; 撤销 brings it back
  const count = await rows.count();
  b = await boxOf(0);
  [x, y] = [b.x + b.width - 40, b.y + b.height / 2];
  await f.down(x, y);
  await f.to(x - 160, y, 3, 0);
  await f.up();
  await wait(500);
  await rows.nth(0).locator(".split-swipe-act.is-delete").click();
  await pa.locator(".ui-toast", { hasText: t("expenseDeleted") }).waitFor();
  ok((await rows.count()) === count - 1, `删除: the row is gone at once (${count} → ${await rows.count()}), and 已删除 says so`);
  await button(pa, "undo").click();
  await pa.waitForFunction(`document.querySelectorAll(".split-swipe").length === ${count}`);
  ok(true, "...and 撤销 brings it back");

  // 10. 再记一笔: 记一笔 for a new one like it, today; saved, a row more
  const amountWas = (await rows.nth(0).locator(".split-row-amount").innerText()).trim();
  b = await boxOf(0);
  [x, y] = [b.x + b.width - 40, b.y + b.height / 2];
  await f.down(x, y);
  await f.to(x - 160, y, 3, 0);
  await f.up();
  await wait(500);
  await rows.nth(0).locator(".split-swipe-act.is-again").click();
  await pa.locator(".split-keys").waitFor();
  const amt = ((await amountShown(pa)) ?? "").trim();
  const title = (await pa.locator(".split-bar-title").innerText()).trim();
  ok(amt === amountWas && title === t("addExpense"), `再记一笔: 记一笔 for a new one, the same amount (${amt}, the row said ${amountWas}), titled ${title}`);
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await pa.waitForFunction(`document.querySelectorAll(".split-swipe").length === ${count + 1}`);
  ok(true, "...saved: a row more");

  // 11. 再记一笔 from 记一笔 too (an expense opened to change it)
  await rows.nth(2).locator(".split-row").click();
  await pa.locator(".split-keys").waitFor();
  const changing = ((await amountShown(pa)) ?? "").trim();
  await pa.getByRole("button", { name: t("again"), exact: true }).click();
  await wait(300);
  ok((await pa.locator(".split-bar-title").innerText()).trim() === t("addExpense") && ((await amountShown(pa)) ?? "").trim() === changing, "记一笔 changing one, 再记一笔: a new one like it, the same amount");
  await pa.goBack();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });

  // 12. a mouse drags it too, and the click that ends the drag opens nothing
  b = await boxOf(1);
  [x, y] = [b.x + b.width - 40, b.y + b.height / 2];
  await pa.mouse.move(x, y);
  await pa.mouse.down();
  for (let i = 1; i <= 3; i++) await pa.mouse.move(x - i * 55, y);
  await pa.mouse.up();
  await wait(600);
  const mx = await xOf(1);
  const mk = await pa.locator(".split-keys").count();
  ok(Math.abs(mx + width) < 0.5 && mk === 0, `a mouse drags it open (${mx.toFixed(1)}), and the click it ends with opens nothing (${mk ? "记一笔 opened" : "nothing opened"})`);
  await pa.keyboard.press("Escape");
  await wait(500);
  await a.close();

  // 13. with less motion: still in the finger; let go, simply open or shut
  const c = await phone(390, 664, "zh", "reduce");
  const pc = await open(c, true);
  await start(pc, "少动", ["阿甲", "阿乙"]);
  await spend(pc, "1200");
  // (time for the top row to show it slides, were it to: with less motion it doesn't)
  await wait(1200);
  const g = await oneFinger(pc);
  const fc = pc.locator(".split-swipe-face").first();
  const bc = (await fc.boundingBox())!;
  const [cx, cy] = [bc.x + bc.width - 40, bc.y + bc.height / 2];
  await g.down(cx, cy);
  await g.to(cx - 50, cy, 5, 16);
  await wait(50);
  const held = await fc.evaluate(faceX);
  await g.to(cx - 160, cy, 2, 0);
  await g.up();
  await wait(50);
  const at = await fc.evaluate(faceX);
  ok(Math.abs(held + 50) <= 1.5 && Math.abs(at + width) < 0.5, `with less motion it still follows the finger (${held.toFixed(1)}), and let go it is simply open (${at.toFixed(1)} 50ms on)`);
  ok((await pc.evaluate(`localStorage.getItem("changle.split.swipeHint")`)) === null, "...and with less motion, the top row never showed it slides");
  await c.close();
}

// ---------- motion: pages turning, the tabs' ink ----------
/**
 * Pages turn (turns.ts): starting a ledger and opening one from the list go deeper, the bar's back goes
 * back, 记一笔 comes up and goes down; the phone's own back makes no turn of ours. Between 账目 and 结清
 * the ink slides under the tab chosen and the panel comes from that side. With less motion, none of it.
 */
async function turning() {
  if (!local) {
    console.log("motion: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const a = await phone(390, 664, "zh", "no-preference");
  // (every turn the page asks the browser for, in order, by the way it goes)
  await a.addInitScript(() => {
    const w = window as unknown as { turns: string[] };
    w.turns = [];
    const d = document as Document & { startViewTransition?: (u: () => unknown) => unknown };
    const own = d.startViewTransition?.bind(document);
    if (own)
      d.startViewTransition = (u) => {
        w.turns.push(document.documentElement.dataset.splitTurn ?? "?");
        return own(u);
      };
  });
  const pa = await open(a, true);
  const turns = () => pa.evaluate("window.turns.join(' ')") as Promise<string>;
  const still = () => pa.evaluate("!document.documentElement.dataset.splitTurn") as Promise<boolean>;
  const ink = () => pa.evaluate(`(() => { const i = document.querySelector(".split-tab-ink").getBoundingClientRect(); const t = document.querySelector('.split-tabs .ui-tab[aria-selected="true"]').getBoundingClientRect(); return [i.left - t.left, i.width - t.width]; })()`) as Promise<number[]>;

  await start(pa, "转场", ["阿甲", "阿乙"]);
  await nap(800);
  ok((await turns()) === "next" && (await still()), `starting a ledger turns the page deeper (${await turns()}), and the turn is over`);
  await button(pa, "addExpense").click();
  await pa.locator(".split-keys").waitFor();
  await nap(700);
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await nap(700);
  ok((await turns()) === "next up down", `记一笔 comes up, and goes back down (${await turns()})`);
  // a tap on 记一笔 again as the one just closed is still going down: taken by the page under it
  await button(pa, "addExpense").click();
  await pa.locator(".split-keys").waitFor();
  await nap(700);
  await button(pa, "close").first().click();
  const dock = (await button(pa, "addExpense").boundingBox())!;
  const during = (await pa.evaluate("!!document.activeViewTransition")) as boolean;
  await pa.mouse.click(dock.x + dock.width / 2, dock.y + dock.height / 2);
  await pa.locator(".split-keys").waitFor({ timeout: 3000 }).catch(() => undefined);
  const again = await pa.locator(".split-keys").isVisible();
  ok(during && again, `记一笔 tapped again while the last one was still going down (${during ? "turning" : "already turned"}): it opens`);
  await nap(700);
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await nap(700);

  // the tabs: the ink slides under the one chosen; the panel comes from that side
  let [dl, dw] = await ink();
  ok(Math.abs(dl) < 1 && Math.abs(dw) < 1, `the ink is under 账目 (${dl.toFixed(1)}, ${dw.toFixed(1)})`);
  await pa.getByRole("tab", { name: t("settle") }).click();
  await nap(40);
  const mid = await ink();
  await nap(700);
  [dl, dw] = await ink();
  ok(mid[0] < -2 && Math.abs(dl) < 1 && Math.abs(dw) < 1 && (await pa.locator("#split-settle.is-from-end").count()) === 1, `结清: the ink slides over (${mid[0].toFixed(0)}px short of it 40ms in) and ends under it; the panel comes from the end`);
  await pa.getByRole("tab", { name: t("expenses") }).click();
  await nap(700);
  ok((await pa.locator("#split-list.is-from-start").count()) === 1 && Math.abs((await ink())[0]) < 1 && (await turns()) === "next up down up down up down", "账目 again: the panel comes from the start, the ink under it; tabs turn no page");

  // the bar's back, a ledger's card, the phone's own back
  await button(pa, "back").first().click();
  await nap(60);
  await pa.screenshot({ path: join(out, "motion-turning-zh-390x664.png") });
  await button(pa, "start").waitFor();
  await nap(800);
  ok((await turns()) === "next up down up down up down back" && (await still()), `the bar's back turns the page back (${await turns()})`);
  await pa.locator("a.split-ledger").first().click();
  await nap(60);
  // (nothing between the turn's start and the tap: a picture taken here took longer than the turn, 2026-12-21)
  // a finger mid-turn: the turn ends at once (going deeper, the page was still coming: nothing pressed)
  const midTurn = (await pa.evaluate("!!document.activeViewTransition")) as boolean;
  await pa.mouse.click(200, 400);
  const ended = (await pa.evaluate("!document.activeViewTransition")) as boolean;
  ok(midTurn && ended && (await pa.locator("dialog[open]").count()) === 0 && (await pa.locator(".split-keys").count()) === 0, "a tap while a ledger is still turning in: the turn ends there and then, and nothing is pressed");
  await button(pa, "addExpense").waitFor();
  await nap(700);
  ok((await turns()) === "next up down up down up down back next", `a ledger's card opens it deeper (${await turns()})`);
  await pa.goBack();
  await button(pa, "start").waitFor();
  await nap(800);
  ok((await turns()) === "next up down up down up down back next" && (await still()), "the phone's own back: no turn of ours (it has its own)");

  // with less motion: none of it
  await pa.emulateMedia({ reducedMotion: "reduce" });
  await pa.locator("a.split-ledger").first().click();
  await button(pa, "addExpense").waitFor();
  await button(pa, "addExpense").click();
  await pa.locator(".split-keys").waitFor();
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await pa.getByRole("tab", { name: t("settle") }).click();
  await nap(40);
  const jump = await ink();
  const sliding = (await pa.evaluate(`document.querySelector("#split-settle").getAnimations().filter((x) => x.playState === "running").length`)) as number;
  ok((await turns()) === "next up down up down up down back next" && Math.abs(jump[0]) < 1 && sliding === 0, `with less motion: no turns, the ink under 结清 at once (${jump[0].toFixed(1)}), the panel just there (${sliding} moving)`);
  await a.close();
}

// ---------- enter: the keyboard's 下一项 and 完成; a phone just signed in ----------
/**
 * The keyboard's Enter (keys.ts, T5): starting a ledger 账本名 → 你的名字 → 还有谁; 详情 down its four
 * lines, the last one 完成; the tip and the tax 完成; a reminder's phone → its email → 完成, sending
 * nothing. While an input method puts words together, Enter does none of it. Then (T6, N1): a phone
 * just signed in with no ledgers on it says it is looking, then that it couldn't, with 重试, which finds
 * what there is.
 */
async function ticketing() {
  if (!local) {
    console.log("ticket: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  // (a share sheet that keeps what it was given; as a script of its own, for the page has no helpers)
  await a.addInitScript(`
    window.shared = [];
    Object.defineProperty(navigator, "canShare", { configurable: true, value: (d) => !!(d && d.files && d.files.length) });
    Object.defineProperty(navigator, "share", { configurable: true, value: async (d) => { for (const f of d.files || []) window.shared.push([f.name, f.type, f.size]); } });
  `);
  const pa = await open(a, true);
  await button(pa, "start").click();
  const sheet = pa.locator("dialog[open]");
  await sheet.locator("input").nth(0).fill("惠斯勒周末");
  await nameMe(sheet, "Steve");
  await sheet.locator("#split-who-else").fill("阿甲、阿乙");
  await sheet.getByRole("button", { name: t("startIt"), exact: true }).click();
  const img = sheet.locator(".split-picture img");
  const make = async () => {
    await sheet.getByRole("button", { name: t("asPicture"), exact: true }).click({ timeout: 15_000 });
    await img.waitFor({ timeout: 15_000 });
    return img.evaluate((e) => ({ w: (e as HTMLImageElement).naturalWidth, h: (e as HTMLImageElement).naturalHeight, alt: (e as HTMLImageElement).alt, src: (e as HTMLImageElement).src }));
  };
  const invitation = async () => {
    const h = (await keptBy(pa)).held[0];
    return `${base}/split/${h.server.id}?from=qr#k=${h.key}`;
  };
  const first = await make();
  writeFileSync(join(out, "ticket-zh.png"), Buffer.from(first.src.split(",")[1], "base64"));
  ok(first.w === 1080 && first.h === 1440 && first.alt === ["惠斯勒周末", say("zh", "invitedBy", { who: "Steve" }), t("ticketScan"), t("ticketHow")].join("\n"), `存成图: a ticket, ${first.w}x${first.h}, that says ${first.alt.split("\n").join(" / ")}`);
  ok(scanned(first.src) === (await invitation()) && !first.alt.includes("#k="), "its code, read back, is the invitation itself; the key is nowhere in its words");
  ok((await sheet.locator(".split-invite-who").innerText()) === t("ticketWho"), "and the sheet says who to send it to");
  await pa.screenshot({ path: join(out, "ticket-sheet-zh.png") });
  const axe = await new AxeBuilder({ page: pa }).include("dialog[open]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  ok(!axe.violations.length, `axe finds nothing on it (${axe.violations.map((v) => v.id).join()})`);
  await sheet.getByRole("button", { name: t("pictureShare"), exact: true }).click();
  await pa.waitForFunction("window.shared.length === 1");
  const [file] = (await pa.evaluate("window.shared")) as [string, string, number][];
  ok(/\.png$/.test(file[0]) && file[1] === "image/png" && file[2] > 100_000, `发给朋友 hands the phone the picture (${file.join(", ")})`);
  await pa.keyboard.press("Escape");
  await img.waitFor({ state: "detached" });
  ok((await pa.locator("dialog[open]").count()) === 1 && (await sheet.locator(".split-ticket").isVisible()), "closed: the invitation is back");
  await pa.keyboard.press("Escape");
  await closed(pa);
  ok((await pa.locator(".split-checklist li").nth(1).locator(".ui-visually-hidden").textContent()) === t("stepDone"), "and closed again, the new ledger's list has 叫朋友进来 ticked: a picture sent is an invitation sent");
  // a new invitation: the picture is of the new one
  await button(pa, "more").click();
  await pa.getByRole("button", { name: re(t("rekey")) }).click();
  await sheet.getByRole("button", { name: t("rekeyYes"), exact: true }).click();
  await sheet.getByText(t("rekeyDone")).waitFor({ timeout: 8000 });
  const second = await make();
  const now = scanned(second.src);
  ok(now === (await invitation()) && now !== scanned(first.src), "after 换邀请链接, a new picture with the new invitation in its code");
  await a.close();

  // WeChat's own browser: no share sheet; the picture is held to send it or save it
  const w = await phone(390, 664, "zh");
  await w.addInitScript(`
    const ua = navigator.userAgent;
    Object.defineProperty(Navigator.prototype, "userAgent", { configurable: true, get: () => ua + " MicroMessenger/8.0.47(0x18002f2c) NetType/WIFI Language/zh_CN" });
  `);
  const pw = await open(w, true);
  await button(pw, "start").click();
  const held = pw.locator("dialog[open]");
  await held.locator("input").nth(0).fill("微信");
  await held.getByRole("button", { name: t("startIt"), exact: true }).click();
  await held.getByRole("button", { name: t("asPicture"), exact: true }).click({ timeout: 15_000 });
  await held.locator(".split-picture img").waitFor({ timeout: 15_000 });
  ok((await held.locator(".split-picture-hint.is-loud", { hasText: t("pictureHold") }).count()) === 1 && (await held.locator(".ui-sheet-footer .ui-button").count()) === 0, "in WeChat: hold the picture to send it, said over it, with no button that can't work there");
  await w.close();
}

// Nobody signed in (Steve, 2026-12-22: starting a ledger needs no account). The phone's ledgers are
// its own, and the server keeps a spare of them under a cookie the page never sees, for when the
// phone loses everything it kept, as an iPhone does by itself after a week of Safari without a visit.
async function owning() {
  if (!local) {
    console.log("own: skipped (it starts ledgers, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true, false);
  const sheet = pa.locator("dialog[open]");
  const spare = async (page: Page) =>
    ((await page.evaluate(`fetch("/split/api/phone/ledgers").then((r) => r.json())`)) as { ledgers: { id: string; key: string; owner?: string; me?: string }[] }).ledgers;
  /** Everything a page can keep, gone: what Safari does. (The cookies stay: only the server sets those.) */
  const wipe = async (page: Page) => {
    await page.evaluate("localStorage.clear(), sessionStorage.clear()");
    await page.goto(`${base}/split`);
  };
  const made = (page: Page, n: number) => page.waitForFunction(`(JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)}) ?? "{}").held ?? []).filter((h) => h.made && !h.waiting.length).length === ${n}`, undefined, { timeout: 10_000 });

  ok((await pa.locator(".split-first-actions .ui-button-primary").allInnerTexts()).join() === t("start") && (await button(pa, "guide").count()) === 1 && (await button(pa, "signInMine").count()) === 1,
    "a phone nobody is signed in on, with no ledgers: 开一个账本 is the one main button, with 怎么用 and the way back to an account's ledgers under it");
  ok((await a.cookies()).length === 0, "and no cookie for only looking");
  // the example's own button starts one just the same
  await pa.locator(".split-practice .split-ledger").first().click();
  await button(pa, "sampleOwn").click();
  await sheet.locator("#split-who-me").waitFor();
  ok((await pa.locator("#si-email").count()) === 0, "开自己的, on an example: the sheet opens, and nobody is asked to sign in");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await pa.goto(`${base}/split`);

  await button(pa, "start").click();
  await sheet.locator("input").nth(0).fill("惠斯勒周末");
  ok((await sheet.locator("#split-who-me").count()) === 1 && (await sheet.getByRole("button", { name: t("startIt"), exact: true }).isDisabled()), "a phone the site has no name for: yours is asked for");
  await sheet.locator("#split-who-me").fill("Steve");
  await sheet.locator("#split-who-else").fill("小王、阿美");
  await sheet.getByRole("button", { name: t("startIt"), exact: true }).click();
  await sheet.locator(".split-qr").waitFor({ timeout: 15_000 });
  await made(pa, 1);
  const first = (await keptBy(pa)).held[0];
  const id = first.server.id;
  ok(first.made && !!first.owner && first.acct === undefined && !(await signedAs(pa)) && (await onServer(pa, id, first.key)).ledger.name === "惠斯勒周末", "started, nobody signed in: it is on the server, with its invitation up, and this phone is its owner");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await pa.waitForTimeout(500);
  const jar = (await a.cookies()).filter((c) => c.name === "split_phone");
  const kept = await spare(pa);
  ok(jar.length === 1 && jar[0].httpOnly && jar[0].path === "/split/api" && jar[0].expires * 1000 > Date.now() + 360 * 86_400_000 && !String(await pa.evaluate("document.cookie")).includes("split_phone"), `the phone has its cookie, good for over a year, and no script of the page can see it (${jar.map((c) => `${c.path}, ${Math.round((c.expires * 1000 - Date.now()) / 86_400_000)} days, httpOnly ${c.httpOnly}`).join("; ") || "none"})`);
  ok(kept.length === 1 && kept[0].id === id && kept[0].key === first.key && kept[0].owner === first.owner && kept[0].me === (await keptBy(pa)).me[id], "and the server has the spare: the key, the owner's key, and who they are");

  // ⋯: signing in is offered where the account's photos would be; its owner locks it, with no account
  await spend(pa, "30");
  await spend(pa, "45");
  await button(pa, "more").click();
  ok((await sheet.getByRole("button", { name: re(t("signInHint")) }).count()) === 1 && (await sheet.getByRole("button", { name: re(t("storage")) }).count()) === 0, "⋯ offers signing in, in the place of an account's photo storage");
  await pa.screenshot({ path: join(out, "own-menu.png") });
  await sheet.getByRole("button", { name: re(t("lockIt")) }).click();
  await sheet.getByRole("button", { name: re(t("unlockIt")) }).click({ timeout: 8000 });
  await sheet.getByRole("button", { name: re(t("lockIt")) }).waitFor({ timeout: 8000 });
  ok((await onServer(pa, id, first.key)).ledger.entries.length === 2, "its owner locks it and opens it again");
  await pa.keyboard.press("Escape");
  await closed(pa);

  // the line under the list comes once there is something worth keeping
  await button(pa, "back").click();
  await pa.locator(MINE).waitFor();
  const early = await pa.locator(".split-keep").count();
  await button(pa, "start").click();
  await sheet.locator("#split-who-else").waitFor();
  ok((await sheet.locator("#split-who-me").count()) === 0 && (await sheet.locator(".split-party .ui-roster-name").allTextContents()).join() === "Steve", "the next one doesn't ask for the name again");
  await sheet.locator("input").nth(0).fill("周五火锅");
  await sheet.locator(".split-known-one").first().click();
  await sheet.getByRole("button", { name: t("startIt"), exact: true }).click();
  await pastInvite(pa);
  await spend(pa, "66");
  await made(pa, 2);
  await button(pa, "back").click();
  await pa.locator(".split-keep").waitFor();
  ok(early === 0 && (await pa.locator(MINE).count()) === 2, "two things recorded: nothing said about signing in; three: one line under the ledgers");
  await pa.waitForTimeout(500);
  await pa.screenshot({ path: join(out, "own-list.png") });

  // a friend's phone, by the invitation, nobody signed in there either
  const b = await phone(390, 664, "zh");
  const pb = await b.newPage();
  watch(pb, true);
  await pb.goto(`${base}/split/${id}#k=${first.key}`);
  await pb.locator(".split-who").getByRole("button", { name: re("小王") }).click();
  await pb.locator(".split-standing").waitFor();
  await pb.waitForTimeout(600);
  const theirs = await spare(pb);
  ok(theirs.length === 1 && theirs[0].owner === undefined && theirs[0].me === (await keptBy(pb)).me[id], "a friend who joined by the invitation has a spare too: the key and who they are, and no owner's key");
  ok(JSON.stringify(await spare(pa)) !== JSON.stringify(theirs), "(each phone its own)");

  // a week away: everything the pages kept is gone, on both
  const before = await keptBy(pa);
  // (what was on the screen on the way, looked at every time it changed)
  await pa.addInitScript(`window.greeted = 0; new MutationObserver(() => { if (document.querySelector(".split-first-actions")) window.greeted++; }).observe(document, { childList: true, subtree: true });`);
  await wipe(pa);
  await pa.locator(MINE).nth(1).waitFor({ timeout: 10_000 });
  ok((await pa.evaluate("window.greeted")) === 0, `coming back with nothing kept: nobody is greeted as someone new on the way (${await pa.evaluate("window.greeted")} times)`);
  const after = await keptBy(pa);
  ok(after.held.map((h) => h.server.name).join() === "周五火锅,惠斯勒周末" && after.held.every((h) => before.held.some((x) => x.server.id === h.server.id && x.key === h.key && x.owner === h.owner)) && JSON.stringify(Object.entries(after.me).sort()) === JSON.stringify(Object.entries(before.me).sort()),
    "everything the phone kept is wiped, and 两清 opened again: both ledgers are back, in their order, still its owner's, and as the same person in each");
  await pa.locator(MINE, { hasText: "惠斯勒周末" }).click();
  ok((await amounts(pa)) !== "", "with what was recorded in them");
  await button(pa, "more").click();
  ok((await sheet.getByRole("button", { name: re(t("lockIt")) }).count()) === 1, "and the owner's lines in ⋯");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await wipe(pb);
  await pb.locator(MINE).waitFor({ timeout: 10_000 });
  ok((await keptBy(pb)).me[id] === theirs[0].me, "the friend's phone too");

  // the same, but back by the link in the group chat, as people do: nobody is asked again who they are, and the
  // ledger's owner still is
  for (const [page, whose, who, owner] of [[pa, "its owner", before.me[id], first.owner], [pb, "the friend", theirs[0].me, undefined]] as const) {
    await page.evaluate("localStorage.clear(), sessionStorage.clear()");
    // (what was asked on the way: looked at every frame)
    await page.addInitScript(`window.asked = 0; new MutationObserver(() => { if (document.querySelector(".split-who")) window.asked++; }).observe(document, { childList: true, subtree: true });`);
    await page.goto(`${base}/split`);
    await page.evaluate("localStorage.clear(), sessionStorage.clear()");
    await page.goto(`${base}/split/${id}?again#k=${first.key}`);
    await page.locator(".split-standing").waitFor({ timeout: 10_000 }).catch(() => undefined);
    await page.waitForTimeout(800);
    const now = await keptBy(page);
    const it = now.held.find((h) => h.server.id === id);
    ok(now.me[id] === who && it?.owner === owner, `a week later by the link in the chat, ${whose}: still who they were (${now.me[id] === who}), ${owner ? "and still its owner" : "and no owner"} (${it?.owner === owner})`);
    ok((await page.evaluate("window.asked")) === 0, `…and wasn't asked 「你是哪一位」 again (asked ${await page.evaluate("window.asked")} times)`);
    ok(JSON.stringify((await spare(page)).find((m) => m.id === id && m.me === who && m.owner === owner) ?? null) !== "null", "…and the spare still says so");
  }

  // and with no answer to be had: it says so, and that they are safe, instead of "none yet"; asked again, they are back
  const mute = (r: { abort: () => Promise<void> }) => r.abort();
  await pb.route("**/split/api/phone/ledgers", mute);
  await wipe(pb);
  await pb.getByText(t("ledgersUnfound"), { exact: true }).waitFor({ timeout: 20_000 });
  ok((await pb.locator(".split-first-actions").count()) === 0 && (await pb.getByText(t("ledgersUnfoundBody"), { exact: true }).count()) === 1, "no answer: 「没找到你的账本」, and that they are still there, not the first page");
  await pb.screenshot({ path: join(out, "own-unfound.png") });
  await pb.unroute("**/split/api/phone/ledgers", mute);
  await pb.getByRole("button", { name: t("ledgersRetry"), exact: true }).click();
  await pb.locator(MINE).waitFor({ timeout: 10_000 });
  ok((await keptBy(pb)).me[id] === theirs[0].me, "asked again: back, and as the same person");

  // taken off this phone: off its spare, so a wiped phone doesn't bring it back
  await pb.locator(MINE).click();
  await button(pb, "more").click();
  await pb.getByRole("dialog").getByRole("button", { name: re(t("deleteLedger")) }).click();
  await pb.getByRole("dialog").getByRole("button", { name: t("deleteYes"), exact: true }).click();
  await button(pb, "start").waitFor();
  await pb.waitForTimeout(500);
  await wipe(pb);
  await pb.getByText(t("noLedgers")).waitFor({ state: "attached" });
  await pb.waitForTimeout(800);
  ok((await pb.locator(MINE).count()) === 0 && (await spare(pb)).length === 0, "taken off a phone, it stays off");

  // signed in at last, from the line under the ledgers
  await button(pa, "back").click();
  await pa.locator(".split-keep").getByRole("button", { name: t("signIn"), exact: true }).click();
  await viaSheet(pa, "zh");
  await pa.locator(".ui-toast", { hasText: t("keptAll") }).waitFor({ timeout: 10_000 });
  const account = await signedAs(pa);
  const mine = (await myLedgers(pa)).ledgers;
  ok(!!account && mine.length === 2 && mine.every((m) => m.owner === before.held.find((h) => h.server.id === m.id)?.owner && m.me === before.me[m.id]) && (await keptBy(pa)).held.every((h) => h.acct === account),
    "signed in from the line under them: the page says they are in the account, and they are, owner's keys and all");
  ok((await spare(pa)).length === 0 && (await pa.locator(".split-keep").count()) === 0, "the spare has let go of them, and the line is gone");

  // signed in, and a week away: the site finds the sign-in again by its own cookie, a moment after the page is up
  // (opened once more first, as they would have: the server says ledgers are waiting, the account's now)
  await pa.goto(`${base}/split`);
  await pa.locator(MINE).nth(1).waitFor();
  await pa.waitForFunction(`document.cookie.includes("split_waiting=1")`, undefined, { timeout: 5000 }).catch(() => undefined);
  await a.route("**/api/auth/restore", async (route) => {
    await new Promise((r) => setTimeout(r, 700));
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ token: sessionOf(account!), user: userOf(account!) }) });
  });
  await wipe(pa);
  await pa.locator(MINE).nth(1).waitFor({ timeout: 10_000 });
  ok((await pa.evaluate("window.greeted")) === 0 && (await signedAs(pa)) === account, `signed in, and nothing kept: the ledgers are back with the sign-in, and nobody is greeted as someone new before it (${await pa.evaluate("window.greeted")} times)`);
  await pa.evaluate("localStorage.clear(), sessionStorage.clear()");
  await pa.goto(`${base}/split/${id}?again#k=${first.key}`);
  await pa.locator(".split-standing").waitFor({ timeout: 10_000 }).catch(() => undefined);
  await pa.waitForTimeout(1200);
  const own = (await keptBy(pa)).held.find((h) => h.server.id === id);
  ok((await pa.evaluate("window.asked")) === 0 && (await keptBy(pa)).me[id] === before.me[id] && own?.owner === first.owner && own?.acct === account, `and by the link in the chat: not asked who they are (${await pa.evaluate("window.asked")} times), still its owner, and the ledger is the account's`);
  for (const ctx of [a, b]) await ctx.close();
}

async function beginning() {
  if (!local) {
    console.log("begin: skipped (it starts ledgers, so it needs the server on this machine)");
    return;
  }
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await pa.emulateMedia({ reducedMotion: "no-preference" });
  const sheet = pa.locator("dialog[open]");
  const field = sheet.locator("#split-who-else");
  const names = () => sheet.locator(".split-party .ui-roster-name").allTextContents();
  const said = () => sheet.locator("#split-who-else-note").innerText();
  await button(pa, "start").click();
  await field.waitFor();
  ok((await names()).length === 1 && (await sheet.locator("#split-who-me").count()) === 0, `you are in it already, and your name isn't asked for (${(await names()).join()})`);
  await sheet.locator("input").nth(0).fill("惠斯勒周末");
  await field.fill("阿甲");
  await field.press("Enter");
  // (it can be seen where it was typed: over the button, and inside the sheet's own window)
  const seen = async (who: string) => {
    await pa.waitForTimeout(700);
    return sheet.locator(".split-party li", { hasText: who }).evaluate((li) => {
      const r = li.getBoundingClientRect();
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!at && li.contains(at);
    });
  };
  ok((await seen("阿甲")) && (await field.inputValue()) === "", "a name added is a face in the box, in sight, and the line is empty for the next one");
  await field.pressSequentially("阿乙，");
  ok((await names()).includes("阿乙") && (await field.inputValue()) === "", "a comma after a name puts it in");
  await field.fill("阿丙、Mary Ann, 小丁 小戊");
  await field.press("Enter");
  ok((await names()).slice(1).join("|") === "阿甲|阿乙|阿丙|Mary Ann|小丁|小戊" && (await seen("小戊")), `several at once: ${(await names()).slice(1).join(", ")}`);
  await pa.screenshot({ path: join(out, "begin-names.png") });
  await field.fill("阿甲");
  ok((await said()) === t("nameTaken") && (await sheet.getByRole("button", { name: t("add"), exact: true }).isDisabled()), "one who is in it already: said, and not added twice");
  await field.fill("");
  await sheet.locator(".split-party li", { hasText: "小丁" }).getByRole("button").click();
  await sheet.locator(".split-party li", { hasText: "小戊" }).getByRole("button").click();
  await nameMe(sheet, "阿甲");
  ok((await said()) === t("nameTaken") && (await sheet.getByRole("button", { name: t("startIt"), exact: true }).isDisabled()), "your own name made someone else's: said, and the ledger can't start");
  await nameMe(sheet, "我");
  // a name typed and not added still counts
  await field.fill("小己");
  await sheet.getByRole("button", { name: t("startIt"), exact: true }).click();
  await pastInvite(pa);
  await button(pa, "addExpense").waitFor();
  const first = (await keptBy(pa)).held[0].server;
  ok(first.members.map((m) => m.name).join("|") === "我|阿甲|阿乙|阿丙|Mary Ann|小己", `the ledger has them, in that order (${first.members.map((m) => m.name).join(", ")})`);
  await spend(pa, "60");

  // the next one: everyone from the last in one tap, or one by one
  await pa.goto(`${base}/split`);
  await button(pa, "start").click();
  await field.waitFor();
  const known = sheet.locator(".split-known-one");
  ok((await known.allTextContents()).map((x) => x.trim()).join("|") === [t("sameTable"), "甲阿甲", "乙阿乙", "丙阿丙", "MMary Ann", "己小己"].join("|"), `the next ledger offers them: ${(await known.allTextContents()).join(", ")}`);
  await known.filter({ hasText: "阿乙" }).click();
  ok((await names()).slice(1).join() === "阿乙" && (await known.filter({ hasText: "阿乙" }).count()) === 0, "one tapped is in, and no longer offered");
  await known.first().click();
  ok((await names()).slice(1).join("|") === "阿乙|阿甲|阿丙|Mary Ann|小己" && (await known.count()) === 0, "和上次一样: the rest of them at once, nobody twice, and nothing left to offer");
  const axe = await new AxeBuilder({ page: pa }).include("dialog[open]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  ok(!axe.violations.length, `axe finds nothing on it (${axe.violations.map((v) => v.id).join()})`);
  await pa.screenshot({ path: join(out, "begin-same.png") });

  // and wherever someone is added later: in 记一笔, and among the members
  for (const who of ["阿丙", "Mary Ann", "小己"]) await sheet.locator(".split-party li", { hasText: who }).getByRole("button").click();
  await sheet.locator("input").nth(0).fill("周五火锅");
  await sheet.getByRole("button", { name: t("startIt"), exact: true }).click();
  await pastInvite(pa);
  await button(pa, "addExpense").click();
  await type(pa, "90");
  await pa.locator(".split-cell", { hasText: t("addOne") }).click();
  await known.first().waitFor();
  await pa.waitForTimeout(400);
  await pa.screenshot({ path: join(out, "begin-expense.png") });
  await known.filter({ hasText: "Mary Ann" }).click();
  await closed(pa);
  // and from 分给谁 itself (Steve, 2026-12-30: 分给谁这里应该还可以加新玩家), whichever way it is shared: in on it, and in sight
  await pa.getByRole("button", { name: re(t("sharedBy")) }).click();
  const share = pa.getByRole("dialog");
  const adds = share.getByRole("button", { name: t("addOne"), exact: true });
  await adds.click();
  await share.getByRole("heading", { name: t("addPerson") }).waitFor();
  await pa.waitForTimeout(300);
  await pa.screenshot({ path: join(out, "begin-share-add.png") });
  await share.getByRole("button", { name: t("back"), exact: true }).click();
  await share.getByRole("heading", { name: t("sharedBy") }).waitFor();
  await adds.click();
  await share.locator("form input").fill("小卯、小辰");
  await share.locator("form input").press("Enter");
  await share.getByRole("heading", { name: t("sharedBy") }).waitFor();
  const inEven = await share.locator(".split-people > li").evaluateAll((all) => all.map((li) => `${li.querySelector(".split-person-name")?.textContent} ${li.querySelector("button")?.getAttribute("aria-checked")}`));
  ok(inEven.length === 6 && inEven.slice(-2).join() === "小卯 true,小辰 true", `分给谁, 加人: two at once, in on it (${inEven.join(", ")})`);
  await share.getByRole("radio", { name: t("shares") }).click();
  await adds.click();
  await share.locator("form input").fill("小巳");
  await share.locator("form").getByRole("button", { name: t("add"), exact: true }).click();
  await share.locator(".split-stepper").first().waitFor();
  const held = await share.locator(".split-stepper output").allTextContents();
  ok(held.length === 7 && held.at(-1)?.trim() === "1", `by shares: one share to begin with (${held.join()})`);
  await share.getByRole("radio", { name: t("amounts") }).click();
  await adds.click();
  await share.locator("form input").fill("小午");
  await share.locator("form input").press("Enter");
  const hinted = await share.locator(".split-person-field input").last().getAttribute("placeholder");
  ok((await share.locator(".split-person-field input").count()) === 8 && hinted !== "0", `by amounts: they take their part of what nobody typed (${hinted})`);
  const room = await share.locator(".ui-sheet-footer .ui-button").evaluateAll((all) => all.map((b) => Math.round(b.getBoundingClientRect().height)));
  ok(room.length === 2 && room.every((h) => h >= 44), `加人 and 好了 at the thumb (${room.join()})`);
  await share.getByRole("radio", { name: t("evenly") }).click();
  await share.getByRole("button", { name: t("ok"), exact: true }).click();
  await closed(pa);
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  const latest = async () => (await keptBy(pa)).held.find((h) => h.server.name === "周五火锅")!;
  const inIt = async () => {
    await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held.every((h) => h.waiting.length === 0)`);
    return (await latest()).server.members.map((m) => m.name).join("|");
  };
  ok((await inIt()) === "Check|阿乙|阿甲|Mary Ann|小卯|小辰|小巳|小午", `记一笔, 加人: Mary Ann from the other ledger and those added in 分给谁, in it and in on the expense (${await inIt()})`);
  // (back on the ledger's page, it may ask about what the other one has left)
  await notNow(pa);
  await pa.getByRole("button", { name: t("more"), exact: true }).click();
  await sheet.getByRole("button", { name: re(t("members")) }).click();
  await sheet.locator("#split-add-person").waitFor();
  await pa.waitForTimeout(400);
  await pa.screenshot({ path: join(out, "begin-members.png") });
  // (each time it asks whether they are in on the expense there is: only from now on)
  const later = pa.locator("dialog[open] .split-answer", { hasText: t("countInLater") });
  await sheet.locator("#split-add-person").fill("小庚、小辛");
  await sheet.locator("#split-add-person").press("Enter");
  await later.click();
  await later.waitFor({ state: "detached" });
  await known.filter({ hasText: "小己" }).click();
  await later.click();
  ok((await inIt()) === "Check|阿乙|阿甲|Mary Ann|小卯|小辰|小巳|小午|小庚|小辛|小己", `成员: two typed at once, and one tapped (${await inIt()})`);
  await a.close();
}

async function entering() {
  if (!local) {
    console.log("enter: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  const has = (loc: Locator) => loc.evaluate((el) => el === document.activeElement);
  const composing = (loc: Locator) => loc.evaluate((el) => el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true })));

  // K1: a new ledger
  await button(pa, "start").click();
  const sheet = pa.locator("dialog[open]");
  const name = sheet.locator("input").nth(0);
  const mine = sheet.locator("#split-who-me");
  await name.fill("回车");
  await composing(name);
  const stayed = await has(name);
  await name.press("Enter");
  const past = await has(sheet.locator("#split-who-else"));
  // (your own name is asked for only once your face is tapped)
  await sheet.locator(".split-party-me button").click();
  const toMe = await has(mine);
  await name.press("Enter");
  const next = await has(mine);
  await mine.fill("我");
  await mine.press("Enter");
  const toElse = await has(sheet.locator("#split-who-else"));
  ok(stayed && past && toMe && next && toElse, `开一个账本: 下一项 goes 账本名 → 还有谁, by way of 你的名字 once your face is tapped, and does nothing while words are put together (${[stayed, past, toMe, next, toElse].join(", ")})`);
  await pa.keyboard.press("Escape");
  await closed(pa);

  // K2, K3: 详情
  await start(pa, "回车", ["阿甲", "阿乙"]);
  await button(pa, "addExpense").click();
  await detailsLine(pa).click();
  const lines = pa.locator("dialog[open] .split-details > label.split-field input, dialog[open] .split-more-lines > .split-field input");
  await lines.first().waitFor();
  ok((await lines.first().getAttribute("enterkeyhint")) === "done", "详情 folded: its one line's key is 完成");
  await moreIn(pa);
  const n = await lines.count();
  const hints = (await lines.evaluateAll((els) => els.map((e) => e.getAttribute("enterkeyhint")))) as string[];
  let walked = true;
  for (let i = 0; i < n - 1; i++) {
    await lines.nth(i).press("Enter");
    walked &&= await has(lines.nth(i + 1));
  }
  await lines.nth(n - 1).press("Enter");
  const away = !(await has(lines.nth(n - 1)));
  ok(n === 4 && walked && away && hints.join() === "next,next,next,done", `详情: 下一项 goes down its four lines, the last is 完成 and puts the keyboard away (${hints.join()})`);
  const extras = pa.locator("dialog[open] .split-extras input");
  await extras.nth(0).press("Enter");
  const tipAway = !(await has(extras.nth(0)));
  await extras.nth(1).press("Enter");
  const taxAway = !(await has(extras.nth(1)));
  ok(tipAway && taxAway, "小费 and 税: 完成 puts the keyboard away");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });

  // K5: a reminder's phone and email
  await spend(pa, "90");
  await pa.getByRole("tab", { name: t("settle") }).click();
  await pa.locator(".split-rows:not(.split-people) .split-row", { hasText: "阿甲" }).click();
  const phoneField = pa.locator("dialog[open]").getByPlaceholder(t("remindPhoneHint"));
  const emailField = pa.locator("dialog[open]").getByPlaceholder(t("remindEmailHint"));
  await fieldsIn(pa);
  await phoneField.fill("6045550123");
  const at = pa.url();
  await phoneField.press("Enter");
  const phoneAway = !(await has(phoneField));
  await emailField.fill("a@example.com");
  await emailField.press("Enter");
  await nap(300);
  ok(phoneAway && !(await has(emailField)) && pa.url() === at && (await pa.locator(".ui-toast").count()) === 0 && (await phoneField.getAttribute("enterkeyhint")) === "done" && (await emailField.getAttribute("enterkeyhint")) === "done", "催一下: 完成 on the phone and on the email puts the keyboard away, and nothing is sent");
  await pa.keyboard.press("Escape");
  await closed(pa);
  // 大家的邮箱: 下一项 goes down everyone's, the last is 完成
  await pa.locator("#split-settle .split-mails-row").click();
  const everyone = pa.locator("dialog[open] .split-mails-list input");
  await everyone.first().waitFor();
  await everyone.nth(0).press("Enter");
  const down = await has(everyone.nth(1));
  await everyone.nth(1).press("Enter");
  const mailHints = await everyone.evaluateAll((els) => els.map((e) => e.getAttribute("enterkeyhint")));
  ok(down && !(await has(everyone.nth(1))) && mailHints.join() === "next,done", `大家的邮箱: 下一项 goes to the next one's, 完成 puts the keyboard away (${mailHints.join()})`);
  await a.close();

  // N1: a phone just signed in, with nothing on it
  const b = await phone(390, 664, "zh");
  const waiting: (() => void)[] = [];
  let answer = false;
  await b.route("**/split/api/me/ledgers", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    await new Promise<void>((r) => waiting.push(r));
    return answer ? route.continue() : route.abort();
  });
  const go = () => {
    while (waiting.length) waiting.shift()!();
  };
  await signIn(b);
  const pb = await b.newPage();
  watch(pb, true);
  await pb.goto(`${base}/split`);
  await pb.getByText(t("findingLedgers")).waitFor();
  const looking = (await pb.locator(".split-finding").count()) === 1 && (await pb.getByText(t("noLedgers")).count()) === 0;
  await pb.screenshot({ path: join(out, "finding-zh-390x664.png") });
  go();
  await pb.getByText(t("ledgersUnfound")).waitFor();
  const retry = pb.getByRole("button", { name: t("ledgersRetry"), exact: true });
  const unfound = (await retry.count()) === 1;
  answer = true;
  await retry.click();
  await nap(200);
  go();
  await pb.getByText(t("noLedgers")).waitFor({ timeout: 10_000 }).catch(() => undefined);
  const after = await pb.locator(".split-finding").count();
  ok(looking && unfound && after === 0, `a phone just signed in, nothing on it: it says it is looking, not that there are none (${looking}), then that it couldn't, with 重试 (${unfound}); 重试 finds what there is: none, said so (${after} looking)`);
  await b.close();
}

// ---------- place: a long list keeps its place ----------
/**
 * Where each view was left (LedgerPage.tsx, T3 report S1): scrolled to the bottom of a long list, an
 * expense opened and closed again leaves the list where it was; so does 结清 and back; and an expense
 * just recorded still comes into sight.
 */
async function placing() {
  if (!local) {
    console.log("place: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "长单", ["阿甲", "阿乙"]);
  for (let i = 1; i <= 18; i++) await spend(pa, String(10 + i));
  const y = () => pa.evaluate("Math.round(window.scrollY)") as Promise<number>;
  await pa.evaluate("window.scrollTo(0, document.scrollingElement.scrollHeight)");
  await nap(300);
  const bottom = await y();
  const last = pa.locator("button.split-row").last();
  await last.click();
  await pa.locator(".split-keys").waitFor();
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await nap(300);
  const back = await y();
  ok(bottom > 400 && Math.abs(back - bottom) <= 2, `scrolled to the bottom (${bottom}), an expense there opened and closed: the list is where it was (${back})`);
  // (pressed from where the list is: a script's own click goes up to the tabs first, and takes the page along)
  for (const tab of ["settle", "expenses"] as const) {
    await pa.getByRole("tab", { name: t(tab) }).evaluate((b: HTMLElement) => b.click());
    await nap(300);
  }
  const again = await y();
  ok(Math.abs(again - bottom) <= 2, `结清 and back: still where it was (${again})`);
  await button(pa, "addExpense").click();
  await type(pa, "77");
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await nap(600);
  const box = await pa.locator("button.split-row", { hasText: "77" }).boundingBox();
  const tall = (await pa.evaluate("innerHeight")) as number;
  // (to the pixel: scrolled to its top, a row can sit a fraction of a pixel above the screen's edge)
  ok(!!box && box.y >= -1 && box.y + box.height <= tall, `an expense recorded from down there is in sight where it lands (${box ? Math.round(box.y) : "none"} of ${tall}, the page at ${await y()})`);
  await a.close();
  await stuckScreen();
}

/**
 * An iPhone that goes on thinking its keyboard is up (lib/unstick.ts; Steve, 2026-12-25: 结清's two buttons in the middle of
 * the list, and again an hour after they had been told how far off they were). No browser here has a keyboard, so the
 * screen as Safari then says it is, is made up: a keyboard short, hanging at the foot of the page's own on the way down and
 * at its top on the way up. What the glass shows is worked out from that, at every frame of a scroll. A second after the
 * keyboard went the page is in its box (lib/ownScroll.ts), and the two stay at the foot whatever a finger does.
 */
async function stuckScreen() {
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const a = await phone(393, 852, "zh", "reduce", undefined, devices["iPhone 15 Pro"].userAgent);
  await a.addInitScript(() => {
    // (`short`: kept over a reload, as an iPhone's app keeps it)
    const from = Number(sessionStorage.getItem("short") ?? 0);
    // (the window's own word for how far down it is: the page's is the box's once it is in there. A method, not a function with
    // a name of its own: that wouldn't run in the page)
    const own = Object.getOwnPropertyDescriptor(window, "scrollY")!.get!;
    const { windowY } = Object.assign(window, {
      windowY() {
        return own.call(window) as number;
      },
    });
    // (`hang`: how far down it really is. Safari says so, `offsetTop`, only once the page is still)
    const v = Object.assign(new EventTarget(), { offsetLeft: 0, offsetTop: 0, pageLeft: 0, pageTop: 0, scale: 1, width: innerWidth, height: 0, short: from, hang: 0 });
    // (asked for each time: a page's first moments have another idea of how tall the screen is)
    Object.defineProperty(v, "height", {
      get() {
        return innerHeight - v.short;
      },
    });
    Object.defineProperty(window, "visualViewport", { configurable: true, value: v });
    let was = 0;
    let still = 0;
    addEventListener("scroll", () => {
      v.hang = Math.max(0, Math.min(v.short, v.hang + windowY() - was));
      was = windowY();
      clearTimeout(still);
      still = window.setTimeout(() => {
        v.offsetTop = v.hang;
        v.pageTop = windowY();
        // (and what is pinned to its top is that far above it: what lib/unstick.ts goes by)
        const pin = document.querySelector<HTMLElement>(".screen-top");
        if (pin) pin.style.marginTop = `${-v.hang}px`;
        v.dispatchEvent(new Event("scroll"));
      }, 60);
    });
    (window as unknown as { keyboard: (px: number) => void }).keyboard = (px) => {
      v.short = px;
      v.offsetTop = v.hang = Math.min(v.hang, px);
      v.dispatchEvent(new Event("resize"));
    };
  });
  const pa = await open(a, true);
  await start(pa, "长单", ["小美", "阿杰", "老王", "小林", "阿强", "阿芳"]);
  for (let i = 1; i <= 9; i++) await spend(pa, String(10 + i));
  /** on the glass: how far the dock's foot is from the screen's, and the toast's top from its top */
  const glass = () =>
    pa.evaluate(() => {
      const { hang } = window.visualViewport as unknown as { hang: number };
      const [dock, toast] = [".split-dock", ".ui-toast"].map((q) => document.querySelector(q)?.getBoundingClientRect());
      return { dock: Math.round(innerHeight - (dock!.bottom - hang)), toast: toast ? Math.round(toast.top - hang) : null, off: Math.round(hang) };
    });
  /** the page pulled by so much, as a finger or a wheel does it: the furthest the dock's foot got from the screen's on the way, and where the page is after */
  const pulled = async (by: number) => {
    await pa.evaluate(`(() => {
      window.worst = 0;
      window.going = true;
      const see = () => {
        const dock = document.querySelector(".split-dock")?.getBoundingClientRect();
        if (dock) window.worst = Math.max(window.worst, Math.abs(innerHeight - (dock.bottom - visualViewport.hang)));
        if (window.going) requestAnimationFrame(see);
      };
      see();
    })()`);
    await pa.mouse.move(196, 420);
    for (let i = 0; i < 8; i++) {
      // (Safari's engine has no wheel on a phone)
      if (WEBKIT) await pa.evaluate(`scrollBy(0, ${by / 8})`);
      else await pa.mouse.wheel(0, by / 8);
      await nap(40);
    }
    await nap(250);
    return (await pa.evaluate(`(() => {
      window.going = false;
      return { worst: Math.round(window.worst), at: Math.round(scrollY), window: Math.round(windowY()), own: document.documentElement.classList.contains("is-boxed") };
    })()`)) as { worst: number; at: number; window: number; own: boolean };
  };
  const well = await pulled(400);
  // typed in the search, the keyboard up; then 结清, with the field gone while it was being typed in
  await pa.evaluate("window.scrollTo(0, 0)");
  await button(pa, "search").click();
  await pa.locator(".split-search input").fill("1");
  await pa.evaluate("window.keyboard(329)");
  await pa.getByRole("tab", { name: t("settle") }).evaluate((b: HTMLElement) => b.click());
  await pa.locator("svg.split-graph").waitFor();
  const soon = await pulled(360);
  await pa.waitForFunction("document.documentElement.classList.contains('is-boxed')", undefined, { timeout: 6000 }).catch(() => undefined);
  await nap(200);
  const rested = await glass();
  const down = await pulled(300);
  const up = await pulled(-200);
  ok(!well.own && well.worst === 0 && soon.worst > 100, `an iPhone that thinks its keyboard is still up: pulled just then, 结清's buttons go up with the page (${soon.worst}), as Steve's did`);
  ok(rested.dock === 0 && down.own && down.at > up.at && !down.window && !down.worst && !up.worst, `a second later the page is in its box, and they stay at the foot while it is pulled down and up (${rested.dock}; ${down.worst}, ${up.worst}; ${soon.at} → ${down.at} → ${up.at}${down.own ? "" : ", the window's"})`);
  await pa.screenshot({ path: join(out, "place-stuck-zh-393x852.png") });
  await pa.locator(".split-due-ring").nth(1).evaluate((b: HTMLElement) => b.click());
  await pa.locator(".ui-toast").waitFor();
  await nap(300);
  const told = await glass();
  ok(told.toast !== null && told.toast >= 0 && told.toast < 80 && told.off === 0, `what is said, with its 撤销, is at the top of the glass (${told.toast})`);
  // a transfer opened: its button is there, at the foot of the glass (the short screen isn't a keyboard); it steps aside for a field being typed in, and comes back
  await pa.locator(".split-due .split-row").first().click();
  const foot = pa.getByRole("dialog").locator(".ui-sheet-footer");
  await foot.waitFor({ timeout: 5000 }).catch(() => undefined);
  await nap(500);
  const opened = (await foot.count()) ? await foot.evaluate((f) => Math.round(innerHeight - (f.getBoundingClientRect().bottom - (visualViewport as unknown as { hang: number }).hang))) : null;
  const field = pa.getByRole("dialog").locator("input").first();
  await field.focus();
  await nap(200);
  const typed = await foot.count();
  await field.evaluate((f: HTMLElement) => f.blur());
  await nap(1300);
  ok(opened === 0 && !typed && (await foot.count()) === 1, `a transfer opened there: its button at the foot of the glass (${opened}), away while a field is typed in (${typed}), and back`);
  await pa.keyboard.press("Escape");
  await closed(pa);
  // each view where it was left, in there as well; 记一笔 from its own top, and back
  const at = () => pa.evaluate("Math.round(scrollY)") as Promise<number>;
  const left = await at();
  await pa.getByRole("tab", { name: t("expenses") }).evaluate((b: HTMLElement) => b.click());
  await pa.locator(".split-search button").first().click();
  await nap(400);
  const list = await pulled(260);
  await pa.locator("button.split-row").nth(4).click();
  await pa.locator(".split-keys").waitFor();
  const entry = await at();
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await nap(300);
  const listAgain = await at();
  await pa.getByRole("tab", { name: t("settle") }).evaluate((b: HTMLElement) => b.click());
  await nap(400);
  ok(list.own && entry <= 1 && Math.abs(listAgain - list.at) <= 2 && Math.abs((await at()) - left) <= 2, `each view is where it was left in there too: the list ${list.at} → ${listAgain}, 结清 ${left} → ${await at()}, an expense from its top (${entry})`);
  // the list of ledgers, and out of 两清: every page of the site is in there now
  await button(pa, "back").first().click();
  await pa.locator("#split-list-tab").waitFor({ state: "detached" });
  await nap(300);
  const start0 = await pa.evaluate(() => [document.documentElement.classList.contains("is-boxed"), scrollY]);
  await pa.evaluate(() => {
    history.pushState(null, "", "/tools");
    dispatchEvent(new PopStateEvent("popstate"));
  });
  await pa.locator(".split-ledgers").waitFor({ state: "detached" });
  await nap(500);
  ok(start0[0] === true && start0[1] === 0 && (await pa.evaluate(() => document.documentElement.classList.contains("is-boxed"))), "the list of ledgers too, from its top; and so is another page of the site");
  // the page opened again with its screen short already, and nothing typed on it
  await pa.evaluate(() => sessionStorage.setItem("short", "216"));
  await pa.goBack();
  await pa.locator(".split-ledger-card, .split-ledger, a[href*='/split/']").first().waitFor();
  await pa.reload();
  await nap(1800);
  ok(await pa.evaluate(() => document.documentElement.classList.contains("is-boxed")), "a page that comes up with the screen short already, nothing typed on it: in its box from then on");
  await a.close();
}

// ---------- kept: 记一笔 closed unsaved keeps what was typed ----------
/**
 * 记一笔 closed without saving after something was typed (✕, the phone's back): opened again, what was
 * typed is back, said under the amount, and 重新来 starts it afresh. Closed with nothing changed,
 * nothing is said. An expense being changed keeps its own; saved, it is gone.
 */
async function keeping() {
  if (!local) {
    console.log("kept: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "草稿", ["阿甲", "阿乙"]);
  const shown = async () => ((await amountShown(pa)) ?? "").replace(/[^\d.]/g, "");
  const said = () => pa.getByText(t("draftBack")).count();

  // a new one: typed, closed with ✕, opened again
  await button(pa, "addExpense").click();
  await type(pa, "42");
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await button(pa, "addExpense").click();
  await pa.locator(".split-keys").waitFor();
  ok((await shown()) === "42" && (await said()) === 1, `typed 42, closed, opened again: 42 is back, and it says so (${await shown()})`);
  // 重新来
  await pa.getByRole("button", { name: t("draftFresh"), exact: true }).click();
  await nap(200);
  ok((await shown()) === "0" && (await said()) === 0, `重新来: empty again, said no more (${await shown()})`);
  // closed with nothing typed: nothing kept
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await button(pa, "addExpense").click();
  await pa.locator(".split-keys").waitFor();
  ok((await said()) === 0 && (await shown()) === "0", "closed with nothing typed: opened again, nothing kept, nothing said");
  // the phone's back keeps it too; saved, it is gone
  await type(pa, "18");
  await pa.goBack();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await button(pa, "addExpense").click();
  await pa.locator(".split-keys").waitFor();
  const backKept = (await shown()) === "18" && (await said()) === 1;
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await button(pa, "addExpense").click();
  await pa.locator(".split-keys").waitFor();
  ok(backKept && (await said()) === 0 && (await shown()) === "0", "closed with the phone's back: kept too; saved, it is gone (opened again, empty)");
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });

  // one being changed keeps its own
  await pa.locator("button.split-row").first().click();
  await pa.locator(".split-keys").waitFor();
  await pa.locator(".split-key.is-back").click();
  await type(pa, "5");
  const changedTo = await shown();
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await button(pa, "addExpense").click();
  await pa.locator(".split-keys").waitFor();
  const newOne = (await said()) === 0;
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  await pa.locator("button.split-row").first().click();
  await pa.locator(".split-keys").waitFor();
  ok(changedTo !== "18" && changedTo !== "18.00" && newOne && (await shown()) === changedTo && (await said()) === 1, `an expense changed (18 → ${changedTo}) and closed: a new one starts empty, and that expense opens on ${changedTo} again, saying so (${await shown()})`);
  await pa.screenshot({ path: join(out, "kept-zh-390x664.png") });
  await a.close();
}

// ---------- tick: 标成已转 from a transfer's row ----------
/**
 * A transfer is ticked off from its own row (SettleView; T3 report C1, Steve 2026-12-12): each one still
 * to come has a ring at its start, and a finger on it (the browser's own touch input) ticks it: the row
 * says 已转, nothing opens, a toast says so with 撤销, which puts it back. The last one ticked brings the
 * seal. A locked ledger has no rings. axe, and a phone 320 wide.
 */
async function lingering() {
  if (!local) {
    console.log("held: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const a = await phone(390, 664, "zh");
  // (Chrome on this machine makes a tap of any press. Phones don't: what they drop is dropped here before the page can hear it)
  await a.addInitScript(`{
    window.dropped = 0;
    let at = 0, long = false;
    addEventListener("touchstart", (e) => { at = e.timeStamp; long = false; }, { capture: true, passive: true });
    addEventListener("touchend", (e) => { long = e.timeStamp - at >= 500; }, { capture: true, passive: true });
    addEventListener("click", (e) => { if (!e.isTrusted || !long) return; long = false; window.dropped++; e.preventDefault(); e.stopImmediatePropagation(); }, true);
  }`);
  const pa = await open(a, true);
  await start(pa, "慢慢按", ["阿甲", "阿乙"]);
  for (const n of ["1200", "3400", "560", "780", "910", "2300", "90"]) await spend(pa, n);
  const dropped = () => pa.evaluate("window.dropped") as Promise<number>;
  const f = await oneFinger(pa);
  const middle = async (what: Locator) => {
    const b = (await what.boundingBox())!;
    return [b.x + b.width / 2, b.y + b.height / 2] as const;
  };
  /** Down in the middle of it, there for `ms`, and up. */
  const hold = async (what: Locator, ms = 900) => {
    await what.waitFor();
    await what.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await nap(300);
    const [x, y] = await middle(what);
    await f.down(x, y);
    await nap(ms);
    await f.up();
    await nap(500);
  };

  await pa.getByRole("button", { name: t("back"), exact: true }).click();
  const card = pa.locator("a.split-ledger").first();
  await hold(card);
  ok(/\/split\/[^/]+$/.test(new URL(pa.url()).pathname) && (await dropped()) === 1, `the browser drops a press of most of a second (${await dropped()}), and the ledger's card opens all the same`);
  const rows = pa.locator("#split-list button.split-row");
  await rows.first().waitFor();
  const was = await dropped();
  await hold(rows.nth(1));
  const typed = pa.locator(".split-add-amount output");
  ok((await typed.count()) === 1 && (await dropped()) === was + 1, "an expense's row, held: open");
  await pa.getByRole("button", { name: t("close"), exact: true }).click();
  await rows.first().waitFor();
  await nap(400);
  // a key goes in as the finger comes down (parts.tsx): held, it is still one
  await hold(pa.locator(".split-dock-row").getByRole("button", { name: t("addExpense"), exact: true }));
  ok((await typed.count()) === 1, "记一笔, held: open");
  await hold(pa.locator(".split-key").nth(6));
  await hold(pa.locator(".split-key").nth(7), 60);
  ok((await typed.innerText()).trim() === "$78", `a key, held, and another, tapped: once each (${(await typed.innerText()).trim()})`);
  await pa.locator(".split-key").nth(11).click();
  await pa.locator(".split-key").nth(11).click();
  await pa.getByRole("button", { name: t("close"), exact: true }).click();
  await rows.first().waitFor();
  await nap(400);

  // up and down, it is a scroll; across, the row slides; on its way elsewhere, nothing: none of it opens anything
  await pa.evaluate("window.scrollTo(0, 0)");
  await nap(300);
  const [x, y] = await middle(rows.first());
  await f.down(x, y);
  await nap(600);
  await f.to(x, y - 90, 6, 16);
  await f.up();
  await nap(700);
  const scrolled = (await pa.evaluate("Math.round(window.scrollY)")) as number;
  ok(scrolled > 30 && (await typed.count()) === 0, `held, then up the page: it scrolled (${scrolled}px), and nothing opened`);
  await pa.evaluate("window.scrollTo(0, 0)");
  await nap(300);
  const slid = rows.nth(1);
  await slid.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await nap(300);
  const [sx, sy] = await middle(slid);
  await f.down(sx, sy);
  await nap(600);
  await f.to(sx - 150, sy, 8, 16);
  await f.up();
  await nap(700);
  ok((await typed.count()) === 0 && (await pa.locator(".split-swipe-acts:not([inert])").count()) === 1, "held, then across: the row is aside, and nothing opened");
  await pa.keyboard.press("Escape");
  await nap(400);

  await pa.evaluate("window.scrollTo(0, 0)");
  await hold(pa.getByRole("tab", { name: t("settle") }));
  ok((await pa.locator("#split-settle").count()) === 1, "a tab, held: turned to");
  const rings = pa.locator("button.split-due-ring:not(.is-paid)");
  const toCome = await rings.count();
  await hold(rings.first());
  ok((await rings.count()) === toCome - 1 && (await pa.locator("dialog[open]").count()) === 0, "a transfer's ring, held: ticked, once, and nothing opened");
  // a button in a sheet (once what is said about the ring is off the bar: a mouse left standing there would keep it up)
  await pa.mouse.move(2, 400);
  await pa.locator(".ui-toast").first().waitFor({ state: "hidden", timeout: 15_000 });
  await hold(button(pa, "more"));
  await pa.getByRole("dialog").waitFor({ timeout: 3000 }).catch(() => undefined);
  ok((await pa.locator("dialog[open]").count()) === 1, "更多, held: its sheet is up");
  await hold(pa.locator("dialog[open] .ui-button-icon").first());
  await nap(300);
  ok((await pa.locator("dialog[open]").count()) === 0, "and its ×, held: away again");
  // a quick one is still one
  await hold(button(pa, "more"), 60);
  ok((await pa.locator("dialog[open]").count()) === 1, "a quick tap opens it as before");
  await a.close();
}
async function ticking() {
  if (!local) {
    console.log("tick: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const a = await phone(390, 664, "zh");
  const pa = await open(a, true);
  await start(pa, "转账", ["阿甲", "阿乙"]);
  await spend(pa, "90");
  await pa.getByRole("tab", { name: t("settle") }).click();
  const rings = pa.locator("button.split-due-ring:not(.is-paid)");
  await rings.first().waitFor();
  const labels = (await rings.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")))) as string[];
  ok(labels.length === 2 && labels.every((l) => l?.startsWith("标成已转：") && l.includes("$30.00")), `结清: a ring at the start of each transfer still to come, saying what it does (${labels.join(" | ")})`);
  const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
  ok(!found.length, `the rings: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  // (the picture and the ways to settle are over the list: on this phone its first row is under the buttons at the foot)
  await rings.first().evaluate((e) => e.scrollIntoView({ block: "center" }));
  await nap(200);
  const size = (await rings.first().boundingBox())!;
  ok(size.width >= 48 && size.height >= 48, `each ring is a crowded target's size (${Math.round(size.width)}x${Math.round(size.height)})`);

  // a finger on the first ring
  const f = await fingers(pa);
  await f.down(0, size.x + size.width / 2, size.y + size.height / 2);
  await nap(40);
  await f.up(0);
  await nap(400);
  const ticked = await pa.locator(".split-due-ring.is-paid").count();
  const opened = await pa.locator("dialog[open]").count();
  const toastSays = await pa.locator(".ui-toast").filter({ hasText: t("paidMarked") }).count();
  const left = await pa.locator(".split-plan-head p").textContent();
  await pa.screenshot({ path: join(out, "tick-zh-390x664.png") });
  ok(ticked === 1 && (await rings.count()) === 1 && opened === 0 && toastSays === 1 && left === "转了 1 笔，还剩 1 笔", `a finger on the first ring: ticked, nothing opened, the toast says so, ${left}`);
  await pa.locator(".ui-toast").getByRole("button", { name: t("undo"), exact: true }).click();
  await nap(400);
  ok((await rings.count()) === 2 && (await pa.locator(".split-due-ring.is-paid").count()) === 0, "撤销 in the toast: both still to come again");

  // the tick itself, tapped, goes again (a mistake is taken back where it was made: Steve, 2026-12-22)
  await rings.first().click();
  await nap(1200);
  const tick = pa.locator("button.split-due-ring.is-paid");
  const named = await tick.first().getAttribute("aria-label");
  await tick.first().click();
  await nap(400);
  ok(!!named?.startsWith("撤销已转：") && (await rings.count()) === 2 && (await tick.count()) === 0 && (await pa.locator(".ui-toast").filter({ hasText: t("paidUndone") }).count()) === 1, `the tick, tapped, is taken away again, and it is said (${named})`);

  // the row still opens the transfer
  await pa.locator(".split-due > button.split-row").first().click();
  await marking(pa).waitFor();
  ok(true, "the row itself still opens the transfer, with a way to mark it there too");
  await pa.keyboard.press("Escape");
  await closed(pa);

  // both ticked: the seal
  await rings.first().click();
  await nap(300);
  await rings.first().click();
  await nap(300);
  ok((await pa.locator(".split-square").count()) === 1 && (await pa.locator(".split-due-ring.is-paid").count()) === 2, "both ticked: 两清, and each row's ring filled");

  // a phone 320 wide: the ring, the words and the amount on one row, nothing too wide
  await pa.locator(".ui-toast").getByRole("button", { name: t("undo"), exact: true }).first().click().catch(() => undefined);
  await nap(400);
  await pa.setViewportSize({ width: 320, height: 568 });
  await nap(300);
  const wide = (await pa.evaluate("document.scrollingElement.scrollWidth - innerWidth")) as number;
  const row = (await pa.locator(".split-due").first().boundingBox())!;
  await pa.screenshot({ path: join(out, "tick-en-320x568.png") });
  const parts = await pa.locator(".split-due").first().evaluate((li) => [...li.querySelectorAll("*")].slice(0, 12).map((e) => `${e.tagName.toLowerCase()}.${(e.getAttribute("class") ?? "").split(" ")[0]} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`).join(" | "));
  ok(wide <= 0 && row.height < 80, `320 wide: nothing too wide (${wide}), a row with its ring ${Math.round(row.height)}px tall (${parts})`);
  await pa.setViewportSize({ width: 390, height: 664 });

  // locked: no rings
  await button(pa, "more").click();
  await pa.getByRole("button", { name: re(t("lockIt")) }).click();
  await pa.getByRole("button", { name: re(t("unlockIt")) }).waitFor();
  await pa.keyboard.press("Escape");
  await closed(pa);
  await nap(300);
  ok((await pa.locator(".split-due-ring").count()) === 0 && (await pa.locator(".split-rows .split-row").count()) >= 2, "locked: the transfers are there, with no rings");
  await a.close();
  await firstScreen();
}

/**
 * 已转 marked by mistake (Steve, 2026-12-22), with his own ledger's shape: everyone settles through you, one of them has
 * paid you, and another paid 阿甲 straight. Both stay in the picture where they were, their lines faint and their amounts
 * checked, and what you pass on to 阿甲 is less by what went straight.
 */
async function undoing() {
  if (!local) {
    console.log("undo: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const a = await phone(390, 664, "zh");
  await a.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
  const pa = await open(a, true);
  await start(pa, "生日聚餐", ["阿甲", "阿乙", "阿丙", "阿丁"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pa, "120");
  await button(pa, "addExpense").click();
  await pa.locator(".split-add-hint", { hasText: t("sentenceOpen") }).click();
  await pa.getByRole("dialog").locator("textarea").fill("蛋糕 150 阿甲付的 大家平分");
  await pa.getByRole("dialog").locator("textarea").press("Enter");
  await closed(pa);
  await button(pa, "done").click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  const tab = async (which: "expenses" | "settle") => {
    await pa.getByRole("tab", { name: t(which) }).click();
    await pa.locator(which === "settle" ? "#split-settle" : "#split-list").waitFor();
    await pa.evaluate(() => window.scrollTo(0, 0));
    await nap(300);
  };
  const lines = async () => (await pa.locator("#split-settle .split-due .split-row").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim());
  const scene = () =>
    pa.locator("svg.split-graph").evaluate((svg) => ({
      faces: Object.fromEntries([...svg.querySelectorAll(".split-graph-node")].map((n) => [n.querySelector(".split-graph-name")?.textContent ?? "", [Number(n.querySelector(".split-graph-dot")?.getAttribute("cx")), Number(n.querySelector(".split-graph-dot")?.getAttribute("cy"))]])),
      amounts: [...svg.querySelectorAll(".split-graph-label")].map((l) => `${l.querySelector("text")?.textContent}${l.querySelector(".split-graph-check") ? " ✓" : ""}`).sort(),
      paid: [...svg.querySelectorAll(".split-graph-edge.is-paid")].map((e) => getComputedStyle(e).opacity),
      live: svg.querySelectorAll("[data-push]").length,
      open: svg.querySelectorAll("[data-paid]").length,
      seen: [...svg.querySelectorAll(".split-graph-label")].every((l) => getComputedStyle(l).opacity === "1"),
    }));
  await tab("settle");
  // (最少几笔: one of them pays 阿甲 straight, all of what they owe)
  const straight = (await lines()).find((x) => /^阿[乙丙丁] 给 阿甲 .*\$54\.00$/.test(x)) ?? "";
  const who = straight.slice(0, 2);
  ok(!!who, `最少几笔: ${who} pays 阿甲 straight (${(await lines()).join(" | ")})`);
  await pa.locator(".split-due", { hasText: `${who} 给 阿甲` }).locator("button.split-due-ring:not(.is-paid)").click();
  await nap(300);
  // then everyone through you, and another of them pays you
  await pa.getByRole("radio", { name: t("wayHub") }).click();
  await pa.locator(".split-hub-line", { hasText: "都转给阿甲" }).waitFor();
  ok(true, "都转给一个人: 阿甲, whom one of them has paid already and who is owed the most");
  await pa.locator(".split-hub-change").click();
  await pa.getByRole("dialog").locator(".split-hub-person", { hasText: "你" }).click();
  await closed(pa);
  await pa.locator(".split-hub-line", { hasText: "都转给你" }).waitFor();
  await pa.evaluate(() => window.scrollTo(0, 0));
  await nap(300);
  const before = await scene();
  const other = ["阿乙", "阿丙", "阿丁"].find((n) => n !== who)!;
  ok(before.amounts.join() === ["$42.00", "$54.00", "$54.00", "$54.00 ✓"].join() && Object.keys(before.faces).length === 5 && before.paid.join() === "0.4", `都转给你: all five in the picture, ${who}'s still there with a check, and what you pass on is $42.00, not $96.00 (${before.amounts.join(", ")})`);
  await pa.locator(".split-due", { hasText: `${other} 给 你` }).locator("button.split-due-ring:not(.is-paid)").click();
  await nap(400);
  const after = await scene();
  ok(after.amounts.join() === ["$42.00", "$54.00", "$54.00 ✓", "$54.00 ✓"].join() && JSON.stringify(after.faces) === JSON.stringify(before.faces) && after.paid.length === 2 && after.seen, `${other} pays you: checked, and nobody has moved (${after.amounts.join(", ")})`);
  const round = await pa.locator("svg.split-graph").evaluate((svg) => {
    const hub = svg.querySelector(".split-graph-node.is-payee .split-graph-dot")!.getBoundingClientRect();
    const boxes = [...svg.querySelectorAll(".split-graph-label > rect:first-child")].map((r) => r.getBoundingClientRect());
    const faces = [...svg.querySelectorAll(".split-graph-dot")].map((r) => r.getBoundingClientRect());
    let bad = 0;
    for (const [i, p] of boxes.entries()) for (const [j, q] of [...boxes, ...faces].entries()) if (i !== j && p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom) bad++;
    return { bad, hub: Math.round(hub.width) };
  });
  ok(round.bad === 0, `every amount clear of the others and of every face, the one that went straight too (${round.bad})`);
  await pa.evaluate(() => window.scrollTo(0, 0));
  await nap(200);
  await pa.screenshot({ path: join(out, "undo-picture-zh-390x664.png") });
  const axe = async (where: string) => {
    const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
    ok(!found.length, `${where}: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  };
  await axe("结清 with two of them paid");

  // the picture that is sent has them too
  await button(pa, "sendPicture").click();
  const sent = pa.getByRole("dialog").locator(".split-picture img");
  await sent.waitFor({ timeout: 15_000 });
  const alt = await sent.evaluate((e) => (e as HTMLImageElement).alt);
  const marks = alt.split("\n").filter((x) => x.endsWith(t("planPaid")));
  ok(marks.length === 2 && marks.some((x) => x.includes(who) && x.includes("阿甲")), `发结清图: both paid ones on it, marked so (${marks.join(" / ")})`);
  writeFileSync(join(out, "undo-sent-zh.png"), Buffer.from((await sent.evaluate((e) => (e as HTMLImageElement).src)).split(",")[1], "base64"));
  await pa.keyboard.press("Escape");
  await closed(pa);

  // 1. from the list: its row opens it: who, how much, when, what it did to what you pass on; 撤销已转; and back
  const row = (n: string) => pa.locator("#split-settle .split-due", { hasText: `${n} 给 ` }).filter({ has: pa.locator(".split-due-ring.is-paid") }).locator("button.split-row");
  ok((await row(who).count()) === 1 && (await row(other).count()) === 1, "已经转过的: both are rows to press");
  await tab("expenses");
  ok((await pa.locator("#split-list .split-row", { hasText: "转给" }).count()) === 0, "账目 is only the bills");
  await tab("settle");
  await row(who).click();
  const sheet = pa.getByRole("dialog");
  await sheet.getByRole("button", { name: t("undoPaid"), exact: true }).waitFor();
  await nap(400);
  const says = (await sheet.innerText()).replace(/\s+/g, " ");
  ok(says.includes(`${who} 转给 阿甲`) && says.includes("$54.00") && says.includes(say("zh", "paidAroundMe", { to: "阿甲", amount: "$54.00" })) && says.includes(t("paidWrong")), `pressed: what it was, and what it did to the plan (${says})`);
  await pa.screenshot({ path: join(out, "undo-sheet-zh-390x664.png") });
  await axe("a payment open");
  await sheet.getByRole("button", { name: t("undoPaid"), exact: true }).click();
  await closed(pa);
  await nap(300);
  const toast = pa.locator(".ui-toast").filter({ hasText: t("paidUndone") });
  ok((await pa.locator("#split-settle .split-due", { hasText: `${who} 给 阿甲` }).locator("button.split-due-ring.is-paid").count()) === 0 && (await toast.count()) === 1, "撤销已转: it is to be paid again, and a toast says so");
  await pa.screenshot({ path: join(out, "undo-toast-zh-390x664.png") });
  const undone = await scene();
  ok(undone.amounts.join() === ["$54.00", "$54.00", "$54.00 ✓", "$96.00"].join() && undone.live === 3, `结清: ${who} pays you again, and you pass on the whole $96.00 (${undone.amounts.join(", ")})`);
  await toast.getByRole("button", { name: t("paidAfterAll"), exact: true }).click();
  await nap(400);
  ok((await scene()).amounts.join() === after.amounts.join(), "改回已转 in the toast: as it was");

  // 2. from the picture: a tap on a checked amount opens it; put away, nothing has changed
  await pa.evaluate(() => window.scrollTo(0, 0));
  await nap(200);
  const tap = async (text: string) => {
    const box = (await pa.locator(".split-graph-label[data-paid]", { hasText: text }).first().locator("rect").first().boundingBox())!;
    await pa.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  await tap("$54.00");
  await sheet.getByRole("button", { name: t("undoPaid"), exact: true }).waitFor({ timeout: 3000 });
  ok(true, "a tap on a checked amount in the picture opens it too");
  await pa.keyboard.press("Escape");
  await closed(pa);
  ok((await scene()).amounts.join() === after.amounts.join(), "put away: nothing changed");

  // 3. from the list under it (已经转过的)
  await pa.locator("#split-settle .split-due", { hasText: `${who} 给 阿甲` }).locator("button.split-row").click();
  await sheet.getByRole("button", { name: t("undoPaid"), exact: true }).waitFor({ timeout: 3000 });
  await pa.keyboard.press("Escape");
  await closed(pa);
  ok(true, "and so does its line in 已经转过的");

  // 4. everyone square: the seal, and the picture still under it, everyone in it, every line paid
  for (let i = 0; i < 4 && (await pa.locator("#split-settle button.split-due-ring:not(.is-paid)").count()); i++) {
    await pa.locator("#split-settle button.split-due-ring:not(.is-paid)").first().click();
    await nap(400);
  }
  await pa.locator(".split-square").waitFor({ timeout: 3000 });
  await nap(400);
  const square = await scene();
  const seal = (await pa.locator(".split-square").boundingBox())!;
  const graph = (await pa.locator("svg.split-graph").boundingBox())!;
  ok(square.amounts.length === 4 && square.amounts.every((x) => x.endsWith("✓")) && JSON.stringify(square.faces) === JSON.stringify(before.faces) && graph.y >= seal.y + seal.height - 1 && square.live === 0 && square.open === 4, `all square: the seal, and under it the same picture, all five in their places, all four paid (${square.amounts.join(", ")})`);
  ok(seal.y >= -1 && seal.y < 400, `the seal in sight, wherever the page was as the last one was marked (${Math.round(seal.y)}px down)`);
  await pa.screenshot({ path: join(out, "undo-square-zh-390x664.png"), fullPage: true });
  await axe("all square, with its picture");
  // whoever started it closes it from there, for everyone, and opens it again from the toast
  const lock = pa.locator(".split-square").getByRole("button", { name: t("lockIt"), exact: true });
  await lock.click();
  await pa.getByText(t("lockedOwner"), { exact: true }).first().waitFor({ timeout: 8000 });
  ok((await pa.locator(".split-square").count()) === 1 && (await pa.locator(".split-square .ui-button").count()) === 0, "锁上账本, under the seal: locked, the seal stays, and nothing under it is left to press");
  await pa.screenshot({ path: join(out, "undo-locked-zh-390x664.png") });
  await pa.locator(".ui-toast").getByRole("button", { name: t("undo"), exact: true }).click();
  await lock.waitFor({ timeout: 8000 });
  ok(true, "撤销 in its toast: anybody can change it again");
  await pa.locator(".split-graph-label[data-paid]", { hasText: "$42.00" }).evaluate((e) => e.scrollIntoView({ block: "center" }));
  await nap(200);
  await tap("$42.00");
  await sheet.getByRole("button", { name: t("undoPaid"), exact: true }).click();
  await closed(pa);
  await nap(500);
  ok((await pa.locator(".split-square").count()) === 0 && (await scene()).live === 1, "one of them taken back from there: the seal is gone, and that one is to be paid again");

  // locked: nothing to take back, in 账目 nor in the picture
  await button(pa, "more").click();
  await pa.getByRole("dialog").getByRole("button", { name: re(t("lockIt")) }).click();
  await pa.getByRole("dialog").getByRole("button", { name: re(t("unlockIt")) }).waitFor();
  await pa.keyboard.press("Escape");
  await closed(pa);
  await nap(300);
  const locked = await scene();
  await tab("expenses");
  const bills = await pa.locator("#split-list .split-row").allInnerTexts();
  await tab("settle");
  ok(locked.open === 0 && locked.live === 0 && locked.amounts.length === 4 && bills.length > 0 && !bills.some((x) => x.includes("转给")) && (await pa.locator("#split-settle button.split-due-ring").count()) === 0, "a locked ledger: everyone in the picture, the bills in 账目, and nothing to take back");
  await button(pa, "more").click();
  await pa.getByRole("dialog").getByRole("button", { name: re(t("unlockIt")) }).click();
  await pa.getByRole("dialog").getByRole("button", { name: re(t("lockIt")) }).waitFor();
  await pa.keyboard.press("Escape");
  await closed(pa);

  // in English, on the narrowest phone
  await pa.setViewportSize({ width: 320, height: 568 });
  await pa.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("lazysusan.settings.v1") ?? "{}");
    localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ ...kept, lang: "en" }));
  });
  await pa.reload();
  await pa.getByRole("tab", { name: say("en", "settle") }).click();
  await pa.locator("#split-settle .split-due", { hasText: who }).filter({ has: pa.locator(".split-due-ring.is-paid") }).locator("button.split-row").first().click();
  await sheet.getByRole("button", { name: say("en", "undoPaid"), exact: true }).waitFor();
  await nap(400);
  await pa.screenshot({ path: join(out, "undo-sheet-en-320x568.png") });
  const fits = await pa.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll("dialog[open] *")].every((e) => e.closest(".ui-visually-hidden") || e.getBoundingClientRect().right <= window.innerWidth + 0.5));
  ok(fits, `in English on a 320 phone it fits (${(await sheet.innerText()).replace(/\s+/g, " ")})`);
  await a.close();
}

/** U8 #1: paying before more spending means each new payment remakes the plan instead of
 * simply filling a ring. The later arrivals didn't share those bills, so four still owe. */
async function firstScreen() {
  const owner = await phone(390, 664, "zh");
  const p = await open(owner, true);
  await start(p, "周末", ["Jo", "Annie", "Ben", "Lou"]);
  await spend(p, "50");
  await p.getByRole("tab", { name: t("settle") }).click();
  const payment = p.locator(".split-due > button.split-row").first();
  await payment.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await payment.click();
  await marking(p).click();
  await closed(p);
  await p.getByRole("tab", { name: t("expenses") }).click();
  for (const amount of ["15", "25", "35", "45", "55"]) await spend(p, amount);
  await openPeople(p);
  const name = p.locator("#split-add-person");
  // (each is asked about since 2026-12-31: in from now on)
  const later = p.locator("dialog[open] .split-answer", { hasText: t("countInLater") });
  for (let i = 6; i <= 30; i++) {
    await name.fill(`Guest ${i}`);
    await name.press("Enter");
    await later.click();
    await later.waitFor({ state: "hidden" });
    await p.waitForTimeout(350);
  }
  await p.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].server.members.length === 30`);
  const { server, key } = (await keptBy(p)).held[0];
  await owner.close();

  const guest = await phone(320, 568, "en", "no-preference");
  await speak(guest, "en");
  const page = await guest.newPage();
  watch(page, true);
  await page.goto(`${base}/split/${server.id}#k=${key}`);
  const last = page.locator(".split-who .split-person").last();
  await last.scrollIntoViewIfNeeded();
  const scrolled = await page.evaluate(() => window.scrollY);
  await last.tap();
  await page.locator(".split-standing").waitFor();
  ok(scrolled > 568 && (await page.evaluate(() => window.scrollY)) === 0, "320×568: choosing the last of 30 names from a link opens the ledger at the top");

  const aboveDock = (row: Locator) => row.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return box.top >= 0 && box.bottom <= document.querySelector(".split-dock")!.getBoundingClientRect().top;
  });
  const field = page.locator(".split-search input");
  await openSearch(page, "en");
  await field.fill("55");
  await page.locator(".split-found").waitFor();
  const match = page.locator("#split-list .split-row").first();
  ok((await match.innerText()).includes("55.00") && (await aboveDock(match)), "320×568: the first search match is fully above the dock");
  const fieldTop = (await field.boundingBox())!.y;
  await page.locator(".split-search-clear").tap();
  ok(await field.evaluate((el) => el === document.activeElement) && Math.abs((await field.boundingBox())!.y - fieldTop) < 2, "clearing keeps the field in place and focused");
  await page.getByRole("tab", { name: say("en", "settle") }).click();
  const rings = page.locator("button.split-due-ring:not(.is-paid)");
  await rings.nth(3).waitFor();
  await page.waitForTimeout(1200);
  // (the picture first, the list under it, even where the list then starts under the dock: Steve, 2026-12-20)
  const first = page.locator(".split-due").first();
  const above = await page.evaluate(() => {
    const graph = document.querySelector("svg.split-graph");
    return !!graph && graph.getBoundingClientRect().bottom <= document.querySelector(".split-due")!.getBoundingClientRect().top;
  });
  await first.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  ok(above && (await aboveDock(first)), "320×568: the picture first, the list under it; the first transfer, scrolled to, is clear of the dock");
  const unpaid = () => rings.evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")));
  const before = await unpaid();
  const paid = page.locator(".split-due-ring.is-paid");
  ok(before.length === 4 && (await paid.count()) === 1, "four transfers left after an earlier payment changed plans");
  for (const delay of [700, 80]) {
    // Use the same physical point, even when settlement() moves the payment to another list.
    await rings.first().evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const box = (await rings.first().boundingBox())!;
    const tap = () => page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await tap();
    await page.waitForTimeout(delay);
    await tap();
    await page.waitForTimeout(700);
    const left = await unpaid();
    ok((await paid.count()) === 2 && JSON.stringify(left) === JSON.stringify(before.slice(1)), `320×568: two taps ${delay}ms apart paid only the first of four (${left.length} left)`);
    await page.locator(".ui-toast").getByRole("button", { name: say("en", "undo"), exact: true }).click();
    await rings.nth(3).waitFor();
  }
  await guest.close();
}

// ---------- speed: how long each tap takes to answer, on a slow phone ----------
/**
 * Each everyday tap, timed as the browser times it for a page's responsiveness (Event Timing: from the
 * finger to the next frame drawn), on a phone four times slower than this machine: opening 记一笔,
 * keys, its sheets, 记好了, the tabs, a transfer, a ring, the menu. Only alone (`speed`), as it slows
 * the machine down; it says the slowest of each and fails past 200 ms (a page's "good" answer).
 * Time the site as people get it: built (`npm run build`, then `npx vite preview --port 5182` and
 * `--base http://127.0.0.1:5182`); the dev server's React is several times slower. PROFILE=1 says,
 * for each tap, where its time went, by function.
 */
async function speeding() {
  if (!local) {
    console.log("speed: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const a = await phone(390, 664, "zh", "no-preference");
  await a.addInitScript(() => {
    const w = window as unknown as { taps: { name: string; ms: number; wait: number; work: number; at: string }[] };
    w.taps = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as PerformanceEventTiming[]) {
        if (!(e as PerformanceEventTiming & { interactionId?: number }).interactionId) continue;
        const t = e.target as Element | null;
        w.taps.push({ name: e.name, ms: Math.round(e.duration), wait: Math.round(e.processingStart - e.startTime), work: Math.round(e.processingEnd - e.processingStart), at: t ? `${t.tagName.toLowerCase()}.${(t.getAttribute("class") ?? "").split(" ")[0]}` : "" });
      }
    }).observe({ type: "event", durationThreshold: 16, buffered: true } as PerformanceObserverInit);
  });
  const pa = await open(a, true);
  await start(pa, "快慢", ["阿甲", "阿乙"]);
  for (let i = 1; i <= 12; i++) await spend(pa, String(20 + i));
  const cdp = await a.newCDPSession(pa);
  const f = await fingers(pa);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  // (PROFILE=1: where the time goes in each tap, by function, from the browser's own profiler)
  const profiling = !!process.env.PROFILE;
  if (profiling) await cdp.send("Profiler.enable");
  const press = async (what: string, loc: Locator) => {
    // (a page still turning takes a tap for itself: each tap here comes once it has turned)
    await pa.waitForFunction("!document.activeViewTransition");
    await loc.scrollIntoViewIfNeeded();
    await nap(150);
    await pa.evaluate("window.taps = []");
    const b = (await loc.boundingBox())!;
    if (profiling) await cdp.send("Profiler.start");
    await f.down(0, b.x + b.width / 2, b.y + b.height / 2);
    await nap(60);
    await f.up(0);
    await nap(900);
    if (profiling) {
      const { profile } = (await cdp.send("Profiler.stop")) as { profile: { nodes: { id: number; callFrame: { functionName: string; url: string; lineNumber: number } }[]; samples: number[]; timeDeltas: number[] } };
      const self = new Map<number, number>();
      profile.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (profile.timeDeltas[i] ?? 0)));
      const byName = new Map<string, number>();
      for (const n of profile.nodes) {
        const ms = (self.get(n.id) ?? 0) / 1000;
        if (!ms || !n.callFrame.url) continue;
        const k = `${n.callFrame.functionName || "(anon)"} ${n.callFrame.url.replace(/^.*\/src\//, "").replace(/\?.*$/, "").replace(/^.*node_modules\/\.vite\/deps\//, "deps/")}:${n.callFrame.lineNumber + 1}`;
        byName.set(k, (byName.get(k) ?? 0) + ms);
      }
      console.log(`PROFILE ${what}: ` + [...byName].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, ms]) => `${Math.round(ms)}ms ${k}`).join(" | "));
    }
    const taps = (await pa.evaluate("window.taps")) as { name: string; ms: number; wait: number; work: number; at: string }[];
    const worst = taps.sort((x, y) => y.ms - x.ms)[0];
    return { what, ms: worst?.ms ?? 0, about: worst ? `${worst.name} on ${worst.at}: waited ${worst.wait}, worked ${worst.work}` : "under 16 ms" };
  };
  const seen: { what: string; ms: number; about: string }[] = [];
  seen.push(await press("记一笔 opens", button(pa, "addExpense")));
  await pa.locator(".split-keys").waitFor({ timeout: 8000 });
  seen.push(await press("a key", pa.locator(".split-key", { hasText: /^4$/ })));
  seen.push(await press("another key", pa.locator(".split-key", { hasText: /^2$/ })));
  seen.push(await press("谁付的 opens", pa.locator("button.split-field").first()));
  await pa.keyboard.press("Escape");
  await nap(600);
  seen.push(await press("记好了", button(pa, "done")));
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  seen.push(await press("结清", pa.getByRole("tab", { name: t("settle") })));
  seen.push(await press("a transfer opens", pa.locator(".split-due > button.split-row").first()));
  await pa.keyboard.press("Escape");
  await nap(600);
  seen.push(await press("a ring ticks it", pa.locator("button.split-due-ring:not(.is-paid)").first()));
  seen.push(await press("账目", pa.getByRole("tab", { name: t("expenses") })));
  seen.push(await press("an expense opens", pa.locator("button.split-row").first()));
  await button(pa, "close").first().click();
  await pa.locator(".split-keys").waitFor({ state: "hidden" });
  seen.push(await press("the menu opens", button(pa, "more")));
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  for (const x of seen) ok(x.ms <= 200, `on a phone four times slower, ${x.what}: ${x.ms} ms (${x.about})`);
  await a.close();
}

// (ONLY=zh-320x568,en-390x664 walks just those two: quicker when one screen is being worked on)
const only = process.env.ONLY?.split(",");

// ---------- push: 推过去, on 结清's picture ----------
/**
 * 推过去 (2026-12-21): the amount on a transfer's curve follows a finger along it, over everything
 * else in the picture; let go early it slides back and nothing is marked; pushed most of the way, or
 * thrown, it is marked as paid; up and down is still the page's; a tap opens the transfer; the last
 * one brings the seal, with its 撤销 under it and no toast over it. Two people have a picture too. The
 * faces come there from the ledger's table. A locked ledger has nothing to push; with less motion the
 * push works the same.
 */
/**
 * A ledger's little world, turned with a finger (TurningWorld.tsx): its front edge goes with the finger,
 * thrown it runs on, and it always comes round to face you; what isn't a turn (a tap, a finger going up
 * the page) is left alone; and with no sheet to turn it by, it is the still picture it was.
 */
async function turningWorld() {
  if (!local) {
    console.log("turn: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const a = await phone(390, 664, "zh", "no-preference");
  const pa = await open(a, true);
  const asked: number[] = [];
  let since = Date.now();
  pa.on("request", (r) => /-turn[-.][^/]*avif/.test(r.url()) && asked.push(Date.now() - since));
  since = Date.now();
  await start(pa, "惠斯勒周末", ["阿甲", "阿乙"]);
  const world = pa.locator("#split-list .split-turning, .split-turning").first();
  const side = async () => ((await world.getAttribute("class"))!.includes("is-turning") ? Number(await world.locator("canvas").getAttribute("data-side")) : 0);
  const facing = async (ms: number) => {
    for (const end = Date.now() + ms; Date.now() < end; await nap(50)) if (!(await world.getAttribute("class"))!.includes("is-turning")) return true;
    return false;
  };
  // the first time a phone sees it, it gives a little by itself, and comes back
  await pa.waitForFunction(() => document.querySelector(".split-turning")?.classList.contains("is-turning"), null, { timeout: 15_000 });
  ok(asked.length === 1, `its other sides are fetched once, on one sheet, after the page has settled (${asked.length})`);
  const seen = new Set<number>();
  for (const end = Date.now() + 1500; Date.now() < end; await nap(30)) seen.add(await side());
  ok((await facing(2500)) && [...seen].some((n) => n > 0 && n < 12) && ![...seen].some((n) => n > 12 && n < 47), `it says that it turns: a little way round and back (sides ${[...seen].sort((m, n) => m - n).join(", ")})`);
  for (const sum of ["90", "30", "60", "45"]) await spend(pa, sum);
  ok(await facing(4000), "an expense recorded: it turns once for it, and faces you again");
  // (on a busy machine its turn starts late: a finger put on it then would find it part of the way round. A second of facing you, and it's over)
  for (let still = 0, end = Date.now() + 10_000; still < 20 && Date.now() < end; await nap(50)) still = (await side()) === 0 ? still + 1 : 0;
  await pa.evaluate(() => window.scrollTo(0, 0));
  await nap(300);
  const f = await finger(pa);
  const b = (await world.boundingBox())!;
  const [x, y] = [b.x + b.width * 0.4, b.y + b.height * 0.72];
  // with the finger: as far round as the edge under it has gone
  await f.down(x, y);
  await f.to(x + 8, y, 2, 16);
  await f.to(x + 8 + 60, y, 10, 16);
  const deg = (60 / (0.43 * b.width)) * (180 / Math.PI);
  const at = await side();
  ok(Math.abs(at * 7.5 - deg) <= 7.5, `60px to the right: ${deg.toFixed(0)}° round, as far as its front edge goes under the finger (side ${at}, ${at * 7.5}°)`);
  await pa.screenshot({ path: join(out, "turn-zh-390x664.png") });
  await f.to(x + 8 - 60, y, 14, 16);
  const back = await side();
  ok(Math.abs((48 - back) * 7.5 - deg) <= 7.5, `the other way: as far round to the left (side ${back})`);
  await nap(150);
  await f.up();
  ok((await facing(3000)) && (await pa.locator("dialog[open]").count()) === 0, "let go: it comes round to face you, and turning it opened nothing");
  // thrown: all the way round
  await f.down(x, y);
  await f.to(x + 110, y, 5, 8);
  await f.up();
  const round = new Set<number>();
  for (const end = Date.now() + 2500; Date.now() < end; await nap(25)) round.add(await side());
  ok(Math.max(...round) > 36 && [...round].filter((n) => n > 12 && n < 36).length >= 3 && (await facing(1500)), `thrown: right the way round (${round.size} sides seen), and it faces you again`);
  // up the page is the page's; a tap is a tap
  await f.down(x, y);
  await f.to(x + 3, y - 90, 8, 16);
  const scrolled = await pa.evaluate(() => window.scrollY);
  const still = (await side()) === 0;
  await f.up();
  ok(scrolled > 20 && still, `a finger going up over it scrolls the page (${Math.round(scrolled)}px), and it doesn't turn`);
  await pa.evaluate(() => window.scrollTo(0, 0));
  await nap(500);
  await f.down(x, y);
  await nap(40);
  await f.up();
  await pa.getByRole("dialog").locator(".split-worlds").waitFor({ timeout: 3000 });
  ok(true, "a tap on it still opens 换小世界");
  await pa.keyboard.press("Escape");
  await closed(pa);
  // with less motion it goes with the finger, and is simply back; and nothing turns by itself
  await pa.emulateMedia({ reducedMotion: "reduce" });
  await pa.reload();
  await world.waitFor();
  await nap(2600);
  ok((await side()) === 0, "with less motion it doesn't turn by itself");
  await f.down(x, y);
  await f.to(x + 60, y, 10, 16);
  const held = await side();
  await f.up();
  await nap(60);
  ok(held > 2 && (await side()) === 0, `but it goes with the finger (side ${held}), and is simply back when it's let go`);
  // no sheet to be had: the still picture, and nothing amiss
  await pa.emulateMedia({ reducedMotion: "no-preference" });
  await a.route(/-turn[-.][^/]*avif/, (r) => r.abort());
  await pa.getByRole("button", { name: t("worldPick"), exact: true }).click();
  await pa.getByRole("dialog").getByRole("button", { name: t("worldSea"), exact: true }).click();
  await closed(pa);
  await nap(2500);
  await f.down(x, y);
  await f.to(x + 80, y, 8, 16);
  const none = (await world.getAttribute("class"))!.includes("is-turning");
  await f.up();
  ok(!none && (await world.locator("img").evaluate((e) => (e as HTMLImageElement).naturalWidth > 0 && getComputedStyle(e).visibility === "visible")), "with no signal for its other sides, it is the still picture it was");
  await a.close();
}

async function pushing() {
  if (!local) {
    console.log("push: skipped (it starts a ledger, so it needs the server on this machine)");
    return;
  }
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const a = await phone(390, 664, "zh", "no-preference");
  const pa = await open(a, true);
  await start(pa, "推一推", ["阿甲"]);
  await pa.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pa, "90");
  await nap(500);
  // from 账目 to 结清: the faces go there from their seats
  await pa.evaluate(() => ([...document.querySelectorAll<HTMLElement>('[role="tab"]')].find((x) => x.id === "split-settle-tab") ?? document.querySelectorAll<HTMLElement>('[role="tab"]')[1]).click());
  await pa.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(0))));
  const flights = await pa.evaluate(() => [...document.querySelectorAll(".split-graph-node")].map((n) => n.getAnimations().map((x) => (x.effect as KeyframeEffect).getKeyframes()[0].transform).join()).filter((x) => x?.startsWith("translate(")).length);
  ok(flights === 2 && (await pa.locator("#split-settle.is-flying").count()) === 1, `结清 opened: both faces on their way from the table to the picture (${flights})`);
  // (the amount leans the way it can go, twice, before it is still)
  await nap(4200);
  const pill = pa.locator(".split-graph-label[data-push]").first();
  const middle = async () => {
    const b = (await pill.locator("rect").first().boundingBox())!;
    return [b.x + b.width / 2, b.y + b.height / 2] as const;
  };
  ok((await pa.locator(".split-graph-edge").count()) === 1 && (await pa.locator(".split-graph-hint").innerText()).trim() === t("pushHint"), "two people, one transfer: a picture of it, and under it that its amount can be pushed");
  const grip = (await pill.locator(".split-graph-grip").boundingBox())!;
  ok(grip.height >= 44 && grip.width >= 44, `what a thumb takes it by is big enough (${Math.round(grip.width)} by ${Math.round(grip.height)}px)`);
  await pa.screenshot({ path: join(out, "push-zh-390x664.png") });
  const f = await finger(pa);
  const [x, y] = await middle();
  const hand = async () => {
    const b = await pa.locator(".split-graph-hand rect").first().boundingBox().catch(() => null);
    return b ? b.x + b.width / 2 : null;
  };
  const paid = () => pa.locator(".split-due-ring.is-paid").count();
  // a little way, and let go: back where it was, nothing marked
  await f.down(x, y);
  await f.to(x + 14, y, 2, 16);
  const from = (await hand())!;
  await f.to(x + 34, y, 4, 16);
  const at = (await hand())!;
  ok(Math.abs(at - from - 20) < 2, `it goes with the finger (20px on, ${(at - from).toFixed(1)}px)`);
  await nap(120);
  await f.up();
  await nap(700);
  const [backX] = await middle();
  ok((await hand()) === null && Math.abs(backX - x) < 1 && (await paid()) === 0 && (await pa.locator(".split-square").count()) === 0, "let go early: it slides back, and nothing is marked");
  // up and down over it is the page's
  await f.down(x, y);
  await f.to(x + 3, y - 60, 6, 16);
  const scrolled = await pa.evaluate(() => window.scrollY);
  ok((await pa.locator(".split-graph-hand").count()) === 0 && scrolled > 20, `a finger going up over it scrolls the page (${Math.round(scrolled)}px) and moves nothing`);
  await f.up();
  await pa.evaluate(() => window.scrollTo(0, 0));
  await nap(500);
  // a tap: the transfer
  const [tx, ty] = await middle();
  await f.down(tx, ty);
  await nap(40);
  await f.up();
  await marking(pa).waitFor({ timeout: 3000 });
  ok((await pa.getByRole("dialog").locator(".split-figure").innerText()) === "$45.00", "a tap on it opens the transfer");
  await pa.keyboard.press("Escape");
  await closed(pa);
  await nap(300);
  // most of the way: marked, the last one, so the seal comes down, and nothing lies over it
  const [px, py] = await middle();
  const face = (await pa.locator(".split-graph-node.is-payee .split-graph-dot").boundingBox())!;
  const far = face.x - px;
  await f.down(px, py);
  await f.to(px + 12, py, 2, 16);
  await f.to(px + 12 + far * 0.7, py, 8, 16);
  ok((await pa.locator(".split-graph-node.is-ready").count()) === 1, "near enough: the face it is for lights up");
  await pa.screenshot({ path: join(out, "push-near-zh-390x664.png") });
  await nap(120);
  await f.up();
  await pa.locator(".split-square.is-stamping").waitFor({ timeout: 3000 });
  await nap(900);
  const undo = pa.getByRole("button", { name: t("undoLast"), exact: true });
  ok((await paid()) === 1 && (await pa.locator(".ui-toast").count()) === 0 && (await undo.count()) === 1, "let go there: marked as paid; it was the last, so the seal comes down, no toast over it, and 撤销最后一笔 under it");
  await pa.screenshot({ path: join(out, "push-square-zh-390x664.png") });
  const found = (await new AxeBuilder({ page: pa }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${JSON.stringify(n.target)}`));
  ok(!found.length, `the seal on the ledger's little world: nothing found by axe${found.length ? `\n     ${found.join("\n     ")}` : ""}`);
  await undo.click();
  await nap(900);
  ok((await pa.locator(".split-square").count()) === 0 && (await pa.locator(".split-graph-label[data-push]").count()) === 1 && (await pa.locator(".split-graph-hint").count()) === 0, "撤销: the picture is back, its amount to push again (and having done it once, nothing says that it can be)");
  // thrown: a short, quick one is enough
  const [qx, qy] = await middle();
  await f.down(qx, qy);
  await f.to(qx + 64, qy, 2, 0);
  await f.up();
  await pa.locator(".split-square").waitFor({ timeout: 3000 });
  ok((await paid()) === 1, "thrown toward them: marked too");
  await undo.click();
  await nap(900);
  // it is known now: opened again, nothing says it can be done
  await pa.reload();
  await pa.getByRole("tab", { name: t("settle") }).click();
  await nap(1500);
  ok((await pa.locator(".split-graph-hint").count()) === 0 && (await pa.locator(".is-leaning").count()) === 0, "having pushed one once, the line that says so is gone");
  // with less motion
  await pa.emulateMedia({ reducedMotion: "reduce" });
  await pa.reload();
  await pa.getByRole("tab", { name: t("settle") }).click();
  await nap(400);
  const [rx, ry] = await middle();
  await f.down(rx, ry);
  await f.to(rx + 12, ry, 2, 16);
  await f.to(rx + 12 + far * 0.7, ry, 6, 16);
  await nap(100);
  await f.up();
  await nap(300);
  ok((await paid()) === 1 && (await pa.locator(".split-square").count()) === 1 && (await pa.locator(".split-light").count()) === 0, "with less motion: pushed the same, marked at once, and nothing is thrown up");
  await undo.click();
  // locked: nothing to push
  await button(pa, "more").click();
  await pa.getByRole("dialog").getByRole("button", { name: re(t("lockIt")) }).click();
  await pa.getByRole("dialog").getByRole("button", { name: re(t("unlockIt")) }).waitFor();
  await pa.keyboard.press("Escape");
  await closed(pa);
  ok((await pa.locator(".split-graph").count()) === 1 && (await pa.locator("[data-push]").count()) === 0, "a locked ledger: the picture, and nothing in it to push");
  await a.close();

  // a phone's share sheet: 发给阿甲 hands it the reminder
  const c = await phone(390, 664, "zh");
  // (as words: a function written here and given a name wouldn't run in the page)
  await c.addInitScript(`window.shared = []; Object.defineProperty(navigator, "share", { configurable: true, value: (x) => { window.shared.push(x); return Promise.resolve(); } });`);
  const pc = await open(c, true);
  await start(pc, "聚餐", ["阿甲"]);
  await pc.waitForFunction(`JSON.parse(localStorage.getItem(${JSON.stringify(KEPT)})).held[0].made === true`);
  await spend(pc, "90");
  await pc.getByRole("tab", { name: t("settle") }).click();
  await pc.locator(".split-due > button.split-row").first().click();
  await pc.waitForFunction(() => document.querySelector("dialog[open] .split-remind-text")?.textContent?.includes("#v="), undefined, { timeout: 15_000 });
  const words = await pc.locator("dialog[open] .split-remind-text").innerText();
  await pc.screenshot({ path: join(out, "push-remind-zh-390x664.png") });
  await pc.getByRole("dialog").getByRole("button", { name: say("zh", "remindShare", { who: "阿甲" }), exact: true }).click();
  const shared = (await pc.evaluate(() => (window as unknown as { shared: { text: string }[] }).shared)) as { text: string }[];
  ok(shared.length === 1 && shared[0].text === words, "发给阿甲: the phone's own share sheet gets the reminder, word for word");
  await pc.keyboard.press("Escape");
  await closed(pc);
  ok(/提醒过$/.test((await pc.locator(".split-due .split-row-text > span").first().innerText()).trim()), "and its line says when");
  await c.close();
}

if (what === "all" || what === "walk") for (const lang of ["zh", "en"] as const) for (const [w, h] of [[390, 844], [390, 664], [375, 553], [360, 800], [320, 568]]) if (!only || only.includes(`${lang}-${w}x${h}`)) await walk(lang, w, h);
if (what === "all" || what === "fits") await upToAFinger(fits);
if (what === "all" || what === "behave") await upToAFinger(behave);
// (the photos alone, as behave has them: quicker when they are being worked on)
if (what === "photos" && local) await upToAFinger(photos);
if (what === "all" || what === "gate") await upToAFinger(gate);
if ((what === "all" || what === "friends") && local) await upToAFinger(friends);
if ((what === "all" || what === "read") && local) await upToAFinger(reading);
if ((what === "all" || what === "members") && local) await upToAFinger(forMembers);
if (what === "all" || what === "view") await upToAFinger(viewing);
if (what === "all" || what === "search") await upToAFinger(searching);
if (what === "all" || what === "pay") await upToAFinger(paying);
if (what === "all" || what === "kinds") await upToAFinger(kinding);
if (what === "all" || what === "refund") await upToAFinger(refunding);
if (what === "all" || what === "payers") await upToAFinger(paying2);
if (what === "all" || what === "items") await upToAFinger(itemizing);
if (what === "all" || what === "sentence") await upToAFinger(sentencing);
if (what === "all" || what === "say") await upToAFinger(sayingIt);
if (what === "all" || what === "monthly") await upToAFinger(monthing);
if (what === "all" || what === "count") await counting();
if (what === "all" || what === "table") await tabling();
if (what === "all" || what === "movein") await movingIn();
if (what === "all" || what === "trips") await trips();
if (what === "all" || what === "moment") await upToAFinger(momenting);
if (what === "all" || what === "graph") await upToAFinger(graphing);
if (what === "all" || what === "crowd") await upToAFinger(crowding);
if (what === "all" || what === "adjust") await upToAFinger(adjusting);
if (what === "all" || what === "cover") await upToAFinger(covering);
if (what === "all" || what === "others") await upToAFinger(payingForOthers);
if (what === "all" || what === "total") await upToAFinger(totalling);
if (what === "all" || what === "people") await upToAFinger(everybody);
if (what === "all" || what === "way") await upToAFinger(keepingTheWay);
if (what === "all" || what === "code") await upToAFinger(coding);
if (what === "all" || what === "review") await upToAFinger(reviewing);
if (what === "all" || what === "remind") await upToAFinger(reminding);
if (what === "all" || what === "thanks") await upToAFinger(thanking);
if (what === "all" || what === "everyone") await upToAFinger(askingEveryone);
if (what === "all" || what === "ownmail") await upToAFinger(leavingMail);
if (what === "all" || what === "auto") await upToAFinger(remindingItself);
if (what === "all" || what === "remind" || what === "keyboard") await upToAFinger(keyboarding);
if (what === "all" || what === "sheet") await upToAFinger(sheeting);
if (what === "all" || what === "keys") await upToAFinger(keysing);
if ((what === "all" || what === "amount") && local) await upToAFinger(retyping);
if (what === "all" || what === "swipe") await upToAFinger(swiping);
if (what === "all" || what === "motion") await upToAFinger(turning);
if (what === "all" || what === "enter") await upToAFinger(entering);
if (what === "all" || what === "own") await upToAFinger(owning);
if (what === "all" || what === "begin") await upToAFinger(beginning);
if (what === "all" || what === "ticket") await upToAFinger(ticketing);
if (what === "all" || what === "place") await upToAFinger(placing);
if (what === "all" || what === "kept") await upToAFinger(keeping);
if (what === "all" || what === "tick") await upToAFinger(ticking);
if (what === "all" || what === "held") await upToAFinger(lingering);
if (what === "all" || what === "undo") await upToAFinger(undoing);
if (what === "all" || what === "hub") await upToAFinger(hubbing);
if (what === "all" || what === "late") await upToAFinger(lateness);
if (what === "all" || what === "carry") await upToAFinger(carrying);
if (what === "all" || what === "import") await upToAFinger(importing);
if (what === "all" || what === "sample") await sampling();
if (what === "all" || what === "manual") await manualing();
if (what === "all" || what === "worst") await upToAFinger(worsting);
if (what === "all" || what === "faces") await upToAFinger(facing);
if (what === "all" || what === "push") await upToAFinger(pushing);
if (what === "all" || what === "turn") await upToAFinger(turningWorld);
if (what === "speed") await upToAFinger(speeding);
ok(errors.length === 0, errors.length ? `console errors:\n${errors.join("\n")}` : "no console errors anywhere");
await browser.close();
console.log(failed ? `\n${failed} FAILED (pictures in ${out})` : `\nall good (pictures in ${out})`);
process.exit(failed ? 1 : 0);
