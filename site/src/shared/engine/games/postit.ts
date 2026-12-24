import { guessMatches, HEADS_DECKS, NOTES, wordsOf } from "../../../data/postit";
import { QUESTION } from "../../../data/postitQuestions";
import type { T } from "../../../i18n";
import type { PostitClue, PostitReply, PostitView } from "../../protocol";
import { clean, range, t, type Api, type GameDef } from "../api";

/**
 * Sticky Note (Who Am I?). Everyone writes the note for the player after them, in their own hand,
 * typed, or from the deck. Every phone shows everyone's forehead except your own. On your turn, ask a
 * yes-or-no question (out loud, picked from the cards, or typed), the table answers on their phones,
 * then guess or pass. A guess said out loud is for the table to say right or wrong; a typed one is
 * matched here. A wrong guess costs a sip; whoever is last to work it out drinks the glass.
 *
 * What the table answered is kept beside each player's name, question by question. When the table says
 * no, the turn moves on by itself after a few seconds, unless they ask again or guess.
 *
 * Everyone gets the same number of turns: when one player is left and the others have had one go
 * more, that player has a last chance before the glass. The first to ask moves on a seat each game.
 * Someone who sits down mid-game is dealt a note from the deck and plays from there.
 *
 * The host can have the notes nobody writes come from one of the one-phone decks (日本, 有点辣...)
 * instead of the mixed bag of people, animals and things.
 */

/** `ink`: drawn with a finger instead of typed (party/postit/scribble.ts packs the strokes); `note` then only says so */
type Written = { note: T; alias: string[]; by: string; ink?: string };

type S = {
  phase: "write" | "play" | "end";
  endsAt: number;
  order: string[];
  /** note for each player, written by the one before them */
  notes: Record<string, Written | null>;
  turn: string;
  asking: string | null;
  replies: Record<string, PostitReply>;
  guess: PostitView["guess"];
  solved: string[];
  tries: Record<string, number>;
  deck: number[];
  /** turns each player has had (a guess or a pass ends one). Not kept by games begun before 2026-11: read with turnsOf */
  turns?: Record<string, number>;
  /** the one left, on their last chance */
  final?: string | null;
  /** games played at this table before this one: who asks first moves on a seat each game */
  round?: number;
  /** at the end: who drinks the glass (null: nobody). Not kept by games that ended before 2026-11 */
  last?: string | null;
  /** the one-phone deck the notes nobody writes come from (HEADS_DECKS' id); none: NOTES, the mixed bag */
  pick?: string;
  /** what is left of that deck this game, shuffled (`deck` above is the mixed bag's) */
  pile?: { id: string; left: number[] };
  /** the host's phone is in family mode: the deck leaves its grown-up words out */
  family?: boolean;
  // (none of these are kept by games begun before 2026-12-23)
  /** the question on the table, when it came off a card: its id, and both languages */
  askingId?: string | null;
  /** asked out loud: `asking` only says so */
  spoken?: boolean;
  /** what each player has found out so far */
  clues?: Record<string, PostitClue[]>;
  /** whoever is up has said their guess out loud, and the others are saying whether it was right */
  claim?: NonNullable<PostitView["claim"]> | null;
  /** the table said no: when the turn moves on by itself */
  moveAt?: number | null;
};

const WRITE_MS = 75_000;
/** the table has said no: this long to guess after all, or ask again */
const MOVE_MS = 8_000;
/** the longest drawing kept (a few characters written with a finger come to about 600) */
const INK_MAX = 3_200;
/** what a drawn note says where drawings can't be shown (a phone on the page as it was before 2026-12-23) */
const DRAWN = t("（手写的）", "(handwritten)");
const ALOUD = t("（大声问的）", "(asked out loud)");

function writerFor(s: S, target: string) {
  const i = s.order.indexOf(target);
  return s.order[(i - 1 + s.order.length) % s.order.length];
}
function targetOf(s: S, writer: string) {
  const i = s.order.indexOf(writer);
  return i < 0 ? null : s.order[(i + 1) % s.order.length];
}

