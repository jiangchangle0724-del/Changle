import assert from "node:assert/strict";
import test from "node:test";
import {
  ARENA,
  ARENAS,
  HIDE_AWAY_DISTANCE,
  MATCH_MS,
  CHARACTER_COLLISION_DIAMETER,
  NPC_COUNT,
  NPC_SPEED,
  PLAYER_SPEED,
  COMMOTION_MS,
  COMMOTION_RADIUS,
  BITE_MS,
  DECOY_DISTANCE,
  DECOY_MS,
  DRILL_GO_MS,
  DRILL_WINDOW,
  BLAST_RADIUS,
  BIKE_CLEAR,
  SPOT_MS,
  SPOT_RADIUS,
  inSpot,
  spotAt,
  sweepSpot,
  BIKE_MS,
  BIKE_OFF,
  BIKE_REACH,
  bikeX,
  rideBike,
  CRACKERS,
  CRACKERS_MS,
  CRACKER_FUSE_MS,
  DISTRACTS,
  FEAST_POINTS,
  STALLS,
  stallAt,
  crowdMoment,
  environmentalDrift,
  crowdSeparationVelocity,
  SCORE_TO_WIN,
  STUN_MS,
  advanceMatch,
  characterForOwner,
  createMatch,
  normalizeVector,
  roundAwards,
  runCall, tagCall,
  leavesAt,
  crowdFor,
  knockoutCut,
  knockoutPath,
  stageRanking,
  deadTie,
  nextMatchWake,
  OVERTIME_CLEAR_MS,
  MIN_CROWD_LEFT,
  FIELD,
  floorFor,
  MAX_PLAYERS,
  START_X,
  cutNow,
  fieldFor,
  wildCard,
  DIZZY_MS,
  DIZZY_WARM_MS,
  PUNCH_COOLDOWN_MS,
  SORE_CROWDED,
  SORE_LATELY_MS,
  SORE_MORE_MS,
  SORE_MOST_MS,
  SORE_MS,
  createWarmUp,
  enterCrowd,
  isDizzy,
  isDown,
  slipInto,
  LIGHT_SWITCHES,
  SWITCHES,
  SWITCH_DELAY_MS,
  SWITCH_RESET_MS,
  BLACKOUT_MS,
  driftAt,
  momentAt,
  pullSwitch,
  SIMULATION_STEP_MS,
  THIN_MS,
  LEAVE_SHARE,
  EXIT_PAST,
  roundPenalty,
  startBlend,
  startDistract,
  startPunch,
  type MatchState
} from "../src/engine";

const players = [{ id: "player-one", name: "One" }, { id: "player-two", name: "Two" }];

test("match setup puts two to eight players into a deterministic crowd", () => {
  const match = createMatch(players, 10, 42);
  assert.equal(match.characters.filter((character) => character.kind === "player").length, 2);
  assert.equal(match.characters.filter((character) => character.kind === "npc").length, NPC_COUNT);
  assert.equal(match.endsAt, 10 + MATCH_MS);
  assert.deepEqual(createMatch(players, 10, 42), match);
  assert.throws(() => createMatch([{ id: "solo", name: "Solo" }]), RangeError);
});

test("the crowd's order doesn't tell players from passers-by", () => {
  // every screen draws the crowd in this order (each place keeps its look), so the players must not
  // always be first: over many seeds they land all over the list
  const places = new Set<number>();
  let firstTwoArePlayers = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const match = createMatch(players, 0, seed);
    match.characters.forEach((character, index) => character.kind === "player" && places.add(index));
    if (match.characters[0].kind === "player" && match.characters[1].kind === "player") firstTwoArePlayers++;
  }
  assert.ok(places.size >= 18, `players took ${places.size} different places`);
  assert.ok(firstTwoArePlayers < 10, "the players are not simply put first");
  // and the spots on the grid change with the seed too
  const spot = (seed: number) => createMatch(players, 0, seed).characters.find((character) => character.ownerId === "player-one")!;
  assert.notDeepEqual([spot(1).x, spot(1).y], [spot(2).x, spot(2).y]);
});

test("a full lobby fits the expanded crowd grid", () => {
  const full = Array.from({ length: 8 }, (_, index) => ({ id: "p" + index, name: "Player " + index }));
  const match = createMatch(full, 0, 22);
  assert.equal(match.characters.length, 8 + crowdFor(8));
  for (const character of match.characters) {
    assert.ok(character.x >= ARENA.marginX && character.x <= ARENA.width - ARENA.marginX);
    assert.ok(character.y >= ARENA.marginY && character.y <= ARENA.height - ARENA.marginY);
  }
});

test("movement input is finite, normalized, and stays inside the arena", () => {
  assert.deepEqual(normalizeVector({ x: 8, y: 8 }), { x: 0.7071067811865475, y: 0.7071067811865475 });
  assert.deepEqual(normalizeVector({ x: Number.NaN, y: -Infinity }), { x: 0, y: 0 });
  const match = createMatch(players, 0, 3);
  const before = match.characters.find((character) => character.ownerId === "player-one")!;
  before.x = ARENA.width - ARENA.marginX;
  const next = advanceMatch(match, 100, { "player-one": { x: 1, y: 0 } });
  const moved = next.characters.find((character) => character.ownerId === "player-one")!;
  assert.ok(moved.x <= ARENA.width - ARENA.marginX);
  assert.ok(moved.y >= ARENA.marginY && moved.y <= ARENA.height - ARENA.marginY);
  assert.equal(before.x, ARENA.width - ARENA.marginX);
});



test("player movement accelerates, brakes, and turns without snapping", () => {
  let match: MatchState = createMatch(players, 0, 18);
  const playerId = "player-one";
  const startX = match.characters.find((character) => character.ownerId === playerId)!.x;
  // (a clear way ahead: nobody to bump into)
  for (const other of match.characters) if (other.ownerId !== playerId) other.y = 50;
  for (let now = 65; now <= 650; now += 65) match = advanceMatch(match, now, { [playerId]: { x: 1, y: 0 } });
  const cruising = match.characters.find((character) => character.ownerId === playerId)!;
  assert.ok(cruising.x - startX > PLAYER_SPEED * 0.45, "a held input should build speed over several server ticks");
  assert.ok(cruising.velocity.x > PLAYER_SPEED * 0.9, "the player should settle near the speed cap");
  assert.equal(cruising.velocity.y, 0);
  const stopped = advanceMatch(match, 715, {});
  const braking = stopped.characters.find((character) => character.ownerId === playerId)!;
  assert.ok(braking.velocity.x < cruising.velocity.x, "releasing the stick should apply braking");
  assert.ok(braking.x > cruising.x, "momentum should carry the player a short distance");
  assert.ok(cruising.velocity.x > PLAYER_SPEED * 0.9, "advancing a snapshot must not mutate the previous state");

  const turning = createMatch(players, 0, 19);
  const faced = advanceMatch(turning, 65, { [playerId]: { x: 0, y: 1 } }).characters.find((character) => character.ownerId === playerId)!;
  assert.ok(faced.facing > 0 && faced.facing < Math.PI / 2, "facing should rotate toward movement rather than snap");
});

test("crowd separation resolves body contact without stacking or NaN motion", () => {
  const match = createMatch(players, 0, 24);
  const first = match.characters.find((character) => character.ownerId === "player-one")!;
  const second = match.characters.find((character) => character.ownerId === "player-two")!;
  first.x = second.x = 50;
  first.y = second.y = 29;
  const firstSeparation = crowdSeparationVelocity(first, match.characters);
  const secondSeparation = crowdSeparationVelocity(second, match.characters);
  assert.ok(Math.hypot(firstSeparation.x, firstSeparation.y) > 0);
  assert.ok(Math.hypot(firstSeparation.x + secondSeparation.x, firstSeparation.y + secondSeparation.y) < 0.001);
  const next = advanceMatch(match, 50, {});
  const movedFirst = next.characters.find((character) => character.ownerId === "player-one")!;
  const movedSecond = next.characters.find((character) => character.ownerId === "player-two")!;
  assert.ok(Math.hypot(movedFirst.x - movedSecond.x, movedFirst.y - movedSecond.y) >= CHARACTER_COLLISION_DIAMETER - 0.02);
  assert.ok(Number.isFinite(movedFirst.velocity.x) && Number.isFinite(movedSecond.velocity.y));
});

test("metro walkways carry idle players and the gallery spotlight boosts movement", () => {
  const players = [{ id: "one", name: "One" }, { id: "two", name: "Two" }];
  const metro = createMatch(players, 0, 20, "metro");
  const metroPlayer = metro.characters.find((character) => character.ownerId === "one")!;
  const metroStart = metroPlayer.x;
  const carried = advanceMatch(metro, 100, {});
  assert.ok(carried.characters.find((character) => character.ownerId === "one")!.x > metroStart);

  const gallery = createMatch(players, 0, 21, "gallery");
  const spotlightPlayer = gallery.characters.find((character) => character.ownerId === "one")!;
  spotlightPlayer.x = 50;
  spotlightPlayer.y = 29;
  const base = createMatch(players, 0, 21, "plaza");
  const basePlayer = base.characters.find((character) => character.ownerId === "one")!;
  basePlayer.x = 50;
  basePlayer.y = 29;
  let galleryMoved = gallery;
  let plazaMoved = base;
  for (let now = 100; now <= 1_000; now += 100) {
    galleryMoved = advanceMatch(galleryMoved, now, { one: { x: 1, y: 0 } });
    plazaMoved = advanceMatch(plazaMoved, now, { one: { x: 1, y: 0 } });
  }
  assert.ok(galleryMoved.characters.find((character) => character.ownerId === "one")!.x > plazaMoved.characters.find((character) => character.ownerId === "one")!.x);
});
test("ambient crowd follows varied, deterministic walking routes", () => {
  const first = createMatch(players, 0, 42);
  const second = createMatch(players, 0, 42);
  const walked = advanceMatch(first, 250, {});
  const repeated = advanceMatch(second, 250, {});
  assert.deepEqual(walked, repeated);
  const npcMoves = walked.characters.filter((character) => character.kind === "npc").map((character) => {
    const before = first.characters.find((item) => item.id === character.id)!;
    return [Math.round((character.x - before.x) * 100), Math.round((character.y - before.y) * 100)].join(":");
  });
  assert.ok(npcMoves.some((move) => move.includes(":") && !move.endsWith(":0")), "some walkers should cross lanes");
  assert.ok(new Set(npcMoves).size > 1, "the crowd should not move as one synchronized line");
});
test("a punch has a wind-up, respects cooldown, and tags only a rival in its front arc", () => {
  const match = createMatch(players, 0, 7);
  const actor = match.characters.find((character) => character.ownerId === "player-one")!;
  const target = match.characters.find((character) => character.ownerId === "player-two")!;
  actor.x = 40;
  actor.y = 28;
  actor.facing = 0;
  target.x = 46;
  target.y = 28;
  for (const npc of match.characters.filter((character) => character.kind === "npc")) {
    npc.x = 8;
    npc.y = 8;
  }

  const windup = startPunch(match, "player-one", 0);
  assert.equal(windup.characters.find((character) => character.ownerId === "player-one")?.pose, "windup");
  assert.equal(startPunch(windup, "player-one", 20), windup);
  const tagged = advanceMatch(windup, 160, {});
  assert.equal(tagged.characters.find((character) => character.ownerId === "player-one")?.score, 1);
  assert.ok((tagged.characters.find((character) => character.ownerId === "player-two")?.stunnedUntil ?? 0) > 160);
  assert.ok((tagged.characters.find((character) => character.ownerId === "player-two")?.recoil.x ?? 0) > 0);
  const knockedBack = advanceMatch(tagged, 260, {});
  assert.ok(knockedBack.characters.find((character) => character.ownerId === "player-two")!.x > 46);
  assert.equal(tagged.events.at(-1)?.t, "tag");
  assert.equal(tagged.characters.find((character) => character.ownerId === "player-one")?.pose, "punch");
  const followThrough = advanceMatch(tagged, 220, {});
  assert.equal(followThrough.characters.find((character) => character.ownerId === "player-one")?.pose, "punch");
  const recovered = advanceMatch(followThrough, 400, {});
  assert.notEqual(recovered.characters.find((character) => character.ownerId === "player-one")?.pose, "punch");
});

