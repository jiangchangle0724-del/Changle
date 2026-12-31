import { OUR_THEMES } from "../../../data/ourThemes";
import { LISTEN_MS, STAGE_GAPS, TUNES, tunesFor } from "../../../data/tunes";
import { RECORD_IDS } from "../../../data/recordIds";
import { firstRec, type ListId, type Reads } from "../../../data/records";
import { SONG_ROWS } from "../../../data/songs";
import { deckOf, eachFor, ourFour, OURS_LEAST, OURS_MOST, OURS_SONGS, type OurSong } from "../../ours";
import type { TuneView } from "../../protocol";
import { cardOf, checkRow, DEFAULT_HOOK_MS, fourTitles, fromRow, HOOK_MAX_MS, knowMates, knowRecord, matesOf, moodOf, pickSong, poolSize, previewUrl, samePool, shownChoices, SNAP_GAPS, SNAP_MS, SNAP_QUIZ_MS, specialOf, type Song, type SongPool } from "../../songs";
import { range, t, type Api, type GameDef } from "../api";

/**
 * Name That Tune. Songs mode: every phone plays the same 30-second preview of a real song at the
 * same moment, streamed from Apple. Melody mode: the same, with public-domain tunes on the
 * built-in synth (works with no internet). Buzz in, pick the title from four; the sooner, the
 * more points. A wrong answer costs a sip and locks you out of that song. DJ mode: the host plays
 * songs from their own music app, everyone else buzzes, the host says right or wrong.
 * Quiz: no buzzer; the four titles show from the start and everyone picks one on their own phone,
 * the sooner the more points; at the reveal whoever missed it drinks.
 * Hard: the four titles come without their singers, and the wrong ones are the same singer's.
 * One second (snap): every phone plays one second of the song, then three, then the rest, each from
 * the same spot (the hook the host's phone found in the preview); the points go 3, 2, 1 with them.
 * A record (pool "#<list>", src/data/records.ts): songs picked by hand because everyone knows them; a
 * table starts on 人人会唱, everyone answering at once. Everyone here, that is: each phone says whether it
 * reads Chinese (`reads`), and until the host picks one, a table that doesn't gets the English hits, and a
 * table of both what both grew up with.
 * A singer special (pool "@<singer>"): only that singer's songs, the four titles all theirs (so no
 * singer on them). A game never plays a title twice, so a game of a small pool (one singer, a decade
 * in one category) is no longer than the songs it has.
 * 一人一首 (`ours`): everyone puts a song of their own in from their own phone ("gather"), an answer to the same
 * question, and the record is made of those. Whoever brought the song on now can't win it: they may tap a title
 * so as not to give themselves away, and it doesn't count. When it's out, the others guess whose it was
 * (`whose`, while the phase stays "reveal"): a point for each who's right, one for its owner when nobody is;
 * and the owner drinks when nobody knew the song at all.
 */

type Mode = TuneView["mode"];

type S = {
  mode: Mode;
  pool: SongPool;
  /** whether each phone here reads Chinese, as it says itself (missing in rooms from before) */
  reads?: Record<string, boolean>;
  /** the host has picked a record, or one has been played: it isn't changed under them */
  picked?: boolean;
  /** how many songs (by title) the pool has: a game of real songs is no longer than that */
  size?: number;
  /** everyone answers at once from four titles (no buzzer) */
  quiz: boolean;
  /** the four titles without their singers, the wrong ones by the same singer */
  hard: boolean;
  /** one second first, then three, then the rest */
  snap: boolean;
  /** ms into this song's preview where its snippets start, and the next song's once the host's phone has worked it out */
  hook: number;
  nextHook: { id: number; at: number } | null;
  /** quiz: each phone's pick and when it came in */
  answers: Record<string, { c: number; at: number }>;
  /** quiz: everyone who got the last one */
  right: string[];
  phase: TuneView["phase"];
  round: number;
  total: number;
  deck: number[];
  tune: number;
  stageAt: number[];
  endsAt: number;
  buzzer: string | null;
  answerEndsAt: number;
  options: number[] | null;
  locked: string[];
  correct: string | null;
  scores: Record<string, number>;
  last: { pid: string; ok: boolean } | null;
  pausedAt: number | null;
  /** songs mode: the song playing, the next one (picked early so phones can load it), the four choices */
  song: Song | null;
  next: Song | null;
  choices: Song[] | null;
  /** server time the preview's first second plays; moves on with every pause */
  startAt: number;
  /** where the preview picks up for the reveal, ms into it */
  revealPos: number;
  /** played at this table, and heard lately on the phones here: both kept off the playlist */
  played: number[];
  /** this game's songs: a game never plays one twice (missing in rooms from before) */
  game?: number[];
  /** this game's seed: the four titles come from it, the same as on a phone that takes the game on as a challenge */
  seed?: number;
  /** this game's real songs so far: who scored how much on each (a challenge link sends it on) */
  log?: { id: number; pts: Record<string, number>; b: boolean; /** 一人一首: whose it was, and who saw through them */ by?: string[]; saw?: string[] }[];
  /** the scores as the song started, to see what it was worth */
  before?: Record<string, number>;
  heard: number[];
  /** today's chart songs, handed in by the host's phone with the first song */
  extra: Song[];
  /** the pool the host picked has no songs (yet): the game waits for another pick */
  noSongs: boolean;
  /** 一人一首: the question, how many each, what each has put in, and the record made of it (none: any other record, and rooms from before) */
  ours?: { theme: string; each: number; put: Record<string, Song[]>; deck: OurSong[] } | null;
  /** whose the last song was: open while the others guess */
  whose?: { open: boolean; startsAt: number; endsAt: number; guesses: Record<string, string>; right: string[] } | null;
};

