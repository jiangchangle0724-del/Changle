// The other ways to play a round (Steve, 2026-12-22: "游戏时间太短了，关卡太少了，可玩性不够，也许可以增加淘汰筛选挑战赛或者更多的玩法").
// The same crowd, the same stick and fist, another aim:
//
// * 烫手团子 (hot): one player has a hot dumpling, and it goes off when its fuse runs out. Punch another
//   player and it's theirs (they slip into another body with it). Whoever has it when it goes off loses a
//   life; out of lives, they're out. The last one in wins. Only whoever has it can hand it on; a player hit
//   by anyone else goes down where they stand, for all to see. Its flame leans towards the nearest player,
//   and it gets hotter the nearer they are; right beside them it stands straight up, and which of the
//   bodies there it is, is up to your eyes. Whoever has it runs a little faster than anyone else, and in
//   its last seconds every screen shows which body has it.
// * 抢皇冠 (crown): one player wears a crown nobody else can see, and every second of it counts. It glints
//   now and then, on every screen. Punch whoever wears it and it's yours (both slip into other bodies).
//   First to CROWN_GOAL_MS wins.
// * 木头人 (statues): the crowd walks from one side of the floor to the other while the big dumpling on the
//   stage looks away. When it turns round, everyone freezes: a player still pushing their stick is seen,
//   and starts again. First home wins.
//
// Pure, like the rest of the rules (index.ts calls in here, and everything goes by the round's seed).
import {
  ARENA,
  EXIT_PAST,
  FIELD,
  MAX_PLAYERS,
  RUN_PACE,
  STUN_MS,
  addEvent,
  asPasserBy,
  cutNow,
  gettingReady,
  givenBack,
  idHash,
  isDown,
  momentAt,
  seeded,
  slipInto,
  type Character,
  type CrowdStep,
  type MatchState,
  type Vector
} from "./index";

export type Mode = "classic" | "hot" | "crown" | "statues";
export const MODES: readonly Mode[] = ["classic", "hot", "crown", "statues"];

/** The most players a round of it takes: 木头人, a race, a whole room of them; anything else, FIELD, and everyone else is a trickster. */
export const fieldFor = (mode: Mode): number => (mode === "statues" ? MAX_PLAYERS : FIELD);

/** a round in each of the other modes runs this long at the most (they nearly always end by themselves) */
export const MODE_MS: Record<Exclude<Mode, "classic">, number> = { hot: 270_000, crown: 180_000, statues: 180_000 };

// ---------- 烫手团子 ----------

/** the first one lands on someone this long into the round, the next ones this long after each goes off */
export const HOT_FIRST_MS = 1_400;
export const HOT_REST_MS = 3_800;
/** whoever just handed it on can't be handed it straight back */
export const HOT_SAFE_MS = 4_500;
/** handed on late, there's still this long to get rid of it; however often it's handed on, it goes off this long after it would have at the latest */
export const HOT_LEAST_MS = 6_500;
export const HOT_EXTRA_MS = 15_000;
/** whoever has it runs this much faster (it's hot) */
export const HOT_RUN = 1.12;
/** from this far off a player starts to warm it; this near, its flame stands straight up */
const HOT_FEELS = 34;
export const HOT_CLOSE = 10;
/** this long before it goes off, everyone sees which body has it */
export const HOT_GLOW_MS = 3_500;

/** A fuse gets shorter as fewer are left. */
export const fuseFor = (left: number) => (left >= 7 ? 26_000 : left >= 5 ? 24_000 : left === 4 ? 22_000 : left === 3 ? 20_000 : 18_000);
/** How many times it can go off in someone's hands before they're out: few players have more lives, so a round lasts. */
export const livesFor = (players: number) => (players <= 2 ? 3 : players <= 4 ? 2 : 1);

export interface HotState {
  /** who has it (null: before the first, and between two) */
  holder: string | null;
  /** who handed it to them, and until when it can't go back there */
  from: string | null;
  safeUntil: number;
  /** when it goes off, how long its fuse is in all, and by when it goes off however often it's handed on */
  fuseAt: number;
  lasts: number;
  latest: number;
  /** when the next one lands on someone (null: one is about) */
  nextAt: number | null;
  lives: Record<string, number>;
  /** how many lives everyone began with */
  began?: number;
  /** a level's: its fuse is this long, however many are left */
  fuse?: number;
}