test("hitting a passer-by causes a short stun and does not award a tag", () => {
  const match = createMatch(players, 0, 9);
  const actor = match.characters.find((character) => character.ownerId === "player-one")!;
  const target = match.characters.find((character) => character.ownerId === "player-two")!;
  const npc = match.characters.find((character) => character.kind === "npc")!;
  actor.x = 40;
  actor.y = 28;
  actor.facing = 0;
  npc.x = 44;
  npc.y = 28;
  target.x = 48;
  target.y = 28;
  for (const other of match.characters.filter((character) => character.kind === "npc" && character.id !== npc.id)) {
    other.x = 8;
    other.y = 8;
  }

  const result = advanceMatch(startPunch(match, "player-one", 0), 160, {});
  assert.equal(result.characters.find((character) => character.ownerId === "player-one")?.score, 0);
  assert.ok((result.characters.find((character) => character.ownerId === "player-one")?.stunnedUntil ?? 0) > 160);
  assert.equal(result.events.at(-1)?.t, "foul");
  // the passer-by goes down (everyone sees who was punched), and gets up again
  const punched = result.characters.find((character) => character.id === npc.id)!;
  assert.equal(punched.pose, "stunned");
  assert.equal(punched.stunnedUntil, 160 + STUN_MS);
  assert.equal(result.characters.find((character) => character.ownerId === "player-one")?.fouls, 1);
});

/** What a wrong punch after a wrong punch costs: the player hits a passer-by set in front of them, each time as soon as they can. */
function wrongPunches(times: number, options: Parameters<typeof createMatch>[4] = {}, wait = 0, field = players) {
  let match = createMatch(field, 0, 7, "plaza", { scoreToWin: null, ...options });
  match.endsAt = Number.MAX_SAFE_INTEGER;
  let now = 1_000;
  const waits: number[] = [];
  for (let n = 0; n < times; n++) {
    const hitter = characterForOwner(match, "player-one")!;
    const passer = match.characters.find((body) => body.kind === "npc" && !body.gone)!;
    for (const other of match.characters) if (other !== hitter && other !== passer) Object.assign(other, { x: 8, y: 50 });
    Object.assign(hitter, { x: 40, y: 28, facing: 0 });
    Object.assign(passer, { x: 45, y: 28, stunnedUntil: 0, dizzyUntil: undefined });
    match = advanceMatch(startPunch(match, "player-one", now), now + 160, {});
    const landed = now + 160;
    assert.equal(match.events.at(-1)?.t, "foul", `punch ${n + 1}`);
    now = Math.max(characterForOwner(match, "player-one")!.cooldownUntil, characterForOwner(match, "player-one")!.stunnedUntil) + wait;
    waits.push(now - wait - landed);
    match = advanceMatch(match, now, {});
  }
  return { waits, match, now };
}

test("a wrong punch has its price: a sore fist, and a sorer one for each in a row; it's forgotten after a while", () => {
  // (Steve, 2026-12-24: it used to be over before the next punch would have been ready anyway)
  assert.ok(DIZZY_MS > PUNCH_COOLDOWN_MS && SORE_MS >= DIZZY_MS * 1.5);
  assert.deepEqual(wrongPunches(5).waits, [SORE_MS, SORE_MS + SORE_MORE_MS, SORE_MOST_MS, SORE_MOST_MS, SORE_MOST_MS]);
  assert.deepEqual(wrongPunches(3, {}, SORE_LATELY_MS).waits, [SORE_MS, SORE_MS, SORE_MS], "one now and then costs the least");
  // the fist is no use until then, and it goes with its player into another body
  const { match, now } = wrongPunches(1);
  const sore = characterForOwner(match, "player-one")!;
  assert.equal(startPunch(match, "player-one", now - 1), match);
  assert.notEqual(startPunch(match, "player-one", now), match);
  const other = match.characters.find((body) => body.kind === "npc")!;
  slipInto(sore, other);
  assert.deepEqual([other.ownerId, other.cooldownUntil, other.wrongAt?.length, sore.wrongAt], ["player-one", now, 1, undefined]);
});

test("in the lobby's warm-up, and with the hot dumpling in hand, a wrong punch leaves no sore fist", () => {
  const { waits } = wrongPunches(2, { mode: "hot" });
  assert.deepEqual(waits, [SORE_MS, SORE_MS + SORE_MORE_MS], "someone without it pays like anyone");
  const holding = createMatch(players, 0, 7, "plaza", { mode: "hot" });
  holding.hot = { ...holding.hot!, holder: "player-one", nextAt: null, fuseAt: 60_000, latest: 60_000, lasts: 60_000 };
  const passer = holding.characters.find((body) => body.kind === "npc")!;
  for (const other of holding.characters) Object.assign(other, { x: 8, y: 50 });
  Object.assign(characterForOwner(holding, "player-one")!, { x: 40, y: 28, facing: 0 });
  Object.assign(passer, { x: 45, y: 28 });
  const held = characterForOwner(advanceMatch(startPunch(holding, "player-one", 1_000), 1_160, {}), "player-one")!;
  assert.equal(held.stunnedUntil, 1_160 + DIZZY_MS);
  assert.equal(held.cooldownUntil, 1_000 + PUNCH_COOLDOWN_MS, "the fuse is price enough");
  let warm = enterCrowd(createWarmUp(0, 7, "plaza"), { id: "player-one", name: "One" }, 0);
  const me = characterForOwner(warm, "player-one")!;
  const by = warm.characters.find((body) => body.kind === "npc")!;
  for (const other of warm.characters) Object.assign(other, { x: 8, y: 50 });
  Object.assign(me, { x: 40, y: 28, facing: 0 });
  Object.assign(by, { x: 45, y: 28 });
  warm = advanceMatch(startPunch(warm, "player-one", 1_000), 1_160, {});
  assert.equal(characterForOwner(warm, "player-one")!.stunnedUntil, 1_160 + DIZZY_WARM_MS);
  assert.equal(characterForOwner(warm, "player-one")!.wrongAt, undefined);
});

test("dizzy from a wrong punch, a player is on their feet and can be hit; on the floor nobody can", () => {
  let match = createMatch(players, 0, 9, "plaza", { scoreToWin: null });
  const passer = match.characters.find((body) => body.kind === "npc")!;
  for (const other of match.characters) Object.assign(other, { x: 8, y: 50 });
  Object.assign(characterForOwner(match, "player-one")!, { x: 40, y: 28, facing: 0 });
  Object.assign(passer, { x: 45, y: 28 });
  Object.assign(characterForOwner(match, "player-two")!, { x: 34, y: 28, facing: 0 });
  match = advanceMatch(startPunch(match, "player-one", 1_000), 1_160, {});
  const dizzy = characterForOwner(match, "player-one")!;
  assert.ok(isDizzy(dizzy, 1_160) && !isDown(dizzy, 1_160) && dizzy.pose === "stunned");
  assert.ok(isDown(passerNow(match, passer.id), 1_160), "whom they hit is down");
  // a rival behind them lands one while they're at it
  match = advanceMatch(startPunch(match, "player-two", 1_200), 1_360, {});
  assert.equal(match.events.at(-1)?.t, "tag");
  const tagged = characterForOwner(match, "player-one")!;
  assert.equal(tagged.stunnedUntil, 1_360 + STUN_MS);
  assert.ok(isDown(tagged, 1_400) && !isDizzy(tagged, 1_400), "down now: no longer dizzy on their feet");
  assert.equal(characterForOwner(match, "player-two")!.score, 1);
  // and nobody can hit them there: the next punch goes through
  match = advanceMatch(match, 2_050, {});
  match = advanceMatch(startPunch(match, "player-two", 2_100), 2_260, {});
  assert.equal(match.events.at(-1)?.t, "swing");
});

test("a passer-by who punches the wrong one stands dizzy just as long: being dizzy gives nobody away", () => {
  const match = createMatch(players, 0, 9, "plaza");
  const [one, two] = match.characters.filter((body) => body.kind === "npc");
  for (const other of match.characters) Object.assign(other, { x: 8, y: 50 });
  Object.assign(one, { x: 40, y: 28, facing: 0, attackFrom: 9_000, attackResolveAt: 9_160 });
  Object.assign(two, { x: 45, y: 28 });
  const after = advanceMatch({ ...match, lastTickAt: 9_110 }, 9_160, {});
  const puncher = passerNow(after, one.id);
  assert.deepEqual([puncher.pose, puncher.stunnedUntil, puncher.dizzyUntil], ["stunned", 9_160 + DIZZY_MS, 9_160 + DIZZY_MS]);
  assert.equal(puncher.fouls, 0);
});

const passerNow = (match: MatchState, id: string) => match.characters.find((body) => body.id === id)!;

const tricksters = [{ id: "trick-one", name: "Tess" }, { id: "trick-two", name: "Tom" }];