const LEAD_MS = 1500;
const SONG_LEAD_MS = 2500;
/** Apple previews run 30 seconds */
const SONG_MS = 29_500;
/** a quiz round: the four titles are up from the start, so it needn't run the whole preview */
const QUIZ_MS = 20_000;
/** ...so its prices last less long too: 3 points for 6 seconds, 2 to 13 */
const QUIZ_GAPS = [0, 6000, 13_000];
const QUIZ_MELODY_MS = 16_000;
const ANSWER_MS = 10_000;
const DJ_ANSWER_MS = 30_000;
const DJ_LISTEN_MS = 120_000;
const NEXT_MS = 7500;
/** a real song gets a little longer at the reveal: it keeps playing */
const SONG_NEXT_MS = 9500;
/** the last screen's own show first (the podium, the record of the night), then last place's stamp */
const END_STAMP_MS = 3600;
const HEARD_MAX = 1500;
/** 一人一首: the title has its moment, then they guess whose it was; and a moment for that too */
const WHOSE_LEAD_MS = 1800;
const WHOSE_MS = 15_000;
const WHOSE_NEXT_MS = 6500;

const CATALOG: Song[] = SONG_ROWS.map(fromRow);
const CATALOG_IDS = new Set(CATALOG.map((x) => x.id));
for (const [id, ids] of Object.entries(RECORD_IDS)) knowRecord(id as ListId, ids);
const ON_RECORDS = new Set(Object.values(RECORD_IDS).flat());
const mates = new Map<number, Song[]>();
knowMates((s) => {
  let m = mates.get(s.id);
  if (!m) mates.set(s.id, (m = matesOf(s, CATALOG, (id) => ON_RECORDS.has(id))));
  return m;
});
const EXTRA_EACH = 12;
const PLAYED_MAX = 600;

const players = (s: S, api: Api) => api.ids().filter((pid) => s.mode !== "dj" || !api.isHost(pid));
const songsOf = (s: S) => (s.extra.length ? CATALOG.concat(s.extra) : CATALOG);

function pick(s: S, api: Api, exclude: number[] = []) {
  const played = new Set([...s.played, ...exclude]);
  const game = new Set([...(s.game ?? []), ...exclude]);
  return pickSong(songsOf(s), s.pool, new Set(s.heard), played, () => api.rand(), undefined, game);
}

const byId = new Map(CATALOG.map((x) => [x.id, x]));
/** (the year of a song straight from Apple is its album's, often a collection's: not said) */
const shown = (song: Song) => (CATALOG_IDS.has(song.id) || song.c ? cardOf(song) : { ...cardOf(song), y: 0 });
const cardFor = (s: S, id: number) => {
  const song = byId.get(id) ?? s.extra.find((x) => x.id === id) ?? s.ours?.deck.find((x) => x.song.id === id)?.song;
  return song ? shown(song) : null;
};

/** 一人一首: everyone's songs so far, made into a record */
const oursOf = (s: S, at: string[], rand: () => number) =>
  deckOf(
    at.flatMap((p) => (s.ours?.put[p] ?? []).map((song) => ({ pid: p, song }))),
    rand,
  );
/** how many each: what the host picked, or what suits so many people */
const eachIn = (s: S, at: string[]) => s.ours?.each || eachFor(at.length);

