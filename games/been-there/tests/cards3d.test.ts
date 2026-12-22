// The 3D board's decks and the card drawn from one (world3d/cards.ts): it starts on its pile with its
// back up, is held facing the viewer as wide as said in what shows of the canvas, and then goes down
// out of the frame (this phone's own) or back onto its pile (another team's), without a jump on the way.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { CARD, Cards, wrap, type CamNow, type DrawIn } from "../src/client/world3d/cards";
import { CARD_DRAW } from "../src/client/world3d/beats";

// (no page here: a canvas that takes any drawing and says every letter is 10 wide)
const ink: unknown = new Proxy(
  {},
  {
    get: (_t, k) => (k === "measureText" ? (s: string) => ({ width: s.length * 10 }) : () => undefined),
    set: () => true,
  },
);
(globalThis as { document?: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ink }) };

const COLORS = { paper: "#f1e6cf", ink: "#1d2340", accent: "#ff8a6b", onAccent: "#0e0c22", display: "serif", text: "sans-serif", mono: "monospace" };
const R = 498.6;
const W = 360;
const H = 360;

/** A camera over the table as a phone's is at rest: above the board, leaning back a little. */
function rig() {
  const camera = new PerspectiveCamera(32, W / H, 10, 20000);
  camera.position.set(0, 1900, 900);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();
  const a = new Vector3();
  const b = new Vector3();
  const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const cam: CamNow = {
    eye: camera.position,
    world: camera.matrixWorld,
    w: W,
    h: H,
    through: (fx, fy, out) => out.set(fx * 2 - 1, 1 - fy * 2, 0.5).unproject(camera),
    px: (p) => (a.copy(p).project(camera).distanceTo(b.copy(p).add(right).project(camera)) * W) / 2,
  };
  /** Where a point of the room shows on the canvas (0 to 1 across and down). */
  const seen = (p: Vector3) => {
    const n = p.clone().project(camera);
    return { x: (n.x + 1) / 2, y: (1 - n.y) / 2 };
  };
  return { cam, seen };
}

const draw = (t: number, mine: boolean, deck: "journey" | "postcard" = "journey"): DrawIn => ({ key: 7, deck, t, label: "旅途卡", title: "转机", text: "前进到转机休息室。", mine, who: { letter: "B", name: "电脑 · 稳健", color: "#8a4fc4" } });

test("a card starts on its own pile with its back up, and is held facing the viewer, as wide as said, in the middle of the canvas", () => {
  for (const deck of ["journey", "postcard"] as const) {
    const cards = new Cards(R, COLORS);
    const { cam, seen } = rig();
    cards.update(draw(0, true, deck), cam);
    const start = cards.debug(cam)!;
    assert.equal(start.deck, deck);
    assert.equal(start.phase, "lift");
    // (on the table off the board's near corner: the journey cards on the right, the postcards on the left)
    const at = cards.card.position;
    assert.ok(Math.hypot(at.x, at.z) > R + 60 && at.z > 300 && (deck === "journey" ? at.x > 300 : at.x < -300), `on its pile: ${at.x.toFixed(0)}, ${at.z.toFixed(0)}`);
    assert.ok(at.y > 10 && at.y < 40, `on top of the pile: ${at.y.toFixed(1)}`);
    assert.ok(new Vector3(0, 0, 1).applyQuaternion(cards.card.quaternion).y < -0.99, "its face down");
    cards.update(draw((CARD_DRAW.up + CARD_DRAW.mine) / 2, true, deck), cam);
    const held = cards.debug(cam)!;
    assert.equal(held.phase, "held");
    assert.ok(held.facing > 0.95, `facing the viewer: ${held.facing}`);
    assert.ok(Math.abs(held.wide - W * 0.7) < 4, `as wide as said: ${held.wide}`);
    const where = seen(cards.card.position);
    assert.ok(Math.abs(where.x - 0.5) < 0.02 && Math.abs(where.y - 0.47) < 0.03, `in the middle: ${where.x.toFixed(2)}, ${where.y.toFixed(2)}`);
    // (well above everything that stands on the board)
    assert.ok(cards.card.position.y > 400);
  }
});

test("this phone's own card goes down out of the frame; another team's goes back onto its pile; nothing jumps on the way", () => {
  for (const mine of [true, false]) {
    const cards = new Cards(R, COLORS);
    const { cam, seen } = rig();
    const end = mine ? CARD_DRAW.mineOut : CARD_DRAW.otherOut;
    const was = new Vector3();
    const pile = new Vector3();
    let lowest = 0;
    for (let t = 0; t < end; t += 4) {
      cards.update(draw(t, mine), cam);
      assert.ok(cards.moving, `in the air at ${t} ms`);
      const p = cards.card.position;
      if (!t) pile.copy(p);
      else assert.ok(p.distanceTo(was) < 60, `it jumped at ${t} ms (${p.distanceTo(was).toFixed(0)})`);
      was.copy(p);
      lowest = Math.max(lowest, seen(p).y);
    }
    if (mine) {
      // (its middle is at the canvas's bottom edge or under it by the end: off toward the play window)
      assert.ok(lowest > 1, `down out of the frame: ${lowest.toFixed(2)}`);
      assert.equal(cards.debug(cam)!.phase, "out");
    } else {
      assert.ok(was.distanceTo(pile) < 45, `back by its pile: ${was.distanceTo(pile).toFixed(0)}`);
      assert.ok(new Vector3(0, 0, 1).applyQuaternion(cards.card.quaternion).y < -0.9, "its face down again");
    }
    cards.update(draw(end, mine), cam);
    assert.ok(!cards.moving && cards.debug(cam) === null, "gone");
    cards.update(null, cam);
    assert.ok(!cards.moving);
  }
});

