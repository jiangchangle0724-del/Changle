// What a gathering is made of. Shared by the rules, the room, the server and the phone pages.
import type { Spot } from "./spot";

export type Lang = "zh" | "en";

/** A Vancouver calendar day: "2026-11-21". */
export type Day = string;
/**
 * A part of a day. By the period: dawn 凌晨 0:00–6:00, morning 早上 6:00–11:00, noon 中午
 * 11:00–14:00, afternoon 下午 14:00–18:00, eve 晚上 18:00–23:59. By the half day, as gatherings
 * made before 2026-11-14 were asked: am, pm, eve. "day" is the whole day.
 */
export type Part = "dawn" | "morning" | "noon" | "afternoon" | "am" | "pm" | "eve" | "day";
/** Asked by the period of the day (凌晨 to 晚上), or by the day. "half" (上午, 下午, 晚上) is how gatherings made before 2026-11-14 were asked. */
export type Grain = "periods" | "day" | "half";
/** One thing people answer: a day and a part, "2026-11-21:eve". */
export type SlotKey = string;
/** 2: free (有空). 1: will try to come (尽量来; until 2026-12-21 it was called 可以调, could move things). A slot not in someone's answers: not free. */
export type Answer = 1 | 2;
export type Answers = Record<SlotKey, Answer>;
/**
 * The part of a slot someone is free for, when it isn't all of it: [from, to], minutes from
 * midnight, from the first up to (not including) the second. Only gatherings asked by the period
 * have these. (A plain array: it travels between the server's parts, which don't keep tuples.)
 */
export type Times = Record<SlotKey, number[]>;
/**
 * The part of each period a call asks about (call.ts): [from, to], minutes from midnight. A period
 * that isn't here isn't asked about. Other gatherings have none of this: they ask about all of each.
 */
export type Hours = Partial<Record<Part, number[]>>;

export type Person = {
  id: string;
  name: string;
  /** the host marked them as someone the gathering can't happen without */
  must: boolean;
  /** the host filled this row in for someone (代填) */
  proxy: boolean;
  answers: Answers;
  /** the slots they're free for only part of, and which part (see Times) */
  times?: Times;
  /** of the start times the host is asking about (几点开始), the ones that suit them; minutes from midnight */
  starts?: number[];
  /** when they last saved, in milliseconds */
  at: number;
};

/**
 * The time that was set. Set to part of a period (a gathering asked by the period), also its
 * minutes: from, up to (not including) to. `from` without `to`: the whole period, starting then
 * (几点开始, set after asking everyone).
 */
export type Settled = { day: Day; part: Part; at: number; from?: number; to?: number };

/**
 * Who has a gathering's page open right now, as one phone is told it (that phone itself left out):
 * the rows of the phones that have one, in the order people joined; how many have none; and
 * whether a host's phone is among those. `at`: when the server worked it out, so a phone keeps the
 * newest it was told.
 */
export type Here = { at: number; ids: string[]; others: number; host: boolean };

/**
 * The ledger somebody who was there started for it in 两清 (算账, changle.ca/split), as everyone sees it:
 * which one it is, who put it on the ticket, who is in it, and when; `n`: in a gathering that is every week,
 * which of them it was for (so many weeks after the first; not there, the first). What opens it is told only
 * to the people in it (LedgerWay, src/room/protocol.ts).
 */
export type OnTicket = { id: string; by: string | null; people: string[]; at: number; n?: number };

/**
 * What is one time's own, in a gathering that is every week (weekly.ts): that it isn't on (这次不聚); who has said
 * that they come to that one, or don't, whatever they do otherwise; a place for that one alone.
 */
export type Once = { off?: boolean; who?: Record<string, boolean>; spot?: Spot };

/** Everything a phone is shown. Nothing here is secret: everyone sees everyone's answers. */
export type EventState = {
  code: string;
  title: string;
  days: Day[];
  grain: Grain;
  createdAt: number;
  /** the gathering and everything in it is deleted then */
  expiresAt: number;
  /** answer by then, or null for no deadline */
  deadline: number | null;
  /** who the host means to ask, by name (还差谁 goes by it); empty when the host wrote none */
  invited: string[];
  /** how many there will be, the host too (连你一共几个人); 0 when the host hasn't said. A list of names says it better, and goes before it */
  seats: number;
  /** 坐满就自动定: once everyone's in, a time all of them are free is set without the host */
  auto: boolean;
  /** fewer than this many able to come, and a slot isn't offered */
  minPeople: number;
  settled: Settled | null;
  /** the start times the host is asking about (几点开始), in order; empty when not asking */
  starts: number[];
  /** where it is (去哪儿), or the table in 随便 where that's being chosen; null until the host has said. In one that is every week, where it is as a rule (spotOnce) */
  spot: Spot | null;
  /** what was spent (算账), once someone has said; null until then */
  ledger: OnTicket | null;
  people: Person[];
  /** a call between places (跟外地的人视频): the cities everyone is in, by the world clock's ids; not there in a gathering where people meet */
  places?: string[];
  /** a call's hours, when everyone in those places is awake */
  hours?: Hours;
  /** it is every week at the time that was set, from that one on (每周都这个时间, weekly.ts) */
  weekly?: boolean;
  /** one that was every week and no longer is: it stopped at the one so many weeks after the first */
  weeks?: number;
  /** what some of them have of their own, by how many weeks after the first they are */
  once?: Record<number, Once>;
  /** goes up by one with every change */
  v: number;
};
