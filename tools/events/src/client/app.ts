// 玩什么 on the phone: what the page does once it's there. The page arrives whole from the Worker
// (src/hub.ts); this ties the city to the tickets under it, and once the two weeks have come over
// (/go/api/deck) changes the day, the kind, the place and the words searched for without asking again.
// Until then every link still goes where it says.
import { esc, shortDate, two, weekday, WEEKDAY, type Lang } from "../labels";
import { addDays } from "../time";
import { countOf, hourOf, href, isOver, km, openDay, readView, weekendOf, type Card, type Shown, type View, type World } from "../view/days";
import { dayOf, type Deck as DeckFile, type Ev } from "../view/ev";
import { areaList, dayGrid, dayName, deckHtml, eventHtml, listHtml, moreHtml, pick2, resultsHtml, scene, skyHtml, wantHtml, whenNav } from "../view/parts";
import { findIn, understand } from "../view/find";
import { findHtml, hourWords, saidHtml, stubHtml, triesHead } from "../view/sheets";
import { ART, FROM, isNight, onTable, REST, TO } from "../view/sky";
import { slugOf } from "../view/slug";
import { atTheDoor, shutLast, signedIn, signInAt, signInFirst } from "../../../../site/src/lib/door";
import { keepStill } from "../../../../site/src/lib/still";
import { Deck, LONG } from "./deck";
import { openRoll } from "./roll";
import { Saved } from "./saved";
import { settled, Sheet } from "./sheet";
import { spring, still, tick } from "./spring";
import { Stage } from "./stage";
import { track, visit } from "./track";

const landing = location.href;
// (an iPhone draws whatever is pinned to the screen too high once a keyboard has gone: here the bar stays at its foot)
keepStill();
// The door (进门先登录, which the owner shuts in changle.ca's back office): with nobody signed in on this
// phone, the front page goes to sign in first. An event or a list somebody shared is straight in.
if (/^\/go\/?$/.test(location.pathname)) void atTheDoor("go", location.pathname + location.search);
const H = document.documentElement;
const lang = (H.dataset.lang === "en" ? "en" : "zh") as Lang;
const zh = lang === "zh";
const t = pick2(lang);
const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s);
const close = t("关上", "Close");

// ---- the time, Vancouver's, as the Worker counts it (World.off)
const OFF = Number(H.dataset.off ?? -420) * 60_000;
const nowIso = () => new Date(Date.now() + OFF).toISOString().slice(0, 16);

// ---- what's shown
const now0 = nowIso();
const w: World = { lang, today: dayOf(now0), now: now0, first: H.dataset.today ?? dayOf(now0), to: dayOf(now0), evs: [], days: {} };
let open = H.dataset.open || w.today;
let v: View = { lang, day: H.dataset.day === "weekend" ? open : H.dataset.day || open, weekend: H.dataset.day === "weekend", cat: null, area: null, price: null, q: null, map: false };
let ready = false;
let shown: Shown = { days: [], running: [], over: [] };
let cards: Card[] = [];
/** The view's days, in the order the table turns through them. */
let days: string[] = [v.day];
let bySlug = new Map<string, Ev>();
/** How many events start in each half hour of each of the view's days. */
let starts: number[][] = [];
let drawnAt = Date.now();

const saved = new Saved(w.today, (n) => {
  const badge = $(".dk .n");
  if (!badge) return;
  badge.textContent = String(n);
  badge.hidden = !n;
});

const stageEl = $(".stage")!;
const hourEl = $(".hour")!;
/** The table's place on the view's hours: its days end to end. */
let span = 0;
/** The ticket the view opens on. */
let home = +($(".deck ol")?.dataset.at ?? 0);
/** Nobody has turned it yet: it shows the clock's own hour. */
let live = v.day === w.today && !v.weekend && !$("dialog[open] .one");

const stage = new Stage(stageEl, live ? hourOf(w.now) : firstHour(), {
  onHour(h, by) {
    if (by === "hand") live = false;
    span = dayIndex() * LONG + h - FROM;
    deck.follow(span);
    label();
  },
  onRelease(h, speed) {
    const d = dayIndex();
    const to = d * LONG + h - FROM;
    let i = deck.nearest(to);
    // within the day it was turned in: the next one is past the edge
    if (deck.stops[i] && deck.stops[i].day !== d) i = deck.stops.findIndex((s) => s.day === d);
    const s = deck.stops[i];
    if (!s) return stage.turn(Math.round(h * 2) / 2, { v: speed });
    stage.turn(s.h, { v: speed, done: () => (deck.lead(false), deck.go(i), rest(i)) });
  },
  edge(way) {
    if (!ready) return null;
    const d = dayIndex() + way;
    if (days[d]) return WEEKDAY[lang][weekday(days[d])];
    if (v.weekend) return null;
    const day = addDays(v.day, way);
    return day < w.first || day > w.to ? null : day === w.today ? t("今天", "Today") : day === addDays(w.today, 1) ? t("明天", "Tomorrow") : WEEKDAY[lang][weekday(day)];
  },
  onEdge(way) {
    tick(14);
    const d = dayIndex() + way;
    if (days[d]) {
      const i = way > 0 ? deck.stops.findIndex((s) => s.day === d) : deck.stops.findLastIndex((s) => s.day === d);
      if (i >= 0) return jump(i);
    }
    // on from the night to the next morning; back from the morning to the night before
    show({ ...v, day: addDays(v.day, way), weekend: false }, way, way > 0 ? "first" : "last");
  },
  onTap() {
    stage.cheer();
    tick();
  },
});

