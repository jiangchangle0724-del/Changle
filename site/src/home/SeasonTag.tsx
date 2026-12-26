import { lazy, Suspense } from "react";
import { skin } from "../lib/skin";
import { homeSeason, nyeNow } from "../router";

// (a feast is there for a few weeks a year: its words, its counting and its sounds are a file of their own)
const Greeting = lazy(() => import("../season/Greeting").catch(() => ({ default: () => null })));

/** In the top bar, while there is a feast: its greeting, or the invitation to the next (season/Greeting.tsx). */
export const SeasonTag = () =>
  skin() || homeSeason(nyeNow()) ? (
    <Suspense fallback={null}>
      <Greeting />
    </Suspense>
  ) : null;
