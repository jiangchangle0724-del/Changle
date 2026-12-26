/**
 * The site's addresses: one page, one address.
 *
 *   /                 home (party)          /g/<slug>          a game's card, over home
 *   /tools, /wish     the other home tabs   /g/<slug>/play     the game, on one phone (?c=: a link
 *   /tools/<tool>     a tool on its page                         of the game's own, 猜歌名's challenges)
 *                     (currency, clock, price; ?t=&c=… : a time or a sum someone sent)
 *                                                            /g/draw-and-guess/guess   画给朋友猜: a drawing that is its link (?c=)
 *   /games/<id>       games for an occasion
 *   /wish/<number>    the wish jar with that wish's star out   /wish/new: with a paper to write on
 *   /tools/finance    心里有数 · MoneyLens, which lives at money.changle.ca: the way in from there
 *                     (?handoff=<nonce>, tools/Finance.tsx)
 *   /tools/jian       见山 · Worth the Climb, at jian.changle.ca: the way in for a member who wants Claude to write there (tools/Jian.tsx)
 *   /t/<CODE>         an online table       /tv, /tv/<CODE>    the big screen (?g=<slug>)
 *   /me, /me/friends, /admin, /u/<id>, /chat/<id>             accounts (/me/toy: making your 公仔;
 *                                                             /me/figure: the lifelike figure before it, unlinked;
 *                                                             /me/email-cancel#<link>: cancels a waiting 换邮箱;
 *                                                             /me/delete-cancel#<link>: a waiting deletion)
 *   /dj               the DJ booth's speaker (a big screen)    /dj/test           its sound check
 *   /nye              New Year's Eve on a phone               /nye/tv            midnight on the big screen
 *   /cny              Lunar New Year games                   /cny/tv            the dinner countdown
 *   /split, /split/<id>   两清: the ledgers on this phone, and one of them (its card is on the Tools tab)
 *   /split/guide          怎么用: its manual
 *   /member           membership: what members get, the prices, your free uses left (docs/membership.md)
 *   /settings, /login open that sheet over home (the address then goes back to /)
 *   /en/…, /zh/…      the same page in one language, whatever the phone's (`inTongues`): what search
 *                     engines list, as a page whose language depends on the reader is read by them in one only
 *
 * Links from before (changle.ca/#/g/truth, /#/r/ABCD, /#/tv/ABCD) are rewritten on arrival, so
 * every link ever shared, and 到此一游's own links, still land in the right place.
 *
 * No router library: the History API, plus one click handler so an ordinary <a href="/me"> stays
 * inside the page. /eat, /when, /go, /tuan, /trip, /hide, /party and /hang-on are other Workers: links there
 * load a real page.
 */
import { useEffect, useRef, useState } from "react";
import { GAMES, GAME_BY_ID, isGameId, type GameId } from "./games/registry";
import type { HomeTab } from "./home/Home";
import { bare, langIn, type Lang } from "./i18n";
import { isToolId, type ToolId } from "./tools/ids";

// The router needs only these names. Intros, search copy and game lists load with CollectionPage.
export const COLLECTION_TITLES = {
  nianhui: { zh: "年会和团建游戏", en: "Office party games" },
  family: { zh: "全家一起玩", en: "Family games" },
  drinking: { zh: "酒桌游戏", en: "Drinking games" },
  icebreaker: { zh: "破冰游戏", en: "Icebreakers" },
};
export type CollectionId = keyof typeof COLLECTION_TITLES;
const isCollectionId = (s: string): s is CollectionId => Object.prototype.hasOwnProperty.call(COLLECTION_TITLES, s);

/** a desk of the back office (account/AdminPage.tsx) */
export type AdminDesk = "now" | "numbers" | "content" | "members" | "settings";