/** the songs a game plays: as many as the host picked, or all the pool has if fewer (one singer, a small decade); 一人一首: theirs */
const roundsOf = (s: S) => (s.ours ? s.ours.deck.length : s.mode === "songs" && s.size ? Math.min(s.total, s.size) : s.total);
/** who brought the song that's on (nobody, for any other record) */
const ownersOf = (s: S) => s.ours?.deck[s.round - 1]?.by ?? [];
/** who can win it: everyone but them */
const guessers = (s: S, api: Api) => {
  const by = ownersOf(s);
  return players(s, api).filter((p) => !by.includes(p));
};
const sizeOf = (s: S) => poolSize(songsOf(s), s.pool);

/** Who's at the table, by what their phones read ("" until one of them has said). */
function readsOf(s: S, api: Api): Reads | "" {
  const said = api.ids().flatMap((p) => s.reads?.[p] ?? []);
  return !said.length ? "" : said.every(Boolean) ? "zh" : said.some(Boolean) ? "both" : "en";
}
/** A table nobody has picked a record for has the one everybody at it knows. */
const OPENS = (["zh", "en", "both"] as const).map((r) => `#${firstRec(r)}`);
function settle(s: S, api: Api) {
  // (a room from before `picked` with another record on: somebody chose it)
  if (s.picked || s.phase !== "ready" || s.mode !== "songs" || s.ours || !OPENS.includes(s.pool)) return;
  const pool = `#${firstRec(readsOf(s, api) || "zh")}`;
  if (s.pool === pool) return;
  s.pool = pool;
  s.next = null;
  s.size = sizeOf(s);
  s.noSongs = false;
  pickFirst(s, api);
}

/**
 * One second, before the first song: pick it already, so every phone loads it while the table sets
 * up and the host's phone can find its spot. (A phone still loading when it starts would miss the
 * first second, the one worth 3 points; later songs load during the one before.)
 */
function pickFirst(s: S, api: Api) {
  if (s.phase === "ready" && s.mode === "songs" && s.snap && !s.next) s.next = pick(s, api);
}

function go(s: S, api: Api) {
  api.clear("next");
  if (s.round >= roundsOf(s)) return finish(s, api);
  s.round += 1;
  s.locked = [];
  s.buzzer = null;
  s.correct = null;
  s.last = null;
  s.pausedAt = null;
  s.answers = {};
  s.right = [];
  s.phase = "listen";
  if (s.mode === "songs") {
    if (s.round === 1) {
      s.game = [];
      s.log = [];
      s.seed = Math.floor(api.rand() * 4294967296) >>> 0;
    }
    const mine = s.ours?.deck[s.round - 1]?.song;
    const song = mine ?? (s.next && !s.played.includes(s.next.id) && !(s.game ?? []).includes(s.next.id) ? s.next : pick(s, api));
    // a pool with no song left for this game: that's the game
    if (!song && s.round > 1) {
      s.round -= 1;
      return finish(s, api);
    }
    if (!song) {
      // nothing in this pool: back to the setup screen, with a word about it
      s.round -= 1;
      s.phase = s.round === 0 ? "ready" : "reveal";
      s.noSongs = true;
      return;
    }
    s.noSongs = false;
    s.song = song;
    s.played.push(song.id);
    if (s.played.length > PLAYED_MAX) s.played = s.played.slice(-PLAYED_MAX);
    s.game = [...(s.game ?? []), song.id];
    s.next = s.ours ? (s.ours.deck[s.round]?.song ?? null) : pick(s, api);
    s.whose = null;
    // (from the built-in list and the game's seed: a challenge link brings a friend's phone the same four)
    s.choices = s.ours
      ? ourFour(
          song,
          CATALOG,
          RECORD_IDS,
          s.seed ?? 0,
          !!s.hard,
          s.ours.deck.map((x) => x.song),
        )
      : fourTitles(song, CATALOG, s.seed ?? 0, !!s.hard, s.pool);
    s.before = { ...s.scores };
    s.options = null;
    s.tune = -1;
    // (一人一首's first song is known only now: the phones have it to load before its one second)
    const t0 = api.now + SONG_LEAD_MS + (s.ours && s.snap && s.round === 1 ? 2000 : 0);
    s.startAt = t0;
    s.stageAt = (s.snap ? SNAP_GAPS : s.quiz ? QUIZ_GAPS : STAGE_GAPS).map((g) => t0 + g);
    s.endsAt = t0 + (s.snap ? (s.quiz ? SNAP_QUIZ_MS : SNAP_MS) : s.quiz ? QUIZ_MS : SONG_MS);
    s.hook = s.snap ? (s.nextHook?.id === song.id ? s.nextHook.at : DEFAULT_HOOK_MS) : 0;
    s.nextHook = null;
  } else if (s.mode === "melody") {
    // (the two only a Chinese table knows stay in the box when somebody here doesn't read it)
    const known = tunesFor(readsOf(s, api) !== "en" && readsOf(s, api) !== "both");
    s.deck = s.deck.filter((i) => known.includes(i));
    if (!s.deck.length) s.deck = api.shuffle(known);
    s.tune = s.deck.pop()!;
    const decoys = api.shuffle(known.filter((i) => i !== s.tune)).slice(0, 3);
    s.options = api.shuffle([s.tune, ...decoys]);
    const t0 = api.now + LEAD_MS;
    s.stageAt = STAGE_GAPS.map((g) => t0 + g);
    s.endsAt = t0 + (s.quiz ? Math.max(LISTEN_MS, QUIZ_MELODY_MS) : LISTEN_MS);
  } else {
    s.tune = -1;
    s.options = null;
    s.stageAt = [api.now];
    s.endsAt = api.now + DJ_LISTEN_MS;
  }
  api.timer("listen", s.endsAt);
}

