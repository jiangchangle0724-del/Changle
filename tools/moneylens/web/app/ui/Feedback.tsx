import { useEffect, useState } from "preact/hooks";
import type { Ask } from "../../../src/app/door";
import { getLang, t, type Key } from "../i18n";
import { appVersion } from "../legal";
import { Note, Shell, useLang } from "./common";
import { countUsage, USAGE_EVENTS, type UsageEvent } from "./usage";
import { OwnerSurvey } from "./Survey";
import { OwnerResearch } from "./Research";
import type { SurveyTotals } from "../../../src/server/survey-schema";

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
    {done ? <Note tone="done">{t("feedbackThanks")}</Note> : <form class="feedback-form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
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

type Usage = { day: string; event: UsageEvent; source: string; n: number };
type Line = { day: string; text: string; contact: string; lang: string; version: string };
const EVENT_LABEL: Record<UsageEvent, Key> = {
  "vault-opened": "usageVault", "import-saved": "usageImport", "sort-done": "usageSort", "lines-opened": "usageLines",
  "budget-set": "usageBudget", "goal-set": "usageGoal", "review-opened": "usageReview", "report-opened": "usageReport",
  "export-done": "usageExport", "feedback-sent": "usageFeedback", signup: "usageSignup", "survey-done": "usageSurvey", "research-joined":"usageResearchJoined", "research-left":"usageResearchLeft",
};

export function Owner({ ask, back, signedOut }: { ask: Ask; back: () => void; signedOut: () => void }) {
  useLang();
  const [answer, setAnswer] = useState<{ usage: Usage[]; feedback: Line[]; survey?: SurveyTotals } | null>(null);
  const [problem, setProblem] = useState(false);
  const [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true); setProblem(false);
    const result = await ask("owner");
    setLoading(false);
    if (result?.status === 401) return signedOut();
    if (result?.status !== 200 || result.json.ok !== true || !Array.isArray(result.json.usage) || !Array.isArray(result.json.feedback)) return setProblem(true);
    setAnswer({ usage: result.json.usage as Usage[], feedback: result.json.feedback as Line[], survey: result.json.survey as SurveyTotals | undefined });
  };
  useEffect(() => { void load(); }, [ask]);
  const sources = new Map<string, number>();
  for (const row of answer?.usage ?? []) if (row.event === "signup") sources.set(row.source, (sources.get(row.source) ?? 0) + row.n);
  return <Shell back={back} heading="ownerTitle">
    <p class="lead">{t("ownerIntro")}</p>
    <button type="button" class="btn btn-quiet" disabled={loading} onClick={() => void load()}>{t(loading ? "working" : "ownerRefresh")}</button>
    {problem && <Note tone="error">{t("ownerFailed")}</Note>}
    {answer && <>
      <OwnerResearch ask={ask} signedOut={signedOut} />
      {answer.survey && <OwnerSurvey survey={answer.survey} />}
      <section class="owner-section"><h2 class="sub">{t("ownerUsage")}</h2>
        <div class="table-wrap"><table class="sample owner-table"><thead><tr><th scope="col">{t("ownerEvent")}</th><th scope="col">{t("ownerTotal")}</th></tr></thead>
          <tbody>{USAGE_EVENTS.map((event) => <tr key={event}><th scope="row">{t(EVENT_LABEL[event])}</th><td>{answer.usage.filter((row) => row.event === event).reduce((n, row) => n + row.n, 0)}</td></tr>)}</tbody>
          <tfoot><tr><th scope="row">{t("ownerTotal")}</th><td>{answer.usage.reduce((n, row) => n + row.n, 0)}</td></tr></tfoot></table></div>
        <details><summary>{t("ownerDaily")}</summary><div class="table-wrap"><table class="sample owner-table"><thead><tr><th scope="col">{t("ownerDay")}</th><th scope="col">{t("ownerEvent")}</th><th scope="col">{t("ownerTotal")}</th></tr></thead><tbody>{answer.usage.map((row, i) => <tr key={i}><td>{row.day}</td><td>{t(EVENT_LABEL[row.event])}</td><td>{row.n}</td></tr>)}</tbody></table></div></details>
      </section>
      <section class="owner-section"><h2 class="sub">{t("ownerSources")}</h2>{sources.size ? <div class="table-wrap"><table class="sample owner-table"><thead><tr><th scope="col">{t("ownerSource")}</th><th scope="col">{t("ownerTotal")}</th></tr></thead><tbody>{[...sources].map(([source, n]) => <tr key={source}><th scope="row">{source || t("ownerDirect")}</th><td>{n}</td></tr>)}</tbody></table></div> : <p>{t("ownerEmpty")}</p>}</section>
      <section class="owner-section"><h2 class="sub">{t("ownerFeedback")}</h2>{answer.feedback.length ? <ol class="owner-feedback">{answer.feedback.map((line, i) => <li class="panel" key={i}><p class="hint"><time>{line.day}</time>{" · "}{line.lang}{" · "}{line.version}</p><p class="feedback-words">{line.text}</p>{line.contact && <p class="feedback-words">{t("ownerContact", { contact: line.contact })}</p>}</li>)}</ol> : <p>{t("ownerEmpty")}</p>}</section>
    </>}
  </Shell>;
}