const deck = new Deck($(".deck")!, {
  onMove(s) {
    if (stage.held) return;
    if (deck.at > 0 || Math.abs(s - span) > 0.05) live = live && deck.at === 0;
    stage.halt();
    const was = dayIndex();
    span = s;
    stage.set((s % LONG) + FROM, "deck");
    if (dayIndex() !== was) dress();
    label();
  },
  onRest: (i) => rest(i),
  // a finger on the tickets while the table turns by itself: it's theirs from here
  onTouch() {
    if (!stage.turning || stage.held) return;
    stage.halt();
    deck.lead(false);
  },
  // passing one by on the way: its pin too, unless they fly by
  onPass(i) {
    const now = performance.now();
    if (now - passedAt > 130) pin(i);
    passedAt = now;
  },
});

function firstHour(): number {
  return +($<HTMLElement>(`.deck li:nth-child(${home + 1})`)?.dataset.h ?? REST);
}
const dayIndex = () => Math.max(0, Math.min(days.length - 1, Math.floor(span / LONG + 1e-6)));

// ---- the words over the city
let said = "";
let pinned = "";
let passedAt = 0;
function label() {
  const d = dayIndex();
  const day = days[d] ?? v.day;
  const h = span - d * LONG + FROM;
  const isNow = live && deck.at === 0 && deck.from !== null;
  const card = !stage.turning && !isNow ? cards[deck.at] : undefined;
  let min = Math.round(h * 60);
  if (card && !card.soft && Math.abs(onTable(card.h) - h) < 0.02) min = Math.round(card.h * 60);
  else if (!isNow) min = Math.round(min / 5) * 5;
  const hh = Math.floor(min / 60) % 24;
  // while it turns, how much starts round that hour; at rest, the weather
  const n = ready && stage.turning && !isNow ? around(d, h) : 0;
  const key = `${day}|${min}|${isNow}|${w.days[day]?.k}|${n}`;
  if (key !== said) {
    said = key;
    hourEl.innerHTML = hourWords({ lang, day, hh, mm: min % 60, now: isNow, sky: skyHtml(w.days[day], lang), n });
  }
  sky_(h);
}
const around = (d: number, h: number) => {
  const i = Math.round(h * 2);
  return (starts[d]?.[i] ?? 0) + (starts[d]?.[i - 1] ?? 0) + (starts[d]?.[i + 1] ?? 0);
};

/** The page takes the hour's mood: the day's colours, or the night's. */
let theming = 0;
function sky_(h: number) {
  const mood = isNight(h) ? "night" : "day";
  if (H.dataset.sky === mood) return;
  document.body.classList.add("theming");
  H.dataset.sky = mood;
  clearTimeout(theming);
  theming = window.setTimeout(() => document.body.classList.remove("theming"), 360);
}
const bar = $<HTMLMetaElement>('meta[name="theme-color"]');
/** At rest, the status bar and what shows past the page's top take the sky's colour; the page's, once it has slid under. */
function tint() {
  if (!stage.top) return;
  H.style.backgroundColor = stage.top;
  if (bar) bar.content = solid ? (H.dataset.sky === "night" ? "#0e0c22" : "#fffbf3") : stage.top;
}

/** What the day brings to the stage: its weather, its busy hours. */
function dress() {
  const d = dayIndex();
  const day = days[d] ?? v.day;
  const s = w.days[day];
  stage.weather(s?.k, s?.hi, /-12-31$|-01-01$/.test(day));
  const per = Array.from({ length: 28 }, (_, h) => (starts[d]?.[h * 2] ?? 0) + (starts[d]?.[h * 2 + 1] ?? 0));
  const most = Math.max(4, ...per);
  stage.busyHours(per.map((n, h) => ({ h: h + 0.25, n: n / most })).filter((x) => x.n > 0 && x.h >= FROM - 0.5 && x.h <= TO));
}

/** A ticket has come to rest under the hand. */
function rest(i: number) {
  tint();
  label();
  pin(i);
  tell();
}
/** Its toy on the city, where it is. */
function pin(i: number) {
  const e = cards[i]?.e ?? bySlug.get(deck.stops[i]?.el.dataset.s ?? "");
  const key = e ? `${e.s}|${i}` : "";
  if (key === pinned) return;
  if (pinned) tick(4);
  pinned = key;
  stage.drop(e && e.y !== undefined && e.z !== undefined ? { lat: e.y, lon: e.z, toy: e.c ?? "all" } : null);
}

/** To a ticket: the city turns there, the tickets with it. */
function jump(i: number) {
  const s = deck.stops[i];
  if (!s) return;
  if (i > 0) live = false;
  if (s.day !== dayIndex()) {
    span = s.day * LONG + (s.h > 16 ? 0 : LONG - 0.5);
    dress();
  }
  deck.lead(true);
  stage.turn(i === 0 && live && deck.from !== null ? deck.from : s.h, { done: () => (deck.go(i), deck.lead(false), rest(i)) });
}

