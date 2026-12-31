import { deckFor, defaultPacks, freshFirst, inTurn, isPack, leads, packsFor, proveOf, TITLE_PACK, TITLES } from "../../../data/superlatives";
import type { T } from "../../../i18n";
import { AWARDS_AI } from "../../awardsAi";
import type { SuperAward, SuperView } from "../../protocol";
import { byPenalty, clean, t, type Api, type GameDef } from "../api";

/**
 * Superlatives: one award a round. Everyone votes (not for themselves), then one of them, a different
 * one each time, pulls the winner out of an envelope while every other screen watches the card come up;
 * the winner stands on the podium, the house throws roses and slippers, and they drink. After the last
 * round, the group photo, everyone with a title.
 * It opens on the host's setup: which packs of titles are in play, how many awards, and the way
 * a round goes: the vote, or "paranoia" (偷偷问): one person alone reads the title and names
 * someone out loud; the one named drinks to see what it was, or stays curious. The one named
 * asks the next one. The ceremony shows every title at the end, seen or not. The packs and the way a
 * round goes can also change in the middle of the night, and before a few more awards at its end; and the
 * host can call the photograph before the last award (收场).
 * AI 写你们的奖: titles about the people here (`made`), from the host's phone, come before the packs'. Whoever
 * one is about stays unsaid until the winner has had their moment; if the table picked somebody else, that one drinks too.
 */
export type SuperMode = "vote" | "whisper";
/** a title written about somebody here (or about the whole table: null) */
export type Made = T & { about: string | null };
type S = {
  phase: "setup" | "vote" | "open" | "reveal" | "ceremony" | "ask" | "dare" | "peek";
  round: number;
  total: number;
  /** the vote, or paranoia (a game from before has none: the vote) */
  mode?: SuperMode;
  /** paranoia: who reads the title this round, whom they named, and whether the one named paid to see it */
  asker?: string | null;
  named?: string | null;
  seen?: boolean | null;
  /** the packs in play (a game from before the packs has none: every title) */
  packs: string[];
  /** the host's phone is in family mode: nothing from the 18+ pack, nothing about drinking */
  family?: boolean;
  /** the host wants no voice reading the titles, on the big screen either */
  quiet?: boolean;
  /** who opens this award's envelope: the job goes round the table */
  opener?: string | null;
  deck: number[];
  /** the titles tonight has met, by place: other packs in the middle of it don't bring them back */
  had?: number[];
  /** the ones the host's phone has met on other nights, the latest last: they come after all the others */
  met?: number[];
  title: T;
  custom: boolean;
  /** AI 写你们的奖: what is still to come of them (null: one of the packs' in between), and the one that is up, if it is one of them */
  made?: (Made | null)[];
  ours?: { about: string | null } | null;
  /** who that one is about has been said */
  told?: boolean;
  /** counts up at every new ballot (a new round, a title skipped or written): a vote names the ballot it was cast on */
  ballot: number;
  votes: Record<string, string>;
  endsAt: number;
  counts: Record<string, number> | null;
  winners: string[];
  awards: Record<string, SuperAward[]>;
  /** how often each voter voted for the winner: the mind reader of the night */
  hits: Record<string, number>;
  /** every vote each of them got all night, and what each of them threw at the stage */
  nods?: Record<string, number>;
  threw?: Record<string, number>;
  /** when each of them last threw something (a hand that throws faster than this is a script) */
  threwAt?: Record<string, number>;
  /** the same person winning award after award (a tie breaks it) */
  streak: { id: string; n: number } | null;
  /** 来真的: whoever wins a 特辣 title can prove it on the spot instead of drinking ("": not that kind of title, or not that moment) */
  real?: "" | "asked" | "on" | "done" | "no";
  /** how often each of them did */
  proved?: Record<string, number>;
  /** when the moment's stamp lands (the winner's sip, the ceremony's toast); `stamped` once it has */
  stampAt: number;
  stamped: boolean;
};

