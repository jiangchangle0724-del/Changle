// The phone's state: the latest room view from the server, connection status, little messages.
import { useEffect, useState } from "preact/hooks";
import type { Limits } from "../engine";
import type { ClientMsg, RoomView, ServerMsg } from "../room/protocol";
import { opening } from "./draft";
import { has, t } from "./i18n";
import { api, type Conn, type Status } from "./net";
import { slide } from "./motion";

/** The last table someone decided at, and when they eat if that was planned. */
export interface LastMeal {
  code: string;
  name: string;
  at: number;
  meal?: number;
  rated?: boolean;
}

/** Who is logged in on this phone, from GET /api/me. */
export interface Me {
  /** `via`: with a changle.ca account, or with Google here. */
  user: { name: string; via: "site" | "google" } | null;
  /** The area this phone seems to be in (one of NEIGHBOURHOODS, by its English name), for a first visit. */
  near?: string;
  loginEnabled: boolean;
  demo: boolean;
  /** The one-line start is on (the server has a Claude key). */
  ai?: boolean;
  card: Limits | null;
  /** The last table, to ask how it was. */
  last: LastMeal | null;
}

export interface AppState {
  me: Me | null;
  view: RoomView | null;
  status: Status;
  fatal: string | null;
  toasts: { id: number; text: string }[];
  /** Server clock minus this phone's clock, for countdowns. */
  offset: number;
}

let state: AppState = { me: null, view: null, status: "idle", fatal: null, toasts: [], offset: 0 };
const subs = new Set<() => void>();
let conn: Conn | null = null;
let toastId = 0;

export const getState = () => state;

/** Changes that arrive while a new screen is being pushed in wait for it, in order. */
let held: Partial<AppState>[] | null = null;

export function update(patch: Partial<AppState>) {
  if (held) {
    held.push(patch);
    return;
  }
  state = { ...state, ...patch };
  for (const fn of subs) fn();
}

/** The state as it will be once anything held has gone through: what a new message builds on. */
const pending = (): AppState => (held ? held.reduce<AppState>((s, p) => ({ ...s, ...p }), state) : state);

/** The order of a table's screens: a later one comes in from the right, an earlier one from the left. */
const SCREENS = ["lobby", "mood", "finding", "cards", "duel", "spin", "result"];

/**
 * A new phase slides in, and going back slides away; what was looked for simply appears where the search
 * was. Not into the wheel or the result, which have their own reveal.
 */
function push(from: string, to: string, patch: Partial<AppState>) {
  if (held || to === "result" || to === "spin") return update(patch);
  held = [patch];
  slide(from === "finding" && to === "cards" ? "found" : SCREENS.indexOf(to) < SCREENS.indexOf(from) ? "back" : "forward", () => {
    const queued = held ?? [];
    held = null;
    for (const p of queued) update(p);
  });
}

/** Who's here, asked again after signing in or out. */
export const loadMe = () => api<Me>("/api/me").then((r) => void (r.ok && update({ me: r.data })));

export function useApp(): AppState {
  const [, force] = useState(0);
  const rendered = state;
  useEffect(() => {
    const fn = () => force((n) => n + 1);
    subs.add(fn);
    if (state !== rendered) fn();
    return () => void subs.delete(fn);
  }, []);
  return state;
}

export function setConn(c: Conn | null) {
  conn?.close();
  conn = c;
}

export const send = (msg: ClientMsg) => conn?.send(msg);

export function toast(text: string) {
  const id = ++toastId;
  update({ toasts: [...state.toasts, { id, text }].slice(-3) });
  setTimeout(() => update({ toasts: state.toasts.filter((x) => x.id !== id) }), 3500);
}

export function onServer(msg: ServerMsg) {
  if (msg.t === "view") {
    const w = msg.view;
    // The list comes only when it changes (see cardsRev): otherwise it's the one this phone has.
    // Built on what's held too: a message can arrive while a new screen is still being pushed in.
    const prev = pending().view;
    const cards = w.cards ?? (prev?.code === w.code ? prev.cards : []);
    const patch = { view: { ...w, cards }, offset: w.now - Date.now() };
    // Straight from the home page's line, the search was on screen before the table's first word.
    const from = prev?.code === w.code ? prev.phase : opening.code === w.code ? "finding" : w.phase;
    opening.code = "";
    if (from !== w.phase) push(from, w.phase, patch);
    else update(patch);
  }
  else if (msg.t === "toast") toast(has(msg.key) ? t(msg.key, msg.vars) : msg.key);
  else if (msg.t === "fatal") {
    opening.code = "";
    update({ fatal: msg.key });
  }
}

/** Server time now, in ms. */
export const serverNow = () => Date.now() + state.offset;
