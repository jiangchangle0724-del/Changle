import { describe, expect, it } from "vitest";
import { growthOf, type GrowthRows } from "../src/engine/growth";
import { reportOf } from "../src/engine/report";
import { vancouverTime } from "../src/engine/time";

const now = vancouverTime("2026-01-06", 23);
const empty: GrowthRows = { days: [], buyers: [], shops: [], now: { live: 0, listed: 0, sold: 0 } };

for (const by of ["week", "month"] as const) {
  describe(by, () => {
    it("fills all twelve periods even with nothing to count", () => {
      const growth = growthOf(empty, by, now);
      expect(growth.periods).toHaveLength(12);
      expect(growth.periods).toEqual(reportOf([], by, now).periods.map(p => ({ ...p, buyers: 0, newBuyers: 0, shops: 0 })));
      expect(growth.total).toEqual({ orders: 0, sales: 0, shops: 0, buyers: 0, newBuyers: 0, again: 0 });
    });

    it("counts each buyer once per period and overall, and returns on distinct days", () => {
      const first = vancouverTime("2025-12-31", 23);
      const growth = growthOf({
        days: [
          { day: "2025-12-31", orders: 1, sales: 100 },
          { day: "2026-01-05", orders: 3, sales: 500 },
          { day: "2026-01-06", orders: 2, sales: 200 },
        ],
        buyers: [
          { day: "2026-01-05", key: "a", first },
          { day: "2025-12-31", key: "a", first },
          { day: "2026-01-06", key: "a", first },
          { day: "2026-01-05", key: "b", first: vancouverTime("2024-01-01", 0) },
          { day: "2026-01-06", key: "c", first: now },
        ],
        shops: [{ day: "2025-12-31", shops: 2 }, { day: "2026-01-06", shops: 1 }],
        now: { live: 2, listed: 1, sold: 3 },
      }, by, now);
      expect(growth.periods.slice(-2)).toEqual([
        { day: by === "week" ? "2025-12-29" : "2025-12-01", orders: 1, sales: 100, buyers: 1, newBuyers: 1, shops: 2 },
        { day: by === "week" ? "2026-01-05" : "2026-01-01", orders: 5, sales: 700, buyers: 3, newBuyers: 1, shops: 1 },
      ]);
      expect(growth.total).toEqual({ orders: 6, sales: 800, buyers: 3, newBuyers: 2, again: 1, shops: 3 });
      expect(growth.now).toEqual({ live: 2, listed: 1, sold: 3 });
    });
  });
}
