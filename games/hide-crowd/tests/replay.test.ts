import assert from "node:assert/strict";
import test from "node:test";
import { BRIEF_REPLAY_MS, brief, clearSide, focusOf, type Clip, type Frame } from "../src/client/ui/replay";
import { BRIEF_STAMP_MS, LANDING_WINNER_MS } from "../src/client/ui/useLanded";
import { NEXT_STAGE_TV_MS } from "../src/room/gauntlet";
import type { AvatarView } from "../src/room/protocol";

const body = (x: number, y: number, p: AvatarView["p"] = "walk"): AvatarView => ({ x, y, f: 0, vx: 0, vy: 0, p });
const dizzy = (x: number, y: number): AvatarView => ({ ...body(x, y, "stunned"), z: 1 });

test("the replay comes down to the blow: halfway between the one who threw it and the one it knocked down", () => {
  // three bodies: a passer-by far off, the puncher at (40, 28), the one hit at (46, 28)
  const frames: Frame[] = [
    { at: 0, avatars: [body(10, 10), body(40, 28), body(46, 28)] },
    { at: 600, avatars: [body(10, 10), body(40, 28, "windup"), body(46, 28)] },
    { at: 750, avatars: [body(10, 10), body(40, 28, "punch"), body(46, 28)] },
    { at: 800, avatars: [body(10, 10), body(40, 28, "punch"), body(47, 28, "stunned")] },
    { at: 1_400, avatars: [body(10, 10), body(40, 28), body(49, 28, "stunned")] }
  ];
  assert.deepEqual(focusOf(frames, 800), { x: 43.5, y: 28, hit: 2, by: 1 });
  // nobody threw it near (a blast, say): the one knocked down
  const alone: Frame[] = frames.map((frame) => ({ at: frame.at, avatars: frame.avatars.map((avatar, index) => (index === 1 ? body(90, 50) : avatar)) }));
  assert.deepEqual(focusOf(alone, 800), { x: 47, y: 28, hit: 2, by: -1 });
});

test("a punch a trickster drew stuns them both: whoever had a fist out threw it", () => {
  const frames: Frame[] = [
    { at: 0, avatars: [body(40, 28), body(46, 28)] },
    { at: 650, avatars: [body(40, 28, "windup"), body(46, 28)] },
    { at: 800, avatars: [dizzy(39, 28), body(47, 28, "stunned")] }
  ];
  const { hit, by } = focusOf(frames, 800);
  assert.deepEqual({ hit, by }, { hit: 1, by: 0 });
});

test("somebody hit while they stood dizzy from a wrong punch is the one knocked down, not one stunned all along", () => {
  const frames: Frame[] = [
    { at: 0, avatars: [body(40, 28, "punch"), body(34, 28), body(45, 28, "stunned")] },
    { at: 450, avatars: [dizzy(39, 28), body(34, 28), body(47, 28, "stunned")] },
    { at: 700, avatars: [dizzy(39, 28), body(34, 28, "punch"), body(47, 28, "stunned")] },
    { at: 800, avatars: [body(40, 28, "stunned"), body(34, 28, "punch"), body(47, 28, "stunned")] }
  ];
  const { hit, by } = focusOf(frames, 800);
  assert.deepEqual({ hit, by }, { hit: 0, by: 1 });
});

test("the replay looks from the blow's clearest side", () => {
  const at = (...others: AvatarView[]): Frame[] => [
    { at: 0, avatars: [body(47, 28), body(53, 28), ...others] },
    { at: 700, avatars: [body(47, 28, "punch"), body(53, 28), ...others] },
    { at: 800, avatars: [body(47, 28, "punch"), body(53, 28, "stunned"), ...others] }
  ];
  const side = (frames: Frame[]) => clearSide(frames, 800, focusOf(frames, 800));
  assert.equal(side(at()), 0, "side by side across the screen, nobody in the way: from the front");
  assert.notEqual(side(at(body(50, 36), body(49, 34))), 0, "two people right in front: round them");
  // one behind the other, away from the camera: from the side, so both are seen
  const deep: Frame[] = [
    { at: 0, avatars: [body(50, 25), body(50, 31)] },
    { at: 700, avatars: [body(50, 25, "punch"), body(50, 31)] },
    { at: 800, avatars: [body(50, 25, "punch"), body(50, 31, "stunned")] }
  ];
  assert.ok(Math.abs(side(deep)) >= 0.75, "round to the side");
  // by the floor's right edge the camera never swings out past the trees
  const edge: Frame[] = deep.map((frame) => ({ at: frame.at, avatars: frame.avatars.map((avatar) => ({ ...avatar, x: 92 })) }));
  assert.ok(side(edge) <= 0.25);
});

test("between two stages of a gauntlet the big screen has time for its results, whatever it shows before them", () => {
  // (found 2026-12-30: with a replay and the penalty in front of them, the next stage began before they ever came up)
  assert.ok(LANDING_WINNER_MS + BRIEF_REPLAY_MS + BRIEF_STAMP_MS + 6_000 <= NEXT_STAGE_TV_MS);
  // the shorter replay is the part right round the blow
  const frames = Array.from({ length: 80 }, (_, index) => ({ at: 1_000 + index * 50, avatars: [] }));
  const clip = { frames, hitAt: 3_600 } as unknown as Clip;
  const short = brief(clip);
  assert.ok(short.frames[0].at >= 2_300 && short.frames[0].at < 2_400);
  assert.ok(short.frames.at(-1)!.at <= 4_400 && short.frames.at(-1)!.at > 4_300);
  assert.ok(short.frames.some((frame) => frame.at >= short.hitAt), "the blow is in it");
  // (too few frames round it, on a slow line: all of it)
  assert.equal(brief({ ...clip, frames: frames.filter((_, index) => index % 40 === 0) }).frames.length, 2);
});
