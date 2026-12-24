import { glossesOf, otherTongue, PACKS, PUNCH_FINAL, PUNCH_NAMED, PUNCH_PROMPTS, PUNCH_SAFETY, seasonPack, stockGloss, withName } from "../../../data/punchline";
import type { T } from "../../../i18n";
import type { PenaltyKind, PunchMatch, PunchView } from "../../protocol";
import {
  askMs,
  bestLines,
  countWriters,
  END_BEATS,
  FINAL_RESULT_MS,
  FINAL_VOTE_MS,
  FINAL_VOTES,
  FINAL_WRITE_MS,
  finalPoints,
  forfeitBeats,
  headToHeadPoints,
  HOW,
  MAX_WRITERS,
  namedOf,
  nextWriters,
  presentMs,
  RESULT_BEATS,
  RESULT_MS,
  ROUNDS,
  SAY_LIMIT_MS,
  SAY_TITLE_MS,
  SCORES_MS,
  titlesOf,
  VOTE_MS,
  WRITE_MS,
  type How,
  type Played,
} from "../../punchline";
import { byPenalty, clean, intIn, range, t, type Api, type GameDef } from "../api";

/**
 * Punchline (a Quiplash-style game), staged as a show. Rounds 1 and 2: every prompt goes to two
 * writers, every writer gets two prompts, and about one in three is about somebody else at the
 * table. Each matchup is presented (prompt, then the two answers), everyone else votes (the
 * audience too), then the votes, the names and the points are revealed. The last round: one
 * prompt, everyone answers, everyone picks up to three. Up to eight people write; anyone else at
 * the table is the audience, and writes first when the table plays again. Losing a head-to-head
 * costs a sip (two if it was a clean sweep); last place drinks a full glass at the end.
 *
 * The host may change how the table plays it until the first prompt has been played (`choose`):
 * what the prompts are about, two rounds or three, or 开口说: nobody writes, the two whose prompt
 * it is have the stage in turn and say theirs out loud, and the votes come in on the phones.
 */

type Match = {
  prompt: T;
  authors: string[];
  answers: string[];
  safety: boolean[];
  /** display order: order[slot] is the author index shown in that slot */
  order: number[];
  /** voter -> the slots they picked (one in a head-to-head, up to three in the final) */
  votes: Record<string, number[]>;
  counts: number[];
  points: number[];
  /** author index of a clean sweep */
  sweep: number | null;
  forfeit: boolean;
  done: boolean;
  /** 开口说: how many have had the stage before the one on it now */
  turn?: number;
};

type S = {
  phase: PunchView["phase"];
  round: number;
  rounds: number;
  /** who writes this game, in seat order */
  players: string[];
  /** games each player has written at this table, this one included (missing in a game saved before it was counted) */
  written?: Record<string, number>;
  matches: Match[];
  cur: number;
  phaseAt: number;
  endsAt: number;
  /** counts every change of phase: a host's tap names the step it was made on */
  step: number;
  scores: Record<string, number>;
  /** scores when this round started: the board races from these */
  before: Record<string, number>;
  /** the piles (prompts, prompts about someone here, final prompts, stock answers) last across 再来一局 */
  deck: number[];
  namedDeck?: number[];
  finalDeck: number[];
  safetyDeck: number[];
  /** each pile's latest cards, newest last (missing in a game saved before piles remembered them) */
  latest?: Partial<Record<Pile, number[]>>;
  /** who a prompt has been about, latest last: it goes round before anyone comes up again */
  about?: string[];
  /** every prompt as it was played, for the ending */
  log?: Played[];
  /** what this game's answers say in the other language, by their words */
  gloss?: Record<string, string>;
  /** whose phone brings that: a member's, who may ask the site's AI (docs/membership.md). Without one no answer has it, the stock ones neither: that would give them away */
  glosser?: string | null;
  /** a stamp that waits for the show to get to it, `after` ms into this phase (missing in a game saved before 2.0) */
  owed?: { who: string[]; kind: PenaltyKind; note: T; after: number } | null;
  winners: string[] | null;
  last: string[] | null;
  /** the host's choices; they last across 再来一局 (missing in a game saved before there were any) */
  how?: How;
};

