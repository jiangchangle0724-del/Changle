/** Where something stands in the theatre, in the theatre's own pixels. */
export type Box = { left: number; top: number; width: number; height: number };

/**
 * An element's place inside its theatre, worked out from the layout and not from the screen: the big screen's
 * canvas is scaled to the TV, and lies on its side on a watching phone held upright, and what is thrown has to
 * fall the way that stage stands.
 */
export function boxIn(el: HTMLElement | null | undefined): Box | null {
  const root = el?.closest<HTMLElement>(".aw");
  if (!el || !root) return null;
  let left = 0;
  let top = 0;
  for (let at: HTMLElement | null = el; at && at !== root; at = at.offsetParent as HTMLElement | null) {
    left += at.offsetLeft;
    top += at.offsetTop;
  }
  return { left, top, width: el.offsetWidth, height: el.offsetHeight };
}