const VOTE_MS = 45_000;
/** paranoia: an asker who sits on the title this long hands it to the next seat */
const ASK_MS = 60_000;
/** paranoia: the one named has this long to pay or pass (then they pass) */
const DARE_MS = 45_000;
/** paranoia: the sip of the one who paid lands this soon after */
export const PEEK_MS = 600;
/** the presenter who doesn't pull the card out: it comes out by itself */
export const OPEN_MS = 16_000;
/** the least between two throws of one phone, and between two places of the presenter's finger */
const THROW_GAP = 70;
/** the kinds of thing the house throws (party/superlatives/night/House.tsx KINDS, by place) */
const THROWN = 5;
const ROUNDS = 5;
/** what a title looks like to someone who isn't to see it */
export const HIDDEN: T = { zh: "？？？", en: "???" };
/** how many awards a night can be set to */
export const TOTALS = [5, 8, 12];
/** the winner has their moment (a speech, the house throwing things), then the stamp; the host can call it sooner */
export const STAMP_MS = 9000;
/** 来真的: this long to say whether they will (then they won't), and this long at it before the table's silence is a yes */
export const ASKED_MS = 45_000;
export const AT_IT_MS = 120_000;
/** AI 写你们的奖: the winner has had the stage this long, then everyone is told who the title was about; the host can ask sooner */
export const TELL_MS = 7000;
/** everyone reads the photograph, then the whole table's toast; the host can call it sooner */
export const TOAST_MS = 15_000;

/**
 * The packs in play, shuffled. The titles of `turns` (the 18+ packs, else 年终盘点; in the middle of a night, the packs
 * just picked) come every other time, the first one too; the ones tonight has had stay out while there are others, and the ones the
 * host's phone has met on other nights come last.
 */
function dealt(s: S, api: Api, turns: readonly string[] = leads(s.packs ?? [])): number[] {
  const all = deckFor(s.packs ?? [], !!s.family);
  const left = all.filter((i) => !s.had?.includes(i));
  return inTurn(freshFirst(api.shuffle(left.length ? left : all), s.met ?? []), (i) => turns.includes(TITLE_PACK[i]));
}

function draw(s: S, api: Api) {
  s.ours = null;
  s.told = false;
  s.custom = false;
  while (s.made?.length) {
    const next = s.made.shift();
    if (!next) break;
    // (whoever has gone home takes theirs along)
    if (next.about && !api.has(next.about)) continue;
    s.title = { zh: next.zh, en: next.en };
    s.ours = { about: next.about };
    return;
  }
  if (!s.deck.length) {
    s.had = [];
    s.deck = dealt(s, api);
  }
  const i = s.deck.pop()!;
  (s.had ??= []).push(i);
  s.title = TITLES[i];
}

/** The title that is up gives way before anybody has voted on it: one written about somebody here is kept, for after the others. */
function putBack(s: S) {
  if (!s.ours) return;
  const left = s.made ?? [];
  s.made = [...(left.length ? left : [null]), { ...s.title, about: s.ours.about }];
}
/** The host has asked for other packs: what is left of those written about the people here takes turns with them. */
export const takeTurns = (made: readonly (Made | null)[] = []) => made.flatMap((m) => (m ? [null, m] : []));
/** Who the title that is up was written about, if they are still here. */
const aboutWhom = (s: S, api: Api) => (s.ours?.about && api.has(s.ours.about) ? s.ours.about : null);

/** The host's packs, those on offer (at least one stays on): whether that is another choice, and which of them are new. */
function takePacks(s: S, picked: unknown, api: Api): { changed: boolean; fresh: string[] } {
  const was = s.packs ?? [];
  const offered: readonly string[] = packsFor(!!s.family, api.now);
  const packs = Array.isArray(picked) ? ([...new Set(picked.filter((p) => isPack(p) && offered.includes(p)))] as string[]) : [];
  if (!packs.length) return { changed: false, fresh: [] };
  s.packs = packs;
  return { changed: packs.length !== was.length || packs.some((p) => !was.includes(p)), fresh: packs.filter((p) => !was.includes(p)) };
}
const isMode = (m: unknown): m is SuperMode => m === "vote" || m === "whisper";
/** nobody has voted on the title that is up, or named anyone for it: it can still be another */
const untouched = (s: S) => (s.phase === "vote" && !Object.keys(s.votes).length) || s.phase === "ask";

function openVote(s: S, api: Api) {
  s.phase = "vote";
  s.ballot += 1;
  s.votes = {};
  s.counts = null;
  s.winners = [];
  s.endsAt = api.now + VOTE_MS;
  api.timer("vote", s.endsAt);
}

