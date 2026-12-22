import { Sheet } from "../../ui/Sheet";
import { CURRENCY_BY_CODE, isCode } from "../money";
import type { PastProps } from "../PackCompare";
import { judge, modern } from "./compare";
import { say, sizeText, which } from "./words";

/** 最近比过的: the last five comparisons that had an answer, kept on this phone; a tap puts one back on the shelf. */
export function PastSheet({ lang, open, list, onClose, onPick, onClear }: PastProps) {
  const zh = lang === "zh";
  const when = (at: number) => {
    const d = new Date(at);
    const today = new Date().toDateString() === d.toDateString();
    return new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", today ? { hour: "numeric", minute: "2-digit" } : { month: "short", day: "numeric" }).format(d);
  };
  return (
    <Sheet open={open} onClose={onClose} title={say(lang, "past")} lang={lang}>
      <ul className="past-list">
        {list.map((e) => {
          const packs = e.packs.map((p) => ({ ...modern(p), cur: isCode(p.cur) ? p.cur : e.cur }));
          const look = judge(packs, null);
          const best = look.verdict === "win" ? look.best : [];
          return (
            <li key={e.at}>
              <button type="button" onClick={() => onPick(e)}>
                <span className="past-when">
                  {when(e.at)}
                  <b>{look.verdict === "win" ? `${which(lang, best[0], packs.length)} ${say(lang, "cheaper", { pct: look.pct })}` : look.verdict === "same" ? (zh ? "一样划算" : "same price") : ""}</b>
                </span>
                <span className="past-packs tabular">
                  {packs.map((p, i) => (
                    <span key={i} data-won={best.includes(i) || undefined}>
                      <b>
                        {CURRENCY_BY_CODE[p.cur]?.symbol ?? "$"}
                        {p.price || "?"}
                      </b>
                      {p.qty ? sizeText(lang, p) : "?"}
                    </span>
                  ))}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="past-note">
        {say(lang, "pastNone")}
        <button type="button" className="shop-undo" onClick={onClear}>
          {say(lang, "pastClear")}
        </button>
      </p>
    </Sheet>
  );
}