type Pile = "deck" | "namedDeck" | "finalDeck" | "safetyDeck";

/** A pile remembers two whole games' head-to-heads at a full table: the last game and this one so far. */
const REMEMBER = 2 * MAX_WRITERS * (ROUNDS - 1);

const isFinal = (s: S) => s.round >= s.rounds;
const howOf = (s: S): How => s.how ?? HOW;
/** Whether the answers have the other language under them: the table wants it, and has somebody whose phone brings it. */
const glossed = (s: S) => !!s.glosser && howOf(s).gloss !== false && !howOf(s).say;
/** Nothing has been played yet: the host may still change how, and everybody starts over. */
const early = (s: S) => s.round === 1 && s.phase !== "end" && !s.log?.length;
const writersHere = (s: S, api: Api) => s.players.filter((pid) => api.has(pid));

/**
 * Deal `n` cards from one of the game's piles, from its end. When the pile runs short, its next
 * pass goes under what's left: a shuffle of every other card, with the ones dealt lately at the
 * bottom. So nothing comes twice in a game, and a table that plays again doesn't get the prompts
 * it just had.
 */
function deal(s: S, pile: Pile, size: number, n: number, api: Api): number[] {
  const deck = (s[pile] ??= []);
  const latest = ((s.latest ??= {})[pile] ??= []);
  // a pile saved before its content changed may still hold cards that are gone
  for (let i = deck.length - 1; i >= 0; i--) if (deck[i] >= size) deck.splice(i, 1);
  const keep = Math.min(REMEMBER, Math.floor(size / 2));
  while (deck.length < n && size > 0) {
    const left = new Set(deck);
    const lately = latest.filter((c) => c < size && !left.has(c));
    const rest = range(size).filter((c) => !left.has(c) && !lately.includes(c));
    const pass = [...api.shuffle(lately), ...api.shuffle(rest)];
    // a pile smaller than one deal: repeats can't be helped
    if (!pass.length) pass.push(...api.shuffle(range(size)));
    deck.unshift(...pass);
  }
  const out = range(Math.min(n, deck.length)).map(() => deck.pop()!);
  latest.push(...out);
  latest.splice(0, Math.max(0, latest.length - keep));
  return out;
}

/** The next card of those that fit (the packs the table picked). Once they have all been, they go round again, the latest last. */
function dealFitting(s: S, pile: Pile, size: number, fits: (card: number) => boolean, api: Api): number {
  const deck = (s[pile] ??= []);
  const latest = ((s.latest ??= {})[pile] ??= []);
  const next = () => {
    for (let i = deck.length - 1; i >= 0; i--) if (deck[i] < size && fits(deck[i])) return i;
    return -1;
  };
  if (next() < 0) {
    const lately = latest.filter((c) => c < size && fits(c));
    deck.push(...api.shuffle(lately), ...api.shuffle(range(size).filter((c) => fits(c) && !lately.includes(c))));
  }
  const [card] = deck.splice(next(), 1);
  latest.push(card);
  latest.splice(0, Math.max(0, latest.length - REMEMBER));
  return card;
}

function setPhase(s: S, phase: S["phase"], ms: number, timer: string, api: Api) {
  s.step = (s.step ?? 0) + 1;
  s.phase = phase;
  s.phaseAt = api.now;
  s.endsAt = api.now + ms;
  api.timer(timer, s.endsAt);
}

/** The stamp comes once the show has said why. */
function owe(s: S, who: string[], kind: PenaltyKind, note: T, after: number, api: Api) {
  s.owed = { who, kind, note, after };
  api.timer("stamp", api.now + after);
}

function pay(s: S, api: Api) {
  const o = s.owed;
  s.owed = null;
  api.clear("stamp");
  if (o) api.penalty(o.who, o.kind, o.note);
}

/**
 * The host moves on before the loser's stamp: the rest of the reveal is up at once, the stamp with it,
 * and the show goes on by itself a moment later. (It used to land on top of the next prompt.)
 */
function hurry(s: S, api: Api) {
  const ms = s.endsAt - s.phaseAt;
  const from = api.now - (s.owed?.after ?? 0);
  pay(s, api);
  setPhase(s, "result", from + ms - api.now, "next", api);
  s.phaseAt = from;
}