// ---------- 抢皇冠 ----------

export const CROWN_FIRST_MS = 1_400;
/** this long with the crown wins */
export const CROWN_GOAL_MS = 45_000;
/** it glints this long after it changed heads, then this often */
export const GLINT_FIRST_MS = 4_800;
export const GLINT_EVERY_MS = 6_200;
/** whoever takes it slips away this long after the punch */
export const THIEF_AWAY_MS = 420;

export interface CrownState {
  holder: string | null;
  /** how long everyone has worn it (ms) */
  kept: Record<string, number>;
  /** how many times each took it */
  takes: Record<string, number>;
  glintAt: number;
  /** this long wins it (null: it runs its whole time, the most wins) */
  goal: number | null;
}

// ---------- 木头人 ----------

/** where everyone starts from, and the line they walk to */
export const START_X = 24;
export const FINISH_X = 91;
/** 木头人's floor starts further down: the big dumpling stands on its back edge, in front of everything (modeFx.ts) */
export const STATUES_TOP = 16;
/** how far up the floor anyone can go, as it's played */
export const topOf = (mode: Mode | undefined): number => (mode === "statues" ? STATUES_TOP : ARENA.marginY);
/** this many times across to be home */
export const STATUES_LAPS = 3;
/** a player's top speed here: a little quicker than the quickest passer-by */
export const STATUES_SPEED = 5.4;
/** the dumpling's call before it turns round (everyone still walks): now quick, now slow; and how long after it has turned a stick still held is seen */
export const CALL_MS = { least: 700, most: 1_900 } as const;
export const STOP_GRACE_MS = 650;

export interface StatuesState {
  /** how many times across to be home */
  laps: number;
  /** how many times the dumpling saw each move */
  caught: Record<string, number>;
  /** a level's: it calls this much quicker (1: as ever) */
  quick?: number;
}

export interface Beat {
  /** go: it looks away, walk; call: it's about to turn; stop: it looks at you */
  phase: "go" | "call" | "stop";
  /** the turn this is (0 is the first) */
  n: number;
  since: number;
  endsAt: number;
}

/** What the big dumpling is doing now, by the round's dice: walk a while, the call, then a stare. `quick`: how much quicker it calls (and turns away for a little less). */
export function statueBeat(seed: number, startedAt: number, now: number, quick = 1): Beat {
  let at = startedAt;
  for (let n = 0; ; n++) {
    const random = seeded(Math.imul(seed, 40_503) + n * 7_919);
    const go = n === 0 ? 3_000 : (1_500 + random() * 2_700) / Math.sqrt(quick);
    const call = (n === 0 ? 1_400 : CALL_MS.least + random() * (CALL_MS.most - CALL_MS.least)) / quick;
    const stop = 1_600 + random() * 1_500;
    if (now < at + go) return { phase: "go", n, since: at, endsAt: at + go };
    at += go;
    if (now < at + call) return { phase: "call", n, since: at, endsAt: at + call };
    at += call;
    if (now < at + stop) return { phase: "stop", n, since: at, endsAt: at + stop };
    at += stop;
  }
}

