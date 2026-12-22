// The round table (src/client/seats.ts, people.ts, art/dishes.ts).
// Run with `npx tsx --test tests/table.test.ts`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { dishArt, INKS, SIDES } from "../src/client/art/dishes";
import { initialOf, shortName, TONES, toneOf } from "../src/client/people";
import { HEAD_R, nameAt, seatAt, seatPlan, TABLE_R, VIEW } from "../src/client/seats";
import { ACTIVITIES } from "../src/engine/activity";

test("whoever holds the phone sits at the bottom, everyone else goes round", () => {
  for (const n of [1, 2, 5, 6, 8, 13, 40]) {
    const { seats } = seatPlan(n, true);
    assert.equal(seats.length, n);
    assert.deepEqual([seats[0].x, seats[0].y], [0, TABLE_R + 25]);
    assert.equal(seats[0].turn, 180);
    assert.equal(seats[0].up, false);
  }
  const others = seatPlan(8).seats;
  assert.deepEqual([others[0].x, others[0].y], [0, -(TABLE_R + 25)]);
  assert.equal(others[0].up, true);
});

test("a small table keeps six places, and people sit across from each other first", () => {
  const { seats, stools } = seatPlan(2, true);
  assert.equal(stools.length, 4);
  assert.equal(seats[1].y, -seats[0].y);
  assert.equal(seatPlan(6).stools.length, 0);
  assert.equal(seatPlan(0).stools.length, 6);
});

test("a table set for a known number has exactly that many places, evenly round it", () => {
  for (const n of [2, 3, 4, 5]) {
    const { seats, stools } = seatPlan(n, true, true);
    assert.equal(seats.length, n);
    assert.equal(stools.length, 0);
    assert.ok(seats[0].y > 0 && Math.abs(seats[0].x) < 0.1, "whoever holds the phone, at the bottom");
    const turns = seats.map((seat) => (seat.turn - seats[0].turn + 360) % 360);
    turns.forEach((turn, i) => assert.ok(Math.abs(turn - (i * 360) / n) < 0.11, `${n}: ${turns}`));
  }
  assert.deepEqual(seatPlan(8, true, true), seatPlan(8, true));
});

test("nobody sits on anybody, up to forty people, and all of it is inside the picture", () => {
  for (let n = 1; n <= 40; n++) {
    const { seats, scale } = seatPlan(n, true);
    const r = HEAD_R * scale;
    assert.ok(r >= 7, `${n} people: heads of ${r}`);
    for (let i = 0; i < n; i++)
      for (let k = i + 1; k < n; k++) {
        const apart = Math.hypot(seats[i].x - seats[k].x, seats[i].y - seats[k].y);
        assert.ok(apart > 2 * r + 3, `${n} people, ${i} and ${k}: ${apart} apart, heads of ${r}`);
      }
    for (const seat of seats) {
      assert.ok(Math.abs(seat.awayX) + r <= VIEW.w / 2);
      assert.ok(Math.abs(seat.awayY) + r <= VIEW.h / 2);
    }
  }
});

test("a name keeps clear of the next head, and is inside the picture", () => {
  for (let n = 1; n <= 12; n++) {
    const { seats, scale, names } = seatPlan(n, true);
    assert.ok(names, `${n} people: room for names`);
    seats.forEach((seat, i) => {
      const y = seat.y + nameAt(seat, true, scale);
      assert.ok(y - 11 > -VIEW.h / 2 && y + 3 < VIEW.h / 2, `${n} people, ${i}: at ${y}`);
      seats.forEach((other, k) => {
        if (k === i || Math.abs(other.x - seat.x) > 40) return;
        // the letters stand from 11 over the line to 3 under it
        assert.ok(other.y - HEAD_R * scale > y + 1 || other.y + HEAD_R * scale < y - 11, `${n} people: the name of ${i} and the head of ${k}`);
      });
    });
  }
  assert.equal(seatPlan(13).names, false);
});

test("a tap finds the person it is on, sitting or away, and nobody in the middle of the table", () => {
  const plan = seatPlan(9, true);
  plan.seats.forEach((seat, i) => {
    assert.equal(seatAt(plan, seat.x + 6, seat.y - 5), i);
    assert.equal(seatAt(plan, seat.awayX, seat.awayY), i);
  });
  assert.equal(seatAt(plan, 0, 0), null);
});

test("what stands for a name", () => {
  const said: Record<string, string> = { 小李: "李", 王小明: "明", May: "M", 阿May: "M", kevin: "K", "Mary Ann": "M", 妈妈: "妈", "👩‍🍳": "👩", "🎉Leo": "L", "7号": "号", "": "?" };
  for (const [name, initial] of Object.entries(said)) assert.equal(initialOf(name), initial, name);
});

test("a long name is cut to what fits under a seat", () => {
  assert.equal(shortName("小李"), "小李");
  assert.equal(shortName("一二三四"), "一二三四");
  assert.equal(shortName("一二三四五"), "一二三…");
  assert.equal(shortName("Kevin"), "Kevin");
  assert.equal(shortName("Christopher"), "Christo…");
});

test("the first eight people all look different", () => {
  assert.equal(new Set(TONES.map((tone) => tone.head)).size, 8);
  assert.equal(toneOf(8), TONES[0]);
});

test("ink reads on every head", () => {
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const { head } of TONES) assert.ok((light(head) + 0.05) / (light(INKS.ink) + 0.05) > 10, head);
});

test("every dish has its picture, and none of them needs an id of its own", () => {
  for (const activity of ACTIVITIES) {
    assert.ok(dishArt(activity).length > 200, activity);
    assert.doesNotMatch(dishArt(activity), /\bid=|url\(|style=/);
  }
  assert.notEqual(dishArt("own"), dishArt("own", false));
  assert.equal(SIDES.length, 8);
});