/** A player and a trickster face to face, a passer-by beside, everyone else far away. */
function faceOff(match: MatchState, attacker: string, target: string) {
  const actor = characterForOwner(match, attacker)!;
  const victim = characterForOwner(match, target)!;
  Object.assign(actor, { x: 40, y: 28, facing: 0 });
  Object.assign(victim, { x: 45, y: 28 });
  for (const other of match.characters) if (other !== actor && other !== victim) Object.assign(other, { x: 8, y: 8 });
}

test("tricksters take passers-by's places, run at a player's pace on their phone's stick, and their punches land on nobody", () => {
  const match = createMatch(players, 0, 9, "plaza", { scoreToWin: null, cut: 1, tricksters });
  assert.equal(match.characters.length, players.length + crowdFor(players.length), "the floor is no fuller");
  const tricky = match.characters.filter((body) => body.kind === "trickster");
  assert.deepEqual(tricky.map((body) => [body.ownerId, body.name]).sort(), [["trick-one", "Tess"], ["trick-two", "Tom"]]);
  assert.equal(match.characters.filter((body) => body.kind === "npc").length, crowdFor(players.length) - 2);
  assert.ok(tricky.every((body) => body.distracts === 0 && body.switches === 0), "no distractions, no light switches");
  // steered like a player
  const start = characterForOwner(match, "trick-one")!.x;
  let moved = match;
  for (let at = 50; at <= 1_000; at += 50) moved = advanceMatch(moved, at, { "trick-one": { x: 1, y: 0 } });
  const ran = characterForOwner(moved, "trick-one")!.x - start;
  assert.ok(ran > NPC_SPEED * 0.95, `ran ${ran}`);
  // a feint: a passer-by right in front stays up, nobody's stunned, it reads as a punch at nothing
  const feint = createMatch(players, 0, 9, "plaza", { scoreToWin: null, cut: 1, tricksters });
  const npc = feint.characters.find((body) => body.kind === "npc")!;
  faceOff(feint, "trick-one", "player-one");
  Object.assign(npc, { x: 43, y: 28 });
  const after = advanceMatch(startPunch(feint, "trick-one", 0), 170, {});
  assert.equal(after.characters.find((body) => body.id === npc.id)!.pose === "stunned", false);
  assert.equal(characterForOwner(after, "player-one")!.pose === "stunned", false, "a player in reach isn't knocked down either");
  assert.equal(characterForOwner(after, "trick-one")!.stunnedUntil, 0);
  assert.equal(after.events.at(-1)?.t, "swing");
  assert.equal(after.events.at(-1)?.actor, "trick-one");
  // however many tricksters, the crowd keeps most of its passers-by, and the floor holds no more than it has room for
  for (const [playing, tricking] of [[2, 13], [4, 11], [8, 7], [6, 2], [8, 12], [2, 18]]) {
    const full = createMatch(people(playing), 0, 9, "plaza", { tricksters: people(tricking, "trick") });
    const kinds = (kind: string) => full.characters.filter((body) => body.kind === kind).length;
    assert.equal(kinds("trickster"), tricking);
    assert.ok(kinds("npc") >= MIN_CROWD_LEFT, `${kinds("npc")} passers-by`);
    assert.ok(full.characters.length <= floorFor(playing + tricking));
  }
});

const people = (count: number, name = "person") => Array.from({ length: count }, (_, index) => ({ id: `${name}-number-${index}`, name: `${name} ${index}` }));

test("a round takes eight to hunt each other; 木头人 a whole table of twenty", () => {
  assert.equal(FIELD, 8);
  for (const mode of ["classic", "hot", "crown"] as const) {
    assert.equal(fieldFor(mode), FIELD);
    assert.equal(createMatch(people(FIELD), 0, 3, "plaza", { mode }).characters.length, FIELD + crowdFor(FIELD));
    assert.throws(() => createMatch(people(FIELD + 1), 0, 3, "plaza", { mode }), RangeError);
  }
  assert.equal(fieldFor("statues"), MAX_PLAYERS);
  for (let count = 2; count <= MAX_PLAYERS; count++) {
    const walk = createMatch(people(count), 0, count, "plaza", { mode: "statues" });
    assert.ok(walk.characters.length <= floorFor(count) && walk.characters.filter((body) => body.kind === "npc").length >= 11);
    // (nobody starts inside anybody, and every player at the start)
    walk.characters.forEach((body, index) => {
      if (body.kind === "player") assert.ok(body.x <= START_X + 1, `x ${body.x}`);
      for (const other of walk.characters.slice(index + 1)) assert.ok(Math.hypot(body.x - other.x, body.y - other.y) > 1.5, "a place each");
    });
  }
  assert.throws(() => createMatch(people(MAX_PLAYERS + 1), 0, 3, "plaza", { mode: "statues" }), RangeError);
});

test("the last place that goes through is for the trickster who drew the most punches, once one has drawn any", () => {
  const field = people(6);
  const out = people(3, "trick");
  const wild = [...field, ...out].map((person) => person.id);
  let match = createMatch(field, 0, 5, "plaza", { scoreToWin: null, cut: 4, wild, tricksters: out });
  assert.equal(wildCard(match), null);
  assert.equal(cutNow(match), 4);
  const draw = (by: number, whom: number, at: number) => {
    // (whoever was hit last is up again, in another body)
    match = advanceMatch({ ...match, lastTickAt: at - 300 }, at - 250, {});
    faceOff(match, field[by].id, out[whom].id);
    match = advanceMatch(startPunch({ ...match, lastTickAt: at - 160 }, field[by].id, at - 160), at, {});
  };
  draw(0, 1, 1_000);
  assert.equal(wildCard(match), out[1].id);
  assert.equal(cutNow(match), 3, "one fewer of the players goes through");
  // (as many: whoever had them first; one more, and it's theirs)
  draw(1, 2, 3_000);
  assert.equal(wildCard(match), out[1].id);
  draw(2, 2, 5_000);
  assert.equal(wildCard(match), out[2].id);
  // nobody else's doing counts: not a computer that fell in the round, and not in a stage without it
  assert.equal(wildCard({ ...match, wild: [out[0].id] }), null);
  assert.equal(wildCard({ ...match, wild: undefined }), null);
  assert.equal(cutNow({ ...match, wild: undefined }), 4);
});

test("in a full room a run of wrong punches costs more, and is remembered for longer", () => {
  const { from, moreMs, mostMs, latelyMs } = SORE_CROWDED;
  const waits = (count: number, wait = 0) => wrongPunches(5, {}, wait, [players[0], ...people(count - 1)]).waits;
  assert.deepEqual(waits(from - 1), [SORE_MS, SORE_MS + SORE_MORE_MS, SORE_MOST_MS, SORE_MOST_MS, SORE_MOST_MS]);
  assert.deepEqual(waits(from), [SORE_MS, SORE_MS + moreMs, SORE_MS + 2 * moreMs, mostMs, mostMs]);
  assert.deepEqual(waits(from, latelyMs), [SORE_MS, SORE_MS, SORE_MS, SORE_MS, SORE_MS], "one now and then costs the least");
});

test("a punch a trickster draws: it goes down like a passer-by, the puncher's stunned, the trickster scores and slips away", () => {
  const match = createMatch(players, 0, 9, "plaza", { scoreToWin: null, cut: 1, tricksters });
  faceOff(match, "player-one", "trick-one");
  let after = advanceMatch(startPunch(match, "player-one", 0), 160, {});
  const puncher = characterForOwner(after, "player-one")!;
  const trick = characterForOwner(after, "trick-one")!;
  assert.equal(after.events.at(-1)?.t, "fooled");
  assert.equal(after.events.at(-1)?.actor, "player-one");
  assert.equal(after.events.at(-1)?.target, "trick-one");
  assert.equal(trick.fooled, 1);
  assert.equal(trick.pose, "stunned");
  assert.equal(puncher.score, 0, "no point for the puncher");
  assert.equal(puncher.fouls, 1);
  assert.equal(puncher.stunnedUntil, 160 + DIZZY_MS);
  // it gets up in another body, far away; the body it leaves is a passer-by's
  const lying = after.characters.indexOf(trick);
  for (let at = 200; at <= 160 + STUN_MS + 100; at += 50) after = advanceMatch(after, at, {});
  const away = characterForOwner(after, "trick-one")!;
  assert.notEqual(after.characters.indexOf(away), lying);
  assert.equal(after.characters[lying].kind, "npc");
  assert.equal(away.fooled, 1, "the point goes with them");
  assert.ok(after.events.some((event) => event.t === "hide" && event.actor === "trick-one"));
});

test("tricksters aren't ranked or in a tie, never walk off, and stay on through overtime", () => {
  let match = createMatch(players, 0, 9, "plaza", { scoreToWin: null, cut: 1, tricksters });
  Object.assign(characterForOwner(match, "trick-one")!, { fooled: 3 });
  assert.deepEqual([...stageRanking(match)].sort(), ["player-one", "player-two"]);
  // nothing each: a dead tie in the final, whatever the tricksters drew; overtime clears the crowd but not them
  match = advanceMatch(match, match.endsAt, {});
  assert.notEqual(match.overtimeAt, undefined);
  for (let at = match.endsAt + 50; at <= match.endsAt + 14_000; at += 50) match = advanceMatch(match, at, {});
  assert.equal(match.phase, "playing");
  assert.ok(match.characters.filter((body) => body.kind === "trickster").every((body) => !body.gone), "the tricksters stay");
  const npcs = match.characters.filter((body) => body.kind === "npc");
  assert.ok(npcs.filter((body) => body.gone).length >= npcs.length * 0.8, "the passers-by have nearly all gone");
  // and a whole match's titles: the trickster who drew the most
  const awards = roundAwards({
    characters: [
      { kind: "player", ownerId: "a", score: 2, feasts: 0, tagged: 0, fouls: 0, swings: 0, snacks: 0, fooled: 0 },
      { kind: "player", ownerId: "b", score: 0, feasts: 0, tagged: 1, fouls: 0, swings: 0, snacks: 0, fooled: 2 }
    ] as unknown as MatchState["characters"],
    runs: {}
  });
  assert.deepEqual(awards.find((item) => item.owner === "b")?.award, "trickster");
});

test("blending has a timed cooldown and does not alter score", () => {
  const match = createMatch(players, 0, 4);
  const blended = startBlend(match, "player-one", 100);
  const player = blended.characters.find((character) => character.ownerId === "player-one")!;
  assert.equal(player.blendUntil, 100 + 1_450);
  assert.equal(startBlend(blended, "player-one", 200), blended);
  const moving = advanceMatch(blended, 300, { "player-one": { x: 1, y: 0 } });
  assert.equal(moving.characters.find((character) => character.ownerId === "player-one")?.pose, "glance");
  assert.equal(player.score, 0);
});

