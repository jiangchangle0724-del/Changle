/** The papers the stars are folded from (scripts/art/wishjar.py, COLORS: the pictures have the same seven, in this order). */
export const PAPERS = ["#ffe14d", "#ffb02e", "#ff5fa2", "#35d6e6", "#aee83a", "#a673ff", "#ff6f5e"] as const;

/** a wish keeps its colour for good, and the ones wished one after another differ */
export const paperOf = (id: number) => ((id % PAPERS.length) + PAPERS.length) % PAPERS.length;
