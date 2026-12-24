// Once the time is set, what's left to decide: what time it starts (the host asks everyone), where to
// eat (随便, changle.ca/eat; once that's known, the way there) and what to play (开席, the site's home
// page); the host's ways back, the hours, the place, this one of those that are every week and the whole
// choice; and a gathering of their own, for a guest. After a call between places nobody goes out to eat: the
// world clock shows what time and what sky everyone has.
import { CalendarClock, CalendarPlus, Gamepad2, Globe, Navigation, Utensils } from "lucide-preact";
import { useState } from "preact/hooks";
import { BASE } from "../../base";
import { addDays, clockLink, dayLabel, EAT_DAYS_AHEAD, instant, tableLink } from "../../engine";
import { t } from "../i18n";
import { Sheet, useLang } from "./common";
import { eatFrom } from "./Spot";
import type { View } from "./view";

const icon = { size: 26, strokeWidth: 2, "aria-hidden": true, focusable: "false" } as const;

/** `onStarts` and `onTime`: not there where a time has no hours (a half day, a whole day); `onSpot`: where there's a place to change; `onOff`: where it is every week, and this one can be left out; `onReopen`: while there are days left to choose from (what is every week outlives them: another time for it is a new one). */
export function After({ view, host, onStarts, onTime, onSpot, onOff, onReopen }: { view: View; host: boolean; onStarts?: () => void; onTime?: () => void; onSpot?: () => void; onOff?: () => void; onReopen?: () => void }) {
  useLang();
  const [eating, setEating] = useState(false);
  const { day, part, from } = view.set!;
  const { places, hours, code } = view.state;
  const { where } = view;
  // the host opens the table in 随便; from then on it's there for everyone, until it has an answer
  const eat = where?.kind === "choosing" ? tableLink(code, where.table) : host ? eatFrom(view) : null;
  return (
    <section class="next">
      <h2>{t(host ? "afterTitle" : "afterGuest")}</h2>
      <div class="tiles">
        {host && onStarts && (
          <button type="button" class="tile" onClick={onStarts}>
            <CalendarClock {...icon} />
            {t("startTitle")}
          </button>
        )}
        {places ? (
          <a class="tile" href={clockLink(places, instant(day, 0, from ?? hours?.[part]?.[0] ?? 0))}>
            <Globe {...icon} />
            {t("afterClock")}
          </a>
        ) : where?.kind === "known" ? (
          // where it is has been said: how to get there (to somebody's home, its friends know)
          where.way && (
            <a class="tile" href={where.way} target="_blank" rel="noopener">
              <Navigation {...icon} />
              {t("spotWay")}
            </a>
          )
        ) : eat ? (
          <a class="tile" href={eat}>
            <Utensils {...icon} />
            {t("afterEat")}
          </a>
        ) : (
          <button type="button" class="tile" onClick={() => setEating(true)}>
            <Utensils {...icon} />
            {t("afterEat")}
          </button>
        )}
        <a class="tile" href="/">
          <Gamepad2 {...icon} />
          {t("afterPlay")}
        </a>
        {!host && (
          <a class="tile" href={`${BASE}/`}>
            <CalendarPlus {...icon} />
            {t("ownOne")}
          </a>
        )}
      </div>
      {host && (
        <p class="next-host">
          {onTime && (
            <button type="button" class="link-btn" onClick={onTime}>
              {t("setTime")}
            </button>
          )}
          {onSpot && (
            <button type="button" class="link-btn" onClick={onSpot}>
              {t("spotChange")}
            </button>
          )}
          {onOff && (
            <button type="button" class="link-btn" onClick={onOff}>
              {t(places ? "offCall" : "offMeet")}
            </button>
          )}
          {onReopen ? (
            <button type="button" class="link-btn" onClick={onReopen}>
              {t("reopen")}
            </button>
          ) : (
            <a class="link-btn" href={`${BASE}/?again=${code}`}>
              {t("weeklyAnew")}
            </a>
          )}
        </p>
      )}
      {eating && <EatSheet view={view} host={host} onClose={() => setEating(false)} />}
    </section>
  );
}

/**
 * Where to eat, for whoever can't go on yet: guests wait for the host's table, so one gathering
 * doesn't end up with several; and 随便 plans a week ahead at most.
 */
function EatSheet({ view, host, onClose }: { view: View; host: boolean; onClose: () => void }) {
  const lang = useLang();
  return (
    <Sheet title={t("afterEat")} onClose={onClose}>
      <p class="lead">{host ? t("eatLaterNote", { day: dayLabel(addDays(view.set!.day, -EAT_DAYS_AHEAD), lang) }) : t("eatWait")}</p>
    </Sheet>
  );
}
