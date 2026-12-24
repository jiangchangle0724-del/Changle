// "Add to calendar", under the ticket, for everyone. An iPhone, an iPad or a
// Mac opens the gathering's calendar file in its own Calendar; everything else goes to Google
// Calendar, where most Android phones keep theirs. The other way is the line under the button.
// Inside WeChat neither opens, so there the button says how to get to a browser.
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { BASE } from "../../base";
import { googleCalendarUrl, homeZone, isNamed } from "../../engine";
import { t } from "../i18n";
import { IconCalendar, inWeChat, useLang } from "./common";
import type { View } from "./view";

/** iPadOS calls itself a Mac; a Mac opens the file in Calendar too. */
const onApple = (): boolean => /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);

/** `second`: something else is the main thing to do here (someone who isn't coming yet), so this is one plain button. `beside`: the other button of its row; `under`: what changes what both of them do. */
export function AddToCalendar({ view: { state, set, say, where: spot }, second = false, beside, under }: { view: View; second?: boolean; beside?: ComponentChildren; under?: ComponentChildren }) {
  useLang();
  const look = `btn ${second ? "btn-white" : "btn-ink"} btn-lg`;
  const [stuck, setStuck] = useState(false);
  if (!set) return null;
  const { day, part, at, from, to } = set;
  // where it is, as the page says it
  const where = spot?.kind === "known" ? spot.name : undefined;
  // (what was chosen in 随便 only the page knows: it says so to the server for this one file)
  const file = `${BASE}/api/e/${state.code}/calendar.ics${where && state.spot && !isNamed(state.spot) ? `?${new URLSearchParams({ where })}` : ""}`;
  const google = googleCalendarUrl({ code: state.code, title: state.title, day, part, setAt: at, from, to, hours: state.hours?.[part], where, weekly: state.weekly ? homeZone(state.places) : undefined }, say.tz);
  // (a call that is every week is in the calendar every week; the host's switch says so itself)
  const once = under || (state.weekly && !second && <p class="set-hint">{t("calWeekly")}</p>);

  if (inWeChat())
    return (
      <>
        <div class="set-rest">
          <button type="button" class={look} onClick={() => setStuck(true)}>
            <IconCalendar size={20} />
            {t("calAdd")}
          </button>
          {beside}
        </div>
        {stuck && (
          <p class="set-stuck" role="status">
            {t("calWeChat")}
          </p>
        )}
        {once}
      </>
    );

  const apple = onApple();
  const elsewhere = { target: "_blank", rel: "noopener" };
  return (
    <div class="set-cal">
      <div class="set-rest">
        <a class={look} href={apple ? file : google} {...(apple ? {} : elsewhere)}>
          <IconCalendar size={20} />
          {t("calAdd")}
        </a>
        {beside}
      </div>
      {once}
      {!second && (
        <a class="link-btn" href={apple ? google : file} {...(apple ? elsewhere : {})}>
          {t(apple ? "calGoogle" : "calFile")}
        </a>
      )}
    </div>
  );
}