test("the first player to the score target wins; a clock with no tags ends with no winner", () => {
  let match = createMatch(players, 0, 12);
  let at = 0;
  for (let hit = 0; hit < SCORE_TO_WIN; hit++) {
    // let the last tag's victim get up and slip away, then line them up again
    match = advanceMatch(match, at, {});
    const actor = match.characters.find((character) => character.ownerId === "player-one")!;
    const target = match.characters.find((character) => character.ownerId === "player-two")!;
    actor.x = 40;
    actor.y = 28;
    actor.facing = 0;
    target.x = 46;
    target.y = 28;
    for (const npc of match.characters.filter((character) => character.kind === "npc")) {
      npc.x = 8;
      npc.y = 8;
    }
    match = advanceMatch(startPunch(match, "player-one", at), at + 160, {});
    at += 160 + STUN_MS + 100;
  }
  assert.equal(match.phase, "over");
  assert.equal(match.winnerId, "player-one");
  assert.equal(match.characters.find((character) => character.ownerId === "player-one")?.score, SCORE_TO_WIN);
  assert.equal(match.characters.find((character) => character.ownerId === "player-two")?.tagged, SCORE_TO_WIN);

  let quiet = createMatch(players, 0, 13);
  quiet = advanceMatch(quiet, MATCH_MS + 1, {});
  assert.equal(quiet.phase, "over");
  assert.equal(quiet.winnerId, null);
});

test("a tagged player gets up in a passer-by's body far away, and nothing on screen jumps", () => {
  let match = createMatch(players, 0, 31);
  const actor = match.characters.find((character) => character.ownerId === "player-one")!;
  const target = match.characters.find((character) => character.ownerId === "player-two")!;
  actor.x = 20;
  actor.y = 28;
  actor.facing = 0;
  target.x = 26;
  target.y = 28;
  match = advanceMatch(startPunch(match, "player-one", 0), 160, {});
  const tagged = match.characters.findIndex((character) => character.ownerId === "player-two");
  assert.ok(match.characters[tagged].hideAt !== null, "the tagged player is down, waiting to slip away");
  const before = match.characters.map((character) => [character.x, character.y]);
  match = advanceMatch(match, 160 + STUN_MS + 1, {});
  const now = match.characters.findIndex((character) => character.ownerId === "player-two");
  assert.notEqual(now, tagged, "the player is in another body");
  assert.equal(match.characters[tagged].kind, "npc", "a passer-by gets up where they fell");
  const hunter = match.characters.find((character) => character.ownerId === "player-one")!;
  const body = match.characters[now];
  assert.ok(Math.hypot(body.x - hunter.x, body.y - hunter.y) >= HIDE_AWAY_DISTANCE - 1, "far from whoever tagged them");
  // every place in the list moved only a step this frame: no screen sees anyone teleport
  match.characters.forEach((character, index) => {
    assert.ok(Math.hypot(character.x - before[index][0], character.y - before[index][1]) < 2, `place ${index} didn't jump`);
  });
  assert.equal(match.events.at(-1)?.t, "hide");
  assert.equal(body.tagged, 1, "the count goes with the player");
  assert.equal(body.hideAt, null);
});

test("passers-by wander like people: their own pace, stops, a look at someone, tagging along, now and then a run", () => {
  let match = createMatch(players, 0, 2024, "metro");
  const npcIds = match.characters.filter((character) => character.kind === "npc").map((character) => character.id);
  const stops = new Map<string, number>();
  const moving = new Map<string, boolean>();
  const modes = new Set<string>();
  let fastest = 0;
  const speeds = new Set<number>();
  for (let now = 50; now <= 60_000; now += 50) {
    match = advanceMatch(match, now, {});
    // (the metro's walkways stand still in these windows: the passers-by's own feet only)
    const still = (now % 12_000 >= 2_600 && now % 12_000 < 6_000) || now % 12_000 >= 8_600;
    for (const character of match.characters) {
      if (character.kind !== "npc") continue;
      assert.ok(character.x >= ARENA.marginX && character.x <= ARENA.width - ARENA.marginX && character.y >= ARENA.marginY && character.y <= ARENA.height - ARENA.marginY);
      const speed = Math.hypot(character.velocity.x, character.velocity.y);
      if (still) fastest = Math.max(fastest, speed);
      if (still && speed > 1) speeds.add(Math.round(speed * 2) / 2);
      if (moving.get(character.id) && speed < 0.3) stops.set(character.id, (stops.get(character.id) ?? 0) + 1);
      moving.set(character.id, speed > 0.65);
      modes.add(character.plan.mode);
    }
  }
  assert.ok(npcIds.every((id) => (stops.get(id) ?? 0) >= 3), "every passer-by stops now and then");
  assert.deepEqual([...modes].sort(), ["browse", "follow", "wait", "walk"], "they walk, stand, tag along and (the transit hall) read the route signs by the light switches");
  assert.ok(fastest > NPC_SPEED * 1.4, `someone breaks into a run (fastest ${fastest.toFixed(1)})`);
  // (never faster than a player can go: a bump in the crowd may add a little, for a moment)
  assert.ok(fastest <= PLAYER_SPEED * 1.25, `but never much faster than a player can go (${fastest.toFixed(1)})`);
  assert.ok(match.characters.every((character) => character.plan.pace <= PLAYER_SPEED / NPC_SPEED + 1e-9));
  assert.ok(speeds.size > 6, "everyone walks at their own pace");
  // and the same round always plays the same
  let again = createMatch(players, 0, 2024, "metro");
  for (let now = 50; now <= 60_000; now += 50) again = advanceMatch(again, now, {});
  assert.deepEqual(again, match);
});

test("the ferry horn turns the passers-by to the sea, the gong to the stage, the fireworks to the sky, and the busker sets them dancing", () => {
  for (const arena of ["plaza", "metro", "gallery", "market"] as const) {
    // Seed 78 keeps the crowd free to turn in time (a punch just before the horn stunned npc-13 on 77).
    let match = createMatch(players, 0, 78, arena);
    let first = 0;
    for (let now = 50; now <= 32_000; now += 50) {
      match = advanceMatch(match, now, {});
      const moment = crowdMoment(arena, 0, now);
      if (!moment) continue;
      first ||= now;
      // (the theatre's drill, first and every other time, stops and turns the crowd to the stage too;
      // its punch on the call has its own test, as do the night market's firecrackers, which come first
      // and send the crowd every which way, and the seawall's bike, which comes after the horn)
      assert.equal(moment.kind, { plaza: now < 23_000 ? "horn" : "bike", metro: now < 26_800 ? "dance" : "blackout", gallery: now < 29_000 ? "drill" : "gong", market: now < 26_000 ? "crackers" : "fireworks" }[arena]);
      if (moment.kind === "crackers" || moment.kind === "bike") continue;
      // (everyone has reacted, and turned, a second and a half in)
      if (now - moment.startsAt < 1_500) continue;
      for (const character of match.characters.filter((item) => item.kind === "npc" && now >= item.stunnedUntil)) {
        // (on the floor: the transit hall's walkways may carry them on, in the dark)
        const drift = environmentalDrift(arena, 0, now);
        assert.ok(Math.hypot(character.velocity.x - drift.x, character.velocity.y - drift.y) < 0.6, `${arena}: ${character.id} stops`);
        if (moment.look) {
          const want = Math.atan2(moment.look.y - character.y, moment.look.x - character.x);
          assert.ok(Math.abs(Math.atan2(Math.sin(character.facing - want), Math.cos(character.facing - want))) < 0.4, `${arena}: ${character.id} looks`);
        } else if (moment.kind === "dance") assert.equal(character.pose, "dance", `${arena}: ${character.id} dances`);
        // (in the dark nobody dances: everyone stands, and looks at their phone)
        else assert.ok(character.pose === "idle" || character.pose === "glance", `${arena}: ${character.id} stands in the dark`);
      }
    }
    assert.ok(first > 0 && first < 13_000, `${arena}: the first moment comes early in the round`);
  }
  // the busker only plays, and the lights only go out, while the walkway rests: nobody dances or stands
  // in the dark while the floor carries them
  let dances = 0;
  let dark = 0;
  for (let now = 0; now < MATCH_MS; now += 50) {
    const kind = crowdMoment("metro", 0, now)?.kind;
    if (kind !== "dance" && kind !== "blackout") continue;
    if (kind === "dance") dances++;
    else dark++;
    assert.equal(environmentalDrift("metro", 0, now).x, 0, `the walkway is still at ${now} ms`);
  }
  assert.ok(dances * 50 >= 3 * 2_600, "the busker plays a few times a round");
  assert.ok(dark * 50 >= 3 * 3_000, "the lights go out a few times a round");
});

test("while the busker plays, a player standing still dances like everyone, and one who walks on doesn't", () => {
  let match = createMatch(players, 0, 31, "metro");
  const dance = crowdMoment("metro", 0, 8_800)!;
  assert.equal(dance.kind, "dance");
  for (let now = 50; now <= dance.startsAt + 1_500; now += 50) {
    // player one stands still from the start of the music; player two keeps walking
    match = advanceMatch(match, now, { "player-one": now < dance.startsAt ? { x: 1, y: 0 } : { x: 0, y: 0 }, "player-two": { x: 0, y: now % 4_000 < 2_000 ? 1 : -1 } });
  }
  const pose = (owner: string) => match.characters.find((character) => character.ownerId === owner)!.pose;
  assert.equal(pose("player-one"), "dance");
  assert.notEqual(pose("player-two"), "dance");
});

