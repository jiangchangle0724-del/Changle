// 休息几天 (T112, src/engine/away.ts): which days the shop is away, said once: what it sells any day, 预约, 排队 and 定制 keep to
// them, and the day after the last it's open again by itself. Under 店铺, and from 今天 around the holidays. What stands for
// those days already is said before it's set (nothing of it is called off), and so is how customers will read it.
import { useEffect, useState } from "preact/hooks";
import type { AwayPage } from "../../api";
import { AWAY_AHEAD_MAX, AWAY_LONGEST, AWAY_SAY_MAX, awayDays, holidaysNear, isAway, readAway, type Away, type Holiday } from "../../engine/away";
import { dayAfter, vancouverDay } from "../../engine/time";
import { ApiFail, getAway, saveAway } from "../api";
import { getLang, t, type Key } from "../i18n";
import { Rests, Sheet, Skeleton } from "./common";
import { tick as felt } from "./haptic";
import { TroublePanel, troubleOf, type Trouble } from "./My";
import { Grows } from "./Grows";

const HOLIDAYS: Record<Holiday, Key> = { christmas: "awayChristmas", newyear: "awayNewYear", lunar: "awayLunar" };
/** The holidays offered: so many days ahead. */
const HOLIDAYS_AHEAD = 45;
/** "取货、预约、定制"; "pickups, bookings and custom orders" (or "…or custom orders"). */
const listed = (words: readonly string[], last: "and" | "or"): string => (getLang() === "zh" || words.length < 2 ? words.join("、") : `${words.slice(0, -1).join(", ")} ${last} ${words.at(-1)}`);

export function AwaySheet({ slug, daily, groups, start, onClose, onSaved }: { slug: string; /** what of it keeps to them, in words */ daily: readonly string[]; /** group buys of its that are on: they go by their own times */ groups: boolean; /** the days it opens on, asked about from 今天 */ start?: Pick<Away, "from" | "until">; onClose: () => void; onSaved: (away: Away | null) => void }) {
  const [page, setPage] = useState<AwayPage>();
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");
  const [say, setSay] = useState("");
  const [during, setDuring] = useState<AwayPage["during"]>(null);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<Key | null>(null);
  const now = page?.now ?? Date.now();
  const today = vancouverDay(now);
  const load = () => {
    setTrouble(null);
    getAway(slug).then(
      (got) => {
        setPage(got);
        // (its own days, where it has any; else the ones asked about, or tomorrow alone)
        const first = got.away ?? start;
        const tomorrow = dayAfter(vancouverDay(got.now), 1);
        setFrom(first?.from ?? tomorrow);
        setUntil(first?.until ?? tomorrow);
        setSay(got.away?.say ?? "");
      },
      (e) => setTrouble(troubleOf(e)),
    );
  };
  useEffect(load, []);
  const days = page ? readAway({ from, until, say }, now, page.away) : "bad";
  const asked = days === "bad" ? "" : `${days.from} ${days.until}`;
  // what stands for those days, asked once they've stopped changing
  useEffect(() => {
    if (!asked) return setDuring(null);
    const [first, last] = asked.split(" ");
    let gone = false;
    const timer = setTimeout(() => getAway(slug, first, last).then((got) => gone || setDuring(got.during), () => undefined), 250);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [asked]);
  const pick = (first: string, last: string) => {
    felt();
    setWrong(null);
    setFrom(first);
    setUntil(last);
  };
  async function save(off: boolean) {
    if (!off && days === "bad") return setWrong("awayErr");
    setBusy(true);
    setWrong(null);
    try {
      onSaved((await saveAway(slug, off || days === "bad" ? { off: true } : days)).away);
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setWrong(why === "network" ? "netDown" : why === "away" ? "awayErr" : "failed");
      setBusy(false);
    }
  }
  const quick: { key: string; words: string; from: string; until: string }[] = [
    { key: "today", words: t("awayToday"), from: today, until: today },
    { key: "tomorrow", words: t("awayTomorrow"), from: dayAfter(today, 1), until: dayAfter(today, 1) },
    ...holidaysNear(now, HOLIDAYS_AHEAD).map((one) => ({ key: one.name, words: t(HOLIDAYS[one.name]), from: one.from, until: one.until })),
  ];
  const stands = during ? [during.orders && t("awayOrders", { n: during.orders }), during.bookings && t("awayBookings", { n: during.bookings }), during.customs && t("awayCustoms", { n: during.customs })].filter((one): one is string => !!one) : [];
  const on = isAway(page?.away, now);
  return (
    <Sheet
      title={t("awayTitle")}
      onClose={onClose}
      footer={
        page && (
          <div class="row">
            {page.away && (
              <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => void save(true)}>
                {t(on ? "awayOpenNow" : "awayDrop")}
              </button>
            )}
            <button type="button" class="btn btn-primary grow" aria-busy={busy} disabled={busy} onClick={() => void save(false)}>
              {days === "bad" ? t("awaySet") : t("awaySetDays", { n: awayDays(days) })}
            </button>
          </div>
        )
      }
    >
      <Grows />
      {trouble ? (
        <TroublePanel trouble={trouble} onRetry={load} />
      ) : !page ? (
        <Skeleton />
      ) : (
        <div class="stack">
          <p class="hint">{daily.length ? t("awayLead", { what: listed(daily, "or") }) : t("awayLeadNone")}</p>
          <div class="cust-tag-row" role="group" aria-label={t("awayQuick")}>
            {quick.map((one) => (
              <button type="button" key={one.key} class="tab" aria-pressed={from === one.from && until === one.until} onClick={() => pick(one.from, one.until)}>
                {one.words}
              </button>
            ))}
          </div>
          <div class="field-pair">
            <label class="field">
              <span class="field-label">{t("awayFrom")}</span>
              <input
                type="date"
                name="away-from"
                min={on ? page.away!.from : today}
                max={dayAfter(today, AWAY_AHEAD_MAX)}
                value={from}
                onInput={(event) => {
                  const day = event.currentTarget.value;
                  setWrong(null);
                  setFrom(day);
                  if (day > until) setUntil(day);
                }}
              />
            </label>
            <label class="field">
              <span class="field-label">{t("awayUntil")}</span>
              <input
                type="date"
                name="away-until"
                min={from > today ? from : today}
                max={from ? dayAfter(from, AWAY_LONGEST - 1) : undefined}
                value={until}
                onInput={(event) => {
                  setWrong(null);
                  setUntil(event.currentTarget.value);
                }}
              />
            </label>
          </div>
          <label class="field">
            <span class="field-label">{t("awaySay")}</span>
            <input type="text" name="away-say" maxLength={AWAY_SAY_MAX} autocomplete="off" placeholder={t("awaySayHint")} value={say} onInput={(event) => setSay(event.currentTarget.value)} />
          </label>
          {days !== "bad" && (
            <div class="field">
              <span class="field-label">{t("awayLooks")}</span>
              <Rests away={days} now={now} />
            </div>
          )}
          {stands.length > 0 && <p class="away-stands">{t("awayStands", { what: listed(stands, "and") })}</p>}
          {during !== null && during.loose > 0 && <p class="hint">{t("awayLoose", { n: during.loose })}</p>}
          {groups && <p class="hint">{t("awayGroups")}</p>}
          {wrong && (
            <p class="problem" role="alert">
              {t(wrong)}
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}
