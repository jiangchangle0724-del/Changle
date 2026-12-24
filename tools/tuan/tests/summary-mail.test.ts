// 每日小结 (src/engine/notice.ts summaryNotice): what a shop's morning mail says, and when it says nothing.
import { describe, expect, it } from "vitest";
import { summaryNotice, SUBJECT_MAX } from "../src/engine/notice";
import type { Pulse } from "../src/engine/pulse";

const days = (yesterday: { sales: number; orders: number }): Pulse["days"] =>
  ["2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"].map((day) => (day === "2026-12-02" ? { day, ...yesterday } : day === "2026-11-30" ? { day, sales: 4200, orders: 2 } : { day, sales: 0, orders: 0 }));
const pulse = (more: Partial<Pulse> = {}): Pulse => ({
  days: days({ sales: 8650, orders: 3 }),
  week: { sales: 12_850, orders: 5 },
  todo: { confirm: 1, pay: 2, hand: 0 },
  best: [{ name: "土鸡蛋 30 枚", orders: 4 }, { name: "五常大米 10kg", orders: 2 }],
  low: [
    { id: "lamb", offerId: "shelf", name: "手切羊肉片", unit: "lb", left: 0, out: true, waiting: 0 },
    { id: "eggs", offerId: "shelf", name: "土鸡蛋 30 枚", unit: "box", left: 2000, out: false, waiting: 0 },
  ],
  next: [],
  ...more,
});

describe("a shop's 每日小结", () => {
  it("says how many wait for what's sold out", () => {
    const { text } = summaryNotice("大米团", "2026-12-02", pulse({ low: [{ id: "lamb", offerId: "shelf", name: "手切羊肉片", unit: "lb", left: 0, out: true, waiting: 4 }] }))!;
    expect(text).toContain("库存不多：手切羊肉片 卖完了（4 人等到货）。");
    expect(text).toContain("Running low: 手切羊肉片 sold out (4 waiting for it).");
  });

  it("says yesterday's orders and takings, the week's, what's waiting, what's low and what sells best, in both languages", () => {
    const notice = summaryNotice("大米团", "2026-12-02", pulse());
    if (!notice) throw new Error("no notice");
    expect(notice.subject).toBe("温村好物 每日小结 · Daily summary · 大米团 · 12月2日 3 单 $86.50");
    expect(notice.text.split("\n")).toEqual([
      "「大米团」昨天（12月2日）3 单，收入 $86.50。",
      "近 7 天 5 单，$128.50。",
      "要处理：待确认 1 单、未收款 2 单。",
      "库存不多：手切羊肉片 卖完了、土鸡蛋 30 枚 还剩 2 盒。",
      "近 30 天卖得最好：土鸡蛋 30 枚、五常大米 10kg。",
      "",
      "不想再收？打开商家后台的「店铺」，点「装修店铺」，取消「每日小结邮件」。",
      "",
      "大米团 yesterday (Dec 2): 3 orders, $86.50.",
      "The last 7 days: 5 orders, $128.50.",
      "To do: 1 to confirm, 2 unpaid.",
      "Running low: 手切羊肉片 sold out; 土鸡蛋 30 枚: 2 boxes left.",
      "Best sellers, last 30 days: 土鸡蛋 30 枚, 五常大米 10kg.",
      "",
      "To stop these, open My shop, then Shop, Dress your shop, and untick the daily summary.",
    ]);
  });

  it("goes on a day with no order when something waits or runs low, saying so; a quiet day sends nothing", () => {
    const none = { sales: 0, orders: 0 };
    const waiting = summaryNotice("大米团", "2026-12-02", pulse({ days: days(none), low: [] }));
    expect(waiting?.text).toContain("「大米团」昨天（12月2日）没有新订单。");
    expect(waiting?.text).toContain("大米团 yesterday (Dec 2): no new orders.");
    expect(summaryNotice("大米团", "2026-12-02", pulse({ days: days(none), todo: { confirm: 0, pay: 0, hand: 0 } }))?.text).toContain("库存不多");
    expect(summaryNotice("大米团", "2026-12-02", pulse({ days: days(none), todo: { confirm: 0, pay: 0, hand: 0 }, low: [] }))).toBeNull();
  });

  it("says one order as one, and keeps a long name's subject to the door's length", () => {
    const one = summaryNotice("大米团", "2026-12-02", pulse({ days: days({ sales: 1350, orders: 1 }), week: { sales: 1350, orders: 1 } }));
    expect(one?.text).toContain("大米团 yesterday (Dec 2): 1 order, $13.50.");
    expect(one?.text).toContain("The last 7 days: 1 order, $13.50.");
    expect(Array.from(summaryNotice("店".repeat(200), "2026-12-02", pulse())!.subject).length).toBeLessThanOrEqual(SUBJECT_MAX);
  });
});