function startRound(s: S, api: Api) {
  const writers = api.shuffle(writersHere(s, api));
  const { say, packs, named } = howOf(s);
  s.cur = 0;
  s.before = { ...s.scores };
  if (!isFinal(s)) {
    const n = writers.length;
    // about one prompt in three is about somebody at the table who isn't writing it
    const about = new Set(named ? api.shuffle(range(n)).slice(0, namedOf(n)) : []);
    const from = (picked: readonly string[]) => dealFitting(s, "deck", PUNCH_PROMPTS.length, (c) => picked.includes(PUNCH_PROMPTS[c].in), api);
    // (at Christmas, or over the Lunar New Year, one of the round's is about that, while there are any left)
    const season = packs.length ? null : seasonPack(api.now);
    const festive = season && s.deck?.some((c) => PUNCH_PROMPTS[c]?.in === season) ? api.shuffle(range(n).filter((k) => !about.has(k)))[0] : -1;
    const prompt = (k: number) => (packs.length ? from(packs) : k === festive ? from([season!]) : deal(s, "deck", PUNCH_PROMPTS.length, 1, api)[0]);
    s.matches = range(n).map((k) => {
      const pair = [writers[k], writers[(k + 1) % n]];
      const who = about.has(k) ? subject(s, pair, api) : "";
      const { zh, en } = who ? withName(PUNCH_NAMED[deal(s, "namedDeck", PUNCH_NAMED.length, 1, api)[0]], who) : PUNCH_PROMPTS[prompt(k)];
      return blankMatch({ zh, en }, pair, api);
    });
    setPhase(s, "write", say ? SAY_TITLE_MS : WRITE_MS, "write", api);
  } else {
    s.matches = [blankMatch(PUNCH_FINAL[deal(s, "finalDeck", PUNCH_FINAL.length, 1, api)[0]], writers, api)];
    setPhase(s, "write", say ? SAY_TITLE_MS : FINAL_WRITE_MS, "write", api);
  }
}

/** Who a prompt is about: someone here who isn't writing it, whoever hasn't come up for the longest. Their name, or "". */
function subject(s: S, pair: string[], api: Api): string {
  const lately = (s.about ??= []);
  const here = api.shuffle(api.ids().filter((pid) => !pair.includes(pid) && api.name?.(pid)));
  here.sort((a, b) => lately.indexOf(a) - lately.indexOf(b));
  const [pid] = here;
  if (!pid) return "";
  s.about = [...lately.filter((p) => p !== pid), pid];
  return api.name?.(pid) ?? "";
}

function blankMatch(prompt: T, authors: string[], api: Api): Match {
  return {
    prompt,
    authors,
    answers: authors.map(() => ""),
    safety: authors.map(() => false),
    order: api.shuffle(range(authors.length)),
    votes: {},
    counts: authors.map(() => 0),
    points: authors.map(() => 0),
    sweep: null,
    forfeit: false,
    done: false,
  };
}

function allWritten(s: S, api: Api) {
  return s.matches.every((m) => m.answers.every((a, i) => a || !api.has(m.authors[i])));
}

/** Who may vote on this matchup: everyone at the table but its writers (the final: everyone). */
function voters(s: S, m: Match, api: Api) {
  return api.ids().filter((pid) => isFinal(s) || !m.authors.includes(pid));
}

/** The slots a voter may pick: answered, and not their own. */
function choices(m: Match, pid: string) {
  return m.order.map((ai, slot) => ({ ai, slot })).filter(({ ai }) => m.answers[ai] && m.authors[ai] !== pid);
}

const allowance = (s: S, m: Match, pid: string) => (isFinal(s) ? Math.min(FINAL_VOTES, choices(m, pid).length) : 1);

/** Present matchup `i` (or the next one worth presenting), or end the round. */
function present(s: S, i: number, api: Api) {
  api.clear("write");
  api.clear("next");
  const { say } = howOf(s);
  while (i < s.matches.length) {
    const m = s.matches[i];
    // (开口说: nothing was written. What goes up there is who is to say it)
    if (say) m.answers = m.authors.map((pid) => (api.has(pid) ? api.name?.(pid) || "?" : ""));
    const filled = m.answers.filter(Boolean).length;
    if (filled === 0) {
      m.done = true;
      i++;
      continue;
    }
    if (!isFinal(s) && filled === 1) {
      // one of the two left it blank: the other takes it without a vote
      s.cur = i;
      settle(s, api, true);
      return;
    }
    break;
  }
  if (i >= s.matches.length) return endRound(s, api);
  s.cur = i;
  const m = s.matches[i];
  if (say) return nextUp(s, api);
  setPhase(s, "present", presentMs(m.prompt, m.order.map((ai) => m.answers[ai]), isFinal(s)), "present", api);
}

