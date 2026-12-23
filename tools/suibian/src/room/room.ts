// One table deciding where to eat. It knows nothing about networks or Google: the Durable Object
// (server/worker.ts) passes messages in, fetches places when `want` asks, calls tick() when
// nextWake() comes due, and sends each person their view().
import * as E from "../engine";
import { MAX_MEMBERS, MAX_SEARCHES, RATING_SLACK, TIMING, cardView, type CardView, type ClientMsg, type DuelMatch, type DuelView, type Lang, type Phase, type RoomView, type ServerMsg } from "./protocol";

/** Cards are sent again at least this often, so a wait estimate follows the clock. */
const CARDS_REFRESH = 10 * 60_000;

/** A short fingerprint of a string (not for security: only to notice a change). */
function fingerprint(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export interface RoomEnv {
  now(): number;
  random(): number;
}

interface Member {
  id: string;
  key: string;
  name: string;
  lang: Lang;
  online: number;
  joinedAt: number;
  limits: E.Limits | null;
  mood: Partial<Record<E.CuisineId, E.MoodPick>>;
  moodDone: boolean;
  ballot: E.Ballot;
  ballotDone: boolean;
  /** When the last of this person's phones dropped off (see TIMING.awayGrace). */
  leftAt?: number;
}

/** A duel's match as kept: everyone's pick in it (by member), until it's decided. */
interface DuelGame extends DuelMatch {
  picks: Record<string, string>;
}

interface Duel {
  stages: DuelGame[][];
  total: number;
  /** Matches decided so far: the number of the one being played (picks carry it). */
  match: number;
  /** Two at the table when it started: their ids, in the order they take turns deciding a split. */
  pair: string[] | null;
  turn: number;
  last: (DuelMatch & { winner: string }) | null;
}

export interface RoomState {
  v: 1;
  code: string;
  createdAt: number;
  /** When this meal started: "start over" begins another at the same table, maybe days later. */
  mealAt?: number;
  lastActive: number;
  hostId: string;
  center: E.Center;
  range: E.RangeId;
  /** When the table eats (ms since epoch), or null/absent for now: places are checked against their hours then. */
  at?: number | null;
  /** What the meal is for (a date, colleagues…): it moves places a little (occasion.ts). */
  occasion?: E.OccasionId;
  /** The food in the line that opened the table, in its own words: searched for as typed. */
  words?: string;
  /** What the line asked of the place beyond its food (好停车: has.ts). */
  has?: E.HasId[];
  /** Opened by a line and taken straight to the places (Steve, 2026-12-21): round 1 was the line. */
  direct?: boolean;
  /** The host's language: restaurant names and reviews come in it where Google has them. */
  lang?: Lang;
  demo: boolean;
  phase: Phase;
  phaseEnds: number | null;
  /** Everything the last search found (Google content: kept only for this room's life). */
  places: E.Place[];
  /** Round 2's list, best first: every place in range and budget when round 1 ended. */
  cards: string[];
  /** Goes up whenever the list or its places change (see cardsRev in protocol.ts). */
  cardsVersion?: number;
  result: RoomView["result"];
  members: Record<string, Member>;
  /** One rating per device. */
  ratings: Record<string, E.Rating>;
  /** The meal before "start over", so the rate link sent to the group chat still works for it. */
  last?: { winner: string; name: string; raters: string[] } | null;
  /** Every device that has rated anything at this table (capped: see RATING_SLACK). */
  raters?: string[];
  /** Google searches run so far (capped: see MAX_SEARCHES). */
  searches?: number;
  /** What the last search was for (searchKey): back in round 1 with nothing changed, no new search. */
  searchedFor?: string;
  /** What that search had more of when it ran out of goes, for 接着找; and that it had no more of anything. */
  leads?: E.Lead[];
  all?: boolean;
  /** 接着找 is on its way. */
  digging?: boolean;
  /** Places whose details were asked for, once each per search (Google bills every ask). */
  detailed?: string[];
  /** Round 2's places that have been at the top of the list ("换一批" shows the ones that haven't). */
  featured?: string[];
  /** Round 2's list: one more for each new list and each "换一批" (RoomView.batch). */
  batch?: number;
  /** One more each time a round 1 or round 2 starts (RoomView.round): older votes are dropped. */
  round?: number;
  /** 对决 (Steve, 2026-12-02): round 2 as a knockout, two places at a time. */
  duel?: Duel | null;
  error: RoomView["error"];
}

/** What a search is for. `run`: which of the table's it is. */
export interface Sought {
  center: E.Center;
  range: E.RangeId;
  lang: Lang;
  liked: E.CuisineId[];
  words?: string;
  occasion: E.OccasionId;
  at: number;
  now: boolean;
  halal: boolean;
  run: number;
}

/** Work the room needs from outside: a Google search (for the cuisines round 1 liked, most liked first), or details for the cards. */
export type Want =
  | ({ k: "search" } & Sought)
  /** 接着找: the same search again, in smaller parts of what it left. `known`: the places that are here already. */
  | ({ k: "dig"; leads: E.Lead[]; known: Pick<E.Place, "id" | "lat" | "lng">[] } & Sought)
  | { k: "details"; ids: string[] };

/** A line said on the home page, understood (Room.ask). */
export interface Ask {
  center: E.Center;
  range: E.RangeId;
  at: number | null;
  occasion: E.OccasionId;
  likes: E.CuisineId[];
  bans: E.CuisineId[];
  words?: string;
  has?: E.HasId[];
  limits: unknown;
  lang: Lang;
  name?: string;
}

export interface Flush {
  changed: boolean;
  direct: [string, ServerMsg][];
  want: Want | null;
}

export class Room {
  private changed = true;
  private direct: [string, ServerMsg][] = [];
  private want: Want | null = null;
  /** The cards as everyone sees them, made once for each cardsRev. */
  private cache: { rev: string; cards: CardView[] } | null = null;

  constructor(
    public st: RoomState,
    private env: RoomEnv,
  ) {}

  static create(code: string, env: RoomEnv, o: { host: string; center: E.Center; range: E.RangeId; demo: boolean; lang?: Lang; at?: number | null; occasion?: E.OccasionId }): Room {
    const now = env.now();
    return new Room(
      {
        v: 1,
        code,
        createdAt: now,
        lastActive: now,
        hostId: o.host,
        center: o.center,
        range: E.usualRange(o.range, o.center),
        at: E.cleanAt(o.at, now),
        occasion: E.isOccasion(o.occasion) ? o.occasion : "casual",
        lang: o.lang ?? "zh",
        demo: o.demo,
        phase: "lobby",
        phaseEnds: null,
        places: [],
        cards: [],
        result: null,
        members: {},
        ratings: {},
        error: null,
      },
      env,
    );
  }

  /** Untouched for TIMING.roomTtl, and that long after the meal it was planned for: the link has to work on the day, and to say how it was. */
  expired(): boolean {
    return this.env.now() > this.lasts();
  }

  private lasts(): number {
    return Math.max(this.st.lastActive, this.st.at ?? 0) + TIMING.roomTtl;
  }

  /**
   * Said in a line, straight to the places (Steve, 2026-12-21: 「我点一下红圈出来的按钮就直接抵达餐厅页面」).
   * Whoever said it is at the table, has answered what they can't eat (their saved card, or nothing),
   * and has picked: the line was their round 1. The search starts at once; their phone comes in while
   * it runs. On a table they already have to themselves it's a new question at the same table: the
   * code stays, and it counts toward the table's searches like any other. False: not theirs alone, or
   * out of searches.
   */
  ask(id: string, key: string, o: Ask): boolean {
    const others = Object.keys(this.st.members).some((x) => x !== id);
    if (id !== this.st.hostId || others) return false;
    const before = structuredClone(this.st);
    if (!this.join(id, key, { name: o.name, lang: o.lang })) return false;
    const st = this.st;
    const m = st.members[id];
    // This was the phone asking, not its line to the table: that one opens next, within the grace.
    m.online -= 1;
    if (!m.online) m.leftAt = this.env.now();
    m.limits = E.cleanLimits(o.limits);
    this.remember();
    this.toLobby();
    Object.assign(st, { center: o.center, range: E.usualRange(o.range, o.center), at: E.cleanAt(o.at, this.env.now()), occasion: E.isOccasion(o.occasion) ? o.occasion : "casual", lang: o.lang, words: o.words, has: o.has, direct: true });
    for (const c of o.bans) m.mood[c] = "ban";
    for (const c of o.likes) m.mood[c] = "like";
    // The same question again (back home, and ↑ once more): the places are already here.
    if (before.places.length && before.searchedFor === this.searchKey()) Object.assign(st, { places: before.places, detailed: before.detailed, leads: before.leads, all: before.all });
    else if ((st.searches ?? 0) >= MAX_SEARCHES) {
      this.st = before;
      return false;
    }
    this.toMood();
    this.search();
    this.touch();
    return true;
  }

  // ---- people ----

  /** A phone connects. The key proves a returning phone is the same person. */
  join(id: string, key: string, o: { name?: string; lang: Lang }): boolean {
    if (!/^[a-f0-9]{8,64}$/.test(id) || key.length < 16) return false;
    const m = this.st.members[id];
    if (m) {
      if (m.key !== key) return false;
      m.online += 1;
      m.lang = o.lang;
      delete m.leftAt;
    } else {
      if (this.full(id)) return false;
      const late = this.st.phase === "cards" || this.st.phase === "duel" || this.st.phase === "spin" || this.st.phase === "result";
      this.st.members[id] = {
        id,
        key,
        name: (o.name ?? "").trim().slice(0, 16),
        lang: o.lang,
        online: 1,
        joinedAt: this.env.now(),
        limits: null,
        mood: {},
        moodDone: late,
        ballot: { approve: [], veto: null },
        ballotDone: this.st.phase === "spin" || this.st.phase === "result",
      };
    }
    this.touch();
    return true;
  }

  /** A new person can't sit down: the table already has MAX_MEMBERS. */
  full(id: string): boolean {
    return !this.st.members[id] && Object.keys(this.st.members).length >= MAX_MEMBERS;
  }

  leave(id: string) {
    const m = this.st.members[id];
    if (!m) return;
    m.online = Math.max(0, m.online - 1);
    if (!m.online) m.leftAt = this.env.now();
    this.touch();
    this.maybeAdvance();
  }

  /** At the table: a phone connected, or one that dropped off less than TIMING.awayGrace ago. */
  private present(m: Member): boolean {
    return m.online > 0 || (m.leftAt !== undefined && this.env.now() - m.leftAt < TIMING.awayGrace);
  }

  /**
   * After a restart: these ids have open sockets, nobody else does. A phone that was here before it
   * gets the same grace as one that dropped off (an update drops every phone at once: they come back
   * within seconds), and when the grace ends the round stops waiting for it (tick).
   */
  presence(ids: string[]) {
    const now = this.env.now();
    for (const m of Object.values(this.st.members)) {
      const was = m.online;
      m.online = ids.filter((x) => x === m.id).length;
      if (m.online) delete m.leftAt;
      else if (was && m.leftAt === undefined) m.leftAt = now;
    }
    this.changed = true;
  }

  private isHost(id: string): boolean {
    if (id === this.st.hostId) return true;
    // Host's phone gone (for longer than a look at the map): anyone can move things along.
    const host = this.st.members[this.st.hostId];
    return !host || !this.present(host);
  }

  // ---- messages ----

  handle(id: string, msg: ClientMsg) {
    const m = this.st.members[id];
    if (!m || !msg || typeof msg !== "object") return;
    const ph = this.st.phase;
    switch (msg.t) {
      case "ping":
        this.direct.push([id, { t: "pong", now: this.env.now() }]);
        return;
      case "name":
        if (typeof msg.name === "string") m.name = msg.name.trim().slice(0, 16);
        break;
      case "lang":
        m.lang = msg.lang === "en" ? "en" : "zh";
        break;
      case "limits":
        m.limits = E.cleanLimits(msg.limits);
        // With the places already up, someone alone sees them in a new order. With others at the table
        // the list keeps its order under their fingers, and the cards get their notes.
        if (ph === "cards" && this.alone()) this.rerank();
        break;
      case "when":
        if ((ph !== "lobby" && ph !== "cards") || !this.isHost(id)) return;
        this.st.at = E.cleanAt(msg.at, this.env.now());
        // Another time for the same places ("明天中午吧"): their hours for the week came with them, so
        // nothing is searched again. The votes stay.
        if (ph === "cards") this.rerank();
        break;
      case "occasion":
        if (ph !== "lobby" || !this.isHost(id)) return;
        this.st.occasion = E.isOccasion(msg.occasion) ? msg.occasion : "casual";
        break;
      case "start":
        // Round 1 first; the search comes after it, for what people liked.
        if (ph !== "lobby" || !this.isHost(id)) return;
        if ((this.st.searches ?? 0) >= MAX_SEARCHES) {
          this.st.error = "searchLimit";
          break;
        }
        this.toMood();
        break;
      case "again": {
        if (ph !== "result" && ph !== "lobby" && !this.st.error) return;
        if (!this.isHost(id)) return;
        if (E.isRange(msg.range)) this.st.range = E.usualRange(msg.range, this.st.center);
        // The search found nothing: look again right away, with round 1's picks as they are. (Until
        // 2026-12-21 it only went back to the lobby, and everyone had to press 好了 again.)
        if (ph === "lobby" && this.st.error && this.st.error !== "searchLimit") {
          if ((this.st.searches ?? 0) >= MAX_SEARCHES) this.st.error = "searchLimit";
          else this.search();
          break;
        }
        this.remember();
        this.toLobby({ keepMoods: ph === "lobby" });
        break;
      }
      case "research":
        // Round 2, searched again with another range: round 1's picks stay, the votes go.
        if (ph !== "cards" || !this.isHost(id) || !E.isRange(msg.range)) return;
        if ((this.st.searches ?? 0) >= MAX_SEARCHES) {
          this.direct.push([id, { t: "toast", key: "searchLimit" }]);
          return;
        }
        this.st.range = E.usualRange(msg.range, this.st.center);
        for (const x of Object.values(this.st.members)) Object.assign(x, { ballot: { approve: [], veto: null }, ballotDone: false });
        this.search();
        break;
      case "dig":
        // 接着找 (Steve, 2026-12-22: 「我需要你把所有的都列出来」): what the last search left, as many times as
        // the table has searches. The list stays as it is, votes and all; what's found goes on the end of it.
        if (ph !== "cards" || !this.isHost(id) || this.st.digging || !this.st.leads?.length) return;
        if ((this.st.searches ?? 0) >= MAX_SEARCHES) {
          this.direct.push([id, { t: "toast", key: "searchLimit" }]);
          return;
        }
        this.st.searches = (this.st.searches ?? 0) + 1;
        this.st.digging = true;
        this.want = this.digWant();
        break;
      case "match": {
        // Everyone at the table ticked it and nobody vetoed it: that's where they eat.
        const ids = ph === "cards" && this.present(m) ? this.matches() : [];
        if (!ids.length) return;
        this.count(ids);
        break;
      }
      case "more": {
        // 换一批: the next best places of the same search at the top. No search, no new photos.
        if (ph !== "cards" || !this.isHost(id) || msg.batch !== (this.st.batch ?? 0)) return;
        const next = this.unfeatured().slice(0, E.TOP_COUNT);
        if (!next.length) return;
        this.st.cards = [...next, ...this.st.cards.filter((c) => !next.includes(c))];
        this.st.featured = [...(this.st.featured ?? []), ...next];
        this.st.batch = (this.st.batch ?? 0) + 1;
        for (const x of Object.values(this.st.members)) x.ballotDone = false;
        this.newRound(); // a "done" from before it was about the old top: everyone looks again
        this.askDetails(next);
        this.bump();
        break;
      }
      case "open":
        // A short card opened: its photos and reviews too.
        if (ph !== "cards" || typeof msg.id !== "string" || !this.liveCards().includes(msg.id)) return;
        this.askDetails([msg.id]);
        break;
      case "duel": {
        // 对决: the best 8 (or 4, or 2) of round 2 face off two at a time, 1 against 8, 4 against 5…
        if (ph !== "cards" || !this.isHost(id)) return;
        const live = this.pool(2);
        const size = live.length >= 8 ? 8 : live.length >= 4 ? 4 : live.length >= 2 ? 2 : 0;
        if (!size) return;
        const seeds = live.slice(0, size);
        const order = size === 8 ? [0, 7, 3, 4, 1, 6, 2, 5] : size === 4 ? [0, 3, 1, 2] : [0, 1];
        const first: DuelGame[] = [];
        for (let i = 0; i < size; i += 2) first.push({ a: seeds[order[i]], b: seeds[order[i + 1]], picks: {} });
        // Two of you: when your picks differ, you take turns deciding; who goes first is a coin toss.
        const here = Object.values(this.st.members).filter((x) => this.present(x)).map((x) => x.id);
        const pair = here.length === 2 ? (this.env.random() < 0.5 ? here : [...here].reverse()) : null;
        this.st.duel = { stages: [first], total: Math.log2(size), match: 0, pair, turn: 0, last: null };
        this.st.phase = "duel";
        this.newRound();
        this.askDetails(seeds);
        this.bump();
        break;
      }
      case "pick": {
        const d = this.st.duel;
        const now = this.duelNow();
        if (ph !== "duel" || !d || !now || msg.match !== d.match || (msg.id !== now.game.a && msg.id !== now.game.b)) return;
        now.game.picks[id] = msg.id;
        break;
      }
      case "back":
        // One step back (Steve, 2026-11-26). A tap meant for another screen (two quick taps on the
        // same corner) must not go back twice.
        if (!this.isHost(id) || (msg.phase !== undefined && msg.phase !== ph)) return;
        if (ph === "mood") this.toLobby({ keepMoods: true });
        else if (ph === "cards") this.backToMood();
        else if (ph === "duel") this.backFromDuel();
        // The result, back to round 2's cards: the same places, everyone votes again. Not once
        // someone has rated the meal (the ratings belong to this winner).
        // With only the winner left of them (rest(), or a search that found one), it's the lobby, to look again.
        else if (ph === "result" && !Object.keys(this.st.ratings).length) {
          if (this.st.places.length > 1) this.backToCards();
          else this.toLobby({ keepMoods: true });
        }
        else return;
        break;
      case "mood": {
        if (ph !== "mood" || this.stale(msg.round)) return;
        const picks: Member["mood"] = {};
        for (const [c, v] of Object.entries(msg.picks ?? {})) if (E.MENU.includes(c as E.CuisineId) && (v === "like" || v === "ban")) picks[c as E.CuisineId] = v;
        // Whoever said the line feels like something else now: its words are no longer what to search for.
        const same = (Object.keys({ ...m.mood, ...picks }) as E.CuisineId[]).every((c) => m.mood[c] === picks[c]);
        if (id === this.st.hostId && !same) delete this.st.words;
        m.mood = picks;
        m.moodDone = msg.done === true;
        break;
      }
      case "ballot":
        if (ph !== "cards" || this.stale(msg.round)) return;
        m.ballot = E.cleanBallot(msg, this.liveCards());
        m.ballotDone = msg.done === true;
        break;
      case "next":
        if (!this.isHost(id)) return;
        // A tap meant for round 1 that arrives after round 1 ended (two taps, or everyone just
        // finished) must not skip round 2.
        if (msg.phase !== undefined && msg.phase !== ph) return;
        if (ph === "mood") this.search();
        else if (ph === "cards") this.count();
        else if (ph === "duel") this.decideMatch();
        else return;
        break;
      default:
        return;
    }
    this.touch();
    this.maybeAdvance();
  }

  // ---- outside work ----

  /**
   * The search came back (after round 1): round 2's list. Places carry our own stats already. `run`: which
   * search; an older one's answer is dropped. `left`: what it had more of, or that this is all there is.
   */
  found(places: E.Place[], run = this.st.searches ?? 0, left: { leads?: E.Lead[]; all?: boolean } = {}) {
    if (this.st.phase !== "finding" || run !== (this.st.searches ?? 0)) return;
    this.st.places = places;
    this.st.detailed = [];
    this.st.leads = left.leads ?? [];
    this.st.all = !!left.all;
    if (!places.length) return this.fail("nothingNearby");
    this.toCards();
  }

  /**
   * 接着找 came back: what it found goes on the end of the list, the best of it first. Nothing moves under
   * anyone's finger. Without an answer (`null`), what was left is still there to ask for.
   */
  dug(got: { places: E.Place[]; leads: E.Lead[]; all: boolean } | null, run = this.st.searches ?? 0) {
    if (!this.st.digging || run !== (this.st.searches ?? 0)) return;
    this.st.digging = false;
    this.changed = true;
    if (!got) return void this.direct.push([this.st.hostId, { t: "toast", key: "digFailed" }]);
    // They've moved on: these places aren't for this screen.
    if (this.st.phase !== "cards") return;
    const known = new Set(this.st.places.map((p) => p.id));
    const fresh = got.places.filter((p) => !known.has(p.id));
    this.st.places = [...this.st.places, ...fresh];
    this.st.leads = got.leads;
    this.st.all = got.all;
    const was = this.st.cards;
    const added = this.ranked().filter((id) => !known.has(id));
    const asked = (id: string) => this.wanted(id);
    this.st.cards = [...was.filter(asked), ...added.filter(asked), ...was.filter((id) => !asked(id)), ...added.filter((id) => !asked(id))];
    this.bump();
  }

  /** The search found nothing, or nothing fits: back to the lobby, round 1's picks kept for the next try. */
  fail(error: NonNullable<RoomView["error"]>, run = this.st.searches ?? 0) {
    if (run !== (this.st.searches ?? 0)) return;
    this.toLobby({ keepMoods: true });
    this.st.error = error;
  }

  /** Photos, review quotes and Google's summaries for the top of the list. */
  enrich(details: Record<string, Partial<E.Place>>) {
    for (const p of this.st.places) {
      const d = details[p.id];
      // A description from the search (in the table's language) beats the English one from details.
      if (d) Object.assign(p, d, { id: p.id, cuisine: p.cuisine, about: p.about ?? d.about, summary: p.summary ?? d.summary });
    }
    this.bump();
  }

  /**
   * A rating after the meal, for the result on screen or, after "start over", the meal before it.
   * "new" counts toward that restaurant; "again" is a device rating twice (its new answer replaces
   * the old one on the table's own score only); "closed" means there's nothing to rate, or the table
   * already has as many ratings as people. That cap keeps a shared link from being used to pump a
   * restaurant's numbers.
   */
  rate(cid: string, r: E.Rating): { status: "new" | "again" | "closed"; winner?: string } {
    if (!/^[a-f0-9]{8,64}$/.test(cid)) return { status: "closed" };
    const now = this.st.phase === "result" && this.st.result ? this.st.result.winner : undefined;
    const last = now ? undefined : this.st.last;
    const winner = now ?? last?.winner;
    if (!winner) return { status: "closed" };
    if (now ? this.st.ratings[cid] : last!.raters.includes(cid)) {
      if (now) this.st.ratings[cid] = r;
      this.touch();
      return { status: "again", winner };
    }
    // Over the table's whole life, however many rounds it plays.
    const raters = (this.st.raters ??= []);
    if (!raters.includes(cid)) {
      if (raters.length >= Object.keys(this.st.members).length + RATING_SLACK) return { status: "closed" };
      raters.push(cid);
    }
    if (now) this.st.ratings[cid] = r;
    else last!.raters.push(cid);
    this.touch();
    return { status: "new", winner };
  }

  // ---- flow ----

  /** Round 1: the whole menu, nothing searched yet. */
  /** A vote made in an older round than this one (a phone sending again what it kept while offline). */
  private stale(round: unknown): boolean {
    return round !== undefined && round !== (this.st.round ?? 0);
  }

  private newRound() {
    this.st.round = (this.st.round ?? 0) + 1;
  }

  private toMood() {
    this.newRound();
    this.st.phase = "mood";
    this.st.phaseEnds = null; // no clock: see TIMING
    this.st.error = null;
    this.changed = true;
  }

  /** Round 1 is over: search, spending the searches on what people liked. */
  private search() {
    // Back in round 1 and nothing the search depends on changed (or the table is out of searches):
    // the last search's places again, ranked for the picks as they are now. Google isn't asked.
    const key = this.searchKey();
    const out = (this.st.searches ?? 0) >= MAX_SEARCHES;
    if (this.st.places.length && (key === this.st.searchedFor || out)) return this.toCards();
    this.st.searchedFor = key;
    this.st.searches = (this.st.searches ?? 0) + 1;
    this.st.phase = "finding";
    this.st.phaseEnds = null;
    this.st.error = null;
    for (const m of Object.values(this.st.members)) m.moodDone = true;
    this.want = this.searchWant();
    this.changed = true;
  }

  /** What decides the search, the planned time instead of the clock ("now" moves on its own). */
  private searchKey(): string {
    const { run: _run, now: _now, ...want } = this.searchWant();
    return JSON.stringify({ ...want, at: this.st.at ?? null });
  }

  /** The search to run now: also what a restarted server runs again. `run` says which one it is. */
  searchWant(): Want & { k: "search" } {
    const now = this.env.now();
    const at = this.when(now);
    return { k: "search", center: this.st.center, range: this.st.range, lang: this.st.lang ?? "zh", liked: this.liked(), words: this.st.words, occasion: this.st.occasion ?? "casual", at, now: at === now, halal: this.table().halal, run: this.st.searches ?? 0 };
  }

  /** What 接着找 asks for: also what a restarted server runs again. */
  digWant(): Want & { k: "dig" } {
    return { ...this.searchWant(), k: "dig", leads: this.st.leads ?? [], known: this.st.places.map(({ id, lat, lng }) => ({ id, lat, lng })) };
  }

  /**
   * Cuisines more people liked than refused, most liked first. Between equals, what people picked on
   * its own goes first: round 1 lets a whole group be liked at once (all of 中餐), and each person's
   * likes share one vote between them, so one person's 韩国烤肉 still gets a search of its own next
   * to someone else's whole 中餐. Then the menu's order.
   */
  private liked(): E.CuisineId[] {
    const { likes, bans } = this.moodCounts();
    const net = (c: E.CuisineId) => (likes[c] ?? 0) - (bans[c] ?? 0);
    const weight: Partial<Record<E.CuisineId, number>> = {};
    for (const m of Object.values(this.st.members)) {
      const mine = (Object.entries(m.mood) as [E.CuisineId, E.MoodPick][]).filter(([, v]) => v === "like").map(([c]) => c);
      for (const c of mine) weight[c] = (weight[c] ?? 0) + 1 / mine.length;
    }
    return E.MENU.filter((c) => net(c) > 0).sort((a, b) => net(b) - net(a) || (weight[b] ?? 0) - (weight[a] ?? 0));
  }

  /** From round 2 back to round 1: everyone's picks stay to change, the votes go. */
  private backToMood() {
    this.newRound();
    Object.assign(this.st, { phase: "mood", phaseEnds: null, cards: [], error: null, direct: false, digging: false });
    for (const m of Object.values(this.st.members)) Object.assign(m, { moodDone: false, ballot: { approve: [], veto: null }, ballotDone: false });
    this.bump();
  }

  /** From the result back to round 2: the same cards, no votes yet. */
  private backToCards() {
    this.newRound();
    Object.assign(this.st, { phase: "cards", phaseEnds: null, result: null, error: null, duel: null });
    for (const m of Object.values(this.st.members)) Object.assign(m, { ballot: { approve: [], veto: null }, ballotDone: false });
    this.bump();
  }

  /** A new meal at the same table: the one just decided can still be rated (the link is in the group chat already). */
  private remember() {
    const won = this.st.phase === "result" && this.st.result ? this.st.places.find((p) => p.id === this.st.result!.winner) : undefined;
    if (won) this.st.last = { winner: won.id, name: won.name, raters: Object.keys(this.st.ratings) };
  }

  private toLobby(o: { keepMoods?: boolean } = {}) {
    Object.assign(this.st, { phase: "lobby", phaseEnds: null, places: [], detailed: [], cards: [], result: null, ratings: {}, error: null, duel: null, leads: [], all: false, digging: false });
    for (const m of Object.values(this.st.members)) Object.assign(m, { mood: o.keepMoods ? m.mood : {}, moodDone: false, ballot: { approve: [], veto: null }, ballotDone: false });
    if (!o.keepMoods) {
      this.st.mealAt = this.env.now();
      delete this.st.words;
      delete this.st.has;
      delete this.st.direct;
    }
    this.bump();
  }

  /** Someone from the table's last meal who was gone long before this one started, and hasn't come back. */
  private absent(m: Member): boolean {
    return this.st.mealAt !== undefined && !m.online && (m.leftAt ?? 0) < this.st.mealAt - TIMING.lastMeal;
  }

  /** The list or its places changed: everyone gets the cards again. */
  private bump() {
    this.st.cardsVersion = (this.st.cardsVersion ?? 0) + 1;
    this.changed = true;
  }

  private table(): E.Limits {
    return E.mergeLimits(Object.values(this.st.members).map((m) => m.limits ?? E.NO_LIMITS));
  }

  /** When the table eats: the planned time while it's still ahead, otherwise now. */
  private when(now = this.env.now()): number {
    return E.mealTime(this.st.at, now);
  }

  private eligible(): E.Place[] {
    return E.eligible(this.st.places, this.table());
  }

  /** What the table wants: round 1's counts, who likes what together, and the line's own words. */
  private wishes(): E.Wishes {
    const people = Object.values(this.st.members)
      .map((m) => (Object.entries(m.mood) as [E.CuisineId, E.MoodPick][]).filter(([, v]) => v === "like").map(([c]) => c))
      .filter((likes) => likes.length);
    return { ...this.moodCounts(), people, words: !!this.st.words };
  }

  private moodCounts() {
    const likes: Partial<Record<E.CuisineId, number>> = {};
    const bans: Partial<Record<E.CuisineId, number>> = {};
    for (const m of Object.values(this.st.members)) {
      for (const [c, v] of Object.entries(m.mood) as [E.CuisineId, E.MoodPick][]) {
        const bucket = v === "like" ? likes : bans;
        bucket[c] = (bucket[c] ?? 0) + 1;
      }
    }
    return { likes, bans };
  }

  /**
   * Every place in range, best first: what the table wants, then the rest. The ones over someone's budget
   * come last, and off the list (liveCards): there as soon as that budget goes up.
   */
  private ranked(): string[] {
    const now = this.env.now();
    const fits = this.eligible();
    const rank = (places: E.Place[]) => E.rank({ ...this.wishes(), places, limits: this.table(), center: this.st.center, range: this.st.range, now, at: this.when(now), occasion: this.st.occasion, has: this.st.has });
    return [...rank(fits), ...rank(this.st.places.filter((p) => !fits.includes(p)))];
  }

  /** Round 2: the list. Round 1's "no" and everyone's diet move places down. */
  private toCards() {
    if (!this.eligible().length) return this.fail("nothingFits");
    this.st.cards = this.ranked();
    this.st.featured = this.main().slice(0, E.TOP_COUNT);
    this.st.batch = (this.st.batch ?? 0) + 1;
    this.newRound();
    this.st.phase = "cards";
    this.st.phaseEnds = null; // no clock: see TIMING
    for (const m of Object.values(this.st.members)) m.moodDone = true;
    // Photos and reviews for the top of the list; the rest when someone opens them (open).
    this.askDetails(this.st.featured);
    this.bump();
  }

  /** The same places in a new order, for another time or a new answer about food. The votes stay. */
  private rerank() {
    if (!this.eligible().length) return; // over someone's budget, all of them: the cards say so themselves
    this.st.cards = this.ranked();
    this.st.featured = this.main().slice(0, E.TOP_COUNT);
    this.askDetails(this.st.featured);
    this.bump();
  }

  /** One person at this meal. */
  private alone(): boolean {
    return Object.values(this.st.members).filter((m) => !this.absent(m)).length < 2;
  }

  private wanted(id: string): boolean {
    const p = this.st.places.find((x) => x.id === id);
    return !!p && E.moodFor(p, this.wishes()).wanted;
  }

  /** The list's first part: what the table asked for, or everything when it asked for nothing (or none was found). */
  private main(): string[] {
    const live = this.liveCards();
    const wanted = live.filter((id) => this.wanted(id));
    return wanted.length ? wanted : live;
  }

  /** The places open then (or not known to be closed). */
  private openOnes(): Set<string> {
    const now = this.env.now();
    const at = this.when(now);
    return new Set(this.st.places.filter((p) => E.canGo(E.doorOf(p, now, at))).map((p) => p.id));
  }

  /**
   * What "随便，帮我挑" and the duel choose from: what they asked for and can walk into; without
   * `least` of those, anything open; and only when nothing is, the closed ones they asked for.
   */
  private pool(least = 1): string[] {
    const open = this.openOnes();
    const main = this.main();
    const live = this.liveCards();
    for (const some of [main.filter((id) => open.has(id)), live.filter((id) => open.has(id)), main]) if (some.length >= least) return some;
    return live;
  }

  /** Cards still allowed: someone who joins late with a lower budget can knock one out. */
  private liveCards(): string[] {
    const limits = this.table();
    return this.st.cards.filter((id) => {
      const p = this.st.places.find((x) => x.id === id);
      return p && E.check(p, limits).ok;
    });
  }

  /**
   * Round 2's places that everyone at the table ticked and nobody vetoed, best first. Two phones or
   * more: alone, a tick is just a tick.
   */
  private matches(): string[] {
    if (this.st.phase !== "cards") return [];
    const members = Object.values(this.st.members);
    const here = members.filter((m) => this.present(m));
    if (here.length < 2) return [];
    const cards = this.liveCards();
    const ballots = new Map(members.map((m) => [m.id, E.cleanBallot(m.ballot, cards)]));
    const vetoed = new Set(members.map((m) => ballots.get(m.id)!.veto));
    return cards.filter((c) => !vetoed.has(c) && here.every((m) => ballots.get(m.id)!.approve.includes(c)));
  }

  /**
   * Photos and reviews for these places, each asked of Google once per search (Google bills every
   * ask): back in round 1 and here again with the same places, nothing is asked twice.
   */
  private askDetails(ids: string[]) {
    const asked = (this.st.detailed ??= []);
    const need = ids.filter((id) => !asked.includes(id));
    if (!need.length) return;
    asked.push(...need);
    this.want = { k: "details", ids: [...(this.want?.k === "details" ? this.want.ids : []), ...need] };
  }

  /** Round 2, live: how many ticked each place (everyone whose votes count, as in count()). */
  private heat(): Record<string, number> {
    if (this.st.phase !== "cards") return {};
    const cards = this.liveCards();
    const out: Record<string, number> = {};
    for (const m of Object.values(this.st.members)) for (const c of E.cleanBallot(m.ballot, cards).approve) out[c] = (out[c] ?? 0) + 1;
    return out;
  }

  /** Round 2's places that haven't been at the top of the list yet, best first: of what was asked for, if any was found. */
  private unfeatured(): string[] {
    const seen = new Set(this.st.featured ?? []);
    return this.main().filter((c) => !seen.has(c));
  }

  /**
   * Round 2 is over: the votes counted, over `only` these places when everyone already agreed on them.
   * With no votes at all, the table picks from what they can walk into (pool()).
   */
  private count(only?: string[]) {
    const live = only ?? this.liveCards();
    if (!live.length) return this.fail("nothingFits");
    const voted = Object.values(this.st.members).some((m) => E.cleanBallot(m.ballot, live).approve.length);
    const cards = voted ? live : this.pool();
    const ballots = Object.values(this.st.members).map((m) => E.cleanBallot(m.ballot, cards));
    const t = E.tally(cards, ballots, this.env.random, this.openOnes());
    this.st.result = t;
    this.st.last = null;
    this.askDetails([t.winner]); // the winner's card always has its photo
    for (const m of Object.values(this.st.members)) m.ballotDone = true;
    if (t.tied.length > 1) {
      this.st.phase = "spin";
      this.st.phaseEnds = this.env.now() + TIMING.spin;
    } else {
      this.st.phase = "result";
      this.st.phaseEnds = null;
    }
    this.changed = true;
  }

  /** Everyone whose phone is here has finished the round: no need to wait for the clock. */
  private maybeAdvance() {
    const here = Object.values(this.st.members).filter((m) => this.present(m));
    if (!here.length) return;
    if (this.st.phase === "mood" && here.every((m) => m.moodDone)) this.search();
    else if (this.st.phase === "cards" && here.every((m) => m.ballotDone)) this.count();
    else if (this.st.phase === "duel") {
      const now = this.duelNow();
      if (now && here.every((m) => now.game.picks[m.id])) this.decideMatch();
    }
  }

  /** The duel's match being played: the first undecided one of the last stage. */
  private duelNow(): { stage: number; index: number; game: DuelGame } | null {
    const d = this.st.duel;
    if (!d) return null;
    const stage = d.stages.length - 1;
    const index = d.stages[stage].findIndex((g) => !g.winner);
    return index < 0 ? null : { stage, index, game: d.stages[stage][index] };
  }

  /**
   * A match decided: everyone picked the same; or the most picks; or, two of you differing, the
   * pick of whose turn it is (then it's the other's); or a tie, the better match of round 2.
   */
  private decideMatch() {
    const d = this.st.duel;
    const now = this.duelNow();
    if (!d || !now) return;
    const g = now.game;
    const picks = Object.values(g.picks);
    const va = picks.filter((p) => p === g.a).length;
    const vb = picks.filter((p) => p === g.b).length;
    let winner: string;
    let how: DuelMatch["how"];
    let by: string | undefined;
    if (va !== vb) {
      winner = va > vb ? g.a : g.b;
      how = va && vb ? "most" : picks.length >= 2 ? "all" : "most"; // one pick alone isn't everyone
    } else if (d.pair && va === 1 && g.picks[d.pair[d.turn % 2]]) {
      by = d.pair[d.turn % 2];
      winner = g.picks[by];
      how = "turn";
      d.turn += 1;
    } else {
      winner = this.st.cards.indexOf(g.a) <= this.st.cards.indexOf(g.b) || !this.st.cards.includes(g.b) ? g.a : g.b;
      how = "rank";
    }
    Object.assign(g, { winner, how, by, votes: [va, vb] as [number, number] });
    d.last = { a: g.a, b: g.b, winner, how, by, votes: [va, vb] };
    d.match += 1;
    const stage = d.stages[now.stage];
    if (stage.every((x) => x.winner)) {
      if (stage.length === 1) return this.finishDuel(g);
      const next: DuelGame[] = [];
      for (let i = 0; i < stage.length; i += 2) next.push({ a: stage[i].winner!, b: stage[i + 1].winner!, picks: {} });
      d.stages.push(next);
    }
    this.bump();
  }

  /** The final decided: its winner is where they eat. */
  private finishDuel(final: DuelGame) {
    const [ya, yb] = final.votes ?? [0, 0];
    this.st.result = { winner: final.winner!, tied: [final.winner!], scores: [{ id: final.a, yes: ya, vetoes: 0 }, { id: final.b, yes: yb, vetoes: 0 }] };
    this.st.last = null;
    for (const m of Object.values(this.st.members)) m.ballotDone = true;
    this.st.phase = "result";
    this.st.phaseEnds = null;
    this.askDetails([final.winner!]);
    this.bump();
  }

  /** From the duel back to round 2's list: everyone's ticks are still there; the duel is off. */
  private backFromDuel() {
    this.st.duel = null;
    this.st.phase = "cards";
    for (const m of Object.values(this.st.members)) m.ballotDone = false;
    this.newRound();
    this.bump();
  }

  /** What the duel shows this phone. */
  private duelView(id: string): DuelView | null {
    const d = this.st.duel;
    const now = this.duelNow();
    if (this.st.phase !== "duel" || !d || !now) return null;
    const here = Object.values(this.st.members).filter((m) => this.present(m));
    return {
      stages: d.stages.map((stage) => stage.map(({ a, b, winner, how, by, votes }) => ({ a, b, winner, how, by, votes }))),
      total: d.total,
      stage: now.stage,
      index: now.index,
      match: d.match,
      mine: now.game.picks[id] ?? null,
      picked: here.filter((m) => now.game.picks[m.id]).length,
      need: here.length,
      nextTurn: d.pair ? d.pair[d.turn % 2] : null,
      last: d.last,
    };
  }

  tick() {
    if (this.env.now() - this.st.lastActive > TIMING.roomTtl && !this.expired()) this.rest();
    // A phone gone for longer than the grace: now it counts as away (the host's buttons pass on, a
    // round no longer waits for it), and everyone's screen is told.
    for (const m of Object.values(this.st.members)) {
      if (!m.online && m.leftAt !== undefined && this.env.now() - m.leftAt >= TIMING.awayGrace) {
        delete m.leftAt;
        this.changed = true;
      }
    }
    if (this.changed) this.maybeAdvance();
    const ends = this.st.phaseEnds;
    if (ends === null || this.env.now() < ends) return;
    if (this.st.phase === "mood") this.search();
    else if (this.st.phase === "cards") this.count();
    else if (this.st.phase === "spin") {
      this.st.phase = "result";
      this.st.phaseEnds = null;
      this.changed = true;
    }
  }

  /**
   * Planned for a day still to come, and nobody has touched it for three days: the table stays, but what
   * Google said about the places goes, as it would have, all but the one they chose. Without one they're
   * back in the lobby with their picks, and can search afresh.
   */
  private rest() {
    if (this.rested()) return;
    if (this.st.result) {
      const { winner } = this.st.result;
      this.st.places = this.st.places.filter((p) => p.id === winner);
      this.st.cards = [winner];
      this.st.featured = [];
      this.bump();
    } else {
      this.toLobby({ keepMoods: true });
      this.st.direct = false;
    }
    // Days later it's another evening: it may look again.
    this.st.searches = 0;
  }

  private rested(): boolean {
    return this.st.result ? this.st.places.length <= 1 : this.st.phase === "lobby";
  }

  nextWake(): number | null {
    const expiry = (this.rested() ? this.lasts() : this.st.lastActive + TIMING.roomTtl) + 1000;
    const graceEnds = Object.values(this.st.members)
      .filter((m) => !m.online && m.leftAt !== undefined)
      .map((m) => m.leftAt! + TIMING.awayGrace);
    return Math.min(expiry, ...(this.st.phaseEnds === null ? [] : [this.st.phaseEnds]), ...graceEnds);
  }

  private touch() {
    this.st.lastActive = this.env.now();
    this.changed = true;
  }

  flush(): Flush {
    const out = { changed: this.changed, direct: this.direct, want: this.want };
    this.changed = false;
    this.direct = [];
    this.want = null;
    return out;
  }

  // ---- what each phone sees ----

  /** Round 1's menu, with the counts once they can be shown. */
  private menu(showCounts: boolean): RoomView["chips"] {
    const { likes, bans } = this.moodCounts();
    const found = this.st.places.length ? E.counts(this.eligible()) : undefined;
    return E.MENU.map((cuisine) => ({
      cuisine,
      count: found ? (found[cuisine] ?? 0) : undefined,
      likes: showCounts ? (likes[cuisine] ?? 0) : 0,
      bans: showCounts ? (bans[cuisine] ?? 0) : 0,
    }));
  }

  /** The list as everyone sees it, and its fingerprint: the same for every phone, so made once. */
  private cardList(table: E.Limits, now: number): { rev: string; cards: CardView[] } {
    const st = this.st;
    const at = this.when(now);
    const alone = this.alone();
    const rev = `${st.cardsVersion ?? 0}.${fingerprint(JSON.stringify(table))}.${Math.floor(now / CARDS_REFRESH)}.${at === now ? "now" : at}.${alone ? 1 : 2}`;
    if (this.cache?.rev === rev) return this.cache;
    const wishes = this.wishes();
    const ctx = { center: st.center, range: st.range, limits: table, now, at, occasion: st.occasion, has: st.has, alone };
    const cards = this.liveCards().map((cid, i) => {
      const p = st.places.find((x) => x.id === cid)!;
      return cardView(p, i + 1, ctx, E.moodFor(p, wishes));
    });
    this.cache = { rev, cards };
    return this.cache;
  }

  /** The winner's card, kept even if someone who joined afterwards can't eat there, flagged then. */
  private winnerCard(won: E.Place, table: E.Limits, now: number): NonNullable<RoomView["winner"]> {
    const st = this.st;
    const card = cardView(won, st.cards.indexOf(won.id) + 1, { center: st.center, range: st.range, limits: table, now, at: this.when(now), occasion: st.occasion, has: st.has, alone: this.alone() }, E.moodFor(won, this.wishes()));
    const v = E.check(won, table);
    const severe = E.severeIn(v.concerns);
    return { ...card, unsafe: !v.ok ? "budget" : severe ? "severe" : false };
  }

  /**
   * What they want is all closed then: the next lunch or dinner most of it is open, for one tap to eat
   * then instead ("川菜这会儿都关门了，改成明天中午？").
   */
  private betterTime(now: number): number | null {
    const at = this.when(now);
    const main = this.main().map((id) => this.st.places.find((p) => p.id === id)!);
    if (!main.length || main.some((p) => E.canGo(E.doorOf(p, now, at)))) return null;
    const today = E.vancouverDay(Math.max(now, at));
    const meals = [0, 1, 2, 3].flatMap((k) => [E.LUNCH, E.DINNER].map((m) => E.vancouverMs({ ...today, d: today.d + k }, m)));
    const open = meals.filter((t) => t > at && E.cleanAt(t, now) === t).map((t) => ({ t, n: main.filter((p) => E.doorOf(p, now, t) === "open").length }));
    const most = Math.max(0, ...open.map((x) => x.n));
    return open.find((x) => x.n > 0 && x.n >= most / 2)?.t ?? null;
  }

  view(id: string): RoomView {
    const st = this.st;
    const now = this.env.now();
    const me = st.members[id];
    const table = this.table();
    const showCounts = st.phase !== "mood";
    const list = this.cardList(table, now);
    const rs = Object.values(st.ratings);
    const playing = this.duelNow();
    const over = (places: E.Place[]) => (st.phase === "lobby" || st.phase === "mood" || st.phase === "finding" ? 0 : E.overBudget(places, table, now, this.when(now)));
    const phaseDone = (m: Member) => (st.phase === "mood" ? m.moodDone : st.phase === "cards" ? m.ballotDone : st.phase === "duel" ? !!playing?.game.picks[m.id] : false);
    const won = (st.phase === "result" || st.phase === "spin") && st.result ? st.places.find((x) => x.id === st.result!.winner) : undefined;
    return {
      code: st.code,
      now,
      phase: st.phase,
      phaseEnds: st.phaseEnds,
      demo: st.demo,
      you: {
        id,
        name: me?.name ?? "",
        host: id === st.hostId,
        limits: me?.limits ?? null,
        mood: me?.mood ?? {},
        ballot: me?.ballot ?? { approve: [], veto: null },
        rated: !!st.ratings[id],
      },
      members: Object.values(st.members)
        .sort((a, b) => a.joinedAt - b.joinedAt)
        .map((m) => ({ id: m.id, name: m.name, online: this.present(m), host: m.id === st.hostId, ready: m.limits !== null, done: phaseDone(m), ...(this.absent(m) ? { absent: true as const } : {}) })),
      range: st.range,
      area: st.center.label ?? null,
      words: st.words ?? null,
      has: st.has ?? [],
      direct: !!st.direct,
      better: st.phase === "cards" ? this.betterTime(now) : null,
      searchesLeft: Math.max(0, MAX_SEARCHES - (st.searches ?? 0)),
      left: st.phase !== "cards" ? null : st.digging ? "looking" : st.leads?.length ? "more" : st.all ? "none" : null,
      match: this.matches(),
      moreLeft: st.phase === "cards" ? this.unfeatured().length : 0,
      batch: st.batch ?? 0,
      heat: this.heat(),
      round: st.round ?? 0,
      duel: this.duelView(id),
      // Planned and still ahead; a time that has come (or passed) is "now".
      at: this.when(now) === now ? null : this.when(now),
      occasion: st.occasion ?? "casual",
      overBudget: over(st.places),
      wantedOver: table.budget ? over(st.places.filter((p) => this.wanted(p.id))) : 0,
      table: st.phase === "result" || st.phase === "spin" ? table : E.NO_LIMITS,
      chips: st.phase === "lobby" ? [] : this.menu(showCounts),
      cards: list.cards,
      cardsRev: list.rev,
      result: st.phase === "result" || st.phase === "spin" ? st.result : null,
      winner: won ? this.winnerCard(won, table, now) : null,
      ratings: {
        n: rs.length,
        up: rs.filter((r) => r.overall === "up").length,
        mid: rs.filter((r) => r.overall === "mid").length,
        down: rs.filter((r) => r.overall === "down").length,
        liked: rs.filter((r) => r.liked).length,
      },
      error: st.error,
    };
  }
}

export function cleanRating(x: unknown): E.Rating | null {
  const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  if (o.overall !== "up" && o.overall !== "mid" && o.overall !== "down") return null;
  if (typeof o.liked !== "boolean") return null;
  if (o.wait !== 0 && o.wait !== 15 && o.wait !== 30 && o.wait !== 45) return null;
  return { overall: o.overall, liked: o.liked, wait: o.wait };
}
