import { ANY_SECRETS, ANY_TWISTS, GROUPS, MOODS, PENALTIES, PK_LINES, PK_STYLES, SAYS, SCENES, TASKS, type DramaDiff, type DramaGroup, type DramaLevel, type DramaScene } from "../../../data/drama";
import { HOT_SCENES } from "../../../data/dramaHot";

/** the 辣 scenes of Dec 2, hotter than the spicy ones before: a 辣 table gets them first */
const HOTTEST = new Set(HOT_SCENES.map((x) => x.id));
import { CLASSICS, type ClassicScene, type ClassicSet } from "../../../data/dramaClassics";
import { hasScript } from "../../../data/dramaScriptIds";
import type { RoleScript } from "../../../data/dramaScripts";
import { READ_KINDS, READ_PASS, READINGS, readKind, type ReadKind, type ReadPiece, type ReadSet } from "../../../data/dramaReadings";
import { readSets } from "../../../data/dramaReadSets";
import type { T } from "../../../i18n";
import { DANMU, maskDanmu } from "../../dj/danmu";
import { cueAt, cuePlan, FREE_MS, STEPS, TURN_MS, type CuePlan } from "../../dramaCue";
import { isDress } from "../../../data/dramaSets";
import { both, cleanScene, hasText, IDEA_CHARS, IDEAS_EACH, IDEAS_MOST, MOST_ROLES } from "../../dramaScene";
import type { DramaCard, DramaView, PenaltyKind } from "../../protocol";
import { clean, intIn, t, type Api, type GameDef } from "../api";
import { CLIPS, clipRuns, clipsBriefly, type Clip } from "../../../data/dramaClips";
import { NG_WHYS } from "../../../data/dramaNg";
import { TWIST_S } from "../../../data/dramaTwistTimes";
import { BRIEF_MS, CALL_GAP, CALLS_EACH, GALA_AFTER_PAY, GALA_NOW, LAST_PAYS, NG_CAP, NG_REHEARSE, SAY_GAP, STAMP_AFTER, TOSS_GAP } from "../../dramaTimes";
import { castTeam, dealTeams, mostTeams, moveTo, newNg, NG_MIN, ngBegin, ngCall, ngCount, ngDone, ngEnd, ngOk, ngRoll, ngRow, ngTimer, ngView, ngWhy, teamOn, teamsNow, type Ng } from "./dramaNg";

/**
 * 戏精大赏 · Drama Queens. Each round a few players act: in a scene, one of them is secretly the
 * culprit (the other woman, the killer, the mole) and everyone has a private card and a secret
 * task; in a duel, two players say the same line in two styles. The audience then guesses the
 * culprit and gives each actor 1 to 5 stars for how convincing they were.
 *
 * Who acts: each player says whether they want to go on stage or just watch (`want`, kept from
 * one scene to the next). The scene fits the volunteers, one to eight of them; a scene for one is a
 * monologue, and the audience picks the actor's real secret out of three. Nobody volunteering,
 * a few of those who don't mind go up, whoever has acted least first. With nobody left watching,
 * the actors vote on each other (never on themselves).
 *
 * Small tables (Steve on Nov 12: one person can start): with fewer than three at the table a scene
 * is a monologue, one actor and the rest guessing (two on stage voting on each other would always
 * catch the culprit), and a written scene waits for three. One person alone plays monologues and
 * readings: nobody at the table can vote, so the room guesses out loud (the big screen shows the
 * three secrets), the host reveals the answer, and nobody scores (`quietReveal`).
 *
 * 名场面 (`classic`): famous film and TV moments, from a Chinese set or an English one (the host
 * picks); no culprit, the audience gives stars, like the duel. Or, `way` "ng", 不 NG 挑战 (Dec 24): in
 * teams, over again exactly as it was, against the clock (dramaNg.ts).
 *
 * 朗读 (`read`): one person reads a piece out loud, the way it asks (through tears, with a straight
 * face, as a breakup, a royal memorial...), from the Chinese internet, the English internet or a set
 * that works for both (the host picks, and can keep only some kinds). Volunteers take turns, whoever
 * has read least first. The audience gives stars: an average under three pays, five from everyone
 * takes the trophy. The lines reach the reader first, and every phone once the reading starts.
 *
 * Whose stories (`groups`): the host can pick any of the communities with scenes of their own
 * (Chinese, Canadian, South Asian, Filipino...). Their scenes come first; everyone's fill in when
 * they run out for the cast on stage. Other groups' scenes stay out.
 *
 * Points: a right guess 1; a culprit nobody pins 3; each actor their average stars, rounded.
 * The penalty: the actor(s) with the fewest stars, plus the culprit if caught, or else everyone
 * the culprit fooled. Best actor (most stars) takes a trophy.
 *
 * While a scene plays, the audience isn't just waiting for the vote (Steve on Nov 26: borrow from
 * the open-source party games). From improv's "New choice!" and its emotional calls, anyone
 * watching can call out twice an act (`call`): 换个说法, and whoever just spoke says it again
 * another way, or a mood for one actor to play on in (哭着演, 突然暴怒...). From Spyfall's
 * accusation, anyone watching can lock in their guess mid-scene, once (`lock`): it is their vote's
 * guess, no changing it after the twist, and if it's right it scores one more. The big screen shows
 * how many have locked in, never whom.
 *
 * Three levels (Steve on Nov 26: "看完之后根本不知道怎么去演，应当分三档"): 新手 (`starter`), where
 * every actor gets lines to read for each step (`data/dramaScripts.ts`, the way a 剧本杀 character
 * book or a murder-mystery party kit does it), so scenes with a script come first, then the easy
 * ones; 进阶 (`easy`), the story and hints in your own words; 高手 (`hard`), a role and a secret.
 *
 * 跟读 (Dec 21, "是否使用简单轻松易懂"): an act goes cue by cue (`shared/dramaCue.ts`), as karaoke
 * does. On a 新手 table each cue is one actor's line; in a reading, a line of the piece; in a duel,
 * whose go it is; otherwise the story's next step. Whoever is on stage (or the host) moves it on
 * (`cue`), the twist lands with the third step instead of on the clock, and after the last cue the
 * stage is free for a minute. The clock is only the most an act can take.
 *
 * 现编一出 (Dec 21): the table throws in ideas, and an AI writes the next scene from them, with every
 * line (`worker/aiScene.ts`: the host's phone asks for it and hands it over). The room keeps the ideas
 * and shows everyone how far the writer has got; the scene itself waits with the written ones.
 *
 * Players can write scenes too: one written at the table is played next (its writer on stage, so
 * they never guess their own story); the host's phone also brings scenes from the public library
 * (written by players, approved by the site's owner), which mix in with the built-in ones.
 */

type Mode = "show" | "pk" | "classic" | "read";
/** the table's level: 新手, 进阶, 高手 (a scene itself is easy or hard) */
type Diff = DramaView["diff"];
type Pen = "drink" | "move" | "prank";
type Want = "act" | "watch";
type Vote = { guess: string | null; stars: Record<string, number> };
type Call = NonNullable<DramaView["calls"]>[number];
/** A scene a player wrote: here at the table (`by` is their seat) or for the public library (`credit`). */
type Written = {
  id: string;
  scene: DramaScene;
  by: string | null;
  credit: string;
  /** 现编一出: written by the AI, from the ideas of these people */
  ideas?: string[];
};
/**
 * A famous scene's original on the big screen, worked from the phones. `n`: the clip, or its spare; `from`, `at`: how
 * far into the scene it was (the clip's own start is the player's to know: a spare starts elsewhere), and since when it
 * has been going from there; `say`: what the big screen says about it (it wants a tap
 * first, or it won't play); `left`: what was left of the time to read the cards.
 */
type Film = { n: number; paused: boolean; vol: number; from: number; at: number; say: "tap" | "bad" | null; left: number; /** times it has been moved on or back */ hops?: number };
/** 不 NG 挑战: a scene whose original is under this long (seconds) comes before a longer one, or one so short that it's a single person's line; and the least of it that makes a scene */
const NG_CLIP_S = 180;
const NG_LINE_S = 15;
const NG_LEAST_S = 4;
/** when the teams can be changed */
const BETWEEN = new Set<DramaView["phase"]>(["setup", "reveal", "end"]);
type S = {
  phase: DramaView["phase"];
  mode: Mode;
  level: DramaLevel;
  diff: Diff;
  pen: Pen;
  /** 旁白: a voice reads each act's premise, the twist, the calls and the awards (on the screen that plays the show) */
  voice: boolean;
  /** 名场面: each step is read out as the act gets to it (Dec 22; off, the actors read it off the phone) */
  steps?: boolean;
  /** 现场声: the story's own place, effects and music (Dec 23; off, the composed score as before) */
  scape?: boolean;
  /** when the act got to its third step, where a story's music turns (0: not yet) */
  turnedAt?: number;
  /** 看原片: the original is on, on the big screen (null: it isn't) */
  film?: Film | null;
  /** 名场面: for stars, or 不 NG 挑战; its teams, kept all night; how many the host wants; how many of its acts so far; the one on now */
  way?: "stars" | "ng";
  teams?: string[][];
  sides?: number;
  ngs?: number;
  ng?: Ng | null;
  /** when the act on now was dealt */
  dealtAt?: number;
  total: number;
  /** how many acts the host picked: three more at the curtain call add to `total`, not to this */
  plan: number;
  round: number;
  /** scene ids already played, so none comes back until the library runs out */
  used: string[];
  /** a built-in scene (its index), or a written one in `cur` */
  scene: number | null;
  cur: Written | null;
  /** written at this table, played first, in order */
  mine: Written[];
  /** from the public library, mixed in with the built-in scenes */
  lib: Written[];
  /** how many scenes have been written here (for their ids) */
  wn: number;
  /** 现编一出: on, the ideas waiting (numbered), and while the AI is at it, since when and what it has so far */
  own: boolean;
  /** what each phone reads, for the writer (each says so while 现编一出 is on) */
  tongues?: Record<string, "zh" | "en">;
  ideas: { n: number; by: string; text: string }[];
  ideaN: number;
  writing: { at: number; title: T | null; roles: { name: T; dress: string }[]; lines: number; of: number } | null;
  /** a generic secret for each role its writer left blank, and a generic twist */
  fill: Record<string, number>;
  twistPick: number;
  /** who wants to go on stage next, and who'd rather watch (no entry: either is fine) */
  want: Record<string, Want>;
  cast: string[];
  /** cast[i] plays roles[i] of the scene */
  roles: number[];
  /** a monologue: the order the audience sees the three secrets in (the true one is 0) */
  order: number[];
  /** 名场面: which set the host picked, and the famous scene on now (its index) */
  cset: ClassicSet;
  classic: number | null;
  /** whose stories come first (none: everyone's only) */
  groups: DramaGroup[];
  /** 朗读: which set the host picked, the kinds on (none: all), and the piece being read (its index) */
  rset: ReadSet;
  rkinds: ReadKind[];
  read: number | null;
  culprit: string | null;
  tasks: Record<string, number>;
  pk: { line: number; styles: Record<string, number> } | null;
  pkUsed: number[];
  /**
   * The act's penalty stamp, landing once the reveal has played: the game's own timer, so the host
   * can't move on under it (a delayed penalty the game couldn't see used to land on the next act's
   * cards when 下一幕 came quickly).
   */
  stamp: { ids: string[]; kind: PenaltyKind; note: T; say: T | null; at: number } | null;
  ready: string[];
  endsAt: number;
  /** 谢幕: when the awards open: once last place has paid, or almost at once with nobody to */
  galaAt?: number;
  actMs: number;
  twistAt: number;
  twisted: boolean;
  /** 跟读: the cue the act is on, and since when (past the last: the stage is free) */
  cue: number;
  cueSince: number;
  votes: Record<string, Vote>;
  /** 台下喊一嗓子: what the audience has called out this act (`mood` indexes `MOODS`) */
  calls: Call[];
  /** 当场识破: guesses locked in during the act (`at`: how far into it), binding at the vote */
  locks: Record<string, { guess: string; at: number }>;
  /**
   * 台下送花、扔番茄: the roses and tomatoes each actor has caught ([roses, tomatoes]), this act and
   * all night; how many of one person's throws at one actor have counted this act (`by>to>kind`);
   * when each person watching last threw and last sent a line
   */
  cheer: Record<string, [number, number]>;
  night: Record<string, [number, number]>;
  given: Record<string, number>;
  tossAt: Record<string, [number, number]>;
  /** when a throw last went out with the view (and so was stored) */
  tossSent: number;
  /** 飘弹幕: the act's latest lines from the house, numbered so a screen flies each one once */
  says: Say[];
  sayN: number;
  /** 谢幕: the night's acts, as they were revealed (the awards and the credits) */
  acts: ActLog[];
  /** 客厅日报: the number of tonight's next paper, from one of the night's own (null: none yet) */
  press: number | null;
  result: DramaView["result"];
  scores: Record<string, number>;
  acted: Record<string, number>;
  awards: Record<string, number>;
};

