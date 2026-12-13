import { describe, expect, it } from "vitest";
import { NO_PAY, PAY_WAYS, readPayWays } from "../src/engine/pay";

describe("收款方式", () => {
  it("keeps each way once in display order, with the address trimmed and lower case", () => {
    expect(readPayWays({ ways: [...PAY_WAYS].reverse().concat("cash"), email: " Pay@Example.ca ", cardFee: 350 }))
      .toEqual({ ways: PAY_WAYS, email: "pay@example.ca", cardFee: 350 });
    expect(readPayWays({ ways: [], email: "old@example.ca", cardFee: 300 })).toEqual(NO_PAY);
    expect(readPayWays({ ways: ["cash", "cheque"] })).toBe("bad");
    expect(readPayWays({ ways: "card" })).toBe("bad");
  });

  it("requires a valid address for e-Transfer only", () => {
    for (const email of [undefined, "", "a@", "a b@example.ca"]) expect(readPayWays({ ways: ["etransfer"], email })).toBe("payemail");
    expect(readPayWays({ ways: ["cash"], email: "a@" })).toEqual({ ways: ["cash"], email: "", cardFee: 0 });
  });

  it("takes an optional card fee in whole hundredths of a percent, up to 10%", () => {
    const ways = ["card"];
    expect(readPayWays({ ways })).toEqual({ ways, email: "", cardFee: 0 });
    for (const cardFee of [0, 1000]) expect(readPayWays({ ways, cardFee })).toEqual({ ways, email: "", cardFee });
    for (const cardFee of [-1, 1001, 3.5, "300", null]) expect(readPayWays({ ways, cardFee })).toBe("bad");
  });
});