test("a knockdown draws the looks of the people near it for a second or two, and nobody else's", () => {
  let match = createMatch(players, 0, 12, "plaza");
  const actor = match.characters.find((character) => character.ownerId === "player-one")!;
  const npcs = match.characters.filter((character) => character.kind === "npc");
  const [punched, near, alsoNear, far] = npcs;
  actor.x = 40;
  actor.y = 28;
  actor.facing = 0;
  punched.x = 44;
  punched.y = 28;
  // two passers-by close by, facing away from it, and one across the floor
  near.x = 46;
  near.y = 36;
  near.facing = Math.PI / 2;
  alsoNear.x = 36;
  alsoNear.y = 21;
  alsoNear.facing = -Math.PI / 2;
  far.x = 90;
  far.y = 50;
  for (const other of npcs.slice(4)) {
    other.x = 8 + (other.npcStyle % 3);
    other.y = 8 + npcs.indexOf(other);
  }
  const at = 3_000;
  match = advanceMatch(startPunch(match, "player-one", at), at + 160, {});
  assert.equal(match.events.at(-1)?.t, "foul");
  const fall = match.commotions!.at(-1)!;
  assert.equal(fall.who, punched.id);
  for (let now = at + 200; now <= at + 1_400; now += 50) match = advanceMatch(match, now, {});
  const body = (id: string) => match.characters.find((character) => character.id === id)!;
  for (const id of [near.id, alsoNear.id]) {
    const watcher = body(id);
    assert.ok(Math.hypot(fall.x - watcher.x, fall.y - watcher.y) < COMMOTION_RADIUS);
    assert.ok(Math.hypot(watcher.velocity.x, watcher.velocity.y) < 0.6, `${id} stops to look`);
    const want = Math.atan2(fall.y - watcher.y, fall.x - watcher.x);
    assert.ok(Math.abs(Math.atan2(Math.sin(watcher.facing - want), Math.cos(watcher.facing - want))) < 0.45, `${id} looks at the fall`);
  }
  const across = body(far.id);
  const towards = Math.atan2(fall.y - across.y, fall.x - across.x);
  assert.ok(Math.hypot(across.velocity.x, across.velocity.y) > 0.6 || Math.abs(Math.atan2(Math.sin(across.facing - towards), Math.cos(across.facing - towards))) > 0.45, "someone across the floor carries on");
  // and once it's old news, it's forgotten
  for (let now = at + 1_450; now <= at + COMMOTION_MS + 200; now += 50) match = advanceMatch(match, now, {});
  assert.equal(match.commotions!.length, 0);
});

test("the round's titles: the sharpest eye, the ones never spotted, the most passers-by punched, the most air, the most spotted", () => {
  const match = createMatch([...players, { id: "player-three", name: "Three" }, { id: "player-four", name: "Four" }], 0, 5);
  const owner = (id: string) => match.characters.find((character) => character.ownerId === id)!;
  owner("player-one").score = 3;
  owner("player-two").tagged = 2;
  owner("player-two").fouls = 1;
  owner("player-three").swings = 4;
  owner("player-three").tagged = 1;
  const titles = Object.fromEntries(roundAwards(match).map((item) => [item.owner, item.award]));
  assert.deepEqual(titles, { "player-one": "eagleEye", "player-two": "friendlyFire", "player-three": "airPunch", "player-four": "ghost" });
});

test("the announcer calls every tag: first blood, a clean run by name (二连杀 to 五连杀), and by the round's count once spotted along the way (大杀特杀 and up)", () => {
  assert.equal(tagCall(1, 1, true), "first");
  assert.equal(tagCall(1, 1, false), "kill");
  // a clean run: every tag of theirs this round, never spotted between
  assert.equal(tagCall(2, 2, false), "double");
  assert.equal(tagCall(3, 3, false), "triple");
  assert.equal(tagCall(4, 4, false), "quadra");
  assert.equal(tagCall(5, 5, false), "penta");
  // spotted along the way: the count still stands
  assert.equal(tagCall(1, 2, false), "kill");
  assert.equal(tagCall(1, 3, false), "spree", "two, shut down, then a third: 大杀特杀");
  assert.equal(tagCall(2, 3, false), "spree");
  assert.equal(tagCall(3, 4, false), "rampage");
  assert.equal(tagCall(1, 5, false), "unstoppable");
  assert.equal(tagCall(6, 6, false), "godlike", "a clean run past five (a knockout's stage runs its whole time) goes by the count");
  assert.equal(tagCall(1, 7, false), "legendary");
  assert.equal(tagCall(9, 12, false), "legendary");
  // a run by name, for the shutdown's line
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(runCall), [null, "double", "triple", "quadra", "penta", null]);
});

test("a run grows with each tag however far apart they are, ends when its player is spotted (a shutdown from two) while their count stands, and five in a row wins a match", () => {
  const three = [...players, { id: "player-three", name: "Three" }];
  let match: MatchState = createMatch(three, 0, 5);
  const land = (attacker: string, target: string, at: number) => {
    // (the crowd wanders until then; then the two face each other, everyone else well away)
    match = advanceMatch(match, at, {});
    const actor = characterForOwner(match, attacker)!;
    const victim = characterForOwner(match, target)!;
    Object.assign(actor, { x: 40, y: 28, facing: 0, cooldownUntil: 0, stunnedUntil: 0, hideAt: null });
    Object.assign(victim, { x: 45, y: 28, stunnedUntil: 0, hideAt: null });
    for (const other of match.characters) if (other !== actor && other !== victim) Object.assign(other, { x: 8, y: 8 });
    match = advanceMatch(startPunch(match, attacker, at), at + 160, {});
    return match.events.filter((event) => event.t === "tag").at(-1)!;
  };
  assert.equal(land("player-one", "player-two", 1_000).call, "first");
  // a minute later it's still a run: a double (no ten-second window any more)
  assert.equal(land("player-one", "player-three", 61_000).call, "double");
  const tagged = land("player-two", "player-one", 62_000);
  assert.equal(tagged.call, "kill", "spotted once before, Two's run starts at one");
  assert.equal(tagged.ended, 2, "and it ended One's double: a shutdown");
  // One's run starts again, but their count stands: a third tag in the round is a killing spree (大杀特杀)
  assert.equal(land("player-one", "player-three", 63_000).call, "spree");
  assert.deepEqual(match.runs!["player-one"], { streak: 1, best: 2, tags: 3 });
  const plain = land("player-three", "player-two", 64_000);
  assert.equal(plain.call, "kill");
  assert.equal(plain.ended, undefined, "a run of one is no run to end");
  // a fourth is a rampage (杀人如麻), a fifth unstoppable (无人能挡): five points, and the match is won
  assert.equal(land("player-one", "player-two", 65_000).call, "rampage");
  assert.equal(land("player-one", "player-three", 66_000).call, "unstoppable");
  assert.equal(match.winnerId, "player-one");
  // a new match: five in a row from nothing is a penta, five points, and the match is won
  match = createMatch(three, 0, 6);
  const calls = [0, 1, 2, 3, 4].map((index) => land("player-one", index % 2 ? "player-two" : "player-three", 1_000 + index * 2_000).call);
  assert.deepEqual(calls, ["first", "double", "triple", "quadra", "penta"]);
  assert.equal(match.phase, "over");
  assert.equal(match.winnerId, "player-one");
  assert.equal(match.runs!["player-one"].best, 5);
});

test("a double kill or better is a round's title of its own, ahead of the sharpest eye", () => {
  const match = createMatch([...players, { id: "player-three", name: "Three" }], 0, 5);
  const owner = (id: string) => match.characters.find((character) => character.ownerId === id)!;
  owner("player-one").score = 3;
  owner("player-two").score = 2;
  match.runs = {
    "player-one": { streak: 3, best: 3 },
    "player-two": { streak: 0, best: 1 }
  };
  const titles = roundAwards(match);
  assert.deepEqual(titles[0], { owner: "player-one", award: "triple" });
  assert.equal(titles.some((item) => item.award === "eagleEye"), false, "the sharpest eye was the one with the triple");
});

test("the crowd thins in a round's last half minute: about half the passers-by walk off past the sides; players stay", () => {
  let match: MatchState = createMatch(players, 0, 31);
  const npcs = match.characters.filter((character) => character.kind === "npc");
  const leaving = npcs.map((npc) => leavesAt(match, npc.id)).filter((at): at is number => at !== null);
  assert.ok(Math.abs(leaving.length / npcs.length - LEAVE_SHARE) < 0.25, `${leaving.length} of ${npcs.length} leave`);
  for (const at of leaving) assert.ok(at >= match.endsAt - THIN_MS && at < match.endsAt - 10_000);
  // a short round (a test's) never thins
  assert.equal(leavesAt({ seed: 31, startedAt: 0, endsAt: THIN_MS + 5_000 }, npcs[0].id), null);
  // nothing until the last half minute, then they go, past the sides; by the end most have
  const quietUntil = match.endsAt - THIN_MS;
  for (let now = SIMULATION_STEP_MS; now < quietUntil; now += SIMULATION_STEP_MS * 4) match = advanceMatch(match, now, {});
  assert.equal(match.characters.filter((character) => character.gone).length, 0);
  for (let now = quietUntil; now < match.endsAt - 50; now += SIMULATION_STEP_MS) match = advanceMatch(match, now, {});
  const gone = match.characters.filter((character) => character.gone);
  assert.ok(gone.length >= leaving.length * 0.6, `${gone.length} of ${leaving.length} gone by the end`);
  for (const body of gone) {
    assert.equal(body.kind, "npc");
    assert.ok(body.x <= -EXIT_PAST || body.x >= ARENA.width + EXIT_PAST, "out past a side");
  }
  assert.equal(match.characters.filter((character) => character.kind === "player" && character.gone).length, 0);
});

test("nobody punches a passer-by that has walked off, and a tagged player never slips into one", () => {
  let match: MatchState = createMatch(players, 0, 31);
  const attacker = match.characters.find((character) => character.ownerId === "player-one")!;
  const gone = match.characters.find((character) => character.kind === "npc")!;
  for (const other of match.characters) if (other !== attacker) Object.assign(other, { x: 90, y: 50 });
  Object.assign(attacker, { x: 40, y: 28, facing: 0 });
  Object.assign(gone, { x: 44, y: 28, gone: true });
  match = startPunch(match, "player-one", 10);
  for (let now = 10 + SIMULATION_STEP_MS; now <= 400; now += SIMULATION_STEP_MS) match = advanceMatch(match, now, {});
  assert.equal(match.events.some((event) => event.t === "foul"), false, "the punch found nobody");
  assert.deepEqual([gone.x, gone.y], [44, 28], "and it stayed where it left");
});

