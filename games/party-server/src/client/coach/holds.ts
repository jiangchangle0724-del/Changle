/** What the teacher holds in a move (stage/props.ts draws it), and whether the wrists twirl it (`hanky`, pose.ts) or it only trails after the hand. */
export const HOLDS: Record<string, { kind: "hanky" | "ribbon"; twirl: boolean }> = {
  "handkerchief-flower": { kind: "hanky", twirl: true },
  "yangge-twist": { kind: "hanky", twirl: false },
  "cross-step": { kind: "hanky", twirl: false },
  // 好运来's chorus, with a length of red silk in each hand
  "hy-fling": { kind: "ribbon", twirl: false },
  "hy-low": { kind: "ribbon", twirl: false },
  "hy-ten": { kind: "ribbon", twirl: false },
};