/** The seat after `from` (the first seat when `from` is gone or last). */
function seatAfter(api: Api, from: string | null | undefined): string | null {
  const ids = api.ids();
  if (!ids.length) return null;
  const i = from ? ids.indexOf(from) : -1;
  return ids[(i + 1) % ids.length];
}

/** Paranoia: a title for `asker` alone to read. */
function openAsk(s: S, api: Api, asker: string | null | undefined) {
  api.clear("dare");
  s.phase = "ask";
  s.asker = asker && api.has(asker) ? asker : seatAfter(api, asker);
  s.named = null;
  s.seen = null;
  s.ballot += 1;
  s.votes = {};
  s.counts = null;
  s.winners = [];
  s.endsAt = api.now + ASK_MS;
  api.timer("ask", s.endsAt);
}

/** The title that is up now, chosen the way the table plays: a vote, or (paranoia) `asker` reading it alone. */
function openRound(s: S, api: Api, asker: string | null | undefined) {
  if (s.mode === "whisper") openAsk(s, api, asker);
  else openVote(s, api);
}

/** The night's end: the photograph, and the whole table's toast after it. */
function ceremony(s: S, api: Api) {
  s.phase = "ceremony";
  api.fx("win");
  const most = Math.max(0, ...Object.values(s.awards).map((l) => l.length));
  if (most) api.won(Object.keys(s.awards).filter((pid) => s.awards[pid].length === most));
  stampLater(s, api, TOAST_MS);
}

/** Paranoia: the next round (or the ceremony after the last), the one named asking. */
function nextRound(s: S, api: Api, asker: string | null | undefined) {
  if (s.round >= s.total) return ceremony(s, api);
  s.round += 1;
  draw(s, api);
  openRound(s, api, asker);
}

/**
 * The moment's stamp, `ms` from now, as a timer of the game's own: the game knows whether it has
 * landed, so the host can't move on under it (it used to be a delayed penalty the game couldn't see,
 * and a quick "next" put the last award's stamp on top of the next award's ballot).
 */
function stampLater(s: S, api: Api, ms: number) {
  s.stampAt = api.now + ms;
  s.stamped = false;
  api.timer("stamp", s.stampAt);
}

function stampNow(s: S, api: Api) {
  api.clear("stamp");
  // (a game saved before the stamp was the game's own has neither field: nothing to land)
  if (s.stamped !== false) return;
  s.stamped = true;
  if (s.phase === "reveal") {
    if (s.ours) s.told = true;
    api.clear("tell");
    // (nobody said a word: that is a no; or, with somebody at it, a yes)
    if (s.real === "asked") s.real = "no";
    if (s.real === "on") s.real = "done";
    if (s.real === "done") {
      s.proved ??= {};
      for (const w of s.winners) s.proved[w] = (s.proved[w] ?? 0) + 1;
      const rest = api.ids().filter((pid) => !s.winners.includes(pid));
      if (rest.length) api.penalty(rest, "sip", byPenalty(api, t("来真的了，全场陪一口", "They proved it: everyone else drinks"), t("来真的了，别人受罚", "They proved it: a penalty for everyone else")));
    } else {
      // (the table pointed at somebody else: the one it was written about drinks too)
      const about = aboutWhom(s, api);
      api.penalty(about && !s.winners.includes(about) ? [...s.winners, about] : s.winners, s.real === "no" ? "two" : "sip", s.title);
    }
  }
  // (paranoia: the sip buys the title; the stamp doesn't say it, the one who paid reads it on their phone)
  if (s.phase === "peek" && s.seen && s.named) api.penalty([s.named], "sip", byPenalty(api, t("偷偷问：喝一口看题", "Paranoia: a sip to see it"), t("偷偷问：受罚才能看题", "Paranoia: the penalty buys a look")));
  if (s.phase === "ceremony") api.penalty(api.ids(), "everyone", byPenalty(api, t("颁奖夜，全场干杯", "Awards night: everyone drinks"), t("颁奖夜，全场一起来", "Awards night: everyone joins in")));
}

/** The stamp is still on its way: the host's button waits for it (NetSuper), and so does the game. */
const stampPending = (s: S, api: Api) => s.stamped === false && api.now < s.stampAt;

