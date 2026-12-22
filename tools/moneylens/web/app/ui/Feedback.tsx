import { useState } from "preact/hooks";
import type { Ask } from "../../../src/app/door";
import { getLang, t, type Key } from "../i18n";
import { appVersion } from "../legal";
import { Note, Shell, useLang } from "./common";
import { SavedMark } from "./SavedMark";
import { countUsage } from "./usage";

export function Feedback({ ask, back, signedOut }: { ask: Ask; back: () => void; signedOut: () => void }) {
  useLang();
  const [text, setText] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);
  const submit = async () => {
    if (busy || !text.trim()) return;
    setBusy(true); setProblem(null);
    const answer = await ask("feedback", { text: text.trim(), contact: contact.trim(), lang: getLang(), version: appVersion() });
    setBusy(false);
    if (answer?.status === 401) return signedOut();
    if (answer?.status === 200 && answer.json.ok === true) { countUsage("feedback-sent"); setText(""); setContact(""); setDone(true); }
    else setProblem(answer?.status === 429 ? "feedbackCap" : "feedbackFailed");
  };
  return <Shell back={back} heading="feedbackTitle">
    {done ? <section class="hero">
      <SavedMark />
      <p class="lead" role="status">{t("feedbackThanks")}</p>
      <button type="button" class="btn btn-primary btn-lg btn-block" onClick={back}>{t("importDone")}</button>
    </section> : <form class="feedback-form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <p id="feedback-note">{t("feedbackNote")}</p>
      <label class="field" for="feedback-text"><span class="field-label">{t("feedbackText")}</span>
        <textarea id="feedback-text" required minLength={1} maxLength={1000} value={text} onInput={(e) => setText(e.currentTarget.value)} aria-describedby="feedback-note" disabled={busy} /></label>
      <label class="field" for="feedback-contact"><span class="field-label">{t("feedbackContact")}</span>
        <input id="feedback-contact" maxLength={100} value={contact} onInput={(e) => setContact(e.currentTarget.value)} autoComplete="off" disabled={busy} /></label>
      {problem && <Note tone="error">{t(problem)}</Note>}
      <button type="submit" class="btn btn-primary" disabled={busy || !text.trim()}>{t(busy ? "working" : "feedbackSend")}</button>
    </form>}
  </Shell>;
}
