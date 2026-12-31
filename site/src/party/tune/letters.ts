import { useCallback, useSyncExternalStore } from "react";
import { useStore } from "../../store";

/**
 * A song's title in letters its reader knows (Dec 30). Somebody at the table picks a Chinese record, or
 * J-Pop, and four titles come up that a friend can't read one of: on a phone that isn't in Chinese a title
 * is how it sounds (告白气球: Gao Bai Qi Qiu), which can be heard in the chorus, with how it's written small
 * underneath. The world classics have both their names in one (想象 · Imagine): there it's the second.
 */
export type Said = { t: string; /** how it's written, where `t` is only how it sounds */ own: string };

const FOREIGN = /[぀-ヿ㐀-鿿가-힯]/;

/** by song id (scripts/sounds.py); fetched when the first such title comes up */
let sounds: Map<number, string> | null = null;
let asked = false;
const waiting = new Set<() => void>();
function fetchSounds() {
  if (asked) return;
  asked = true;
  import("../../data/sounds").then(
    ({ SOUNDS }) => {
      sounds = new Map(
        SOUNDS.split("\n").map((l) => {
          const at = l.indexOf(" ");
          return [parseInt(l.slice(0, at), 36), l.slice(at + 1)];
        }),
      );
      waiting.forEach((f) => f());
    },
    // (no connection just now: the next title asks again)
    () => (asked = false),
  );
}

export function sayTitle(id: number, t: string, zh: boolean): Said {
  if (zh || !FOREIGN.test(t)) return { t, own: "" };
  const second = t.includes(" · ") ? t.slice(t.lastIndexOf(" · ") + 3) : "";
  if (second && !FOREIGN.test(second)) return { t: second, own: "" };
  if (!sounds) fetchSounds();
  const say = sounds?.get(id);
  return say ? { t: say, own: t } : { t, own: "" };
}

/** What goes under a title: how it's written, and who sings it. */
export const under = (said: Said, by: string) => [said.own, by].filter(Boolean).join(" · ");

const listen = (f: () => void) => {
  waiting.add(f);
  return () => waiting.delete(f);
};
/** sayTitle for this phone; the screen draws again when the sounds are here. */
export function useSaid(): (id: number, t: string) => Said {
  const zh = useStore().lang === "zh";
  const have = useSyncExternalStore(listen, () => sounds);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useCallback((id, t) => sayTitle(id, t, zh), [zh, have]);
}
