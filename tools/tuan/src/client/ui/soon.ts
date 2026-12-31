// A sheet that's a script of its own (放到桌面's, 休息几天's, a pasted list's), behind a button on the page: it's fetched while
// the phone has nothing else to do, once its button is there, so a tap opens it at once. A tap that comes first shows on
// the button that it's on its way (aria-busy), rather than nothing at all.
import { useEffect, useState } from "preact/hooks";
import { fetched } from "../again";

/** `likely`: its button is on the page, and worth being ready for. `fetch` hears whether that's all it's for: nobody has tapped (again.ts `quietly`). */
export function useSoon<T>(fetch: (quietly: boolean) => Promise<T>, likely: boolean): { coming: boolean; get: (then: (part: T) => void, fail: () => void) => void } {
  const [coming, setComing] = useState(false);
  useEffect(() => {
    if (!likely || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    // (iPhone Safari has no requestIdleCallback)
    const timer = setTimeout(() => void fetch(true).catch(() => undefined), 1_500);
    return () => clearTimeout(timer);
  }, [likely]);
  return {
    coming,
    get: (then, fail) => {
      const late = setTimeout(() => setComing(true), 100);
      const done = () => {
        clearTimeout(late);
        setComing(false);
      };
      fetched(() => fetch(false)).then(
        (part) => {
          done();
          then(part);
        },
        () => {
          done();
          fail();
        },
      );
    },
  };
}