function reveal(s: S, api: Api) {
  api.clear("listen");
  api.clear("answer");
  s.phase = "reveal";
  s.buzzer = null;
  // (one second: the reveal plays from the hook, the part everyone has heard bits of)
  if (s.mode === "songs") s.revealPos = s.snap ? (s.hook ?? 0) : Math.max(0, Math.min(22_000, (s.pausedAt ?? api.now) - s.startAt));
  if (s.quiz && s.mode !== "dj") settleQuiz(s, api);
  if (s.mode === "songs" && s.song && s.log?.at(-1)?.id !== s.song.id) {
    const won: Record<string, number> = {};
    for (const [pid, n] of Object.entries(s.scores)) if (n > (s.before?.[pid] ?? 0)) won[pid] = n - (s.before?.[pid] ?? 0);
    s.log = [...(s.log ?? []), { id: s.song.id, pts: won, b: CATALOG_IDS.has(s.song.id), ...(s.ours ? { by: ownersOf(s) } : {}) }];
  }
  if (s.ours) {
    const by = ownersOf(s).filter((p) => players(s, api).includes(p));
    // (whoever brought it has gone home, or there's nobody left to guess about: on with the next)
    if (by.length && players(s, api).length >= OURS_LEAST) {
      const startsAt = api.now + WHOSE_LEAD_MS;
      s.whose = { open: true, startsAt, endsAt: startsAt + WHOSE_MS, guesses: {}, right: [] };
      api.timer("whose", s.whose.endsAt);
      return;
    }
    oursDrink(s, api);
  }
  if (s.mode !== "dj") api.timer("next", api.now + (s.mode === "songs" ? SONG_NEXT_MS : NEXT_MS));
}

/** 一人一首: who drinks to this song. Those who missed it; or, when nobody knew it, whoever brought it. */
function oursDrink(s: S, api: Api) {
  const at = players(s, api);
  const by = ownersOf(s).filter((p) => at.includes(p));
  if (!s.correct) {
    if (by.length) api.penalty(by, "sip", t("一人一首：没人听过", "Our Mixtape: nobody knew it"), { quiet: true });
    return;
  }
  const missed = s.quiz ? guessers(s, api).filter((p) => !s.right.includes(p)) : [];
  if (missed.length) api.penalty(missed, "sip", t("猜歌名：没猜中", "Name That Tune: missed it"), { quiet: true });
}

/** Whose it was, told: a point for everyone who saw it, or one for whoever kept it from them all. */
function tell(s: S, api: Api) {
  const w = s.whose;
  if (!w?.open) return;
  api.clear("whose");
  w.open = false;
  const by = ownersOf(s);
  const said = Object.keys(w.guesses);
  w.right = said.filter((p) => by.includes(w.guesses[p]));
  for (const p of w.right.length ? w.right : said.length ? by : []) s.scores[p] = (s.scores[p] ?? 0) + 1;
  const last = s.log?.at(-1);
  if (last) last.saw = w.right;
  // (only now: whoever neither knew it nor drinks would give themselves away)
  oursDrink(s, api);
  api.fx(w.right.length ? "correct" : "reveal", w.right[0]);
  api.timer("next", api.now + WHOSE_NEXT_MS);
}

/** A quiz round is over: the right answers score by how soon they came, everyone else drinks. */
function settleQuiz(s: S, api: Api) {
  const ids = guessers(s, api);
  const answer = s.mode === "songs" ? s.song?.id ?? -1 : s.tune;
  const right = ids.filter((pid) => s.answers[pid]?.c === answer).sort((a, b) => s.answers[a].at - s.answers[b].at);
  for (const pid of right) s.scores[pid] = (s.scores[pid] ?? 0) + points(s, s.answers[pid].at);
  s.right = right;
  s.correct = right[0] ?? null;
  s.last = null;
  const missed = ids.filter((pid) => !right.includes(pid));
  if (right.length) api.fx("correct", right[0]);
  else api.fx("wrong");
  // (quiet: the reveal is the song's moment, on every phone. The game's own screen says who drinks)
  // (一人一首: once it's told whose it was, oursDrink)
  if (missed.length && !s.ours) api.penalty(missed, "sip", t("猜歌名：没猜中", "Name That Tune: missed it"), { quiet: true });
}

