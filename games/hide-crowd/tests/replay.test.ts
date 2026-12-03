import assert from "node:assert/strict";
import test from "node:test";
import { focusOf, type Frame } from "../src/client/ui/replay";
import type { AvatarView } from "../src/room/protocol";

const body = (x: number, y: number, p: AvatarView["p"] = "walk"): AvatarView => ({ x, y, f: 0, vx: 0, vy: 0, p });

test("the replay comes down to the blow: halfway between the one who threw it and the one it knocked down", () => {
  // three bodies: a passer-by far off, the puncher at (40, 28), the one hit at (46, 28)
  const frames: Frame[] = [
    { at: 0, avatars: [body(10, 10), body(40, 28), body(46, 28)] },
    { at: 600, avatars: [body(10, 10), body(40, 28, "windup"), body(46, 28)] },
    { at: 750, avatars: [body(10, 10), body(40, 28, "punch"), body(46, 28)] },
    { at: 800, avatars: [body(10, 10), body(40, 28, "punch"), body(47, 28, "stunned")] },
    { at: 1_400, avatars: [body(10, 10), body(40, 28), body(49, 28, "stunned")] }
  ];
  assert.deepEqual(focusOf(frames, 800), { x: 43.5, y: 28 });
  // nobody threw it near (a blast, say): the one knocked down
  const alone: Frame[] = frames.map((frame) => ({ at: frame.at, avatars: frame.avatars.map((avatar, index) => (index === 1 ? body(90, 50) : avatar)) }));
  assert.deepEqual(focusOf(alone, 800), { x: 47, y: 28 });
});
