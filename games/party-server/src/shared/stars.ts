// Each dancer's stars for a dance, as the dance games give them: 0 to 5 from their score (party-base's
// participation, which already weighs the difficulty: on easy, the beats they moved on; on medium
// and hard, timing too), and 超级巨星 / SUPERSTAR for a near-perfect one. The TV reveals them a star
// at a time with the results, and each phone shows its own.

/** The score each star takes (0 to 100) */
export const STAR_AT = [15, 35, 55, 75, 90] as const;
/** A score this high is a superstar */
export const SUPERSTAR_AT = 95;

export function starsOf(score: number): { stars: number; superstar: boolean } {
  let stars = 0;
  for (const at of STAR_AT) if (score >= at) stars++;
  return { stars, superstar: score >= SUPERSTAR_AT };
}
