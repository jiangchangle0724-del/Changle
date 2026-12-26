// What the flowers' screens share (Bloom.tsx, Year.tsx): the petals' colours as the stylesheet has them, and how what
// one petal is worth is written.
import { exponentOf } from "../../../src/core/money";
import { categoryClass } from "./category";
import { amountText } from "./common";
import type { Rgb } from "./flower3d";

/** A petal, as wide as 12 and as high as 16, its tip up. */
export const PETAL = "M6 16C2.6 12.6.8 9.2.8 5.8.8 2.6 3 .4 6 .4s5.2 2.2 5.2 5.4c0 3.4-1.8 6.8-5.2 10.2Z";

const linear = (c: number): number => { const x = c / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
/**
 * The petals' colours (styles.css, `--petal` of each category; `.petal` in petals.css): asked for by painting a dot of
 * each. A category's by its id (null, what is not filed), or a class of its own, `is-…`.
 */
export function inksOf(within: HTMLElement): (category: string | null) => Rgb {
  const known = new Map<string | null, Rgb>(), dot = document.createElement("canvas");
  dot.width = dot.height = 1;
  const pen = dot.getContext("2d", { willReadFrequently: true })!;
  return (category) => {
    let ink = known.get(category);
    if (ink) return ink;
    const probe = document.createElement("span");
    probe.className = `petal ${category?.startsWith("is-") ? category : categoryClass(category)}`;
    within.append(probe);
    pen.fillStyle = getComputedStyle(probe).color;
    pen.fillRect(0, 0, 1, 1);
    probe.remove();
    const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
    known.set(category, ink = [linear(r!), linear(g!), linear(b!)]);
    return ink;
  };
}

/** "$50": what a petal is worth, which is always a round amount. */
export const roundText = (minor: number, currency: string): string => amountText(minor, currency).replace(exponentOf(currency) ? /\.0+$/ : /$^/, "");
