// Computer players, hidden in the crowd like anyone: practice's rivals (client practice.ts, where they
// lived until 2026-12-22), and whoever fills a room's empty places (room.ts). They see what a person
// would (the bodies and what they do, never who is who), except where a mode's brain below says so.
//
// They walk the way the passers-by walk (the same plans, crowdStep in the rules: at the night market that
// takes them to the stalls, where they taste like a player), stop for the ferry horn, the busker, the gong
// or the fireworks a beat after it like everyone, freeze in the theatre's follow spot, step out of the
// seawall's bike's way and watch it go by, get clear of the night market's firecrackers, punch on the
// theatre's call with the whole crowd (at whoever they suspect, if they're in reach), and turn to look at a
// knockdown near them. In a round of 混战 they go after anyone who gives themselves away (punching, walking
// on through a moment, standing still while the whole crowd punches on the call, being knocked down by a
// firecracker or the bike everyone else got clear of, running on and on: passers-by run too, but only for a
// moment, or standing at a stall just as it lights up), and sometimes get it wrong: a passer-by throwing a
// punch at nothing (someone's distraction) fools them as it would a person. After a punch one lies low for a
// few seconds, walking like a passer-by, as a player would (without it they punched each other round after
// round in a chain, and a round was over in 45 s). Each uses both its distractions a round itself. How sharp
// they are is their level.
import {
  ARENA,
  DRILL_GO_MS,
  NPC_SPEED,
  PLAYER_SPEED,
  PUNCH_ARC,
  PUNCH_RANGE,
  SIMULATION_STEP_MS,
  crowdStep,
  driftAt,
  inSpot,
  isDown,
  momentAt,
  stallAt,
  statueBeat,
  stillIn,
  sweepSpot,
  type Character,
  type MatchState,
  type Plan,
  type Vector
} from "../engine";

/** a passer-by's run lasts a second or so; a body that keeps running longer looks like a player */
const LONG_RUN_MS = 1_800;
/**
 * How sharp a computer player is. In 混战, `sure`: how much a body must look like a player before one goes
 * after it; `misses`: how often a tell goes unnoticed; `wild`: how often one swings at whoever is in front
 * of it with nothing to go on (which gives it away), and `clumsy`: only ever at a passer-by, so it costs
 * them and never you; `lieLow`: after a punch it goes after nobody for this long, walking off like a
 * passer-by (and up to as long again); `pace`: how fast it closes in (0.55 is a passer-by's own pace);
 * `heeds`: how often it does what the whole crowd does in a moment (the horn, the dance, the call): the rest
 * of the time it walks on, and there it is, for whoever is watching. Measured against make-believe people
 * (2026-12-22): a beginner wins half their rounds at 0, someone who's got the idea about half at 1, a good
 * player a third at 2; -1 is 闯关's first levels' (levels.ts): it goes after nobody, swings at passers-by all
 * the time and walks on through every moment (and at thin air: `loose`), for someone who's never played. In the other modes, `aim`: how often it picks the right body of the few it could be;
 * `slow`: how long it takes to see a thing (ms); `slips`: how often it's still walking when the big dumpling
 * turns round.
 */
export type Level = -1 | 0 | 1 | 2;
const SKILLS: Record<Level, { sure: number; misses: number; wild: number; loose?: number; clumsy: boolean; lieLow: number; pace: number; heeds: number; aim: number; slow: number; slips: number }> = {
  [-1]: { sure: 1e9, misses: 1, wild: 0.6, loose: 0.3, clumsy: true, lieLow: 8_000, pace: 0.5, heeds: 0, aim: 0.22, slow: 1_600, slips: 0.22 },
  0: { sure: 12, misses: 0.8, wild: 0.3, clumsy: true, lieLow: 8_000, pace: 0.5, heeds: 0.35, aim: 0.38, slow: 1_100, slips: 0.12 },
  1: { sure: 6, misses: 0.5, wild: 0.15, clumsy: false, lieLow: 5_000, pace: 0.55, heeds: 0.7, aim: 0.56, slow: 700, slips: 0.07 },
  2: { sure: 2, misses: 0, wild: 0.05, clumsy: false, lieLow: 2_400, pace: 0.65, heeds: 0.95, aim: 0.74, slow: 400, slips: 0.035 }
};
/**
 * The drill: a punch from this long before the call counts as the crowd's; this long after it,
 * whoever hasn't punched stands out, as much as a punch at the wrong time would (a punch's wind-up and
 * swing add a punching tell, 4, at each of about six looks)
 */