/** A passer-by walking across with everyone else: its own pace, its own lane, now and then a turn it sits out, and always still in time. */
export function marchStep(body: Pick<Character, "id" | "x" | "y" | "plan" | "facing">, game: Pick<MatchState, "seed" | "startedAt" | "statues">, now: number): CrowdStep {
  const still: CrowdStep = { plan: body.plan, heading: { x: 0, y: 0 }, pace: 0, face: 0, glance: false, leaving: true };
  const own = idHash(body.id);
  if (now < game.startedAt) return { ...still, glance: own % 3 === 0, face: null };
  // (out of the picture: round to the start again, in a hurry)
  if (body.x < -12 || body.x > ARENA.width + 12) return { ...still, heading: { x: 1, y: 0 }, pace: RUN_PACE, face: null };
  const beat = statueBeat(game.seed, game.startedAt, now, game.statues?.quick);
  const dice = seeded(Math.imul(own, 131) + beat.n * 97 + game.seed);
  // (over the line they hurry off, and stop the sooner for it: there's always someone on their way round to get up in, modeAway)
  const over = body.x > FINISH_X + 1;
  const late = dice() * (over ? 0 : 1);
  // (some hang about at the start for a turn or three: there's always a crowd there to get up in)
  const early = body.x > 5 + ((own >>> 3) % 14) && body.x < START_X;
  const sits = dice() < (early ? 0.55 : body.x < 5 ? 0 : 0.12);
  const careful = dice() < 0.3;
  // (never seen moving: under half a second to stop, well inside STOP_GRACE_MS)
  if (beat.phase === "stop" && now >= beat.since + 90 + late * 360) return still;
  if (beat.phase === "call" && careful && now >= beat.since + 250 + late * 700) return still;
  if (beat.phase === "go" && (sits || now < beat.since + 100 + late * 650)) return { ...still, glance: sits };
  const pace = over ? 1 : 0.44 + ((own >>> 5) % 100) / 100 * 0.2;
  // (each keeps to a line of its own across the floor, wandering a little either side of it)
  const lane = STATUES_TOP + 3 + ((own >>> 12) % 1000) / 1000 * (ARENA.height - ARENA.marginY - STATUES_TOP - 6) + Math.sin(body.x / 13 + own) * 3;
  const y = Math.max(-0.4, Math.min(0.4, (lane - body.y) / 14));
  const length = Math.hypot(1, y);
  return { plan: body.plan, heading: { x: 1 / length, y: y / length }, pace, face: null, glance: false, leaving: true };
}

// ---------- all of them ----------

/** a player nobody has knocked down gets no rest from this: standing about in one place this long, they sneeze, for all to see */
export const SNEEZE_MS = 6_500;
const SNEEZE_REACH = 3.6;
/** knocked down by someone with nothing to hand them: a while before it can happen again */
const PROOF_MS = 3_200;

/** Everyone still in it: they began it, aren't out and aren't home. */
export const stillIn = (state: Pick<MatchState, "roster" | "fallen" | "home">) => (state.roster ?? []).filter((owner) => !state.fallen?.includes(owner) && !state.home?.includes(owner));

const bodyOf = (state: MatchState, owner: string | null) => (owner ? state.characters.find((body) => body.ownerId === owner) : undefined);
const onFeet = (body: Character | undefined, now: number): body is Character => !!body && now >= body.stunnedUntil && body.hideAt === null;
/** On their feet, or dizzy on them (a wrong punch of their own): they can be hit. */
const inReach = (body: Character | undefined, now: number): body is Character => !!body && !isDown(body, now) && body.hideAt === null;

/** A round's own state for its mode, as it begins. */
export function modeStart(mode: Mode, players: readonly string[], startedAt: number, options: { keep?: number; laps?: number; goalMs?: number | null; lives?: number; fuseMs?: number; quick?: number }): Partial<MatchState> {
  if (mode === "classic") return {};
  const base = { mode, roster: [...players], fallen: [], home: [], keep: options.keep ?? 1 };
  if (mode === "hot") {
    const lives = options.lives ?? livesFor(players.length);
    return { ...base, hot: { holder: null, from: null, safeUntil: 0, fuseAt: 0, lasts: 0, latest: 0, nextAt: startedAt + HOT_FIRST_MS, began: lives, lives: Object.fromEntries(players.map((owner) => [owner, lives])), ...(options.fuseMs ? { fuse: options.fuseMs } : {}) } };
  }
  if (mode === "crown") return { ...base, crown: { holder: null, kept: {}, takes: {}, glintAt: 0, goal: options.goalMs === undefined ? CROWN_GOAL_MS : options.goalMs } };
  return { ...base, statues: { laps: options.laps ?? STATUES_LAPS, caught: {}, ...(options.quick ? { quick: options.quick } : {}) } };
}

/** The nearest player the dumpling can be handed to, from whoever has it: which way, and how far (null: nobody has it, or there's nobody to hand it to). */
function nearestOf(state: MatchState, now: number): { x: number; y: number; far: number } | null {
  const hot = state.hot;
  const holder = bodyOf(state, hot?.holder ?? null);
  if (!hot || !holder) return null;
  let nearest: { x: number; y: number; far: number } | null = null;
  for (const owner of stillIn(state)) {
    if (owner === hot.holder || (owner === hot.from && now < hot.safeUntil)) continue;
    const body = bodyOf(state, owner);
    if (!inReach(body, now)) continue;
    const x = body.x - holder.x;
    const y = body.y - holder.y;
    const far = Math.hypot(x, y);
    if (!nearest || far < nearest.far) nearest = { x, y, far };
  }
  return nearest;
}