// ---- a view, drawn
function show(next: View, way = 0, to: "home" | "first" | "last" = "home") {
  const was = v;
  v = next;
  settled(() => history.replaceState(history.state, "", href(v, {}, open)));
  draw(way || (dayNumber(next) > dayNumber(was) ? 1 : dayNumber(next) < dayNumber(was) ? -1 : 0), to);
}
const dayNumber = (x: View) => (x.weekend ? Date.parse(weekendOf(w.today, w.to).days[0] ?? x.day) + 1 : Date.parse(x.day));

const put = (el: Element | null, html: string) => {
  if (el && el.innerHTML !== html) el.innerHTML = html;
};
const parse = (html: string) => {
  const x = document.createElement("template");
  x.innerHTML = html;
  return x.content;
};

/** The event the page came open on: in its day's deck whatever else is. */
const must = /^\/go\/[es]\/([0-9a-z]+)/.exec(location.pathname)?.[1];
function work() {
  const s = scene(w, v, must);
  shown = s.shown;
  cards = s.deck;
  home = s.at;
  days = shown.days.map((d) => d.day);
  if (!days.length) days = [v.day];
  starts = shown.days.map(({ list }) => {
    const n: number[] = [];
    for (const e of list) if (!e.k) n[Math.floor(onTable(hourOf(e.a)) * 2)] = (n[Math.floor(onTable(hourOf(e.a)) * 2)] ?? 0) + 1;
    return n;
  });
}