const DRILL_EARLY_MS = 400;
const DRILL_LOOK_MS = 520;
const DRILL_STOOD = 24;
/** the theatre's follow spot: a body it has lit this long has had time to freeze */
const SPOT_SETTLE_MS = 350;
/** the seawall's bike: by this long into its moment every passer-by has stepped out of its way (the latest hears its bell 2.8 s in) */
const BIKE_SETTLED_MS = 3_300;

interface Brain {
  style: number;
  /** when it uses its next distraction (two a round: the first 12 to 70 s in, the next later) */
  distractAt: number;
  /** after a punch: until when it lies low (chases nobody) */
  restUntil: number;
  /** what it's up to, the way a passer-by plans it */
  plan: Plan | null;
  nextLook: number;
  /** the body it is after (a place in the crowd), from when, and until when */
  chasing: number | null;
  chaseFrom: number;
  chaseUntil: number;
  /** the drill it is in (by its call), how long after the call it punches in it, and whether it has */
  drill: number;
  drillDelay: number;
  drillDone: boolean;
  /** the crowd's moment on now (by its start): does it do as the crowd does, or walk on through it (which way) */
  moment: number;
  heeds: boolean;
  /** which way it's walking off, and until when */
  way: number;
  awayUntil: number;
  /** 木头人: the turn it's on, when it sets off and when it stops in it */
  turn: number;
  goAt: number;
  stopAt: number;
}

/** One of them, and how sharp it is. */
export interface Computer {
  id: string;
  level: Level;
}

/** They're called by their flavours (the same words as the client's flavour0 to flavour7; tests/strings.test.ts checks). */
export const COMPUTER_NAMES = {
  zh: ["草莓", "汽水", "芒果", "抹茶", "香芋", "橘子", "椰蓉", "巧克力", "蓝莓", "山楂", "薄荷", "毛豆", "黄豆粉", "薰衣草", "芝麻"],
  en: ["Strawberry", "Soda", "Mango", "Matcha", "Taro", "Orange", "Coconut", "Cocoa", "Blueberry", "Hawthorn", "Mint", "Edamame", "Kinako", "Lavender", "Sesame"]
} as const;

/** What a computer player does: the stick, a punch, a distraction. */
export interface Hands {
  move(id: string, stick: Vector): void;
  act(id: string, what: "punch" | "distract"): void;
}

const angleDiff = (a: number, b: number) => {
  let d = Math.abs(a - b) % (Math.PI * 2);
  if (d > Math.PI) d = Math.PI * 2 - d;
  return d;
};

/** a first distraction comes 12 to 70 s into a round, the second 40 to 80 s after that */
const distractDelay = () => 12_000 + Math.random() * 58_000;
const nextDistractDelay = () => 40_000 + Math.random() * 40_000;

export class Computers {
  private round = NaN;
  private readonly brains = new Map<string, Brain>();
  /** how long each place in the crowd has looked like a player lately (fast, or a punch) */
  private readonly suspicion = new Map<number, number>();
  /** how long each body has been running without a break (ms) */
  private readonly runningFor = new Map<number, number>();
  /** the latest of the round's events seen (a stall lighting up points at whoever stands at it) */
  private seenEvent = 0;
  /** the theatre's drill being watched (by its call): who has punched with it, and who couldn't (knocked down) */
  private drillWatched = 0;
  private drillLooked = false;
  private readonly drillPunched = new Set<number>();

