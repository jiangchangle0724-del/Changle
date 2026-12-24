// 想去: the events someone kept, on their phone (localStorage "changle.go.saved.v1"), as the page has
// kept them since November: an id, its day, its last day, when, its name, where, the organiser's page.
// A past one drops off by itself. Signed in to changle.ca (收藏时登录, Steve 2026-12-22), the list is the
// account's: what changes here is told to it a moment later (POST /go/api/saved, src/wallet.ts), and
// what it keeps from other phones comes with the answer. With no signal it's told the next time.
import { dayOf, type Ev } from "../view/ev";
import { placeOf, whenOf } from "../view/parts";
import type { World } from "../view/days";
import { slugOf } from "../view/slug";

export interface Kept {
  id: string;
  /** The day it was kept for, and its last. */
  d: string;
  e: string;
  w: string;
  t: string;
  v: string;
  u: string;
}

const KEY = "changle.go.saved.v1";
/** What the account hasn't been told yet: the ids kept and taken out since. */
const DUE = "changle.go.saved.due.v1";
/** The sign-in this phone's list was last one with (its first letters), and when: with another one, all of it is told. */
const WITH = "changle.go.saved.with.v1";
/** Nothing due, and the account asked this lately: it isn't asked again as the page opens. */
const LATELY = 5 * 60_000;

const session = () => {
  try {
    return localStorage.getItem("changle.session") ?? "";
  } catch {
    return "";
  }
};
const listOf = (a: unknown): Kept[] => (Array.isArray(a) ? (a as Kept[]) : []).filter((s) => s && typeof s.id === "string");

export class Saved {
  list: Kept[] = [];
  private slugs = new Set<string>();
  private due = { add: [] as string[], remove: [] as string[] };
  private timer = 0;
  private telling = false;
  constructor(
    private today: string,
    private changed: (n: number) => void,
  ) {
    this.read();
    try {
      const due = JSON.parse(localStorage.getItem(DUE) ?? "{}") as Partial<typeof this.due>;
      this.due = { add: due.add ?? [], remove: due.remove ?? [] };
    } catch {
      // nothing is due
    }
    addEventListener("storage", (e) => {
      if (e.key !== KEY) return;
      this.read();
      this.show();
    });
    void this.tell();
  }
  /** Something kept or taken out: the account hears of it a moment later, several at once. */
  private owe(kind: "add" | "remove", id: string) {
    if (!session()) return;
    const other = kind === "add" ? "remove" : "add";
    this.due[other] = this.due[other].filter((x) => x !== id);
    if (!this.due[kind].includes(id)) this.due[kind].push(id);
    this.keepDue();
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.tell(), 700);
  }
  private keepDue() {
    try {
      localStorage.setItem(DUE, JSON.stringify(this.due));
    } catch {
      // (told while the page is open, or not at all)
    }
  }
  /** Signed in: the account is told what changed here, and this phone's list is the account's from then on. */
  private async tell(): Promise<void> {
    const token = session();
    if (!token || this.telling) return;
    this.telling = true;
    const told = this.due;
    this.due = { add: [], remove: [] };
    try {
      const [who, at] = (localStorage.getItem(WITH) ?? "").split(" ");
      const first = who !== token.slice(0, 12);
      if (!first && !told.add.length && !told.remove.length && Date.now() - Number(at) < LATELY) {
        this.telling = false;
        return;
      }
      const add = first ? this.list : this.list.filter((s) => told.add.includes(s.id));
      const res = await fetch("/go/api/saved", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ add: add.slice(-100), remove: told.remove }) });
      if (!res.ok) throw new Error(String(res.status));
      const theirs = listOf(((await res.json()) as { list?: unknown }).list);
      localStorage.setItem(WITH, `${token.slice(0, 12)} ${Date.now()}`);
      // (what was tapped while it was on its way is told next, and stands meanwhile)
      const mine = this.list.filter((s) => this.due.add.includes(s.id));
      this.list = [...theirs.filter((s) => !this.due.remove.includes(s.id) && !mine.some((m) => m.id === s.id)), ...mine];
      this.keepDue();
      this.store();
    } catch {
      // no signal, or the sign-in ran out: it's still due
      this.due = { add: [...new Set([...told.add.filter((id) => !this.due.remove.includes(id)), ...this.due.add])], remove: [...new Set([...told.remove.filter((id) => !this.due.add.includes(id)), ...this.due.remove])] };
      this.keepDue();
      this.telling = false;
      return;
    }
    this.telling = false;
    if (this.due.add.length || this.due.remove.length) void this.tell();
  }
  private read() {
    try {
      this.list = listOf(JSON.parse(localStorage.getItem(KEY) ?? "[]")).filter((s) => !(s.e && s.e < this.today));
    } catch {
      this.list = [];
    }
    this.index();
  }
  private index() {
    this.slugs = new Set(this.list.map((s) => slugOf(s.id)));
  }
  private store() {
    this.index();
    try {
      localStorage.setItem(KEY, JSON.stringify(this.list));
    } catch {
      // a private window keeps it for as long as the page is open
    }
    this.show();
  }
  has(slug: string) {
    return this.slugs.has(slug);
  }
  add(e: Ev, day: string, w: World) {
    if (this.has(e.s)) return;
    this.list.push({ id: e.id, d: day, e: dayOf(e.b ?? e.a), w: whenOf(e, day, w.lang).big, t: e.t, v: placeOf(e, w.lang), u: e.u ?? "" });
    this.store();
    this.owe("add", e.id);
  }
  remove(slug: string) {
    const gone = this.list.filter((s) => slugOf(s.id) === slug);
    this.list = this.list.filter((s) => slugOf(s.id) !== slug);
    this.store();
    for (const s of gone) this.owe("remove", s.id);
  }
  /** Every heart on the page as it is kept. */
  show(root: ParentNode = document) {
    const zh = document.documentElement.dataset.lang !== "en";
    for (const b of root.querySelectorAll<HTMLButtonElement>(".save,.save-big")) {
      const slug = b.closest<HTMLElement>("[data-s]")?.dataset.s;
      if (!slug) continue;
      const on = this.has(slug);
      b.setAttribute("aria-pressed", String(on));
      if (b.classList.contains("save")) b.setAttribute("aria-label", on ? (zh ? "从想去拿掉" : "Remove from saved") : zh ? "加到想去" : "Save");
      else b.querySelector("span")!.textContent = on ? (zh ? "在票夹里" : "Saved") : zh ? "想去" : "Save";
    }
    this.changed(this.list.length);
  }
  /** In the order of their days. */
  sorted() {
    return [...this.list].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.w < b.w ? -1 : a.w > b.w ? 1 : 0));
  }
}
