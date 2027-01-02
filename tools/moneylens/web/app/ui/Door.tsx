// The door: what this is, and the way in. Shown to whoever is not signed in, and fetched with the question whether they are
// (App.tsx, `arrive`), so that it is there when the answer comes.
import { t, type Key } from "../door-words";
import { DoorArt } from "./art";
import { Note, Title, useLang } from "./common";
import { MARK, Sign, signOf } from "./glyphs";
import { installed } from "./install";

/** What it does, for whoever is here for the first time. */
const OFFERS = [["outImport", "outImportWhy", MARK.export], ["outSee", "outSeeWhy", signOf("investing")], ["outSafe", "outSafeWhy", MARK.lock]] as const;

export function Door({ note }: { note?: Key }) {
  useLang();
  return (
    <section class="hero door">
      <DoorArt />
      <div class="door-words">
        <Title>{t("outTitle")}</Title>
        <p class="lead">{t("outLead")}</p>
        {note && <Note tone={note === "outLeft" ? "plain" : "warn"}>{t(note)}</Note>}
        <a class="btn btn-primary btn-lg btn-block" href="/enter">
          {t("signIn")}
        </a>
        {installed() && <p class="hint">{t("signInSafari")}</p>}
        {/* (it is by invitation still: anyone can look at the demo, made-up figures, in this tab, and is shown round it: Tour.tsx) */}
        <a class="btn btn-quiet btn-lg btn-block" href="/demo#tour">{t("dashSeeDemo")}</a>
        <p class="hint">{t("outBeta")}</p>
      </div>
      <ul class="points">
        {OFFERS.map(([what, why, sign]) => <li key={what}><Sign d={sign} /><div><strong>{t(what)}</strong><small>{t(why)}</small></div></li>)}
      </ul>
    </section>
  );
}