function draw(way: number, to: "home" | "first" | "last" = "home") {
  drawnAt = Date.now();
  work();
  live = v.day === w.today && !v.weekend;
  deck.from = live ? onTable(hourOf(w.now)) : null;
  nav();
  kinds();
  put($(".pills"), moreHtml(v, w, open));
  $(".want")?.classList.toggle("on", !!(v.cat || v.price));
  $(".notes")?.remove();
  const i = to === "first" || !cards.length ? 0 : to === "last" ? cards.length - 1 : home;
  deck.ol.innerHTML = deckHtml(cards, w, i, v, shown, open);
  $(".deck")!.hidden = !deck.ol.firstElementChild;
  deck.lead(true);
  deck.measure();
  deck.ol.scrollLeft = deck.stops[i]?.x ?? 0;
  deck.at = i;
  pinned = "";
  span = deck.stops.length ? deck.span(i) : (live ? onTable(hourOf(w.now)) : REST) - FROM;
  said = "";
  dress();
  stage.turn((span % LONG) + FROM, { done: () => (deck.lead(false), rest(i)) });
  const other = $<HTMLAnchorElement>(".top .lang");
  if (other) other.href = href(v, { lang: zh ? "en" : "zh" }, open);
  // the list a moment later: what was tapped answers first
  const list = $(".list")!;
  const mine = ++drawing;
  requestAnimationFrame(() =>
    setTimeout(() => {
      if (mine !== drawing) return;
      list.innerHTML = listHtml(v, w, shown, open);
      saved.show(list);
      if (!still()) list.animate({ translate: ["0 14px", "0 0"], opacity: [0.2, 1] }, { duration: 260, easing: "cubic-bezier(.16,1,.3,1)" });
    }),
  );
  saved.show(deck.ol);
  if (!still()) {
    [...deck.ol.children].slice(Math.max(0, i - 1), i + 2).forEach((el, k) => el.animate({ translate: [`${(way || 0) * 90}px ${way ? 0 : 22}px`, "0 0"], opacity: [0, 1] }, { duration: 380, delay: k * 55, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" }));
  }
}
let drawing = 0;

/** 今天 · 明天 · 周末: the pill slides to the one chosen. */
function nav() {
  const el = $(".when")!;
  const pill = $(".when-pill", el);
  const a = pill?.getBoundingClientRect();
  const fresh = parse(whenNav(v, w, open)).firstElementChild!;
  el.innerHTML = fresh.innerHTML;
  slide(a && a.width ? { x: a.left - el.getBoundingClientRect().left, w: a.width } : null);
}
function slide(from: { x: number; w: number } | null) {
  const el = $(".when")!;
  const pill = $(".when-pill", el)!;
  const on = $("a[aria-current]", el);
  const set = (x: number, wide: number) => {
    pill.style.transform = `translateX(${x.toFixed(1)}px)`;
    pill.style.width = `${wide.toFixed(1)}px`;
  };
  // (until now the one chosen had a ground of its own)
  el.classList.add("on");
  // the words over the pill are the page's colour, the rest the sky's
  for (const x of el.querySelectorAll<HTMLElement>("a")) x.style.color = "";
  if (!on) return set(0, 0);
  const to = { x: on.offsetLeft, w: on.offsetWidth };
  on.style.color = "var(--bg)";
  if (!from || still()) return set(to.x, to.w);
  set(from.x, from.w);
  spring({ from: 0, to: 1, response: 0.34, near: 0.004, step: (k) => set(from.x + (to.x - from.x) * k, from.w + (to.w - from.w) * k) });
}

/** The toys: the same ones stay where they are, only what's chosen and the counts change. */
function kinds() {
  const ul = $(".want ul")!;
  const fresh = parse(wantHtml(v, w, open));
  const a = [...ul.querySelectorAll<HTMLAnchorElement>("a")];
  const b = [...fresh.querySelectorAll<HTMLAnchorElement>("a")];
  if (a.map((x) => x.dataset.k).join() !== b.map((x) => x.dataset.k).join()) return ul.replaceChildren(fresh);
  a.forEach((x, i) => {
    x.setAttribute("href", b[i].getAttribute("href")!);
    b[i].hasAttribute("aria-current") ? x.setAttribute("aria-current", "true") : x.removeAttribute("aria-current");
    x.querySelector("small")!.innerHTML = b[i].querySelector("small")!.innerHTML;
  });
}

// ---- one event
const title0 = document.title;
function openEvent(slug: string, day: string | undefined, from?: HTMLElement | null): boolean {
  const e = bySlug.get(slug);
  if (!e) return false;
  const on = day && day >= dayOf(e.a) && day <= dayOf(e.b ?? e.a) ? day : dayOf(e.a) < w.first ? w.first : dayOf(e.a);
  const url = `/go/e/${slug}?lang=${lang}`;
  const html = eventHtml(e, on, w, 2);
  const top = Sheet.top;
  if (top?.el.id === "s-one") {
    // another of its sessions: the same sheet
    top.body.innerHTML = html;
    top.body.scrollTop = 0;
    history.replaceState(history.state, "", url);
    if (!still()) top.body.animate({ opacity: [0, 1] }, 180);
    saved.show(top.el);
  } else {
    const back = document.title;
    const s = Sheet.open({ id: "s-one", html, close, url, from, onClose: () => (document.title = back) });
    saved.show(s.el);
  }
  document.title = `${e.t} · ${t("玩什么", "What's On")}`;
  track("start");
  return true;
}

// ---- 想去
// 收藏时登录 (Steve, 2026-12-22; the owner's switch, site/src/shared/doors.ts `keep`): what's kept is the account's,
// so the first heart on a phone nobody is signed in on asks. What was tapped is kept as they come back.
const WANTED = "changle.go.wanted.v1";
if (!signedIn()) void signInFirst("keep");
/** Whether these may be kept now; if not, the sheet that says why is open and they wait. */
function mayKeep(wanted: [slug: string, day: string][]): boolean {
  if (signedIn() || shutLast("keep") !== true) return true;
  try {
    sessionStorage.setItem(WANTED, JSON.stringify(wanted));
  } catch {
    // tapped again after signing in, then
  }
  Sheet.open({
    id: "s-sign",
    close,
    html:
      `<div class="empty-mine"><img src="${ART}/mascot/look.webp" width="132" height="132" alt=""><h2>${t("登录一下，就能收进票夹", "Sign in to save it")}</h2><p>${t("只用登录一次，换了手机也都在。", "Just once on this phone. What you save is on any phone you sign in on.")}</p></div>` +
      `<div class="mine-acts"><a class="btn main" href="${esc(signInAt(location.pathname + location.search))}">${t("登录或注册", "Sign in or sign up")}</a></div>`,
  });
  return false;
}
/** Back from signing in: what was tapped before is kept. */
function keepWanted() {
  if (!signedIn()) return;
  try {
    const wanted = JSON.parse(sessionStorage.getItem(WANTED) ?? "[]") as [string, string][];
    sessionStorage.removeItem(WANTED);
    const found = wanted.flatMap(([slug, day]) => (bySlug.has(slug) ? [[bySlug.get(slug)!, day] as const] : []));
    for (const [e, day] of found) saved.add(e, day, w);
    if (found.length) say(t("放进票夹了，点右下角就能看", "Saved: it's in your wallet, bottom right"));
  } catch {
    // nothing waited
  }
}
function toggle(btn: HTMLElement) {
  const box = btn.closest<HTMLElement>("[data-s]");
  const slug = box?.dataset.s;
  if (!slug) return;
  if (saved.has(slug)) {
    saved.remove(slug);
    tick(4);
    return say(t("从票夹拿掉了", "Taken out"));
  }
  const e = bySlug.get(slug);
  if (!e) return;
  if (!mayKeep([[slug, box.dataset.day || dayOf(e.a)]])) return;
  saved.add(e, box.dataset.day || dayOf(e.a), w);
  tick(10);
  fly(btn);
  if (saved.list.length === 1) say(t("放进票夹了，点右下角就能看", "Saved: it's in your wallet, bottom right"));
}
/** A little ticket goes from the heart to the wallet in the dock. */
function fly(btn: HTMLElement) {
  const icon = btn.querySelector("svg");
  if (still()) return;
  icon?.animate({ scale: [0.6, 1.35, 1] }, { duration: 360, easing: "cubic-bezier(.34,1.56,.64,1)" });
  const goal = $('.dock [data-go="mine"] svg');
  const over = Sheet.top?.el ?? document.body;
  if (!goal) return;
  const a = btn.getBoundingClientRect();
  const b = goal.getBoundingClientRect();
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = "position:fixed;left:0;top:0;z-index:99;width:44px;height:28px;margin:-14px 0 0 -22px;border-radius:7px;background:var(--gel-amber);box-shadow:0 6px 14px rgba(14,12,34,.35);pointer-events:none;-webkit-mask:radial-gradient(circle 4px at 14px 0,transparent 3.5px,#000 4px) 0 0/100% 51% no-repeat,radial-gradient(circle 4px at 14px 100%,transparent 3.5px,#000 4px) 0 100%/100% 50% no-repeat;mask:radial-gradient(circle 4px at 14px 0,transparent 3.5px,#000 4px) 0 0/100% 51% no-repeat,radial-gradient(circle 4px at 14px 100%,transparent 3.5px,#000 4px) 0 100%/100% 50% no-repeat";
  over.append(el);
  const x0 = a.left + a.width / 2;
  const y0 = a.top + a.height / 2;
  const x1 = b.left + b.width / 2;
  const y1 = b.top + b.height / 2;
  const lift = Math.min(120, 50 + Math.abs(y1 - y0) * 0.2);
  const steps = Array.from({ length: 13 }, (_, i) => {
    const k = i / 12;
    const x = x0 + (x1 - x0) * k;
    const y = y0 + (y1 - y0) * k * k - lift * 4 * k * (1 - k) * 0.5;
    return `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(-14 + 30 * k).toFixed(1)}deg) scale(${(1.1 - 0.62 * k).toFixed(3)})`;
  });
  el.animate({ transform: steps, opacity: [...Array(12).fill(1), 0.2] }, { duration: 560, easing: "cubic-bezier(.45,.05,.55,.95)" }).finished.catch(() => undefined).then(() => {
    el.remove();
    goal.animate({ scale: [1, 1.36, 1] }, { duration: 320, easing: "cubic-bezier(.34,1.56,.64,1)" });
  });
}

function openMine() {
  const s = Sheet.open({ id: "s-mine", html: mineHtml(), close });
  saved.show(s.el);
  s.el.addEventListener("click", (e) => {
    const rm = (e.target as Element).closest(".rm");
    if (!rm) return;
    e.preventDefault();
    const li = rm.closest<HTMLElement>("li")!;
    saved.remove(li.dataset.s!);
    tick(6);
    const end = () => (s.body.innerHTML = mineHtml());
    if (still()) return void end();
    li.animate({ translate: ["0", "110%"], rotate: ["0deg", "7deg"], opacity: [1, 0] }, { duration: 260, easing: "ease-in", fill: "forwards" }).finished.then(end, end);
  });
}
function mineHtml(): string {
  const list = saved.sorted();
  if (!list.length)
    return `<h2 class="panel-h">${t("我的票夹", "My tickets")}</h2><div class="empty-mine"><img src="${ART}/mascot/look.webp" width="132" height="132" alt=""><b>${t("还空着呢", "Nothing in here yet")}</b><p>${t("看到想去的，点一下心，票就收进来。", "Tap the heart on anything you'd like to go to.")}</p></div>`;
  const rows = list
    .map((k) => {
      const e = bySlug.get(slugOf(k.id));
      if (e) return stubHtml(e, k.d >= w.first ? k.d : w.first, w, true);
      // not on the list any more (its organiser changed it): as it was kept
      const kept: Ev = { s: slugOf(k.id), id: k.id, t: k.t, a: k.d, k: 1, n: "", v: k.v, u: k.u };
      return stubHtml(kept, k.d, w, true).replace(/href="[^"]*"/, k.u ? `href="${esc(k.u)}" target="_blank" rel="noopener noreferrer"` : 'href="#"');
    })
    .join("");
  const slugs = list.map((k) => slugOf(k.id)).slice(0, 30).join(",");
  const next = list.find((k) => k.d >= w.today);
  const left = next ? Math.round((Date.parse(next.d) - Date.parse(w.today)) / 86_400_000) : 0;
  return (
    `<h2 class="panel-h">${t("我的票夹", "My tickets")}</h2>${next ? `<p class="lead pad" style="margin:-6px 0 12px">${left === 0 ? t(`今天就去：${esc(next.t)}`, `Today: ${esc(next.t)}`) : t(`还有 ${left} 天：${esc(next.t)}`, `In ${left} ${left === 1 ? "day" : "days"}: ${esc(next.t)}`)}</p>` : ""}<ol class="stubs">${rows}</ol>` +
    `<div class="mine-acts"><button type="button" class="btn main" data-do="share-plan">${t("发给朋友，约着去", "Send to friends")}</button><a class="btn" href="/go/e/${slugs}.ics?lang=${lang}">${t("都加进日历", "Add to calendar")}</a><button type="button" class="btn" data-do="copy-plan">${t("复制成文字", "Copy as text")}</button></div>`
  );
}

// ---- 搜索
function openFind(q = "") {
  const s = Sheet.open({ id: "s-find", full: true, html: findHtml(q, w), close, url: `/go/?${new URLSearchParams({ lang, q })}` });
  const input = $<HTMLInputElement>("input[type=search]", s.el)!;
  if (!q) input.focus({ preventScroll: true });
  finding(s);
}
function finding(s: Sheet) {
  const input = $<HTMLInputElement>("input[type=search]", s.el)!;
  const said = $(".said", s.el)!;
  const found = $(".found", s.el)!;
  const tries = $(".tries", s.el)!;
  let timer = 0;
  const look = () => {
    const q = input.value.replace(/\s+/g, " ").trim();
    const ask = q ? understand(q, w) : null;
    const hits = ask && (ask.said.length || ask.words.length) ? findIn(w, ask) : [];
    said.innerHTML = ask ? saidHtml(ask.said, hits.length, lang) : "";
    found.innerHTML = hits.length ? resultsHtml(hits, w, ask?.days) : "";
    tries.hidden = hits.length > 0;
    $("h3", tries)!.textContent = triesHead(ask, w);
    history.replaceState(history.state, "", `/go/?${new URLSearchParams({ lang, q })}`);
    saved.show(found);
  };
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = window.setTimeout(look, 70);
  });
  $("form", s.el)!.addEventListener("submit", (e) => {
    e.preventDefault();
    input.blur();
    look();
  });
  s.el.addEventListener("click", (e) => {
    const chip = (e.target as Element).closest<HTMLElement>("[data-src]");
    const go = (e.target as Element).closest<HTMLAnchorElement>(".tries a");
    if (chip) input.value = input.value.toLowerCase().replace(chip.dataset.src!, " ").replace(/\s+/g, " ").trim();
    else if (go) input.value = new URL(go.href).searchParams.get("q") ?? "";
    else return;
    e.preventDefault();
    s.body.scrollTop = 0;
    look();
  });
}

// ---- where you are
function near(btn: HTMLElement) {
  if (w.me) {
    delete w.me;
    return draw(0);
  }
  if (!navigator.geolocation) return say(t("这个浏览器找不到你在哪", "This browser can't tell where you are"));
  btn.setAttribute("aria-busy", "true");
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      btn.removeAttribute("aria-busy");
      const me = { lat: coords.latitude, lon: coords.longitude };
      if (km(me, 49.22, -122.95) > 90) return say(t("你好像不在大温，就不按远近排了", "You seem to be away from Greater Vancouver"));
      w.me = me;
      const y = scrollY;
      draw(0);
      scrollTo(0, y);
      say(t("从近到远排好了", "Nearest first"));
    },
    () => {
      btn.removeAttribute("aria-busy");
      say(t("没拿到位置：在手机设置里允许浏览器定位，再点一次", "Couldn't get your location: allow it in your phone's settings, then tap again"));
    },
    { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
  );
}

