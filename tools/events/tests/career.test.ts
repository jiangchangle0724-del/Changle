// 求职就业 (src/career.ts): the ninth category. The rule that says an event is about work, the three
// newcomers' organizations read for it (their calendars of 2 December 2026, trimmed: tests/fixtures/orgs),
// the Eventbrite tickets that aren't for those who come, and the category as published.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import issofbc1 from "./fixtures/orgs/issofbc-2026-12-03-p1.json?raw";
import issofbc2 from "./fixtures/orgs/issofbc-2026-12-03-p2.json?raw";
import mosaic from "./fixtures/orgs/mosaic-2026-12-03-p1.json?raw";
import success from "./fixtures/orgs/success-2026-12-03-p1.json?raw";
import { isCareer, storedLabels, withCareer } from "../src/career";
import { CATEGORIES } from "../src/types";
import { CATEGORY_LABEL, SOURCE_ZH } from "../src/labels";
import { INSTRUCTIONS, readAnswer } from "../src/ai";
import { LIVE_KEY, publish } from "../src/publish";
import { ensureSchema } from "../src/schema";
import { eventbriteOpen, SOURCE_BY_ID } from "../src/sources";
import { storeEvents } from "../src/store";
import { fromVan } from "../src/time";
import { weeklyPicks } from "../src/weekly";
import type { NormalizedEvent, PublicEvent, Published } from "../src/types";

describe("an event about work", () => {
  it("is one by its name: job fairs, hiring events, résumés, interviews, job search, WorkBC", () => {
    for (const t of [
      "Drop-in Resume Clinic",
      "Résumé Clinic: Elevate Your Application!",
      "Job Search Clinic (English)",
      "Decoding Job Ads Workshop",
      "WorkBC Employment Services: Drop-in Clinic",
      "Employment Information Session",
      "Vancouver Career Fair and Training Expo Canada – December 9, 2026",
      "Hiring Event: Leaf Filter Company",
      "Canadian Job Search Strategies Workshop (In-person)",
      "PrepTalk Interview - Mock Interview Sessions [In-person Workshop]",
      "Ask a Career Counsellor: Resume & Cover Letter | WorkBC Vancouver Midtown",
      "Foreign Credential Recognition and Career Pathways to Healthcare (in English)",
      "Meet the Employer: Government of Canada Information Session",
      "Launch your career with Solid Start 360",
      "Understanding & Navigating Labour Market Workshop",
      "Business Networking Night",
      "新移民求职讲座",
      "简历工作坊",
    ])
      expect(isCareer(t), t).toBe(true);
  });

  it("is one by its source's label: a library's type, a newcomers' service's", () => {
    expect(isCareer("Information Session", ["Adults", "Career & Employment"])).toBe(true);
    expect(isCareer("Drop-in", ["Business & Employment"])).toBe(true);
    expect(isCareer("Women & Seniors Support Groups", ["Find Work"])).toBe(true);
    expect(isCareer("Information Session", ["Settlement"])).toBe(false);
  });

  it("isn't one for a word that only looks like it", () => {
    for (const t of [
      "An Interview with Margaret Atwood",
      "Interview with the Vampire (1994)",
      "The Book of Job",
      "Joni Mitchell: A Career Retrospective",
      "Classes resume in January",
      "Holiday Wreath Workshop",
      "Vancouver Canucks vs. Calgary Flames",
      "Tech Founders Networking Night",
      "English Conversation Circle",
    ])
      expect(isCareer(t), t).toBe(false);
  });

  it("is published in 求职就业 whatever the AI chose, unless it's made for children", () => {
    expect(withCareer("social", "Drop-in Resume Clinic")).toBe("career");
    expect(withCareer(null, "Job Search Clinic (English)")).toBe("career");
    expect(withCareer("arts", "Foreign Credential Recognition and Career Pathways to Healthcare")).toBe("career");
    expect(withCareer("family", "Kids' Career Day: What I Want to Be")).toBe("family");
    expect(withCareer("shows", "Comedy Night")).toBe("shows");
    expect(withCareer(null, "Board Games")).toBeNull();
    expect(storedLabels('["Career & Employment","Adults"]')).toEqual(["Career & Employment", "Adults"]);
    expect(storedLabels("not json")).toEqual([]);
    expect(storedLabels(null)).toEqual([]);
  });

  it("is a category of its own, in both languages; the AI isn't offered it, and one it chose alone is published with none", () => {
    expect(CATEGORIES).toContain("career");
    expect(CATEGORY_LABEL.career).toEqual(["求职就业", "Jobs & Careers"]);
    expect(INSTRUCTIONS).not.toContain("career");
    expect(INSTRUCTIONS).toContain("比如报税、求职、电脑辅导、入籍考试辅导、健康讲座");
    expect(INSTRUCTIONS).toContain("只限永久居民");
    // what it chose on 3 December
    expect(withCareer("career", "Citizenship Preparation Workshop (In Person)", ["Other Events", "Workshops"], "ai")).toBeNull();
    expect(withCareer("career", "BC Cancer Screening & Prevention Workshop – Tigrinya", ["Workshops"], "ai")).toBeNull();
    expect(withCareer("career", "Video Game Basics with Unreal Engine", ["Classes & Workshops", "Computer & Technology Training", "Digital Creation"], "ai")).toBeNull();
    // and an answer that picks it anyway is read as no category
    const [w] = readAnswer('[{"t":"入籍考试备考工作坊","s":"为准备入籍考试的永久居民开设的免费备考工作坊。","c":"career"}]', 1);
    expect(w).toMatchObject({ titleZh: "入籍考试备考工作坊", category: null });
    // the rule's stays, whoever chose it
    expect(withCareer("career", "Decoding Job Ads Workshop", ["Workshops"], "ai")).toBe("career");
    expect(withCareer("career", "Information Session", ["Career & Employment"], "rule")).toBe("career");
  });
});

