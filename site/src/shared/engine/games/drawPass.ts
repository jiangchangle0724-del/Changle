import { DOODLES } from "../../../data/drawDoodles";
import { EYE_WORDS } from "../../../data/drawEye";
import { DRAW_WORDS } from "../../../data/drawGuess";
import { DRAW_SCENES } from "../../../data/drawScenes";
import type { T } from "../../../i18n";
import { AWAY_MS, DRAW_MS, GUESS_MS, HAND_MS, LATE_MS, LAUGH_MS, PASS_MIN, pageMs, SAID_MOST, saidIn, stepsFor, TOLD_MOST_MS, toldMs, WORD_MS } from "../../drawPass";
import type { PassAward, PassEnd, PassPage, PassPhase, PassPick, PassTask, PassView, Said } from "../../drawPass";
import { isInk } from "../../inkCode";
import type { GameAction } from "../../protocol";
import { clean, intIn, range, t, type Api } from "../api";
import { agrees, known } from "./passWords";

/*
 * 传画, the rules (你画我猜's second way to play; draw.ts hands everything over to here while it is on). Everyone has a book.
 * It begins with a word its owner chose; the owner draws it, the next one round the table says what the drawing is, the one
 * after draws what was said, and so on, all the books at once: at every step each phone has exactly one page to do. A step is
 * over when everyone has finished, or when its time is up: whatever was on the page then is the page. Whoever has gone is
 * stood in for by 团子, so nobody waits for an empty chair. At the end each book is told, page by page, on every screen at once.
 */

type Book = { owner: string; pages: PassPage[] };

export type Pass = {
  phase: PassPhase;
  round: number;
  order: string[];
  step: number;
  steps: number;
  endsAt: number;
  whole: number;
  books: Book[];
  /** who has finished this step, and what every phone has on its page so far (a word, a drawing's letters) */
  done: string[];
  drafts: Record<string, Said>;
  /** whose guess is 团子's (they asked it, or their time was up) */
  helped: string[];
  /** three words each to choose from (places in POOL), and who has asked for three others */
  choices: Record<string, number[]>;
  rerolled: string[];
  decks: number[][];
  show: { book: number; up: number; at: number; over: boolean; next: number; from: number } | null;
  /** laughs: at whom, all round long; and from which phone, at the page that's up */
  laughs: Record<string, number>;
  laughed: Record<string, number>;
  awards: PassAward[];
};

/** The words, then the silly ones. */
const POOL: readonly { said: T; d: 1 | 2 | 3 }[] = [
  ...DRAW_WORDS.map(({ zh, en, d }) => ({ said: { zh, en }, d: (d === 1 ? 1 : 2) as 1 | 2 })),
  ...DRAW_SCENES.map((said) => ({ said, d: 3 as const })),
];
/** the most laughs one phone gives one page */
const LAUGHS_MOST = 40;

/* ------------------------------------------------------------ a round */

const deckOf = (d: number, api: Api) => api.shuffle(range(POOL.length).filter((i) => POOL[i].d === d));

function deal(p: Pass, pid: string, api: Api) {
  p.choices[pid] = [1, 2, 3].map((d) => {
    const deck = p.decks[d - 1].length ? p.decks[d - 1] : (p.decks[d - 1] = deckOf(d, api));
    return deck.pop()!;
  });
}

/** Another round, for everyone whose phone is here (an empty chair would only hand on 团子's drawings). */
export function beginPass(api: Api, was?: Pass): Pass {
  const here = api.ids().filter((id) => api.online(id));
  const p: Pass = {
    phase: "word",
    round: (was?.round ?? 0) + 1,
    // (a new way round the table every time, so it isn't always the same one who reads your drawings)
    order: api.shuffle(here.length >= PASS_MIN ? here : api.ids()),
    step: 0,
    steps: 0,
    endsAt: api.now + WORD_MS,
    whole: WORD_MS,
    books: [],
    done: [],
    drafts: {},
    helped: [],
    choices: {},
    rerolled: [],
    decks: was?.decks ?? [1, 2, 3].map((d) => deckOf(d, api)),
    show: null,
    laughs: {},
    laughed: {},
    awards: [],
  };
  p.steps = stepsFor(p.order.length);
  for (const pid of p.order) deal(p, pid, api);
  wait(p, api);
  return p;
}

/** Whose book is on `pid`'s phone at this step. */
const bookOf = (p: Pass, pid: string) => {
  const n = p.order.length;
  return p.books[(((p.order.indexOf(pid) - p.step) % n) + n) % n];
};
const at = (p: Pass, pid: string, by: number) => p.order[(p.order.indexOf(pid) + by + p.order.length) % p.order.length];
/** What the book's next drawing is to be of (or its last one was). */
const wanted = (b: Book): Said => [...b.pages].reverse().find((x) => x.said !== undefined)?.said ?? "";

