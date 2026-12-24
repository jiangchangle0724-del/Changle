import type { DramaNg, DramaNgEnd, DramaNgRow } from "../../protocol";
import { NG_CAP, NG_CHECK, NG_COUNT, NG_MOST, NG_OUT, NG_STOP, NG_WINDOW } from "../../dramaTimes";
import type { Api } from "../api";

/*
 * 戏精大赏 · 不 NG 挑战 (Dec 24). Steve sent an article about a party game, 「演技不 NG」: two to four teams of three to
 * five watch a clip, everybody takes a part, and they do it over again, the same words, the same faces; one slip and it's
 * from the top; the quickest team wins. 「这个可以套进去」. So it's a way to play 名场面, which has the originals already.
 *
 * The other teams are the judges. An NG takes more than half of them within a few seconds, so nobody can stop a team
 * alone; and a team is stopped three times at the most, so nobody can keep one there all night either: the take after
 * the third NG counts, however it goes. The clock never stops, not even while they run back to their places.
 *
 * This file has the teams and one team's go. The act around it (dealing, the original, the reveal) is drama.ts's.
 */

/** Two teams of two, at the very least. */
export const NG_MIN = 4;
const TEAMS_MOST = 4;

/** The most teams there are people for. */
export const mostTeams = (n: number) => Math.max(2, Math.min(TEAMS_MOST, Math.floor(n / 2)));
/** How many there are until the host says otherwise: about four in each. */
const usualTeams = (n: number) => Math.max(2, Math.min(mostTeams(n), Math.round(n / 4)));

const smallest = (teams: string[][]) => teams.reduce((a, b) => (b.length < a.length ? b : a));
const biggest = (teams: string[][]) => teams.reduce((a, b) => (b.length > a.length ? b : a));

/**
 * The teams as they stand with whoever is at the table now: those who have left are gone, whoever has come since is in
 * the smallest, and no team is two more than another. `want`: how many teams (none said: as many as there were).
 */
export function teamsNow(had: string[][], ids: string[], want?: number): string[][] {
  const n = Math.min(want ?? (had.length || usualTeams(ids.length)), mostTeams(ids.length));
  const teams = Array.from({ length: n }, (_, i) => (had[i] ?? []).filter((p) => ids.includes(p)));
  const placed = new Set(teams.flat());
  for (const p of ids) if (!placed.has(p)) smallest(teams).push(p);
  while (biggest(teams).length - smallest(teams).length > 1) smallest(teams).push(biggest(teams).pop()!);
  return teams;
}

/** Everybody into teams, by lot. */
export function dealTeams(ids: string[], api: Api, want?: number): string[][] {
  return teamsNow([], api.shuffle(ids), want ?? usualTeams(ids.length));
}

/** Someone goes to another team (none said: the next one). If that would leave them uneven, somebody comes the other way. */
export function moveTo(teams: string[][], pid: string, to?: number): string[][] {
  const from = teams.findIndex((t) => t.includes(pid));
  const at = to ?? (from + 1) % teams.length;
  if (from < 0 || at === from || !teams[at]) return teams;
  const out = teams.map((t) => t.filter((p) => p !== pid));
  if (out[at].length + 1 - out[from].length > 1) out[from].push(out[at].shift()!);
  out[at].push(pid);
  return out;
}

/** Who plays what in a team, for `k` parts: whoever has been on least; anybody over sits this one out. */
export function castTeam(team: string[], k: number, acted: Record<string, number>, api: Api): string[] {
  const order = api.shuffle(team);
  order.sort((a, b) => (acted[a] ?? 0) - (acted[b] ?? 0));
  return api.shuffle(order.slice(0, k));
}

type Act = NonNullable<DramaNg["act"]>;
/** The act on now. `roles`: which of the scene's parts are on; `calls`: when each judge last called NG. */
export type Ng = Pick<Act, "casts" | "order" | "turn" | "ready" | "to" | "stage" | "at" | "from" | "done" | "take" | "oks" | "rows"> & { roles: number[]; whys: (number | null)[]; calls: Record<string, number> };