/** How hot the dumpling is in its holder's hands (0 to 1), by how near the nearest player is it can be handed to. */
export function heatOf(state: MatchState, now: number): number {
  const nearest = nearestOf(state, now);
  return nearest ? Math.max(0, Math.min(1, 1 - (nearest.far - HOT_CLOSE / 2) / (HOT_FEELS - HOT_CLOSE / 2))) : 0;
}

/** Which way its flame leans: to the nearest player, roughly (one of eight, as an angle); null right beside them, and when there's nobody. */
export function leanOf(state: MatchState, now: number): number | null {
  const nearest = nearestOf(state, now);
  if (!nearest || nearest.far < HOT_CLOSE) return null;
  return (Math.round(Math.atan2(nearest.y, nearest.x) / (Math.PI / 4)) * Math.PI) / 4;
}

/** The body the dumpling is about to go off in, for every screen in its last seconds (its number in the crowd). */
export function glowOf(state: MatchState, now: number): number | null {
  const hot = state.hot;
  if (!hot?.holder || now < hot.fuseAt - HOT_GLOW_MS) return null;
  const body = bodyOf(state, hot.holder);
  return inReach(body, now) ? state.characters.indexOf(body) : null;
}

/** How fast a player can go, in the modes with a pace of their own (null: as in 混战). */
export function modeSpeed(state: Pick<MatchState, "mode" | "hot">, owner: string | null, usual: number): number {
  if (state.mode === "statues") return STATUES_SPEED;
  return state.hot?.holder && state.hot.holder === owner ? usual * HOT_RUN : usual;
}

/** Down they go; `away`: and up again in another body. */
function down(body: Character, by: Vector | null, now: number, away: boolean, lasts = STUN_MS): void {
  body.stunnedUntil = now + lasts;
  body.dizzyUntil = undefined;
  body.hideAt = away ? now + lasts : null;
  body.blendUntil = 0;
  body.attackResolveAt = null;
  body.attackResolved = false;
  body.velocity = { x: 0, y: 0 };
  body.recoil = by ? { x: by.x * 17, y: by.y * 17 } : { x: 0, y: 0 };
  body.pose = "stunned";
  body.restAt = undefined;
}

/** The round is over: whoever is best wins it. */
export function modeOver(state: MatchState): void {
  const order = modeRanking(state);
  state.phase = "over";
  state.winnerId = order[0] ?? null;
  if (state.hot) state.hot = { ...state.hot, holder: null, nextAt: null };
  addEvent(state, "over", state.winnerId, null);
}

/** A player's punch on another player, in the other modes. */
export function modePunch(state: MatchState, attacker: Character, target: Character, now: number, facing = attacker.facing): void {
  const by = { x: Math.cos(facing), y: Math.sin(facing) };
  const hunter = attacker.ownerId!;
  const hunted = target.ownerId!;
  const hot = state.hot;
  const crown = state.crown;
  state.commotions = [...(state.commotions ?? []), { x: target.x, y: target.y, at: now, who: target.id }];
  if (hot && hot.holder === hunter && !(hot.from === hunted && now < hot.safeUntil)) {
    // handed on: theirs now, in another body
    attacker.score++;
    attacker.scoredAt = now;
    target.tagged++;
    down(target, by, now, true);
    state.hot = { ...hot, holder: hunted, from: hunter, safeUntil: now + HOT_SAFE_MS, fuseAt: Math.min(hot.latest, Math.max(hot.fuseAt, now + HOT_LEAST_MS)) };
    addEvent(state, "hot", hunter, hunted);
    return;
  }
  if (crown && crown.holder === hunted) {
    // taken: the thief slips away too, or everyone who saw the punch would have them
    target.tagged++;
    down(target, by, now, true);
    attacker.hideAt = now + THIEF_AWAY_MS;
    state.crown = { ...crown, holder: hunter, takes: { ...crown.takes, [hunter]: (crown.takes[hunter] ?? 0) + 1 }, glintAt: now + GLINT_FIRST_MS };
    addEvent(state, "crown", hunter, hunted);
    return;
  }
  // nothing to hand over or to take: down they go where they stand, and everyone sees who that was (in the
  // walk across: up again in someone further back)
  target.tagged++;
  if (state.statues) target.backTo = target.x - 16;
  down(target, by, now, !!state.statues, state.statues ? STUN_MS : STUN_MS * 0.85);
  target.proofUntil = now + PROOF_MS;
  addEvent(state, "shove", hunter, hunted);
}