export type Route =
  /** `wish`: one wish's own address, on the wish tab, or a new one to write */
  | { kind: "home"; tab: HomeTab; game?: GameId; open?: "settings" | "login"; wish?: number | "new" }
  /** `guess`: 画给朋友猜, a drawing sent as a link (`c`), or one to be made (party/draw/friend) */
  | { kind: "game"; id: GameId; c?: string; guess?: true }
  /** `q`: what a link sent round carries (a time and its cities; an amount), as the address has it */
  | { kind: "tool"; id: ToolId; q?: string }
  | { kind: "collection"; id: CollectionId }
  /** 心里有数 · MoneyLens's page here (tools/Finance.tsx). `handoff`: the nonce money.changle.ca sent the browser with, to get a code for. */
  | { kind: "finance"; handoff?: string }
  /** the same for 见山 · Worth the Climb (tools/Jian.tsx), sent by jian.changle.ca */
  | { kind: "jian"; handoff?: string }
  | { kind: "room"; code: string }
  | { kind: "me"; tab?: "friends" }
  | { kind: "figure" }
  /** making your 公仔 */
  | { kind: "toy" }
  | { kind: "emailCancel" }
  /** a page of its own to sign in on. `next`: where they were going (a tool's door sent them) */
  | { kind: "signin"; next?: string }
  | { kind: "privacy" | "terms" }
  | { kind: "deleteCancel" }
  | { kind: "admin"; /** where it leads once it's open: another tool's own page for the owner */ next?: string; desk?: AdminDesk }
  /** `paid`: the Checkout session Stripe sent the buyer back with (worker/stripe.ts) */
  | { kind: "member"; paid?: string }
  | { kind: "user"; id: string }
  | { kind: "chat"; id: string }
  | { kind: "tv"; code?: string; game?: GameId }
  | { kind: "djtest" }
  | { kind: "nye" | "cny"; tv?: boolean }
  | { kind: "split"; id?: string }
  | { kind: "dev"; search: string };

/** What the site keeps on each history entry. */
export type HistoryMark = {
  /** an entry this site added itself, so its ‹ can go back to the page before */
  inSite?: boolean;
  /** a place of the bar at the bottom, opened on top of the games (goPlace) */
  door?: boolean;
  /** an open sheet's entry (components/Sheet.tsx): the back button closes the sheet */
  sheet?: string;
};

const BY_SLUG = new Map(GAMES.map((g) => [g.slug, g.id]));

/** An address a link names, when it's a page of ours: never another site, whatever it says (null). */
export function ours(address: string): string | null {
  if (!/^\/(?![/\\])/.test(address) || address.length > 300) return null;
  try {
    const u = new URL(address, "https://changle.ca");
    return u.origin === "https://changle.ca" && !u.pathname.startsWith("//") ? u.pathname + u.search : null;
  } catch {
    return null;
  }
}

/** A game from its address, or from its old id (the links before slugs used ids). */
export function gameFrom(s: string): GameId | undefined {
  const k = s.toLowerCase();
  return BY_SLUG.get(k) ?? (isGameId(k) ? k : undefined);
}

// development only: /dev/show (the Punchline show with made-up data). Undefined under tests.
const DEV = (import.meta as { env?: { DEV?: boolean } }).env?.DEV;
// Take the local preview time before current() canonicalises the URL. Keep ticking from there.
export const nyeNow = DEV ? previewClock() : () => new Date();
function previewClock() {
  const start = Date.parse(new URLSearchParams(location.search).get("now") ?? "");
  const offset = Number.isFinite(start) ? start - Date.now() : 0;
  return () => new Date(Date.now() + offset);
}

