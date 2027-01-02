// 加到日历: a link to a day (.ics), which Safari puts over the page with a button that adds it to the phone's calendar. In the app
// on an iPhone's home screen such a link once did nothing, though it asked for the file. Given the day as a file the page has
// made, that app has put it over the page each time it was tried (T239: scripts/ios/plays/ways.mjs, app.mjs).
import { downloads, t } from "../i18n";
import { IconCalendar } from "./common";

export const ToCalendar = ({ ics, class: looks }: { ics: string; class: string }) => (
  <a
    class={looks}
    href={ics}
    onClick={(event) => {
      if (downloads()) return;
      event.preventDefault();
      void handOver(ics);
    }}
  >
    <IconCalendar />
    {t("opensCalendar")}
  </a>
);

async function handOver(ics: string): Promise<void> {
  const answer = await fetch(ics).catch(() => null);
  if (!answer?.ok) return;
  const day = URL.createObjectURL(await answer.blob());
  location.assign(day);
  setTimeout(() => URL.revokeObjectURL(day), 60_000);
}
