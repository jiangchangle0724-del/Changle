// "Add to calendar", under the ticket, for everyone. An iPhone, an iPad or a
// Mac opens the gathering's calendar file in its own Calendar; everything else goes to Google
// Calendar, where most Android phones keep theirs. The other way is the line under the button.
// Inside WeChat neither opens, so there the button says how to get to a browser.
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { BASE } from "../../base";
import { googleCalendarUrl, homeZone, isNamed, spotOnce } from "../../engine";
import { t } from "../i18n";
import { IconCalendar, inWeChat, useLang } from "./common";
import type { View } from "./view";

/** iPadOS calls itself a Mac; a Mac opens the file in Calendar too. */
const onApple = (): boolean => /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);

/** `second`: something else is the main thing to do here (someone who isn't coming yet), so this is one plain button. `beside`: the other button of its row; `under`: what stands under the two. `once`: it is every week, and this is a guest, who is told that adding it once is enough (the host's switch says so itself). */
export function AddToCalendar({ view: { state, set, turn, say, regular, said, where: spot }, second = false, beside, under, once = false }: { view: View; second?: boolean; beside?: ComponentChildren; under?: ComponentChildren; once?: boolean }) {
  useLang();
  const look = `btn ${second ? "btn-white" : "btn-ink"} btn-lg`;
  const [stuck, setStuck] = useState(false);
  if (!set) return null;
  const { day, part, at, from, to } = set;
  // (somebody who comes just this once has this one in their calendar, and no other)
  const alone = once && !regular && said === true;
  const weekly = !!state.weekly && !alone;
  // where it is, as the page says it; every week, where they always are
  const at0 = weekly ? state.spot : spotOnce(state, turn);
  const where = at0 && isNamed(at0) ? at0.name : !weekly && spot?.kind === "known" ? spot.name : undefined;
  // (what was chosen in 随便 only the page knows: it says so to the server for this one file)
  const asked = new URLSearchParams({ ...(alone ? { alone: "1" } : {}), ...(where && at0 && !isNamed(at0) ? { where } : {}) }).toString();
  const file = `${BASE}/api/e/${state.code}/calendar.ics${asked && `?${asked}`}`;
  const google = googleCalendarUrl({ code: state.code, title: state.title, day, part, setAt: at, from, to, hours: state.hours?.[part], where, weekly: weekly ? homeZone(state.places) : undefined }, say.tz);
  const every = once && !alone && !second && <p class="set-hint">{t("calWeekly")}</p>;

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
        {under}
        {every}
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
      {under}
      {!second && (
        <div class="set-cal-line">
          {every}
          <a class="link-btn" href={apple ? google : file} {...(apple ? elsewhere : {})}>
            {t(apple ? "calGoogle" : "calFile")}
          </a>
        </div>
      )}
    </div>
  );
}