/*
 * The most an act runs (Steve, Nov 12: every scene at least five minutes, a reading at least
 * three); the actors or the host call cut as soon as it's done. A scene, a monologue too: five
 * minutes, six when it's hard, half a minute more for each actor past four. A duel: five. A famous
 * scene: five, half a minute more for each actor past two. A reading: five too, since it ends by itself
 * at the last word (Dec 22; the longest piece takes under two minutes out loud, and some like to take their time).
 */
const ACT_MS: Record<Diff, number> = { starter: 300_000, easy: 300_000, hard: 360_000 };
/** the scenes' difficulty a table's level leans on (新手 plays the easy ones, with lines) */
const sceneDiff = (s: S): DramaDiff => (s.diff === "hard" ? "hard" : "easy");
const PER_ACTOR_MS = 30_000;
const PK_MS = 300_000;
const CLASSIC_MS = 300_000;
const READ_MS = 300_000;
const VOTE_MS = 50_000;
/** 看原片: the longest sketch is under thirteen minutes; and then a while to read the cards again */
const FILM_MS = 15 * 60_000;
const AFTER_FILM_MS = 40_000;
/** how loud it starts, of 100 (there's room to turn it up) */
const FILM_VOL = 70;
/** 退 10 秒, 进 10 秒: a line once more, or past the titles; never so far on that it's over at once, seconds */
const FILM_HOP_S = 10;
const FILM_TAIL_S = 2;
/**
 * 台下送花、扔番茄、飘弹幕 (how often: dramaTimes.ts): one person's roses (or tomatoes) at one actor count
 * TOSS_COUNTS times an act; more still fly. The act keeps its latest SAY_KEEP lines.
 */
const TOSS_COUNTS = 12;
/** a throw goes out with the view at least this often, so the counts are stored if the room sleeps */
const TOSS_KEEP = 10_000;
const SAY_KEEP = 12;
type Say = NonNullable<DramaView["says"]>[number];
type ActLog = NonNullable<DramaView["acts"]>[number];
/** the most acts a night keeps for the credits (a long night: the first ones go) */
const ACTS_KEPT = 40;

/** Someone watching the scene on now, or its reveal: at the table, not on stage. */
const inHouse = (s: S, pid: string, api: Api) => (s.phase === "act" || s.phase === "reveal") && api.has(pid) && !s.cast.includes(pid);

/** A line of one's own for the stage: one line, no invisible marks, the worst words starred out. */
function ownWords(text: unknown, most: number = DANMU.chars): string {
  const raw = typeof text === "string" ? text.replace(/[\r\n\t]+/g, " ") : "";
  const line = clean(raw, most * 4).replace(/[​-‏‪-‮⁠-⁩﻿]/g, "");
  return maskDanmu(Array.from(line).slice(0, most).join("").trim());
}
/** the most on stage at once */
export const MAX_CAST = 8;
/** 现编一出: the writer never takes this long: past it, nobody is writing (the host's phone went away) */
const WRITING_MS = 95_000;

/**
 * How many act at once when nobody has volunteered: at least two, and keep two people watching
 * once the table allows (up to six on stage for a big table).
 */
export function castSize(n: number) {
  return Math.max(2, Math.min(6, n - 2));
}

/** The cast sizes a scene plays with: every role, or from `min` (the roles it can't do without) up. */
export function sceneSizes(sc: DramaScene): [number, number] {
  const hi = sc.roles.length;
  return [Math.max(1, Math.min(hi, sc.min ?? hi)), hi];
}

/** One scene the table could play: built in (its index) or written. */
type Option = { s: DramaScene; i: number | null; w: Written | null };

/** The scene on now, wherever it came from. */
function current(s: S): DramaScene | null {
  if (s.cur) return s.cur.scene;
  return s.scene !== null ? SCENES[s.scene] : null;
}

/** A monologue: one actor, and three secrets for the audience to choose from. */
const isSolo = (sc: DramaScene | null) => !!sc && sc.roles.length === 1 && (sc.secrets?.length ?? 0) >= 2;

/**
 * A scene for `lo` to `hi` actors: one not played yet at the table's difficulty, else at the other,
 * else one played before. Nothing written for that many (a last resort): the nearest in size. A
 * spicy table plays every spicy scene before an all-ages one. `k`: how many it is played with.
 */
function pickScene(s: S, lo: number, hi: number, api: Api): Option & { k: number } {
  // the host's groups' scenes and everyone's (another group's stay out)
  const groups = s.groups ?? [];
  const all: Option[] = [...SCENES.map((x, i) => ({ s: x, i, w: null })), ...s.lib.map((w) => ({ s: w.scene, i: null, w }))].filter((o) => !o.s.group || groups.includes(o.s.group));
  const key = (o: Option) => o.w?.id ?? o.s.id;
  const level = all.filter((o) => s.level === "spicy" || o.s.level === "all");
  const fits = (o: Option) => {
    const [a, b] = sceneSizes(o.s);
    return a <= hi && b >= lo;
  };
  // the groups' scenes first, then everyone's
  const tiers = groups.length ? [level.filter((o) => !!o.s.group), level.filter((o) => !o.s.group)] : [level];
  // the table's level first: 新手 the scenes with lines to read, then the easy ones, then the rest
  const want = sceneDiff(s);
  const rank = (o: Option) => (s.diff === "starter" && !o.w && hasScript(o.s.id) ? 0 : o.s.diff === want ? 1 : 2);
  const ranks = s.diff === "starter" ? [0, 1, 2] : [1, 2];
  const at = (tier: Option[], r: number) => tier.filter((o) => rank(o) === r && fits(o));
  const fresh = (list: Option[]) => list.filter((o) => !s.used.includes(key(o)));
  const again = (list: Option[]) => {
    // all of them played: start them over
    s.used = s.used.filter((id) => !list.some((o) => key(o) === id));
    return list;
  };
  let list: Option[] = [];
  // a spicy table: a spicy scene not played yet, at any rank, before anything all-ages
  const hot = (l: Option[]) => (s.level === "spicy" ? l.filter((o) => o.s.level === "spicy") : []);
  for (const tier of tiers) {
    for (const r of ranks) {
      list = hot(fresh(at(tier, r)));
      if (list.length) break;
    }
    if (list.length) break;
  }
  // of those, the hottest (Dec 2) first
  if (list.some((o) => HOTTEST.has(o.s.id))) list = list.filter((o) => HOTTEST.has(o.s.id));
  for (const tier of tiers) {
    if (list.length) break;
    for (const r of ranks) {
      list = fresh(at(tier, r));
      if (list.length) break;
    }
  }
  for (const tier of tiers) {
    if (list.length) break;
    const r = ranks.find((x) => at(tier, x).length);
    if (r !== undefined) list = again(at(tier, r));
  }
  if (!list.length) {
    const pool = level.length ? level : all;
    const gap = (o: Option) => {
      const [a, b] = sceneSizes(o.s);
      return a > hi ? a - hi : lo - b;
    };
    const best = Math.min(...pool.map(gap));
    list = pool.filter((o) => gap(o) === best);
  }
  if (hot(list).length) list = hot(list);
  const pick = list[api.int(list.length)];
  if (!s.used.includes(key(pick))) s.used.push(key(pick));
  // as many as the scene takes, within what the table offers (a last resort: fewer than it needs)
  return { ...pick, k: Math.min(sceneSizes(pick.s)[1], hi) };
}

/** Which of a scene's roles are on with `k` actors: the ones it can't do without, then any of the rest. */
function rolesFor(sc: DramaScene, k: number, api: Api): number[] {
  const all = sc.roles.map((_, i) => i);
  const [lo, hi] = sceneSizes(sc);
  if (k >= hi) return all;
  if (k >= lo) return [...all.slice(0, lo), ...api.shuffle(all.slice(lo)).slice(0, k - lo)].sort((a, b) => a - b);
  // fewer actors than it needs (a last resort): any k of its roles
  return api.shuffle(all).slice(0, k).sort((a, b) => a - b);
}

/** Whoever has acted least goes first (ties at random). */
function byTurns(s: S, ids: string[], api: Api): string[] {
  const out = api.shuffle(ids);
  out.sort((a, b) => (s.acted[a] ?? 0) - (s.acted[b] ?? 0));
  return out;
}

/** Who said they want to act, and who doesn't mind either way (the rest only watch). */
function lineup(s: S, api: Api) {
  const ids = api.ids();
  // (a table that started before players could choose has no choices yet)
  const want = s.want ?? {};
  return { ids, vol: ids.filter((p) => want[p] === "act"), free: ids.filter((p) => !want[p]) };
}

/**
 * The next scene written at this table that can be played now: its writer (if it has one here) and
 * enough others. Under three at the table everyone but the actor guesses, so only a monologue goes on.
 * `turns` false only counts them (a view mustn't roll dice).
 */
function nextWritten(s: S, api: Api, turns = true): { w: Written; order: string[] } | null {
  const { ids, vol, free } = lineup(s, api);
  const few = ids.length < 3;
  const w = s.mine.find((x) => !s.used.includes(x.id) && (!few || isSolo(x.scene)));
  if (!w) return null;
  // its writer is always on stage (so nobody guesses a story they wrote), then the volunteers
  const writer = w.by && ids.includes(w.by) ? w.by : null;
  const sort = (list: string[]) => (turns ? byTurns(s, list, api) : list);
  const order = [...(writer ? [writer] : []), ...sort(vol.filter((p) => p !== writer)), ...sort(free.filter((p) => p !== writer))];
  return order.length >= Math.min(2, w.scene.roles.length) ? { w, order: order.slice(0, w.scene.roles.length) } : null;
}

/**
 * Who goes on next, for the setup and reveal screens: `lo` to `hi` actors (the same number, once
 * anyone has volunteered), or `ok` false when nobody can (everyone only wants to watch).
 */
function upNext(s: S, api: Api): { lo: number; hi: number; ok: boolean; auto: boolean } {
  const { ids, vol, free } = lineup(s, api);
  // everybody's in a team: only a matter of how many there are
  if (inTeams(s)) return { lo: 2, hi: 2, ok: ids.length >= NG_MIN, auto: false };
  if (s.mode === "pk") return { lo: 2, hi: 2, ok: vol.length + free.length >= 2, auto: !vol.length };
  // one reader at a time
  if (s.mode === "read") return { lo: 1, hi: 1, ok: vol.length + free.length >= 1, auto: !vol.length };
  if (s.mode === "classic") {
    // famous scenes take two at the table (one person alone plays monologues and readings)
    if (ids.length < 2) return { lo: 1, hi: 1, ok: false, auto: true };
    // as many as the biggest famous scene takes
    const most = Math.max(...classicPool(s).map((c) => c.roles.length));
    if (vol.length) {
      const k = Math.min(most, vol.length);
      return { lo: k, hi: k, ok: true, auto: false };
    }
    const hi = Math.min(castSize(ids.length), free.length, most);
    return { lo: Math.min(2, hi), hi, ok: hi > 0, auto: true };
  }
  // fewer than three at the table: one acts a monologue, the rest guess
  const few = ids.length < 3;
  const w = nextWritten(s, api, false);
  if (w) return { lo: w.order.length, hi: w.order.length, ok: true, auto: false };
  if (vol.length) {
    const k = few ? 1 : Math.min(MAX_CAST, vol.length);
    return { lo: k, hi: k, ok: true, auto: false };
  }
  const hi = Math.min(few ? 1 : castSize(ids.length), free.length);
  return { lo: Math.min(2, hi), hi, ok: hi > 0, auto: true };
}

