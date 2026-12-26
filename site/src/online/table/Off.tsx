import { lazy, Suspense } from "react";
import type { Feel } from "../../shared/loud";

const Bits = lazy(() => import("./Bits"));

/** What comes off somebody in a mood (Bits.tsx), and all of that mood's own styles: here from the first mood on, so the home page, which draws people too, doesn't carry them. */
export const Off = ({ f }: { f: Feel }) => (
  <Suspense fallback={null}>
    <Bits f={f} />
  </Suspense>
);