function finish(s: S, api: Api) {
  api.clear("listen");
  api.clear("answer");
  api.clear("next");
  s.phase = "end";
  const ids = players(s, api);
  const vals = ids.map((pid) => s.scores[pid] ?? 0);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  api.fx("win");
  if (hi > 0) api.won(ids.filter((pid) => (s.scores[pid] ?? 0) === hi));
  if (lo < hi) api.penalty(ids.filter((pid) => (s.scores[pid] ?? 0) === lo), "two", t("猜歌名：最后一名", "Name That Tune: last place"), { delay: END_STAMP_MS });
}

function points(s: S, at: number) {
  if (s.mode === "dj") return 1;
  return at < s.stageAt[1] ? 3 : at < s.stageAt[2] ? 2 : 1;
}

/** The music picks up where it stopped: everything still ahead moves on by the pause (one second: the
 *  snippet that was playing too, so it carries on from where it stopped). */
function resume(s: S, api: Api) {
  const paused = s.pausedAt ?? api.now;
  const shift = api.now - paused;
  const playing = s.stageAt.reduce((cur, at, i) => (at <= paused ? i : cur), -1);
  const snippet = s.snap && s.mode === "songs";
  s.stageAt = s.stageAt.map((at, i) => (at > paused || (snippet && i === playing) ? at + shift : at));
  s.endsAt += shift;
  if (s.mode === "songs") s.startAt += shift;
  s.pausedAt = null;
}

function resolve(s: S, api: Api, ok: boolean) {
  const pid = s.buzzer;
  if (!pid) return;
  api.clear("answer");
  s.last = { pid, ok };
  if (ok) {
    s.scores[pid] = (s.scores[pid] ?? 0) + points(s, s.pausedAt ?? api.now);
    s.correct = pid;
    api.fx("correct", pid);
    reveal(s, api);
    return;
  }
  api.fx("wrong", pid);
  // (quiet: the song's already back on, and everyone else still has to be able to hit their buzzer)
  api.penalty([pid], "sip", t("猜歌名：猜错了", "Name That Tune: wrong answer"), { quiet: true });
  s.locked.push(pid);
  s.buzzer = null;
  resume(s, api);
  if (guessers(s, api).every((p) => s.locked.includes(p))) {
    reveal(s, api);
    return;
  }
  s.phase = "listen";
  api.timer("listen", s.endsAt);
}

/** Drop a buzz without judging it: the music picks up where it stopped. */
function unbuzz(s: S, api: Api) {
  api.clear("answer");
  s.buzzer = null;
  resume(s, api);
  s.phase = "listen";
  api.timer("listen", s.endsAt);
}

