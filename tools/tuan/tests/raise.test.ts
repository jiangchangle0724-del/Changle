// 一起涨价或降价 (T194, src/engine/raise.ts). Every price is made up.
import { describe, expect, it } from "vitest";
import { percentIn, raised } from "../src/engine/raise";

const all = (percent: number, prices: number[]) => prices.map((price) => raised(price * 100, percent) / 100);

describe("so many percent up or down", () => {
  it("whole and half dollars stay so, quarters under fifteen, dimes under five", () => {
    expect(all(5, [22, 18, 16, 38, 45.5])).toEqual([23, 19, 17, 40, 48]);
    expect(all(5, [9, 12, 7.5, 12.25])).toEqual([9.5, 12.5, 8, 12.75]);
    expect(all(5, [4, 2, 3.5])).toEqual([4.2, 2.1, 3.7]);
    expect(all(10, [68, 120, 250])).toEqual([75, 132, 275]);
    expect(all(-10, [22, 18, 9, 4, 120])).toEqual([20, 16, 8, 3.6, 108]);
  });
  it("what ends in a nine still does", () => {
    expect(all(5, [8.99, 12.99, 18.99, 24.95, 6.49])).toEqual([9.49, 13.49, 19.99, 25.95, 6.99]);
    expect(all(-10, [8.99, 12.99, 89.99])).toEqual([7.99, 11.49, 80.99]);
  });
  it("little on little is still something, in smaller steps; less than a nickel is nothing", () => {
    expect(all(1, [22, 8.99, 30])).toEqual([22.2, 9.09, 30.5]);
    expect(all(5, [0.5, 12.35])).toEqual([0.55, 12.95]);
    expect(all(1, [1, 0.5, 0])).toEqual([1, 0.5, 0]);
    expect(raised(10, -90)).toBe(10);
    expect(raised(999_900, 50)).toBe(1_000_000);
  });
});

it("a percentage as it's typed", () => {
  expect(["5", "+5", "-10%", "−7.5", "７％", " 12 % "].map(percentIn)).toEqual([5, 5, -10, -7.5, 7, 12]);
  expect(["", "0", "abc", "95", "100", "5.25", "--5"].map(percentIn)).toEqual([null, null, null, null, null, null, null]);
});