  /** One step of all of them. */
  think(game: MatchState, who: readonly Computer[], hands: Hands, now: number): void {
    if (game.phase !== "playing" || !who.length) return;
    // (a new round: they forget the last one)
    if (game.startedAt !== this.round) {
      this.round = game.startedAt;
      this.brains.clear();
      this.suspicion.clear();
      this.runningFor.clear();
      this.seenEvent = 0;
    }
    if (!game.mode || game.mode === "classic") this.watch(game, who, now);
    who.forEach((computer, index) => {
      const at = game.characters.findIndex((body) => body.ownerId === computer.id);
      const body = game.characters[at];
      if (!body) return;
      let brain = this.brains.get(computer.id);
      if (!brain) {
        brain = {
          style: index % 3, plan: null, nextLook: now + 1_500 + index * 400, chasing: null, chaseFrom: 0, chaseUntil: 0, distractAt: game.startedAt + distractDelay(),
          restUntil: 0, drill: 0, drillDelay: 0, drillDone: false, moment: 0, heeds: true, way: 0, awayUntil: 0, turn: -1, goAt: 0, stopAt: 0
        };
        this.brains.set(computer.id, brain);
      }
      const play = game.mode === "hot" ? this.hot : game.mode === "crown" ? this.crown : game.mode === "statues" ? this.statues : this.classic;
      const stick = play.call(this, brain, computer, at, body, game, hands, now);
      // twice a round: a distraction (a passer-by across the crowd swings at nothing)
      if (now >= brain.distractAt && body.kind === "player") {
        brain.distractAt = body.distracts > 1 ? now + nextDistractDelay() : Infinity;
        hands.act(computer.id, "distract");
      }
      hands.move(computer.id, stick);
    });
    const last = game.events[game.events.length - 1];
    if (last) this.seenEvent = Math.max(this.seenEvent, last.id);
  }

  /**
   * A walk like a passer-by's, steered with the stick: the same plans (stop, look, follow, now and then a
   * run), the same stops for the crowd's moments and the same stares at a knockdown. Standing, it turns
   * to whatever a passer-by would be looking at with a light nudge, as a player would.
   */
  private stroll(brain: Brain, body: Character, game: MatchState, now: number): Vector {
    const step = crowdStep({ ...body, npcStyle: brain.style, plan: brain.plan ?? body.plan }, game.characters, game, now);
    brain.plan = step.plan;
    if (step.heading.x === 0 && step.heading.y === 0) {
      return step.face !== null && angleDiff(body.facing, step.face) > 0.35 ? { x: Math.cos(step.face) * 0.07, y: Math.sin(step.face) * 0.07 } : { x: 0, y: 0 };
    }
    const scale = (step.pace * NPC_SPEED) / PLAYER_SPEED;
    return { x: step.heading.x * scale, y: step.heading.y * scale };
  }

  /** On its way this way at this pace, turning back at the edges. */
  private onward(brain: Brain, body: Character, pace: number): Vector {
    if (body.x < 12 || body.x > ARENA.width - 12) brain.way = Math.atan2(Math.sin(brain.way), body.x < 12 ? 0.8 : -0.8);
    if (body.y < 10 || body.y > ARENA.height - 10) brain.way = Math.atan2(body.y < 10 ? 0.8 : -0.8, Math.cos(brain.way));
    return { x: Math.cos(brain.way) * pace, y: Math.sin(brain.way) * pace };
  }

  /** Towards a body (from a way off at `run`), and a punch once it's in reach and in front: true once it has thrown it. */
  private close(brain: Brain, id: string, body: Character, target: Character, pace: number, hands: Hands, now: number, run = pace): { stick: Vector; punched: boolean } {
    const dx = target.x - body.x;
    const dy = target.y - body.y;
    const distance = Math.hypot(dx, dy) || 1;
    const slow = distance > PUNCH_RANGE * 2 ? run : distance > PUNCH_RANGE * 0.6 ? pace : 0.25;
    const punched = distance <= PUNCH_RANGE * 0.9 && angleDiff(Math.atan2(dy, dx), body.facing) <= PUNCH_ARC / 2 && now >= brain.nextLook && now >= body.cooldownUntil && now >= body.stunnedUntil;
    if (punched) {
      hands.act(id, "punch");
      brain.nextLook = now + 900 + Math.random() * 900;
    }
    return { stick: { x: (dx / distance) * slow, y: (dy / distance) * slow }, punched };
  }

