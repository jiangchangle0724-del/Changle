import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { fallsOn, hitsOf, type Hads } from "../../data/wheelNight";
import type { Slice } from "../../data/wheel";
import type { Lang } from "../../i18n";
import { reduced } from "../../lib/motion";
import "./crew.css";

/**
 * 命运转盘 · 被抽中几次, while the game goes on. Over the wheel stands everybody, each with how often it has come
 * down on them (`Crew`: an online table's; on one phone the shell's own row of people has the number). Up close,
 * the moment a slice or a name is under the flapper, it says whose it is and for the how manieth time (`HitCall`).
 */
export const timesOver = (n: number, lang: Lang) => (lang === "zh" ? `${n}次` : `×${n}`);
/** Their phone has dropped (the wheel picks them more often till it's back). */
export const awayWord = (lang: Lang) => (lang === "zh" ? "掉线" : "away");
/** 第 3 次; 3rd time */
export const nth = (n: number, lang: Lang) => {
  if (lang === "zh") return { before: "第", n: `${n}`, after: "次" };
  const end = n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return { before: "", n: `${n}${end}`, after: "time" };
};

export type Mate = { id: string; name: string; /** how often so far */ n: number; color: string; /** their phone has dropped */ away?: boolean; face: (mood: "idle" | "wow") => ReactNode };

/** Whom the landing is for and how often that makes it, once it stands still; null while there is nothing to say. */
export type Hit = { who: string[]; n: (id: string) => number };
/**
 * `had`: what the table has counted, `before`: as it was when this turn began. Before the table has counted this
 * landing (it lets everybody look first) what it is about to count is worked out here.
 */
export function hitNow({ had, before, slice, doer, asks, ids }: { had: Hads; before: Hads; slice: Slice | null; /** who has to do it */ doer: string; /** the names come up next: nobody's yet */ asks: boolean; ids: readonly string[] }): Hit | null {
  const fresh = ids.filter((id) => hitsOf(had[id]) > hitsOf(before[id]));
  if (fresh.length) return { who: fresh, n: (id) => hitsOf(had[id]) };
  const who = slice && !asks ? fallsOn(slice, doer, ids) : null;
  return who?.length ? { who, n: (id) => hitsOf(had[id]) + 1 } : null;
}

/** Everybody over the wheel. `hold`: nobody can see it just now (up close, or a stamp is up): a new number waits until they can. */
export function Crew({ people, turn, me, hold, lang, onHit, onTap }: { people: readonly Mate[]; turn: string; me?: string; hold: boolean; lang: Lang; /** somebody's number has just gone up in front of everyone */ onHit?: () => void; /** a tap on somebody: who they are, and what can be done about them */ onTap?: (id: string) => void }) {
  const zh = lang === "zh";
  const now = people.map((p) => p.n).join();
  const [seen, setSeen] = useState(() => new Map(people.map((p) => [p.id, p.n])));
  const [up, setUp] = useState<string[]>([]);
  const told = useRef(onHit);
  told.current = onHit;
  useEffect(() => {
    if (hold) return;
    // (once the row is back)
    const id = window.setTimeout(() => {
      const more = people.filter((p) => p.n > (seen.get(p.id) ?? 0)).map((p) => p.id);
      setSeen(new Map(people.map((p) => [p.id, p.n])));
      if (!more.length) return;
      setUp(more);
      told.current?.();
    }, 260);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, hold]);
  useEffect(() => {
    if (!up.length) return;
    const id = window.setTimeout(() => setUp([]), 1600);
    return () => window.clearTimeout(id);
  }, [up]);

  /** (till the first one has been picked there is nothing to compare) */
  const some = people.some((p) => (seen.get(p.id) ?? 0) > 0);

  // a long table's row runs past the edges: whoever's turn it is stands in the middle
  const row = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const all = row.current;
    const at = all?.querySelector<HTMLElement>("[data-turn]");
    if (all && at) all.scrollTo({ left: at.offsetLeft - (all.clientWidth - at.offsetWidth) / 2, behavior: reduced() ? "auto" : "smooth" });
  }, [turn, people.length]);

  return (
    <ul ref={row} className="wheel-crew" data-away={hold || undefined} style={{ "--n": people.length } as CSSProperties} aria-label={zh ? "每个人被抽中几次" : "How often the wheel has picked each of you"}>
      {people.map((p) => {
        const n = seen.get(p.id) ?? 0;
        const says = `${p.name}${p.id === turn ? (zh ? "，轮到" : ", their turn") : ""}${p.away ? (zh ? "，掉线了，更容易被抽中" : ", their phone has dropped: picked more often") : ""}${zh ? `，被抽中 ${n} 次` : `, picked ${n} ${n === 1 ? "time" : "times"}`}`;
        const them = (
          <>
            <span className="wheel-crew-face" aria-hidden="true">
              {p.face(up.includes(p.id) ? "wow" : "idle")}
            </span>
            {p.away && (
              <i className="wheel-crew-away" aria-hidden="true">
                {awayWord(lang)}
              </i>
            )}
            {some && (
              <b key={n} className="wheel-crew-n tabular" data-none={!n || undefined} aria-hidden="true">
                {timesOver(n, lang)}
              </b>
            )}
            <span className="wheel-crew-name" aria-hidden="true">
              {p.id === me ? (zh ? "你" : "You") : p.name}
            </span>
          </>
        );
        return (
          <li key={p.id} data-turn={p.id === turn || undefined} data-up={up.includes(p.id) || undefined} data-gone={p.away || undefined} style={{ "--who": p.color } as CSSProperties} aria-label={onTap ? undefined : says}>
            {onTap ? (
              <button type="button" aria-label={says} onClick={() => onTap(p.id)}>
                {them}
              </button>
            ) : (
              them
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Up close: 小夏 第 3 次. More than two at once is the whole table. `most`: nobody has been picked as often. */
export function HitCall({ hit, people, lang, top }: { hit: Hit | null; people: readonly Mate[]; lang: Lang; /** it stands where one phone's row of people is */ top?: boolean }) {
  const zh = lang === "zh";
  const who = hit?.who.map((id) => people.find((p) => p.id === id)).filter((p) => !!p) ?? [];
  const alone = who.length === 1 && hit ? who[0] : null;
  const n = alone && hit ? hit.n(alone.id) : 0;
  const most = !!alone && n > 2 && people.every((p) => p === alone || p.n < n);
  return (
    <AnimatePresence>
      {hit && who.length > 0 && (
        <motion.p
          key={hit.who.join()}
          className={`wheel-hit ${top ? "is-top" : ""}`}
          data-two={who.length === 2 || undefined}
          role="status"
          initial={{ opacity: 0, y: -18, scale: 0.7 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={{ type: "spring", stiffness: 420, damping: 20, delay: 0.18 }}
        >
          {who.length > 2 ? (
            <strong>{zh ? "全桌都中了，每人加 1 次" : "Everyone's in: one more each"}</strong>
          ) : (
            who.map((p) => {
              const say = nth(hit.n(p.id), lang);
              return (
                <span key={p.id} className="wheel-hit-one" style={{ "--who": p.color } as CSSProperties}>
                  <i aria-hidden="true">{p.face("wow")}</i>
                  <span className="wheel-hit-name">{p.name}</span>
                  <strong>
                    {say.before} <b className="tabular">{say.n}</b> {say.after}
                  </strong>
                </span>
              );
            })
          )}
          {most && <em>{zh ? "今晚最多" : "the most tonight"}</em>}
        </motion.p>
      )}
    </AnimatePresence>
  );
}