const FRESH = { stage: "wait" as const, from: 0, done: 0, take: 1, whys: [], calls: {}, oks: [] };

/** `first`: which team goes first (they take turns at it: whoever goes later has seen the others). */
export function newNg(casts: string[][], roles: number[], first: number, now: number): Ng {
  const n = casts.length;
  return { ...fresh(), casts, roles, order: casts.map((_, i) => (first + i) % n), turn: 0, ready: [], to: null, at: now, rows: [] };
}
const fresh = () => ({ ...FRESH, whys: [], calls: {}, oks: [] });

/** Whose go it is. */
export const teamOn = (ng: Ng) => ng.order[ng.turn];
/** The judges: everybody at the table who isn't in the team that's on. */
export const judgesOf = (teams: string[][], ng: Ng, api: Api) => api.ids().filter((p) => !(teams[teamOn(ng)] ?? []).includes(p));
/** How many of them it takes: more than half (a phone that has gone dark doesn't count). */
export const needOf = (judges: string[], api: Api) => Math.floor(judges.filter((p) => api.online(p)).length / 2) + 1;
const calling = (ng: Ng, judges: string[], now: number) => judges.filter((p) => ng.calls[p] && now - ng.calls[p] < NG_WINDOW);
/** A team that still has its go to come: it hasn't been on, and it has somebody left to act. */
const waits = (ng: Ng, k: number, api: Api) => !ng.rows.some((r) => r.team === k) && (ng.casts[k] ?? []).some((p) => !!p && api.has(p));

/**
 * The curtain's up (or up again, after the one phone was put away in the middle): the team whose go it is gets into place.
 * False: they've all been.
 */
export function ngBegin(ng: Ng, api: Api): boolean {
  while (ng.turn < ng.order.length && !waits(ng, teamOn(ng), api)) ng.turn += 1;
  Object.assign(ng, fresh(), { at: api.now });
  return ng.turn < ng.order.length;
}

/** 开拍！ */
export function ngRoll(ng: Ng, api: Api) {
  if (ng.stage !== "wait") return;
  Object.assign(ng, { stage: "count", at: api.now, from: api.now + NG_COUNT });
  api.timer("ng", ng.from);
}

/** A judge calls it. Enough of them, and the team is stopped. */
export function ngCall(ng: Ng, teams: string[][], pid: string, api: Api): boolean {
  const judges = judgesOf(teams, ng, api);
  if ((ng.stage !== "run" && ng.stage !== "check") || ng.whys.length >= NG_MOST || !judges.includes(pid)) return false;
  ng.calls[pid] = api.now;
  ng.oks = ng.oks.filter((p) => p !== pid);
  ngCount(ng, teams, api);
  return true;
}
/** Whether those who have called it are enough (one of the others may have just left). */
export function ngCount(ng: Ng, teams: string[][], api: Api) {
  const judges = judgesOf(teams, ng, api);
  if ((ng.stage !== "run" && ng.stage !== "check") || calling(ng, judges, api.now).length < needOf(judges, api)) return;
  Object.assign(ng, { stage: "ng", at: api.now, done: 0, whys: [...ng.whys, null], calls: {}, oks: [] });
  api.timer("ng", api.now + NG_STOP);
  api.timer("cap", ng.from + NG_CAP);
}

/** What it was for: the first judge to say. */
export function ngWhy(ng: Ng, teams: string[][], pid: string, k: number, api: Api): boolean {
  const last = ng.whys.length - 1;
  if (last < 0 || ng.whys[last] !== null || (ng.stage !== "ng" && ng.stage !== "run") || !judgesOf(teams, ng, api).includes(pid)) return false;
  ng.whys = [...ng.whys.slice(0, last), k];
  return true;
}

