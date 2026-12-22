/**
 * Where a game's picture was when it was tapped (its dish, its tile), so that its card can bring the
 * same picture over from there instead of showing another one. Taken once: a card opened by its address
 * has nowhere to fly from.
 */
let from: DOMRect | null = null;

export const takeOff = (el: Element | null | undefined) => {
  from = el?.getBoundingClientRect() ?? null;
};
export const landing = () => {
  const r = from;
  from = null;
  return r;
};