  /** 混战: what the whole crowd has shown lately, the same for all of them. */
  private watch(game: MatchState, who: readonly Computer[], now: number): void {
    const { suspicion, runningFor, drillPunched } = this;
    // (what one of them would miss, it misses for all: they're as sharp as the sharpest)
    const misses = Math.min(...who.map((computer) => SKILLS[computer.level].misses));
    // walking on while the crowd stops for the horn or the gong gives a body away: by 1.3 s in, every
    // passer-by has stopped (the slowest turns 0.64 s in, then slows down); for the bike, once the
    // last of them has stepped out of its way (some hear its bell late)
    const moment = momentAt(game, now);
    const watching = !!moment && now - moment.startsAt > (moment.kind === "bike" ? BIKE_SETTLED_MS : 1_300);
    // the theatre's drill: on the call everyone punches, so a punch then is no tell (one during the count is)
    const drillGo = moment?.kind === "drill" ? moment.startsAt + DRILL_GO_MS : null;
    const withTheCrowd = drillGo !== null && now >= drillGo - DRILL_EARLY_MS;
    if (drillGo !== null && drillGo !== this.drillWatched) {
      this.drillWatched = drillGo;
      this.drillLooked = false;
      drillPunched.clear();
    }
    // (a body's own speed: the transit hall's walkway carries everyone)
    const drift = driftAt(game, now);
    game.characters.forEach((body, at) => {
      const speed = Math.hypot(body.velocity.x - drift.x, body.velocity.y - drift.y);
      const running = speed > NPC_SPEED + 1.2 ? (runningFor.get(at) ?? 0) + SIMULATION_STEP_MS : 0;
      runningFor.set(at, running);
      const punching = body.pose === "windup" || body.pose === "punch";
      if (punching && withTheCrowd) drillPunched.add(at);
      // (the theatre's follow spot: everyone it lands on freezes, so moving in its light gives a body away)
      const lit = moment?.kind === "spot" && inSpot(body, sweepSpot(game.seed, game.startedAt, moment.startsAt), now - SPOT_SETTLE_MS);
      const tell = punching && !withTheCrowd ? 4 : lit && speed > 2 ? 3 : watching && speed > 2 && moment?.kind !== "spot" ? 2 : running > LONG_RUN_MS ? 1 : 0;
      suspicion.set(at, Math.max(0, (suspicion.get(at) ?? 0) * 0.985 + (tell && Math.random() < misses ? 0 : tell)));
    });
    // a moment after the call, whoever stood there without punching (and could have) gives themselves away
    if (drillGo !== null && !this.drillLooked && now >= drillGo + DRILL_LOOK_MS) {
      this.drillLooked = true;
      game.characters.forEach((body, at) => {
        if (!drillPunched.has(at) && body.stunnedUntil < drillGo - DRILL_EARLY_MS && body.hideAt === null) suspicion.set(at, (suspicion.get(at) ?? 0) + DRILL_STOOD);
      });
    }
    // a stall lit up: someone standing at it just tasted it (the fewer there, the surer); a firecracker
    // or the bike knocked someone down (the passers-by get out of their way: whoever didn't is likely a player)
    for (const event of game.events) {
      if (event.id <= this.seenEvent) continue;
      if (event.t === "blast" || event.t === "bike") {
        game.characters.forEach((body, at) => {
          if (isDown(body, now) && body.pose === "stunned") suspicion.set(at, (suspicion.get(at) ?? 0) + DRILL_STOOD);
        });
        continue;
      }
      if (event.t !== "bite" || event.stall === undefined) continue;
      const there = game.characters.map((body, at) => (stallAt(body.x, body.y) === event.stall ? at : -1)).filter((at) => at >= 0);
      for (const at of there) suspicion.set(at, (suspicion.get(at) ?? 0) + 3 / there.length);
    }
  }

