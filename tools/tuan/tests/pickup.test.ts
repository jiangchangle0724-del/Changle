// 怎么去、加到日历 (T110; src/engine/place.ts, ics.ts): what a ticket to be picked up offers.
import { describe, expect, it } from "vitest";
import { pickupIcs } from "../src/engine/ics";
import { isAddress, mapUrl } from "../src/engine/place";

const unfolded = (file: string): string[] => file.replace(/\r\n /g, "").split("\r\n");
const now = Date.UTC(2026, 11, 22, 20, 0);

describe("怎么去", () => {
  it("knows a street address from a word about where it is", () => {
    for (const address of ["8 Example Rd, Richmond", "123 Example St\nBurnaby", "#120-4400 Example Way, Richmond（后门）", "1055 W Example St", "123 E 8th Ave, Vancouver", "4567 W 10th", "2345 41st Ave", "15850 26 Ave, Surrey", "8888 No. 3 Rd, Richmond", "列治文 8888 Example Crescent 一楼", "V5H 4N2"]) expect(isAddress(address), address).toBe(true);
    for (const word of ["", "下单后发具体门牌", "铁道镇附近", "3 号楼楼下", "周五 5 pm 以后", "Metrotown 一楼", "买满 $5 off", "5 minutes from the SkyTrain", "3 blocks from Metrotown", "24 hours", "Fort Langley 往南开车 5 分钟"]) expect(isAddress(word), word).toBe(false);
  });

  it("opens the map with the whole of it, its lines in one", () => {
    expect(mapUrl("123 Example St\nBurnaby")).toBe("https://www.google.com/maps/search/?api=1&query=123%20Example%20St%2C%20Burnaby");
  });
});

describe("加到日历", () => {
  const event = { slug: "cloud", shop: "云朵烘焙", how: "pickup", place: "123 Example St, Burnaby", url: "https://changle.ca/tuan/me" } as const;

  it("an order's booked time: where, and an alert an hour before; nobody's name", () => {
    const at = Date.UTC(2026, 11, 26, 1, 0);
    const file = unfolded(pickupIcs({ ...event, when: { at, end: at + 30 * 60_000 } }, "zh", now));
    expect(file).toEqual(expect.arrayContaining([`UID:pickup-cloud-${at}-${at + 30 * 60_000}@changle.ca`, "DTSTART:20261226T010000Z", "DTEND:20261226T013000Z", "SUMMARY:取货 · 云朵烘焙", "LOCATION:123 Example St\\, Burnaby", "TRIGGER:-PT60M"]));
  });

  it("something made for a day: all of that day, the last of a year too, with an alert that morning", () => {
    const file = unfolded(pickupIcs({ ...event, when: { day: "2026-12-31" } }, "en", now));
    expect(file).toEqual(expect.arrayContaining(["DTSTART;VALUE=DATE:20261231", "DTEND;VALUE=DATE:20270101", "SUMMARY:Pick up · 云朵烘焙", "TRIGGER:PT540M"]));
  });

  it("one that's brought says so, and not where the shop is", () => {
    const file = unfolded(pickupIcs({ ...event, how: "delivery", when: { day: "2026-12-31" } }, "zh", now));
    expect(file).toContain("SUMMARY:收货 · 云朵烘焙");
    expect(file.some((line) => line.startsWith("LOCATION"))).toBe(false);
  });
});
