// Each category's own sign: a small line drawing, all of them in one stroke and one weight (styles.css, `.glyph`),
// drawn here rather than taken from a library, so that the set is the app's own. A sign is shown in its category's
// ink inside a round swatch of the same ink, faint: the swatch is the category's key wherever its name is shown
// (the Colour-Is-Data rule: the colour sits in the swatch, the name stays ink). A category of the person's own has the
// tag; what is not sorted yet, the tray. The signs are pictures beside words that say the same, so they are hidden from
// screen readers.
import { CARD_PAYMENT, TRANSFER } from "../../../src/core/classify";
import { categoryClass } from "./category";

/** A circle as a path, so that a sign can be one path. */
const circle = (cx: number, cy: number, r: number): string => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
/** A rectangle with round corners as a path. */
const box = (x: number, y: number, w: number, h: number, r: number): string =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;

/** On a grid of 24, with room of 3 or so all round. */
const SIGNS: Record<string, string> = {
  housing: "M3.5 11 12 4l8.5 7M5.5 9.5V19a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5M10 20v-5.5h4V20",
  utilities: "M13 3 5.5 13.5H12L11 21l7.5-10.5H12Z",
  groceries: "M3.5 9.5h17M5 9.5l1.4 8.6a2 2 0 0 0 2 1.7h7.2a2 2 0 0 0 2-1.7L19 9.5M8.5 9.5 11 4.5M15.5 9.5 13 4.5M9.5 13v3.5M14.5 13v3.5",
  dining: "M3.5 12h17a8.5 7.5 0 0 1-17 0ZM9.5 21h5M13 9.5 18.5 3.5M16 9.5l5-4",
  transport: `${box(4.5, 3.5, 15, 14, 2.5)}M4.5 11h15M8 17.5V20M16 17.5V20M8 14.2h.01M16 14.2h.01`,
  shopping: "M5.5 8h13l-.9 11.1a1.5 1.5 0 0 1-1.5 1.4H7.9a1.5 1.5 0 0 1-1.5-1.4ZM9 8V7a3 3 0 0 1 6 0v1",
  health: `${box(4, 4, 16, 16, 3.5)}M12 8.5v7M8.5 12h7`,
  entertainment: "M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4ZM14.5 6.5v1.5M14.5 11.25v1.5M14.5 16v1.5",
  subscriptions: "M17 2.5l3 3-3 3M20 5.5H9.5A5.5 5.5 0 0 0 4 11v.5M7 21.5l-3-3 3-3M4 18.5h10.5A5.5 5.5 0 0 0 20 13v-.5",
  travel: `${box(4, 7.5, 16, 12.5, 2)}M9 7.5V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5v2M8.5 7.5V20M15.5 7.5V20`,
  education: "M2.5 9 12 4.5 21.5 9 12 13.5ZM6.5 11v4.5c0 1.4 2.5 3 5.5 3s5.5-1.6 5.5-3V11M21.5 9v5",
  family: `${circle(9, 8, 3)}M3.5 19.5a5.5 5.5 0 0 1 11 0${circle(16.5, 9.5, 2.5)}M15.6 14.1A4.5 4.5 0 0 1 21 18.5`,
  gifts: `${box(3.5, 8.5, 17, 4, 1)}M5.5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-6.5M12 8.5v12M12 8.5C10.5 5 7 4.5 7 6.5s3 2 5 2Zm0 0c1.5-3.5 5-4 5-2s-3 2-5 2Z`,
  insurance: "M12 3.5 5 6.2v5.6c0 4.3 2.9 7.4 7 8.7 4.1-1.3 7-4.4 7-8.7V6.2ZM9 12.2l2.1 2.1 4-4.1",
  fees: `M18 6 6 18${circle(7.5, 7.5, 2)}${circle(16.5, 16.5, 2)}`,
  taxes: "M3.5 9 12 4l8.5 5ZM4 20h16M6.5 11.5v6M10 11.5v6M14 11.5v6M17.5 11.5v6",
  other: `${box(4.5, 4.5, 6, 6, 1.5)}${box(13.5, 4.5, 6, 6, 1.5)}${box(4.5, 13.5, 6, 6, 1.5)}${box(13.5, 13.5, 6, 6, 1.5)}`,
  pay: `${box(3, 6.5, 18, 11, 2)}${circle(12, 12, 2.5)}M6.5 10v4M17.5 10v4`,
  benefits: "M12 20s-7.5-4.6-7.5-10.2A4 4 0 0 1 12 7.6a4 4 0 0 1 7.5 2.2C19.5 15.4 12 20 12 20Z",
  interest: "M3.5 17 9 11.5l3.5 3.5L20.5 7M15 7h5.5v5.5",
  "other-income": `${circle(12, 12, 8.5)}M12 8v8M8 12h8`,
  [TRANSFER]: "M4 8h15l-3.5-3.5M20 16H5l3.5 3.5",
  [CARD_PAYMENT]: `${box(3, 5.5, 18, 13, 2.5)}M3 10h18M7 14.5h3`,
  investing: "M11 4.5A8.5 8.5 0 1 0 19.5 13H11ZM13 3a8 8 0 0 1 8 8h-8Z",
};
/** What is not sorted yet: a tray waiting to be emptied. */
const UNSORTED = "M4 13.5l2.4-7.2A1.5 1.5 0 0 1 7.8 5.3h8.4a1.5 1.5 0 0 1 1.4 1l2.4 7.2V18a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18ZM4 13.5h4.2l1.3 2.2h5l1.3-2.2H20";
/** A category the person made: a tag. */
const OWN = `M4 12.4V5.5A1.5 1.5 0 0 1 5.5 4h6.9l7.7 7.7a1.5 1.5 0 0 1 0 2.1l-6.3 6.3a1.5 1.5 0 0 1-2.1 0Z${circle(8.5, 8.5, 1.4)}`;