// ---- a line at the foot of the screen
let toastT = 0;
const toast = $(".toast")!;
export function say(words: string, ms = 2600) {
  const el = toast;
  // over an open sheet too: what's in the top layer covers everything that isn't
  const over = Sheet.top?.el ?? document.body;
  if (el.parentElement !== over) over.append(el);
  el.textContent = words;
  el.classList.add("on");
  clearTimeout(toastT);
  toastT = window.setTimeout(() => {
    el.classList.remove("on");
    setTimeout(() => el.parentElement !== document.body && document.body.append(el), 260);
  }, ms);
}

// ---- taps
const viewOf = (a: HTMLAnchorElement) => readView(new URL(a.href).searchParams, w, open);
document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const el = (e.target as Element).closest<HTMLElement>("a,button");
  if (!el) return;
  const heart = el.closest<HTMLElement>(".save,.save-big");
  if (heart) {
    e.preventDefault();
    if (ready) toggle(heart);
    return;
  }
  if (el.matches(".top .lang")) {
    try {
      const K = "lazysusan.settings.v1";
      const s = JSON.parse(localStorage.getItem(K) ?? "{}") as Record<string, unknown>;
      s.lang = el.dataset.lang;
      localStorage.setItem(K, JSON.stringify(s));
    } catch {
      // the address says it too
    }
    return;
  }
  const act = el.dataset.do;
  if (act === "near") return near(el);
  if (act === "share" || act === "share-plan" || act === "copy-plan") return void shareWhat(act, el);
  if (act === "keep-all") return keepAll();
  const dock = el.dataset.go;
  if (dock === "roll") return ready ? roll() : undefined;
  if (dock === "mine") return openMine();
  if (!ready) return;
  if (dock === "search") return e.preventDefault(), openFind();
  if (dock === "map") return e.preventDefault(), void openMap();
  if (dock === "home") {
    e.preventDefault();
    scrollTo({ top: 0, behavior: still() ? "auto" : "smooth" });
    if (v.cat || v.area || v.price || v.weekend || v.day !== open) show(readView(new URLSearchParams(), w, open));
    else jump(home);
    return;
  }
  if (el.matches(".when-cal,[data-open=days]")) {
    e.preventDefault();
    Sheet.open({ id: "s-days", html: `<h2 class="panel-h">${t("哪天去？", "Which day?")}</h2>${dayGrid(v, w, open)}`, close });
    return;
  }
  if (el.dataset.open === "areas") {
    e.preventDefault();
    Sheet.open({ id: "s-areas", html: `<h2 class="panel-h">${t("去哪一带？", "Whereabouts?")}</h2>${areaList(v, w, open)}`, close });
    return;
  }
  if (!(el instanceof HTMLAnchorElement) || el.origin !== location.origin || el.target === "_blank") return;
  const one = /^\/go\/e\/([0-9a-z]{1,7})$/.exec(el.pathname);
  if (one) {
    const box = el.closest<HTMLElement>("[data-day]");
    // a ticket peeking in from the side comes to the middle first
    const li = el.closest<HTMLElement>(".left .tk");
    if (li) {
      const i = deck.stops.findIndex((s) => s.el === li);
      if (i !== deck.at) return e.preventDefault(), deck.go(i, !still());
    }
    if (openEvent(one[1], box?.dataset.day, el.querySelector<HTMLElement>(".tk-pic,.ev-pic,.shelf-pic"))) e.preventDefault();
    return;
  }
  if (el.pathname === "/go/" && !el.closest(".tries") && !el.hash) {
    e.preventDefault();
    const next = viewOf(el);
    Sheet.top?.close();
    tick(4);
    show(next);
  }
});

