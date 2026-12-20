import { useEffect, useState } from "preact/hooks";
import type { Ask } from "../../../src/app/door";
import { t, type Key } from "../i18n";
import { Note, Shell, useLang } from "./common";
import { USAGE_EVENTS, type UsageEvent } from "./usage";
import { OwnerSurvey } from "./Survey";
import { OwnerResearch } from "./Research";
import type { SurveyTotals } from "../../../src/server/survey-schema";

type Usage = { day: string; event: UsageEvent; source: string; n: number };
type Line = { day: string; text: string; contact: string; lang: string; version: string };
const EVENT_LABEL: Record<UsageEvent, Key> = {
  "vault-opened": "usageVault", "import-saved": "usageImport", "sort-done": "usageSort", "lines-opened": "usageLines", ask: "usageAsk",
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