/** 不 NG 挑战 is what's on. */
const inTeams = (s: S) => s.mode === "classic" && s.way === "ng";

/** The famous scenes this table can draw: the host's set, at its spice level. */
function classicPool(s: S): ClassicScene[] {
  const set = s.cset ?? "zh";
  const pool = CLASSICS.filter((c) => c.set === set && (s.level === "spicy" || c.level === "all"));
  return pool.length ? pool : CLASSICS.filter((c) => c.set === set);
}

/** A famous scene for `lo` to `hi` actors, not played yet if there's one left; `k`: how many play it. */
function pickClassic(s: S, lo: number, hi: number, api: Api): { i: number; k: number } {
  const pool = classicPool(s).map((c) => ({ c, i: CLASSICS.indexOf(c) }));
  const fits = pool.filter(({ c }) => Math.min(c.min ?? c.roles.length, c.roles.length) <= hi && c.roles.length >= lo);
  let list = fits.length ? fits : pool;
  // a spicy table plays the spicy ones first
  const hot = list.filter(({ c }) => s.level === "spicy" && c.level === "spicy" && !s.used.includes(c.id));
  if (hot.length) list = hot;
  let fresh = list.filter(({ c }) => !s.used.includes(c.id));
  if (!fresh.length) {
    s.used = s.used.filter((id) => !list.some(({ c }) => c.id === id));
    fresh = list;
  }
  const pick = fresh[api.int(fresh.length)];
  s.used.push(pick.c.id);
  return { i: pick.i, k: Math.max(1, Math.min(pick.c.roles.length, hi)) };
}

/**
 * One for teams of `size` (the smallest of them) to do over again: a part for two at least and for as many of them as
 * there can be, and an original short enough to learn. `k`: how many parts.
 */
function pickNg(s: S, size: number, api: Api): { i: number; k: number } {
  const parts = (c: ClassicScene) => Math.min(c.roles.length, size);
  const pool = classicPool(s).filter((c) => parts(c) >= Math.max(2, c.min ?? c.roles.length));
  const brief = (c: ClassicScene) => {
    const runs = clipRuns(clipsBriefly(c.id, NG_CLIP_S)[0]) ?? 999;
    return runs >= NG_LINE_S && runs <= NG_CLIP_S;
  };
  const fresh = (list: ClassicScene[]) => list.filter((c) => !s.used.includes(c.id));
  let list = fresh(pool.filter(brief));
  if (!list.length) list = fresh(pool);
  if (!list.length) {
    s.used = s.used.filter((id) => !pool.some((c) => c.id === id));
    list = pool.filter(brief);
  }
  // a spicy table plays the spicy ones first
  const hot = list.filter((c) => s.level === "spicy" && c.level === "spicy");
  if (hot.length) list = hot;
  const most = Math.max(...list.map(parts));
  list = list.filter((c) => parts(c) === most);
  const pick = list[api.int(list.length)];
  s.used.push(pick.id);
  return { i: CLASSICS.indexOf(pick), k: most };
}

/** The famous scene's original: in 不 NG 挑战 one short enough to learn first, if there is one. */
const clipsOf = (s: S): Clip[] => (s.classic === null ? [] : ((s.ng ? clipsBriefly(CLASSICS[s.classic].id, NG_CLIP_S) : CLIPS[CLASSICS[s.classic].id]) ?? []));

/** 不 NG 挑战: the team whose go it is, on stage. */
function takeStage(s: S) {
  const ng = s.ng;
  const cast = ng ? (ng.casts[teamOn(ng)] ?? []) : [];
  s.cast = cast.filter((p): p is string => !!p);
  s.roles = cast.flatMap((p, j) => (p ? [ng!.roles[j]] : []));
}

/** The teams still to say they're ready have nobody left in them. */
const allReady = (s: S, api: Api) => !!s.ng && (s.teams ?? []).every((t, k) => s.ng!.ready.includes(k) || !t.some((p) => api.has(p)));

/** The pieces this table can draw: the host's set and kinds, at its spice level (too few: the whole set). */
function readPool(s: S): ReadPiece[] {
  const set = s.rset ?? "zh";
  const kinds = s.rkinds ?? [];
  const inSet = READINGS.filter((r) => r.set === set);
  const pool = inSet.filter((r) => (!kinds.length || kinds.includes(r.kind)) && (s.level === "spicy" || r.level === "all"));
  return pool.length ? pool : inSet;
}

/**
 * A piece not read yet at this table, from the kind read least so far (so the kinds take turns);
 * all of them read, they start over. Its index in `READINGS`.
 */
function pickReading(s: S, api: Api): number {
  const pool = readPool(s);
  let fresh = pool.filter((r) => !s.used.includes(r.id));
  if (!fresh.length) {
    s.used = s.used.filter((id) => !pool.some((r) => r.id === id));
    fresh = pool;
  }
  // a spicy table reads the spicy pieces first
  const hot = fresh.filter((r) => s.level === "spicy" && r.level === "spicy");
  if (hot.length) fresh = hot;
  const read = (k: ReadKind) => s.used.filter((id) => pool.some((r) => r.id === id && r.kind === k)).length;
  const least = Math.min(...fresh.map((r) => read(r.kind)));
  const list = fresh.filter((r) => read(r.kind) === least);
  const pick = list[api.int(list.length)];
  s.used.push(pick.id);
  return READINGS.indexOf(pick);
}

/** A famous scene's parts for `k` actors: the ones it can't do without, then any of the rest. */
function rolesForClassic(c: ClassicScene, k: number, api: Api): number[] {
  const all = c.roles.map((_, i) => i);
  const lo = Math.min(c.min ?? all.length, all.length);
  if (k >= all.length) return all;
  if (k >= lo) return [...all.slice(0, lo), ...api.shuffle(all.slice(lo)).slice(0, k - lo)].sort((a, b) => a - b);
  return all.slice(0, k);
}

/** `tv`: there's a big screen (不 NG 挑战 begins with the original, on it). */
function newRound(s: S, api: Api, tv = false) {
  closeAct(s);
  s.votes = {};
  s.calls = [];
  s.locks = {};
  s.cheer = {};
  s.given = {};
  s.tossAt = {};
  s.says = [];
  s.ready = [];
  s.result = null;
  s.twisted = false;
  s.twistAt = 0;
  s.cue = 0;
  s.cueSince = 0;
  s.turnedAt = 0;
  s.tasks = {};
  s.culprit = null;
  s.pk = null;
  s.scene = null;
  s.cur = null;
  s.fill = {};
  s.roles = [];
  s.order = [];
  s.classic = null;
  s.read = null;
  s.ng = null;
  // (a scene that has been played keeps its name for the list, not its script: it's the bulk of the table)
  for (const w of s.mine) if (s.used.includes(w.id)) delete w.scene.lines;
  const { ids, vol, free } = lineup(s, api);
  if (s.mode === "read") {
    // one reader: a volunteer, else one of those who don't mind; whoever has read least first
    s.cast = byTurns(s, vol.length ? vol : free, api).slice(0, 1);
    s.read = pickReading(s, api);
  } else if (inTeams(s)) {
    // every team does the same one, with as many of its parts as the smallest has people for
    const teams = (s.teams = teamsNow(s.teams ?? [], ids, s.sides));
    const pick = pickNg(s, Math.min(...teams.map((x) => x.length)), api);
    s.classic = pick.i;
    s.ng = newNg(teams.map((x) => castTeam(x, pick.k, s.acted, api)), rolesForClassic(CLASSICS[pick.i], pick.k, api), s.ngs ?? 0, api.now);
    s.ngs = (s.ngs ?? 0) + 1;
    takeStage(s);
  } else if (s.mode === "classic") {
    // a famous scene for the volunteers (as many as it takes), else a few of those who don't mind
    const most = Math.max(...classicPool(s).map((c) => c.roles.length));
    const people = byTurns(s, vol.length ? vol : free, api);
    const hi = Math.min(vol.length ? vol.length : Math.min(castSize(ids.length), people.length), most);
    const pick = pickClassic(s, vol.length ? hi : Math.min(2, hi), hi, api);
    s.classic = pick.i;
    s.roles = rolesForClassic(CLASSICS[pick.i], pick.k, api);
    s.cast = api.shuffle(people.slice(0, s.roles.length));
  } else if (s.mode === "pk") {
    s.cast = [...byTurns(s, vol, api), ...byTurns(s, free, api)].slice(0, 2);
    let lines = PK_LINES.map((_, i) => i).filter((i) => !s.pkUsed.includes(i));
    if (!lines.length) {
      s.pkUsed = [];
      lines = PK_LINES.map((_, i) => i);
    }
    const line = lines[api.int(lines.length)];
    s.pkUsed.push(line);
    // a spicy table: two spicy styles (while there are two)
    const ok = PK_STYLES.map((x, i) => ({ x, i })).filter(({ x }) => (s.level === "spicy" ? x.level === "spicy" : x.level === "all"));
    const styles = api.shuffle(ok.length >= 2 ? ok : PK_STYLES.map((x, i) => ({ x, i })).filter(({ x }) => s.level === "spicy" || x.level === "all")).slice(0, 2);
    s.pk = { line, styles: Object.fromEntries(s.cast.map((pid, j) => [pid, styles[j % styles.length].i])) };
  } else {
    // a scene written here tonight goes first; else one for the volunteers, all of them (up to
    // eight); else two to a few of those who don't mind. Fewer than three at the table: a monologue
    const few = ids.length < 3;
    const mine = nextWritten(s, api);
    let pick: Option & { k: number };
    let people: string[];
    if (mine) {
      s.used.push(mine.w.id);
      pick = { s: mine.w.scene, i: null, w: mine.w, k: mine.order.length };
      people = mine.order;
    } else if (vol.length) {
      const k = few ? 1 : Math.min(MAX_CAST, vol.length);
      pick = pickScene(s, k, k, api);
      people = byTurns(s, vol, api);
    } else {
      const hi = Math.min(few ? 1 : castSize(ids.length), free.length);
      pick = pickScene(s, Math.min(2, hi), hi, api);
      people = byTurns(s, free, api);
    }
    const scene = pick.s;
    s.scene = pick.i;
    s.cur = pick.w;
    s.roles = rolesFor(scene, pick.k, api);
    s.cast = api.shuffle(people.slice(0, s.roles.length));
    s.culprit = s.cast[api.int(s.cast.length)];
    const tasks = api.shuffle(TASKS[sceneDiff(s)].map((_, i) => i));
    s.cast.forEach((pid, j) => (s.tasks[pid] = tasks[j % tasks.length]));
    if (isSolo(scene)) s.order = api.shuffle(scene.secrets!.map((_, i) => i));
    else {
      // a role whose writer left its secret blank gets a generic one (no two the same)
      const secrets = api.shuffle(ANY_SECRETS.map((_, i) => i));
      s.cast.forEach((pid, j) => {
        if (!hasText(scene.roles[s.roles[j]].alibi)) s.fill[pid] = secrets[j % secrets.length];
      });
    }
    s.twistPick = api.int(ANY_TWISTS.length);
  }
  for (const pid of onIt(s)) s.acted[pid] = (s.acted[pid] ?? 0) + 1;
  s.phase = "brief";
  s.dealtAt = api.now;
  s.film = null;
  api.clear("film");
  s.endsAt = api.now + (s.ng ? NG_REHEARSE : BRIEF_MS);
  api.timer("brief", s.endsAt);
  api.fx("card");
  if (s.ng && tv) openFilm(s, api);
}

/** 不 NG 挑战: someone in the team that's on, whether they have a part or not. */
const onNow = (s: S, pid: string) => !!s.ng && (s.teams?.[teamOn(s.ng)] ?? []).includes(pid);

/** Everybody with a part in the act on now (不 NG 挑战: in any of the teams). */
const onIt = (s: S): string[] => (s.ng ? s.ng.casts.flat().filter((p): p is string => !!p) : s.cast);

