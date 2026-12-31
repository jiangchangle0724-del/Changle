// 一般多久确认 (T188, src/engine/answers.ts): the waking minutes an order waited, what a shop is known by, and until when to expect its word.
import { describe, expect, it } from "vitest";
import { ANSWERS_CHARS, keptAs, paceOf, usualOf, waitedFor, wakingAfter, wakingMinutes } from "../src/engine/answers";
import { vancouverClock, vancouverTime } from "../src/engine/time";

const at = (day: number, hour: number, minute = 0) => vancouverTime(`2026-12-${String(day).padStart(2, "0")}`, hour, minute);

describe("the minutes that count", () => {
  it("are the ones a shop's people are up in, 9 to 9", () => {
    expect(wakingMinutes(at(26, 14), at(26, 14, 25))).toBe(25);
    // placed at midnight, answered at ten past nine; placed at eight in the evening, answered at ten the next morning
    expect(wakingMinutes(at(26, 0), at(26, 9, 10))).toBe(10);
    expect(wakingMinutes(at(26, 20), at(27, 10))).toBe(120);
    // answered in the middle of the night
    expect(wakingMinutes(at(26, 22), at(26, 23, 30))).toBe(0);
    expect(wakingMinutes(at(26, 10), at(28, 10))).toBe(24 * 60);
    expect(wakingMinutes(at(1, 9), at(31, 9))).toBe(9999);
    expect(wakingMinutes(at(26, 15), at(26, 14))).toBe(0);
  });
  it("say until when: half past nine tomorrow, for half an hour from the evening's end", () => {
    const by = (from: number, minutes: number) => vancouverClock(wakingAfter(from, minutes));
    expect(by(at(26, 14, 20), 30)).toBe("2026-12-26 14:50");
    expect(by(at(26, 23), 30)).toBe("2026-12-27 09:30");
    expect(by(at(26, 3), 10)).toBe("2026-12-26 09:10");
    expect(by(at(26, 20, 50), 30)).toBe("2026-12-27 09:20");
    expect(by(at(26, 20, 30), 30)).toBe("2026-12-26 21:00");
    expect(by(at(26, 12), 720)).toBe("2026-12-27 12:00");
  });
});

describe("what a shop is known by", () => {
  it("is what two in three of its latest took, once there are five, in round amounts", () => {
    expect(paceOf(undefined)).toBeNull();
    expect(paceOf(keptAs([5, 5, 5, 5]))).toBeNull();
    expect(paceOf(keptAs([5, 5, 5, 5, 700]))).toBe(10);
    expect(paceOf(keptAs([5, 5, 5, 28, 700]))).toBe(30);
    expect(paceOf(keptAs([5, 50, 55, 58, 700, 700]))).toBe(60);
    expect(paceOf(keptAs([170, 170, 170, 170, 170]))).toBe(180);
    expect(paceOf(keptAs([600, 600, 600, 600, 600]))).toBe(720);
    expect(paceOf(keptAs([900, 900, 900, 900, 900]))).toBeNull();
    expect(usualOf(keptAs([12, 40, 8]))).toEqual({ usual: 12, answered: 3 });
  });
  it("goes by the latest twenty, and one cut short by the row isn't one", () => {
    expect(usualOf(keptAs([...Array.from({ length: 20 }, () => 3), 5000, 5000]))).toEqual({ usual: 3, answered: 20 });
    const cut = keptAs(Array.from({ length: 30 }, () => 1234)).slice(0, ANSWERS_CHARS - 2);
    expect(cut.endsWith("123")).toBe(true);
    expect(usualOf(cut)).toEqual({ usual: 1234, answered: 19 });
    expect(usualOf("")).toEqual({ usual: null, answered: 0 });
  });
});

describe("what waited for its word", () => {
  const order = { status: "new", paidAt: null, pickedAt: null, createdAt: at(26, 14), updatedAt: at(26, 14) };
  it("is a new order, from when it was placed or last changed; not one it has taken the money for", () => {
    expect(waitedFor(order, at(26, 14, 20))).toBe(20);
    expect(waitedFor({ ...order, updatedAt: at(26, 14, 15) }, at(26, 14, 20))).toBe(5);
    expect(waitedFor({ ...order, status: "confirmed" }, at(26, 15))).toBeNull();
    expect(waitedFor({ ...order, paidAt: at(26, 14, 5) }, at(26, 15))).toBeNull();
    expect(waitedFor({ ...order, pickedAt: at(26, 14, 5) }, at(26, 15))).toBeNull();
  });
});
