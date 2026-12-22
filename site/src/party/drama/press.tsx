import { lazy, Suspense, useEffect, useState } from "react";
import { reduced } from "../../lib/anim";
import { PAPER_AFTER } from "../../shared/dramaTimes";
import type { DramaView } from "../../shared/protocol";
import type { Actor } from "./parts";
import type { Picture } from "./PictureSheet";

/*
 * Sends 客厅日报 to press (Paper.tsx): the paper and everything it has to say is only downloaded once there's an
 * act to write about, while the mask is still coming off. If it can't be, there's no paper today.
 */
const load = () => import("./Paper");
const Paper = lazy(() => load().catch(() => ({ default: () => null })));

/** `early`: how much of the wait this screen skipped (the mask came off under a held thumb). */
export function Press({ v, table, early = 0, ...rest }: { v: DramaView; table: string[]; actors: Actor[]; nameOf: (pid: string) => string; sound: boolean; voice: boolean; big?: boolean; early?: number; onOpen?: (id: string, p: Picture) => void }) {
  const [out, setOut] = useState(false);
  useEffect(() => {
    void load().catch(() => {});
    const id = window.setTimeout(() => setOut(true), reduced() ? 0 : PAPER_AFTER - early);
    return () => window.clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!out) return null;
  return (
    <Suspense fallback={null}>
      <Paper v={v} table={table.slice().sort().join()} {...rest} />
    </Suspense>
  );
}