/** 看原片: up it goes, on the big screen, and whoever is reading a card has all the time they had. */
function openFilm(s: S, api: Api) {
  if (s.film || !clipsOf(s).length) return;
  s.film = { n: 0, paused: false, vol: FILM_VOL, from: 0, at: api.now, say: null, left: s.phase === "brief" ? s.endsAt - api.now : 0 };
  if (s.phase === "brief") api.clear("brief");
  api.timer("film", api.now + FILM_MS);
}
/** How far into the scene it is, seconds. */
const filmAt = (f: Film, now: number) => f.from + (f.paused ? 0 : Math.max(0, now - f.at) / 1000);

/** 看原片 is over: whoever was reading a card has a while more, and if they've all read theirs, up goes the curtain. */
function closeFilm(s: S, api: Api) {
  const f = s.film;
  if (!f) return;
  s.film = null;
  api.clear("film");
  if (s.phase !== "brief") return;
  if (s.ng ? allReady(s, api) : s.cast.every((c) => s.ready.includes(c) || !api.has(c))) return startAct(s, api);
  s.endsAt = api.now + Math.max(f.left, AFTER_FILM_MS);
  api.timer("brief", s.endsAt);
}
/** 剧情反转 has the stage from its sting (a second) until the narrator has said it, and a breath after. */
const holdFor = (secs: number) => Math.max(6000, Math.round(1000 + secs * 1000 + 600));

/** The act on now has lines for its actors to read: written with it, or a 新手 table and a scene with a script. */
function scripted(s: S): boolean {
  const scene = current(s);
  return s.mode === "show" && !!scene && (!!scene.lines || (s.diff === "starter" && !s.cur && hasScript(scene.id)));
}

/** A role's script for the cast it's played with: whom each question is for, by their place on stage (left out if they aren't on). */
function onStage(r: RoleScript, on: number[]): RoleScript {
  return { trait: r.trait, steps: r.steps.map(({ say, ask, to }) => ({ say, ask, ...(to !== undefined && on.includes(to) ? { to: on.indexOf(to) } : {}) })) };
}

/** 跟读: how the act on now is cut into cues. */
function plan(s: S): CuePlan {
  return cuePlan({ mode: s.mode, cast: s.cast.length, script: scripted(s), lines: s.mode === "read" && s.read !== null ? READINGS[s.read].lines.length : undefined });
}

/**
 * The most the act runs: a duel, a famous scene, a monologue, or a scene, longer for a big cast; a
 * scripted one, time for every turn and the free minute after them.
 */
function actLength(s: S): number {
  if (s.ng) return NG_CAP;
  if (s.mode === "pk") return PK_MS;
  if (s.mode === "read") return READ_MS;
  if (s.mode === "classic") return CLASSIC_MS + Math.max(0, s.cast.length - 2) * PER_ACTOR_MS;
  const most = ACT_MS[s.diff] + Math.max(0, s.cast.length - 4) * PER_ACTOR_MS;
  return scripted(s) ? Math.max(most, plan(s).n * TURN_MS + FREE_MS) : most;
}

/** The twist lands (once): on its cue, or on the clock at a table that isn't using the cues. */
function twist(s: S, api: Api) {
  if (s.twisted || s.mode !== "show") return;
  api.clear("twist");
  s.twisted = true;
  s.turnedAt ||= api.now;
  api.fx("reveal");
}

/** 朗读: the music turns as the reader gets to the line the piece turns on (data/dramaReadSets.ts). */
function readTurns(s: S, api: Api) {
  const turn = s.read === null ? 0 : (readSets().get(READINGS[s.read].id)?.turn ?? 0);
  if (turn && s.cue >= turn - 1) s.turnedAt ||= api.now;
}

/**
 * 跟读: on to the next cue (`by` 1) or back to the one before (-1), over anyone who has left the table.
 * The twist lands on its cue. After the last one a reading or a duel is over, and a scene has a
 * minute more to go on in its own words.
 */
function moveCue(s: S, api: Api, by: 1 | -1) {
  const p = plan(s);
  const here = (i: number) => {
    const { who } = cueAt(p.kind, i, s.cast.length);
    return who === null || api.has(s.cast[who]);
  };
  let to = s.cue + by;
  while (to >= 0 && to < p.n && !here(to)) to += by;
  if (to < 0 || to > p.n) return;
  s.cue = to;
  s.cueSince = api.now;
  if (p.twist !== null && to >= p.twist) twist(s, api);
  // (a famous scene has no twist: its music turns with its third step; a reading's where the piece itself turns)
  if (p.kind === "beat" && to >= STEPS / 2) s.turnedAt ||= api.now;
  if (p.kind === "read") readTurns(s, api);
  if (to < p.n) return;
  if (p.kind === "read" || p.kind === "turn") startVote(s, api);
  else if (s.endsAt > api.now + FREE_MS) {
    s.actMs -= s.endsAt - (api.now + FREE_MS);
    s.endsAt = api.now + FREE_MS;
    api.timer("act", s.endsAt);
  }
}

function startAct(s: S, api: Api) {
  api.clear("brief");
  api.clear("film");
  s.film = null;
  s.phase = "act";
  s.actMs = actLength(s);
  s.endsAt = api.now + s.actMs;
  s.cue = 0;
  s.cueSince = api.now;
  s.turnedAt = 0;
  // 不 NG 挑战 has clocks of its own: the first team gets into place
  if (s.ng) {
    if (!ngBegin(s.ng, api)) return ngReveal(s, api);
    takeStage(s);
    api.fx("start");
    return;
  }
  api.timer("act", s.endsAt);
  if (s.mode === "show") {
    s.twistAt = api.now + Math.round(s.actMs / 2);
    api.timer("twist", s.twistAt);
  }
  api.fx("start");
}

function audience(s: S, api: Api) {
  return api.ids().filter((pid) => !s.cast.includes(pid));
}

/** With nobody left in the audience, the actors vote on each other. */
const peerVote = (s: S, api: Api) => s.cast.length > 1 && audience(s, api).length === 0;

/** Who votes: the audience, or else the actors still at the table. */
function voters(s: S, api: Api): string[] {
  return peerVote(s, api) ? s.cast.filter((pid) => api.has(pid)) : audience(s, api);
}

function startVote(s: S, api: Api) {
  api.clear("act");
  api.clear("twist");
  s.twisted = s.mode === "show";
  // nobody here can vote (one person, alone on stage): a reading ends on the applause; a monologue
  // still leaves the room its guess, out loud, until the host reveals it
  if (!voters(s, api).length && s.mode !== "show") {
    quietReveal(s, api);
    return;
  }
  s.phase = "vote";
  s.votes = {};
  s.endsAt = api.now + VOTE_MS;
  api.timer("vote", s.endsAt);
  api.fx("timeup");
}

function everyoneVoted(s: S, api: Api) {
  const vs = voters(s, api);
  return vs.length > 0 && vs.every((pid) => s.votes[pid]);
}

function penaltyText(s: S, api: Api): T | null {
  if (s.pen === "drink") return null;
  // a spicy table's forfeits are the spicy ones
  const list = s.pen === "move" ? PENALTIES.move[sceneDiff(s)] : s.level === "spicy" && PENALTIES.prank.spicy.length ? PENALTIES.prank.spicy : PENALTIES.prank.all;
  return list[api.int(list.length)];
}

function card(s: S, pid: string): DramaCard | null {
  if (!s.cast.includes(pid)) return null;
  if (s.mode === "pk" && s.pk) return { secret: PK_STYLES[s.pk.styles[pid]].s, culprit: false, task: t("", "") };
  // a famous scene or a reading keeps nothing secret: the part (or the piece) is on every phone
  if (s.mode === "classic" || s.mode === "read") return { secret: t("", ""), culprit: false, task: t("", "") };
  const scene = current(s);
  if (!scene) return null;
  // with lines to say there's no secret task on top
  const task = s.diff === "starter" || scene.lines ? t("", "") : TASKS[sceneDiff(s)][s.tasks[pid] ?? 0];
  // a monologue: the actor's real secret, and what to do about it
  if (isSolo(scene)) return { secret: scene.culpritCard, culprit: false, task };
  const role = scene.roles[s.roles[s.cast.indexOf(pid)]];
  const culprit = s.culprit === pid;
  const alibi = hasText(role.alibi) ? role.alibi : ANY_SECRETS[s.fill[pid] ?? 0];
  return { secret: culprit ? scene.culpritCard : alibi, culprit, task };
}

/** The twist: the writer's, or a generic one. */
function twistOf(s: S, scene: DramaScene): T {
  return hasText(scene.twist) ? scene.twist : ANY_TWISTS[s.twistPick % ANY_TWISTS.length];
}

/** What a written scene arrives as from a phone (the form, the AI writer, or the public library). */
function written(raw: unknown, id: string, by: string | null, credit: string): Written | null {
  const r = cleanScene(raw);
  if ("error" in r) return null;
  return { id, scene: { ...r.scene, id }, by, credit };
}

/** A long night keeps the table small: past sixteen, the oldest played scenes go. */
function trimmed(s: S, list: Written[]): Written[] {
  const out = [...list];
  while (out.length > 16) {
    const old = out.findIndex((x) => s.used.includes(x.id) && x.id !== s.cur?.id);
    if (old < 0) break;
    out.splice(old, 1);
  }
  return out;
}

/** A monologue's answer: where the true secret sits in the order the audience saw. */
const answerOf = (s: S) => (s.order?.length ? s.order.indexOf(0) : null);

/** The act on now, by name: the scene, the famous scene, the piece read, or the duel's line. */
function actTitle(s: S): T {
  const sc = current(s);
  if (s.mode === "show" && sc) return sc.title;
  if (s.mode === "classic" && s.classic !== null) return CLASSICS[s.classic].title;
  if (s.mode === "read" && s.read !== null) return READINGS[s.read].title;
  return PK_LINES[s.pk?.line ?? 0];
}

/** Who plays whom in the act on now (the view's cast, without the directions). */
function parts(s: S): { pid: string; role: T; dress?: string }[] {
  const sc = current(s);
  const cl = s.mode === "classic" && s.classic !== null ? CLASSICS[s.classic] : null;
  const rd = s.mode === "read" && s.read !== null ? READINGS[s.read] : null;
  return s.cast.map((pid, j) => ({
    pid,
    role: sc ? sc.roles[s.roles[j]].name : cl ? cl.roles[s.roles[j]].name : rd ? (readKind(rd.kind)?.name ?? t("朗读", "Reading")) : s.pk ? PK_STYLES[s.pk.styles[pid]].s : t("", ""),
    // (现编一出: the AI picks a costume for each; a reading has its reader's)
    ...(sc?.roles[s.roles[j]].dress ? { dress: sc.roles[s.roles[j]].dress } : rd ? { dress: readSets().get(rd.id)?.dress } : {}),
  }));
}

/** The act just revealed goes into the night's log, for the curtain call. */
function logAct(s: S, entry: Omit<ActLog, "mode" | "title" | "cast" | "palace" | "culprit" | "cheer" | "by" | "credit"> & { cast?: ActLog["cast"] }) {
  const sc = s.mode === "show" ? current(s) : null;
  const cl = s.mode === "classic" && s.classic !== null ? CLASSICS[s.classic] : null;
  const rd = s.mode === "read" && s.read !== null ? READINGS[s.read] : null;
  s.acts.push({
    mode: s.mode,
    title: actTitle(s),
    cast: parts(s),
    ...(current(s)?.kind === "palace" ? { palace: true } : {}),
    culprit: s.mode === "show" ? s.culprit : null,
    // (for its front page)
    ...(sc ? { label: sc.culprit, setup: sc.setup, set: { scene: sc.art ?? sc.id, kind: sc.kind, ...(sc.group ? { group: sc.group } : {}) }, ...(s.twisted ? { twist: twistOf(s, sc) } : {}) } : {}),
    ...(cl ? { setup: cl.setup, show: cl.show } : {}),
    ...(rd ? { set: { kind: rd.kind, scene: readSets().get(rd.id)?.set } } : {}),
    cheer: s.cheer,
    by: s.cur?.by ?? null,
    credit: s.cur && !s.cur.by ? s.cur.credit : null,
    ...entry,
  });
  if (s.acts.length > ACTS_KEPT) s.acts.splice(0, s.acts.length - ACTS_KEPT);
}

