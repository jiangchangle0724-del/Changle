// The signs only screens opened later have, out of the first download, with those the first one has too: who came and
// went, what was opened, kept, changed or taken away (Devices.tsx), what a person thinks of it (More.tsx), what using
// MoneyLens means (Consent.tsx), what is still to come back (Insights.tsx).
import { box, circle, MARK as FIRST } from "./glyphs";

export const MARK = {
  ...FIRST,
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
  key: `${circle(8, 15.5, 4)}M10.8 12.7 19 4.5M16 7.5l2.5 2.5M13.5 10l2 2`,
  mail: `${box(3, 5.5, 18, 13, 2)}M3.5 7l8.5 6.5L20.5 7`,
  dot: circle(12, 12, 3),
  /** something said: what a person thinks of it (More.tsx) */
  words: "M6 4.5h12A2.5 2.5 0 0 1 20.5 7v7a2.5 2.5 0 0 1-2.5 2.5h-6L7.5 20v-3.5H6A2.5 2.5 0 0 1 3.5 14V7A2.5 2.5 0 0 1 6 4.5ZM8 9h8M8 12.5h5",
  /** what was copied somewhere else (Import.tsx) */
  paste: `${box(5, 5, 14, 15.5, 2.5)}M9 5V4.2A1.2 1.2 0 0 1 10.2 3h3.6A1.2 1.2 0 0 1 15 4.2V6.5H9V5M8.5 11.5h7M8.5 15h4.5`,
  camera: `${circle(12, 13, 3.5)}M8.5 7 10 4.8h4L15.5 7H18a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5v-7A2.5 2.5 0 0 1 6 7Z`,
  look: `${circle(10.5, 10.5, 6)}M15 15l5 5`,
  /** money on its way back (Insights.tsx) */
  back: "M9.5 5 5.5 9l4 4M5.5 9h9a5 5 0 0 1 0 10H9",
  person: `${circle(12, 8, 3.5)}M5.5 20a6.5 6.5 0 0 1 13 0`,
} as const;
