// The way to 告诉温村好物 (T201): a quiet line at the foot of a shop's page and of a good's, and under a problem with an order
// its shop hasn't answered. The sheet is a script of its own (ReportSheet.tsx), there at a tap.
import { useState } from "preact/hooks";
import { t, type Key } from "../i18n";
import { useSoon } from "./soon";

/** What it's about: a shop, or a good of it (its list's id and its own, with a dot between); or an order, opened with its number's last four. */
export type ReportAbout = { shop: string; good?: string } | { order: string; tail: string };

export function ReportDoor({ about, name, word }: { about: ReportAbout; name: string; word: Key }) {
  const [part, setPart] = useState<typeof import("./ReportSheet") | null>(null);
  const [lost, setLost] = useState(false);
  const { coming, get } = useSoon(() => import("./ReportSheet"), false);
  return (
    <>
      <button
        type="button"
        class="link-btn foot-link told-link"
        aria-busy={coming ? "true" : undefined}
        onClick={() => {
          setLost(false);
          get((got) => setPart(got), () => setLost(true));
        }}
      >
        {t(lost ? "netDown" : word)}
      </button>
      {part && <part.ReportSheet about={about} name={name} onClose={() => setPart(null)} />}
    </>
  );
}
