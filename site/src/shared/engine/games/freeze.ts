import type { FreezeView } from "../../protocol";
import { t, type Api, type GameDef } from "../api";

/**
 * Freeze Dance. Every phone plays the same track and cuts out at the same moment. Freeze.
 * Phones held in hand feel the motion and report it; everyone else is judged by the host
 * (or owns up). Knockout mode: whoever moves is out, last dancer standing wins.
 * Drinking mode: whoever moves drinks, everyone keeps dancing.
 * Freeze poses (on by default): each round names a pose (定格造型) everyone snaps into when the
 * music cuts, from freeze dance's "dance move roulette". The judge catches whoever moved or isn't
 * in it. The pose shows while they dance, so the freeze is still instant.
 * Slow motion (on by default, from round 2, half the rounds): for a few bars the music drops to half
 * speed and everyone dances in slow motion, from Johann Sebastian Joust (slow music, slow moves). A
 * phone in the hand that moves fast then gives its owner away, as at the freeze. The cut can land in
 * the slow part. All on the bar grid, so every phone slows on the same beat.
 * The camera (摄像头当裁判): a phone that isn't dancing (someone just watching, or out of the game)
 * stands on the table and judges through its camera. It boxes whoever moves in the hold but can't
 * tell who they are, so when it saw someone move, the judging waits (up to CHECK_MS) while its
 * phone, or the host, taps their names on the photo.
 */

type S = {
  phase: "ready" | "dance" | "freeze" | "check" | "result" | "end";
  mode: "out" | "drink";
  round: number;
  groove: string;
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
  /** how many the camera saw move in this hold (-1: it hasn't said) */
  camSaw: number;
  /** check: when the judging goes ahead without the camera's names */
  checkAt: number;
};

const GROOVES = ["disco", "house", "funk", "electro", "hiphop"];
/** the music starts this long after the tap, so every phone can line up on the same beat */
const LEAD_MS = 1800;
const FREEZE_MS = 3800;
const BETWEEN_MS = 5500;
/** how many poses the phones can draw (site/src/party/freeze/poses.tsx POSES) */
export const POSE_COUNT = 12;
/** each track's tempo (site/src/lib/music.ts GROOVES; the test checks they agree) */
export const GROOVE_BPM: Record<string, number> = { disco: 118, house: 124, funk: 104, electro: 128, hiphop: 90 };
/** a moment, after the music slows, to slow down before a held phone judges itself */
export const SLOW_GRACE_MS = 1200;
/** how long the judging waits for the camera's phone to name whoever it boxed */
export const CHECK_MS = 20000;

function startRound(s: S, api: Api) {
  s.round += 1;
  s.groove = s.round === 1 ? GROOVES[api.int(GROOVES.length)] : s.groove;
  // switch tracks every few rounds
  if (s.round > 1 && s.round % 3 === 1) s.groove = GROOVES[(GROOVES.indexOf(s.groove) + 1 + api.int(GROOVES.length - 1)) % GROOVES.length];
  s.musicAt = api.now + LEAD_MS;
  // shorter dances as the floor empties
  const lo = s.round <= 2 ? 9000 : 6000;
  const hi = s.round <= 2 ? 18000 : 15000;
  s.stopAt = s.musicAt + lo + api.int(hi - lo);
  s.slowAt = 0;
  s.slowEnd = 0;
  if (s.slowmo && s.round >= 2 && api.int(2) === 0) {
    const bar = (4 * 60000) / (GROOVE_BPM[s.groove] ?? 120);
    // after two or three bars, two or three bars of music at half speed (twice as long)
    s.slowAt = s.musicAt + (2 + api.int(2)) * bar;
    s.slowEnd = s.slowAt + (2 + api.int(2)) * 2 * bar;
    // the cut lands in the slow part half the time, else a few seconds after it
    s.stopAt = api.int(2) === 0 ? s.slowAt + 2500 + api.int(Math.max(1, s.slowEnd - s.slowAt - 3000)) : s.slowEnd + 2000 + api.int(5000);
  }
  s.judgeAt = s.stopAt + FREEZE_MS;
  s.moved = [];
  s.fast = [];
  s.camSaw = -1;
  s.checkAt = 0;
  // a new pose each round, never the same twice running
  s.pose = s.poses ? (s.pose < 0 ? api.int(POSE_COUNT) : (s.pose + 1 + api.int(POSE_COUNT - 1)) % POSE_COUNT) : -1;
  s.nextAt = 0;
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

function judge(s: S, api: Api) {
  const caught = s.moved.filter((pid) => s.alive.includes(pid));
  s.phase = "result";
  if (caught.length) {
    api.fx("out", caught[0]);
    if (s.mode === "out" && caught.length >= s.alive.length) {
      // everyone still dancing moved: nobody is out, they all drink and go again
      api.penalty(caught, "sip", t("木头人蹦迪：全都动了，再来一次", "Freeze Dance: everyone moved, go again"), { delay: 600 });
    } else if (s.mode === "out") {
      s.alive = s.alive.filter((pid) => !caught.includes(pid));
      s.out.push(...caught);
      api.penalty(caught, "two", t("木头人蹦迪：你动了，出局", "Freeze Dance: you moved, you're out"), { delay: 600 });
    } else {
      api.penalty(caught, "sip", t("木头人蹦迪：你动了", "Freeze Dance: you moved"), { delay: 600 });
    }
  } else api.fx("correct");
  if (s.mode === "out" && s.alive.length <= 1) {
    s.phase = "end";
    s.winner = s.alive[0] ?? null;
    api.fx("win", s.winner ?? undefined);
    if (s.winner) api.won([s.winner]);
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
      groove: "disco",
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
      case "go": {
        if (!host || (s.phase !== "ready" && s.phase !== "result")) return;
        startRound(s, api);
        return;
      }
      case "pause": {
        // stop after this round instead of rolling straight into the next
        if (!host) return;
        s.auto = !s.auto;
        if (!s.auto) {
          api.clear("auto");
          s.nextAt = 0;
        } else if (s.phase === "result") {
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
        Object.assign(s, { phase: "ready", round: 0, alive: api.ids(), out: [], moved: [], winner: null, auto: true, pose: -1, nextAt: 0, slowAt: 0, slowEnd: 0, fast: [], camSaw: -1, checkAt: 0 });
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
      api.clear("stop");
      api.clear("judge");
      api.clear("check");
      api.clear("auto");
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
      groove: s.groove,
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
      cam: s.cam,
      camSaw: s.camSaw,
      checkAt: s.checkAt,
    };
  },
};
