import { describe, expect, it } from "vitest";
import { readWhen } from "../../src/parsers/when";

const TODAY = "2026-12-23";
const day = (start: string, end: string | null = null) => ({ start, end, allDay: true });
const at = (start: string, end: string | null = null) => ({ start, end, allDay: false });

describe("when an event is, from a list's own words", () => {
  it.each([
    // the libraries' and cities' lists, as they write them
    ["Wednesday, December 23, 9:00 am to 12:00 pm", at("2026-12-23T09:00", "2026-12-23T12:00")],
    ["TODAY, 3:30 pm to 5:00 pm", at("2026-12-23T15:30", "2026-12-23T17:00")],
    ["Tomorrow, 10:00 am to 10:30 am", at("2026-12-24T10:00", "2026-12-24T10:30")],
    ["Wed, Dec 23rd 9:00 am to 8:00 pm", at("2026-12-23T09:00", "2026-12-23T20:00")],
    ["Mon, January 11 11:50 am - 12:50 pm", at("2027-01-11T11:50", "2027-01-11T12:50")],
    ["Dec 25", day("2026-12-25")],
    // a day in figures and its hours in words; over several days there are no hours
    ["2026-12-31 5:00 PM - 8:00 PM", at("2026-12-31T17:00", "2026-12-31T20:00")],
    ["2026-11-27T17:30:00-07:00 2027-02-08T07:30:00-07:00", day("2026-11-27", "2027-02-08")],
    ["2026-12-31T21:00:00-07:00 2027-01-01T02:00:00-07:00", at("2026-12-31T21:00", "2027-01-01T02:00")],
    // stages, galleries, malls
    ["Sat Jan 16 / 2027 / 7:30pm", at("2027-01-16T19:30")],
    ["January 10, 2027 | 5:00 PM - 6:30 PM", at("2027-01-10T17:00", "2027-01-10T18:30")],
    ["Saturday, March 6, 2027 | 7:00pm", at("2027-03-06T19:00")],
    ["Wed, Jan 13 • 11:30 a.m. - 1:30 p.m.", at("2027-01-13T11:30", "2027-01-13T13:30")],
    ["Sun Dec 27, 2026 | 11 AM–4 PM", at("2026-12-27T11:00", "2026-12-27T16:00")],
    ["Sunday 17 January 2027 6:30pm", at("2027-01-17T18:30")],
    ["23 December 2026", day("2026-12-23")],
    ["December 19, 2026 - December 24, 2026", day("2026-12-19", "2026-12-24")],
    ["Tue Dec 22, 2026–Fri Jan 1, 2027", day("2026-12-22", "2027-01-01")],
    ["2 Shows, January 7 - 8, 2027", day("2027-01-07", "2027-01-08")],
    ["NOV 26 - DEC 28", day("2026-11-26", "2026-12-28")],
    ["October 21, 2026-January 10, 2027 42 folds emerges", day("2026-10-21", "2027-01-10")],
    ["Sep 12 – Jan 17", day("2026-09-12", "2027-01-17")],
    ["Now playing to January 3, 2027", day("2026-12-23", "2027-01-03")],
    ["On now until Sunday, January 3", day("2026-12-23", "2027-01-03")],
    // shows one after another aren't one long one, nor two evenings a run of days; one night may end past midnight
    ["Thursday, December 31 at 7:00 pm, 9:00 pm and 11:00 pm", at("2026-12-31T19:00")],
    ["Saturday, December 26 at 1:00 pm and 3:00 pm", at("2026-12-26T13:00")],
    ["Thursday, February 18 & 25, 2027 at 7:00 pm", at("2027-02-18T19:00")],
    ["January 2 & 3", day("2027-01-02", "2027-01-03")],
    ["December 24 - 25, 2026 8:00PM - 12:00AM", at("2026-12-24T20:00", "2026-12-25T00:00")],
    // the half of the day said once
    ["Jan 9, 7 - 9pm", at("2027-01-09T19:00", "2027-01-09T21:00")],
    ["Jan 9, 11 to 1 p.m.", at("2027-01-09T11:00", "2027-01-09T13:00")],
    ["Jan 9, 7:30 – 9:30 pm", at("2027-01-09T19:30", "2027-01-09T21:30")],
    ["Doors 7pm, Friday January 8", at("2027-01-08T19:00")],
    ["Dec 31 noon to midnight", at("2026-12-31T12:00", "2027-01-01T00:00")],
    ["Dec 31, 2026 21:30", at("2026-12-31T21:30")],
    // past midnight
    ["Fri, Jan 8, 10:00 PM - 2:00 AM", at("2027-01-08T22:00", "2027-01-09T02:00")],
    ["December 26, 2026, 10:30 PM – December 27, 2026, 2:00 AM", at("2026-12-26T22:30", "2026-12-27T02:00")],
    // machine dates
    ["2027-01-02T10:00:00-07:00 2027-01-02T12:00:00-07:00", at("2027-01-02T10:00", "2027-01-02T12:00")],
    ["2027-01-02", day("2027-01-02")],
  ])("%s", (words, when) => expect(readWhen(words, TODAY)).toEqual(when));

  it("a date just past is this year's; one long past is next year's", () => {
    expect(readWhen("Nov 20", TODAY)?.start).toBe("2026-11-20");
    expect(readWhen("June 5", TODAY)?.start).toBe("2027-06-05");
  });

  it("no day named, or one there isn't: nothing, never a guess", () => {
    expect(readWhen("Coming soon", TODAY)).toBeNull();
    expect(readWhen("Every Tuesday, 7pm", TODAY)).toBeNull();
    expect(readWhen("February 30", TODAY)).toBeNull();
    expect(readWhen("May the 4th", TODAY)).toBeNull();
    expect(readWhen("Marathon 26", TODAY)?.start).toBeUndefined();
  });
});
