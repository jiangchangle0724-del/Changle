// 订单有问题 (src/engine/issue.ts): a problem as its buyer sends it, when one may be raised, what a shop answers, and the two pushes.
import { describe, expect, it } from "vitest";
import { ISSUE_WITHIN_MS, ISSUE_WORDS_MAX, issueShut, listIn, readIssue, readIssueAnswer } from "../src/engine/issue";
import { issueAnswerMessage, issueMessage } from "../src/engine/push";
import type { OfferBook, Order } from "../src/engine/types";

const order = { lines: [{ itemId: "rice" }, { itemId: "oil" }] } as Pick<Order, "lines">;
const A = "a".repeat(32);
const B = "b".repeat(32);

describe("T38 issue storage", () => {
  it("separates private originals and thumbnails from public keys", async () => {
    const { issuePhotoKey, photoKey } = await import("../src/server/photos");
    expect(new Set([issuePhotoKey(A, true), issuePhotoKey(A, false), photoKey(A, true), photoKey(A, false)]).size).toBe(4);
  });
});

describe("T45 mailed issue window", () => {
  it("starts at receipt or after two weeks in transit", () => {
    const sent = { status: "confirmed" as const, pickedAt: 100, post: true };
    for (const receivedAt of [null, 200]) {
      const start = receivedAt ?? 100 + ISSUE_WITHIN_MS;
      const parcel = { ...sent, receivedAt };
      expect(issueShut(parcel, start - 1)).toBe("notyet");
      expect(issueShut(parcel, start)).toBeNull();
      expect(issueShut(parcel, start + ISSUE_WITHIN_MS)).toBeNull();
      expect(issueShut(parcel, start + ISSUE_WITHIN_MS + 1)).toBe("late");
    }
  });
});

describe("订单有问题", () => {
  it("a problem is one of the kinds, about the order's own goods, with tidy words and up to three pictures", () => {
    expect(readIssue({ kind: "missing", items: ["rice", "rice"], words: "  少了一袋 \n\n\n\n 大米 ", photos: [A, B, A] }, order)).toEqual({ kind: "missing", items: ["rice"], words: "少了一袋\n\n大米", photos: [A, B] });
    expect(readIssue({ kind: "damaged" }, order)).toEqual({ kind: "damaged", items: [], words: "", photos: [] });
    expect(readIssue({ kind: "wrong", words: "问".repeat(ISSUE_WORDS_MAX + 9) }, order)).toMatchObject({ words: "问".repeat(ISSUE_WORDS_MAX) });
    // something else has to say what
    expect(readIssue({ kind: "other", words: "  " }, order)).toBe("bad");
    expect(readIssue({ kind: "other", words: "袋子破了" }, order)).toMatchObject({ kind: "other", words: "袋子破了" });
    for (const bad of [null, [], "missing", {}, { kind: "late" }, { kind: "missing", items: ["eggs"] }, { kind: "missing", items: "rice" }, { kind: "missing", items: ["rice", "oil", "rice"] }, { kind: "missing", photos: [A, B, "c".repeat(32), "d".repeat(32)] }, { kind: "missing", photos: ["not-a-picture"] }])
      expect(readIssue(bad, order), JSON.stringify(bad)).toBe("bad");
  });

  it("one may be raised once the order is in its buyer's hands, for two weeks, never about a cancelled one", () => {
    const now = 1_800_000_000_000;
    expect(issueShut({ status: "confirmed", pickedAt: null }, now)).toBe("notyet");
    expect(issueShut({ status: "confirmed", pickedAt: now - 60_000 }, now)).toBeNull();
    expect(issueShut({ status: "confirmed", pickedAt: now - ISSUE_WITHIN_MS }, now)).toBeNull();
    expect(issueShut({ status: "confirmed", pickedAt: now - ISSUE_WITHIN_MS - 1 }, now)).toBe("late");
    expect(issueShut({ status: "cancelled", pickedAt: now - 60_000 }, now)).toBe("cancelled");
  });

  it("a shop's answer says something: words, what it gave back (no more than the order came to), or that it's settled", () => {
    expect(readIssueAnswer({ reply: " 不好意思，下次补给你 ", refund: 500, closed: true }, 3800)).toEqual({ reply: "不好意思，下次补给你", refund: 500, closed: true });
    expect(readIssueAnswer({ reply: "马上看一下" }, 3800)).toEqual({ reply: "马上看一下", refund: null, closed: false });
    expect(readIssueAnswer({ refund: 3800 }, 3800)).toEqual({ reply: "", refund: 3800, closed: false });
    expect(readIssueAnswer({ closed: true }, 3800)).toEqual({ reply: "", refund: null, closed: true });
    for (const bad of [null, [], {}, { reply: "  " }, { reply: "好", refund: 0 }, { reply: "好", refund: 3801 }, { reply: "好", refund: 12.5 }, { reply: "好", refund: "5" }, { reply: "好", closed: "yes" }]) expect(readIssueAnswer(bad, 3800), JSON.stringify(bad)).toBe("bad");
  });

  it("a list kept as JSON comes back as its strings, never more than it may hold", () => {
    expect(listIn('["a","b",3,"c"]', 2)).toEqual(["a", "b"]);
    expect(listIn('["a","B"]', 5, (one) => one === "a")).toEqual(["a"]);
    expect(listIn("not json", 5)).toEqual([]);
    expect(listIn(null, 5)).toEqual([]);
  });

  it("identifies the order without revealing the issue, reply or refund", () => {
    const book = { shop: { name: "大米团" }, offer: { id: "abcd2345", kind: "group", title: "本周大米团" } } as OfferBook;
    const one = { code: "ENZHWY", seq: 8 } as Order;
    expect(issueMessage("zh", book, one, { kind: "missing", words: "少了一袋\n大米" })).toEqual({ t: "订单有问题", b: "#8", u: "/tuan/my/t/abcd2345?issue=ENZHWY", g: "issue-ENZHWY" });
    expect(issueMessage("en", book, one, { kind: "damaged", words: "" })).toMatchObject({ t: "A problem with an order", b: "#8" });
    expect(issueAnswerMessage("zh", book, one, { reply: "不好意思，退你一袋的钱", refund: 500, closed: false })).toEqual({ t: "商家回复了你反馈的问题", b: "#8", u: "/tuan/o/ENZHWY", g: "order-ENZHWY" });
    expect(issueAnswerMessage("en", book, one, { reply: "", refund: 500, closed: true })).toMatchObject({ t: "The shop says it's settled", b: "#8" });
    expect(issueAnswerMessage("en", book, one, { reply: "", refund: null, closed: true })).toMatchObject({ t: "The shop says it's settled", b: "#8" });
  });
});