test("a player by one of the transit hall's light switches pulls it, twice a round: the lights go out for everyone, the walkways stop", () => {
  let match: MatchState = createMatch(players, 0, 20, "metro");
  const one = characterForOwner(match, "player-one")!;
  const two = characterForOwner(match, "player-two")!;
  Object.assign(one, { x: ARENA.marginX, y: LIGHT_SWITCHES[0].y });
  Object.assign(two, { x: 50, y: 29 });
  // (3 s in: no moment of the hall's own on)
  assert.equal(crowdMoment("metro", 0, 3_000), null);
  assert.equal(pullSwitch(match, "player-two", 3_000), match, "too far from a switch: nothing");
  assert.equal(pullSwitch(createMatch(players, 0, 20, "plaza"), "player-one", 3_000).pull, undefined, "only the transit hall has them");
  match = pullSwitch(match, "player-one", 3_000);
  assert.deepEqual(match.pull, { box: 0, at: 3_000, by: "player-one" });
  assert.equal(characterForOwner(match, "player-one")!.switches, SWITCHES - 1);
  assert.equal(match.events.at(-1)?.t, "lights");
  assert.equal(momentAt(match, 3_000 + SWITCH_DELAY_MS - 10), null, "the lever's clunk first");
  const dark = momentAt(match, 3_000 + SWITCH_DELAY_MS + 10);
  assert.equal(dark?.kind, "blackout");
  assert.equal(dark?.endsAt, 3_000 + SWITCH_DELAY_MS + BLACKOUT_MS);
  assert.deepEqual(driftAt(match, 3_000 + SWITCH_DELAY_MS + 10), { x: 0, y: 0 }, "the walkways stop with the power");
  // nobody pulls again until the lights are back and the switches reset
  const back = 3_000 + SWITCH_DELAY_MS + BLACKOUT_MS;
  assert.equal(pullSwitch(match, "player-one", back - 100), match);
  assert.equal(pullSwitch(match, "player-one", back + SWITCH_RESET_MS - 100), match);
  // the passers-by stop in the dark as they do when the lights go by themselves
  for (let now = 3_000 + SIMULATION_STEP_MS; now <= 3_000 + SWITCH_DELAY_MS + 1_600; now += SIMULATION_STEP_MS) match = advanceMatch(match, now, {});
  const moving = match.characters.filter((body) => body.kind === "npc" && Math.hypot(body.velocity.x, body.velocity.y) > 1.2);
  assert.ok(moving.length <= 2, `${moving.length} passers-by still walking in the dark`);
});

test("pulled lights take the place of the hall's own moment due then; a player's pulls run out", () => {
  let match: MatchState = createMatch(players, 0, 20, "metro");
  Object.assign(characterForOwner(match, "player-one")!, { x: ARENA.width - ARENA.marginX, y: LIGHT_SWITCHES[1].y });
  // the busker is due 8.8 s in; lights pulled at 7 s are out over it, so it doesn't come
  assert.equal(crowdMoment("metro", 0, 9_000)?.kind, "dance");
  match = pullSwitch(match, "player-one", 7_000);
  assert.equal(match.pull?.box, 1);
  assert.equal(momentAt(match, 9_000)?.kind, "blackout");
  assert.equal(momentAt(match, 11_000), null, "no busker after it either");
  // the second pull, once reset; then none left
  const ready = 7_000 + SWITCH_DELAY_MS + BLACKOUT_MS + SWITCH_RESET_MS;
  const quiet = [ready, ready + 500, ready + 1_000, ready + 2_000, ready + 4_000].find((now) => momentAt(match, now) === null)!;
  match = pullSwitch(match, "player-one", quiet);
  assert.equal(characterForOwner(match, "player-one")!.switches, 0);
  const later = quiet + SWITCH_DELAY_MS + BLACKOUT_MS + SWITCH_RESET_MS + 5_000;
  const free = [0, 1_000, 2_000, 4_000, 6_000].map((add) => later + add).find((now) => momentAt(match, now) === null)!;
  assert.equal(pullSwitch(match, "player-one", free), match, "two a round");
});

test("the knockout's road: about three in five go through each stage, the final leaves one", () => {
  assert.deepEqual(knockoutPath(8), [8, 5, 3, 1]);
  assert.deepEqual(knockoutPath(7), [7, 4, 2, 1]);
  assert.deepEqual(knockoutPath(6), [6, 4, 2, 1]);
  assert.deepEqual(knockoutPath(5), [5, 3, 1]);
  assert.deepEqual(knockoutPath(4), [4, 2, 1]);
  assert.deepEqual(knockoutPath(3), [3, 1]);
  assert.equal(knockoutCut(2), 1);
});

test("a full room has fewer passers-by (the floor stays the same size)", () => {
  assert.equal(crowdFor(2), NPC_COUNT);
  assert.equal(crowdFor(4), NPC_COUNT);
  assert.equal(crowdFor(8), 14);
  const eight = Array.from({ length: 8 }, (_, index) => ({ id: `p${index}`, name: `P${index}` }));
  assert.equal(createMatch(eight, 0, 3).characters.filter((body) => body.kind === "npc").length, 14);
});

test("a knockout's stage runs its whole time, and ranks by points, then the least spotted, then the earliest last point", () => {
  const four = Array.from({ length: 4 }, (_, index) => ({ id: `p${index}`, name: `P${index}` }));
  let match: MatchState = createMatch(four, 0, 5, "plaza", { scoreToWin: null });
  const body = (owner: string) => characterForOwner(match, owner)!;
  Object.assign(body("p0"), { score: 2, tagged: 1, scoredAt: 900 });
  Object.assign(body("p1"), { score: 2, tagged: 0, scoredAt: 4_000 });
  Object.assign(body("p2"), { score: 2, tagged: 0, scoredAt: 2_000 });
  Object.assign(body("p3"), { score: 6, tagged: 3, scoredAt: 100 });
  assert.deepEqual(stageRanking(match), ["p3", "p2", "p1", "p0"]);
  // six points and nothing ends: it runs to its clock
  match = advanceMatch(match, 1_000, {});
  assert.equal(match.phase, "playing");
  match = advanceMatch(match, match.endsAt, {});
  assert.equal(match.phase, "over");
  // a plain round still ends at five
  assert.equal(createMatch(four, 0, 5).scoreToWin, 5);
});

test("overtime: a knockout's stage tied at its cut when time's up plays on, the crowd rushes off, and the tie's end ends it", () => {
  const three = [
    { id: "player-one", name: "One" },
    { id: "player-two", name: "Two" },
    { id: "player-three", name: "Three" }
  ];
  let match: MatchState = createMatch(three, 0, 9, "plaza", { scoreToWin: null, cut: 1 });
  // nobody scored: the final's top is a dead tie
  assert.equal(deadTie(match, 1), true);
  match = advanceMatch(match, match.endsAt, {});
  assert.equal(match.phase, "playing");
  assert.equal(match.overtimeAt, match.endsAt);
  assert.equal(match.events.at(-1)?.t, "overtime");
  assert.equal(momentAt(match, match.endsAt + 100), null, "the place's moments are over");
  for (const npc of match.characters.filter((body) => body.kind === "npc")) {
    const at = leavesAt(match, npc.id);
    assert.ok(at !== null && at <= match.overtimeAt! + OVERTIME_CLEAR_MS, "every passer-by sets off at once");
  }
  assert.ok(nextMatchWake(match)! > match.endsAt, "the next wake is ahead, not the clock's end behind");
  for (let now = match.endsAt + 50; now < match.endsAt + 14_000; now += 50) match = advanceMatch(match, now, {});
  assert.equal(match.phase, "playing", "still tied: still overtime");
  const npcs = match.characters.filter((body) => body.kind === "npc");
  assert.ok(npcs.filter((body) => body.gone).length >= npcs.length * 0.8, "the crowd has nearly gone: only the players are left");
  Object.assign(characterForOwner(match, "player-two")!, { score: 1, scoredAt: match.endsAt + 14_000 });
  match = advanceMatch(match, match.endsAt + 14_050, {});
  assert.equal(match.phase, "over");
  assert.equal(stageRanking(match)[0], "player-two");
});

test("overtime has a cap (then the coin flips), and only a knockout's stage tied at its cut plays it", () => {
  let capped: MatchState = createMatch(players, 0, 9, "plaza", { scoreToWin: null, cut: 1, overtimeMs: 3_000 });
  capped = advanceMatch(capped, capped.endsAt, {});
  assert.equal(capped.phase, "playing");
  capped = advanceMatch(capped, capped.endsAt + 3_000, {});
  assert.equal(capped.phase, "over");
  let plain: MatchState = createMatch(players, 0, 9);
  plain = advanceMatch(plain, plain.endsAt, {});
  assert.equal(plain.phase, "over");
  assert.equal(plain.overtimeAt, undefined);
  let clean: MatchState = createMatch(players, 0, 9, "plaza", { scoreToWin: null, cut: 1 });
  Object.assign(characterForOwner(clean, "player-one")!, { score: 1, scoredAt: 10 });
  clean = advanceMatch(clean, clean.endsAt, {});
  assert.equal(clean.phase, "over", "a clean cut ends on time");
});

test("the round's penalty lands on whoever was spotted most, or on everyone when nobody was", () => {
  const match = createMatch([...players, { id: "player-three", name: "Three" }], 0, 5);
  const owner = (id: string) => match.characters.find((character) => character.ownerId === id)!;
  assert.deepEqual(roundPenalty(match), { kind: "everyone", who: [], times: 0 });
  owner("player-two").tagged = 2;
  owner("player-three").tagged = 1;
  assert.deepEqual(roundPenalty(match), { kind: "sip", who: ["player-two"], times: 2 });
  owner("player-three").tagged = 2;
  assert.deepEqual(roundPenalty(match).who.sort(), ["player-three", "player-two"], "a tie: both take it");
});

test("at the night market, standing at each of the four stalls tastes it, and all four is a feast worth 2 points", () => {
  let match = createMatch(players, 0, 8, "market");
  const me = () => match.characters.find((character) => character.ownerId === "player-one")!;
  const other = match.characters.find((character) => character.ownerId === "player-two")!;
  other.x = 50;
  other.y = 45;
  let now = 0;
  const wait = (ms: number, input: { x: number; y: number } = { x: 0, y: 0 }) => {
    for (const end = now + ms; now < end; ) {
      now += 50;
      match = advanceMatch(match, now, { "player-one": input });
    }
  };
  const bites = () => match.events.filter((event) => event.t === "bite");
  // walking through a stall's patch tastes nothing
  me().x = STALLS[0] - 4;
  me().y = 9;
  wait(BITE_MS + 400, { x: 0.25, y: 0 });
  assert.equal(bites().length, 0, "walking past");
  STALLS.forEach((middle, stall) => {
    me().x = middle;
    me().y = 9;
    me().velocity = { x: 0, y: 0 };
    assert.equal(stallAt(me().x, me().y), stall);
    wait(BITE_MS - 200);
    assert.equal(bites().length, stall, `not yet at stall ${stall}`);
    wait(400);
    assert.equal(bites().length, stall + 1, `tasted stall ${stall}`);
    assert.equal(bites().at(-1)!.stall, stall);
    if (stall === STALLS.length - 1) return;
    // the same stall again tastes nothing new
    wait(BITE_MS + 200);
    assert.equal(bites().length, stall + 1);
  });
  assert.equal(match.events.filter((event) => event.t === "feast").length, 1);
  assert.equal(me().score, FEAST_POINTS);
  assert.equal(me().snacks, 4);
  // and a new feast starts: the last stall can be tasted again
  wait(BITE_MS + 200);
  assert.equal(bites().length, 5);
  assert.equal(me().bites, 1 << (STALLS.length - 1));
});

