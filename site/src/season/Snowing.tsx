import { lazy, Suspense, useState } from "react";
import { reduced } from "../lib/motion";
import { festive } from "../lib/skin";

// (a moment after the table is up; without a signal it doesn't snow, and nothing else changes)
const Snow = lazy(() => new Promise((later) => setTimeout(later, 1200)).then(() => import("./Snow")).catch(() => ({ default: () => null })));

/** Snow over an online table while the site wears its Christmas skin, as over the front page's (home/Hero.tsx). */
export function Snowing() {
  const [on] = useState(() => festive() && !reduced());
  return on ? (
    <Suspense fallback={null}>
      <Snow />
    </Suspense>
  ) : null;
}