describe("the newcomers' organizations' own calendars (The Events Calendar)", () => {
  const w = { runId: "2026-12-03", fromMs: fromVan("2026-12-03"), toMs: fromVan("2026-12-17") };
  const read = async (id: string, raw: string, part = 0) => SOURCE_BY_ID[id].parse(raw, part, w);

  it("asks each for the fortnight by date, 50 a page", () => {
    expect(SOURCE_BY_ID.mosaic.request(0, {} as Env, w)).toBe("https://www.mosaicbc.org/wp-json/tribe/events/v1/events?per_page=50&start_date=2026-12-03&end_date=2026-12-16&page=1");
    expect(SOURCE_BY_ID.issofbc.request(1, {} as Env, w)).toBe("https://issbc.org/wp-json/tribe/events/v1/events?per_page=50&start_date=2026-12-03&end_date=2026-12-16&page=2");
    expect(SOURCE_BY_ID.success.request(0, {} as Env, w)).toBe("https://successbc.ca/wp-json/tribe/events/v1/events?per_page=50&start_date=2026-12-03&end_date=2026-12-16&page=1");
    expect(SOURCE_ZH["S.U.C.C.E.S.S."]).toBe("中侨互助会");
  });

  it("MOSAIC: what's in person, each for newcomers; its job workshop 求职就业, the rest left to the AI", async () => {
    const { events, more } = await read("mosaic", mosaic);
    expect(more).toBe(false);
    // not its Zoom conversation circles, not its online job-search workshop
    expect(events.map((e) => e.title)).toEqual([
      "BC Cancer Screening & Prevention Workshop – Tigrinya",
      "BC Cancer Screening & Prevention Workshop – Hindi",
      "Join Inclusivity and Friendship: Vancouver LGBTQ Community at I Belong Peer Café",
      "Circle of CARES — A Welcoming Space for Seniors to Connect",
      "Decoding Job Ads Workshop",
      "Citizenship Preparation Workshop (In Person)",
      "Citizenship Preparation Workshop (In Person)",
    ]);
    for (const e of events) expect(e.tags).toContain("newcomers");
    expect(events.find((e) => e.title === "Decoding Job Ads Workshop")).toMatchObject({ category: "career", start: "2026-12-14T14:00:00-07:00", place: { name: "MOSAIC – Boundary", city: "Vancouver" } });
    expect(events.filter((e) => e.category === "career")).toHaveLength(1);
  });

  it("ISSofBC: in person only, two pages; not its webinars, nor the 1:00 am it gives a programme's intake, nor what has no place", async () => {
    const one = await read("issofbc", issofbc1);
    const two = await read("issofbc", issofbc2, 1);
    expect([one.more, two.more]).toEqual([true, false]);
    const titles = [...one.events, ...two.events].map((e) => e.title);
    expect(titles).toEqual([
      "English Conversation Circle – New Westminster Public Library – In-person",
      "Taxation System in Canada_English and Arabic",
      "English Conversation Circle – New Westminster Public Library – In-person",
      "English Conversation Circle – New Westminster Public Library – In-person",
      "English Conversation Circle – New Westminster Public Library – In-person",
    ]);
    const raw = [...JSON.parse(issofbc1).events, ...JSON.parse(issofbc2).events] as { title: string; is_virtual?: boolean }[];
    expect(raw.some((e) => /Solid Start 360/.test(e.title))).toBe(true);
    expect(raw.some((e) => e.is_virtual)).toBe(true);
    expect(titles.some((t) => /online|on line|webinar|solid start/i.test(t))).toBe(false);
  });

  it("SUCCESS: its one in person, a job search clinic at a library", async () => {
    const { events } = await read("success", success);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ title: "Job Search Clinic (English)", category: "career", isFree: true, place: { city: "Richmond" } });
    expect(events[0].tags).toEqual(["newcomers"]);
  });
});