function keepAll() {
  if (!mayKeep([...document.querySelectorAll<HTMLElement>("#s-plan .stub")].map((li) => [li.dataset.s ?? "", li.dataset.day || w.today]))) return;
  for (const li of document.querySelectorAll<HTMLElement>("#s-plan .stub")) {
    const e = bySlug.get(li.dataset.s ?? "");
    if (e) saved.add(e, li.dataset.day || dayOf(e.a), w);
  }
  tick(12);
  say(t("都在你的票夹里了", "All in your wallet"));
}

async function shareWhat(act: string, el: HTMLElement) {
  const m = await import("./share");
  const tools = { lang, say, close };
  if (act === "share") {
    const box = el.closest<HTMLElement>("[data-s]");
    const e = bySlug.get(box?.dataset.s ?? "");
    if (e) m.shareEvent(e, box?.dataset.day || dayOf(e.a), w, tools);
    return;
  }
  const fromPlan = [...document.querySelectorAll<HTMLElement>("#s-plan .stub")].map((x) => x.dataset.s!);
  const list = fromPlan.length ? fromPlan : saved.sorted().map((k) => slugOf(k.id));
  const lines = saved.sorted().map((k) => `${dayName(k.d, { lang, today: w.today })} ${k.w}  ${k.t}${k.v ? ` · ${k.v}` : ""}`);
  m.sharePlan(list.slice(0, 30), lines, act === "copy-plan", tools);
}

