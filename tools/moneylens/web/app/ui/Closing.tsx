// MoneyLens closing (ADM-5), as a person is told it. From the day the operator sets a closing day (gate.ts, `closing`),
// every screen of a signed-in device says from when everything kept here is deleted, and how to export it first: with
// the vault open, a button to Privacy and data; without it, that opening it is the way there. No new vault is begun
// meanwhile, so the screen that would make one says so instead. Everything goes at that day, and never sooner than
// sixty days after the server first saw it set (the Terms, 7; src/server/registry.ts, `closingSeen`).
import type { ComponentChildren } from "preact";
import { getLang, t } from "../i18n";
import { Note, spaced, Title, useLang } from "./common";

/** The closing day as it was set: a day in Vancouver (gate.ts, `closingOf`), in the page's language, wherever the device is. */
const dayOf = (at: number): string =>
  spaced(new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: "America/Vancouver" }).format(new Date(at)));

/** The notice on a signed-in screen while MoneyLens is closing. `open`: this device has the vault open, and can go export. */
export function ClosingNotice({ at, open, exportData }: { at: number; open: boolean; exportData: () => void }) {
  useLang();
  const past = Date.now() >= at;
  return (
    <div class="closing">
      <Note tone="warn">{t(past ? "closingDone" : "closingOn", { day: dayOf(at) })}</Note>
      {!past && <p class="hint">{t(open ? "closingExport" : "closingOpenToExport")}</p>}
      {open && (
        <button type="button" class="btn btn-quiet" onClick={exportData}>
          {t("closingExportGo")}
        </button>
      )}
    </div>
  );
}

/** Where a new vault would be begun, while MoneyLens is closing: what is happening, and the way out (`out`). */
export function ClosingNoNew({ at, out }: { at: number; out: ComponentChildren }) {
  useLang();
  return (
    <section class="hero">
      <Title>{t("closingNewTitle")}</Title>
      <Note tone="warn">{t(Date.now() >= at ? "closingDone" : "closingOn", { day: dayOf(at) })}</Note>
      <p class="lead">{t("closingNoNew")}</p>
      <div class="ways-out">{out}</div>
    </section>
  );
}