/** The other names a deck word goes by, where the mixed bag knows it (孙悟空: 美猴王, monkey king...). */
const ALIASES = new Map(NOTES.map((n) => [n.t.zh, n.alias ?? []]));

/** A note nobody wrote: from the deck the host picked, or the mixed bag. No note comes up twice before its deck has been through. */
function fromDeck(s: S, api: Api, by: string): Written {
  const picked = s.pick ? HEADS_DECKS.find((d) => d.id === s.pick) : undefined;
  if (picked) {
    const fits = new Set(wordsOf(picked, !!s.family));
    const all = range(picked.words.length).filter((i) => fits.has(picked.words[i]));
    let left = s.pile?.id === picked.id ? s.pile.left.filter((i) => fits.has(picked.words[i])) : [];
    if (!left.length) left = api.shuffle(all);
    const word = picked.words[left.pop()!];
    s.pile = { id: picked.id, left };
    return { note: word, alias: ALIASES.get(word.zh) ?? [], by };
  }
  if (!s.deck.length) s.deck = api.shuffle(range(NOTES.length));
  const note = NOTES[s.deck.pop()!];
  return { note: note.t, alias: note.alias ?? [], by };
}

const unsolved = (s: S) => s.order.filter((pid) => !s.solved.includes(pid));
const turnsOf = (s: S, pid: string) => s.turns?.[pid] ?? 0;
/** A turn is over (a guess or a pass). */
function took(s: S, pid: string) {
  s.turns = { ...s.turns, [pid]: turnsOf(s, pid) + 1 };
}

/** The others at the table with their app open: whoever answers, and whoever says a guess was right. */
const others = (s: S, api: Api, pid: string) => s.order.filter((p) => p !== pid && api.online(p));
const tally = (replies: Record<string, PostitReply>) => {
  const n = { yes: 0, no: 0, maybe: 0 };
  for (const r of Object.values(replies)) n[r]++;
  return n;
};

/** The question on the table is done with: what the table said goes with the rest of what they know. */
function keepClue(s: S, api: Api) {
  const n = tally(s.replies);
  if (s.asking && n.yes + n.no + n.maybe) {
    const card = s.askingId ? QUESTION.get(s.askingId) : undefined;
    const clue: PostitClue = { ...(card ? { id: card.id, q: card.t } : s.spoken ? { q: null } : { q: t(s.asking, s.asking) }), ...n };
    s.clues = { ...s.clues, [s.turn]: [...(s.clues?.[s.turn] ?? []), clue].slice(-30) };
  }
  s.asking = null;
  s.askingId = null;
  s.spoken = false;
  s.replies = {};
  stay(s, api);
}

/** The turn isn't about to move on by itself (any more). */
function stay(s: S, api: Api) {
  if (!s.moveAt) return;
  s.moveAt = null;
  api.clear("move");
}

/**
 * Most of the others have answered, and most of those said no: a few seconds, and it is the next one's
 * turn. (Not everyone: at a long table somebody is always looking the other way. An answer that turns
 * it round in time keeps the turn where it is.)
 */
function weigh(s: S, api: Api) {
  const n = tally(s.replies);
  const all = others(s, api, s.turn);
  const enough = all.filter((p) => s.replies[p]).length >= Math.max(1, Math.ceil(all.length * 0.6));
  // (not on a last chance: that one ends in a guess, or gives up out loud)
  const no = !!s.asking && !s.claim && s.final !== s.turn && enough && n.no > n.yes;
  if (!no) return stay(s, api);
  if (s.moveAt) return;
  s.moveAt = api.now + MOVE_MS;
  api.timer("move", s.moveAt);
}