function roll() {
  const pool = [...shown.days.flatMap((d) => d.list.map((e) => ({ e, day: d.day }))), ...shown.running.map((e) => ({ e, day: days[0] }))].filter(({ e }) => !isOver(e, w.now));
  openRoll(pool, w, v, { close, saved, open: (slug, day, from) => void openEvent(slug, day, from), say });
}

async function openMap() {
  const m = await import("./map");
  m.openMap({ w, v, shown, open, close, saved, one: (slug, day, from) => void openEvent(slug, day, from), say });
}

// ---- the top turns to glass once the list slides under it
let solid = false;
const top = $(".top");
const onScroll = () => {
  const s = scrollY > stageEl.offsetHeight - 96 && innerWidth < 920;
  if (s === solid) return;
  solid = s;
  top?.classList.toggle("solid", s);
  tint();
};
addEventListener("scroll", onScroll, { passive: true });

// ---- the arrows turn it too, and it says what it has come to
stageEl.tabIndex = 0;
stageEl.setAttribute("role", "slider");
stageEl.setAttribute("aria-valuemin", String(FROM));
stageEl.setAttribute("aria-valuemax", String(Math.round(TO)));
function tell() {
  const c = cards[deck.at];
  stageEl.setAttribute("aria-valuenow", String(Math.round(stage.h)));
  stageEl.setAttribute("aria-valuetext", [hourEl.innerText.replace(/\s+/g, " ").trim(), c?.e.t].filter(Boolean).join(zh ? "，" : ", "));
}
stageEl.addEventListener("keydown", (e) => {
  const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
  if (!d) return;
  e.preventDefault();
  jump(Math.max(0, Math.min(deck.stops.length - 1, deck.at + d)));
});

// ---- on the phone's home screen, and with no network
function install() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/go/sw.js", { scope: "/go/", updateViaCache: "none" }).catch(() => undefined);
  if (navigator.onLine === false) say(t("没有网络：这是上次打开时存下的", "Offline: this is the copy kept when you last opened it"), 4200);
  const b = $<HTMLButtonElement>(".install");
  const ua = navigator.userAgent;
  if (!b || matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone || /MicroMessenger/i.test(ua)) return;
  type Prompt = Event & { prompt(): void; userChoice: Promise<{ outcome: string }> };
  let ev: Prompt | null = null;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const safari = ios && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    ev = e as Prompt;
    b.hidden = false;
  });
  b.hidden = !safari;
  addEventListener("appinstalled", () => (b.hidden = true));
  b.addEventListener("click", () => {
    if (ev) {
      ev.prompt();
      ev.userChoice.then((r) => r.outcome === "accepted" && (b.hidden = true));
      ev = null;
    } else if (safari) say(t("点 Safari 的分享按钮，再点「添加到主屏幕」", "Tap Safari's Share button, then Add to Home Screen"), 4200);
  });
}

