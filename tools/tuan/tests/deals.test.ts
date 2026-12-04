import { describe, expect, it } from "vitest";
import { appliedIn, bestCoupon, bestSpend, codeCents, couponsOf, dealsFor, dealsIn, DEALS_MAX, fillGoal, fillOrder, nextSpend, readDeals, typedCode, type CodeDeal, type Coupon, type Deal } from "../src/engine/deals";
import { MONEY_MAX } from "../src/engine/offer";
import { takeOrder, type Before } from "../src/engine/order";
import { sampleBook } from "./sample";

const NOW = Date.UTC(2026, 11, 1, 20);
const spend = (min: number, off: number): Deal => ({ kind: "spend", min, off });
const code = (more: Partial<CodeDeal> = {}): CodeDeal => ({ kind: "code", code: "NEW10", off: 0, percent: 10, min: 0, uses: null, once: false, shown: false, ...more });
const read = (list: unknown) => readDeals(list, MONEY_MAX);

describe("a group buy's deals as its merchant sends them", () => {
  it("keeps 满减 and codes, codes in capitals however typed", () => {
    expect(read([{ kind: "spend", min: 5000, off: 500 }, { kind: "code", code: " new 10 ", percent: 10 }, { kind: "code", code: "ｖｉｐ－５", off: 500, min: 3000, uses: 20, once: true }])).toEqual([
      spend(5000, 500),
      code(),
      { kind: "code", code: "VIP-5", off: 500, percent: 0, min: 3000, uses: 20, once: true, shown: false },
    ]);
    expect(read(undefined)).toEqual([]);
    expect(read(null)).toEqual([]);
  });

  it.each([
    ["a saving as big as what it needs", [{ kind: "spend", min: 500, off: 500 }]],
    ["no saving", [{ kind: "spend", min: 500, off: 0 }]],
    ["cents that aren't whole", [{ kind: "spend", min: 5000, off: 2.5 }]],
    ["a code too short", [{ kind: "code", code: "AB", off: 100 }]],
    ["a code with other marks", [{ kind: "code", code: "NEW_10", off: 100 }]],
    ["both cents and a share", [{ kind: "code", code: "NEW10", off: 100, percent: 10 }]],
    ["neither", [{ kind: "code", code: "NEW10" }]],
    ["too big a share", [{ kind: "code", code: "NEW10", percent: 91 }]],
    ["no uses", [{ kind: "code", code: "NEW10", percent: 10, uses: 0 }]],
    ["no kind", [{ min: 5000, off: 500 }]],
  ])("says which is wrong: %s", (_why, list) => {
    expect(read(list)).toEqual({ at: 0 });
  });

  it("turns down the same 满减 or code twice, and too many", () => {
    expect(read([spend(5000, 500), spend(5000, 800)])).toEqual({ at: 1 });
    expect(read([code(), { kind: "code", code: "new10", off: 100 }])).toEqual({ at: 1 });
    expect(read(Array.from({ length: DEALS_MAX + 1 }, (_, at) => spend(1000 * (at + 1), 100)))).toEqual({ at: DEALS_MAX });
    expect(read("满50减5")).toEqual({ at: 0 });
  });

  it("reads back what was kept, leaving out what wouldn't pass", () => {
    expect(dealsIn(JSON.stringify([spend(5000, 500), { kind: "spend", min: 1, off: 5 }, code()]), MONEY_MAX)).toEqual([spend(5000, 500), code()]);
    expect(dealsIn("not json", MONEY_MAX)).toEqual([]);
    expect(appliedIn(JSON.stringify([{ kind: "code", code: "NEW10", min: 0, off: 0, percent: 10, cents: 760 }]))).toEqual([{ kind: "code", code: "NEW10", name: "", min: 0, off: 0, percent: 10, cents: 760 }]);
    // (a 多件优惠 keeps its good's name)
    expect(appliedIn(JSON.stringify([{ kind: "multi", code: "", name: "土鸡蛋", min: 2, off: 0, percent: 50, cents: 450 }]))).toEqual([{ kind: "multi", code: "", name: "土鸡蛋", min: 2, off: 0, percent: 50, cents: 450 }]);
    expect(appliedIn("[")).toEqual([]);
  });

  it("reads a code as typed: capitals, no width, no spaces; nothing typed is no code", () => {
    expect(typedCode(" new 10 ")).toBe("NEW10");
    expect(typedCode("ｎｅｗ１０")).toBe("NEW10");
    expect(typedCode("  ")).toBeNull();
    expect(typedCode(10)).toBeNull();
  });
});