/** 开口说: whoever is next has the stage. After the last one, the vote. */
function nextUp(s: S, api: Api) {
  const m = s.matches[s.cur];
  let turn = (m.turn ?? -1) + 1;
  while (turn < m.order.length && !api.has(m.authors[m.order[turn]])) turn += 1;
  m.turn = turn;
  if (turn >= m.order.length) return openVote(s, api);
  setPhase(s, "present", (turn ? 0 : askMs(m.prompt)) + SAY_LIMIT_MS, "present", api);
}

/** 开口说: who has the stage right now, as an author of this prompt (-1: nobody). */
function onStage(s: S) {
  const m = s.matches[s.cur];
  return s.phase === "present" && m?.turn !== undefined ? (m.order[m.turn] ?? -1) : -1;
}

function openVote(s: S, api: Api) {
  api.clear("present");
  setPhase(s, "vote", isFinal(s) ? FINAL_VOTE_MS : VOTE_MS, "vote", api);
}

function settle(s: S, api: Api, forfeit = false) {
  api.clear("vote");
  api.clear("present");
  const m = s.matches[s.cur];
  const counts = m.authors.map(() => 0);
  for (const slots of Object.values(m.votes)) for (const slot of slots) counts[m.order[slot]] += 1;
  m.counts = counts;
  m.forfeit = forfeit;
  let ms = isFinal(s) ? FINAL_RESULT_MS : RESULT_MS;
  if (isFinal(s)) {
    m.points = finalPoints(counts, m.safety);
  } else if (forfeit) {
    const winner = m.answers.findIndex(Boolean);
    m.points = m.authors.map((_, i) => (i === winner ? (m.safety[i] ? 250 : 500) * s.round : 0));
    const blank = 1 - winner;
    const beats = forfeitBeats(m.prompt, m.answers[winner]);
    ms = beats.end;
    if (api.has(m.authors[blank])) owe(s, [m.authors[blank]], "two", t("神回复：交了白卷", "Punchline: left it blank"), beats.stamp, api);
  } else {
    const r = headToHeadPoints(counts, s.round, m.safety);
    m.points = r.points;
    m.sweep = r.sweep >= 0 ? r.sweep : null;
    if (r.winner >= 0) {
      const loser = 1 - r.winner;
      if (api.has(m.authors[loser]))
        owe(
          s,
          [m.authors[loser]],
          r.sweep >= 0 ? "two" : "sip",
          r.sweep >= 0 ? t("神回复：一票都没有", "Punchline: not a single vote") : byPenalty(api, t("神回复：票少的喝", "Punchline: fewer votes drinks"), t("神回复：票少的受罚", "Punchline: fewer votes takes the penalty")),
          RESULT_BEATS.stamp,
          api,
        );
    }
  }
  m.authors.forEach((pid, i) => {
    s.scores[pid] = (s.scores[pid] ?? 0) + m.points[i];
  });
  m.done = true;
  (s.log ??= []).push({ round: s.round, final: isFinal(s), prompt: m.prompt, authors: m.authors, answers: m.answers, safety: m.safety, counts, voters: voters(s, m, api).length, forfeit, ...(howOf(s).say ? { said: true } : {}) });
  setPhase(s, "result", ms, "next", api);
}

function endRound(s: S, api: Api) {
  api.clear("next");
  if (isFinal(s)) {
    s.step = (s.step ?? 0) + 1;
    s.phase = "end";
    s.phaseAt = api.now;
    s.endsAt = 0;
    const ids = writersHere(s, api);
    const vals = ids.map((pid) => s.scores[pid] ?? 0);
    const hi = Math.max(...vals);
    const lo = Math.min(...vals);
    s.winners = ids.filter((pid) => (s.scores[pid] ?? 0) === hi);
    if (hi > 0) api.won(s.winners);
    s.last = lo < hi ? ids.filter((pid) => (s.scores[pid] ?? 0) === lo) : [];
    if (s.last.length) owe(s, s.last, "full", t("神回复：最后一名", "Punchline: last place"), END_BEATS.stamp, api);
    return;
  }
  setPhase(s, "scores", SCORES_MS, "next", api);
}