/** Their guess was right. */
function right(s: S, api: Api, pid: string, guess: { text: string; spoken?: boolean }) {
  s.guess = { by: pid, ok: true, at: api.now, ...guess };
  s.solved.push(pid);
  api.fx("correct", pid);
  nextTurn(s, api);
}
/** Or it wasn't. */
function wrong(s: S, api: Api, pid: string, guess: { text: string; spoken?: boolean }) {
  const lastChance = s.final === pid;
  s.guess = { by: pid, ok: false, at: api.now, ...guess };
  api.fx("wrong", pid);
  // (a last chance missed is the glass, not a sip and then the glass)
  if (!lastChance) api.penalty([pid], "sip", t("额头便利贴：猜错了", "Sticky Note: wrong guess"), { delay: 900 });
  nextTurn(s, api);
}

/**
 * A guess said out loud, as the others have judged it so far. Two saying the same settle it (one, when
 * there is only one other); when everyone has spoken and it is even, whoever guessed gets it.
 */
function judge(s: S, api: Api) {
  const c = s.claim;
  if (!c) return;
  const all = others(s, api, c.by);
  const need = Math.min(2, Math.max(1, all.length));
  const [y, n] = [c.yes.length, c.no.length];
  const done = y + n > 0 && all.every((p) => c.yes.includes(p) || c.no.includes(p));
  const ok = y >= need || (done && y >= n);
  if (!ok && n < need && !done) return;
  s.claim = null;
  s.tries[c.by] = (s.tries[c.by] ?? 0) + 1;
  took(s, c.by);
  // (what they said isn't written down anywhere: the note says it, once it is theirs to see)
  const guess = { text: c.text || (ok ? s.notes[c.by]?.note.zh ?? "" : ""), spoken: true };
  if (ok) right(s, api, c.by, guess);
  else wrong(s, api, c.by, guess);
}

function startPlay(s: S, api: Api) {
  api.clear("write");
  for (const pid of s.order) if (!s.notes[pid]) s.notes[pid] = fromDeck(s, api, writerFor(s, pid));
  s.phase = "play";
  s.asking = null;
  s.askingId = null;
  s.spoken = false;
  s.replies = {};
  s.clues = {};
  s.claim = null;
  s.moveAt = null;
  s.guess = null;
  s.final = null;
  // (one player left at the table: nothing to play)
  if (s.order.length < 2) return finish(s, api, null);
  s.turn = s.order[(s.round ?? 0) % s.order.length];
  api.fx("start");
}

/** The game is over. `last`: whoever never got theirs, and drinks the glass. */
function finish(s: S, api: Api, last: string | null) {
  keepClue(s, api);
  s.claim = null;
  s.phase = "end";
  s.final = null;
  s.last = last;
  api.fx("win");
  if (last) api.penalty([last], "full", t("额头便利贴：最后一个没猜出来", "Sticky Note: the last one still guessing"), { delay: 1800 });
}

/** The turn goes to the next player still guessing, round the order from whoever has it now. */
function passOn(s: S, api: Api) {
  keepClue(s, api);
  s.claim = null;
  const left = unsolved(s);
  // (whoever has it now is still in the order, even if they are just leaving)
  const at = s.order.indexOf(s.turn);
  for (let k = 1; k <= s.order.length; k++) {
    const p = s.order[(at + k) % s.order.length];
    if (p !== s.turn && left.includes(p)) {
      s.turn = p;
      break;
    }
  }
  s.final = null;
}

/**
 * One player (or nobody) is still guessing. Nobody: everyone has theirs, the game ends and no one
 * drinks the glass. One: the game ends on them, unless they are owed a last chance. `owed` says
 * so outright (the others left, rather than got there first).
 */
function settle(s: S, api: Api, owed = false) {
  const last = unsolved(s)[0];
  const done = s.order.filter((pid) => s.solved.includes(pid));
  // (nobody got theirs first: the rest went home, and nobody lost)
  if (!last || !done.length) return finish(s, api, null);
  if (s.final !== last && (owed || turnsOf(s, last) < Math.max(...done.map((pid) => turnsOf(s, pid))))) {
    s.final = last;
    // (already their turn: the question they asked and its answers stay)
    stay(s, api);
    if (s.turn !== last) {
      keepClue(s, api);
      s.claim = null;
      s.turn = last;
    }
    return;
  }
  finish(s, api, last);
}

