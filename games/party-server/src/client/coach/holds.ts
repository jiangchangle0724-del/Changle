/** What the teacher holds in a move (stage/props.ts draws it), and whether the wrists twirl it (`hanky`, pose.ts) or it only trails after the hand. */
export const HOLDS: Record<string, { kind: "hanky" | "ribbon"; twirl: boolean }> = {
  "handkerchief-flower": { kind: "hanky", twirl: true },
  "yangge-twist": { kind: "hanky", twirl: false },
  "cross-step": { kind: "hanky", twirl: false },
  "ny-ribbon": { kind: "ribbon", twirl: false },
};
