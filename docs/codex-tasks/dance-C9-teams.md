# Task card C9 · 一起跳: two teams (分两队比赛), the pure part

**For**: Codex　**Reviewed by**: Claude Code (the 一起跳 chat)　**Branch**: `codex/dance-c9-teams`

## What it's for

一起跳 (`games/party-server`) gets a team battle: the host splits the room into 红队 (Red) and 蓝队
(Blue), each dance ends with a winning team. This card is only the pure part: who is on which team,
and which team danced better. The room (`session.ts`), the phone and the TV are the 一起跳 chat's, on
another branch, written against the signatures below: keep them exactly.

## Read first

- `games/party-server/README.md`, the first 40 lines (what the room is).
- `games/party-server/tests/stars.test.ts` (how a test file here looks: `node:test`, `node:assert/strict`).

## Only these files (both new)

- `games/party-server/src/server/teams.ts`
- `games/party-server/tests/teams.test.ts`

No imports but the standard library in the test; `teams.ts` imports nothing.

## The contract (keep the names, the types and the doc comments)

```ts
// 分两队比赛 (red against blue): who is on which team, and which team danced better. Pure.

/** 0: 红队 (Red). 1: 蓝队 (Blue). */
export type Team = 0 | 1;
/** Player id → team. Someone not in it is on no team. */
export type Teams = Record<string, Team>;

/**
 * Deal everyone into two teams, as even as can be: the sizes differ by one at most, and when they
 * differ Red has the extra dancer. `order`: the players in the order they joined. Without `rand`:
 * the first to Red, the second to Blue, the third to Red, … With `rand` (0 ≤ rand() < 1): a fair
 * shuffle of the order first (Fisher–Yates, one rand() a swap), then the same deal.
 */
export function dealTeams(order: readonly string[], rand?: () => number): Teams;

/** Someone new: onto the smaller team (Red when they're level). Already on a team: as they were. */
export function joinTeam(teams: Teams, id: string): Teams;

/** Someone gone. */
export function leaveTeam(teams: Teams, id: string): Teams;

/** The host moves someone to the other team. On no team: nothing changes. */
export function swapTeam(teams: Teams, id: string): Teams;

/** [Red's size, Blue's size]. */
export function teamSizes(teams: Teams): [number, number];

/** One dancer's dance, as the team score needs it. */
export interface Danced {
  id: string;
  /** 0 to 100: what the screens show for them */
  score: number;
  /** 0 to 1: the share of the dance's beats they hit */
  hitRate: number;
  /** 0 to 1: the share of the dance's beats their phone sent (they were there for) */
  seenRate: number;
}

/** A dancer counts for their team when their phone sent at least this share of the dance's beats. */
export const TEAM_MIN_SEEN = 0.5;

export interface TeamScore {
  /** [Red, Blue], 0 to 100 with one decimal; null: nobody on that team counted */
  scores: [number | null, number | null];
  /** how many dancers counted, [Red, Blue] */
  counted: [number, number];
  /** null: a draw, or a team nobody counted on */
  winner: Team | null;
  /**
   * score: the higher score won. timing: the scores were level, so the team that hit more of its
   * beats won. draw: level on both. none: a team had nobody who counted, so there was no contest.
   */
  by: "score" | "timing" | "draw" | "none";
}

export function teamScore(danced: readonly Danced[], teams: Teams, minSeen?: number): TeamScore;
```

## Rules

- Every function returns a new object and never changes what it was given (`teams`, `order`, `danced`).
- `dealTeams([])` is `{}`. An id twice in `order` counts once (its first place).
- `teamScore`:
  - A dancer counts when they're in `teams` and `seenRate >= minSeen` (default `TEAM_MIN_SEEN`).
    Someone in `danced` and not in `teams` is ignored; someone in `teams` and not in `danced` didn't dance.
  - A team's score: the mean of its counted dancers' `score`, rounded to one decimal
    (`Math.round(x * 10) / 10`). So 1 against 3 is fair: it's the average, not the sum.
  - The winner: the higher rounded score (`by: "score"`). Level: the higher mean `hitRate` of the
    counted dancers, each mean rounded to 3 decimals (`by: "timing"`). Level on that too: `winner: null`,
    `by: "draw"`.
  - A team nobody counted on: its score is `null`, `winner: null`, `by: "none"` (the other team's
    score is still worked out).
  - Scores outside 0 to 100, or a rate outside 0 to 1, or not finite: clamp into range (not finite: 0).

## Tests (at least these)

- `dealTeams` for 0 to 15 players: sizes differ by one at most, Red never smaller; without `rand` it alternates
  in order; with a seeded `rand` it's a permutation of the same ids, still even, and a different
  seed gives a different split for 8 players.
- `joinTeam`: onto the smaller team; level: Red; already on a team: unchanged. `leaveTeam`, `swapTeam`
  (and on no team: unchanged), `teamSizes`.
- Nothing given is mutated (freeze the inputs with `Object.freeze` and call each function).
- `teamScore`: the mean and its rounding; 1 against 3 by the average; someone under `minSeen` doesn't
  count (and a custom `minSeen`); someone not in `teams` is ignored; level scores go to timing;
  level on both is a draw; an empty team is `none` with a `null` score; values out of range are clamped.

## Done when

In `games/party-server` (Node 22): `npm ci`, then `npx tsx --test tests/teams.test.ts`, `npm run typecheck`
and `npm test` all pass. Paste the test output into the PR.

If a rule looks unfair for a party (someone could game it, or a team is punished for something that
isn't its fault), keep to the card and say so in the PR: the 一起跳 chat decides.

## Don't touch

Anything else: `session.ts`, `tally.ts`, `protocol.ts`, the pages, `party-base`, configs, secrets.