/** How long it goes on: until everyone here has finished; not much longer than that for phones that are away. */
function wait(p: Pass, api: Api) {
  const due = p.order.filter((id) => api.has(id) && !p.done.includes(id));
  if (!due.length) return over(p, api);
  const whole = p.endsAt + LATE_MS;
  api.timer("pass", due.some((id) => api.online(id)) ? whole : Math.min(whole, api.now + AWAY_MS));
}

function begin(p: Pass, phase: "draw" | "guess", api: Api) {
  p.phase = phase;
  p.whole = phase === "draw" ? DRAW_MS : GUESS_MS;
  p.endsAt = api.now + HAND_MS + p.whole;
  p.done = [];
  p.drafts = {};
  p.helped = [];
  wait(p, api);
}

/** The step is over: what is on every page goes into its book, and the books go on. */
function over(p: Pass, api: Api) {
  api.clear("pass");
  if (p.phase === "word") {
    p.books = p.order.map((owner) => ({ owner, pages: [{ by: owner, said: p.drafts[owner] ?? POOL[p.choices[owner][api.int(3)]].said }] }));
    p.step = 0;
    return begin(p, "draw", api);
  }
  if (p.phase !== "draw" && p.phase !== "guess") return;
  const pages = p.order.map((pid): [Book, PassPage] => {
    const b = bookOf(p, pid);
    const had = p.drafts[pid];
    if (p.phase === "draw") return [b, isInk(had) ? { by: pid, ink: had } : drawn(b, pid, p, api)];
    const said = had || (({ zh, en }) => ({ zh, en }))(EYE_WORDS[api.int(EYE_WORDS.length)]);
    return [b, { by: pid, said, ok: agrees(said, wanted(b)), ...(!had || p.helped.includes(pid) ? { dango: true as const } : {}) }];
  });
  for (const [b, page] of pages) b.pages.push(page);
  if (++p.step < p.steps) begin(p, p.step % 2 ? "guess" : "draw", api);
  else {
    p.phase = "show";
    p.endsAt = p.whole = 0;
    p.done = [];
    p.drafts = {};
    open(p, 0, api);
  }
}

/** 团子 draws: the drawing before traced again, or one it has ready, with the book's word changed to that. */
function drawn(b: Book, pid: string, p: Pass, api: Api): PassPage {
  const before = [...b.pages].reverse().find((x) => x.ink)?.ink;
  if (before) return { by: pid, ink: before, dango: true };
  const used = p.books.map((x) => saidIn(x.pages[0].said!, true));
  const d = api.shuffle(DOODLES.filter((x) => !used.includes(x.zh)))[0] ?? DOODLES[0];
  b.pages[0] = { ...b.pages[0], said: { zh: d.zh, en: d.en }, dango: true };
  return { by: pid, ink: d.ink, dango: true };
}

/* ------------------------------------------------------------ telling the books */

function open(p: Pass, book: number, api: Api) {
  p.show = { book, up: 0, at: api.now, over: false, next: 0, from: 0 };
  p.laughed = {};
  api.timer("pass", api.now + pageMs(undefined, p.books.length));
  api.fx("card");
}

/** The next page goes up; after the last, the book is told; after that comes the next book, or the round's end. */
function turn(p: Pass, api: Api) {
  const s = p.show;
  if (p.phase !== "show" || !s) return;
  const { pages } = p.books[s.book];
  if (s.over) return s.book + 1 < p.books.length ? open(p, s.book + 1, api) : finish(p, api);
  if (s.up < pages.length) {
    s.up += 1;
    s.at = api.now;
    p.laughed = {};
    api.timer("pass", api.now + pageMs(pages[s.up - 1], p.books.length));
    return;
  }
  s.over = true;
  s.from = api.now;
  s.next = api.now + toldMs(p.books.length);
  api.timer("pass", s.next);
  // where it first went wrong: whoever drew it and whoever read it have one together, once everyone has seen how it went
  // (a quiet one: the telling shows the two of them clink, and nothing covers the next book)
  const k = pages.findIndex((x) => x.ok === false);
  if (k < 0) return api.fx("correct", p.books[s.book].owner);
  const two = [pages[k - 1], pages[k]].filter((x) => !x.dango && api.has(x.by)).map((x) => x.by);
  const [was, now] = [wanted({ owner: "", pages: pages.slice(0, k - 1) }), pages[k].said!];
  api.penalty(two, "sip", t(`传画：「${saidIn(was, true)}」成了「${saidIn(now, true)}」，画的和猜的一起`, `Pass It On: "${saidIn(was, false)}" became "${saidIn(now, false)}". Artist and guesser together`), { delay: p.books.length > 10 ? 1500 : 2400, quiet: true });
}

