// A dish on the table: a picture made beforehand from the art in dishes.tsx, its shadow in it (2026-12-22,
// Steve: 「使用起来有点卡顿不够流畅」). Drawing two hundred shapes and a blur for each plate again and again
// was most of what a phone did while the table turned and the list scrolled.
import { Component } from "preact";
import { BASE } from "../../base";
import type { DishId } from "./dishes";

export type { DishId };

/** A fingerprint of all the pictures, from the build: a phone keeps them until one changes. */
declare const DISHES: string;
const VERSION = typeof DISHES === "string" ? DISHES : "";

/** `big`: for a card without a photo, the poster, the dish under the dome. */
export const dishUrl = (id: DishId, big = false) => `${BASE}/dish/${id}${big ? "-big" : ""}.webp?v=${VERSION}`;

interface Props {
  id: DishId;
  big?: boolean;
  /** Further down a list: fetched when it's near the screen. */
  lazy?: boolean;
}

/** Decoration beside words that say the same, so readers skip it. (It never changes once drawn.) */
export class Dish extends Component<Props> {
  shouldComponentUpdate(next: Props) {
    return next.id !== this.props.id || next.big !== this.props.big;
  }
  render({ id, big, lazy }: Props) {
    return <img class="dish" src={dishUrl(id, big)} alt="" width="100" height="100" decoding="async" loading={lazy ? "lazy" : undefined} draggable={false} />;
  }
}