/** 客厅日报: the number of this act's paper. */
function nextPaper(s: S, api: Api): number {
  const n = s.press ?? api.int(10_000);
  s.press = n + 1;
  return n;
}

/** The bows are over: the roses and tomatoes thrown at them go into the act's log too. */
function closeAct(s: S) {
  const last = s.acts[s.acts.length - 1];
  if (last && s.phase === "reveal") last.cheer = { ...s.cheer };
}

function reveal(s: S, api: Api) {
  api.clear("vote");
  const vs = voters(s, api);
  const solo = isSolo(current(s));
  const counts: Record<string, number> = {};
  const sums: Record<string, { n: number; sum: number }> = {};
  for (const pid of s.cast) sums[pid] = { n: 0, sum: 0 };
  // the votes for each suspect, or in a monologue for each of the three secrets
  if (solo) s.order.forEach((_, i) => (counts[String(i)] = 0));
  else for (const pid of s.cast) counts[pid] = 0;
  for (const voter of vs) {
    const v = s.votes[voter];
    if (!v) continue;
    if (v.guess && counts[v.guess] !== undefined) counts[v.guess] += 1;
    for (const pid of s.cast) {
      const st = pid === voter ? 0 : v.stars[pid];
      if (st) {
        sums[pid].n += 1;
        sums[pid].sum += st;
      }
    }
  }
  const stars: Record<string, number> = {};
  for (const pid of s.cast) stars[pid] = sums[pid].n ? Math.round((sums[pid].sum / sums[pid].n) * 10) / 10 : 0;
  const rated = s.cast.filter((pid) => sums[pid].n > 0);
  const hi = Math.max(0, ...rated.map((pid) => stars[pid]));
  const lo = Math.min(6, ...rated.map((pid) => stars[pid]));
  const reading = s.mode === "read";
  // best actor is a contest: a monologue has nobody to beat. A reading has a bar instead: five
  // stars from everyone takes the trophy, under three pays
  // (everyone level on three, as when nobody was moved to rate anyone, is nobody's trophy)
  const best = reading ? rated.filter((pid) => stars[pid] >= 5) : rated.length > 1 && (lo < hi || hi >= 4) ? rated.filter((pid) => stars[pid] === hi) : [];
  // with everyone level, nobody stands out as the worst
  const worst = reading ? rated.filter((pid) => stars[pid] < READ_PASS) : rated.length && lo < hi ? rated.filter((pid) => stars[pid] === lo) : [];

  const gained: Record<string, number> = {};
  const add = (pid: string, n: number) => {
    if (!n) return;
    gained[pid] = (gained[pid] ?? 0) + n;
    s.scores[pid] = (s.scores[pid] ?? 0) + n;
  };
  for (const pid of s.cast) add(pid, Math.round(stars[pid]));

  let caught = false;
  let right: string[] = [];
  let early: { pid: string; at: number }[] = [];
  const losers = new Set(worst);
  if (s.mode === "show" && s.culprit) {
    // the culprit (in a monologue, the actor's real secret) is caught by the most votes; the
    // culprit's own vote, with the actors voting, never counts as fooled
    const target = solo ? String(answerOf(s)) : s.culprit;
    const top = Math.max(0, ...Object.values(counts));
    caught = top > 0 && counts[target] === top;
    right = vs.filter((pid) => s.votes[pid]?.guess === target);
    for (const pid of right) add(pid, 1);
    // 当场识破: right, and locked in while the scene was still playing: one more, earliest first
    early = right.filter((pid) => s.locks[pid]?.guess === target).map((pid) => ({ pid, at: s.locks[pid].at })).sort((a, b) => a.at - b.at);
    for (const e of early) add(e.pid, 1);
    if (caught) losers.add(s.culprit);
    else {
      add(s.culprit, 3);
      for (const pid of vs) if (pid !== s.culprit && s.votes[pid] && s.votes[pid].guess !== target) losers.add(pid);
    }
  }
  for (const pid of best) s.awards[pid] = (s.awards[pid] ?? 0) + 1;

  const cards: Record<string, DramaCard> = {};
  for (const pid of s.cast) {
    const c = card(s, pid);
    if (c) cards[pid] = c;
  }
  const say = losers.size ? penaltyText(s, api) : null;
  // the wrong one: whoever innocent had the most votes, if there was more than one
  const most = Math.max(0, ...s.cast.filter((pid) => pid !== s.culprit).map((pid) => counts[pid] ?? 0));
  const framed = s.mode === "show" && !solo && !caught && most > 1 ? { framed: { pid: s.cast.find((pid) => pid !== s.culprit && counts[pid] === most)!, votes: most } } : {};
  const paper = nextPaper(s, api);
  // (a copy: the bows add theirs)
  const thrown = Object.fromEntries(Object.entries(s.cheer).map(([pid, [roses, tomatoes]]) => [pid, [roses, tomatoes] as [number, number]]));
  s.result = { culprit: s.culprit, caught, counts, stars, cards, best, losers: [...losers], right, penalty: say, gained, answer: answerOf(s), ...(early.length ? { early } : {}), ...framed, thrown, paper };
  const target = s.mode === "show" && s.culprit ? (solo ? String(answerOf(s)) : s.culprit) : null;
  const fooled = target === null ? 0 : vs.filter((pid) => pid !== s.culprit && s.votes[pid]?.guess && s.votes[pid].guess !== target).length;
  logAct(s, { caught, fooled, best, stars, right, early: early.map((e) => e.pid), ...framed, counts, thrown, paper });
  s.phase = "reveal";
  api.fx(caught || s.mode !== "show" ? "reveal" : "wrong", s.culprit ?? undefined);
  if (best.length) api.fx("award", best[0]);
  if (losers.size) {
    const sc = current(s);
    const note =
      s.mode === "show" && sc ? sc.title : s.mode === "classic" && s.classic !== null ? CLASSICS[s.classic].title : reading && s.read !== null ? READINGS[s.read].title : PK_LINES[s.pk?.line ?? 0];
    // after the reveal has played (drum roll, mask, cards, trophy, the paper) and been read
    stampLater(s, api, [...losers], "sip", note, say, STAMP_AFTER);
  }
}

/**
 * The truth without a count: nobody voted, or nobody at the table could (one person, on stage).
 * The answer and every card come out; no points, no best actor, no penalty.
 */
function quietReveal(s: S, api: Api, left = false) {
  for (const k of ["brief", "act", "twist", "vote"]) api.clear(k);
  const cards: Record<string, DramaCard> = {};
  for (const pid of s.cast) {
    const c = card(s, pid);
    if (c) cards[pid] = c;
  }
  const paper = nextPaper(s, api);
  s.result = { culprit: s.culprit, caught: false, counts: {}, stars: {}, cards, best: [], losers: [], right: [], penalty: null, gained: {}, answer: answerOf(s), quiet: true, ...(left ? { left: true } : {}), paper };
  logAct(s, { caught: false, fooled: 0, best: [], stars: {}, right: [], early: [], quiet: true, paper });
  s.phase = "reveal";
  api.fx("reveal");
}

/** 不 NG 挑战: every team has been. The quickest get three points each, the others who finished one; the slowest pay. */
function ngReveal(s: S, api: Api) {
  for (const k of ["brief", "act", "ng", "cap"]) api.clear(k);
  const ng = s.ng!;
  const teams = s.teams ?? [];
  const { end, won, lost, made } = ngEnd(ng, teams);
  const people = (rows: { team: number }[]) => rows.flatMap((r) => teams[r.team] ?? []).filter((p) => api.has(p));
  const best = people(won);
  const losers = people(lost);
  const gained: Record<string, number> = {};
  for (const pid of people(made)) {
    gained[pid] = best.includes(pid) ? 3 : 1;
    s.scores[pid] = (s.scores[pid] ?? 0) + gained[pid];
  }
  for (const pid of best) s.awards[pid] = (s.awards[pid] ?? 0) + 1;
  // the bows are the winners' (nobody finished: whoever was on last)
  ng.turn = end.win === null ? Math.min(ng.turn, ng.order.length - 1) : ng.order.indexOf(end.win);
  takeStage(s);
  const say = losers.length ? penaltyText(s, api) : null;
  const paper = nextPaper(s, api);
  const thrown = Object.fromEntries(Object.entries(s.cheer).map(([pid, [roses, tomatoes]]) => [pid, [roses, tomatoes] as [number, number]]));
  s.result = { culprit: null, caught: false, counts: {}, stars: {}, cards: {}, best, losers, right: [], penalty: say, gained, thrown, paper, ng: end };
  // (everybody who was on, the quickest team first: the credits, and what they come to the curtain call in)
  const names = CLASSICS[s.classic!].roles;
  const cast = [...new Set([...end.rows.map((r) => r.team), ...ng.order])].flatMap((k) => (ng.casts[k] ?? []).flatMap((pid, j) => (pid ? [{ pid, role: names[ng.roles[j]].name }] : [])));
  logAct(s, { caught: false, fooled: 0, best, stars: {}, right: [], early: [], thrown, paper, ng: end, cast });
  s.phase = "reveal";
  api.fx("reveal");
  if (best.length) api.fx("award", best[0]);
  if (losers.length) stampLater(s, api, losers, "sip", CLASSICS[s.classic!].title, say, STAMP_AFTER);
}

/** 不 NG 挑战: somebody has left the table in the middle of it. */
function ngLeft(s: S, pid: string, api: Api) {
  const ng = s.ng!;
  const k = (s.teams ?? []).findIndex((x) => x.includes(pid));
  if (k >= 0) {
    // someone who was helping from the side takes the part, or it goes without
    const cast = ng.casts[k];
    const j = cast.indexOf(pid);
    if (j >= 0) cast[j] = s.teams![k].find((p) => p !== pid && api.has(p) && !cast.includes(p)) ?? null;
    s.teams = s.teams!.map((x) => x.filter((p) => p !== pid));
    if (k === teamOn(ng)) {
      takeStage(s);
      // nobody left in the team that's on: the next one's go
      if (s.phase === "act" && ng.stage !== "out" && !s.cast.length) {
        api.clear("cap");
        api.clear("ng");
        if (ngBegin(ng, api)) takeStage(s);
        else ngReveal(s, api);
        return;
      }
    }
  }
  if (s.phase === "act") ngCount(ng, s.teams ?? [], api);
  else if (!s.film && allReady(s, api)) startAct(s, api);
}

/** The one language every phone at the table reads, if they've all said so (a phone that's gone dark doesn't count). */
function oneTongue(s: S, api: Api): "zh" | "en" | null {
  const said = api.ids().filter((id) => api.online(id)).map((id) => s.tongues?.[id]);
  return said[0] && said.every((x) => x === said[0]) ? said[0] : null;
}

function stampLater(s: S, api: Api, ids: string[], kind: PenaltyKind, note: T, say: T | null, ms: number) {
  s.stamp = { ids, kind, note, say, at: api.now + ms };
  api.timer("stamp", s.stamp.at);
}

function stampNow(s: S, api: Api) {
  api.clear("stamp");
  const st = s.stamp;
  if (!st) return;
  s.stamp = null;
  api.penalty(st.ids, st.kind, st.note, st.say ? { say: st.say } : undefined);
}

/**
 * Moving on from a reveal or the curtain call: not while the stamp is still on its way (the host's
 * button waits for it too); one that's due but not yet landed lands first.
 */
function stampSettled(s: S, api: Api): boolean {
  if (!s.stamp) return true;
  if (api.now < s.stamp.at) return false;
  stampNow(s, api);
  return true;
}