export const tune: GameDef<S> = {
  id: "tune",
  min: 2,
  init(api) {
    return {
      mode: "songs",
      pool: `#${firstRec("zh")}`,
      quiz: true,
      hard: false,
      snap: false,
      hook: 0,
      nextHook: null,
      answers: {},
      right: [],
      phase: "ready",
      round: 0,
      total: 8,
      deck: api.shuffle(range(TUNES.length)),
      tune: -1,
      stageAt: [],
      endsAt: 0,
      buzzer: null,
      answerEndsAt: 0,
      options: null,
      locked: [],
      correct: null,
      scores: Object.fromEntries(api.ids().map((pid) => [pid, 0])),
      last: null,
      pausedAt: null,
      song: null,
      next: null,
      choices: null,
      startAt: 0,
      revealPos: 0,
      played: [],
      heard: [],
      extra: [],
      noSongs: false,
    };
  },

  act(s, pid, g, api) {
    const host = api.isHost(pid);
    switch (g.x) {
      case "reads": {
        (s.reads ??= {})[pid] = g.zh === true;
        settle(s, api);
        return;
      }
      case "mode": {
        if (!host || (s.phase !== "ready" && s.phase !== "reveal") || (g.mode !== "songs" && g.mode !== "melody" && g.mode !== "dj" && g.mode !== "ours")) return;
        s.picked = true;
        if (g.mode === "ours") {
          if (s.phase !== "ready") return;
          s.mode = "songs";
          s.ours = { theme: OUR_THEMES.some((x) => x.id === g.theme) ? (g.theme as string) : OUR_THEMES[0].id, each: 0, put: {}, deck: [] };
          s.next = null;
          return;
        }
        s.mode = g.mode;
        s.ours = null;
        pickFirst(s, api);
        return;
      }
      case "pool": {
        const pool = samePool(g.pool);
        if (!host || (s.phase !== "ready" && s.phase !== "reveal") || !pool) return;
        if (s.pool !== pool) s.next = null;
        s.picked = true;
        s.pool = pool;
        s.ours = null;
        s.size = sizeOf(s);
        s.noSongs = false;
        pickFirst(s, api);
        return;
      }
      case "theme": {
        // 一人一首: another question, until someone has answered it
        if (!host || !s.ours || !OUR_THEMES.some((x) => x.id === g.id)) return;
        if (s.phase === "ready" || (s.phase === "gather" && !Object.keys(s.ours.put).length)) s.ours.theme = g.id as string;
        return;
      }
      case "each": {
        const n = Number(g.n);
        if (host && s.ours && s.phase === "ready" && [1, 2, 3].includes(n)) s.ours.each = n;
        return;
      }
      case "put": {
        // someone's own song: one of ours by its id, or the whole of one their phone found on Apple (checked, as the charts are)
        const o = s.ours;
        const i = Number(g.i);
        if (!o || s.phase !== "gather" || !api.ids().includes(pid) || !Number.isInteger(i) || i < 0 || i >= eachIn(s, api.ids())) return;
        const song = typeof g.id === "number" ? byId.get(g.id) : checkRow(g.row);
        const mine = o.put[pid] ?? [];
        if (!song || i > mine.length || mine.some((x, k) => k !== i && x.id === song.id)) return;
        o.put[pid] = [...mine.slice(0, i), song, ...mine.slice(i + 1)];
        return;
      }
      case "shelf": {
        // 一人一首: another record after all
        if (!host || !s.ours || s.phase !== "gather") return;
        s.ours.put = {};
        s.phase = "ready";
        return;
      }
      case "guess": {
        const w = s.whose;
        const who = g.pid;
        const at = players(s, api);
        if (!w?.open || s.phase !== "reveal" || typeof who !== "string" || who === pid || w.guesses[pid] || !at.includes(who) || !guessers(s, api).includes(pid)) return;
        if (api.now < w.startsAt - 400) return;
        w.guesses[pid] = who;
        if (guessers(s, api).every((p) => w.guesses[p])) tell(s, api);
        return;
      }
      case "quiz": {
        if (!host || (s.phase !== "ready" && s.phase !== "reveal")) return;
        s.quiz = !!g.on;
        return;
      }
      case "hard": {
        if (!host || (s.phase !== "ready" && s.phase !== "reveal")) return;
        s.hard = !!g.on;
        return;
      }
      case "snap": {
        if (!host || (s.phase !== "ready" && s.phase !== "reveal")) return;
        s.snap = !!g.on;
        pickFirst(s, api);
        return;
      }
      case "hook": {
        // the host's phone found where a preview's snippets should start: for the next song, or for
        // this one while it hasn't started yet (every phone then plays the same spot)
        const at = Number(g.at);
        if (!host || !s.snap || s.mode !== "songs" || typeof g.p !== "string" || !Number.isInteger(at) || at < 0 || at > HOOK_MAX_MS) return;
        if (s.next && previewUrl(s.next.p) === g.p) s.nextHook = { id: s.next.id, at };
        else if (s.song && previewUrl(s.song.p) === g.p && s.phase === "listen" && api.now < s.stageAt[0] - 300) s.hook = at;
        return;
      }
      case "heard": {
        // each phone says which songs it played lately, so the table hears new ones
        if (!Array.isArray(g.ids)) return;
        const have = new Set(s.heard);
        for (const x of g.ids.slice(0, 400)) if (typeof x === "number" && Number.isSafeInteger(x) && x > 0 && !have.has(x)) {
          have.add(x);
          s.heard.push(x);
        }
        if (s.heard.length > HEARD_MAX) s.heard = s.heard.slice(-HEARD_MAX);
        if (s.next && have.has(s.next.id)) s.next = null;
        pickFirst(s, api);
        return;
      }
      case "total": {
        const n = Number(g.n);
        if (!host || s.phase !== "ready" || ![5, 8, 12, 20].includes(n)) return;
        s.total = n;
        return;
      }
      case "go": {
        if (host && s.ours && s.phase === "ready") {
          // everyone's songs first
          if (api.ids().length < OURS_LEAST) return;
          s.ours.put = {};
          s.ours.deck = [];
          // (nobody said how many each: it goes by who's here now, and stays that)
          s.ours.each ||= eachFor(api.ids().length);
          s.phase = "gather";
          return;
        }
        if (host && s.ours && s.phase === "gather") {
          const deck = oursOf(s, api.ids(), () => api.rand());
          if (deck.length < OURS_SONGS || api.ids().length < OURS_LEAST) return;
          s.ours.deck = deck.slice(0, OURS_MOST);
          go(s, api);
          return;
        }
        // (whose it was is still open: the host has heard enough)
        if (host && s.whose?.open && s.phase === "reveal") return tell(s, api);
        if (!host || (s.phase !== "ready" && s.phase !== "reveal")) return;
        s.picked = true;
        // the host's phone brings today's charts from Apple; every row is checked, and only Apple's preview links play
        if (Array.isArray(g.charts) && g.charts.length) {
          // keep a few dozen of each language: the whole room is saved on every move
          const avoid = new Set([...s.heard, ...s.played]);
          const fresh = g.charts
            .slice(0, 1000)
            .map(checkRow)
            .filter((x): x is Song => !!x && !CATALOG_IDS.has(x.id) && !avoid.has(x.id));
          const langs = [...new Set(fresh.map((x) => x.l))];
          s.extra = langs.flatMap((l) => api.shuffle(fresh.filter((x) => x.l === l)).slice(0, EXTRA_EACH));
          s.size = sizeOf(s);
        }
        go(s, api);
        return;
      }
      case "buzz": {
        // (the host's own songs are always a race: there are no titles to pick from)
        // (一人一首: not on a song of your own)
        if ((s.quiz && s.mode !== "dj") || s.phase !== "listen" || s.locked.includes(pid) || !guessers(s, api).includes(pid)) return;
        if (s.mode !== "dj" && api.now < s.stageAt[0] - 300) return;
        s.buzzer = pid;
        s.phase = "answer";
        s.pausedAt = api.now;
        s.answerEndsAt = api.now + (s.mode === "dj" ? DJ_ANSWER_MS : ANSWER_MS);
        api.clear("listen");
        api.timer("answer", s.answerEndsAt);
        api.fx("buzz", pid, [Math.max(0, api.ids().indexOf(pid))]);
        return;
      }
      case "answer": {
        const choice = Number(g.choice);
        const onList = s.mode === "melody" ? !!s.options?.includes(choice) : s.mode === "songs" && !!s.song && !!s.choices?.some((c) => c.id === choice);
        if (s.quiz && s.mode !== "dj") {
          // everyone answers once, on their own phone; the round ends when the last one is in
          if (s.phase !== "listen" || !onList || s.answers[pid] || !players(s, api).includes(pid)) return;
          if (api.now < s.stageAt[0] - 300) return;
          s.answers[pid] = { c: choice, at: api.now };
          if (guessers(s, api).every((p) => s.answers[p])) reveal(s, api);
          return;
        }
        if (s.phase !== "answer" || pid !== s.buzzer) return;
        if (s.mode === "melody" && s.options?.includes(choice)) resolve(s, api, choice === s.tune);
        else if (s.mode === "songs" && s.song && s.choices?.some((c) => c.id === choice)) resolve(s, api, choice === s.song.id);
        return;
      }
      case "judge": {
        if (s.mode !== "dj" || !host || s.phase !== "answer" || pid === s.buzzer) return;
        resolve(s, api, !!g.ok);
        return;
      }
      case "skip": {
        if (!host || s.phase !== "listen") return;
        reveal(s, api);
        return;
      }
      case "end": {
        if (!host || s.phase === "end" || s.phase === "ready") return;
        finish(s, api);
        return;
      }
      case "again": {
        if (!host || s.phase !== "end") return;
        s.round = 0;
        s.scores = Object.fromEntries(api.ids().map((p) => [p, 0]));
        s.phase = "ready";
        s.whose = null;
        if (s.ours) s.ours = { ...s.ours, put: {}, deck: [] };
        else pickFirst(s, api);
        return;
      }
    }
  },

  timer(s, key, _data, api) {
    if (key === "listen" && s.phase === "listen") reveal(s, api);
    else if (key === "answer" && s.phase === "answer") {
      // DJ mode with the buzzer now holding the host's seat: nobody can judge, so no penalty
      if (s.mode === "dj" && s.buzzer && api.isHost(s.buzzer)) unbuzz(s, api);
      else resolve(s, api, false);
    } else if (key === "whose" && s.phase === "reveal") tell(s, api);
    else if (key === "next" && s.phase === "reveal") go(s, api);
  },

  join(s, pid) {
    s.scores[pid] ??= 0;
  },

  leave(s, pid, api) {
    if (s.buzzer === pid && s.phase === "answer") resolve(s, api, false);
    s.locked = s.locked.filter((p) => p !== pid);
    delete s.answers[pid];
    delete s.reads?.[pid];
    settle(s, api);
    if (s.ours && s.phase === "gather") delete s.ours.put[pid];
    if (s.whose?.open) {
      delete s.whose.guesses[pid];
      const left = guessers(s, api);
      if (left.every((p) => s.whose!.guesses[p]) || !ownersOf(s).some((p) => players(s, api).includes(p))) tell(s, api);
    }
    const waiting = guessers(s, api);
    if (s.quiz && s.phase === "listen" && s.mode !== "dj" && waiting.length && waiting.every((p) => s.answers[p])) reveal(s, api);
  },

  view(s, pid, api): TuneView {
    const done = s.phase === "reveal" || s.phase === "end";
    const songs = s.mode === "songs";
    const live = s.phase === "listen" || s.phase === "answer" || s.phase === "reveal";
    const quiz = s.quiz && s.mode !== "dj";
    const showAnswers = s.phase === "answer" || done || (quiz && s.phase === "listen");
    return {
      id: "tune",
      mode: s.mode,
      pool: s.pool,
      reads: readsOf(s, api),
      quiz,
      hard: !!s.hard,
      snap: !!s.snap,
      seed: s.seed ?? 0,
      // (at the end, for a challenge link: the songs, and who scored on each)
      log: s.phase === "end" && s.mode === "songs" ? (s.log ?? []) : null,
      ours: s.ours
        ? {
            theme: s.ours.theme,
            each: eachIn(s, api.ids()),
            songs: s.phase === "gather" ? oursOf(s, api.ids(), () => 0).length : s.ours.deck.length,
            // (how many each has put in; what they are is only their own phone's to know)
            count: Object.fromEntries(Object.entries(s.ours.put).map(([p, xs]) => [p, xs.length])),
            mine: (s.ours.put[pid] ?? []).map(shown),
            isMine: live && ownersOf(s).includes(pid),
            whose: s.whose && s.phase === "reveal" ? { open: s.whose.open, startsAt: s.whose.startsAt, endsAt: s.whose.endsAt, in: Object.keys(s.whose.guesses), mine: s.whose.guesses[pid] ?? null, by: s.whose.open ? null : ownersOf(s), right: s.whose.open ? [] : s.whose.right } : null,
          }
        : null,
      cards: s.phase === "end" && s.mode === "songs" ? (s.log ?? []).map((r) => cardFor(s, r.id)) : null,
      phase: s.phase,
      round: s.round,
      // (the setup shows the host's pick; a game of one singer's songs says how many it really is)
      total: s.phase === "ready" ? s.total : roundsOf(s),
      // phones get the notes to play; which tune it is stays on the server until the reveal
      tune: done && s.mode === "melody" ? s.tune : -1,
      clip: s.mode === "melody" && s.tune >= 0 ? { bpm: TUNES[s.tune].bpm, notes: TUNES[s.tune].notes, up: TUNES[s.tune].up ?? 0 } : null,
      stageAt: s.stageAt,
      endsAt: s.endsAt,
      buzzer: s.buzzer,
      answerEndsAt: s.answerEndsAt,
      options: s.mode === "melody" && showAnswers ? s.options : null,
      locked: s.locked,
      correct: s.correct,
      scores: s.scores,
      last: s.last,
      pausedAt: s.pausedAt,
      // songs mode: the preview to play (not what it is), the next one to load early, and at the reveal the song itself
      audio: songs && live && s.song ? previewUrl(s.song.p) : null,
      startAt: s.startAt,
      hook: songs && s.snap ? (s.hook ?? DEFAULT_HOOK_MS) : 0,
      revealPos: s.revealPos,
      pre: songs && s.next && s.phase !== "end" ? previewUrl(s.next.p) : null,
      // (a singer special's four titles are all theirs: no singer on them)
      // (一人一首 is anybody's songs, whatever record was on before it)
      choices: songs && s.choices && showAnswers ? shownChoices(s.choices, !!s.hard || (!s.ours && !!specialOf(s.pool))) : null,
      song: songs && done && s.song ? shown(s.song) : null,
      singer: songs && live && s.song ? s.song.g : 0,
      // how the song feels, from its title and categories: the stage plays it (tears for a sad one)
      mood: songs && live && s.song ? moodOf(s.song) : "",
      noSongs: s.noSongs,
      answered: quiz ? Object.keys(s.answers) : [],
      mine: quiz ? (s.answers[pid]?.c ?? null) : null,
      right: quiz && done ? s.right : [],
    };
  },
};
