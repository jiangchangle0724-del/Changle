// Those to come, under the ticket of a gathering that is every week (engine/weekly.ts): a month of them,
// each a small ticket off the same pad with its date and how many come. Everyone is there every week
// unless they say otherwise, so there is one thing to do here: whoever can't make one of them taps it.
// The host sees who is short of people weeks ahead, and puts one that is off back on. The one that has
// just been stands before them until somebody has said what it came to (算账).
import { CalendarOff, Check, ReceiptText, X } from "lucide-preact";
import { useRef } from "preact/hooks";
import { dateLabel, weekdayLabel, type Day } from "../../engine";
import { t } from "../i18n";
import { IconWave, still, useLang } from "./common";
import type { View } from "./view";

const icon = { size: 14, strokeWidth: 3.2, "aria-hidden": true, focusable: "false" } as const;

/** The little ticket comes off the pad and falls; its dashed place is left. */
function tear(paper: HTMLElement, into: HTMLElement) {
  if (still() || typeof paper.animate !== "function") return;
  const off = paper.cloneNode(true) as HTMLElement;
  off.inert = true;
  off.style.left = `${paper.offsetLeft}px`;
  off.style.top = `${paper.offsetTop}px`;
  off.style.width = `${paper.offsetWidth}px`;
  off.style.height = `${paper.offsetHeight}px`;
  into.appendChild(off);
  const fall = off.animate(
    [
      { transform: "none", easing: "cubic-bezier(0.2, 0.8, 0.4, 1)" },
      { transform: "translateY(-6px) rotate(-7deg)", offset: 0.24, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
      { opacity: 1, offset: 0.6 },
      { transform: "translate(-14px, 110px) rotate(-34deg)", opacity: 0 },
    ],
    { duration: 620, fill: "forwards" },
  );
  fall.onfinish = () => off.remove();
}
/** And there it is again. */
const back = (paper: HTMLElement) => {
  if (!still() && typeof paper.animate === "function") paper.animate([{ transform: "scale(0.86) rotate(-4deg)" }, { transform: "none" }], { duration: 340, easing: "cubic-bezier(0.34, 1.7, 0.5, 1)" });
};

/** Its date; the day of the week too, where it is read out. */
const When = ({ day }: { day: Day }) => {
  const lang = useLang();
  return (
    <>
      <b>{dateLabel(day, lang)}</b>
      <span class="sr-only"> {weekdayLabel(day, lang)} </span>
    </>
  );
};

/** `mine`: this phone's person is one of them, or has said something of one. `onOn`: the host's, for one that is off. `onBill`: for whoever was at the last one, while it has no bill. */
export function Weeks({ view, mine, onCome, onOn, onBill }: { view: View; mine: boolean; onCome: (n: number, comes: boolean) => void; onOn?: (n: number) => void; onBill?: () => void }) {
  useLang();
  const torn = useRef<HTMLDivElement>(null);
  const { say, ahead, last } = view;
  // (four in the row: the last one stands in the place of the fourth, unless that is the one the ticket is for)
  const shown = onBill && last && ahead[ahead.length - 1].n > view.turn ? ahead.slice(0, -1) : ahead;
  return (
    <div class="weeks">
      <div class="weeks-row" role="group" aria-label={t("weeksLabel")}>
        {onBill && last && (
          <button type="button" class="week" data-last="" onClick={onBill}>
            <When day={last.set.day} />
            <small>
              <ReceiptText {...icon} />
              {t("weekBill")}
            </small>
          </button>
        )}
        {shown.map(({ n, set, off, coming, me }) => {
          const date = <When day={say.dayOf(set.day, set.part, set.from)} />;
          if (off)
            return onOn ? (
              <button key={n} type="button" class="week" data-off="" onClick={() => onOn(n)}>
                {date}
                <small>
                  <CalendarOff {...icon} />
                  {t("weekOff")}
                </small>
                <span class="sr-only">{t("weekOn")}</span>
              </button>
            ) : (
              <p key={n} class="week" data-off="">
                {date}
                <small>
                  <CalendarOff {...icon} />
                  {t("weekOff")}
                </small>
              </p>
            );
          const count = t("weekN", { n: coming });
          if (!mine || !me)
            return (
              <p key={n} class="week" data-me="none">
                {date}
                <small>{count}</small>
              </p>
            );
          return (
            <button key={n} type="button" class="week" data-me={me} aria-pressed={me === "yes" ? "true" : me === "no" ? "false" : "mixed"} onClick={({ currentTarget }) => (me === "no" ? back(currentTarget) : tear(currentTarget, torn.current!), onCome(n, me === "no"))}>
              {date}
              <small>
                <i>{me === "yes" ? <Check {...icon} /> : me === "no" ? <X {...icon} /> : <IconWave size={14} />}</i>
                {count}
              </small>
            </button>
          );
        })}
      </div>
      <div class="weeks-torn" ref={torn} aria-hidden="true" />
      {mine && <p class="weeks-hint">{t(view.regular ? "weeksOut" : "weeksIn")}</p>}
    </div>
  );
}
