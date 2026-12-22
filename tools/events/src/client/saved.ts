// 想去: the events someone kept, on their phone (localStorage "changle.go.saved.v1"), as the page has
// kept them since November: an id, its day, its last day, when, its name, where, the organiser's page.
// A past one drops off by itself.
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

export class Saved {
  list: Kept[] = [];
  private slugs = new Set<string>();
  constructor(
    private today: string,
    private changed: (n: number) => void,
  ) {
    this.read();
    addEventListener("storage", (e) => {
      if (e.key !== KEY) return;
      this.read();
      this.show();
    });
  }
  private read() {
    try {
      const a: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      this.list = (Array.isArray(a) ? (a as Kept[]) : []).filter((s) => s && typeof s.id === "string" && !(s.e && s.e < this.today));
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
  }
  remove(slug: string) {
    this.list = this.list.filter((s) => slugOf(s.id) !== slug);
    this.store();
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
