// 订单动态 (src/engine/timeline.ts): an order's timeline from the steps kept, and what an older order still knows of itself.
import { describe, expect, it } from "vitest";
import { timelineOf, type Step } from "../src/engine/timeline";

const step = (at: number, kind: Step["kind"], name: string | null = null, note = ""): Step => ({ at, kind, who: name === null ? "buyer" : "shop", name: name ?? "", note });

describe("订单动态", () => {
  it("the steps kept, the oldest first, those of one moment as they were kept", () => {
    const kept = [step(100, "placed"), step(300, "paid", "团长"), step(200, "confirmed", "团长"), step(300, "picked", "团长")];
    expect(timelineOf({ createdAt: 100, paidAt: 300, pickedAt: 300 }, kept).map((one) => one.kind)).toEqual(["placed", "confirmed", "paid", "picked"]);
  });

  it("an order from before steps were kept says what it still knows: placed, paid for, handed over, by someone at the shop", () => {
    expect(timelineOf({ createdAt: 100, paidAt: 250, pickedAt: null }, [])).toEqual([step(100, "placed"), step(250, "paid", "")]);
    expect(timelineOf({ createdAt: 100, paidAt: null, pickedAt: 400 }, [step(500, "issue", null, "missing")])).toEqual([step(100, "placed"), step(400, "picked", ""), step(500, "issue", null, "missing")]);
    // (what was kept is never said twice)
    expect(timelineOf({ createdAt: 100, paidAt: 300, pickedAt: null }, [step(100, "placed"), step(200, "paid", "团长"), step(250, "unpaid", "团长"), step(300, "paid", "团长")])).toHaveLength(4);
  });
});