function finish(s: S, api: Api) {
  closeAct(s);
  s.phase = "end";
  // the curtain call's ceremony runs from here, on every screen at once
  s.endsAt = api.now;
  api.fx("win");
  const ids = api.ids();
  const lo = Math.min(...ids.map((pid) => s.scores[pid] ?? 0));
  const last = ids.filter((pid) => (s.scores[pid] ?? 0) === lo);
  const hi = Math.max(0, ...ids.map((pid) => s.scores[pid] ?? 0));
  if (hi > Math.max(0, lo)) api.won(ids.filter((pid) => (s.scores[pid] ?? 0) === hi));
  const pays = last.length > 0 && last.length < ids.length;
  if (pays) {
    const say = penaltyText(s, api);
    stampLater(s, api, last, "two", t("戏精大赏：最后一名", "Drama Queens: last place"), say, LAST_PAYS);
  }
  s.galaAt = api.now + (pays ? GALA_AFTER_PAY : GALA_NOW);
}

export const drama: GameDef<S> = {
  id: "drama",
  min: 1,
  init() {
    return {
      phase: "setup",
      mode: "show",
      level: "all",
      // new tables start on 新手: lines to read
      diff: "starter",
      pen: "drink",
      voice: true,
      // (three, so a first table gets as far as the awards; 再演三幕 is a tap away)
      total: 3,
      plan: 3,
      round: 0,
      used: [],
      scene: null,
      cur: null,
      mine: [],
      lib: [],
      wn: 0,
      own: false,
      ideas: [],
      ideaN: 0,
      writing: null,
      fill: {},
      twistPick: 0,
      want: {},
      cast: [],
      roles: [],
      order: [],
      cset: "zh",
      classic: null,
      groups: [],
      rset: "zh",
      rkinds: [],
      read: null,
      culprit: null,
      tasks: {},
      pk: null,
      pkUsed: [],
      ready: [],
      endsAt: 0,
      actMs: 0,
      twistAt: 0,
      twisted: false,
      cue: 0,
      cueSince: 0,
      votes: {},
      calls: [],
      locks: {},
      cheer: {},
      night: {},
      given: {},
      tossAt: {},
      tossSent: 0,
      says: [],
      sayN: 0,
      acts: [],
      press: null,
      result: null,
      stamp: null,
      scores: {},
      acted: {},
      awards: {},
    };
  },

  act(s, pid, g, api) {
    const host = api.isHost(pid);
    // a table that started before players could choose who acts
    s.want ??= {};
    s.order ??= [];
    s.cset ??= "zh";
    s.classic ??= null;
    s.groups ??= [];
    s.rset ??= "zh";
    s.rkinds ??= [];
    s.read ??= null;
    s.plan ??= s.total;
    s.stamp ??= null;
    s.own ??= false;
    s.ideas ??= [];
    s.ideaN ??= 0;
    s.writing ??= null;
    s.calls ??= [];
    s.locks ??= {};
    s.voice ??= true;
    s.cheer ??= {};
    s.night ??= {};
    s.given ??= {};
    s.tossAt ??= {};
    s.tossSent ??= 0;
    s.says ??= [];
    s.sayN ??= 0;
    s.acts ??= [];
    s.press ??= null;
    s.cue ??= 0;
    s.cueSince ??= 0;
    switch (g.x) {
      case "config": {
        if (!host || s.phase !== "setup") return;
        if (g.mode === "show" || g.mode === "pk" || g.mode === "classic" || g.mode === "read") {
          s.mode = g.mode;
          if (g.mode !== "show") s.own = false;
        }
        if (g.cset === "zh" || g.cset === "en") s.cset = g.cset;
        if (g.rset === "zh" || g.rset === "en" || g.rset === "both") s.rset = g.rset;
        if (Array.isArray(g.rkinds)) s.rkinds = READ_KINDS.map((k) => k.key).filter((k) => (g.rkinds as unknown[]).includes(k));
        if (Array.isArray(g.groups)) s.groups = GROUPS.map((x) => x.key).filter((k) => (g.groups as unknown[]).includes(k));
        if (g.level === "all" || g.level === "spicy") s.level = g.level;
        if (g.diff === "starter" || g.diff === "easy" || g.diff === "hard") s.diff = g.diff;
        if (g.pen === "drink" || g.pen === "move" || g.pen === "prank") s.pen = g.pen;
        if (typeof g.voice === "boolean") s.voice = g.voice;
        if (typeof g.steps === "boolean") s.steps = g.steps;
        if (typeof g.scape === "boolean") s.scape = g.scape;
        // 名场面, which way; and 不 NG 挑战's teams, dealt as soon as it's picked
        if (g.way === "stars" || g.way === "ng") s.way = g.way;
        const sides = intIn(g.sides, 2, 4);
        if (sides !== null && g.sides !== undefined) s.sides = sides;
        if (inTeams(s)) s.teams = s.teams?.length ? teamsNow(s.teams, api.ids(), s.sides) : dealTeams(api.ids(), api, s.sides);
        if (typeof g.own === "boolean") {
          s.own = g.own;
          if (g.own) s.mode = "show";
        }
        const total = intIn(g.total, 1, 20);
        if (total !== null && g.total !== undefined) s.total = s.plan = total;
        return;
      }
      case "want": {
        // on stage next, or just watching: each player says for themselves (the one phone, for anyone)
        const who = typeof g.who === "string" ? g.who : pid;
        if (!api.ids().includes(who) || (who !== pid && !host)) return;
        if (g.want === "act" || g.want === "watch") s.want[who] = g.want;
        else delete s.want[who];
        return;
      }
      case "team": {
        // 不 NG 挑战, between acts: to another team (`to`; none, the next one along). For yourself; the host, for anyone
        const who = typeof g.who === "string" ? g.who : pid;
        if (!inTeams(s) || !BETWEEN.has(s.phase) || !api.ids().includes(who) || (who !== pid && !host)) return;
        s.teams = moveTo(teamsNow(s.teams ?? [], api.ids(), s.sides), who, typeof g.to === "number" ? g.to : undefined);
        return;
      }
      case "teams": {
        // and the host has them all dealt again
        if (!inTeams(s) || !BETWEEN.has(s.phase) || !host) return;
        s.teams = dealTeams(api.ids(), api, s.sides ?? s.teams?.length);
        return;
      }
      case "part": {
        // 不 NG 挑战, before the curtain: someone in a team takes one of its parts, and whoever had it takes theirs
        const who = typeof g.who === "string" ? g.who : pid;
        if (!s.ng || s.phase !== "brief" || (who !== pid && !host)) return;
        const cast = s.ng.casts[(s.teams ?? []).findIndex((x) => x.includes(who))];
        const to = intIn(g.to, 0, 7);
        if (!cast || to === null || to >= cast.length || cast[to] === who) return;
        const mine = cast.indexOf(who);
        if (mine >= 0) cast[mine] = cast[to];
        cast[to] = who;
        takeStage(s);
        return;
      }
      case "spin": {
        // 换角色, on one phone: a team's parts go round by one (and whoever was helping from the side is in)
        const k = intIn(g.team, 0, 3);
        const cast = k === null || g.team === undefined ? undefined : s.ng?.casts[k];
        if (!cast || s.phase !== "brief" || (!host && !(s.teams?.[k!] ?? []).includes(pid))) return;
        const line = [...cast, ...s.teams![k!].filter((p) => !cast.includes(p))];
        line.unshift(line.pop()!);
        s.ng!.casts[k!] = line.slice(0, cast.length);
        takeStage(s);
        return;
      }
      case "roll": {
        // 开拍！: the team that's on, or the host
        if (s.phase !== "act" || !s.ng || (!host && !onNow(s, pid))) return;
        ngRoll(s.ng, api);
        return;
      }
      case "ng": {
        if (s.phase !== "act" || !s.ng || !ngCall(s.ng, s.teams ?? [], pid, api)) return api.quiet();
        return;
      }
      case "why": {
        const k = intIn(g.k, 0, NG_WHYS.length - 1);
        if (s.phase !== "act" || !s.ng || k === null || !ngWhy(s.ng, s.teams ?? [], pid, k, api)) return api.quiet();
        return api.light();
      }
      case "done": {
        // 演完了: whoever has a phone in the team that's on, or the host
        if (s.phase !== "act" || !s.ng || (!host && !onNow(s, pid))) return;
        ngDone(s.ng, s.teams ?? [], api);
        return;
      }
      case "ok": {
        if (s.phase !== "act" || !s.ng || !ngOk(s.ng, s.teams ?? [], pid, api)) return api.quiet();
        return;
      }
      case "start": {
        if (!host || s.phase !== "setup" || !upNext(s, api).ok) return;
        s.round = 1;
        newRound(s, api, g.tv === true);
        return;
      }
      case "ready": {
        if (s.ng) {
          // 不 NG 挑战: any one of them speaks for the team
          const k = (s.teams ?? []).findIndex((x) => x.includes(pid));
          if (s.phase !== "brief" || k < 0 || s.ng.ready.includes(k)) return;
          s.ng.ready = [...s.ng.ready, k];
          if (!s.film && allReady(s, api)) startAct(s, api);
          return;
        }
        if (s.phase !== "brief" || !s.cast.includes(pid) || s.ready.includes(pid)) return;
        s.ready.push(pid);
        // (while the original is on, the curtain waits for it)
        if (!s.film && s.cast.every((c) => s.ready.includes(c) || !api.has(c))) startAct(s, api);
        return;
      }
      case "steps": {
        // 名场面: whether the steps are read out, from anyone on stage or the host, any time
        if (typeof g.on !== "boolean" || (!host && !s.cast.includes(pid))) return;
        s.steps = g.on;
        return;
      }
      case "scape": {
        // 现场声: the place, the effects and the music, from anyone on stage or the host, any time
        if (typeof g.on !== "boolean" || (!host && !s.cast.includes(pid))) return;
        s.scape = g.on;
        return;
      }
      case "film": {
        // 看原片: on the big screen, before the act or after it; anyone at the table can work it
        if (!api.ids().includes(pid) || s.mode !== "classic" || s.classic === null || (s.phase !== "brief" && s.phase !== "reveal")) return;
        const f = s.film;
        if (g.do === "open") {
          if (!f) openFilm(s, api);
        } else if (g.do === "whole") {
          // 重新定: all of it again, to say afresh where the scene ends
          if (!s.ng || s.phase !== "brief") return api.quiet();
          s.ng.to = null;
        } else if (g.do === "here") {
          // 就演到这里: what they have just seen is the scene (`secs`: a phone that has it in its own hands says how far)
          if (!s.ng || s.phase !== "brief") return api.quiet();
          const secs = f ? filmAt(f, api.now) : (intIn(g.secs, 0, FILM_MS / 1000) ?? 0);
          if (secs < NG_LEAST_S) return api.quiet();
          s.ng.to = Math.round(secs);
          closeFilm(s, api);
        } else if (g.do === "mine") {
          // no big screen: someone is watching it on their own phone, and the curtain waits for them
          const secs = intIn(g.secs, 1, FILM_MS / 1000);
          if (secs === null || s.phase !== "brief") return api.quiet();
          s.endsAt = Math.max(s.endsAt, api.now + secs * 1000 + AFTER_FILM_MS);
          api.timer("brief", s.endsAt);
        } else if (!f) return api.quiet();
        else if (g.do === "close") closeFilm(s, api);
        else if (g.do === "pause" && !f.paused) {
          f.from = filmAt(f, api.now);
          f.paused = true;
        } else if (g.do === "play" && f.paused) {
          f.at = api.now;
          f.paused = false;
        } else if ((g.do === "back" || g.do === "on") && f.say !== "bad") {
          const was = filmAt(f, api.now);
          const end = (s.ng?.to ?? clipRuns(clipsOf(s)[f.n]) ?? FILM_MS / 1000) - FILM_TAIL_S;
          Object.assign(f, { from: g.do === "back" ? Math.max(0, was - FILM_HOP_S) : Math.max(was, Math.min(end, was + FILM_HOP_S)), at: api.now, hops: (f.hops ?? 0) + 1 } satisfies Partial<Film>);
        } else if (g.do === "vol") f.vol = intIn(g.vol, 0, 100) ?? f.vol;
        return;
      }
      case "go": {
        if (!host || s.phase !== "brief") return;
        startAct(s, api);
        return;
      }
      case "cue": {
        // 跟读: the next cue (or, `back`, the one before), from anyone on stage or the host. `at` is the
        // one the phone was showing: two people tapping at once move it on once
        if (s.phase !== "act" || s.ng || (!host && !s.cast.includes(pid))) return;
        // 朗读 goes by itself: the reader's phone says which line they've got to (`to`; past the last, it's over)
        if (s.mode === "read" && g.to !== undefined) {
          const { n } = plan(s);
          if (typeof g.to !== "number" || !Number.isInteger(g.to) || g.to < 0 || g.to > n || g.to === s.cue) return;
          if (g.to === n) return startVote(s, api);
          s.cue = g.to;
          s.cueSince = api.now;
          readTurns(s, api);
          // (nothing to keep if the room went down a moment later: their phone says it again)
          return api.light();
        }
        if (g.at !== s.cue) return;
        // (再念一遍: the same step, from the top)
        if (g.again === true) {
          s.cueSince = api.now;
          return api.light();
        }
        moveCue(s, api, g.back === true ? -1 : 1);
        return;
      }
      case "cut": {
        // the scene's done before the clock: on to the vote (不 NG 挑战: they give up, and the next team is on)
        if (s.phase !== "act" || (!host && !(s.ng ? onNow(s, pid) : s.cast.includes(pid)))) return;
        if (s.ng) return ngRow(s.ng, true, api);
        startVote(s, api);
        return;
      }
      case "vote": {
        // the audience votes; with nobody watching, the actors do, on everyone but themselves
        if (s.phase !== "vote" || !api.has(pid) || s.cast.includes(pid) !== peerVote(s, api)) return;
        // (an actor who has left the table gets no stars and can't be picked)
        const others = s.cast.filter((c) => c !== pid && api.has(c));
        const raw = (g.stars ?? {}) as Record<string, unknown>;
        const stars: Record<string, number> = {};
        for (const c of others) {
          const n = intIn(raw[c], 1, 5);
          if (n !== null && raw[c] !== undefined) stars[c] = n;
        }
        // a suspect (never yourself), or in a monologue one of the three secrets; one locked in
        // during the act is the guess (unless that actor has left since)
        const solo = s.order.length > 0;
        const held = s.mode === "show" ? s.locks[pid]?.guess : undefined;
        const guess =
          held && (solo || others.includes(held))
            ? held
            : s.mode !== "show" || typeof g.guess !== "string" ? null : solo ? (/^\d$/.test(g.guess) && Number(g.guess) < s.order.length ? g.guess : null) : others.includes(g.guess) ? g.guess : null;
        if (s.mode === "show" && !guess) return;
        if (Object.keys(stars).length !== others.length) return;
        s.votes[pid] = { guess, stars };
        if (everyoneVoted(s, api)) reveal(s, api);
        return;
      }
      case "call": {
        // 台下喊一嗓子: someone watching calls out mid-scene, twice an act, not on top of the last call
        if (s.phase !== "act" || s.mode !== "show" || !api.has(pid) || s.cast.includes(pid)) return;
        if (s.calls.filter((c) => c.by === pid).length >= CALLS_EACH) return;
        const last = s.calls[s.calls.length - 1];
        if (last && api.now - last.at < CALL_GAP) return;
        if (g.kind === "again") {
          s.calls.push({ by: pid, kind: "again", to: null, mood: 0, at: api.now });
          // the line is said once more: its karaoke starts over
          s.cueSince = api.now;
        }
        else if (g.kind === "mood") {
          const to = typeof g.to === "string" && s.cast.includes(g.to) && api.has(g.to) ? g.to : null;
          const mood = typeof g.mood === "number" && Number.isInteger(g.mood) && g.mood >= 0 && g.mood < MOODS.length ? g.mood : null;
          if (!to || mood === null) return;
          s.calls.push({ by: pid, kind: "mood", to, mood, at: api.now });
        } else return;
        // nothing to keep if the room went down a moment later: a shout, not a score
        api.light();
        return;
      }
      case "toss": {
        // 台下送花、扔番茄: someone watching throws a rose or a tomato at an actor, during the scene
        // or its reveal. It flies as an event, with the actor's count this act. A party throws
        // lots: the view goes with one every so often (stored, should the room sleep), and what
        // the rest counted goes out with the next change
        if (!inHouse(s, pid, api)) return api.quiet();
        const at = (s.tossAt[pid] ??= [0, 0]);
        const k = g.kind === "rose" ? 0 : g.kind === "tomato" ? 1 : null;
        const i = typeof g.to === "string" ? s.cast.indexOf(g.to) : -1;
        if (k === null || i < 0 || !api.has(s.cast[i]) || api.now - at[0] < TOSS_GAP) return api.quiet();
        at[0] = api.now;
        const to = s.cast[i];
        const key = `${pid}>${to}>${k}`;
        s.given[key] = (s.given[key] ?? 0) + 1;
        const caught = (s.cheer[to] ??= [0, 0]);
        if (s.given[key] <= TOSS_COUNTS) {
          caught[k] += 1;
          (s.night[to] ??= [0, 0])[k] += 1;
        }
        api.fx("toss", pid, [k, i, caught[0], caught[1]]);
        if (api.now - s.tossSent >= TOSS_KEEP) {
          s.tossSent = api.now;
          api.light();
        } else api.quiet();
        return;
      }
      case "say": {
        // 飘弹幕: a line across the stage from someone watching, a ready one (`p`) or a few words of
        // their own (`t`, the worst starred out, as on the DJ booth's screen). Light: sent now,
        // stored with the next save
        if (!inHouse(s, pid, api)) return api.quiet();
        const at = (s.tossAt[pid] ??= [0, 0]);
        if (api.now - at[1] < SAY_GAP) return api.quiet();
        const p = typeof g.p === "number" && Number.isInteger(g.p) && g.p >= 0 && g.p < SAYS.length ? g.p : null;
        const t = p === null ? ownWords(g.t) : "";
        if (p === null && !t) return api.quiet();
        at[1] = api.now;
        s.sayN += 1;
        s.says = [...s.says, { n: s.sayN, by: pid, at: api.now, ...(p !== null ? { p } : { t }) }].slice(-SAY_KEEP);
        api.light();
        return;
      }
      case "lock": {
        // 当场识破: someone watching names the culprit (a monologue: the real secret) before the
        // scene is over, once; it becomes their vote's guess
        if (s.phase !== "act" || s.mode !== "show" || !s.culprit || !api.has(pid) || s.cast.includes(pid) || s.locks[pid]) return;
        const solo = s.order.length > 0;
        const guess = typeof g.guess !== "string" ? null : solo ? (/^\d$/.test(g.guess) && Number(g.guess) < s.order.length ? g.guess : null) : s.cast.includes(g.guess) && api.has(g.guess) ? g.guess : null;
        if (!guess) return;
        s.locks[pid] = { guess, at: Math.max(0, api.now - (s.endsAt - s.actMs)) };
        return;
      }
      case "reveal": {
        // the host needn't wait for the last votes; with nobody here able to vote, the host's tap
        // is the reveal
        if (!host || s.phase !== "vote") return;
        if (Object.keys(s.votes).length) reveal(s, api);
        else if (!voters(s, api).length) quietReveal(s, api);
        return;
      }
      case "skip": {
        // a new scene with a new cast (someone left, or nobody likes this one)
        if (!host || (s.phase !== "brief" && s.phase !== "act") || !upNext(s, api).ok) return;
        for (const c of onIt(s)) s.acted[c] = Math.max(0, (s.acted[c] ?? 1) - 1);
        for (const k of ["brief", "act", "twist", "ng", "cap"]) api.clear(k);
        newRound(s, api, g.tv === true);
        return;
      }
      case "next": {
        if (!host || s.phase !== "reveal" || !stampSettled(s, api)) return;
        if (s.round >= s.total) {
          finish(s, api);
          return;
        }
        if (!upNext(s, api).ok) return;
        s.round += 1;
        newRound(s, api, g.tv === true);
        return;
      }
      case "more": {
        if (!host || s.phase !== "end" || !upNext(s, api).ok || !stampSettled(s, api)) return;
        s.total += 3;
        s.round += 1;
        newRound(s, api, g.tv === true);
        return;
      }
      case "setup": {
        // between acts or at the curtain call, back to the setup to play it another way: the
        // night's scores, the scenes written here and the ones already played all stay, and the
        // acts count again from the number the host picks
        if (!host || (s.phase !== "reveal" && s.phase !== "end") || !stampSettled(s, api)) return;
        for (const k of ["brief", "act", "twist", "vote"]) api.clear(k);
        closeAct(s);
        api.clear("film");
        Object.assign(s, { film: null, ng: null, phase: "setup", round: 0, total: s.plan, scene: null, cur: null, cast: [], roles: [], order: [], classic: null, read: null, culprit: null, tasks: {}, pk: null, ready: [], endsAt: 0, actMs: 0, twistAt: 0, twisted: false, cue: 0, cueSince: 0, votes: {}, calls: [], locks: {}, cheer: {}, given: {}, tossAt: {}, says: [], result: null } satisfies Partial<S>);
        return;
      }
      case "idea": {
        // 现编一出: anyone throws in a word or a sentence for the next scene (the worst words starred out)
        if (!s.own || s.writing || !api.ids().includes(pid) || (s.phase !== "setup" && s.phase !== "reveal")) return;
        const text = ownWords(g.text, IDEA_CHARS);
        if (!text || s.ideas.length >= IDEAS_MOST || (!host && s.ideas.filter((x) => x.by === pid).length >= IDEAS_EACH) || s.ideas.some((x) => x.text === text)) return;
        s.ideas.push({ n: ++s.ideaN, by: pid, text });
        return;
      }
      case "unidea": {
        // whoever threw it in, or the host, takes it back
        if (s.writing) return;
        s.ideas = s.ideas.filter((x) => x.n !== g.n || (x.by !== pid && !host));
        return;
      }
      case "speak": {
        // a phone says which language it reads: a table that all reads one is written for in that alone
        if ((g.lang !== "zh" && g.lang !== "en") || !api.ids().includes(pid) || s.tongues?.[pid] === g.lang) return api.quiet();
        (s.tongues ??= {})[pid] = g.lang;
        return;
      }
      case "writing": {
        // the host's phone has asked the AI for a scene, and passes on what it has so far
        if (!host || !s.own || (s.phase !== "setup" && s.phase !== "reveal")) return;
        if (g.on !== true) {
          s.writing = null;
          api.clear("writing");
          return;
        }
        const title = both(g.title, 30);
        s.writing = {
          at: s.writing?.at ?? api.now,
          title: hasText(title) ? title : null,
          roles: (Array.isArray(g.roles) ? (g.roles as { name?: unknown; dress?: unknown }[]) : []).slice(0, MOST_ROLES).map((r) => ({ name: both(r?.name, 16), dress: isDress(r?.dress) ? r.dress : "" })).filter((r) => hasText(r.name)),
          lines: intIn(g.lines, 0, MOST_ROLES * STEPS) ?? 0,
          of: intIn(g.of, 0, MOST_ROLES * STEPS) ?? 0,
        };
        if (s.writing.at === api.now) api.timer("writing", api.now + WRITING_MS);
        return;
      }
      case "write": {
        // 现编一出: the AI's scene, from the host's phone. Nobody at the table wrote it, so anybody can
        // be in it; the ideas it was made of are used up
        if (g.ai === true) {
          if (!host || !s.own || (s.phase !== "setup" && s.phase !== "reveal")) return;
          const w = written(g.scene, `a${++s.wn}`, null, "AI");
          if (!w?.scene.lines) return;
          w.ideas = [...new Set(s.ideas.map((x) => x.by))];
          // it's on next: before any other waiting (and an earlier one nobody got round to goes)
          s.mine = trimmed(s, [w, ...s.mine.filter((x) => s.used.includes(x.id) || !x.ideas)]);
          s.ideas = [];
          s.writing = null;
          api.clear("writing");
          // and straight up with the curtain, if there's an act left to play it in
          if (g.go !== true || !upNext(s, api).ok || (s.phase === "reveal" && (s.round >= s.total || !stampSettled(s, api)))) return;
          s.round = s.phase === "setup" ? 1 : s.round + 1;
          newRound(s, api);
          return;
        }
        // anyone at the table may add a scene; it's played next
        if (!api.ids().includes(pid)) return;
        const waiting = s.mine.filter((w) => !s.used.includes(w.id));
        if (waiting.length >= 8 || waiting.filter((w) => w.by === pid).length >= 4) return;
        const w = written(g.scene, `w${++s.wn}`, pid, "");
        if (!w) return;
        s.mine = trimmed(s, [...s.mine, w]);
        return;
      }
      case "unwrite": {
        // its writer or the host takes back a scene that hasn't been played
        const w = s.mine.find((x) => x.id === g.id);
        if (!w || s.used.includes(w.id) || (w.by !== pid && !host)) return;
        s.mine = s.mine.filter((x) => x !== w);
        return;
      }
      case "lib": {
        // the host's phone brings scenes from the public library
        if (!host || !Array.isArray(g.scenes)) return;
        for (const raw of g.scenes.slice(0, 6)) {
          if (s.lib.length >= 16 || !raw || typeof raw !== "object") break;
          const o = raw as { id?: unknown; scene?: unknown; name?: unknown; by?: unknown };
          const id = `l${clean(o.id, 12)}`;
          if (id === "l" || s.lib.some((x) => x.id === id)) continue;
          const by = typeof o.by === "string" && api.ids().includes(o.by) ? o.by : null;
          const w = written(o.scene, id, by, clean(o.name, 24));
          if (w) s.lib.push(w);
        }
        return;
      }
    }
  },

  /** What the big screen says about the original it's playing: over, won't play (then the spare), wants a tap first, or going. */
  screen(s, _sid, g, api) {
    const f = s.film;
    if (g.x !== "film" || !f || s.classic === null || g.n !== f.n) return false;
    if (g.is === "over") {
      // 不 NG 挑战: they watched all of it and nobody said stop: all of it is the scene
      if (s.ng && s.phase === "brief") s.ng.to ??= Math.round(clipRuns(clipsOf(s)[f.n]) ?? filmAt(f, api.now));
      closeFilm(s, api);
    }
    else if (g.is === "at") {
      // (an advert first, or a slow line: how far in it really is)
      const secs = typeof g.secs === "number" && Number.isFinite(g.secs) ? Math.max(0, Math.min(FILM_MS / 1000, g.secs)) : null;
      if (secs === null || f.paused) return false;
      Object.assign(f, { from: secs, at: api.now } satisfies Partial<Film>);
    } else if (g.is === "bad") {
      if (f.say === "bad") return false;
      if (f.n + 1 < clipsOf(s).length) Object.assign(f, { n: f.n + 1, from: 0, at: api.now, paused: false, say: null } satisfies Partial<Film>);
      else f.say = "bad";
    } else if (g.is === "tap" && f.say === null) f.say = "tap";
    else if (g.is === "on" && f.say !== null) f.say = null;
    else return false;
    return true;
  },

  timer(s, key, _data, api) {
    if (key === "stamp") stampNow(s, api);
    else if (key === "film") closeFilm(s, api);
    else if (key === "writing") s.writing = null;
    else if (key === "brief" && s.phase === "brief") startAct(s, api);
    // (a table that goes cue by cue gets it on its cue: never in the middle of the second step)
    else if (key === "twist" && s.phase === "act" && !s.cue) twist(s, api);
    else if (key === "act" && s.phase === "act") startVote(s, api);
    else if (key === "ng" && s.phase === "act" && s.ng) {
      const then = ngTimer(s.ng, api);
      if (then === "over") ngReveal(s, api);
      else if (then === "next") takeStage(s);
    } else if (key === "cap" && s.phase === "act" && s.ng) ngRow(s.ng, true, api);
    else if (key === "vote" && s.phase === "vote") {
      if (Object.keys(s.votes).length) reveal(s, api);
      // nobody voted: the scene still ends, without points
      else quietReveal(s, api);
    }
  },

  leave(s, pid, api) {
    delete s.votes[pid];
    if (s.locks) {
      delete s.locks[pid];
      for (const [k, l] of Object.entries(s.locks)) if (l.guess === pid) delete s.locks[k];
    }
    if (s.ng && (s.phase === "brief" || s.phase === "act")) return ngLeft(s, pid, api);
    // an actor walked out mid-act: with the culprit, a duelist or the whole cast gone the act can't
    // be judged, so the cards turn over and nothing counts; otherwise the rest play on, and nobody
    // has to star the one who left
    if ((s.phase === "brief" || s.phase === "act" || s.phase === "vote") && s.cast.includes(pid)) {
      const here = s.cast.filter((c) => c !== pid && api.has(c));
      if (!here.length || pid === s.culprit || s.mode === "pk") {
        quietReveal(s, api, true);
        return;
      }
      // it was their line: on to whoever is next
      if (s.phase === "act") {
        const p = plan(s);
        const at = s.cue ?? 0;
        const { who } = cueAt(p.kind, Math.min(at, p.n - 1), s.cast.length);
        if (at < p.n && who !== null && s.cast[who] === pid) moveCue(s, api, 1);
      }
    }
    if (s.phase === "vote" && Object.keys(s.votes).length && everyoneVoted(s, api)) reveal(s, api);
    if (s.phase === "brief" && !s.film && s.cast.length && s.cast.every((c) => s.ready.includes(c) || !api.has(c) || c === pid)) startAct(s, api);
  },

  view(s, pid, api): DramaView {
    const scene = current(s);
    const live = s.phase !== "setup" && s.phase !== "end";
    const ids = api.ids();
    const cl = live && s.mode === "classic" && s.classic !== null ? CLASSICS[s.classic] : null;
    const rd = live && s.mode === "read" && s.read !== null ? READINGS[s.read] : null;
    // the words: the reader has them to read over first; everyone else once the reading starts
    const words = !!rd && (s.phase !== "brief" || s.cast.includes(pid));
    return {
      id: "drama",
      phase: s.phase,
      mode: s.mode,
      level: s.level,
      diff: s.diff,
      pen: s.pen,
      voice: s.voice ?? true,
      steps: s.steps ?? true,
      scape: s.scape ?? true,
      film: s.film && (s.phase === "brief" || s.phase === "reveal") ? { n: s.film.n, paused: s.film.paused, vol: s.film.vol, from: s.film.from, at: s.film.at, say: s.film.say, hops: s.film.hops ?? 0, ...(s.ng ? { to: s.ng.to } : {}) } : null,
      way: s.way ?? "stars",
      ng: inTeams(s)
        ? {
            // (between acts, as they'd be with whoever is here now)
            teams: BETWEEN.has(s.phase) ? teamsNow(s.teams ?? [], ids, s.sides) : (s.teams ?? []),
            most: mostTeams(ids.length),
            act: live && cl && s.ng && s.phase !== "reveal" ? ngView(s.ng, s.teams ?? [], s.ng.roles.map((i) => ({ role: cl.roles[i].name, play: cl.roles[i].play, first: cl.roles[i].first })), api) : null,
          }
        : null,
      ...(live && s.dealtAt ? { dealtAt: s.dealtAt } : {}),
      round: s.round,
      total: s.total,
      scene:
        live && scene
          ? {
              id: scene.id,
              kind: scene.kind,
              title: scene.title,
              setup: scene.setup,
              ask: scene.ask,
              culprit: scene.culprit,
              ...(scene.group ? { group: scene.group } : {}),
              ...(scene.art ? { art: scene.art } : {}),
              // (its lines, for whoever is on, in the order they speak; the culprit's extras for them alone)
              ...(scene.lines && (s.phase === "brief" || s.phase === "act")
                ? { lines: { beats: scene.lines.beats, roles: s.roles.map((i) => onStage(scene.lines!.roles[i], s.roles)), culprit: s.culprit === pid ? scene.lines.culprit : [] } }
                : {}),
            }
          : null,
      cast: live
        ? s.cast.map((c, j) => {
            if (scene) {
              const { name, brief, dress } = scene.roles[s.roles[j]];
              return { pid: c, role: name, brief, ...(dress ? { dress } : {}) };
            }
            // a famous scene: the part, how to play it, and the line to open with
            if (cl) return { pid: c, role: cl.roles[s.roles[j]].name, brief: cl.roles[s.roles[j]].play, first: cl.roles[s.roles[j]].first };
            // a reading: the way it's read, and this piece's own direction
            if (rd) return { pid: c, role: readKind(rd.kind)?.name ?? t("朗读", "Reading"), brief: rd.how, dress: readSets().get(rd.id)?.dress };
            return { pid: c, role: s.pk ? PK_STYLES[s.pk.styles[c]].s : t("", ""), brief: t("", "") };
          })
        : [],
      cset: s.cset ?? "zh",
      groups: s.groups ?? [],
      classic: cl ? { id: cl.id, set: cl.set, show: cl.show, year: cl.year, title: cl.title, setup: cl.setup, beats: cl.beats, see: cl.see, clips: clipsOf(s) } : null,
      rset: s.rset ?? "zh",
      rkinds: s.rkinds ?? [],
      read: rd ? { id: rd.id, set: rd.set, kind: rd.kind, art: readSets().get(rd.id)?.set, title: rd.title, how: rd.how, lines: words ? rd.lines : [] } : null,
      pk: live && s.pk ? { line: PK_LINES[s.pk.line], styles: Object.fromEntries(Object.entries(s.pk.styles).map(([c, i]) => [c, PK_STYLES[i].s])) } : null,
      me: (s.phase === "brief" || s.phase === "act" || s.phase === "vote") ? card(s, pid) : null,
      ready: s.ready,
      endsAt: s.endsAt,
      ...(s.phase === "end" && s.galaAt ? { galaAt: s.galaAt } : {}),
      actMs: s.actMs,
      twistAt: s.twistAt,
      // 跟读: which cue the act is on, of how many
      cue: s.phase === "act" && !s.ng ? { ...plan(s), i: s.cue ?? 0, at: s.cueSince ?? 0, ...(s.turnedAt ? { turned: s.turnedAt } : {}), ...(scene && !s.cur && TWIST_S[scene.id] ? { hold: holdFor(TWIST_S[scene.id]) } : {}) } : null,
      twist: scene && (s.twisted || s.phase === "vote" || s.phase === "reveal") ? twistOf(s, scene) : null,
      voted: Object.keys(s.votes),
      myVote: s.votes[pid] ?? null,
      // 台下喊一嗓子 (everyone sees who called what); 当场识破: how many, never whom, and this phone's own
      calls: s.phase === "act" ? (s.calls ?? []) : [],
      locked: s.phase === "act" || s.phase === "vote" ? Object.keys(s.locks ?? {}).length : 0,
      myLock: s.locks?.[pid]?.guess ?? null,
      result: s.phase === "reveal" ? s.result : null,
      stampAt: s.stamp ? s.stamp.at : 0,
      scores: s.scores,
      awards: s.awards,
      // 台下送花、扔番茄、飘弹幕: the act's counts and lines, the night's counts
      cheer: s.phase === "act" || s.phase === "reveal" ? s.cheer : {},
      night: s.night,
      // 谢幕: the night's acts, for the awards and the credits
      acts: s.phase === "end" ? s.acts : [],
      says: s.phase === "act" || s.phase === "reveal" ? s.says : [],
      credit: live && s.cur ? { pid: s.cur.by, name: s.cur.credit, ...(s.cur.ideas ? { ideas: s.cur.ideas } : {}) } : null,
      // what's been written here: titles only, the cards stay secret until played
      mine: s.mine.map((w) => ({ id: w.id, title: w.scene.title, by: w.by, played: s.used.includes(w.id) })),
      lib: s.lib.length,
      own: s.own ? { ideas: s.ideas ?? [], writing: s.writing ?? null, tongue: s.tongues?.[pid] ?? null, only: oneTongue(s, api) } : null,
      want: Object.fromEntries(Object.entries(s.want ?? {}).filter(([p]) => ids.includes(p))),
      next: upNext(s, api),
      peer: live && peerVote(s, api),
      crowd: live && !voters(s, api).length,
      // a monologue's three secrets, for the audience to choose from
      options: live && isSolo(scene) && s.order?.length ? s.order.map((i) => scene!.secrets![i]) : null,
    };
  },
};