  private classic(brain: Brain, { id, level }: Computer, at: number, body: Character, game: MatchState, hands: Hands, now: number): Vector {
    const skill = SKILLS[level];
    const moment = momentAt(game, now);
    const drillGo = moment?.kind === "drill" ? moment.startsAt + DRILL_GO_MS : null;
    // who looks most like a player (never itself)
    let best = -1;
    let bestScore = skill.sure;
    game.characters.forEach((_, index) => {
      if (index === at) return;
      const score = this.suspicion.get(index) ?? 0;
      if (score > bestScore) {
        best = index;
        bestScore = score;
      }
    });
    if (best >= 0 && (brain.chasing === null || now > brain.chaseUntil) && !moment && now >= brain.restUntil) {
      brain.chasing = best;
      brain.chaseUntil = now + 4_000;
    }
    const strolling = this.stroll(brain, body, game, now);
    if (this.oblivious(brain, level, body, moment)) return this.onward(brain, body, 0.5);
    const target = brain.chasing !== null ? game.characters[brain.chasing] : undefined;
    if (drillGo !== null) {
      // the drill: it stands with the crowd, turned to whoever it suspects most if they're in reach,
      // and punches on the call a moment after everyone (the punch goes through the passers-by)
      this.drill(brain, id, drillGo, hands, now);
      const suspect = best >= 0 ? game.characters[best] : undefined;
      const dx = suspect ? suspect.x - body.x : 0;
      const dy = suspect ? suspect.y - body.y : 0;
      const reach = Math.hypot(dx, dy);
      return suspect && reach <= PUNCH_RANGE * 0.95 && reach > 0 && now < drillGo ? { x: (dx / reach) * 0.07, y: (dy / reach) * 0.07 } : strolling;
    }
    // the horn, the busker or the gong: it does what the crowd does, a beat after the sound like
    // everyone (stops and turns to look, or stands and dances: the stroll above), and chases nobody
    if (moment) return strolling;
    if (target && now <= brain.chaseUntil) {
      // closing in at a passer-by's pace, so it stays hidden itself
      const { stick, punched } = this.close(brain, id, body, target, skill.pace, hands, now);
      if (punched) {
        brain.chasing = null;
        brain.restUntil = now + skill.lieLow * (1 + Math.random());
      }
      return stick;
    }
    if (now >= brain.nextLook) {
      // now and then it takes a swing at whoever is in front (and sometimes hits a passer-by)
      brain.nextLook = now + 1_800 + Math.random() * 2_400;
      const front = game.characters.filter((other, index) => {
        if (index === at) return false;
        const dx = other.x - body.x;
        const dy = other.y - body.y;
        return Math.hypot(dx, dy) <= PUNCH_RANGE * 0.8 && angleDiff(Math.atan2(dy, dx), body.facing) <= PUNCH_ARC / 2;
      });
      const worth = front.some((other) => !(skill.clumsy && other.kind === "player"));
      if (Math.random() < (worth ? skill.wild : front.length ? 0 : skill.loose ?? 0)) hands.act(id, "punch");
    }
    return strolling;
  }

  /** The crowd's moment that's on: has this one noticed it, or does it walk on? (its dice, once a moment) */
  private oblivious(brain: Brain, level: Level, body: Character, moment: { startsAt: number } | null): boolean {
    if (!moment) return false;
    if (brain.moment !== moment.startsAt) {
      brain.moment = moment.startsAt;
      brain.heeds = Math.random() < SKILLS[level].heeds;
      brain.way = body.facing;
    }
    return !brain.heeds;
  }

  private drill(brain: Brain, id: string, go: number, hands: Hands, now: number): void {
    if (brain.drill !== go) {
      brain.drill = go;
      brain.drillDelay = 30 + Math.random() * 120;
      brain.drillDone = false;
    }
    if (brain.drillDone || now < go + brain.drillDelay) return;
    brain.drillDone = true;
    hands.act(id, "punch");
  }

