import type { PassPage } from "../../../shared/drawPass";

/** A whole book of 传画 for a picture: its pages, and who made them, by name. */
export type Chain = { pages: (PassPage & { name: string })[] };

/** How many drawings are in it: with two of them the picture is as tall as the street's, with three as tall as a phone's screen. */
export const chainShape = (c: Chain): "two" | "three" => (c.pages.filter((p) => p.ink).length > 2 ? "three" : "two");
export const chainSize = (c: Chain): [number, number] => (chainShape(c) === "three" ? [1080, 1920] : [1080, 1440]);
