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
export function dealTeams(order: readonly string[], rand?: () => number): Teams {
  const ids = [...new Set(order)];
  if (rand) {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    }
  }
  return Object.fromEntries(ids.map((id, i) => [id, i % 2 === 0 ? 0 : 1]));
}

/** Someone new: onto the smaller team (Red when they're level). Already on a team: as they were. */
export function joinTeam(teams: Teams, id: string): Teams {
  if (Object.hasOwn(teams, id)) return { ...teams };
  const [red, blue] = teamSizes(teams);
  return { ...teams, [id]: red <= blue ? 0 : 1 };
}

/** Someone gone. */
export function leaveTeam(teams: Teams, id: string): Teams {
  const next = { ...teams };
  delete next[id];
  return next;
}

/** The host moves someone to the other team. On no team: nothing changes. */
export function swapTeam(teams: Teams, id: string): Teams {
  if (!Object.hasOwn(teams, id)) return { ...teams };
  return { ...teams, [id]: teams[id] === 0 ? 1 : 0 };
}

/** [Red's size, Blue's size]. */
export function teamSizes(teams: Teams): [number, number] {
  const sizes: [number, number] = [0, 0];
  for (const team of Object.values(teams)) sizes[team]++;
  return sizes;
}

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

export function teamScore(danced: readonly Danced[], teams: Teams, minSeen?: number): TeamScore {
  const counted: [number, number] = [0, 0];
  const points: [number, number] = [0, 0];
  const hits: [number, number] = [0, 0];
  const threshold = clamp(minSeen ?? TEAM_MIN_SEEN, 1);
  for (const { id, score, hitRate, seenRate } of danced) {
    const team = teams[id];
    if (team !== 0 && team !== 1) continue;
    if (clamp(seenRate, 1) < threshold) continue;
    counted[team]++;
    points[team] += clamp(score, 100);
    hits[team] += clamp(hitRate, 1);
  }

  function average(team: Team) {
    return counted[team] ? Math.round((points[team] / counted[team]) * 10) / 10 : null;
  }
  const red = average(0);
  const blue = average(1);
  const scores: TeamScore["scores"] = [red, blue];
  if (red === null || blue === null) return { scores, counted, winner: null, by: "none" };
  if (red !== blue) return { scores, counted, winner: red > blue ? 0 : 1, by: "score" };

  // Compare thousandths directly.
  const redTiming = Math.round((hits[0] / counted[0]) * 1000);
  const blueTiming = Math.round((hits[1] / counted[1]) * 1000);
  if (redTiming === blueTiming) return { scores, counted, winner: null, by: "draw" };
  return { scores, counted, winner: redTiming > blueTiming ? 0 : 1, by: "timing" };
}

function clamp(value: number, max: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : 0;
}