/** 演完了: the time counts from now, if nobody has anything to say about it. */
export function ngDone(ng: Ng, teams: string[][], api: Api) {
  if (ng.stage !== "run") return;
  ng.done = api.now;
  api.clear("cap");
  // (no NGs left to give, or nobody to give one: that's that)
  if (ng.whys.length >= NG_MOST || !judgesOf(teams, ng, api).some((p) => api.online(p))) return ngRow(ng, false, api);
  Object.assign(ng, { stage: "check", at: api.now, calls: {}, oks: [] });
  api.timer("ng", api.now + NG_CHECK);
}
/** 没毛病，过！ More than half of them say so, and nobody waits for the rest. */
export function ngOk(ng: Ng, teams: string[][], pid: string, api: Api): boolean {
  const judges = judgesOf(teams, ng, api);
  if (ng.stage !== "check" || !judges.includes(pid) || ng.oks.includes(pid)) return false;
  ng.oks = [...ng.oks, pid];
  delete ng.calls[pid];
  if (ng.oks.length >= needOf(judges, api)) ngRow(ng, false, api);
  return true;
}

/** Their go is over: up on the board it goes. `out`: they didn't get to the end. */
export function ngRow(ng: Ng, out: boolean, api: Api) {
  if (ng.stage === "out") return;
  ng.rows = [...ng.rows, { team: teamOn(ng), ms: out ? NG_CAP : Math.max(0, ng.done - ng.from), takes: ng.take, ...(out ? { out: true } : {}), whys: ng.whys }];
  Object.assign(ng, { stage: "out", at: api.now, calls: {}, oks: [] });
  api.clear("cap");
  api.timer("ng", api.now + NG_OUT);
}

/** The next team's go. False: that was the last. */
export function ngNext(ng: Ng, api: Api): boolean {
  ng.turn += 1;
  return ngBegin(ng, api);
}

/** The game's timer `ng`. Gives back `over` when the last team's time has been on the board. */
export function ngTimer(ng: Ng, api: Api): "over" | "next" | null {
  if (ng.stage === "count") {
    Object.assign(ng, { stage: "run", at: ng.from });
    api.timer("cap", ng.from + NG_CAP);
  } else if (ng.stage === "ng") Object.assign(ng, { stage: "run", at: api.now, take: ng.take + 1, calls: {} });
  else if (ng.stage === "check") ngRow(ng, false, api);
  else if (ng.stage === "out") return ngNext(ng, api) ? "next" : "over";
  return null;
}

/**
 * How it ended: the quickest win; the slowest pay, or all of those who never got to the end. (One team left at the table
 * has nobody to lose to.)
 */
export function ngEnd(ng: Ng, teams: string[][]): { end: DramaNgEnd; won: DramaNgRow[]; lost: DramaNgRow[]; made: DramaNgRow[] } {
  const rows = [...ng.rows].sort((a, b) => Number(!!a.out) - Number(!!b.out) || a.ms - b.ms);
  const made = rows.filter((r) => !r.out);
  const won = made.filter((r) => r.ms === made[0].ms);
  const last = made[made.length - 1];
  const lost = made.length < rows.length ? rows.filter((r) => r.out) : last && last.ms > made[0].ms ? made.filter((r) => r.ms === last.ms) : [];
  return { end: { rows, teams: teams.map((t) => [...t]), win: won[0]?.team ?? null, to: ng.to }, won, lost, made };
}

/** What the screens get of it. */
export function ngView(ng: Ng, teams: string[][], parts: Act["parts"], api: Api): Act {
  const judges = judgesOf(teams, ng, api);
  const { casts, order, turn, ready, to, stage, at, from, done, take, oks, rows } = ng;
  return { casts, order, turn, ready, to, stage, at, from, done, take, oks, rows, parts, judges, need: needOf(judges, api), ngs: ng.whys.length, why: ng.whys[ng.whys.length - 1] ?? null, calls: calling(ng, judges, api.now).map((pid) => ({ pid, at: ng.calls[pid] })) };
}