test("the crowd is all over the floor, not only along the back row: something on it everywhere a big screen shows, with company at the four spots", () => {
  for (const arena of ARENAS) {
    const thirds = [0, 0, 0];
    let everyone = 0;
    for (let seed = 1; seed <= 4; seed++) {
      let match = createMatch(players, 0, seed, arena);
      for (let now = 50; now <= 100_000; now += 50) {
        match = advanceMatch(match, now, {});
        if (now < 10_000 || now % 1_000 !== 0) continue;
        for (const body of match.characters) {
          if (body.kind !== "npc") continue;
          everyone++;
          thirds[Math.min(2, Math.floor((body.y / ARENA.height) * 3))]++;
        }
      }
    }
    const share = thirds.map((count) => count / everyone);
    assert.ok(share[0] <= 0.62, `${arena}: ${(share[0] * 100).toFixed(0)}% along the back`);
    assert.ok(share[1] >= 0.27, `${arena}: ${(share[1] * 100).toFixed(0)}% in the middle`);
    assert.ok(share[2] >= 0.05, `${arena}: ${(share[2] * 100).toFixed(0)}% at the front`);
  }
});

test("at the night market the passers-by browse the stalls, but a stall only lights up for a player", () => {
  let match = createMatch(players, 0, 2024, "market");
  for (const owner of ["player-one", "player-two"]) {
    const body = match.characters.find((character) => character.ownerId === owner)!;
    body.x = owner === "player-one" ? 30 : 70;
    body.y = 46;
  }
  let browsing = 0;
  let samples = 0;
  for (let now = 50; now <= 60_000; now += 50) {
    match = advanceMatch(match, now, {});
    if (now % 1_000 !== 0) continue;
    samples++;
    browsing += match.characters.filter((character) => character.kind === "npc" && stallAt(character.x, character.y) >= 0 && Math.hypot(character.velocity.x, character.velocity.y) < 0.6).length;
  }
  assert.ok(browsing / samples >= 1.5, `${(browsing / samples).toFixed(1)} passers-by stand at the stalls at a time`);
  assert.equal(match.events.filter((event) => event.t === "bite").length, 0, "no bite without a player");
});

test("a distraction: a passer-by well away throws a punch at nothing, twice a round", () => {
  let state = createMatch([{ id: "a", name: "A" }, { id: "b", name: "B" }], 0, 7);
  const me = () => state.characters.find((body) => body.ownerId === "a")!;
  assert.equal(me().distracts, DISTRACTS);
  state = startDistract(state, "a", 100);
  const decoy = state.characters.find((body) => body.decoyAt === 100)!;
  assert.ok(decoy, "a passer-by swings");
  assert.equal(decoy.kind, "npc");
  assert.ok(Math.hypot(decoy.x - me().x, decoy.y - me().y) >= DECOY_DISTANCE, "well away from whoever made it");
  assert.equal(me().distracts, DISTRACTS - 1);
  assert.deepEqual(state.events.map((event) => [event.t, event.actor]), [["decoy", "a"]]);
  // the swing looks like a player's: the wind-up, the punch, then it stands a beat and walks on
  const poses: string[] = [];
  for (let now = 150; now <= 100 + DECOY_MS + 300; now += 50) {
    state = advanceMatch(state, now, {});
    poses.push(state.characters.find((body) => body.id === decoy.id)!.pose);
  }
  assert.equal(poses[0], "windup");
  assert.ok(poses.includes("punch"));
  assert.notEqual(poses[poses.length - 1], "punch");
  assert.equal(state.characters.find((body) => body.id === decoy.id)!.decoyAt, null);
  // nobody was hit, nobody scored: nothing but the swing
  assert.deepEqual(state.events.map((event) => event.t), ["decoy"]);
  state = startDistract(state, "a", 2_000);
  assert.equal(me().distracts, 0);
  const used = state.events.length;
  state = startDistract(state, "a", 3_000);
  assert.equal(state.events.length, used, "twice a round, no more");
});

test("the theatre's moments take turns: the drill, where every passer-by punches on the call, then the gong", () => {
  // 12 s in the drill, 17 s later the gong, then the drill again
  assert.equal(crowdMoment("gallery", 0, 12_100)?.kind, "drill");
  assert.equal(crowdMoment("gallery", 0, 29_100)?.kind, "gong");
  assert.equal(crowdMoment("gallery", 0, 46_100)?.kind, "spot", "then the follow spot");
  assert.equal(crowdMoment("gallery", 0, 63_100)?.kind, "drill");
  assert.equal(crowdMoment("metro", 0, 26_900)?.kind, "blackout", "the transit hall's lights go out after the busker");
  assert.equal(crowdMoment("metro", 0, 44_900)?.kind, "dance", "and the busker comes back");
  let match = createMatch(players, 0, 31, "gallery");
  const punched = new Set<string>();
  for (let now = 50; now <= 12_000 + DRILL_GO_MS + 600; now += 50) {
    match = advanceMatch(match, now, {});
    if (now < 12_000 + DRILL_GO_MS - 200) {
      if (now > 12_000 + 1_000) for (const body of match.characters) assert.notEqual(body.pose, "punch", "nobody punches before the call");
      continue;
    }
    for (const body of match.characters) if (body.kind === "npc" && (body.pose === "windup" || body.pose === "punch")) punched.add(body.id);
  }
  const standing = match.characters.filter((body) => body.kind === "npc" && match.lastTickAt >= body.stunnedUntil);
  assert.equal(punched.size, standing.length, "every passer-by throws a punch on the call");
});

test("a player's punch with the drill goes through the passers-by: no foul, and a rival behind one is tagged", () => {
  let match = createMatch(players, 0, 31, "gallery");
  for (let now = 50; now <= 12_000; now += 50) match = advanceMatch(match, now, {});
  const one = characterForOwner(match, "player-one")!;
  const two = characterForOwner(match, "player-two")!;
  const passerBy = match.characters.find((body) => body.kind === "npc")!;
  for (const body of match.characters) if (body !== one && body !== two && body !== passerBy) Object.assign(body, { x: 90, y: 50 });
  Object.assign(one, { x: 40, y: 30, facing: 0, velocity: { x: 0, y: 0 } });
  Object.assign(passerBy, { x: 42.5, y: 30, velocity: { x: 0, y: 0 } });
  Object.assign(two, { x: 46, y: 30, velocity: { x: 0, y: 0 } });
  // pressed just before the call: it lands in the window
  const pressed = 12_000 + DRILL_GO_MS - 150;
  for (let now = 12_050; now < pressed; now += 50) match = advanceMatch(match, now, {});
  // (what happened before, while they stood about, isn't this test's: a lantern lit, say)
  const before = match.events.length;
  match = startPunch(match, "player-one", pressed);
  for (let now = pressed + 10; now <= pressed + 400; now += 50) match = advanceMatch(match, now, {});
  assert.ok(pressed + 160 >= 12_000 + DRILL_WINDOW[0] && pressed + 160 <= 12_000 + DRILL_WINDOW[1]);
  assert.deepEqual(match.events.slice(before).map((event) => [event.t, event.actor, event.target]), [["tag", "player-one", "player-two"]]);
  assert.equal(characterForOwner(match, "player-one")!.fouls, 0);
  assert.equal(match.characters.find((body) => body.id === passerBy.id)!.pose === "stunned", false, "the passer-by stays up");
});

test("outside the drill a punch at a passer-by is still a foul, and one at nothing a miss", () => {
  let match = createMatch(players, 0, 31, "gallery");
  for (let now = 50; now <= 5_000; now += 50) match = advanceMatch(match, now, {});
  const one = characterForOwner(match, "player-one")!;
  const passerBy = match.characters.find((body) => body.kind === "npc")!;
  for (const body of match.characters) if (body !== one && body !== passerBy) Object.assign(body, { x: 90, y: 50 });
  Object.assign(one, { x: 40, y: 30, facing: 0, velocity: { x: 0, y: 0 } });
  Object.assign(passerBy, { x: 43.5, y: 30, velocity: { x: 0, y: 0 } });
  const before = match.events.length;
  match = startPunch(match, "player-one", 5_010);
  for (let now = 5_050; now <= 5_400; now += 50) match = advanceMatch(match, now, {});
  assert.deepEqual(match.events.slice(before).map((event) => event.t), ["foul"]);
});

test("a distraction leaves a glance at its passer-by for every other screen's camera", () => {
  let match = createMatch(players, 0, 7);
  match = startDistract(match, "player-one", 500);
  const decoy = match.characters.find((body) => body.decoyAt === 500)!;
  assert.deepEqual(match.glance, { x: decoy.x, y: decoy.y, at: 500, by: "player-one" });
});

test("the night market's firecrackers are thrown at the crowd, well apart, the same on every screen", () => {
  assert.equal(crowdMoment("market", 0, 10_100)?.kind, "crackers", "the market's first moment");
  assert.equal(crowdMoment("market", 0, 26_100)?.kind, "fireworks");
  assert.equal(crowdMoment("market", 0, 42_100)?.kind, "crackers");
  const play = (seed: number, until: number) => {
    let match = createMatch(players, 0, seed, "market");
    for (let now = 50; now <= until; now += 50) match = advanceMatch(match, now, {});
    return match;
  };
  const match = play(77, 10_050);
  const crackers = match.crackers!;
  assert.ok(crackers.length >= 3 && crackers.length <= CRACKERS, `${crackers.length} thrown`);
  crackers.forEach((cracker, index) => {
    assert.ok(cracker.x >= 12 && cracker.x <= 88 && cracker.y >= 13 && cracker.y <= 49, "inside the lot");
    assert.equal(cracker.bangsAt - cracker.landsAt, CRACKER_FUSE_MS);
    if (index > 0) assert.ok(cracker.landsAt > crackers[index - 1].landsAt, "one after another");
    for (const other of crackers.slice(0, index)) assert.ok(Math.hypot(other.x - cracker.x, other.y - cracker.y) >= BLAST_RADIUS * 2.2, "well apart");
    // (each at someone: there's a body within a few steps of where it lands, as it was thrown)
    assert.ok(match.characters.some((body) => Math.hypot(body.x - cracker.x, body.y - cracker.y) < 12), "thrown at the crowd");
  });
  assert.ok(crackers.at(-1)!.bangsAt < 10_000 + CRACKERS_MS, "all bang within the moment");
  assert.deepEqual(play(77, 10_050).crackers, crackers, "the same round throws the same");
  assert.notDeepEqual(play(78, 10_050).crackers, crackers, "another round, other throws");
  assert.deepEqual(play(77, 10_000 + CRACKERS_MS + 100).crackers, [], "gone once the moment is over");
});

