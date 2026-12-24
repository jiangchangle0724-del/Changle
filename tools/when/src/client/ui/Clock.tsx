// 看哪里的时间: a call between places is read by the clock where the phone is (engine/call.ts). Someone
// whose phone is set to another place, or who wants to see what the others see, reads it by one of
// theirs. It changes what is on this phone's page and nothing else.
import { CITY_BY_ID, thereShort, timeName, wallAt } from "../../engine";
import type { EventState } from "../../engine";
import { t } from "../i18n";
import { IconCheck, Sheet, useLang } from "./common";

/** `own`: the zone this phone is in; `at`: the one the page is read by now. */
export function ClockSheet({ state, own, at, onPick, onClose }: { state: EventState; own: string; at: string; onPick: (tz: string) => void; onClose: () => void }) {
  const lang = useLang();
  const now = Date.now();
  const cities = (state.places ?? []).map((id) => CITY_BY_ID[id]).filter(Boolean);
  // the phone's own first, then the places as they come, one line for each zone
  const zones = [...new Set([own, ...cities.map((city) => city.tz)])];
  return (
    <Sheet title={t("clockTitle")} onClose={onClose}>
      <p class="hint">{t("clockHint")}</p>
      <ul class="rows">
        {zones.map((tz) => {
          const names = cities.filter((city) => city.tz === tz).map((city) => city[lang]);
          const wall = wallAt(tz, now);
          return (
            <li key={tz}>
              <button type="button" class="row-btn row-clock" aria-pressed={tz === at} onClick={() => onPick(tz)}>
                <span>
                  <b>{names.join(lang === "zh" ? "、" : ", ") || timeName(tz, lang)}</b>
                  <small>
                    {t("clockNow", { when: thereShort({ day: wall.day, from: wall.minutes }, lang) })}
                    {tz === own && ` · ${t("clockHere")}`}
                  </small>
                </span>
                {tz === at && <IconCheck size={22} />}
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