// The Lunar New Year invitation stays up through Lantern Festival. Keep the game list off home.
export function homeSeason(now: Date) {
  const date = (now.getMonth() + 1) * 100 + now.getDate();
  if (date >= 1220 || date === 101) return "nye";
  if (now.getFullYear() === 2027 && date >= 120 && date <= 220) return "cny";
}
/** Days from today to the day itself, the New Year's or the Lunar New Year's: 1 means tonight, 0 or less that it has come. */
export const daysTo = (season: "nye" | "cny", now: Date) => Math.round(((season === "cny" ? Date.UTC(2027, 1, 6) : Date.UTC(now.getFullYear() + (now.getMonth() ? 1 : 0), 0, 1)) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
const USER = "(u[a-z0-9]{6,20})";
const TABLE = "([A-Za-z0-9]{1,8})";

/** What of an address's query is a tool's own: one-letter names, plain values. Everything else (from=, utm_…) goes. */
function toolQuery(search: string) {
  const own: string[] = [];
  new URLSearchParams(search).forEach((v, k) => /^[a-z]$/.test(k) && /^[A-Za-z0-9.,_~-]{1,300}$/.test(v) && own.push(`${k}=${v}`));
  return own.join("&");
}

export function parse(pathname: string, search = ""): Route {
  const p = bare(pathname).replace(/\/+$/, "") || "/";
  let m: RegExpExecArray | null;
  if (p === "/") return { kind: "home", tab: "party" };
  if ((m = /^\/(nye|cny)(\/tv)?$/.exec(p))) return { kind: m[1] as "nye" | "cny", tv: !!m[2] };
  if (p === "/tools" || p === "/wish") return { kind: "home", tab: p.slice(1) as HomeTab };
  // (a full stop a chat took for part of the link does no harm; one that has no number is the jar)
  if ((m = /^\/wish\/(new|[1-9]\d{0,8})?/.exec(p))) return { kind: "home", tab: "wish", ...(m[1] ? { wish: Number(m[1]) || "new" } : {}) };
  if (p === "/tools/finance" || p === "/tools/jian") {
    const kind = p === "/tools/jian" ? "jian" : "finance";
    const h = new URLSearchParams(search).get("handoff");
    // (kept in the address while the page is up, so that it is still there after a sheet closes; only what could be a nonce is kept)
    return h && /^[A-Za-z0-9_-]{20,64}$/.test(h) ? { kind, handoff: h } : { kind };
  }
  if ((m = /^\/tools\/([a-z]+)$/.exec(p)) && isToolId(m[1])) {
    const q = toolQuery(search);
    return q ? { kind: "tool", id: m[1], q } : { kind: "tool", id: m[1] };
  }
  if ((m = /^\/games\/([a-z]+)$/.exec(p)) && isCollectionId(m[1])) return { kind: "collection", id: m[1] };
  if (p === "/settings") return { kind: "home", tab: "party", open: "settings" };
  if (p === "/login") return { kind: "home", tab: "party", open: "login" };
  if ((m = /^\/g\/([A-Za-z0-9-]+)(\/play|\/guess)?$/.exec(p))) {
    const id = gameFrom(m[1]);
    const guess = m[2] === "/guess";
    // (what a chat took for part of the link comes off its end)
    if (guess && id === "draw") return { kind: "game", id, guess, c: /^[\w-]{1,1600}/.exec(new URLSearchParams(search).get("c") ?? "")?.[0] };
    if (id && !guess) {
      const g = GAME_BY_ID[id];
      // a game that plays from a big screen (the DJ booth) is played at that screen's address
      if (m[2] && g.speaker) return { kind: "tv", game: id };
      // one on its own Worker (一起跳): the page opens on its card here, and current() leaves for its stage
      if (m[2] && g.stage) return { kind: "home", tab: "party", game: id };
      if (m[2] && g.ready) {
        const c = new URLSearchParams(search).get("c");
        return c && /^[A-Za-z0-9_-]{1,2400}$/.test(c) ? { kind: "game", id, c } : { kind: "game", id };
      }
      // (a hidden game has no card: only its own /play address opens it, nothing else is a page)
      if (!g.hidden) return { kind: "home", tab: "party", game: id };
    }
  }
  if ((m = new RegExp(`^/t/${TABLE}$`).exec(p))) return { kind: "room", code: m[1].toUpperCase() };
  if (p === "/me") return { kind: "me" };
  if (p === "/privacy" || p === "/terms") return { kind: p.slice(1) as "privacy" | "terms" };
  if (p === "/signin") {
    const next = ours(new URLSearchParams(search).get("next") ?? "");
    return { kind: "signin", ...(next ? { next } : {}) };
  }
  if (p === "/me/friends") return { kind: "me", tab: "friends" };
  if (p === "/me/figure") return { kind: "figure" };
  if (p === "/me/toy") return { kind: "toy" };
  if (p === "/me/email-cancel") return { kind: "emailCancel" };
  if (p === "/me/delete-cancel") return { kind: "deleteCancel" };
  if (p === "/admin") {
    const q = new URLSearchParams(search);
    const next = q.get("next") ?? "";
    const desk = q.get("desk") ?? "";
    return { kind: "admin", ...(/^\/(tuan|go)\/[\w/-]*$/.test(next) ? { next } : {}), ...(/^(numbers|content|members|settings)$/.test(desk) ? { desk: desk as AdminDesk } : {}) };
  }
  if (p === "/member") {
    const paid = new URLSearchParams(search).get("paid");
    return paid && /^cs_(test|live)_\w{10,200}$/.test(paid) ? { kind: "member", paid } : { kind: "member" };
  }
  if ((m = new RegExp(`^/u/${USER}$`).exec(p))) return { kind: "user", id: m[1] };
  if ((m = new RegExp(`^/chat/${USER}$`).exec(p))) return { kind: "chat", id: m[1] };
  if ((m = /^\/tv(?:\/([A-Za-z0-9]{4}))?$/i.exec(p))) {
    const g = new URLSearchParams(search).get("g");
    return { kind: "tv", code: m[1]?.toUpperCase(), game: g ? gameFrom(g) : undefined };
  }
  // changle.ca/dj: a big screen with the DJ booth up (it's the speaker); /dj/test checks the sound alone
  if (p.toLowerCase() === "/dj") return { kind: "tv", game: "dj" };
  if (p.toLowerCase() === "/dj/test") return { kind: "djtest" };
  // 两清: its own pages inside the site (only /split/api, later, is another Worker). A link that is sent
  // names the ledger's little world after its id, for the picture a chat shows with it (split/invite.ts).
  // (its manual has an address of its own: too short a word to be a ledger's id)
  if (p === "/split/guide") return { kind: "split", id: "guide" };
  if ((m = /^\/split(?:\/([A-Za-z0-9_-]{6,64})(?:\/[a-z]{2,12})?)?$/.exec(p))) return m[1] ? { kind: "split", id: m[1] } : { kind: "split" };
  if (p === "/dev/show" && DEV) return { kind: "dev", search };
  // an address that isn't a page: home (and the address bar says so)
  return { kind: "home", tab: "party" };
}

export function pathOf(r: Route): string {
  switch (r.kind) {
    case "home":
      return r.game ? `/g/${GAME_BY_ID[r.game].slug}` : r.tab === "party" ? "/" : `/${r.tab}${r.wish ? `/${r.wish}` : ""}`;
    case "game":
      return `/g/${GAME_BY_ID[r.id].slug}/${r.guess ? "guess" : "play"}${r.c ? `?c=${r.c}` : ""}`;
    case "tool":
      return `/tools/${r.id}${r.q ? `?${r.q}` : ""}`;
    case "finance":
    case "jian":
      return `/tools/${r.kind}${r.handoff ? `?handoff=${r.handoff}` : ""}`;
    case "collection":
      return `/games/${r.id}`;
    case "room":
      return `/t/${r.code}`;
    case "me":
      return r.tab === "friends" ? "/me/friends" : "/me";
    case "figure":
      return "/me/figure";
    case "toy":
      return "/me/toy";
    case "emailCancel":
      return "/me/email-cancel";
    case "signin":
      return r.next ? `/signin?next=${encodeURIComponent(r.next)}` : "/signin";
    case "privacy":
    case "terms":
      return `/${r.kind}`;
    case "deleteCancel":
      return "/me/delete-cancel";
    case "admin":
      return r.next ? `/admin?next=${r.next}` : r.desk && r.desk !== "now" ? `/admin?desk=${r.desk}` : "/admin";
    case "member":
      return r.paid ? `/member?paid=${r.paid}` : "/member";
    case "user":
      return `/u/${r.id}`;
    case "chat":
      return `/chat/${r.id}`;
    case "tv":
      if (r.game === "dj" && !r.code) return "/dj";
      return `/tv${r.code ? `/${r.code}` : ""}${r.game ? `?g=${GAME_BY_ID[r.game].slug}` : ""}`;
    case "djtest":
      return "/dj/test";
    case "nye":
    case "cny":
      return "/" + r.kind + (r.tv ? "/tv" : "");
    case "split":
      return r.id ? `/split/${r.id}` : "/split";
    case "dev":
      return `/dev/show${r.search}`;
  }
}

/** The pages that also have an address in each language (scripts/postbuild.ts writes them). */
export const inTongues = (r: Route) => r.kind === "collection" || r.kind === "tool" || (r.kind === "home" && r.tab !== "wish" && !r.open) || ((r.kind === "nye" || r.kind === "cny") && !r.tv) || (r.kind === "split" && !r.id);
export const pathIn = (lang: Lang, r: Route) => `/${lang}${pathOf(r).replace(/^\/$/, "")}`;

/** The address an old #-link stands for, or null when the hash isn't one. #/g/<id> opened the game itself. */
export function fromLegacyHash(hash: string): string | null {
  if (!hash.startsWith("#/")) return null;
  const [path, query = ""] = hash.slice(1).split("?");
  let m: RegExpExecArray | null;
  if ((m = /^\/g\/([a-z]+)/.exec(path))) {
    const id = gameFrom(m[1]);
    return id ? `/g/${GAME_BY_ID[id].slug}/play` : "/";
  }
  if ((m = new RegExp(`^/r/${TABLE}`).exec(path))) return `/t/${m[1].toUpperCase()}`;
  if ((m = /^\/tv(?:\/([A-Za-z0-9]{4}))?/.exec(path))) {
    const g = new URLSearchParams(query).get("g");
    const id = g ? gameFrom(g) : undefined;
    return pathOf({ kind: "tv", code: m[1]?.toUpperCase(), game: id });
  }
  if (/^\/dj\/test\b/.test(path)) return "/dj/test";
  if (/^\/dev\/show/.test(path)) return `/dev/show${query ? `?${query}` : ""}`;
  if (/^\/me\b/.test(path)) return path.includes("friends") ? "/me/friends" : "/me";
  if (/^\/admin\b/.test(path)) return "/admin";
  if (/^\/member\b/.test(path)) return "/member";
  if ((m = new RegExp(`^/u/${USER}`).exec(path))) return `/u/${m[1]}`;
  if ((m = new RegExp(`^/chat/${USER}`).exec(path))) return `/chat/${m[1]}`;
  if (/^\/tools/.test(path)) return "/tools";
  if (/^\/wish/.test(path)) return "/wish";
  return "/";
}

export const SITE = "开席 Lazy Susan";
export const named = (name: string) => `${name} · ${SITE}`;

/** The tab's title for the front door, a game, a table and the big screen. The other pages': titles.ts, which comes with them. */
export function titleHere(r: Route, lang: Lang): string | undefined {
  const zh = lang === "zh";
  switch (r.kind) {
    case "home":
      if (r.game) return gameTitle(r.game);
      return r.tab === "tools" ? named(zh ? "工具" : "Tools") : r.tab === "wish" ? named(zh ? "许愿罐" : "The Wish Jar") : SITE;
    case "game":
      return gameTitle(r.id);
    case "room":
      return named(`${zh ? "桌号" : "Table"} ${r.code}`);
    case "tv":
      return named(r.game === "dj" ? (zh ? "打碟" : "DJ Booth") : zh ? "大屏幕" : "Big screen");
  }
}

/** (the per-game pages built by scripts/postbuild.ts use the same words) */
export const gameTitle = (id: GameId) => named(`${GAME_BY_ID[id].name.zh} ${GAME_BY_ID[id].name.en}`);

// ---------- moving between pages ----------

const NAV = "changle:navigate";
const here = () => window.location.pathname + window.location.search;
export const mark = () => (window.history.state ?? null) as HistoryMark | null;

// History changes go through here, one at a time. history.back() lands later (a popstate event),
// so whatever is asked for meanwhile waits its turn: otherwise a sheet that opens as another
// closes, or a page change right after a sheet closes, would be undone by the late back.
// Each open sheet has an entry of its own on top of its page's entry, so the phone's back button
// closes the sheet instead of leaving the page.

/**
 * An open sheet's entry. `close` runs when the sheet must go (the back button took its entry, or the
 * page is changing). A guard (useBackGuard) has `popped` instead: it answers the back button only,
 * and simply goes away when the page changes.
 */
type Overlay = { token: string; close: () => void; pushed: boolean; popped?: () => void };
/** open sheets that keep an entry, bottom to top */
const overlays: Overlay[] = [];
/** entries on top whose sheets closed just now: the next sheet to open takes one over */
let spare = 0;
/** history.go() calls still to land */
let backs = 0;
let backTimer: ReturnType<typeof setTimeout> | undefined;
/** the page's own entry under the sheets: its inSite decides what ‹ does */
let under: HistoryMark | null = null;
const waiting: (() => void)[] = [];
// sheet ids differ on every page load: history.state survives a reload
const LOAD = Date.now().toString(36);
let seq = 0;

function settled(fn: () => void) {
  if (backs === 0 && spare === 0) fn();
  else waiting.push(fn);
}

function flush() {
  while (backs === 0 && spare === 0 && waiting.length) waiting.shift()!();
}

function goBackBy(n: number) {
  if (n <= 0) return;
  backs++;
  clearTimeout(backTimer);
  // a back that never lands (nothing to go back to) mustn't hold everything up; a slow one on a
  // busy phone still gets well over a second
  backTimer = setTimeout(() => {
    backs = 0;
    flush();
  }, 1500);
  window.history.go(-n);
}

let releasing = false;
/** Entries let go of and not taken over by the end of this moment come off. */
function release() {
  if (releasing) return;
  releasing = true;
  queueMicrotask(() => {
    releasing = false;
    const n = spare;
    spare = 0;
    if (n) goBackBy(n);
    else flush();
  });
}

function onPop() {
  if (backs > 0 && --backs === 0) clearTimeout(backTimer);
  const top = mark()?.sheet;
  const i = top ? overlays.findIndex((o) => o.token === top) : -1;
  // the entry of a sheet that isn't open (from before a reload, or forward into a closed one)
  if (top && i < 0) window.history.replaceState({ inSite: mark()?.inSite } satisfies HistoryMark, "");
  // the back button took these sheets' entries away: they close (a guard hears the back button)
  for (let j = overlays.length - 1; j > i; j--) {
    const o = overlays[j];
    if (!o.pushed) continue;
    overlays.splice(j, 1);
    (o.popped ?? o.close)();
  }
  flush();
}

if (typeof window !== "undefined") window.addEventListener("popstate", onPop);

function pushOver(o: Overlay) {
  const put = () => {
    if (!overlays.includes(o)) return; // closed before its turn
    if (!overlays.some((x) => x.pushed)) under = mark();
    window.history.pushState({ inSite: true, sheet: o.token } satisfies HistoryMark, "");
    o.pushed = true;
  };
  if (spare === 1 && backs === 0) {
    // a sheet closed this very moment (one sheet giving way to another, or StrictMode's second
    // mount): take its entry over instead of going back and forward
    spare = 0;
    window.history.replaceState({ inSite: true, sheet: o.token } satisfies HistoryMark, "");
    o.pushed = true;
  } else settled(put);
}

/** A sheet closed by itself (✕, the backdrop, Esc, a button in it, or gone): its entry comes off, and any sheet above it closes too. */
function closeOverlay(token: string) {
  const i = overlays.findIndex((o) => o.token === token);
  if (i < 0) return;
  const gone = overlays.splice(i);
  for (const o of gone.slice(1).reverse()) o.close();
  const n = gone.filter((o) => o.pushed).length;
  if (n) {
    spare += n;
    release();
  }
}

/** Every open sheet closes and its entry comes off (the page is changing). How many entries that was. */
function closeAll() {
  const open = overlays.splice(0);
  for (const o of [...open].reverse()) o.close();
  const n = open.filter((o) => o.pushed).length + spare;
  spare = 0;
  return n;
}

/** Go to an address inside the site. Sheets open on the page being left close first. */
export function navigate(path: string, replace = false) {
  goBackBy(closeAll());
  settled(() => {
    const now = mark();
    if (replace) window.history.replaceState({ inSite: now?.inSite ?? false } satisfies HistoryMark, "", path);
    else if (path !== here()) window.history.pushState({ inSite: true } satisfies HistoryMark, "", path);
    window.dispatchEvent(new Event(NAV));
  });
}

export const go = (r: Route, replace = false) => navigate(pathOf(r), replace);

/**
 * From one place of the bar at the bottom to another. The games are the front door: another place opens on top of them,
 * and the others take turns there, so the phone's back button comes back to the games before it leaves the site.
 */
export function goPlace(r: Route) {
  if (backs > 0) return;
  const path = pathOf(r);
  const { inSite = false, door } = (overlays.some((o) => o.pushed) || spare ? under : mark()) ?? {};
  if (path === "/" && door) return goBackBy(closeAll() + 1);
  goBackBy(closeAll());
  settled(() => {
    if (bare(window.location.pathname) === "/") window.history.pushState({ inSite: true, door: true } satisfies HistoryMark, "", path);
    else window.history.replaceState({ inSite, door } satisfies HistoryMark, "", path);
    window.dispatchEvent(new Event(NAV));
  });
}

/**
 * One page back: the ‹ arrow, or closing a game's card. Never off the site: a page opened from
 * a link elsewhere goes home instead. A second tap while the first is on its way does nothing.
 */
export function back() {
  if (backs > 0) return;
  const above = overlays.filter((o) => o.pushed).length + spare;
  if ((above ? under : mark())?.inSite) goBackBy(closeAll() + 1);
  else navigate("/", true);
}

/** The other Workers on changle.ca: a link there is a real page load. */
const elsewhere = (path: string) => /^\/(eat|when|go|tuan|trip|hide|party|hang-on)(\/|$)/.test(path);

/** /g/<slug>/play of a game on its own Worker (一起跳): the address of its stage, or null. */
export function stageOf(pathname: string): string | null {
  const m = /^\/g\/([A-Za-z0-9-]+)\/play\/?$/.exec(pathname);
  const id = m ? gameFrom(m[1]) : undefined;
  return (id && GAME_BY_ID[id].stage?.screen) || null;
}

function current(first = false): Route {
  // a sheet's entry left over from before a reload: no sheet is open now
  if (first && mark()?.sheet) window.history.replaceState({ inSite: mark()?.inSite } satisfies HistoryMark, "");
  const legacy = fromLegacyHash(window.location.hash);
  if (legacy) window.history.replaceState(mark(), "", legacy);
  // its stage is another Worker's page: a real page load, in place of this entry
  const stage = first ? stageOf(window.location.pathname) : null;
  if (stage) window.location.replace(stage);
  const r = parse(window.location.pathname, window.location.search);
  // the address as the site writes it: a game's old id, a trailing slash, a page that isn't one
  // (with its language in front for as long as it's read in that one)
  const tongue = langIn(window.location.pathname);
  const canonical = tongue && inTongues(r) && (first || document.documentElement.lang.startsWith(tongue)) ? pathIn(tongue, r) : pathOf(r);
  // (an invitation to one of 两清's ledgers carries its key after the #: that stays on while the address is tidied)
  if (canonical !== here()) window.history.replaceState(mark(), "", r.kind === "split" ? canonical + window.location.hash : canonical);
  return r;
}

/** the address the page now open gave itself (`readdress`) */
let own: string | null = null;
/**
 * The page open now takes a better address (a big screen opened at /dj, its table's /tv/CODE) and stays
 * as it is. Landing on that address again is this page too: a sheet closing takes its own entry off the
 * history, and the big screen started over, its music with it (the shared phone, Dec 21).
 */
export function readdress(path: string) {
  own = path;
  window.history.replaceState(window.history.state, "", path);
}

const samePage = (a: Route, b: Route) => pathOf(a) === pathOf(b) && (a.kind !== "home" || b.kind !== "home" || a.open === b.open);

export function useRoute() {
  const [route, setRoute] = useState<Route>(() => current(true));
  /** the address `route` was read from */
  const from = useRef(here());
  useEffect(() => {
    // a sheet's own entry has the same address: the page stays as it is
    const sync = () => {
      if (own === here()) return;
      own = null;
      const next = current();
      setRoute((now) => (samePage(now, next) ? now : next));
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      // (a page in one language is a file of its own, with more on it than the app's)
      if (url.origin !== window.location.origin || elsewhere(url.pathname) || langIn(url.pathname)) return;
      e.preventDefault();
      navigate(fromLegacyHash(url.hash) ?? url.pathname + url.search);
    };
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    window.addEventListener(NAV, sync);
    document.addEventListener("click", onClick);
    // the phone's back button pressed again while the page was still starting: nobody heard that one, and a game's card
    // stayed up over the front page
    if (from.current !== here()) sync();
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
      window.removeEventListener(NAV, sync);
      document.removeEventListener("click", onClick);
    };
  }, []);
  return route;
}

/**
 * While `open`, an entry of its own sits on the history, so the phone's back button (or a swipe
 * back) closes this instead of leaving the page. Closing it any other way takes the entry off again.
 */
export function useBackCloses(open: boolean, onClose: () => void, enabled = true) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!enabled || !open) return;
    const o: Overlay = { token: `${LOAD}.${++seq}`, close: () => close.current(), pushed: false };
    overlays.push(o);
    pushOver(o);
    return () => closeOverlay(o.token);
  }, [open, enabled]);
}

/**
 * While `active`, the phone's back button (or a swipe back) on this page calls `onBack` instead of
 * leaving: a game under way shows its tally first. It keeps an entry of its own like an open sheet,
 * but leaving the page another way (‹ in the tally, a link) just drops it, without calling onBack.
 * One back press uses it up: set it active again to catch the next one.
 */
export function useBackGuard(active: boolean, onBack: () => void) {
  const popped = useRef(onBack);
  popped.current = onBack;
  useEffect(() => {
    if (!active) return;
    const o: Overlay = { token: `${LOAD}.${++seq}`, close: () => {}, popped: () => popped.current(), pushed: false };
    overlays.push(o);
    pushOver(o);
    return () => closeOverlay(o.token);
  }, [active]);
}

/** Full link to a table, for the QR code and the invite. */
export const tableLink = (code: string) => `${window.location.origin}/t/${code}`;
