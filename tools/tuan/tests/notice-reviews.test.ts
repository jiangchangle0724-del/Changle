import { describe, expect, it } from "vitest";
import { REVIEWS_NOTICE_MAX, reviewsNotice, SUBJECT_MAX, TEXT_MAX } from "../src/engine/notice";

const review = (n: number, more: Partial<{ stars: number; words: string; goods: string; name: string; of: "booking" | "custom" }> = {}) => ({ stars: 5, name: `王*${n}`, words: "很好", goods: "五常大米 10kg", ...more });

describe("the notice of a shop's new reviews", () => {
  it("writes each out in both languages, its stars as five, words cut short", () => {
    const { subject, text } = reviewsNotice("小满手工皂", [review(1, { stars: 3, words: "x".repeat(200), goods: "" })], 1);
    expect(subject).toBe("温村好物 新评价 1 条 · 1 new review · 小满手工皂");
    expect(text).toContain("★★★☆☆ 王*1：" + "x".repeat(79) + "…");
    expect(text).toContain("★★★☆☆ 王*1: " + "x".repeat(79) + "…");
  });

  it(`lists ${REVIEWS_NOTICE_MAX} and counts the rest, inside the door's limits`, () => {
    const many = Array.from({ length: 9 }, (_, n) => review(n, { words: "好".repeat(300) }));
    const { subject, text } = reviewsNotice("小".repeat(200), many, 9);
    expect(text).toContain("还有 4 条没列出来。");
    expect(text).toContain("4 more not listed here.");
    expect(subject.length).toBeLessThanOrEqual(SUBJECT_MAX);
    expect(text.length).toBeLessThanOrEqual(TEXT_MAX);
  });

  it("says what a visit was for, and that somebody at a table left no name (T100)", () => {
    const { text } = reviewsNotice("八号台球", [review(1, { name: "", of: "booking", goods: "中式八球" }), review(2, { of: "custom", goods: "定制蛋糕" })], 2);
    expect(text).toContain("★★★★★ 现场的客人：很好（来过：中式八球）");
    expect(text).toContain("★★★★★ A guest: 很好 (came for: 中式八球)");
    expect(text).toContain("★★★★★ 王*2：很好（定做的：定制蛋糕）");
    expect(text).toContain("★★★★★ 王*2: 很好 (made to order: 定制蛋糕)");
  });
});
