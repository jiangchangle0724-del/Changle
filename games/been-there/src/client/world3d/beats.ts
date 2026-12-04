// When things happen in the 3D layer that the page keeps time with. Plain numbers only: the page reads
// this file too, and must not pull the layer's own code (three.js) into its download.

/** A card's draw (cards.ts), ms since it began: off the pile by `lift`, up in front of the viewer and
 * turned over by `up`; this phone's own is held till `mine` and is gone down toward the play window by
 * `mineOut` (the page's card lands as it goes: styles.css .drawn-card.real); another team's is held
 * till `other` and is back on its pile by `otherOut`. On the big screen every card is held for the
 * room to read, till `far` (or the next throw, sooner), and is back on its pile `farBack` after. */
export const CARD_DRAW = { lift: 170, up: 660, mine: 1400, mineOut: 1700, other: 1900, otherOut: 2300, far: 5600, farBack: 520 };