/** Someone just knocked down for nothing can't be again for a moment: a punch goes through them. */
export const proof = (body: Pick<Character, "proofUntil">, now: number) => now < (body.proofUntil ?? 0);

/** nobody suits yet: they stay in the body they have, and it's looked at again the next tick */
export const NOT_YET = -2;

/** Which passer-by a player gets up in (their number in the crowd), or -1: anyone a way off (index.ts hideAway's own choice), or NOT_YET. */
export function modeAway(state: MatchState, index: number, free: readonly { character: Character; at: number }[]): number {
  if (!state.statues) return -1;
  // the walk across: seen moving, or across once with another lap to go, back to the start; knocked down, a
  // way back. Never further on than they were
  const body = state.characters[index];
  const back = body.backTo ?? body.x - 16;
  const behind = free.filter(({ character }) => character.x < body.x - 2);
  // (and not in the near corner, if there's anyone else: a phone's stick is over it)
  const cost = ({ x, y }: Character) => Math.abs(x - back) + Math.max(0, y - 40) * 1.2;
  const nearest = behind.length ? behind.reduce((a, b) => (cost(b.character) < cost(a.character) ? b : a)) : null;
  if (nearest && nearest.character.x < back + 9) return nearest.at;
  // (nobody about there: someone on their way round, out of the picture, comes in at the edge)
  const round = state.characters.findIndex((other) => other.kind === "npc" && !other.gone && (other.x < -12 || other.x > ARENA.width + 12));
  if (round >= 0) {
    state.characters[round].x = 1;
    state.characters[round].velocity = { x: 0, y: 0 };
    return round;
  }
  // (nobody there either, when several are across at once: they set off by themselves, goRound, till somebody is.
  // They used to get up in whoever was nearest behind, or stay at the far side and be across again at once: one
  // time across in nine with eight people, 2026-12-30)
  return NOT_YET;
}

/**
 * 木头人, and nobody to get up in yet (NOT_YET): whoever is across runs on, off the far side as everyone does and in
 * again at the near one; anyone sent back goes back on foot. Which way they're headed (their stick has no say), or
 * null once they're there and it's theirs again. Everyone sees them stop when the dumpling looks, like anyone.
 */
export function goRound(state: MatchState, body: Character, now: number): Vector | null {
  if (body.x > ARENA.width + 12) body.x = 1;
  const back = Math.max(ARENA.marginX + 1, (body.backTo ?? 0) + 9);
  if (body.x <= back) {
    body.hideAt = null;
    body.backTo = undefined;
    addEvent(state, "hide", body.ownerId, null);
    return null;
  }
  const beat = statueBeat(state.seed, state.startedAt, now, state.statues?.quick);
  if (beat.phase === "stop" && now >= beat.since + 250) return { x: 0, y: 0 };
  return { x: body.x >= FINISH_X - 1 ? 1 : -1, y: 0 };
}

/** One tick of a mode, before anyone moves. */
export function modeTick(state: MatchState, elapsed: number, now: number): void {
  if (gettingReady(state, now) || state.phase !== "playing") return;
  if (state.hot) hotTick(state, now);
  else if (state.crown) crownTick(state, elapsed, now);
}

function someone(state: MatchState, but: string | null, now: number): string | null {
  if (state.first && !state.events.length) return state.first;
  const all = stillIn(state).filter((owner) => bodyOf(state, owner));
  const ready = all.filter((owner) => onFeet(bodyOf(state, owner), now));
  const others = (ready.length ? ready : all).filter((owner) => owner !== but);
  const list = others.length ? others : ready.length ? ready : all;
  if (!list.length) return null;
  return list[Math.floor(seeded(Math.imul(state.seed, 31) + state.nextEventId * 101)() * list.length)];
}

