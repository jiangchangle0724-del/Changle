import type { FreezeView } from "../../protocol";
import { t, type Api, type GameDef } from "../api";
import { musicOk, olden, drawSong, planRound, songAfter, type Trick } from "./freezeRound";

/**
 * Freeze Dance. Every phone plays the same track and cuts out at the same moment. Freeze.
 * Phones held in hand feel the motion and report it; everyone else is judged by the host
 * (or owns up). Knockout mode: whoever moves is out, last dancer standing wins.
 * Drinking mode: whoever moves drinks, everyone keeps dancing.
 * The tricks (all on by default) come one a round from round 2, then at random (freezeRound.ts):
 * Freeze poses: a round names a pose (定格造型) everyone snaps into when the music cuts, from freeze
 * dance's "dance move roulette". The judge catches whoever moved or isn't in it. The pose shows while
 * they dance, so the freeze is still instant.
 * Slow motion: for a few bars the music drops to half speed and everyone dances in slow motion, from
 * Johann Sebastian Joust (slow music, slow moves). A phone in the hand that moves fast then gives its
 * owner away, as at the freeze. The cut can land in the slow part. All on the bar grid, so every phone
 * slows on the same beat.
 * Fake stop (假停, Dec 21): the music drops out for a moment on a bar line and comes straight back.
 * Nobody is judged; the phones only play it.
 * The camera (摄像头当裁判): a phone that isn't dancing (someone just watching, or out of the game)
 * stands on the table and judges through its camera. It boxes whoever moves in the hold but can't
 * tell who they are, so when it saw someone move, the judging waits (up to CHECK_MS) while its
 * phone, or the host, taps their names on the photo.
 */

type S = {
  phase: "ready" | "dance" | "freeze" | "check" | "result" | "end";
  mode: "out" | "drink";
  round: number;
  /** this round's song, and the one the next round will play (the phones fetch it meanwhile) */
  song: string;
  next?: string;
  /** what was asked for: "mix", a kind of music, or one song; and what has been played at this table */
  music?: string;
  heard?: string[];
  musicAt: number;
  stopAt: number;
  judgeAt: number;
  alive: string[];
  out: string[];
  moved: string[];
  sensors: string[];
  winner: string | null;
  auto: boolean;
  /** freeze poses on */
  poses: boolean;
  /** this round's pose (an index into the phones' POSES), -1 for none */
  pose: number;
  /** when the next round starts by itself (0: it doesn't, paused or not judged yet) */
  nextAt: number;
  /** slow motion on */
  slowmo: boolean;
  /** this round's slow stretch (server time, on bar lines; 0: none) */
  slowAt: number;
  slowEnd: number;
  /** caught moving fast in the slow stretch (also in moved) */
  fast: string[];
  /** the phone judging through its camera (not dancing), if any */
  cam: string | null;
  /** fake stops on; this round's (server time; 0: none) */
  fakes: boolean;
  fakeAt: number;
  fakeEnd: number;
  /** the trick this round is the first to use */
  fresh: Trick | null;
  /** how often each has been caught, and the round each went out in */
  falls: Record<string, number>;
  outAt: Record<string, number>;
  /** how many the camera saw move in this hold (-1: it hasn't said) */
  camSaw: number;
  /** check: when the judging goes ahead without the camera's names */
  checkAt: number;
  /** one left, and the last to fall drinking: when the winner is crowned (0: not yet) */
  crownAt?: number;
};

/** the music starts this long after the tap, so every phone can line up on the same beat; longer when there's a new trick to read */
const LEAD_MS = 1800;
const FRESH_MS = 1900;
/** from the judging to the next round */
export const BETWEEN_MS = 6000;
/** the fallen are seen lying there this long before the drink is stamped over everything (it stays under five seconds) */
const SEEN_MS = 1100;
/** the last one to fall drinks first; then the winner turns to gold, with nothing in the way */
export const CROWN_MS = 5800;
/** a moment, after the music slows, to slow down before a held phone judges itself */
export const SLOW_GRACE_MS = 1200;
/** how long the judging waits for the camera's phone to name whoever it boxed */
export const CHECK_MS = 20000;