test("the big screen's card is held for a room to read: three fifths of the frame wide whatever its size, till its time is up or it's sent back sooner, then back onto its pile", () => {
  // (a big screen's board is 680 px across at 1280 x 720, and 1020 at 1920 x 1080: a phone's card is
  // never more than 330 px wide, which would be a third of that)
  for (const width of [680, 1020]) {
    const cards = new Cards(R, COLORS);
    const { cam } = rig();
    const big: CamNow = { ...cam, w: width, h: width, px: (p) => (cam.px(p) * width) / W };
    cards.update({ ...draw(3000, false), far: true }, big);
    const held = cards.debug(big)!;
    assert.equal(held.phase, "held");
    assert.ok(Math.abs(held.wide - width * 0.6) < 2, `${width} px across: held ${held.wide.toFixed(0)} px wide`);
  }
  // Its time: held till `far`, back on its pile `farBack` later; or from `back`, when the page says so.
  for (const back of [undefined, 1500]) {
    const cards = new Cards(R, COLORS);
    const { cam } = rig();
    const from = back ?? CARD_DRAW.far;
    const pile = new Vector3();
    const was = new Vector3();
    for (let t = 0; t < from + CARD_DRAW.farBack; t += 4) {
      cards.update({ ...draw(t, false), far: true, back }, cam);
      const phase = cards.debug(cam)!.phase;
      if (t > CARD_DRAW.up + 8 && t < from - 8) assert.equal(phase, "held", `held at ${t} ms`);
      if (t > from + 8) assert.equal(phase, "out", `on its way back at ${t} ms`);
      const p = cards.card.position;
      if (!t) pile.copy(p);
      else assert.ok(p.distanceTo(was) < 60, `it jumped at ${t} ms (${p.distanceTo(was).toFixed(0)})`);
      was.copy(p);
    }
    assert.ok(was.distanceTo(pile) < 45, `back by its pile: ${was.distanceTo(pile).toFixed(0)}`);
    cards.update({ ...draw(from + CARD_DRAW.farBack, false), far: true, back }, cam);
    assert.ok(!cards.moving && cards.debug(cam) === null, "gone");
  }
  // (sent back before it's even up: it goes up first, then back)
  const cards = new Cards(R, COLORS);
  const { cam } = rig();
  cards.update({ ...draw(CARD_DRAW.up - 100, false), far: true, back: 200 }, cam);
  assert.equal(cards.debug(cam)!.phase, "up");
});

test("the card is held in the middle of what the page leaves free, and inside it: the play window over the bottom, the teams along the top, a card at the side", () => {
  const cards = new Cards(R, COLORS);
  const { cam, seen } = rig();
  const t = (CARD_DRAW.up + CARD_DRAW.mine) / 2;
  // (how much is taken off the top, the right and the bottom)
  for (const [top, right, bottom] of [
    [0, 0, 0],
    [0, 0, 180],
    [60, 0, 240],
    [60, 0, 84],
    [40, 140, 10],
  ]) {
    const free = { x: (W - right) / 2, y: top + (H - top - bottom) / 2, w: W - right, h: H - top - bottom };
    for (const far of [false, true]) {
      cards.update({ ...draw(t, true), far }, cam, free);
      const held = cards.debug(cam)!;
      const tall = (held.wide * CARD.h) / CARD.w;
      const at = seen(cards.card.position);
      const [x, y] = [at.x * W, at.y * H];
      const what = `${top}/${right}/${bottom} px taken: ${held.wide} × ${tall.toFixed(0)} at ${x.toFixed(0)}, ${y.toFixed(0)}`;
      assert.ok(tall <= free.h * 0.86 && held.wide <= free.w * 0.72, `${what}: no bigger than what's free`);
      assert.ok(Math.abs(x - free.x) < 4, `${what}: in the middle of it across`);
      assert.ok(y + tall / 2 < H - bottom + 4 && y - tall / 2 > top - 12, `${what}: clear of what's over the table`);
    }
  }
});

test("a card's text breaks between Chinese characters and at English spaces, never wider than the card, never starting a line with a closing mark", () => {
  const measure = (s: string) => s.length * 10;
  const zh = wrap(measure, "每位玩家付你 $20 导游费。留着用：免付一次租金，或者卖给别的队。", 100);
  assert.ok(zh.length > 2);
  for (const line of zh) {
    assert.ok(measure(line) <= 110, `too wide: ${line}`);
    assert.ok(!/^[，。：、]/.test(line), `starts with a closing mark: ${line}`);
  }
  assert.equal(zh.join("").replace(/\s/g, ""), "每位玩家付你$20导游费。留着用：免付一次租金，或者卖给别的队。");
  const en = wrap(measure, "Add a free house to one of your cities (building evenly).", 200);
  assert.deepEqual(en, ["Add a free house to", "one of your cities", "(building evenly)."]);
  for (const line of en) assert.ok(measure(line) <= 200);
  assert.deepEqual(wrap(measure, "", 100), []);
});
