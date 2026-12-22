/**
 * How long a word will be, before it is drawn: about as many ems as it takes on one line, a little on the
 * generous side. The stylesheets divide the room there is by it (`calc(590px / var(--ems))`), so a long
 * word or name comes out smaller instead of broken in two.
 */
const add = (word: string, of: (c: string) => number) => Math.max(1, Math.round([...word].reduce((n, c) => n + (c > "⺀" ? 1.02 : of(c)), 0) * 100) / 100);

/** …in the dictionary's serif. */
export const serifEms = (word: string) => add(word, (c) => (c === " " ? 0.28 : /[A-ZMWmw]/.test(c) ? 0.8 : /[ijltfr'’.,-]/.test(c) ? 0.4 : 0.58));

/** …in the site's display face, which is a wide one. */
export const displayEms = (word: string) => add(word, (c) => (/[ijltfr'’.,\- ]/.test(c) ? 0.46 : /[A-ZMWmw]/.test(c) ? 1 : 0.76));