test("the passers-by get clear of a firecracker; a player who stands at one is knocked down (not tagged), one who steps away isn't", () => {
  let match = createMatch(players, 0, 77, "market");
  for (let now = 50; now <= 10_000; now += 50) match = advanceMatch(match, now, {});
  const crackers = match.crackers!;
  Object.assign(characterForOwner(match, "player-one")!, { x: crackers[0].x, y: crackers[0].y, velocity: { x: 0, y: 0 } });
  Object.assign(characterForOwner(match, "player-two")!, { x: crackers[1].x, y: crackers[1].y, velocity: { x: 0, y: 0 } });
  // (who stands inside each blast as its firecracker lands, and who is down when it bangs)
  const nearAtLanding = new Set<string>();
  const knockedDown = new Set<string>();
  // (Two runs clear of every firecracker: the way that ends up furthest from them all)
  const clearOf = (dir: { x: number; y: number }) => {
    const x = Math.max(ARENA.marginX, Math.min(ARENA.width - ARENA.marginX, crackers[1].x + dir.x * 13));
    const y = Math.max(ARENA.marginY, Math.min(ARENA.height - ARENA.marginY, crackers[1].y + dir.y * 13));
    return Math.min(...crackers.map((cracker) => Math.hypot(cracker.x - x, cracker.y - y)));
  };
  const away = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }].sort((a, b) => clearOf(b) - clearOf(a))[0];
  for (let now = 10_050; now <= 10_000 + CRACKERS_MS; now += 50) {
    // Two gets clear a moment after their firecracker lands, as a passer-by would
    const two = now >= crackers[1].landsAt + 300 && now < crackers[1].landsAt + 1_400 ? away : { x: 0, y: 0 };
    match = advanceMatch(match, now, { "player-two": two });
    for (const cracker of crackers) {
      if (now !== Math.ceil(cracker.landsAt / 50) * 50) continue;
      for (const body of match.characters) if (body.kind === "npc" && Math.hypot(body.x - cracker.x, body.y - cracker.y) < BLAST_RADIUS) nearAtLanding.add(body.id);
    }
    for (const body of match.characters) if (body.pose === "stunned") knockedDown.add(body.id);
  }
  const one = characterForOwner(match, "player-one")!;
  const two = characterForOwner(match, "player-two")!;
  assert.equal(one.blasted, 1, "One stood at it and went down");
  assert.equal(one.tagged, 0, "not tagged");
  assert.equal(one.score + two.score, 0, "and nobody scores");
  assert.equal(two.blasted ?? 0, 0, "Two got clear");
  const blasts = match.events.filter((event) => event.t === "blast");
  assert.ok(blasts.some((event) => event.targets?.includes("player-one")));
  assert.ok(!blasts.some((event) => event.targets?.includes("player-two")));
  // thrown at the crowd: passers-by were inside the blasts as they landed, and nearly all got clear
  const caught = [...nearAtLanding];
  const down = caught.filter((id) => knockedDown.has(id));
  assert.ok(caught.length >= 3, `passers-by near the firecrackers: ${caught.length}`);
  assert.ok(down.length <= Math.floor(caught.length / 4), `${down.length} of ${caught.length} passers-by didn't get clear`);
});

test("by the seawall the horn and the bike take turns; the bike's line is the round's dice, through the crowd, with room either side", () => {
  assert.equal(crowdMoment("plaza", 0, 9_100)?.kind, "horn", "the seawall's first moment");
  assert.equal(crowdMoment("plaza", 0, 23_100)?.kind, "bike");
  assert.equal(crowdMoment("plaza", 0, 37_100)?.kind, "horn");
  const bike = crowdMoment("plaza", 0, 23_100)!;
  assert.equal(bike.endsAt - bike.startsAt, BIKE_MS);
  const lines = new Set<number>();
  for (let seed = 1; seed <= 40; seed++) {
    const ride = rideBike(seed, 0, 23_000);
    assert.deepEqual(rideBike(seed, 0, 23_000), ride, "the same round rides the same line");
    assert.ok(ride.y - BIKE_CLEAR >= ARENA.marginY + 2 && ride.y + BIKE_CLEAR <= ARENA.height - ARENA.marginY - 2, `room to step off line ${ride.y.toFixed(1)}`);
    lines.add(Math.round(ride.y));
  }
  assert.ok(lines.size >= 12, "lines all over the floor");
  // (out past a side of the floor as the bell rings, across in a few seconds, and gone again before it ends)
  const ride = rideBike(7, 0, 23_000);
  const start = bikeX(ride, 23_000);
  assert.equal(start, ride.dir > 0 ? -BIKE_OFF : ARENA.width + BIKE_OFF);
  const end = bikeX(ride, 23_000 + BIKE_MS);
  assert.ok(ride.dir > 0 ? end > ARENA.width + BIKE_OFF : end < -BIKE_OFF, "it rides right across");
  const onFloor = (now: number) => { const x = bikeX(ride, now); return x > 0 && x < ARENA.width; };
  assert.ok(!onFloor(23_000 + 1_200), "the bell rings before it reaches the floor");
  assert.ok(onFloor(23_000 + 2_500), "then it comes through");
});

test("the passers-by step out of the bike's way and watch it go by; a player who stands in its path is knocked down (not tagged), one who steps aside isn't", () => {
  let match = createMatch(players, 0, 77, "plaza");
  for (let now = 50; now <= 23_000; now += 50) match = advanceMatch(match, now, {});
  const ride = rideBike(match.seed, 0, 23_000);
  // One stands right on its line, in the middle of the floor; Two too, but steps off once the bell rings
  Object.assign(characterForOwner(match, "player-one")!, { x: 50, y: ride.y, velocity: { x: 0, y: 0 } });
  Object.assign(characterForOwner(match, "player-two")!, { x: 60, y: ride.y + 0.5, velocity: { x: 0, y: 0 } });
  const inLane = new Set(match.characters.filter((body) => body.kind === "npc" && Math.abs(body.y - ride.y) < BIKE_REACH).map((body) => body.id));
  const knockedDown = new Set<string>();
  let watched = 0;
  for (let now = 23_050; now <= 23_000 + BIKE_MS; now += 50) {
    match = advanceMatch(match, now, { "player-two": now >= 23_400 && now < 24_200 ? { x: 0, y: 1 } : { x: 0, y: 0 } });
    for (const body of match.characters) if (body.pose === "stunned") knockedDown.add(body.id);
    // (two seconds in, everyone out of its way stands and looks along its line)
    if (now === 25_500) {
      for (const body of match.characters.filter((item) => item.kind === "npc" && now >= item.stunnedUntil && Math.abs(item.y - ride.y) >= BIKE_REACH)) {
        if (Math.hypot(body.velocity.x, body.velocity.y) < 0.6) watched++;
      }
    }
  }
  const one = characterForOwner(match, "player-one")!;
  const two = characterForOwner(match, "player-two")!;
  assert.equal(one.biked, 1, "One stood in its path and went down");
  assert.equal(one.tagged, 0, "not tagged");
  assert.equal(one.score + two.score, 0, "and nobody scores");
  assert.equal(two.biked ?? 0, 0, "Two stepped aside");
  const crashes = match.events.filter((event) => event.t === "bike");
  assert.ok(crashes.some((event) => event.targets?.includes("player-one")));
  assert.ok(!crashes.some((event) => event.targets?.includes("player-two")));
  assert.ok(watched >= 12, `${watched} passers-by stood and watched it go by`);
  // most of the passers-by on its line got out of the way
  const down = [...inLane].filter((id) => knockedDown.has(id));
  assert.ok(down.length <= Math.ceil(inLane.size / 2), `${down.length} of ${inLane.size} passers-by on its line went down`);
});

test("now and then a passer-by hears the bell late and goes down too (so a body the bike knocks down isn't always a player)", () => {
  let npcs = 0;
  let bikes = 0;
  // (about one in ten bikes, over many rounds)
  for (let seed = 1; seed <= 48; seed++) {
    let match = createMatch(players, 0, seed, "plaza");
    for (let now = 50; now <= 60_000; now += 50) {
      const before = match.events.length;
      match = advanceMatch(match, now, { "player-one": { x: 0, y: 0 }, "player-two": { x: 0, y: 0 } });
      for (const event of match.events.slice(before)) if (event.t === "bike") npcs += match.characters.filter((body) => body.kind === "npc" && body.stunnedUntil === now + STUN_MS).length;
    }
    bikes += 2;
  }
  assert.ok(npcs >= bikes / 24 && npcs <= bikes / 2, `${npcs} passers-by down in ${bikes} bikes`);
});

test("at the theatre the follow spot sweeps the floor (the round's dice); whoever it lands on freezes facing the stage, and the rest carry on", () => {
  const start = crowdMoment("gallery", 0, 46_100)!;
  assert.equal(start.kind, "spot");
  assert.equal(start.endsAt - start.startsAt, SPOT_MS);
  // (from past one side to past the other, the same every time, a different sweep another round)
  const sweep = sweepSpot(41, 0, start.startsAt);
  assert.deepEqual(sweepSpot(41, 0, start.startsAt), sweep);
  assert.notDeepEqual(sweepSpot(42, 0, start.startsAt), sweep);
  const from = spotAt(sweep, start.startsAt);
  const to = spotAt(sweep, start.endsAt);
  assert.ok(Math.abs(from.x - to.x) >= ARENA.width + SPOT_RADIUS, "right across the floor");
  for (let now = start.startsAt; now <= start.endsAt; now += 200) {
    const at = spotAt(sweep, now);
    assert.ok(at.y > ARENA.marginY && at.y < ARENA.height - ARENA.marginY, "over the floor");
  }
  let match = createMatch(players, 0, 41, "gallery");
  for (let now = 50; now <= start.startsAt; now += 50) match = advanceMatch(match, now, {});
  const caught = new Set<string>();
  let moving = 0;
  for (let now = start.startsAt + 50; now <= start.endsAt; now += 50) {
    match = advanceMatch(match, now, {});
    for (const body of match.characters) {
      if (body.kind !== "npc" || now < body.stunnedUntil) continue;
      const speed = Math.hypot(body.velocity.x, body.velocity.y);
      // (lit for a moment already: frozen, turned to the stage)
      if (inSpot(body, sweep, now) && inSpot(body, sweep, now - 400)) {
        caught.add(body.id);
        assert.ok(speed < 0.6, `${body.id} freezes in the light`);
      } else if (!inSpot(body, sweep, now) && speed > 2) moving++;
    }
  }
  assert.ok(caught.size >= 3, `${caught.size} passers-by caught in its light`);
  assert.ok(moving > 0, "out of it, the crowd carries on");
});