/** Shown once: 团子 says the table can be turned, and it turns a little by itself, there and back. */
function hint() {
  const K = "changle.go.turned.v1";
  try {
    if (localStorage.getItem(K)) return;
  } catch {
    return;
  }
  if (scrollY > 40 || Sheet.top || deck.at !== home || stage.turning) return;
  const el = document.createElement("div");
  el.className = "hint";
  // (on a short screen in two lines, beside the clock: style.ts)
  for (const half of t("拨一拨转盘，|看看几点有什么", "Spin me to see |what's on when").split("|")) el.append(Object.assign(document.createElement("span"), { textContent: half }));
  stageEl.append(el);
  let touched = false;
  const done = () => {
    try {
      localStorage.setItem(K, "1");
    } catch {
      // it'll say so again
    }
    el.getAnimations().forEach((a) => a.cancel());
    el.remove();
  };
  document.addEventListener("pointerdown", () => ((touched = true), done()), { once: true, capture: true });
  if (still()) el.style.opacity = "1", setTimeout(done, 5000);
  else el.animate({ opacity: [0, 1, 1, 0], scale: ["0.6", "1", "1", "0.9"], offset: [0, 0.05, 0.93, 1] }, { duration: 5200, easing: "cubic-bezier(.34,1.3,.64,1)" }).finished.then(done, () => undefined);
  if (still()) return;
  stage.cheer(1200);
  const mine = drawing;
  setTimeout(() => {
    if (touched || mine !== drawing || Sheet.top) return;
    stage.turn(Math.min(TO, stage.h + 1.2), {
      done: () =>
        setTimeout(() => {
          if (stage.held) return;
          if (!touched && mine === drawing) return jump(home);
          deck.lead(false);
          rest(deck.at);
        }, 320),
    });
  }, 900);
}

// ---- the two weeks come over, and everything answers at once from here on
async function fetchDeck(): Promise<DeckFile> {
  const res = await fetch(`/go/api/deck?lang=${lang}`);
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as DeckFile;
}
function take(file: DeckFile) {
  Object.assign(w, { now: nowIso(), days: file.days, to: file.to });
  w.today = dayOf(w.now);
  w.first = w.today < file.from ? file.from : w.today > file.to ? file.to : w.today;
  // (the file has the whole list as it was published: what was over before today isn't here)
  w.evs = file.evs.filter((e) => dayOf(e.b ?? e.a) >= w.first);
  bySlug = new Map(w.evs.map((e) => [e.s, e]));
  open = openDay(w);
  ready = true;
}

/** The clock goes on while it's the clock that's shown. */
setInterval(() => {
  if (!live || deck.at || deck.from === null || stage.turning || document.hidden) return;
  w.now = nowIso();
  deck.from = onTable(hourOf(w.now));
  span = deck.span(0);
  stage.set(span + FROM, "deck");
  label();
}, 20_000);

async function start() {
  // the page as it came: the tickets, their hours
  deck.measure();
  deck.from = live ? onTable(hourOf(w.now)) : null;
  deck.lead(true);
  // a shared link's own event, or the day's best, is the one in the middle
  if (home) deck.go(home);
  // (nothing to show, no tickets: the table stays where it came, at noon)
  span = live || !deck.stops.length ? stage.h - FROM : deck.span(home);
  const drawnDay = H.dataset.day ?? "";
  slide(null);
  label();
  tell();
  saved.show();
  onScroll();
  const adopted = $<HTMLDialogElement>("dialog[open]");
  const sheet = adopted ? Sheet.adopt(adopted) : null;
  requestAnimationFrame(() => deck.lead(false));
  const boot = $("#boot");
  const img = $<HTMLImageElement>(".table .still");
  const reveal = () => {
    if (!boot || boot.classList.contains("off")) return;
    boot.classList.add("off");
    setTimeout(() => boot.remove(), 320);
  };
  if (img?.complete) reveal();
  else img?.addEventListener("load", reveal, { once: true });
  setTimeout(reveal, 1400);
  setTimeout(() => visit(landing), 0);

  try {
    take(await fetchDeck());
  } catch {
    // no network, or an old copy of the page: the links go where they say
    install();
    return;
  }
  v = sheet?.el.id === "s-find" ? { ...readView(new URLSearchParams(), w, open) } : readPage(drawnDay);
  // the page may be minutes old, or have waited in a tab since yesterday: what it says is brought up to now
  const old = H.dataset.today !== w.today || Date.parse(`${w.now}:00Z`) - Date.parse(`${H.dataset.now ?? w.now}:00Z`) > 12 * 60_000;
  if (old) draw(0);
  else {
    w.now = H.dataset.now ?? w.now;
    work();
    w.now = nowIso();
    said = "";
    dress();
    label();
    rest(deck.at);
  }
  if (sheet?.el.id === "s-find") finding(sheet);
  if (sheet?.el.id === "s-one") track("start");
  if (new URLSearchParams(location.search).get("view") === "map") void openMap();
  install();
  keepWanted();
  await stage.load();
  if (!sheet) setTimeout(hint, 700);
}
const readPage = (day: string): View => {
  const p = new URLSearchParams(/^\/go\/(e|s)\//.test(location.pathname) ? "" : location.search);
  const x = readView(p, w, open);
  return day && day !== "weekend" && !x.weekend && day >= w.first ? { ...x, day } : x;
};

// back to it after a while: the time has moved on, maybe the day
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !ready || Date.now() - drawnAt < 10 * 60_000 || Sheet.top) return;
  const day = w.today;
  try {
    take(await fetchDeck());
  } catch {
    w.now = nowIso();
  }
  if (v.day < w.first || day !== w.today) v = readView(new URLSearchParams(), w, open);
  if (scrollY < 200 && deck.at === 0) draw(0);
});

void start();
export { countOf, title0 };