  /** Through one of the crowd's moments as in 混战, for the modes that have them: the stick, or null when none is on. */
  private through(brain: Brain, { id, level }: Computer, body: Character, game: MatchState, hands: Hands, now: number): Vector | null {
    const moment = momentAt(game, now);
    if (!moment) return null;
    const strolling = this.stroll(brain, body, game, now);
    if (this.oblivious(brain, level, body, moment)) return this.onward(brain, body, 0.5);
    if (moment.kind === "drill") this.drill(brain, id, moment.startsAt + DRILL_GO_MS, hands, now);
    return strolling;
  }

  /**
   * 烫手团子: with it in their hands they run for the nearest player (a person goes by the flame) and punch
   * whom they take it to be of the bodies there (`aim`); without it they walk about, and get out of the way
   * of anyone who comes straight at them.
   */
  private hot(brain: Brain, computer: Computer, at: number, body: Character, game: MatchState, hands: Hands, now: number): Vector {
    const skill = SKILLS[computer.level];
    const hot = game.hot!;
    if (hot.holder === computer.id) {
      const target = brain.chasing !== null ? game.characters[brain.chasing] : undefined;
      if (!target || now > brain.chaseUntil || isDown(target, now) || target.gone) {
        const far = (one: Character, other: Character) => Math.hypot(one.x - other.x, one.y - other.y);
        const nearest = stillIn(game)
          .filter((owner) => owner !== computer.id && !(owner === hot.from && now < hot.safeUntil))
          .map((owner) => game.characters.findIndex((other) => other.ownerId === owner && !isDown(other, now)))
          .filter((index) => index >= 0)
          .sort((a, b) => far(game.characters[a], body) - far(game.characters[b], body))[0];
        let pick = nearest ?? null;
        if (nearest !== undefined && Math.random() >= skill.aim) {
          const there = game.characters[nearest];
          const others = game.characters.map((_, index) => index).filter((index) => index !== at && index !== nearest && !isDown(game.characters[index], now) && far(game.characters[index], there) < 13);
          others.sort((a, b) => far(game.characters[a], there) - far(game.characters[b], there));
          pick = others[Math.floor(Math.random() * Math.min(3, others.length))] ?? nearest;
        }
        // (at first it takes them a moment to find out they have it)
        const news = brain.turn !== hot.latest;
        brain.turn = hot.latest;
        brain.chasing = pick;
        brain.chaseFrom = now + skill.slow * (news ? 1 : 0.45) * (0.6 + Math.random() * 0.8);
        brain.chaseUntil = brain.chaseFrom + 4_200;
      }
      const goal = brain.chasing !== null ? game.characters[brain.chasing] : undefined;
      if (goal && now >= brain.chaseFrom) {
        const { stick, punched } = this.close(brain, computer.id, body, goal, 0.62 + computer.level * 0.12, hands, now, 0.8 + computer.level * 0.1);
        if (punched) brain.chaseUntil = now;
        return stick;
      }
      return this.onward(brain, body, 0.4);
    }
    brain.chasing = null;
    const passing = this.through(brain, computer, body, game, hands, now);
    if (passing) return passing;
    if (now < brain.awayUntil) return this.onward(brain, body, 0.62 + computer.level * 0.12);
    // someone coming straight at them, at a run: off to the side
    const coming = game.characters.find((other, index) => {
      if (index === at || now < other.stunnedUntil) return false;
      const dx = body.x - other.x;
      const dy = body.y - other.y;
      const speed = Math.hypot(other.velocity.x, other.velocity.y);
      return Math.hypot(dx, dy) < 15 && speed > NPC_SPEED + 0.4 && angleDiff(Math.atan2(dy, dx), Math.atan2(other.velocity.y, other.velocity.x)) < 0.4;
    });
    if (coming && Math.random() < skill.aim * 0.12) {
      brain.way = Math.atan2(body.y - coming.y, body.x - coming.x) + (Math.random() < 0.5 ? 0.7 : -0.7);
      brain.awayUntil = now + 900 + Math.random() * 900;
    }
    return this.stroll(brain, body, game, now);
  }