describe("Eventbrite: only what's for those who come", () => {
  const at = { name: "Pan Pacific Vancouver", address: "999 Canada Place", city: "Vancouver", postalCode: "V6C 3B5" };
  const ev = (title: string): NormalizedEvent => ({ source: "eventbrite", sourceEventId: title, url: "https://www.eventbrite.ca/e/1", title, start: "2026-12-09T11:00:00-07:00", status: "scheduled", place: at });
  it("not the tickets for employers', exhibitors' and sponsors' tables", () => {
    const kept = eventbriteOpen([
      ev("Vancouver Career Fair and Training Expo Canada – December 9, 2026"),
      ev("Newcomer Fair Canada – Vancouver, December 9, 2026"),
      ev("Employer Registration Recruit bilingual talent at the Emploi CB Job Fair"),
      ev("Trades Expo'26 - Exhibitor and Sponsor Registration"),
      ev("HealthX - Vancouver (Emergency Medicine) - Employer Ticket - 7/12"),
      ev("Sponsor the BW Business Exhibit, Professional Convention & Career Fair"),
    ]).map((e) => e.title);
    expect(kept).toEqual(["Vancouver Career Fair and Training Expo Canada – December 9, 2026", "Newcomer Fair Canada – Vancouver, December 9, 2026"]);
  });
});

describe("published in 求职就业", () => {
  const RUN = "2026-12-03";
  beforeEach(async () => {
    await env.CACHE.delete(LIVE_KEY);
    await ensureSchema(env.DB);
    for (const t of ["events", "venues", "fetch_log", "runs"]) await env.DB.prepare(`DELETE FROM ${t}`).run();
  });
  const ev = (n: number, title: string, more: Partial<NormalizedEvent> = {}): NormalizedEvent => ({
    source: "vpl",
    sourceEventId: `e${n}`,
    url: `https://vpl.example/${n}`,
    title,
    start: `2026-12-0${4 + n}T10:00:00-07:00`,
    allDay: false,
    status: "scheduled",
    place: { name: "Central Library", address: "350 West Georgia St", city: "Vancouver" },
    online: false,
    ...more,
  });

  it("by its name or its labels, over the AI's choice; what's made for children stays with them", async () => {
    await storeEvents(env.DB, RUN, [
      ev(1, "Drop-in Resume Clinic"),
      ev(2, "Information Session", { sourceCategories: ["Career & Employment"] }),
      ev(3, "Career Day Storytime", { category: "family" }),
      ev(4, "Board Games Night"),
      ev(5, "Citizenship Preparation Workshop (In Person)", { sourceCategories: ["Other Events", "Workshops"] }),
    ]);
    // what the AI chose before there was a 求职就业, and the 求职就业 it chose alone on its first morning
    await env.DB.prepare("UPDATE events SET category = 'social', category_by = 'ai' WHERE title IN ('Drop-in Resume Clinic', 'Board Games Night')").run();
    await env.DB.prepare("UPDATE events SET category = 'career', category_by = 'ai' WHERE title = 'Citizenship Preparation Workshop (In Person)'").run();
    await publish(env, RUN);
    const pub = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    const kind = Object.fromEntries(pub.events.map((e) => [e.title, e.category]));
    expect(kind).toEqual({ "Drop-in Resume Clinic": "career", "Information Session": "career", "Career Day Storytime": "family", "Board Games Night": "social", "Citizenship Preparation Workshop (In Person)": null });
  });
});

describe("the weekend's picture", () => {
  it("never picks a job fair or a résumé clinic, even one Steve marked: they're for the list", () => {
    const ev = (id: string, title: string, category: PublicEvent["category"], featured = false): PublicEvent => ({
      id, title, titleZh: null, summaryZh: null, summaryEn: null, start: "2026-12-05T11:00:00-07:00", end: null, allDay: false, timeTBD: false,
      status: "scheduled", venue: `Hall ${id}`, address: null, area: "vancouver", areaCheck: false, category, tags: [], priceMin: null, isFree: true,
      lang: "en", url: "https://example.com/e", imageUrl: `https://img.example/${id}.jpg`, sourceName: "Eventbrite", featured, updatedAt: "2026-12-03T13:01:00Z",
    });
    const events = [ev("eb:fair", "Vancouver Career Fair and Training Expo Canada", "career", true), ev("eb:market", "Christmas Market", "festivals")];
    const pub: Published = { runId: "2026-12-03", generatedAt: "2026-12-03T13:01:36Z", from: "2026-12-03", to: "2026-12-16", count: events.length, events };
    const { picks, more } = weeklyPicks(pub, Date.parse("2026-12-03T05:00:00Z"), "zh");
    const ids = [...picks, ...more].map((p) => p.t);
    expect(ids).toContain("Christmas Market");
    expect(ids).not.toContain("Vancouver Career Fair and Training Expo Canada");
  });
});
