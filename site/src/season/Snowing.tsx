import { lazy, Suspense, useState } from "react";
import { reduced } from "../lib/motion";
import { skin } from "../lib/skin";

// (a moment after the table is up; without a signal nothing falls, and nothing else changes)
const Falling = lazy(() => new Promise((later) => setTimeout(later, 1200)).then(() => import("./Falling")).catch(() => ({ default: () => null })));

/** What falls while the site wears a skin (Falling.tsx), over an online table and the wish jar as over the front page's (home/Hero.tsx). */
export function Snowing() {
  const [on] = useState(() => skin() && !reduced());
  return on ? (
    <Suspense fallback={null}>
      <Falling />
    </Suspense>
  ) : null;
}