/** Whoever opens the next envelope: the next seat after `from` whose phone is on (or just the next seat). */
function presenter(api: Api, from: string | null | undefined): string | null {
  const ids = api.ids();
  if (!ids.length) return null;
  const i = from ? ids.indexOf(from) : -1;
  const round = ids.map((_, k) => ids[(i + 1 + k) % ids.length]);
  return round.find((pid) => api.online(pid)) ?? round[0];
}

/** The votes are in: they are counted, and the winner goes in an envelope for one of the table to open. */
function seal(s: S, api: Api) {
  api.clear("vote");
  const counts: Record<string, number> = {};
  for (const target of Object.values(s.votes)) if (api.has(target)) counts[target] = (counts[target] ?? 0) + 1;
  const top = Math.max(0, ...Object.values(counts));
  if (top === 0) {
    // nobody voted: draw another title and keep going
    draw(s, api);
    openRound(s, api, s.asker);
    return;
  }
  s.counts = counts;
  s.winners = Object.keys(counts).filter((pid) => counts[pid] === top);
  s.opener = presenter(api, s.opener);
  s.phase = "open";
  s.endsAt = api.now + OPEN_MS;
  api.timer("open", s.endsAt);
}

/** The award is its winners', and what the vote said of everyone is added to the night. */
function give(s: S) {
  const counts = s.counts ?? {};
  for (const w of s.winners) (s.awards[w] ??= []).push({ ...s.title, n: counts[w] });
  s.nods ??= {};
  for (const [pid, n] of Object.entries(counts)) s.nods[pid] = (s.nods[pid] ?? 0) + n;
  s.hits ??= {};
  for (const [voter, target] of Object.entries(s.votes)) if (s.winners.includes(target)) s.hits[voter] = (s.hits[voter] ?? 0) + 1;
  const one = s.winners.length === 1 ? s.winners[0] : null;
  s.streak = one ? { id: one, n: s.streak?.id === one ? s.streak.n + 1 : 1 } : null;
}

/** The card is out: the winner has the award. */
function reveal(s: S, api: Api) {
  api.clear("open");
  give(s);
  s.phase = "reveal";
  s.real = !s.custom && !s.ours && proveOf(s.title) ? "asked" : "";
  api.fx("award", s.winners[0]);
  if (aboutWhom(s, api)) {
    // (first who it was about, then the stamp)
    api.timer("tell", api.now + TELL_MS);
    return stampLater(s, api, TELL_MS + STAMP_MS);
  }
  stampLater(s, api, s.real ? ASKED_MS : STAMP_MS);
}

/** AI 写你们的奖: everyone is told who the title was about, and has a moment to laugh before the stamp. */
function tell(s: S, api: Api) {
  if (s.phase !== "reveal" || s.told || s.stamped !== false || !aboutWhom(s, api)) return false;
  api.clear("tell");
  s.told = true;
  stampLater(s, api, STAMP_MS);
  return true;
}

function everyoneVoted(s: S, api: Api) {
  const ids = api.ids();
  return ids.length > 1 && ids.every((pid) => s.votes[pid] !== undefined);
}