/** After a turn: on to the next player still guessing, or to how the game ends. */
function nextTurn(s: S, api: Api) {
  if (unsolved(s).length > 1) passOn(s, api);
  else settle(s, api);
}

export const postit: GameDef<S> = {
  id: "postit",
  min: 2,
  init(api) {
    const order = api.ids();
    const s: S = {
      phase: "write",
      endsAt: api.now + WRITE_MS,
      order,
      notes: Object.fromEntries(order.map((pid) => [pid, null])),
      turn: order[0],
      asking: null,
      replies: {},
      guess: null,
      solved: [],
      tries: {},
      deck: api.shuffle(range(NOTES.length)),
      turns: {},
      final: null,
      round: 0,
    };
    api.timer("write", s.endsAt);
    return s;
  },

  act(s, pid, g, api) {
    const host = api.isHost(pid);
    switch (g.x) {
      case "write": {
        const target = targetOf(s, pid);
        const text = clean(g.text, 24);
        const ink = typeof g.ink === "string" && g.ink.length <= INK_MAX && /^[\w~.-]+$/.test(g.ink) ? g.ink : "";
        if (s.phase !== "write" || !target || (!text && !ink)) return;
        s.notes[target] = text ? { note: t(text, text), alias: [], by: pid } : { note: DRAWN, alias: [], by: pid, ink };
        if (s.order.every((p) => s.notes[p])) startPlay(s, api);
        return;
      }
      case "random": {
        const target = targetOf(s, pid);
        if (s.phase !== "write" || !target) return;
        if (typeof g.family === "boolean") s.family = g.family;
        s.notes[target] = fromDeck(s, api, pid);
        if (s.order.every((p) => s.notes[p])) startPlay(s, api);
        return;
      }
      case "begin": {
        if (!host || s.phase !== "write") return;
        startPlay(s, api);
        return;
      }
      case "pick": {
        // the host: where the notes nobody writes come from ("mix": the mixed bag). While the notes
        // are being written, or at the end for the next game; one already dealt stays as it is
        const id = String(g.id ?? "");
        const next = id === "mix" ? undefined : HEADS_DECKS.some((d) => d.id === id) ? id : null;
        if (!host || s.phase === "play" || next === null) return api.quiet();
        if (typeof g.family === "boolean") s.family = g.family;
        if (next === s.pick) return api.quiet();
        s.pick = next;
        return;
      }
      case "ask": {
        const card = QUESTION.get(String(g.q ?? ""));
        const spoken = g.aloud === true;
        const text = card ? (g.lang === "en" ? card.t.en : card.t.zh) : spoken ? (g.lang === "en" ? ALOUD.en : ALOUD.zh) : clean(g.text, 80);
        // (nothing typed: a second tap on send, after the box emptied. The question on the table stays;
        // so does a card tapped twice)
        if (s.phase !== "play" || pid !== s.turn || s.claim || !text || (card && s.askingId === card.id)) return api.quiet();
        keepClue(s, api);
        s.asking = text;
        s.askingId = card?.id ?? null;
        s.spoken = spoken && !card;
        return;
      }
      case "reply": {
        const r = g.r;
        // (players with a note only: someone just watching, host or not, doesn't answer)
        if (s.phase !== "play" || pid === s.turn || (r !== "yes" && r !== "no" && r !== "maybe") || !api.has(pid) || !s.order.includes(pid)) return api.quiet();
        // (asked out loud with nothing tapped: the first answer is to a question nobody wrote down)
        if (!s.asking && !s.claim) {
          s.asking = ALOUD.zh;
          s.spoken = true;
        }
        s.replies[pid] = r;
        weigh(s, api);
        return;
      }
      case "claim": {
        // "I'm …!", out loud: everyone else hears it, and says whether it was right
        if (s.phase !== "play" || pid !== s.turn || s.claim || !s.notes[pid]) return api.quiet();
        stay(s, api);
        s.claim = { by: pid, at: api.now, yes: [], no: [] };
        return;
      }
      case "unclaim": {
        if (s.claim?.by !== pid || s.claim.yes.length + s.claim.no.length) return api.quiet();
        s.claim = null;
        return;
      }
      case "judge": {
        const c = s.claim;
        if (s.phase !== "play" || !c || pid === c.by || !api.has(pid) || !s.order.includes(pid) || typeof g.ok !== "boolean") return api.quiet();
        c.yes = c.yes.filter((p) => p !== pid);
        c.no = c.no.filter((p) => p !== pid);
        (g.ok ? c.yes : c.no).push(pid);
        judge(s, api);
        return;
      }
      case "guess": {
        const text = clean(g.text, 40);
        const mine = s.notes[pid];
        if (s.phase !== "play" || pid !== s.turn || s.claim || !text || !mine) return;
        stay(s, api);
        if (mine.ink) {
          // drawn, not typed: nobody but the table can say
          s.claim = { by: pid, at: api.now, yes: [], no: [], text };
          return;
        }
        s.tries[pid] = (s.tries[pid] ?? 0) + 1;
        took(s, pid);
        if (guessMatches(text, mine.note, mine.alias)) right(s, api, pid, { text });
        else wrong(s, api, pid, { text });
        return;
      }
      case "accept": {
        // the host can count a near miss ("the monkey king guy") as right, while the game is on
        const last = s.guess;
        if (!host || s.phase !== "play" || !last || last.ok || s.solved.includes(last.by) || !s.order.includes(last.by) || api.now - last.at > 60_000) return;
        s.solved.push(last.by);
        s.guess = { ...last, ok: true };
        api.fx("correct", last.by);
        if (s.turn === last.by || unsolved(s).length <= 1) nextTurn(s, api);
        return;
      }
      case "pass": {
        if (s.phase !== "play" || (pid !== s.turn && !host)) return;
        s.claim = null;
        s.guess = null;
        took(s, s.turn);
        nextTurn(s, api);
        return;
      }
      case "again": {
        if (!host || s.phase !== "end") return;
        const order = api.ids();
        Object.assign(s, {
          phase: "write",
          endsAt: api.now + WRITE_MS,
          order,
          notes: Object.fromEntries(order.map((p) => [p, null])),
          turn: order[0],
          asking: null,
          replies: {},
          guess: null,
          solved: [],
          tries: {},
          turns: {},
          final: null,
          last: null,
          askingId: null,
          spoken: false,
          clues: {},
          claim: null,
          moveAt: null,
          round: (s.round ?? 0) + 1,
        });
        api.timer("write", s.endsAt);
        return;
      }
    }
  },

  timer(s, key, _data, api) {
    if (key === "write" && s.phase === "write") startPlay(s, api);
    if (key === "move" && s.phase === "play" && s.moveAt && !s.claim) {
      s.moveAt = null;
      s.guess = null;
      took(s, s.turn);
      nextTurn(s, api);
    }
  },

  presence(s, _pid, on, api) {
    // the last one everybody was waiting for has gone: what the rest said stands
    if (on || s.phase !== "play") return;
    if (s.claim) judge(s, api);
    else if (s.asking) weigh(s, api);
  },

  join(s, pid, api) {
    // someone sat down (or stopped just watching) with the game under way: they play from here
    if (s.order.includes(pid) || s.phase === "end") return;
    // (back after leaving: a new note, and nothing carried over)
    s.solved = s.solved.filter((p) => p !== pid);
    delete s.tries[pid];
    delete s.replies[pid];
    delete s.clues?.[pid];
    // they have had as many turns as whoever has had fewest: next round the table, they get theirs
    s.turns = { ...s.turns, [pid]: s.order.length ? Math.min(...s.order.map((p) => turnsOf(s, p))) : 0 };
    const before = s.order[s.order.length - 1];
    s.order.push(pid);
    if (s.phase === "write") {
      // on the end of the chain: the last writer now writes for them, and they write for the first
      s.notes[pid] = null;
      return;
    }
    s.notes[pid] = fromDeck(s, api, before ?? pid);
    // (two are still guessing now: nobody is on a last chance)
    s.final = null;
  },

  leave(s, pid, api) {
    if (!s.order.includes(pid)) return;
    if (s.phase === "write") {
      // rebuild the chain without them; whoever wrote for them now writes for the next one
      s.order = s.order.filter((p) => p !== pid);
      delete s.notes[pid];
      if (s.order.length && s.order.every((p) => s.notes[p])) startPlay(s, api);
      return;
    }
    const wasGuessing = !s.solved.includes(pid);
    if (s.phase === "play" && s.turn === pid && unsolved(s).some((p) => p !== pid)) passOn(s, api);
    s.order = s.order.filter((p) => p !== pid);
    delete s.replies[pid];
    if (s.claim) {
      s.claim.yes = s.claim.yes.filter((p) => p !== pid);
      s.claim.no = s.claim.no.filter((p) => p !== pid);
      judge(s, api);
    }
    if (s.final === pid) s.final = null;
    if (s.phase !== "play" || unsolved(s).length > 1) return;
    // one left guessing because another went, not because they got there first: a last chance is
    // owed. (When it was someone with their note who left, whoever is on a last chance carries on,
    // and with nobody left who got theirs the game just ends: settle sees to both.)
    if (wasGuessing || !s.order.some((p) => s.solved.includes(p)) || !unsolved(s).length) settle(s, api, true);
  },

  view(s, pid): PostitView {
    const reveal = s.phase === "end";
    const notes: Record<string, T | null> = {};
    const inks: Record<string, string> = {};
    const by: Record<string, string> = {};
    const mineToWrite = s.phase === "write" ? targetOf(s, pid) : null;
    for (const p of s.order) {
      const w = s.notes[p];
      // while writing, you only see the note you wrote; after that, everyone's but your own
      // a watcher (the big screen) is not at the table: it sees a note only once it is guessed
      const watcher = !s.order.includes(pid);
      const hidden = s.phase === "write" ? p !== mineToWrite : watcher ? !reveal && !s.solved.includes(p) : p === pid && !reveal && !s.solved.includes(pid);
      notes[p] = w && !hidden ? w.note : null;
      if (w && !hidden && w.ink) inks[p] = w.ink;
      // (who wrote it is part of the reveal: not before)
      if (w && (reveal || (s.phase === "play" && s.solved.includes(p)))) by[p] = w.by;
    }
    return {
      id: "postit",
      phase: s.phase,
      endsAt: s.endsAt,
      order: s.order,
      myTarget: s.phase === "write" ? targetOf(s, pid) : null,
      written: s.order.filter((p) => !!s.notes[p]),
      notes,
      turn: s.turn,
      final: s.phase === "play" && !!s.final && s.final === s.turn,
      pick: s.pick ?? "mix",
      ...(s.phase === "end" && s.last !== undefined ? { last: s.last } : {}),
      asking: s.asking,
      askingT: (s.askingId && QUESTION.get(s.askingId)?.t) || (s.spoken ? ALOUD : null),
      askingId: s.askingId ?? null,
      spoken: !!s.spoken,
      replies: s.replies,
      guess: s.guess,
      inks,
      by,
      clues: s.clues ?? {},
      claim: s.claim ?? null,
      moveAt: s.moveAt ?? null,
      // (only those still at the table: someone who got theirs and went home is off the list)
      solved: s.solved.filter((p) => s.order.includes(p)),
      tries: s.tries,
    };
  },
};
