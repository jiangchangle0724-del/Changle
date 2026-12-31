/**
 * Words in whole clauses: too long for one line, they break after a comma, not in the middle of a word (Chinese has
 * no spaces to show where those end). `.clause` in phone.css and tv.css keeps each together where there's room.
 */
export const whole = (text: string) => (text.match(/[^，。；：？！]+[，。；：？！]*/g) ?? [text]).map((c) => <span key={c} class="clause">{c}</span>);
