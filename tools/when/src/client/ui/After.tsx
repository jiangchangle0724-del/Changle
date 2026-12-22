// Once the time is set, what's left to decide: what time it starts (the host asks everyone), where to
// eat (随便, changle.ca/eat) and what to play (开席, the site's home page); and the host's two ways
// back, the hours and the whole choice.
import { CalendarClock, Gamepad2, Utensils } from "lucide-preact";
import { useState } from "preact/hooks";
import { addDays, dayLabel, EAT_DAYS_AHEAD, eatLink, eatWhen, mealLabel } from "../../engine";
import { t } from "../i18n";
import { CopyButton, inWeChat, Sheet, useLang } from "./common";
import type { View } from "./view";

const icon = { size: 26, strokeWidth: 2, "aria-hidden": true, focusable: "false" } as const;

/** `onStarts` and `onTime`: not there where a time has no hours (a half day, a whole day). */
export function After({ view, host, coming, onStarts, onTime, onReopen }: { view: View; host: boolean; coming: number; onStarts?: () => void; onTime?: () => void; onReopen: () => void }) {
  useLang();
  const [eating, setEating] = useState(false);
  return (
    <section class="next">
      <h2>{t("afterTitle")}</h2>
      <div class="tiles">
        {host && onStarts && (
          <button type="button" class="tile" onClick={onStarts}>
            <CalendarClock {...icon} />
            {t("startTitle")}
          </button>
        )}
        <button type="button" class="tile" onClick={() => setEating(true)}>
          <Utensils {...icon} />
          {t("afterEat")}
        </button>
        <a class="tile" href="/">
          <Gamepad2 {...icon} />
          {t("afterPlay")}
        </a>
      </div>
      {host && (
        <p class="next-host">
          {onTime && (
            <button type="button" class="link-btn" onClick={onTime}>
              {t("setTime")}
            </button>
          )}
          <button type="button" class="link-btn" onClick={onReopen}>
            {t("reopen")}
          </button>
        </p>
      )}
      {eating && <EatSheet view={view} host={host} coming={coming} onClose={() => setEating(false)} />}
    </section>
  );
}

/**
 * Where to eat: the host opens a table in 随便, so one gathering doesn't end up with several, and
 * everyone votes there. 随便 plans a week ahead at most, and doesn't read what the link carries
 * yet, so this says what to pick there.
 */
function EatSheet({ view, host, coming, onClose }: { view: View; host: boolean; coming: number; onClose: () => void }) {
  const lang = useLang();
  const { day, part, from } = view.state.settled!;
  const when = eatWhen(day, view.today);
  // a time set to the minute: the meal starts when it does
  const eat = eatLink({ code: view.state.code, day, part, from, coming });
  return (
    <Sheet
      title={t("afterEat")}
      onClose={onClose}
      footer={
        host && when === "open" ? (
          <a class="btn btn-ink btn-block btn-lg" href={eat}>
            {t("eatGo")}
          </a>
        ) : undefined
      }
    >
      {!host ? (
        <p class="lead">{t("eatWait")}</p>
      ) : when === "later" ? (
        <p class="lead">{t("eatLaterNote", { day: dayLabel(addDays(day, -EAT_DAYS_AHEAD), lang) })}</p>
      ) : (
        <>
          <p class="lead">{t("eatPick", { when: dayLabel(day, lang), time: mealLabel(part, lang, from) })}</p>
          {inWeChat() && (
            <>
              <p class="note">{t("eatWeChat")}</p>
              <CopyButton text={`${location.origin}${eat}`} label={t("eatCopy")} />
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