/** The sign of a category (`null`: not sorted yet). */
export const signOf = (category: string | null): string => (category === null ? UNSORTED : (SIGNS[category] ?? OWN));

/** Signs that stand for no category, for what the home finds in the person's records. */
export const SIGN = {
  /** money in against money out: a pair of scales */
  balance: "M12 4.5V20M8.5 20h7M7 7h10M4 13h6a3 3 0 0 1-6 0ZM7 7l-3 6M7 7l3 6M14 13h6a3 3 0 0 1-6 0ZM17 7l-3 6M17 7l3 6",
  /** a share of money in kept: a sprout */
  kept: "M12 20.5V12M12 12C12 8.2 9.2 6 4.5 6c0 4 2.8 6 7.5 6ZM12 14.5c0-3.6 2.6-5.7 7.5-5.7 0 3.6-2.6 5.7-7.5 5.7Z",
  /** charges that come round again */
  recurring: SIGNS.subscriptions!,
  /** a line the account holds already */
  held: "M5 12.5l4.5 4.5L19 7.5",
  /** a line that may be one the account holds: two alike */
  maybe: `${box(8.5, 8.5, 11, 11, 2)}M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2`,
  /** a line split into parts */
  split: "M3.5 12H9l5-5h6.5M9 12l5 5h6.5M17.5 4l3 3-3 3M17.5 14l3 3-3 3",
} as const;

/** The signs of the records (Devices.tsx): who came and went, what was opened, kept, changed or taken away. */
export const MARK = {
  phone: `${box(7, 2.5, 10, 19, 2.5)}M11 18h2`,
  tablet: `${box(4.5, 3, 15, 18, 2.5)}M11 18h2`,
  computer: `${box(4.5, 5, 15, 10.5, 1.5)}M2.5 18.5h19M9 18.5l.5-1.5h5l.5 1.5`,
  browser: `${box(3, 4.5, 18, 15, 2.5)}M3 9h18M6.5 6.75h.01M9 6.75h.01`,
  in: "M10.5 7.5 15 12l-4.5 4.5M15 12H3.5M13.5 4H18a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4.5",
  out: "M15.5 7.5 20 12l-4.5 4.5M20 12H8.5M10.5 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4.5",
  open: `${box(5, 10.5, 14, 10, 2)}M8.5 10.5V7.5a3.5 3.5 0 0 1 6.9-.8M12 14.5v2`,
  wrong: "M12 4 21 19.5H3ZM12 10v4.5M12 17h.01",
  made: `${box(4, 4, 16, 16, 3.5)}M12 8.5v7M8.5 12h7`,
  erase: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 10.5v6M14 10.5v6",
  kept: "M5 12.5l4.5 4.5L19 7.5",
  export: "M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M4.5 16v2.5a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5V16",
  key: `${circle(8, 15.5, 4)}M10.8 12.7 19 4.5M16 7.5l2.5 2.5M13.5 10l2 2`,
  mail: `${box(3, 5.5, 18, 13, 2)}M3.5 7l8.5 6.5L20.5 7`,
  year: circle(12, 12, 2.4) + [12, 6.4, 17.3, 10.3, 15.3, 16.5, 8.7, 16.5, 6.7].map((x, i, all) => (i % 2 ? "" : circle(x, all[i + 1] ?? 10.3, 3))).join(""),
  agreed: "M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10.5a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5ZM14 3.5V8h4M9 14l2 2 4-4",
  dot: circle(12, 12, 3),
  /** something said: what a person thinks of it (More.tsx) */
  words: "M6 4.5h12A2.5 2.5 0 0 1 20.5 7v7a2.5 2.5 0 0 1-2.5 2.5h-6L7.5 20v-3.5H6A2.5 2.5 0 0 1 3.5 14V7A2.5 2.5 0 0 1 6 4.5ZM8 9h8M8 12.5h5",
  // (what using MoneyLens means, said before it is first used: Consent.tsx)
  lock: `${box(5, 10.5, 14, 10, 2)}M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2`,
  look: `${circle(10.5, 10.5, 6)}M15 15l5 5`,
  person: `${circle(12, 8, 3.5)}M5.5 20a6.5 6.5 0 0 1 13 0`,
  // (a month told: Review.tsx, and its way in on the home)
  month: `${box(4, 5, 16, 15, 2.5)}M4 10h16M8.5 3v4M15.5 3v4M8 14h3M8 17h6`,
} as const;

/** A sign that is no category's, in ink on a quiet swatch. */
export function Sign({ d, class: name = "" }: { d: string; class?: string }) {
  return (
    <span class={`swatch swatch-md swatch-plain${name ? ` ${name}` : ""}`} aria-hidden="true">
      <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={d} />
      </svg>
    </span>
  );
}

/** A category's sign alone, in the colour around it. */
export function Glyph({ category }: { category: string | null }) {
  return (
    <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={signOf(category)} />
    </svg>
  );
}

/** A category's key: its sign in its ink, on a round swatch of the same ink, faint. */
export function Swatch({ category, size = "md", class: name = "" }: { category: string | null; size?: "sm" | "md" | "lg"; class?: string }) {
  return (
    <span class={`swatch swatch-${size} ${categoryClass(category)}${name ? ` ${name}` : ""}`} aria-hidden="true">
      <Glyph category={category} />
    </span>
  );
}

/** A sign that a line leads on. */
export const Chevron = () => <svg class="chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9.5 6 15.5 12l-6 6" /></svg>;