export const superlatives: GameDef<S> = {
  id: "superlatives",
  min: 3,
  init(api) {
    // (the deck is dealt when the host starts, from the packs picked by then)
    return { phase: "setup", round: 1, total: ROUNDS, packs: defaultPacks(false, api.now), family: false, opener: null, mode: "vote", asker: null, named: null, seen: null, deck: [], title: TITLES[0], custom: false, ballot: 0, votes: {}, endsAt: 0, counts: null, winners: [], awards: {}, hits: {}, nods: {}, threw: {}, threwAt: {}, streak: null, stampAt: 0, stamped: true };
  },

  act(s, pid, g, api) {
    const host = api.isHost(pid);
    switch (g.x) {
      case "config": {
        // the host's setup: the packs in play (at least one), how many awards. In the middle of the night the packs,
        // the way to play and the voice can still change: at once if nobody has voted yet, else from the next award
        if (!host) {
          api.quiet();
          return;
        }
        if (s.phase !== "setup") {
          const voice = typeof g.quiet === "boolean" && g.quiet !== !!s.quiet;
          if (voice) s.quiet = !s.quiet;
          const { changed, fresh } = takePacks(s, g.packs, api);
          const other = isMode(g.mode) && g.mode !== (s.mode ?? "vote");
          if (other) s.mode = g.mode as SuperMode;
          if (!voice && !changed && !other) api.quiet();
          const swaps = (changed || other) && untouched(s);
          if (swaps) putBack(s);
          if (changed) {
            s.made = takeTurns(s.made);
            s.deck = dealt(s, api, fresh.length ? fresh : undefined);
          }
          if (swaps) {
            draw(s, api);
            openRound(s, api, s.asker ?? pid);
          }
          return;
        }
        if (typeof g.family === "boolean" && g.family !== !!s.family) {
          // (family mode has packs of its own to start with)
          s.family = g.family;
          s.packs = defaultPacks(g.family, api.now);
          // (what was written for a table without children isn't for this one)
          s.made = [];
        }
        takePacks(s, g.packs, api);
        if (typeof g.total === "number" && TOTALS.includes(g.total)) s.total = g.total;
        if (isMode(g.mode)) s.mode = g.mode;
        if (typeof g.quiet === "boolean") s.quiet = g.quiet;
        return;
      }
      case "start": {
        if (!host || s.phase !== "setup") {
          api.quiet();
          return;
        }
        s.had = [];
        if (Array.isArray(g.met)) s.met = [...new Set(g.met.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < TITLES.length))];
        s.deck = dealt(s, api);
        draw(s, api);
        openRound(s, api, pid);
        return;
      }
      case "made": {
        // AI 写你们的奖: titles about the people here, from the host's phone (worker/aiAwards.ts wrote them). They come next,
        // instead of what is left of the last ones; at once if nobody has voted on the title that is up
        const made = (Array.isArray(g.titles) ? g.titles.slice(0, AWARDS_AI.most) : []).flatMap((x: Partial<Made> | null) => {
          const zh = clean(x?.zh, AWARDS_AI.zh * 2), en = clean(x?.en, AWARDS_AI.en * 2);
          return zh && en ? [{ zh, en, about: typeof x?.about === "string" && api.has(x.about) ? x.about : null }] : [];
        });
        if (!host || !made.length) {
          api.quiet();
          return;
        }
        s.made = made;
        if (untouched(s)) {
          draw(s, api);
          openRound(s, api, s.asker ?? pid);
        }
        return;
      }
      case "tell": {
        // AI 写你们的奖: who was it about? (it is told by itself a little later)
        if (!host || !tell(s, api)) api.quiet();
        return;
      }
      case "name": {
        // paranoia: the asker names someone (not themselves) out loud; the title goes on that shelf
        const target = String(g.target ?? "");
        if (s.phase !== "ask" || pid !== s.asker || target === pid || !api.has(target)) return;
        api.clear("ask");
        s.named = target;
        (s.awards[target] ??= []).push({ ...s.title, by: pid });
        s.phase = "dare";
        s.endsAt = api.now + DARE_MS;
        api.timer("dare", s.endsAt);
        return;
      }
      case "peek": {
        // paranoia: the one named pays a sip to see the title, or passes
        if (s.phase !== "dare" || pid !== s.named) return;
        api.clear("dare");
        s.seen = !!g.yes;
        s.phase = "peek";
        if (s.seen) stampLater(s, api, PEEK_MS);
        return;
      }
      case "vote": {
        const target = String(g.target ?? "");
        // (players vote for players: someone just watching does neither, host or not)
        if (s.phase !== "vote" || target === pid || !api.has(target) || !api.has(pid)) return;
        // a vote cast on an older ballot (a phone that came back a moment ago and still showed the
        // last award, or a title the host had just swapped) is not a vote on this one
        if (g.ballot !== undefined && g.ballot !== s.ballot) {
          api.quiet();
          return;
        }
        s.votes[pid] = target;
        if (everyoneVoted(s, api)) seal(s, api);
        return;
      }
      case "reveal": {
        if (!host || s.phase !== "vote" || !Object.keys(s.votes).length) return;
        seal(s, api);
        return;
      }
      case "pull": {
        // the presenter's finger has the card this far out (0 to 1): every other screen follows it. Nothing
        // to keep: a dozen of these a second, and the card is out in a moment
        const p = Number(g.p);
        if (s.phase === "open" && pid === s.opener && Number.isFinite(p)) api.fx("pull", pid, [Math.round(Math.min(1, Math.max(0, p)) * 100)]);
        api.quiet();
        return;
      }
      case "open": {
        // the card is out of the envelope (or the host pulls it for a presenter who has put the phone down)
        if (s.phase !== "open" || (pid !== s.opener && !host)) return;
        reveal(s, api);
        return;
      }
      case "throw": {
        // the house throws something at the stage: a rose, a kiss, a hand, a tomato, a slipper. It flies on every
        // screen as an event; what was thrown is counted, and goes out with the next change
        const kind = Number(g.kind);
        const at = (s.threwAt ??= {});
        if (s.phase === "reveal" && api.has(pid) && !s.winners.includes(pid) && Number.isInteger(kind) && kind >= 0 && kind < THROWN && api.now - (at[pid] ?? 0) >= THROW_GAP) {
          at[pid] = api.now;
          s.threw ??= {};
          s.threw[pid] = (s.threw[pid] ?? 0) + 1;
          api.fx("throw", pid, [kind]);
        }
        api.quiet();
        return;
      }
      case "real": {
        // 来真的: the winner says whether they will, then the table whether they did (the host can say either for them)
        if (s.phase !== "reveal" || s.stamped !== false || (!host && !s.winners.includes(pid)) || typeof g.yes !== "boolean" || (s.real !== "asked" && s.real !== "on")) {
          api.quiet();
          return;
        }
        if (s.real === "asked" && g.yes) {
          s.real = "on";
          stampLater(s, api, AT_IT_MS);
          return;
        }
        s.real = g.yes ? "done" : "no";
        stampNow(s, api);
        return;
      }
      case "toast": {
        // the host calls the stamp (the winner's sip, the whole table's) before it comes by itself
        if (!host || (s.phase !== "reveal" && s.phase !== "ceremony") || s.stamped !== false) {
          api.quiet();
          return;
        }
        stampNow(s, api);
        return;
      }
      case "skip": {
        // (paranoia: the asker swaps their own title; the host can too)
        if (s.phase === "ask" ? !host && pid !== s.asker : !host || s.phase !== "vote") return;
        draw(s, api);
        if (s.phase === "ask") openAsk(s, api, s.asker);
        else openVote(s, api);
        return;
      }
      case "custom": {
        const text = clean(g.text, 30);
        if (!text || (s.phase === "ask" ? !host && pid !== s.asker : !host || s.phase !== "vote")) return;
        s.title = t(text, text);
        s.custom = true;
        s.ours = null;
        if (s.phase === "ask") openAsk(s, api, s.asker);
        else openVote(s, api);
        return;
      }
      case "next": {
        if (!host || (s.phase !== "reveal" && s.phase !== "peek")) return;
        if (stampPending(s, api)) {
          api.quiet();
          return;
        }
        // (the alarm running a touch late: the stamp lands before the next moment, not on it)
        stampNow(s, api);
        nextRound(s, api, s.named ?? s.asker ?? pid);
        return;
      }
      case "photo": {
        // 收场: the photograph now, before the last award, with what has been given so far. A title nobody has won
        // yet goes; one whose votes are in, still in its envelope, is given first
        const given = s.phase === "vote" || s.phase === "ask" ? s.round - 1 : s.round;
        if (!host || s.phase === "setup" || s.phase === "ceremony" || given < 1) {
          api.quiet();
          return;
        }
        for (const key of ["vote", "open", "tell", "stamp", "ask", "dare"]) api.clear(key);
        if (s.phase === "open") give(s);
        s.round = s.total = given;
        ceremony(s, api);
        return;
      }
      case "more": {
        // a few more rounds after the ceremony (`n` of them, other packs or another way to play if asked), keeping the trophies
        if (!host || s.phase !== "ceremony") return;
        if (stampPending(s, api)) {
          api.quiet();
          return;
        }
        stampNow(s, api);
        const { changed, fresh } = takePacks(s, g.packs, api);
        if (changed) {
          s.made = takeTurns(s.made);
          s.deck = dealt(s, api, fresh.length ? fresh : undefined);
        }
        if (isMode(g.mode)) s.mode = g.mode;
        s.total = s.round + (TOTALS.includes(g.n as number) ? (g.n as number) : ROUNDS);
        s.round += 1;
        draw(s, api);
        openRound(s, api, s.named ?? pid);
        return;
      }
    }
  },

  timer(s, key, _data, api) {
    if (key === "vote" && s.phase === "vote") seal(s, api);
    if (key === "open" && s.phase === "open") reveal(s, api);
    if (key === "tell") tell(s, api);
    if (key === "stamp") stampNow(s, api);
    // paranoia: an asker who sat on the title hands it to the next seat; one named who didn't answer passes
    if (key === "ask" && s.phase === "ask") openAsk(s, api, seatAfter(api, s.asker));
    if (key === "dare" && s.phase === "dare") {
      s.seen = false;
      s.phase = "peek";
    }
  },

  leave(s, pid, api) {
    delete s.votes[pid];
    // (what is up was written about them: now it is about nobody in particular)
    if (s.ours?.about === pid) s.ours = { about: null };
    for (const [voter, target] of Object.entries(s.votes)) if (target === pid) delete s.votes[voter];
    if (s.phase === "vote" && Object.keys(s.votes).length && everyoneVoted(s, api)) seal(s, api);
    // whoever was to prove it has gone home: nothing lands on them, and the host goes on
    if (s.phase === "reveal" && (s.real === "asked" || s.real === "on") && !s.winners.some((w) => w !== pid && api.has(w))) {
      s.real = "";
      stampNow(s, api);
    }
    // the presenter leaving hands the envelope to the next seat
    if (s.phase === "open" && pid === s.opener) s.opener = presenter(api, pid);
    // paranoia: the asker leaving hands the title on; the one named leaving passes on it
    if (s.phase === "ask" && pid === s.asker) openAsk(s, api, seatAfter(api, pid));
    if (s.phase === "dare" && pid === s.named) {
      api.clear("dare");
      s.seen = false;
      s.phase = "peek";
    }
  },

  view(s, pid): SuperView {
    // paranoia: the title is the asker's alone until the one named pays to see it (a big screen never does)
    const reads = pid === s.asker || (s.phase === "peek" && !!s.seen && pid === s.named);
    // (by where the round is, not by the mode: the host may have picked another for the next one)
    const hidden = (s.phase === "ask" || s.phase === "dare" || s.phase === "peek") && !reads;
    // the envelope: only whoever opens it is told what is on the card (it is printed there, coming up under their finger)
    const sealed = s.phase === "vote" || (s.phase === "open" && pid !== s.opener);
    const over = s.phase === "ceremony";
    return {
      id: "superlatives",
      phase: s.phase,
      round: s.round,
      total: s.total,
      packs: s.packs ?? [],
      mode: s.mode ?? "vote",
      asker: s.asker ?? null,
      named: s.named ?? null,
      seen: s.seen ?? null,
      title: hidden ? HIDDEN : s.title,
      custom: s.custom,
      ours: s.ours && !hidden ? (s.ours.about ? "one" : "all") : "",
      about: s.phase === "reveal" && s.told ? (s.ours?.about ?? null) : null,
      made: (s.made ?? []).filter(Boolean).length,
      ballot: s.ballot,
      endsAt: s.endsAt,
      stampAt: s.stamped === false ? s.stampAt : 0,
      voted: Object.keys(s.votes),
      myVote: s.votes[pid] ?? null,
      counts: sealed ? null : s.counts,
      winners: sealed ? [] : s.winners,
      opener: s.phase === "open" || s.phase === "reveal" ? (s.opener ?? null) : null,
      family: !!s.family,
      quiet: !!s.quiet,
      awards: s.awards,
      hits: s.hits ?? {},
      // (what the photograph's titles are worked out from: party/superlatives/last.ts)
      nods: over ? (s.nods ?? {}) : {},
      threw: over ? (s.threw ?? {}) : {},
      proved: over ? (s.proved ?? {}) : {},
      real: s.phase === "reveal" ? (s.real ?? "") : "",
      streak: s.phase === "reveal" ? (s.streak?.n ?? 0) : 0,
    };
  },
};
