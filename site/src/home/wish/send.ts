import type { Lang } from "../../i18n";
import { api, ApiError } from "../../lib/api";
import { copyText } from "../../lib/clipboard";
import { reduced } from "../../lib/motion";
import { track } from "../../lib/track";
import type { Wish } from "../../shared/wish";
import { fill, said, W } from "./words";

/**
 * This phone's secret for the wishes it makes: with it they can be taken back, or put on an account.
 * (The phone's id can't do that: everyone at a table with you gets to know it, online/phone.ts.)
 */
const KEY = "changle.wishkey";
let made = "";
function key(): string {
  try {
    const kept = localStorage.getItem(KEY);
    if (kept) return kept;
  } catch {
    /* it lasts as long as the page */
  }
  if (!made) {
    made = [...crypto.getRandomValues(new Uint8Array(20))].map((b) => b.toString(16).padStart(2, "0")).join("");
    try {
      localStorage.setItem(KEY, made);
    } catch {
      /* the same */
    }
  }
  return made;
}

const COUNTED = "changle.wishsteps";
/**
 * The back office's daily totals (lib/track.ts: nothing about who): a friend's link to a star followed (`open`) and a
 * first star lit (`fill`) count once for a phone, a wish made (`set`) each time.
 */
function once(step: "open" | "fill") {
  try {
    const had = localStorage.getItem(COUNTED)?.split(",") ?? [];
    if (had.includes(step)) return;
    localStorage.setItem(COUNTED, [...had, step].join(","));
    track(step, "wish");
  } catch {
    /* a phone that keeps nothing would count again each time: it isn't counted */
  }
}
/** Somebody is here for one star: was it by a link that was passed on? (The router has tidied `?from=` out of the address by now.) */
export const came = () => /\/wish\/\d+\/?\?(.*&)?from=/.test(performance.getEntriesByType("navigation")[0]?.name ?? "") && once("open");

/** What the page asks of the server (worker/wishes.ts), and how it says that something didn't work. */
export const fetchWishes = (all: boolean, signal?: AbortSignal) => api<{ wishes: Wish[] }>(`/wishes${all ? "?all=1" : ""}`, { signal }).then((d) => d.wishes);
export const sendWish = (w: { text: string; desc: string; name: string; paper: number }) =>
  api<{ wish: Wish; same?: boolean }>("/wishes", { body: { ...w, key: key() } }).then((r) => (r.same || track("set", "wish"), r));
export const sendVote = (id: number, up: boolean) => api<{ votes: number; voted: boolean }>(`/wishes/${id}/vote`, { body: { up } }).then((r) => (up && once("fill"), r));
export const tellMe = (id: number, on: boolean) => api<{ wish: Wish }>(`/wishes/${id}/mail`, { body: { on, key: key() } }).then((d) => d.wish);
export const claimWishes = () => api<{ ids: number[] }>("/wishes/claim", { body: { key: key() } });
export const seenNews = (id: number) => api(`/wishes/${id}/told`, { method: "POST" });
export const takeOut = (id: number) => api(`/wishes/${id}`, { method: "DELETE", body: { key: key() } });
export const changeWish = (id: number, b: { status?: Wish["status"]; made?: string; hide?: boolean; held?: boolean; kind?: Wish["kind"] }) => api(`/wishes/${id}`, { method: "PUT", body: b });

export function sorry(e: unknown, lang: Lang): string {
  const code = e instanceof ApiError ? e.code : typeof e === "string" ? e : "";
  const w = code === "slow-down" ? W.slowDown : code === "too-short" ? W.tooShort : code === "too-long" ? W.tooLong : code === "links" ? W.links : code === "not-found" ? W.notHere : W.failed;
  return w[lang];
}

/** Give a wish to a friend: the phone's own share sheet, or the link copied. "copied" when it was copied. */
export async function shareWish(w: Wish, lang: Lang): Promise<"shared" | "copied" | "no"> {
  const url = `${location.origin}/wish/${w.id}?from=friend`;
  const zh = lang === "zh";
  const text = fill(w.mine ? (zh ? "我许了个愿：「{w}」。你也想要的话，点亮它的星星。" : "I made a wish: \"{w}\". Want it too? Light its star.") : zh ? "「{w}」，你想要吗？想要就点亮它的星星。" : "\"{w}\": want this too? Light its star.", { w: said(w, lang) });
  if (navigator.share) {
    try {
      await navigator.share({ title: "许愿罐 · changle.ca", text, url });
      track("share", "wish", "-");
      return "shared";
    } catch (e) {
      // (closing the share sheet isn't a failure)
      if ((e as Error).name === "AbortError") return "no";
    }
  }
  const copied = await copyText(`${text}\n${url}`);
  if (copied) track("share", "wish", "-");
  return copied ? "copied" : "no";
}

/** A folded star goes from one place on the screen to another, in an arc, turning once, and waits there for whatever it came for. */
export async function flyStar(paper: number, from: { x: number; y: number }, to: { x: number; y: number; size: number }, wait: Promise<unknown>): Promise<void> {
  if (reduced() || !document.body.animate) return void (await wait);
  const across = document.createElement("span");
  const up = document.createElement("span");
  const star = document.createElement("span");
  across.className = "star-flight";
  across.setAttribute("aria-hidden", "true");
  star.className = "star-pic";
  star.style.setProperty("--n", String(paper));
  // (its picture has room round the star: as big on the screen as the one that takes over)
  star.style.width = star.style.height = `${to.size * 2.5}px`;
  up.append(star);
  across.append(up);
  document.body.append(across);
  const ms = 620;
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  across.style.left = `${from.x}px`;
  across.style.top = `${from.y}px`;
  across.animate([{ transform: "none" }, { transform: `translateX(${dx}px)` }], { duration: ms, easing: "cubic-bezier(0.5, 0, 0.6, 1)", fill: "forwards" });
  up.animate([{ transform: "none" }, { transform: `translateY(${dy}px)` }], { duration: ms, easing: "cubic-bezier(0.3, -0.35, 0.5, 1)", fill: "forwards" });
  const turn = star.animate([{ transform: "scale(0.35) rotate(-200deg)", opacity: 0 }, { transform: "scale(1.25) rotate(-120deg)", opacity: 1, offset: 0.24 }, { transform: "scale(1) rotate(0deg)", opacity: 1 }], { duration: ms, easing: "ease-out", fill: "forwards" });
  await turn.finished.catch(() => {});
  await wait;
  across.remove();
}
