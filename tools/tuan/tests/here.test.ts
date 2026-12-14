import { describe, expect, it, vi } from "vitest";
import { HERE_AGAIN_MS, HERE_SHOWN_MS, hereFirst, hereRings, hereShut, waitingHere } from "../src/engine/here";
import { hereMessage } from "../src/engine/push";
import { sampleBook } from "./sample";
import type { Order } from "../src/engine/types";

const now = Date.UTC(2026, 11, 12, 21, 0);
const at = (minutes: number) => now - minutes * 60_000;

describe("T45 pickup receipts", () => {
  it("distinguishes telling the shop, opening the order and handover", async () => {
    vi.doMock("../src/client/i18n", () => ({ t: (key: string) => key }));
    vi.doMock("react/jsx-dev-runtime", () => ({}));
    const { hereState } = await vi.importActual<{ hereState: (order: { picked: boolean; hereSeen: boolean }) => string }>("../src/client/ui/Here");
    expect(hereState({ picked: false, hereSeen: false })).toBe("hereSaid");
    expect(hereState({ picked: false, hereSeen: true })).toBe("hereSeen");
    expect(hereState({ picked: true, hereSeen: true })).toBe("hereDone");
  });
});

describe("我到了 (src/engine/here.ts)", () => {
  it("lets a pickup's buyer say it while it stands and isn't in their hands", () => {
    expect(hereShut({ how: "pickup", status: "new", pickedAt: null })).toBeNull();
    expect(hereShut({ how: "pickup", status: "confirmed", pickedAt: null })).toBeNull();
    expect(hereShut({ how: "pickup", status: "cancelled", pickedAt: null })).toBe("cancelled");
    expect(hereShut({ how: "pickup", status: "confirmed", pickedAt: now })).toBe("paid");
    expect(hereShut({ how: "delivery", status: "confirmed", pickedAt: null })).toBe("bad");
  });

  it("rings the shop the first time, again only after two minutes or with another line", () => {
    expect(hereRings({ hereAt: null, hereNote: "" }, "", now)).toBe(true);
    expect(hereRings({ hereAt: now - 1000, hereNote: "门口" }, "门口", now)).toBe(false);
    expect(hereRings({ hereAt: now - HERE_AGAIN_MS, hereNote: "门口" }, "门口", now)).toBe(true);
    expect(hereRings({ hereAt: now - 1000, hereNote: "门口" }, "白色车", now)).toBe(true);
    expect(hereRings({ hereAt: now - 1000 }, "", now)).toBe(false);
  });

  it("counts a buyer as waiting for three hours, until handed over or cancelled", () => {
    const one = { hereAt: at(10), pickedAt: null, status: "confirmed" as const };
    expect(waitingHere(one, now)).toBe(true);
    expect(waitingHere({ ...one, hereAt: now - HERE_SHOWN_MS }, now)).toBe(false);
    expect(waitingHere({ ...one, pickedAt: now }, now)).toBe(false);
    expect(waitingHere({ ...one, status: "cancelled" }, now)).toBe(false);
    expect(waitingHere({ ...one, hereAt: null }, now)).toBe(false);
    expect(waitingHere({ ...one, hereAt: undefined }, now)).toBe(false);
  });

  it("lists the waiting first, who came first at the top, the rest as they were", () => {
    const list = [
      { code: "A", hereAt: null, pickedAt: null, status: "new" as const },
      { code: "B", hereAt: at(2), pickedAt: null, status: "confirmed" as const },
      { code: "C", hereAt: at(30), pickedAt: now, status: "confirmed" as const },
      { code: "D", hereAt: at(9), pickedAt: null, status: "new" as const },
      { code: "E", hereAt: null, pickedAt: null, status: "confirmed" as const },
    ];
    expect(hereFirst(list, now).map((one) => one.code)).toEqual(["D", "B", "A", "C", "E"]);
    expect(hereFirst([], now)).toEqual([]);
  });

  it("shows the arriving order number and opens handover without revealing the buyer or note", () => {
    const book = sampleBook(now);
    const order = { code: "K7M2QX", seq: 8, name: "王小美", hereNote: "白色车 停在门口" } as Order;
    expect(hereMessage("zh", book, order)).toEqual({ t: "顾客到了", b: "#8", u: `/tuan/my/t/${book.offer.id}?pick=K7M2QX`, g: "here-K7M2QX" });
    expect(hereMessage("en", book, { ...order, hereNote: "" })).toEqual({ t: "A buyer is here", b: "#8", u: `/tuan/my/t/${book.offer.id}?pick=K7M2QX`, g: "here-K7M2QX" });
  });
});
