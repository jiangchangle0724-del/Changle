// "Add to calendar", under the ticket, for everyone. An iPhone, an iPad or a
// Mac opens the gathering's calendar file in its own Calendar; everything else goes to Google
// Calendar, where most Android phones keep theirs. The other way is the line under the button.
// Inside WeChat neither opens, so there the button says how to get to a browser.
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { BASE } from "../../base";
import { googleCalendarUrl, isNamed } from "../../engine";
import type { EventState } from "../../engine";
import { t } from "../i18n";
import { IconCalendar, inWeChat, useLang } from "./common";

/** iPadOS calls itself a Mac; a Mac opens the file in Calendar too. */
const onApple = (): boolean => /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);

/** `where`: where it is, as the page says it. `second`: something else is the main thing to do here (someone who isn't coming yet), so this is one plain button. `beside`: the other button of its row. */
export function AddToCalendar({ state, where, second = false, beside }: { state: EventState; where?: string; second?: boolean; beside?: ComponentChildren }) {
  useLang();
  const look = `btn ${second ? "btn-white" : "btn-ink"} btn-lg`;
  const [stuck, setStuck] = useState(false);
  if (!state.settled) return null;
  const { day, part, at, from, to } = state.settled;
  // (what was chosen in 随便 only the page knows: it says so to the server for this one file)
  const file = `${BASE}/api/e/${state.code}/calendar.ics${where && state.spot && !isNamed(state.spot) ? `?${new URLSearchParams({ where })}` : ""}`;
  const google = googleCalendarUrl({ code: state.code, title: state.title, day, part, setAt: at, from, to, hours: state.hours?.[part], where });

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
      {!second && (
        <a class="link-btn" href={apple ? google : file} {...(apple ? elsewhere : {})}>
          {t(apple ? "calGoogle" : "calFile")}
        </a>
      )}
    </div>
  );
}
