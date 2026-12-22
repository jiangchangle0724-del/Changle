// The stage, fetched when a page wants it (stage/main.ts, a file of its own): null when this device
// can't draw it, or it didn't come.
import type { Show } from "./show";

let loading: Promise<Show | null> | null = null;

export function loadStage(reduced: boolean): Promise<Show | null> {
  loading ??= new Promise<Show | null>((done) => {
    const s = document.createElement("script");
    s.src = "/party/stage.js?v=__STAGE__";
    s.onload = () => {
      const p = window.partyStage;
      if (!p) return done(null);
      p.open(reduced).then(done, () => done(null));
    };
    s.onerror = () => {
      loading = null;
      done(null);
    };
    document.head.append(s);
  });
  return loading;
}