function startRound(s: S, api: Api) {
  s.round += 1;
  const int = (n: number) => api.int(n);
  s.song = s.next ?? drawSong(s.music ?? "mix", s.heard ?? [], new Date(api.now), int);
  s.heard = [...(s.heard ?? []).filter((x) => x !== s.song), s.song].slice(-30);
  s.next = songAfter(s.round, s.song, s.music ?? "mix", s.heard, new Date(api.now), int);
  const plan = planRound(s.round, { poses: s.poses, slowmo: s.slowmo, fakes: s.fakes ?? true }, { pose: s.pose }, int, s.song);
  s.fresh = plan.fresh;
  s.pose = plan.pose;
  s.musicAt = api.now + LEAD_MS + (plan.fresh ? FRESH_MS : 0);
  const at = (ms: number) => (ms ? s.musicAt + ms : 0);
  s.stopAt = s.musicAt + plan.stop;
  s.slowAt = at(plan.slowAt);
  s.slowEnd = at(plan.slowEnd);
  s.fakeAt = at(plan.fakeAt);
  s.fakeEnd = at(plan.fakeEnd);
  s.judgeAt = s.stopAt + plan.hold;
  s.moved = [];
  s.fast = [];
  s.camSaw = -1;
  s.checkAt = 0;
  s.nextAt = 0;
  s.crownAt = 0;
  s.phase = "dance";
  api.timer("stop", s.stopAt);
  api.timer("judge", s.judgeAt);
  api.clear("auto");
}

/** The camera's names are in (or it went): judge now. */
function done(s: S, api: Api) {
  api.clear("check");
  s.checkAt = 0;
  judge(s, api);
}

/** Someone's the last one standing, and the last to fall is being dealt with. */
const settled = (s: S) => s.phase === "result" && (s.crownAt ?? 0) > 0;

function crown(s: S, api: Api) {
  api.clear("crown");
  s.crownAt = 0;
  s.phase = "end";
  s.winner = s.alive[0] ?? null;
  api.fx("win", s.winner ?? undefined);
  if (s.winner) api.won([s.winner]);
}

function judge(s: S, api: Api) {
  const caught = s.moved.filter((pid) => s.alive.includes(pid));
  s.phase = "result";
  s.falls ??= {};
  s.outAt ??= {};
  for (const pid of caught) s.falls[pid] = (s.falls[pid] ?? 0) + 1;
  if (caught.length) {
    api.fx("out", caught[0]);
    if (s.mode === "out" && caught.length >= s.alive.length) {
      // everyone still dancing moved: nobody is out, they all drink and go again
      api.penalty(caught, "sip", t("木头人蹦迪：全都动了，再来一次", "Freeze Dance: everyone moved, go again"), { delay: SEEN_MS });
    } else if (s.mode === "out") {
      s.alive = s.alive.filter((pid) => !caught.includes(pid));
      s.out.push(...caught);
      for (const pid of caught) s.outAt[pid] = s.round;
      api.penalty(caught, "two", t("木头人蹦迪：你动了，出局", "Freeze Dance: you moved, you're out"), { delay: SEEN_MS });
    } else {
      api.penalty(caught, "sip", t("木头人蹦迪：你动了", "Freeze Dance: you moved"), { delay: SEEN_MS });
    }
  } else api.fx("correct");
  if (s.mode === "out" && s.alive.length <= 1) {
    s.crownAt = api.now + CROWN_MS;
    api.timer("crown", s.crownAt);
    return;
  }
  if (s.auto) {
    s.nextAt = api.now + BETWEEN_MS;
    api.timer("auto", s.nextAt);
  }
}