function advance(s: S, api: Api) {
  if (s.owed) pay(s, api);
  if (s.phase === "result") present(s, s.cur + 1, api);
  else if (s.phase === "scores") {
    s.round += 1;
    startRound(s, api);
  }
}

function checkVotes(s: S, api: Api) {
  if (s.phase !== "vote") return;
  const m = s.matches[s.cur];
  const v = voters(s, m, api);
  if (v.length && v.every((pid) => (m.votes[pid]?.length ?? 0) >= allowance(s, m, pid))) settle(s, api);
}

/**
 * A new game; 再来一局 passes the one that just ended, and the new game deals on from its piles. `over`:
 * the same game started over with other choices, so the same people write it.
 */
function newGame(api: Api, prev?: S, over = false): S {
  // past eight at the table, whoever only watched the last game writes this one
  const written = prev ? (prev.written ?? countWriters({}, prev.players)) : {};
  const players = over && prev && api.ids().length > MAX_WRITERS ? writersHere(prev, api) : nextWriters(api.ids(), prev?.players ?? null, written);
  const how = prev ? howOf(prev) : HOW;
  const s: S = {
    phase: "write",
    round: 1,
    rounds: how.rounds,
    how,
    players,
    written: over ? written : countWriters(written, players),
    matches: [],
    cur: 0,
    phaseAt: api.now,
    endsAt: 0,
    step: 0,
    scores: Object.fromEntries(players.map((pid) => [pid, 0])),
    before: {},
    deck: prev?.deck ?? api.shuffle(range(PUNCH_PROMPTS.length)),
    namedDeck: prev?.namedDeck ?? api.shuffle(range(PUNCH_NAMED.length)),
    finalDeck: prev?.finalDeck ?? api.shuffle(range(PUNCH_FINAL.length)),
    safetyDeck: prev?.safetyDeck ?? api.shuffle(range(PUNCH_SAFETY.length)),
    latest: prev?.latest ?? {},
    about: prev?.about ?? [],
    log: [],
    gloss: {},
    glosser: prev?.glosser ?? null,
    owed: null,
    winners: null,
    last: null,
  };
  startRound(s, api);
  return s;
}

