// The phone's state: the latest room view from the server, connection status, little messages.
import { options } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { Limits } from "../engine";
import type { ClientMsg, RoomView, ServerMsg } from "../room/protocol";
import { has, t } from "./i18n";
import { api, type Conn, type Status } from "./net";
import { reduced } from "./motion";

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
  last: { code: string; name: string; at: number; rated?: boolean } | null;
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

/** Which push is the latest: an older one's timer or end must not touch a newer one. */
let pushes = 0;

/** The order of a table's screens: a later one comes in from the right, an earlier one from the left. */
const SCREENS = ["lobby", "mood", "finding", "cards", "duel", "spin", "result"];

/**
 * A new phase slides in the way an iPhone pushes a screen, and going back slides it away (Steve,
 * 2026-12-02: Apple's style). The View Transitions API where the browser has it; never with reduced
 * motion, and not into the wheel or the result, which have their own reveal. The bar and the dock
 * stay where they are (their own view-transition-name in styles.css).
 */
function push(from: string, to: string, patch: Partial<AppState>) {
  const doc = document as Document & { startViewTransition?: (update: () => void) => { finished: Promise<void>; ready: Promise<void> } };
  if (held || to === "result" || to === "spin" || !doc.startViewTransition || reduced() || document.hidden) return update(patch);
  const root = document.documentElement;
  const mine = ++pushes;
  root.dataset.nav = SCREENS.indexOf(to) < SCREENS.indexOf(from) ? "back" : "forward";
  held = [patch];
  let timer = 0;
  const flush = () => {
    clearTimeout(timer);
    if (!held || mine !== pushes) return;
    const queued = held;
    held = null;
    // The browser takes its picture of the new screen right after this: render it now, not later.
    const later = options.debounceRendering;
    options.debounceRendering = (render) => render();
    try {
      for (const p of queued) update(p);
    } finally {
      options.debounceRendering = later;
    }
  };
  const clear = () => {
    if (mine === pushes) delete root.dataset.nav;
  };
  try {
    const move = doc.startViewTransition(flush);
    // A transition the browser drops (the window resized, the phone turned) still shows the new screen.
    move.ready.catch(() => {});
    move.finished.then(clear, clear);
  } catch {
    flush();
    clear();
  }
  // Never hold the table back, whatever the browser does.
  timer = window.setTimeout(flush, 1000);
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
    if (prev && prev.code === w.code && prev.phase !== w.phase) push(prev.phase, w.phase, patch);
    else update(patch);
  }
  else if (msg.t === "toast") toast(has(msg.key) ? t(msg.key, msg.vars) : msg.key);
  else if (msg.t === "fatal") update({ fatal: msg.key });
}

/** Server time now, in ms. */
export const serverNow = () => Date.now() + state.offset;