function hotTick(state: MatchState, now: number): void {
  const hot = state.hot!;
  if (hot.nextAt !== null) {
    if (now < hot.nextAt) return;
    const holder = someone(state, hot.from, now);
    if (!holder) return;
    const lasts = hot.fuse ?? fuseFor(stillIn(state).length);
    state.hot = { ...hot, holder, from: null, safeUntil: 0, fuseAt: now + lasts, lasts, latest: now + lasts + HOT_EXTRA_MS, nextAt: null };
    addEvent(state, "hot", null, holder);
    return;
  }
  if (!hot.holder || now < hot.fuseAt) return;
  // it goes off
  const owner = hot.holder;
  const body = bodyOf(state, owner);
  const lives = Math.max(0, (hot.lives[owner] ?? 1) - 1);
  state.hot = { ...hot, holder: null, from: owner, safeUntil: 0, nextAt: now + HOT_REST_MS, lives: { ...hot.lives, [owner]: lives } };
  addEvent(state, "boom", null, owner, { body: body ? state.characters.indexOf(body) : undefined, n: lives });
  if (body) {
    state.commotions = [...(state.commotions ?? []), { x: body.x, y: body.y, at: now, who: body.id }];
    const angle = ((idHash(body.id) + state.nextEventId * 37) % 628) / 100;
    down(body, { x: Math.cos(angle) * 0.8, y: Math.sin(angle) * 0.8 }, now, true, STUN_MS + 500);
    // (out: from here on they're a trickster in the crowd, their punches feints: nobody just watches)
    if (lives === 0) {
      body.kind = "trickster";
      body.fooled = body.fooled ?? 0;
    }
  }
  if (lives === 0) state.fallen = [...(state.fallen ?? []), owner];
  if (stillIn(state).length <= cutNow(state)) modeOver(state);
}

function crownTick(state: MatchState, elapsed: number, now: number): void {
  const crown = state.crown!;
  if (crown.holder === null) {
    if (now < state.startedAt + CROWN_FIRST_MS) return;
    const holder = someone(state, null, now);
    if (!holder) return;
    state.crown = { ...crown, holder, glintAt: now + GLINT_FIRST_MS };
    addEvent(state, "crown", null, holder);
    return;
  }
  const body = bodyOf(state, crown.holder);
  const kept = (crown.kept[crown.holder] ?? 0) + elapsed;
  state.crown = { ...crown, kept: { ...crown.kept, [crown.holder]: kept } };
  if (body) body.score = Math.floor(kept / 1_000);
  if (inReach(body, now) && now >= crown.glintAt) {
    state.crown.glintAt = now + GLINT_EVERY_MS;
    addEvent(state, "glint", null, null, { body: state.characters.indexOf(body) });
  }
  if (crown.goal !== null && kept >= crown.goal) modeOver(state);
}