function finish(p: Pass, api: Api) {
  api.clear("pass");
  p.phase = "end";
  p.show = null;
  p.awards = awardsOf(p, api);
  api.fx("win");
  const most = Math.max(0, ...Object.entries(p.laughs).filter(([id]) => api.has(id)).map(([, n]) => n));
  if (most) api.won(api.ids().filter((id) => p.laughs[id] === most));
}

/** One of `counts` with the most (at least `least`), the first round the table on a tie; only somebody still here. */
function top(counts: Record<string, number>, p: Pass, api: Api, least: number): [string, number] | null {
  let best: [string, number] | null = null;
  for (const id of p.order) if (api.has(id) && (counts[id] ?? 0) >= least && (!best || counts[id] > best[1])) best = [id, counts[id]];
  return best;
}

function awardsOf(p: Pass, api: Api): PassAward[] {
  const brush: Record<string, number> = {};
  const eye: Record<string, number> = {};
  const astray: Record<string, number> = {};
  const one = (c: Record<string, number>, id: string) => (c[id] = (c[id] ?? 0) + 1);
  for (const { pages } of p.books)
    pages.forEach((x, k) => {
      if (x.ok === undefined) return;
      const by = pages[k - 1];
      if (x.ok && !by.dango) one(brush, by.by);
      if (x.ok && !x.dango) one(eye, x.by);
      if (!x.ok && !x.dango && !pages.slice(0, k).some((y) => y.ok === false)) one(astray, x.by);
    });
  const out: PassAward[] = [];
  const funny = top(p.laughs, p, api, 1);
  if (funny) out.push({ id: "funny", pid: funny[0], n: funny[1] });
  const whole = p.books.find((b) => api.has(b.owner) && b.pages.every((x) => x.ok !== false));
  if (whole) out.push({ id: "true", pid: whole.owner, said: whole.pages[0].said });
  const off = top(astray, p, api, 1);
  if (off) out.push({ id: "astray", pid: off[0], n: off[1] });
  const b = top(brush, p, api, 1);
  if (b) out.push({ id: "brush", pid: b[0], n: b[1] });
  const e = top(eye, p, api, 2);
  if (e) out.push({ id: "eye", pid: e[0], n: e[1] });
  return out.slice(0, 4);
}

/** From each book the drawing people laughed at most; without a laugh, the one that led it astray; or its last. */
function picksOf(p: Pass): PassPick[] {
  return p.books.flatMap(({ pages }, book) => {
    const inks = pages.flatMap((x, page) => (x.ink ? [{ page, ha: (x.ha ?? 0) + (pages[page + 1]?.ha ?? 0), off: pages[page + 1]?.ok === false }] : []));
    if (!inks.length) return [];
    const best = [...inks].sort((a, b) => b.ha - a.ha || Number(b.off) - Number(a.off) || a.page - b.page)[0];
    const [x, after] = [pages[best.page], pages[best.page + 1]];
    return [{ book, page: best.page, by: x.by, ink: x.ink!, was: wanted({ owner: "", pages: pages.slice(0, best.page) }), now: after?.said, guesser: after?.by, ok: after?.ok ?? false, ha: best.ha }];
  });
}

/* ------------------------------------------------------------ what phones ask for */

