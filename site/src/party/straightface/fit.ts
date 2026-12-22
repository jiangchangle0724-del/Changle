/**
 * How long a word will be, before it is drawn: about as many ems as it takes on one line, a little on the
 * generous side (letter by letter, by how wide they are in each face). The stylesheets divide the room
 * there is by it (`calc(590px / var(--ems))`), so a long word or name comes out smaller instead of broken in two.
 */
const add = (word: string, of: (c: string) => number) => Math.max(1, Math.round([...word].reduce((n, c) => n + (c > "⺀" ? 1.02 : of(c)), 0) * 100) / 100);

/** …in the dictionary's serif, at its boldest. */
export const serifEms = (word: string) => add(word, (c) => (c === " " ? 0.27 : /[mMW]/.test(c) ? 1.05 : /[ijl'’.,]/.test(c) ? 0.38 : /[ftrs-]/.test(c) ? 0.5 : /[A-Zw]/.test(c) ? 0.8 : 0.66));

/** …in the site's display face, which is a wide one. */
export const displayEms = (word: string) => add(word, (c) => (/[ijl'’.,\- ]/.test(c) ? 0.36 : /[mwMW]/.test(c) ? 1.25 : /[ftr]/.test(c) ? 0.61 : /[A-Z]/.test(c) ? 0.93 : 0.82));
