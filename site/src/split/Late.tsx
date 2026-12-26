/**
 * 过几天没转加利息 (Steve, 2026-12-24; core/late.ts works it out, interest.ts says it). Two pieces on 结清:
 *  - LateRow, under the list: off, what it is; on, the last day with nothing added, or how late everything unpaid is. It
 *    opens LateSheet, for anyone who may change the ledger.
 *  - LateSheet: after how many days, and how much a day, each with a − and a +, starting at what we'd pick; what it does to
 *    the biggest transfer in this very ledger; and that it takes everyone's yes, and has a legal most.
 */
import { ChevronRight, Hourglass, Minus, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import type { Lang } from "../i18n";
import { haptic } from "../lib/sound";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { bcDay, daysLate, graceDay, interestOn, LATE_BEST, LATE_RATE_MOST, type Ledger, type Settlement } from "./core";
import { money } from "./format";
import { dayCounted, lateDays, rateDay, rateYear } from "./interest";
import { nameFor } from "./lines";
import { record } from "./syncing";
import { say } from "./words";

/** The days a − or a + goes through: one by one for a week, then the ones people say. */
export const DAYS = [1, 2, 3, 4, 5, 6, 7, 10, 14, 21, 30, 45, 60];
/** How long after the last free day the example waits. */
const MONTH = 30;

/** The time, for what grows by the day: read again when a new day has begun in B.C., with the page open or as it comes back to the front. */
export function useDay(): number {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const look = () => set((was) => (bcDay(was) === bcDay(Date.now()) ? was : Date.now()));
    const timer = window.setInterval(look, 60_000);
    document.addEventListener("visibilitychange", look);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, []);
  return now;
}

/** The line about it on 结清. On a 查看链接 or a locked ledger it only says how it stands, and nothing while it is off. */
export function LateRow({ ledger, plan, me, lang, now, mayChange }: { ledger: Ledger; plan: Settlement; me: string | undefined; lang: Lang; now: number; mayChange: boolean }) {
  const [open, setOpen] = useState(false);
  const last = graceDay(ledger);
  if (!mayChange && last === null) return null;
  const days = daysLate(ledger, now);
  const rates = ledger.late && { rate: rateDay(ledger.late.rate), year: rateYear(ledger.late.rate) };
  const said = (
    <>
      <Hourglass aria-hidden="true" />
      <span className="split-row-text">
        <strong>{last === null ? say(lang, "lateRow") : days ? say(lang, "lateNow", { days: lateDays(days, lang) }) : say(lang, "lateUntil", { day: dayCounted(last, now, lang) })}</strong>
        <span>{rates ? say(lang, days ? "lateEach" : "lateAfter", rates) : say(lang, "lateRowOff")}</span>
      </span>
    </>
  );
  const look = `split-late${days ? " is-late" : ""}`;
  if (!mayChange) return <p className={look}>{said}</p>;
  return (
    <>
      <button type="button" className={look} onClick={() => setOpen(true)}>
        {said}
        {last === null && <span className="split-late-off">{say(lang, "lateOff")}</span>}
        <ChevronRight aria-hidden="true" />
      </button>
      <LateSheet open={open} onClose={() => setOpen(false)} ledger={ledger} plan={plan} me={me} lang={lang} now={now} />
    </>
  );
}

