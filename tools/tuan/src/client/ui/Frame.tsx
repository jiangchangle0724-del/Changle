// What stands around a page of 商家后台 (my.tsx). On a computer the places are at its side (Rail.tsx, T96); on a phone
// the frame is nothing. It's always there, so a window made narrower keeps its page, and what's typed in it.
import type { ComponentChildren } from "preact";

export { useWide } from "./common";

export const Frame = ({ rail, children }: { rail: ComponentChildren; children: ComponentChildren }) => (
  <div class="my-frame" data-rail={rail ? "" : undefined}>
    {rail}
    {children}
  </div>
);
