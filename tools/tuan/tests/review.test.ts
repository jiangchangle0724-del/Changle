import { describe, expect, it } from "vitest";
import { readReview, REVIEW_PHOTOS_MAX, REVIEW_WORDS_MAX, reviewGoods, reviewPhotosIn, reviewShut, shortName, STARS_FROM, starsOf } from "../src/engine/review";

describe("what buyers say", () => {
  it("takes whole stars from one to five, and words cleaned and cut", () => {
    expect(readReview({ stars: 5, words: "  米很香  " })).toEqual({ ok: true, review: { stars: 5, words: "米很香", photos: [] } });
    expect(readReview({ stars: 1 })).toEqual({ ok: true, review: { stars: 1, words: "", photos: [] } });
    expect(readReview({ stars: 3, words: "好".repeat(REVIEW_WORDS_MAX + 50) }).ok && (readReview({ stars: 3, words: "好".repeat(REVIEW_WORDS_MAX + 50) }) as { review: { words: string } }).review.words.length).toBe(REVIEW_WORDS_MAX);
    for (const stars of [0, 6, 3.5, "5", null, undefined]) expect(readReview({ stars, words: "x" })).toEqual({ ok: false, error: "bad" });
    expect(readReview("5 stars")).toEqual({ ok: false, error: "bad" });
    expect(readReview([5])).toEqual({ ok: false, error: "bad" });
  });

  it("takes up to three pictures (评价带照片), by their names, each once, in order; reads them back as kept", () => {
    const [a, b, c, d] = ["a", "b", "c", "d"].map((x) => x.repeat(32));
    expect(readReview({ stars: 5, photos: [b, a, b] })).toEqual({ ok: true, review: { stars: 5, words: "", photos: [b, a] } });
    for (const photos of [[a, b, c, d], ["nope"], [a.toUpperCase()], "a", [1]]) expect(readReview({ stars: 5, photos })).toEqual({ ok: false, error: "bad" });
    expect(reviewPhotosIn(JSON.stringify([a, "nope", b]))).toEqual([a, b]);
    expect(reviewPhotosIn("not json")).toEqual([]);
    expect(reviewPhotosIn(JSON.stringify([a, b, c, d]))).toEqual([a, b, c]);
    expect(REVIEW_PHOTOS_MAX).toBe(3);
  });

  it("lets an order be reviewed once it's in its buyer's hands, never once cancelled", () => {
    expect(reviewShut({ status: "new", pickedAt: null })).toBe("notyet");
    expect(reviewShut({ status: "confirmed", pickedAt: 1 })).toBe(null);
    expect(reviewShut({ status: "cancelled", pickedAt: 1 })).toBe("cancelled");
  });

  it("keeps a buyer's name short: its first and last characters around a star", () => {
    expect(["王小美", "王美", "王", "Amy Lee", "  李先生  ", ""].map(shortName)).toEqual(["王*美", "王*", "王*", "A*e", "李*生", "*"]);
  });

  it("says what the order held: its first three goods, … for more", () => {
    expect(reviewGoods([{ name: "五常大米 10kg" }])).toBe("五常大米 10kg");
    expect(reviewGoods(["a", "b", "c"].map((name) => ({ name })))).toBe("a、b、c");
    expect(reviewGoods(["a", "b", "c", "d"].map((name) => ({ name })))).toBe("a、b、c…");
  });

  it(`adds up the stars to a tenth from ${STARS_FROM} reviews`, () => {
    expect(starsOf(STARS_FROM - 1, 10)).toBe(null);
    expect(starsOf(3, 12)).toBe(4);
    expect(starsOf(3, 14)).toBe(4.7);
    expect(starsOf(0, 0)).toBe(null);
  });
});
