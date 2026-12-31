// 告诉温村好物 (T201, src/engine/reports.ts): something's wrong with a shop, a good of it, or an order it doesn't answer about: what,
// a few words, and how to be answered. For the site's owner; the shop hears nothing of it.
import "../i18n-report";
import { useState } from "preact/hooks";
import { REPORT_REACH, REPORT_WHYS, REPORT_WORDS, type ReportWhy } from "../../engine/reports";
import { ApiFail, sendReport } from "../api";
import { t, type Key } from "../i18n";
import { IconCheck, Sheet } from "./common";
import type { ReportAbout } from "./ReportDoor";

export const WHY_WORDS: Record<ReportWhy, Key> = { fake: "rpFake", scam: "rpScam", photos: "rpPhotos", unsafe: "rpUnsafe", rude: "rpRude", silent: "rpNoWord", other: "rpOther" };

export function ReportSheet({ about, name, onClose }: { about: ReportAbout; name: string; onClose: () => void }) {
  const silent = "order" in about;
  const [why, setWhy] = useState<ReportWhy | null>(silent ? "silent" : null);
  const [words, setWords] = useState("");
  const [reach, setReach] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  const [sent, setSent] = useState(false);

  async function send() {
    if (!why) return setProblem("rpNeedWhy");
    if (why === "other" && !words.trim()) return setProblem("rpNeedWords");
    setBusy(true);
    setProblem(null);
    try {
      await sendReport(about, { why, words, reach });
      setSent(true);
    } catch (e) {
      const code = e instanceof ApiFail ? e.code : "failed";
      setProblem(code === "limit" ? "rpLimit" : code === "network" ? "netDown" : "failed");
    }
    setBusy(false);
  }

  if (sent)
    return (
      <Sheet title={t("rpThanks")} onClose={onClose}>
        <p>{t("rpThanksLine")}</p>
      </Sheet>
    );
  return (
    <Sheet
      title={t("rpTitle")}
      onClose={onClose}
      footer={
        <>
          {problem && (
            <p class="problem" role="alert">
              {t(problem)}
            </p>
          )}
          <button type="button" class="btn btn-primary btn-block" disabled={busy} aria-busy={busy} onClick={() => void send()}>
            {t("rpSend")}
          </button>
        </>
      }
    >
      <div class="stack">
        <strong>{name}</strong>
        <p class="hint">{t("rpLead")}</p>
        <fieldset class="issue-set">
          <legend class="field-label">{t("rpWhat")}</legend>
          {REPORT_WHYS.filter((one) => one !== "silent" || silent).map((one) => (
            <label key={one} class="choice choice-tick">
              <input
                type="radio"
                name="report-why"
                value={one}
                checked={why === one}
                onChange={() => {
                  setWhy(one);
                  setProblem(null);
                }}
              />
              <span class="tick" aria-hidden="true">
                <IconCheck size={14} />
              </span>
              <span>{t(WHY_WORDS[one])}</span>
            </label>
          ))}
        </fieldset>
        <label class="field">
          <span class="field-label">{t(why === "other" ? "rpWordsMust" : "rpWords")}</span>
          <textarea name="report-words" rows={3} maxLength={REPORT_WORDS} value={words} onInput={(event) => setWords(event.currentTarget.value)} />
        </label>
        <label class="field">
          <span class="field-label">{t("rpReach")}</span>
          <input type="text" name="report-reach" maxLength={REPORT_REACH} autocomplete="off" value={reach} onInput={(event) => setReach(event.currentTarget.value)} />
          <span class="hint">{t("rpReachHint")}</span>
        </label>
      </div>
    </Sheet>
  );
}