describe("what an order gets off", () => {
  const steps = [spend(5000, 500), spend(10000, 1200), spend(8000, 800)];

  it("takes the biggest 满减 the goods reach, and says what the next step needs", () => {
    expect(bestSpend(steps, 4999)).toBeNull();
    expect(bestSpend(steps, 5000)).toEqual(spend(5000, 500));
    expect(bestSpend(steps, 9999)).toEqual(spend(8000, 800));
    expect(bestSpend(steps, 25000)).toEqual(spend(10000, 1200));
    expect(nextSpend(steps, 3000)).toEqual({ need: 2000, off: 500 });
    expect(nextSpend(steps, 5000)).toEqual({ need: 3000, off: 800 });
    expect(nextSpend(steps, 10000)).toBeNull();
    expect(nextSpend([], 10000)).toBeNull();
  });

  it("adds a code to the 满减, a share to the nearest cent, never more than the goods", () => {
    expect(dealsFor(steps, 10000, code())).toEqual({
      off: 2200,
      applied: [
        { kind: "spend", code: "", name: "", min: 10000, off: 1200, percent: 0, cents: 1200 },
        { kind: "code", code: "NEW10", name: "", min: 0, off: 0, percent: 10, cents: 1000 },
      ],
    });
    expect(codeCents(code({ percent: 15 }), 3333)).toBe(500);
    expect(dealsFor([], 3000, code({ off: 5000, percent: 0 }))).toEqual({ off: 3000, applied: [{ kind: "code", code: "NEW10", name: "", min: 0, off: 5000, percent: 0, cents: 3000 }] });
    // (a code under its minimum gives nothing: taking the order says why first)
    expect(dealsFor([], 3000, code({ min: 5000 }))).toEqual({ off: 0, applied: [] });
    expect(dealsFor(steps, 4000, null)).toEqual({ off: 0, applied: [] });
  });
});

describe("taking an order with deals", () => {
  const book = () => ({ ...sampleBook(NOW), deals: [spend(5000, 500), code(), code({ code: "ONCE", off: 300, percent: 0, once: true }), code({ code: "TEN", off: 200, percent: 0, uses: 10, min: 4000 })] });
  const input = (more: Record<string, unknown> = {}) => ({ name: "王阿姨", phone: "604-555-0188", how: "pickup", pickupId: "west", lines: [{ itemId: "rice", qty: 2000 }], ...more });
  const had = (code?: Before["code"]): Before => ({ orders: 0, items: new Map(), ...(code ? { code } : {}) });

  it("takes off the 满减 the goods reach and the code typed, and keeps which code", () => {
    const taken = takeOrder(input({ code: "new10" }), book(), NOW, had({ used: 3, mine: 0 }));
    expect(taken).toMatchObject({ ok: true, goods: 7600, off: 1260, dealCode: "NEW10" });
    expect(taken.ok && taken.deals.map((deal) => [deal.kind, deal.cents])).toEqual([["spend", 500], ["code", 760]]);
    // (no code: the 满减 alone; under it: nothing)
    expect(takeOrder(input(), book(), NOW)).toMatchObject({ ok: true, off: 500, dealCode: "", deals: [{ kind: "spend", cents: 500 }] });
    expect(takeOrder(input({ lines: [{ itemId: "rice", qty: 1000 }] }), book(), NOW)).toMatchObject({ ok: true, off: 0, deals: [] });
  });

  it("says why a code can't be had", () => {
    const why = (more: Record<string, unknown>, before = had()) => {
      const got = takeOrder(input(more), book(), NOW, before);
      return got.ok ? "taken" : got.min === undefined ? got.error : `${got.error} ${got.min}`;
    };
    expect(why({ code: "NOPE" })).toBe("code");
    expect(why({ code: "TEN", lines: [{ itemId: "rice", qty: 1000 }] })).toBe("codemin 4000");
    expect(why({ code: "TEN" }, had({ used: 10, mine: 0 }))).toBe("codeused");
    expect(why({ code: "TEN" }, had({ used: 9, mine: 2 }))).toBe("taken");
    expect(why({ code: "ONCE" }, had({ used: 1, mine: 1 }))).toBe("codeonce");
    expect(why({ code: "ONCE" }, had({ used: 1, mine: 0 }))).toBe("taken");
    expect(why({ code: "" })).toBe("taken");
  });
});