  /**
   * 抢皇冠: whoever wears it strolls, and walks off after each glint; the rest go to where it glinted, for
   * the body they took it to be (`aim`), once they've seen it (`slow`).
   */
  private crown(brain: Brain, computer: Computer, at: number, body: Character, game: MatchState, hands: Hands, now: number): Vector {
    const skill = SKILLS[computer.level];
    const crown = game.crown!;
    const mine = crown.holder === computer.id;
    for (const event of game.events) {
      if (event.id <= this.seenEvent || event.t !== "glint" || event.body === undefined) continue;
      const lit = game.characters[event.body];
      if (mine) {
        if (Math.random() < 0.35 + computer.level * 0.25) {
          brain.way = Math.random() * Math.PI * 2;
          brain.awayUntil = now + 1_600 + Math.random() * 1_400;
        }
        continue;
      }
      let target = event.body;
      if (Math.random() >= skill.aim + 0.15) {
        // (the wrong one of the two or three standing there)
        const others = game.characters
          .map((other, index) => ({ index, far: Math.hypot(other.x - lit.x, other.y - lit.y) }))
          .filter((item) => item.index !== at && item.index !== event.body)
          .sort((a, b) => a.far - b.far);
        target = others[Math.floor(Math.random() * 2)]?.index ?? target;
      }
      brain.chasing = target;
      brain.chaseFrom = now + skill.slow * (0.5 + Math.random() * 0.9);
      brain.chaseUntil = brain.chaseFrom + 7_000;
    }
    if (mine) brain.chasing = null;
    const passing = this.through(brain, computer, body, game, hands, now);
    if (passing) return passing;
    if (mine) return now < brain.awayUntil ? this.onward(brain, body, 0.55) : this.stroll(brain, body, game, now);
    const target = brain.chasing !== null ? game.characters[brain.chasing] : undefined;
    if (target && now >= brain.chaseFrom && now < brain.chaseUntil) {
      const { stick, punched } = this.close(brain, computer.id, body, target, 0.6 + computer.level * 0.12, hands, now, 0.78 + computer.level * 0.1);
      if (punched) brain.chasing = null;
      return stick;
    }
    return this.stroll(brain, body, game, now);
  }

  /** 木头人: off with the crowd once the dumpling looks away, still once it calls; now and then a beat too late (`slips`). */
  private statues(brain: Brain, computer: Computer, _at: number, body: Character, game: MatchState, hands: Hands, now: number): Vector {
    const skill = SKILLS[computer.level];
    const beat = statueBeat(game.seed, game.startedAt, now, game.statues?.quick);
    if (now < game.startedAt) return { x: 0, y: 0 };
    if (beat.phase === "go" && brain.turn !== beat.n) {
      brain.turn = beat.n;
      brain.goAt = beat.since + 120 + Math.random() * skill.slow * 0.7;
      // (somewhere in the call, or right up to the turn; a slip: still going when it's looking)
      brain.stopAt = beat.endsAt + (Math.random() < skill.slips ? 1_500 + 800 + Math.random() * 500 : 350 + Math.random() * (700 + computer.level * 250));
    }
    if (now < brain.goAt || now >= brain.stopAt) return { x: 0, y: 0 };
    // (someone right in front who isn't keeping in with the crowd: now and then one gets a shove)
    if (beat.phase === "go" && now >= brain.nextLook) {
      brain.nextLook = now + 1_600 + Math.random() * 1_600;
      const front = game.characters.find((other) => other !== body && other.kind === "player" && Math.hypot(other.x - body.x, other.y - body.y) <= PUNCH_RANGE * 0.8 && angleDiff(Math.atan2(other.y - body.y, other.x - body.x), body.facing) <= PUNCH_ARC / 2);
      if (front && Math.random() < 0.06 + computer.level * 0.07) hands.act(computer.id, "punch");
    }
    // (each keeps to a line of its own, as the passers-by do)
    const lane = 10 + (brain.style * 17 + (body.name.length * 7) % 11) % 38;
    const y = Math.max(-0.3, Math.min(0.3, (lane - body.y) / 16));
    return { x: 0.78 + computer.level * 0.09, y };
  }
}