export const punchline: GameDef<S> = {
  id: "punchline",
  min: 3,
  init(api) {
    return newGame(api);
  },

  act(s, pid, g, api) {
    const host = api.isHost(pid);
    switch (g.x) {
      case "answer": {
        if (s.phase !== "write" || howOf(s).say) return;
        const m = s.matches[Number(g.k)];
        if (!m) return;
        const idx = m.authors.indexOf(pid);
        if (idx < 0) return;
        let text = clean(g.text, 80);
        const safety = g.safety === true;
        if (safety) {
          // a stock answer, worth half: the one they picked from the three their phone threw, or (an
          // older phone just asks for one) the next in the pile
          const quip = PUNCH_SAFETY[intIn(g.idea ?? NaN, 0, PUNCH_SAFETY.length - 1) ?? deal(s, "safetyDeck", PUNCH_SAFETY.length, 1, api)[0]];
          text = g.lang === "en" ? quip.en : quip.zh;
        }
        if (!text) return;
        m.answers[idx] = text;
        m.safety[idx] = safety;
        if (allWritten(s, api)) present(s, 0, api);
        return;
      }
      case "vote": {
        if (s.phase !== "vote") return;
        const m = s.matches[s.cur];
        const slot = Number(g.slot);
        if (!Number.isInteger(slot) || !voters(s, m, api).includes(pid)) return;
        if (!choices(m, pid).some((c) => c.slot === slot)) return;
        if (!isFinal(s)) m.votes[pid] = [slot];
        else {
          // the last round: tap to add a pick, tap again to take it back, up to three
          const mine = m.votes[pid] ?? [];
          if (mine.includes(slot)) m.votes[pid] = mine.filter((x) => x !== slot);
          else if (mine.length < allowance(s, m, pid)) m.votes[pid] = [...mine, slot];
          else return;
        }
        checkVotes(s, api);
        return;
      }
      case "next": {
        // the host keeps the show moving; a tap names the moment it was made for, so a double
        // tap (or one that crosses the automatic step) can't skip a whole phase
        if (!host) return;
        if (g.step !== undefined && Number(g.step) !== s.step) return;
        if (s.phase === "write") present(s, 0, api);
        else if (s.phase === "present") (onStage(s) >= 0 ? nextUp : openVote)(s, api);
        else if (s.phase === "vote") settle(s, api);
        else if (s.phase === "result" && s.owed) hurry(s, api);
        else advance(s, api);
        return;
      }
      case "said": {
        // 开口说: whoever has the stage says when they're done (so can the host, with "next")
        const i = onStage(s);
        if (i < 0 || s.matches[s.cur].authors[i] !== pid) return;
        if (g.step !== undefined && Number(g.step) !== s.step) return;
        nextUp(s, api);
        return;
      }
      case "line": {
        // ...and when nothing comes to mind, the die's line to read out, for half the points
        const i = onStage(s);
        const idea = intIn(g.idea ?? NaN, 0, PUNCH_SAFETY.length - 1);
        const m = s.matches[s.cur];
        if (i < 0 || idea === null || m.authors[i] !== pid || m.safety[i]) return;
        m.answers[i] = g.lang === "en" ? PUNCH_SAFETY[idea].en : PUNCH_SAFETY[idea].zh;
        m.safety[i] = true;
        return;
      }
      case "gloss": {
        // what the answers on the stage say in the other language: from a member's phone, which had the site's
        // AI put them into it (party/punchline/gloss.ts). It says first that it is here for that (no lines yet);
        // then only for what everyone can read already, and the first one counts
        let any = false;
        if (s.glosser !== pid && (!s.glosser || !api.has(s.glosser) || !api.online(s.glosser))) {
          s.glosser = pid;
          any = true;
        }
        const m = s.matches[s.cur];
        const up = m && ["present", "vote", "result"].includes(s.phase);
        if (s.glosser !== pid || !up || howOf(s).say || howOf(s).gloss === false || !Array.isArray(g.lines)) return any ? undefined : api.quiet();
        for (const it of (g.lines as unknown[]).slice(0, MAX_WRITERS)) {
          const { text, gloss } = (it ?? {}) as { text?: unknown; gloss?: unknown };
          const line = typeof gloss === "string" ? clean(gloss.replace(/\s+/g, " "), 200) : "";
          if (typeof text !== "string" || !line || line === text || !m.answers.includes(text) || !otherTongue(text) || s.gloss?.[text] || stockGloss(text)) continue;
          (s.gloss ??= {})[text] = line;
          any = true;
        }
        if (!any) api.quiet();
        return;
      }
      case "choose": {
        // how this table plays it: the host's, and everybody starts over with it
        if (!host || !early(s)) return;
        const how: How = {
          say: g.say === true,
          packs: PACKS.map((p) => p.id).filter((id) => Array.isArray(g.packs) && g.packs.includes(id)),
          named: g.named !== false,
          rounds: g.rounds === 2 ? 2 : 3,
          gloss: g.gloss !== false,
        };
        const same = { ...howOf(s), gloss: how.gloss };
        if (JSON.stringify(how) === JSON.stringify(same)) {
          // (the line under the answers is nothing to start over for)
          s.how = how;
          return;
        }
        for (const timer of ["write", "present", "vote", "next"]) api.clear(timer);
        Object.assign(s, newGame(api, { ...s, how }, true));
        return;
      }
      case "again": {
        if (!host || s.phase !== "end") return;
        if (g.step !== undefined && Number(g.step) !== s.step) return;
        if (s.owed) pay(s, api);
        Object.assign(s, newGame(api, s));
        return;
      }
    }
  },

  timer(s, key, _data, api) {
    if (key === "stamp") pay(s, api);
    else if (key === "write" && s.phase === "write") present(s, 0, api);
    else if (key === "present" && s.phase === "present") (onStage(s) >= 0 ? nextUp : openVote)(s, api);
    else if (key === "vote" && s.phase === "vote") settle(s, api);
    else if (key === "next" && (s.phase === "result" || s.phase === "scores")) advance(s, api);
  },

  leave(s, pid, api) {
    if (s.glosser === pid) s.glosser = null;
    const i = onStage(s);
    if (s.phase === "write" && !howOf(s).say && allWritten(s, api)) present(s, 0, api);
    else if (i >= 0 && !api.has(s.matches[s.cur].authors[i])) nextUp(s, api);
    else checkVotes(s, api);
  },

  view(s, pid, api): PunchView {
    const ids = api.ids();
    const { say } = howOf(s);
    const writing =
      s.phase === "write" && !say ? s.players.filter((p) => api.has(p) && s.matches.some((m) => m.authors.includes(p) && !m.answers[m.authors.indexOf(p)])) : [];
    let match: PunchMatch | null = null;
    const m = s.matches[s.cur];
    if (m && (s.phase === "present" || s.phase === "vote" || s.phase === "result")) {
      const shown = s.phase === "result";
      const mineAuthor = m.authors.indexOf(pid);
      const v = voters(s, m, api);
      const lines = glossed(s) ? glossesOf(m.answers, s.gloss) : [];
      match = {
        k: s.cur,
        n: s.cur + 1,
        of: s.matches.length,
        final: isFinal(s),
        prompt: m.prompt,
        answers: m.order.map((ai, slot) => {
          const who = shown ? Object.entries(m.votes).filter(([, slots]) => slots.includes(slot)).map(([voter]) => voter) : null;
          const gloss = lines[ai];
          return {
            text: m.answers[ai],
            ...(gloss ? { gloss } : {}),
            by: shown || m.turn !== undefined ? m.authors[ai] : null,
            votes: shown ? m.counts[ai] : null,
            voters: who,
            points: shown ? m.points[ai] : null,
            safety: shown || m.turn !== undefined ? m.safety[ai] : null,
          };
        }),
        canVote: s.phase === "vote" && v.includes(pid) && allowance(s, m, pid) > 0,
        maxVotes: v.includes(pid) ? allowance(s, m, pid) : 0,
        myVotes: m.votes[pid] ?? [],
        mine: mineAuthor >= 0 ? m.order.indexOf(mineAuthor) : null,
        voted: Object.keys(m.votes).filter((p) => (m.votes[p]?.length ?? 0) > 0),
        voters: v.length,
        sweep: shown && m.sweep !== null ? m.order.indexOf(m.sweep) : null,
        forfeit: shown && m.forfeit,
        ...(m.turn !== undefined ? { turn: s.phase === "present" ? m.turn : m.order.length } : {}),
      };
    }
    return {
      id: "punchline",
      phase: s.phase,
      round: s.round,
      rounds: s.rounds,
      phaseAt: s.phaseAt,
      endsAt: s.endsAt,
      step: s.step ?? 0,
      players: s.players.filter((p) => api.has(p)),
      audience: ids.filter((p) => !s.players.includes(p)),
      mine:
        s.phase === "write" && !say
          ? s.matches.flatMap((mm, k) => {
              const i = mm.authors.indexOf(pid);
              return i >= 0 ? [{ k, prompt: mm.prompt, done: !!mm.answers[i], text: mm.answers[i], safety: mm.safety[i] }] : [];
            })
          : [],
      writing,
      match,
      scores: s.scores,
      before: s.before,
      winners: s.winners,
      last: s.last,
      how: howOf(s),
      glosser: s.glosser ?? null,
      // (the night looked back on: only lines whose writer is still here to take a bow)
      ...(s.phase === "end" && s.log ? { best: bestLines(s.log.map((x) => ({ ...x, answers: x.answers.map((a, i) => (api.has(x.authors[i]) ? a : "")), counts: x.counts.map((c, i) => (api.has(x.authors[i]) ? c : 0)) }))).map((l) => ({ ...l, ...(glossed(s) && l.text ? { gloss: s.gloss?.[l.text] ?? stockGloss(l.text) } : {}) })), titles: titlesOf(s.log, writersHere(s, api), s.scores) } : {}),
    };
  },
};
