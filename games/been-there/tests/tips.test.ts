// What a new player is told and when (ui/tips.ts), and when a turn has nothing left in it.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as E from "../src/engine";
import { TIP_TIMES, nothingLeft, parseTold, tipNow, type Told } from "../src/client/ui/tips";

const at = (id: string) => E.BOARD.findIndex((x) => "id" in x && x.id === id);
const [CAIRO, CAPETOWN, BUENOS, MEXICO, RIO] = ["cairo", "capetown", "buenosaires", "mexicocity", "rio"].map(at);

function game(pending: E.Pending, turn = 0): E.GameState {
  const s = E.newGame(E.defaultConfig(3), ["甲", "乙", "丙"], 5);
  s.cfg.end = { kind: "target", amount: 3500 };
  s.turn = turn;
  s.pending = pending;
  return s;
}
const own = (s: E.GameState, seat: number, ...spaces: number[]) => spaces.forEach((x) => (s.deeds[x]!.owner = seat));
const roll = (who: number) => ({ k: "roll", who }) as E.Pending;
const end = (who: number) => ({ k: "end", who }) as E.Pending;

test("one thing at a time, each when it first matters: throw; how it's won; build; trade", () => {
  const s = game(roll(0));
  s.ps[0].turns = 1;
  assert.equal(tipNow(s, 0, {}), "throw");
  assert.equal(tipNow(s, 0, { throw: 1 }), null, "said once");
  assert.equal(tipNow(s, 1, {}), null, "not while another team throws and nothing's ours yet");
  // another team's turn, with a city of ours on the board
  const away = game(roll(1), 1);
  own(away, 0, RIO);
  assert.equal(tipNow(away, 0, {}), "goal");
  away.cfg.end = { kind: "rounds", rounds: 20 } as never;
  assert.equal(tipNow(away, 0, {}), null, "a game by the clock has no such line to reach");
  // a full set and the money: build; not without the money
  const set = game(end(0));
  set.ps[0].turns = 6;
  own(set, 0, CAIRO, CAPETOWN);
  assert.equal(tipNow(set, 0, { throw: 1 }), "build");
  set.ps[0].cash = 5;
  assert.equal(tipNow(set, 0, { throw: 1 }), null);
  // one city short, and a team has it
  const near = game(roll(0));
  near.ps[0].turns = 6;
  own(near, 0, BUENOS, MEXICO);
  assert.equal(tipNow(near, 0, { throw: 1 }), null, "nobody has it: it can still be landed on");
  own(near, 2, RIO);
  assert.equal(tipNow(near, 0, { throw: 1 }), "deal");
  assert.equal(tipNow(near, 0, { throw: 1, deal: TIP_TIMES.deal }), null);
});

test("someone watching, and a team that's out, are told nothing; what was kept wrong reads as nothing told", () => {
  const s = game(roll(0));
  assert.equal(tipNow(s, undefined, {}), null);
  s.ps[0].out = true;
  assert.equal(tipNow(s, 0, {}), null);
  for (const text of ["", "x", "null", "3", '"a"']) assert.deepEqual(parseTold(text), {}, text);
  const kept: Told = parseTold('{"throw":1}');
  assert.equal(kept.throw, 1);
});

test("a turn ends by itself only with nothing left to do: nowhere to build, nothing to pay off, no offer open", () => {
  const s = game(end(0));
  assert.equal(nothingLeft(s, 0, 0), true);
  assert.equal(nothingLeft(s, 0, 1), false, "an offer waits");
  own(s, 0, CAIRO, CAPETOWN);
  assert.equal(nothingLeft(s, 0, 0), false, "a set to build on");
  s.ps[0].cash = 5;
  assert.equal(nothingLeft(s, 0, 0), true, "but not with that money");
  s.ps[0].cash = 1000;
  own(s, 0, RIO);
  s.deeds[CAIRO]!.owner = -1;
  s.deeds[RIO]!.mort = true;
  assert.equal(nothingLeft(s, 0, 0), false, "a mortgage to pay off");
});