export function actPass(p: Pass, pid: string, g: GameAction, api: Api) {
  const plays = p.order.includes(pid) && api.has(pid);
  const working = p.phase === "word" || p.phase === "draw" || p.phase === "guess";
  /** this phone has finished: the last of them ends the step */
  const finished = () => {
    if (!p.done.includes(pid)) p.done.push(pid);
    wait(p, api);
  };
  switch (g.x) {
    case "word": {
      if (p.phase !== "word" || !plays) return;
      const k = typeof g.k === "number" && Number.isInteger(g.k) ? p.choices[pid]?.[g.k] : undefined;
      const text = clean(g.text, SAID_MOST);
      if (k !== undefined) p.drafts[pid] = POOL[k].said;
      else if (text) p.drafts[pid] = known(text);
      else return;
      return finished();
    }
    case "reroll": {
      if (p.phase !== "word" || !plays || p.rerolled.includes(pid) || p.done.includes(pid)) return;
      p.rerolled.push(pid);
      return deal(p, pid, api);
    }
    case "page": {
      // (`n`: the step it is for; one that comes after the pages have changed hands is for nobody's page now)
      if ((p.phase !== "draw" && p.phase !== "guess") || !plays || g.n !== p.step) return api.quiet();
      const done = g.final === true;
      if (p.phase === "draw") {
        const ink = isInk(g.ink) ? g.ink : "";
        if (done && !ink) return api.quiet();
        p.drafts[pid] = ink;
      } else {
        const text = clean(g.text, SAID_MOST);
        if (done && !text) return api.quiet();
        p.drafts[pid] = text && known(text);
        p.helped = p.helped.filter((id) => id !== pid);
        if (g.dango === true) p.helped.push(pid);
      }
      // (kept as it grows, in case this phone goes: nobody else needs to hear of it)
      if (!done) return api.quiet(true);
      return finished();
    }
    case "undo": {
      if (!working || !p.done.includes(pid)) return;
      p.done = p.done.filter((id) => id !== pid);
      return wait(p, api);
    }
    case "skip": {
      // the host: no more waiting. The phones see that the time is up, and what they have comes in
      if (!working || !api.isHost(pid) || p.endsAt <= api.now) return;
      p.endsAt = api.now;
      api.timer("pass", api.now + LATE_MS);
      return;
    }
    case "on": {
      // the host turns the pages, or whoever's book it is
      const s = p.show;
      if (p.phase !== "show" || !s || (!api.isHost(pid) && p.books[s.book].owner !== pid)) return;
      // (a second tap on the way to the same page)
      if (api.now - s.at < 500 && !s.over) return api.quiet();
      return turn(p, api);
    }
    case "finish": {
      if (p.phase === "show" && api.isHost(pid)) finish(p, api);
      return;
    }
    case "ha": {
      const s = p.show;
      api.quiet();
      if (p.phase !== "show" || !s || s.up < 2) return;
      const n = Math.min(intIn(g.n, 1, 12) ?? 1, LAUGHS_MOST - (p.laughed[pid] ?? 0));
      if (n <= 0) return;
      const page = p.books[s.book].pages[s.up - 1];
      p.laughed[pid] = (p.laughed[pid] ?? 0) + n;
      page.ha = (page.ha ?? 0) + n;
      // (one's own don't count towards being the funniest)
      if (page.by !== pid && !page.dango) p.laughs[page.by] = (p.laughs[page.by] ?? 0) + n;
      api.fx("ha", pid, [n]);
      // while people are laughing, the book stays up
      if (s.over && s.next < api.now + LAUGH_MS && s.next < s.from + TOLD_MOST_MS) {
        s.next = api.now + LAUGH_MS;
        api.timer("pass", s.next);
      }
      return;
    }
    case "again": {
      if (p.phase === "end" && api.isHost(pid) && api.ids().length >= PASS_MIN) Object.assign(p, beginPass(api, p));
      return;
    }
  }
}

export function passTimer(p: Pass, api: Api) {
  if (p.phase === "show") turn(p, api);
  else over(p, api);
}

/** Somebody's phone went or came back, or they left the table: the others may be done waiting. */
export function passSeats(p: Pass, api: Api) {
  if (p.phase === "word" || p.phase === "draw" || p.phase === "guess") {
    // (the host has just called time: that stands)
    if (p.endsAt > api.now) wait(p, api);
  }
}

/* ------------------------------------------------------------ what each phone sees */

function taskOf(p: Pass, pid: string): PassTask | null {
  if (!p.order.includes(pid)) return null;
  const mine = p.drafts[pid];
  if (p.phase === "word") return { from: pid, to: at(p, pid, 1), choices: p.choices[pid].map((i) => POOL[i]), rerolled: p.rerolled.includes(pid), ...(mine ? { mine } : {}) };
  if (p.phase !== "draw" && p.phase !== "guess") return null;
  const b = bookOf(p, pid);
  const last = b.pages[b.pages.length - 1];
  return { from: last.by, to: at(p, pid, 1), ...(p.phase === "draw" ? { said: last.said } : { ink: last.ink }), ...(mine ? { mine } : {}) };
}

export function passView(p: Pass, pid: string): PassView {
  const s = p.show;
  const b = s && p.books[s.book];
  return {
    phase: p.phase,
    round: p.round,
    order: p.order,
    step: p.step,
    steps: p.steps,
    endsAt: p.endsAt,
    whole: p.whole,
    done: p.done,
    task: taskOf(p, pid),
    show: s && b ? { book: s.book, of: p.books.length, owner: b.owner, pages: b.pages.slice(0, s.up), all: b.pages.length, at: s.at, over: s.over, next: s.next } : null,
    end: p.phase === "end" ? endOf(p) : null,
  };
}

const endOf = (p: Pass): PassEnd => ({
  picks: picksOf(p),
  awards: p.awards,
  laughs: p.laughs,
  books: p.books.map(({ owner, pages }) => ({ owner, first: pages[0].said!, last: wanted({ owner, pages }), ok: pages.every((x) => x.ok !== false) })),
});

/** Every book from cover to cover, once they have all been told (for the pictures people keep). */
export const passBooks = (p: Pass) => (p.phase === "end" ? { round: p.round, books: p.books } : null);
