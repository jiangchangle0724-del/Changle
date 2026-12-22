/**
 * The same faces on two of a ledger's views (一桌人 on 账目, who pays whom on 结清): as one view gives
 * way to the other, each face goes from where it was to where it is now, so it is seen that the table
 * has only sat down another way (2026-12-21). Anything with `data-face` is a face, by its member's id.
 */
import { reduced } from "../lib/motion";
import { change, timings } from "./reveal";

/** A view that hasn't come in by then isn't the one the faces were leaving for. */
const SOON_MS = 1000;

let stood: { at: number; faces: Map<string, DOMRect> } | null = null;

/** Where every face on the page is, as it is about to give way; says whether any will be on their way. */
export function remember(page: ParentNode | null): boolean {
  const faces = new Map<string, DOMRect>();
  for (const el of page?.querySelectorAll<HTMLElement | SVGElement>("[data-face]") ?? []) {
    const box = el.getBoundingClientRect();
    // (one slid out of sight, in a row longer than the phone is wide or above the page's top, comes from nowhere)
    if (box.width && box.right > 0 && box.left < window.innerWidth && box.bottom > 0 && box.top < window.innerHeight) faces.set(el.dataset.face!, box);
  }
  stood = faces.size && !reduced() ? { at: performance.now(), faces } : null;
  return !!stood;
}

/** Are there faces on their way? */
export const flying = () => !!stood && performance.now() - stood.at < SOON_MS;

/**
 * The faces of the view that has come in, brought from where they stood. `move` is what travels for
 * each (the face itself, unless it says otherwise), and `unit` how many of its own units there are to
 * a pixel (a picture drawn to scale). Those who weren't there stay as they are: what is returned is
 * who did come.
 */
export function land(page: ParentNode, move: (face: HTMLElement | SVGElement) => Element = (f) => f, unit = 1): Set<string> {
  const came = new Set<string>();
  if (!flying()) return came;
  const { faces } = stood!;
  stood = null;
  const { emphasis, enter, out } = timings();
  // (every place is looked up before the first face moves: one at a time, each would have the page laid out again)
  const places = [...page.querySelectorAll<HTMLElement | SVGElement>("[data-face]")].map((el) => ({ el, was: faces.get(el.dataset.face!), box: el.getBoundingClientRect() }));
  let i = 0;
  for (const { el, was, box } of places) {
    if (!was || !box.width) continue;
    const dx = (was.left + was.width / 2 - box.left - box.width / 2) * unit;
    const dy = (was.top + was.height / 2 - box.top - box.height / 2) * unit;
    change(move(el), [{ transform: `translate(${dx}px, ${dy}px) scale(${was.width / box.width})` }, { transform: "none" }], emphasis + enter / 2, out, Math.min(i++, 8) * 18, true);
    came.add(el.dataset.face!);
  }
  return came;
}