/** One tick of a mode, once everyone has moved: who stood about too long, who was seen, who's across. */
export function modeAfter(state: MatchState, inputs: Record<string, Vector>, elapsed: number, now: number): void {
  if (gettingReady(state, now) || state.phase !== "playing") return;
  if (state.hot || state.crown) {
    const moment = momentAt(state, now);
    state.characters.forEach((body, index) => {
      if (body.kind !== "player" || !onFeet(body, now)) return;
      const rest = body.restAt;
      if (!rest || Math.hypot(body.x - rest.x, body.y - rest.y) > SNEEZE_REACH) {
        body.restAt = { x: body.x, y: body.y, at: now };
        return;
      }
      // (while the whole crowd stands still for something, so may you)
      if (moment) body.restAt = { ...rest, at: rest.at + elapsed };
      else if (now - rest.at >= SNEEZE_MS) {
        body.restAt = { ...rest, at: now };
        addEvent(state, "sneeze", body.ownerId, null, { body: index });
      }
    });
    return;
  }
  const statues = state.statues;
  if (!statues) return;
  const beat = statueBeat(state.seed, state.startedAt, now, statues.quick);
  for (const body of state.characters) {
    if (body.kind !== "player" || !body.ownerId || !onFeet(body, now)) continue;
    const owner = body.ownerId;
    // (a phone far away sees it turn late, and its stick lets go late here: it gets as much longer)
    const watched = beat.phase === "stop" && now >= beat.since + STOP_GRACE_MS + givenBack(state.behind?.[owner]);
    const stick = inputs[owner];
    if (watched && ((stick && Math.hypot(stick.x, stick.y) > 0.15) || body.attackResolveAt !== null)) {
      // seen moving: back to the start
      statues.caught = { ...statues.caught, [owner]: (statues.caught[owner] ?? 0) + 1 };
      state.commotions = [...(state.commotions ?? []), { x: body.x, y: body.y, at: now, who: body.id }];
      body.tagged++;
      down(body, null, now, true);
      body.backTo = START_X * 0.6;
      addEvent(state, "caught", owner, null, { body: state.characters.indexOf(body) });
      continue;
    }
    if (body.x < FINISH_X) continue;
    body.score++;
    body.scoredAt = now;
    if (body.score < statues.laps) {
      // once across, and again
      body.hideAt = now;
      body.backTo = START_X * 0.6;
      addEvent(state, "lap", owner, null, { n: statues.laps - body.score });
      continue;
    }
    state.home = [...(state.home ?? []), owner];
    addEvent(state, "home", owner, null, { n: state.home.length });
    // (home: their body walks on as anyone's)
    asPasserBy(state, body);
    if (state.home.length >= cutNow(state)) break;
  }
  // (as many home as go through: looked at every tick, since a trickster may only now have taken the last place)
  if (state.home?.length && state.home.length >= cutNow(state)) modeOver(state);
}

/**
 * Time's up. A stage of 抢皇冠 with a dead tie at its cut (nobody there has worn it, or just as long) plays on
 * until it breaks (the most for OVERTIME_MOST_MS, then the seed decides, as in 混战); anything else is over.
 */
export function modeTimeUp(state: MatchState, now: number): void {
  const crown = state.crown;
  const keep = cutNow(state);
  if (crown && crown.goal === null) {
    const order = modeRanking(state);
    const kept = (owner: string | undefined) => Math.round((crown.kept[owner ?? ""] ?? 0) / 100);
    if (order.length > keep && kept(order[keep - 1]) === kept(order[keep])) {
      if (state.overtimeAt === undefined) {
        state.overtimeAt = now;
        addEvent(state, "overtime", null, null);
      }
      if (now < state.overtimeAt + (state.overtimeMs ?? OVERTIME_MOST_MS)) return;
    }
  }
  modeOver(state);
}
const OVERTIME_MOST_MS = 45_000;

/** Where a passer-by walking across turns up again, once it's off the far side: off the near one. */
export function comeRound(x: number): number {
  return x > ARENA.width + EXIT_PAST ? -EXIT_PAST : x;
}

/**
 * A round's players, best first. Hot: who's still in (the most lives, then the most handed on), then the
 * others, last out first. Crown: how long they've worn it, then how often they took it. Statues: who's home,
 * in order, then how far everyone else has come. Then a coin flip by the round's seed.
 */
export function modeRanking(state: MatchState): string[] {
  const roster = state.roster ?? [];
  const flip = (owner: string) => idHash(owner + ":" + state.seed);
  const body = (owner: string) => bodyOf(state, owner);
  const by = (value: (owner: string) => readonly number[]) => (a: string, b: string) => {
    const left = value(a);
    const right = value(b);
    for (let index = 0; index < left.length; index++) if (left[index] !== right[index]) return right[index] - left[index];
    return flip(a) - flip(b);
  };
  if (state.hot) {
    const { lives } = state.hot;
    const inside = stillIn(state).sort(by((owner) => [lives[owner] ?? 0, body(owner)?.score ?? 0]));
    return [...inside, ...[...(state.fallen ?? [])].reverse()];
  }
  if (state.crown) {
    const { kept, takes } = state.crown;
    return [...roster].sort(by((owner) => [Math.round((kept[owner] ?? 0) / 100), takes[owner] ?? 0, -(body(owner)?.fouls ?? 0)]));
  }
  const home = state.home ?? [];
  return [...home, ...roster.filter((owner) => !home.includes(owner)).sort(by((owner) => [body(owner)?.score ?? 0, body(owner)?.backTo ?? body(owner)?.x ?? 0]))];
}