export const freeze: GameDef<S> = {
  id: "freeze",
  min: 2,
  // a phone just watching can stand up as the camera and name whoever it boxed
  watcherActs: ["cam", "camsaw", "camdone", "catch"],
  init(api) {
    return {
      phase: "ready",
      mode: "out",
      round: 0,
      song: "mirror-ball",
      next: drawSong("mix", [], new Date(api.now), (n) => api.int(n)),
      music: "mix",
      heard: [],
      musicAt: 0,
      stopAt: 0,
      judgeAt: 0,
      alive: api.ids(),
      out: [],
      moved: [],
      sensors: [],
      winner: null,
      auto: true,
      poses: true,
      pose: -1,
      nextAt: 0,
      slowmo: true,
      slowAt: 0,
      slowEnd: 0,
      fast: [],
      fakes: true,
      fakeAt: 0,
      fakeEnd: 0,
      fresh: null,
      falls: {},
      outAt: {},
      cam: null,
      camSaw: -1,
      checkAt: 0,
    };
  },

  act(s, pid, g, api) {
    const host = api.isHost(pid);
    switch (g.x) {
      case "mode": {
        if (!host || s.phase !== "ready" || (g.mode !== "out" && g.mode !== "drink")) return;
        s.mode = g.mode;
        return;
      }
      case "poses": {
        if (!host || s.phase !== "ready") return;
        s.poses = !!g.on;
        return;
      }
      case "slowmo": {
        if (!host || s.phase !== "ready") return;
        s.slowmo = !!g.on;
        return;
      }
      case "fakes": {
        if (!host || s.phase !== "ready") return;
        s.fakes = !!g.on;
        return;
      }
      case "music": {
        if (!host || s.phase !== "ready" || !musicOk(g.id)) return;
        s.music = g.id;
        s.next = drawSong(g.id, s.heard ?? [], new Date(api.now), (n) => api.int(n));
        return;
      }
      case "finish": {
        // a game where nobody goes out ends when the host says so, with everyone's falls counted
        if (!host || s.phase !== "result" || s.mode !== "drink") return;
        api.clear("auto");
        s.nextAt = 0;
        s.phase = "end";
        s.winner = null;
        api.fx("win");
        return;
      }
      case "go": {
        if (!host || (s.phase !== "ready" && s.phase !== "result")) return;
        if (settled(s)) crown(s, api);
        else startRound(s, api);
        return;
      }
      case "pause": {
        // stop after this round instead of rolling straight into the next
        if (!host) return;
        s.auto = !s.auto;
        if (!s.auto) {
          api.clear("auto");
          s.nextAt = 0;
        } else if (s.phase === "result" && !settled(s)) {
          s.nextAt = api.now + BETWEEN_MS;
          api.timer("auto", s.nextAt);
        }
        return;
      }
      case "moved": {
        // a phone felt itself move (or its owner owned up) after the music stopped, or moved fast in
        // the slow stretch (a little slack each side for the trip to the server)
        if (!s.alive.includes(pid) || s.moved.includes(pid)) return;
        const slow = s.phase === "dance" && s.slowAt > 0 && api.now >= s.slowAt + SLOW_GRACE_MS - 300 && api.now <= Math.min(s.slowEnd, s.stopAt) + 600;
        if (s.phase !== "freeze" && !slow) return;
        s.moved.push(pid);
        if (slow) s.fast.push(pid);
        return;
      }
      case "catch": {
        // the host, or the camera's phone (from its photo)
        const target = String(g.pid ?? "");
        if ((!host && pid !== s.cam) || (s.phase !== "freeze" && s.phase !== "check") || !s.alive.includes(target)) return;
        if (s.moved.includes(target)) s.moved = s.moved.filter((p) => p !== target);
        else s.moved.push(target);
        return;
      }
      case "cam": {
        // a phone that isn't on the floor stands up as the camera (the last one to ask); its phone or the host stands it down
        if (g.on) {
          if (s.alive.includes(pid) && s.phase !== "end") return;
          s.cam = pid;
        } else if (pid === s.cam || host) {
          s.cam = null;
          if (s.phase === "check") done(s, api);
        }
        return;
      }
      case "camsaw": {
        // the camera's count at the end of the hold (a late one that saw nobody ends the wait)
        if (pid !== s.cam || (s.phase !== "freeze" && s.phase !== "check")) return;
        s.camSaw = Math.max(0, Math.min(20, Math.round(Number(g.n) || 0)));
        if (s.phase === "check" && s.camSaw === 0) done(s, api);
        return;
      }
      case "camdone": {
        // the names are in: judge
        if ((pid !== s.cam && !host) || s.phase !== "check") return;
        done(s, api);
        return;
      }
      case "sensor": {
        if (g.on) {
          if (!s.sensors.includes(pid)) s.sensors.push(pid);
        } else s.sensors = s.sensors.filter((p) => p !== pid);
        return;
      }
      case "again": {
        if (!host || s.phase !== "end") return;
        Object.assign(s, { phase: "ready", round: 0, alive: api.ids(), out: [], moved: [], winner: null, auto: true, pose: -1, nextAt: 0, slowAt: 0, slowEnd: 0, fakeAt: 0, fakeEnd: 0, fresh: null, falls: {}, outAt: {}, fast: [], camSaw: -1, checkAt: 0 });
        s.next = drawSong(s.music ?? "mix", s.heard ?? [], new Date(api.now), (n) => api.int(n));
        // someone out who held the camera dances again
        if (s.cam && s.alive.includes(s.cam)) s.cam = null;
        return;
      }
    }
  },

  timer(s, key, _data, api) {
    if (key === "stop" && s.phase === "dance") {
      s.phase = "freeze";
      api.fx("freeze");
    } else if (key === "judge" && s.phase === "freeze") {
      // the camera saw someone move (or hasn't said): wait for its phone to name them
      if (s.cam && api.online(s.cam) && s.camSaw !== 0) {
        s.phase = "check";
        s.checkAt = api.now + CHECK_MS;
        api.timer("check", s.checkAt);
      } else judge(s, api);
    } else if (key === "check" && s.phase === "check") judge(s, api);
    else if (key === "crown" && settled(s)) crown(s, api);
    else if (key === "auto" && s.phase === "result" && s.auto) startRound(s, api);
  },

  join(s, pid) {
    // the camera's phone came onto the floor: it isn't the camera any more
    if (s.cam === pid) s.cam = null;
    // in drinking mode anyone can jump on the floor; knockout waits for the next game
    if (s.mode === "drink" || s.phase === "ready") if (!s.alive.includes(pid)) s.alive.push(pid);
  },

  leave(s, pid, api) {
    if (s.cam === pid) {
      s.cam = null;
      if (s.phase === "check") done(s, api);
    }
    s.alive = s.alive.filter((p) => p !== pid);
    s.sensors = s.sensors.filter((p) => p !== pid);
    s.moved = s.moved.filter((p) => p !== pid);
    if (s.mode === "out" && s.phase !== "ready" && s.phase !== "end" && s.alive.length <= 1) {
      // (already on its way: the crown comes when it was going to)
      if (settled(s) && s.alive.length) return;
      api.clear("stop");
      api.clear("judge");
      api.clear("check");
      api.clear("auto");
      api.clear("crown");
      s.crownAt = 0;
      s.phase = "end";
      s.winner = s.alive[0] ?? null;
      s.nextAt = 0;
    }
  },

  view(s): FreezeView {
    return {
      id: "freeze",
      phase: s.phase,
      mode: s.mode,
      round: s.round,
      ...olden(s.song),
      tune: s.song,
      next: s.next,
      music: s.music ?? "mix",
      musicAt: s.musicAt,
      stopAt: s.stopAt,
      judgeAt: s.judgeAt,
      alive: s.alive,
      out: s.out,
      moved: s.moved,
      sensors: s.sensors,
      winner: s.winner,
      auto: s.auto,
      poses: s.poses,
      pose: s.phase === "ready" ? -1 : s.pose,
      nextAt: s.nextAt,
      slowmo: s.slowmo,
      slowAt: s.slowAt,
      slowEnd: s.slowEnd,
      fast: s.fast,
      fakes: s.fakes ?? true,
      fakeAt: s.fakeAt ?? 0,
      fakeEnd: s.fakeEnd ?? 0,
      fresh: s.phase === "dance" ? (s.fresh ?? null) : null,
      falls: s.falls ?? {},
      outAt: s.outAt ?? {},
      cam: s.cam,
      camSaw: s.camSaw,
      checkAt: s.checkAt,
    };
  },
};
