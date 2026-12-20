import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { BuyerOrder } from "../src/api";

describe("T59 buyer wording", () => {
  let words: {
    setLang(lang: string): void;
    pickupStage(status: string, arrived: boolean): string;
    paymentHint(order: Partial<BuyerOrder>, changed?: boolean): string;
    inviteRewardText(terms: { off: number; min: number }): string;
    inviteValidity(days?: number): string;
  };
  beforeAll(async () => {
    vi.stubGlobal("document", { documentElement: {} });
    vi.stubGlobal("localStorage", { getItem: () => "zh" });
    words = await vi.importActual("../src/client/i18n");
  });
  afterAll(() => vi.unstubAllGlobals());

  it("07 only the shop's arrival notice makes a pickup ready", () => {
    expect(words.pickupStage("new", false)).toBe("stageWaitConfirm");
    expect(words.pickupStage("confirmed", false)).toBe("stageConfirmed");
    expect(words.pickupStage("confirmed", true)).toBe("stageArrivedPickup");
    expect(words.pickupStage("new", true)).toBe("stageArrivedPickup");
  });

  it("04 a payment check, weighing and payment received take priority over paying", () => {
    words.setLang("zh");
    const confirmed = { status: "confirmed" as const, paid: false, final: 950, lines: [] };
    expect(words.paymentHint(confirmed)).toBe("商家已确认，按店家说明付款");
    expect(words.paymentHint({ ...confirmed, final: null })).toBe("先别转账，等店家称好");
    expect(words.paymentHint({ ...confirmed, paid: true })).toBe("已付款");
    expect(words.paymentHint(confirmed, true)).toBe("商家在核对金额");
  });

  it("05 no invented minimum or expiry and no lost cents", () => {
    words.setLang("en");
    expect(words.inviteRewardText({ off: 525, min: 0 })).toBe("Get a $5.25 coupon after a friend receives their first order here.");
    expect(words.inviteValidity()).toBe("");
    expect(words.inviteValidity(0)).toBe("");
    expect(words.inviteValidity(7)).toBe("Valid for 7 days after issue");
    words.setLang("zh");
    expect(words.inviteRewardText({ off: 500, min: 3000 })).toBe("朋友首单拿到货，你得 $5 券 · 满 $30 可用");
    expect(words.inviteValidity(30)).toBe("领券后 30 天内有效");
  });
});
