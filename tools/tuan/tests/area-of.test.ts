// Which area a pickup point is in, by what its merchant calls it (src/engine/area-of.ts, T138). Made-up places on real streets.
import { describe, expect, it } from "vitest";
import { areaOf } from "../src/engine/area-of";
import { isArea } from "../src/engine/areas";

describe("areaOf", () => {
  it.each([
    ["本拿比 Metrotown", "burnaby"],
    ["Metrotown 天车站", "burnaby"],
    ["铁道镇附近", "burnaby"],
    ["麗晶廣場門口", "burnaby"],
    ["列治文", "richmond"],
    ["列治文市中心", "richmond"],
    ["Aberdeen Centre 一楼", "richmond"],
    ["时代坊", "richmond"],
    ["温哥华西区", "vancouver-west"],
    ["溫哥華東區", "vancouver-east"],
    ["温哥华 · Oakridge", "vancouver-west"],
    ["UBC 大学区", "vancouver-west"],
    ["东温 Joyce", "vancouver-east"],
    ["北温 Lonsdale", "north-shore"],
    ["西温", "north-shore"],
    ["温西", "vancouver-west"],
    ["高贵林", "tri-cities"],
    ["Port Moody", "tri-cities"],
    ["满地宝", "tri-cities"],
    ["素里 Guildford", "surrey-delta"],
    ["White Rock", "surrey-delta"],
    ["兰里 · 农场门口", "langley"],
    ["新西敏", "new-westminster"],
    ["New West Station", "new-westminster"],
    ["Downtown", "downtown"],
    ["Yaletown", "downtown"],
  ])("%s: %s", (place, area) => {
    expect(areaOf(place)).toBe(area);
    expect(isArea(area)).toBe(true);
  });

  it("a postal code says best, whatever stands before it", () => {
    expect(areaOf("Kingsway 近 Boundary, V5R 2J1")).toBe("vancouver-east");
    expect(areaOf("4700 Kingsway, V5H 4M1")).toBe("burnaby");
    expect(areaOf("6551 No. 3 Rd, Richmond, BC V6Y 2B6")).toBe("richmond");
    expect(areaOf("100 Example St, Vancouver, BC V6B 1A1")).toBe("downtown");
    expect(areaOf("100 Example Ave, Vancouver, BC v6k 1a1")).toBe("vancouver-west");
    expect(areaOf("100 Example Rd, V3S 1A1")).toBe("surrey-delta");
    expect(areaOf("100 Example Rd, V2Y 1A1")).toBe("langley");
    expect(areaOf("100 Example Rd, V7L 1A1")).toBe("north-shore");
  });

  it.each(["", "温哥华", "Vancouver", "下单后发地址", "Kingsway 路口", "某某超市门口", "阿伯茨福德", "Maple Ridge", "V9A 1A1", "5 分钟到车站"])("%j says no area we have, or not which side", (place) => {
    expect(areaOf(place)).toBeUndefined();
  });
});