function LateSheet({ open, onClose, ledger, plan, me, lang, now }: { open: boolean; onClose: () => void; ledger: Ledger; plan: Settlement; me: string | undefined; lang: Lang; now: number }) {
  const toast = useToast();
  const on = ledger.late;
  const [days, setDays] = useState<number>(on?.days ?? LATE_BEST.days);
  const [rate, setRate] = useState<number>(on?.rate ?? LATE_BEST.rate);
  // (every time it opens, it opens at how the ledger is)
  useEffect(() => {
    if (!open) return;
    setDays(on?.days ?? LATE_BEST.days);
    setRate(on?.rate ?? LATE_BEST.rate);
  }, [open]);
  const best = days === LATE_BEST.days && rate === LATE_BEST.rate;
  const same = on?.days === days && on.rate === rate;
  const fewer = [...DAYS].reverse().find((d) => d < days);
  const more = DAYS.find((d) => d > days);
  const last = graceDay({ ...ledger, late: { days, rate, since: same ? on.since : now } })!;
  const big = plan.steps.filter((s) => !s.paid).sort((a, b) => b.amount - a.amount)[0];
  const who = (id: string) => (id === me ? say(lang, "youInList") : nameFor(ledger, id, me, lang));
  const sum = (n: number) => money(n, ledger.currency, lang);
  const send = (late: { days: number; rate: number; since: number } | null) => {
    if (!record(ledger.id, { do: "late", late })) return toast(say(lang, "notSaved"), { tone: "warning" });
    haptic(10);
    onClose();
    toast(late ? say(lang, "lateIsOn", { day: dayCounted(last, now, lang) }) : say(lang, "lateIsOff"));
  };
  const set = (to: number | undefined, how: (n: number) => void) => {
    if (to === undefined) return;
    haptic(6);
    how(to);
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "lateRow")}
      footer={
        on ? (
          <div className="split-pair">
            <Button tone="quiet" size="lg" onClick={() => send(null)}>
              {say(lang, "lateTurnOff")}
            </Button>
            <Button size="lg" disabled={same} onClick={() => send({ days, rate, since: Date.now() })}>
              {say(lang, "lateSave")}
            </Button>
          </div>
        ) : (
          <Button size="lg" block onClick={() => send({ days, rate, since: Date.now() })}>
            {say(lang, "lateTurnOn")}
          </Button>
        )
      }
    >
      <div className="split-carry">
        <p className="split-note">{say(lang, "lateBody")}</p>
        <div className="split-late-set">
          <div>
            <span className="split-row-text">
              <strong id="split-late-days">{say(lang, "lateDays")}</strong>
            </span>
            <span className="split-stepper" role="group" aria-labelledby="split-late-days">
              <Button tone="icon" icon={Minus} label={say(lang, "lateFewer")} disabled={fewer === undefined} onClick={() => set(fewer, setDays)} />
              <output aria-live="polite">{days === 1 ? say(lang, "lateDaysOne") : say(lang, "lateDaysMany", { n: days })}</output>
              <Button tone="icon" icon={Plus} label={say(lang, "lateMore")} disabled={more === undefined} onClick={() => set(more, setDays)} />
            </span>
          </div>
          <div>
            <span className="split-row-text">
              <strong id="split-late-rate">{say(lang, "lateRate")}</strong>
              <span>{say(lang, "lateYear", { year: rateYear(rate) })}</span>
            </span>
            <span className="split-stepper" role="group" aria-labelledby="split-late-rate">
              <Button tone="icon" icon={Minus} label={say(lang, "lateLower")} disabled={rate <= 1} onClick={() => set(rate - 1, setRate)} />
              <output aria-live="polite">{rateDay(rate)}</output>
              <Button tone="icon" icon={Plus} label={say(lang, "lateHigher")} disabled={rate >= LATE_RATE_MOST} onClick={() => set(rate + 1, setRate)} />
            </span>
          </div>
        </div>
        {best ? (
          <p className="split-late-best">{say(lang, "lateBest")}</p>
        ) : (
          <Button tone="quiet" size="sm" onClick={() => (setDays(LATE_BEST.days), setRate(LATE_BEST.rate))}>
            {say(lang, "lateUseBest", { days: LATE_BEST.days, rate: rateDay(LATE_BEST.rate) })}
          </Button>
        )}
        {big && (
          <p className="split-late-example">
            {say(lang, "lateFor", { from: who(big.from), to: who(big.to), amount: sum(big.amount), day: dayCounted(last, now, lang), later: dayCounted(last + MONTH, now, lang), more: sum(big.amount + interestOn(big.amount, rate, MONTH)) })}
          </p>
        )}
        <p className="split-note">{say(lang, "lateTell", { most: rateDay(LATE_RATE_MOST) })}</p>
      </div>
    </Sheet>
  );
}