describe("coupons: codes shown to claim with a tap", () => {
  const deals = [spend(5000, 500), code({ code: "HIDDEN" }), code({ code: "FIVE", off: 500, percent: 0, min: 3000, shown: true }), code({ code: "TENTH", shown: true, uses: 2 })];

  it("are the codes shown, each saying whether it's used up; the hidden ones stay hidden", () => {
    expect(couponsOf(deals, { TENTH: 2 })).toEqual([
      { code: "FIVE", off: 500, percent: 0, min: 3000, gone: false },
      { code: "TENTH", off: 0, percent: 10, min: 0, gone: true },
    ]);
    expect(read([{ kind: "code", code: "FIVE", off: 500, shown: true }])).toEqual([{ kind: "code", code: "FIVE", off: 500, percent: 0, min: 0, uses: null, once: false, shown: true }]);
  });

  it("at checkout, the claimed one taking most off the goods, that they reach and isn't used up", () => {
    const coupons = couponsOf(deals, {});
    expect(bestCoupon(coupons, ["FIVE", "TENTH"], 2000)?.code).toBe("TENTH");
    expect(bestCoupon(coupons, ["FIVE", "TENTH"], 4000)?.code).toBe("FIVE");
    expect(bestCoupon(coupons, ["FIVE", "TENTH"], 9000)?.code).toBe("TENTH");
    expect(bestCoupon(coupons, ["FIVE"], 2000)).toBeNull();
    expect(bestCoupon(couponsOf(deals, { TENTH: 2 }), ["TENTH"], 9000)).toBeNull();
    expect(bestCoupon(coupons, [], 9000)).toBeNull();
  });
});

describe("凑单: what a cart is a little short of, and the goods to fill it", () => {
  const spend: Deal[] = [
    { kind: "spend", min: 5000, off: 500 },
    { kind: "spend", min: 10000, off: 1500 },
  ];
  const coupon = (code: string, off: number, min: number, more: Partial<Coupon> = {}): Coupon => ({ code, off, percent: 0, min, gone: false, ...more });

  it("is the next 满减 up, or a claimed coupon the goods don't reach yet, whichever is nearer", () => {
    expect(fillGoal(spend, [], [], 4200)).toEqual({ need: 800, off: 500, coupon: false });
    expect(fillGoal(spend, [], [], 6000)).toEqual({ need: 4000, off: 1500, coupon: false });
    expect(fillGoal(spend, [], [], 12000)).toBeNull();
    // a claimed coupon from $45: nearer than the 满减 at $50
    const ten = coupon("TEN", 1000, 4500);
    expect(fillGoal(spend, [ten], ["TEN"], 4200)).toEqual({ need: 300, off: 1000, coupon: true });
    // not claimed, used up, already reached: not a goal
    expect(fillGoal(spend, [ten], [], 4200)).toEqual({ need: 800, off: 500, coupon: false });
    expect(fillGoal(spend, [{ ...ten, gone: true }], ["TEN"], 4200)).toEqual({ need: 800, off: 500, coupon: false });
    expect(fillGoal([], [ten], ["TEN"], 4600)).toBeNull();
    // one that takes off no more than the coupon the goods already reach isn't either; 10% off at its least
    const five = coupon("FIVE", 500, 2000);
    expect(fillGoal([], [five, coupon("SMALL", 300, 4000)], ["FIVE", "SMALL"], 3000)).toBeNull();
    expect(fillGoal([], [five, coupon("PCT", 0, 8000, { percent: 10 })], ["FIVE", "PCT"], 3000)).toEqual({ need: 5000, off: 800, coupon: true });
  });

  it("fills the gap with the goods that fill it first, the nearest above it first; then the biggest under it", () => {
    const choices = [
      { item: "eggs", adds: 1350 },
      { item: "rice", adds: 3800 },
      { item: "millet", adds: 880 },
      { item: "pearl", adds: 2250 },
      { item: "free", adds: 0 },
    ];
    expect(fillOrder(choices, 2000, 8)).toEqual(["pearl", "rice", "eggs", "millet"]);
    expect(fillOrder(choices, 500, 2)).toEqual(["millet", "eggs"]);
    expect(fillOrder(choices, 9000, 8)).toEqual(["rice", "pearl", "eggs", "millet"]);
  });
});
