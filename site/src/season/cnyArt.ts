import { ART } from "../lib/art";

const held = new Map<string, HTMLImageElement>();
/** One of the street's own pictures (public/art/v1/cny), asked for once and held on to. */
export function art(name: "cracker" | "packet") {
  let i = held.get(name);
  if (!i) {
    i = new Image();
    i.src = `${ART}/cny/${name}.webp`;
    held.set(name, i);
  }
  return i;
}
