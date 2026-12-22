// The owner's page: what people used in the last 30 days, what they wrote, what they answered and what those who joined
// the statistics spend. Totals only: nothing here says who (src/server/owner). The words people sent come first, being
// what can be acted on; then what is used, where new people came from, the survey, and the statistics to export.
import { useEffect, useState } from "preact/hooks";
import type { Ask } from "../../../src/app/door";
import type { SurveyTotals } from "../../../src/server/survey-schema";
import { getLang, t, type Key } from "../i18n";
import { BarList } from "./bars";
import { Note, Shell, todayHere, useLang } from "./common";
import { dayText } from "./meters";
import { OwnerResearch } from "./Research";
import { OwnerSurvey } from "./Survey";
import { USAGE_EVENTS, type UsageEvent } from "./usage";

type Usage = { day: string; event: UsageEvent; source: string; n: number };
type Line = { day: string; text: string; contact: string; lang: string; version: string };
const EVENT_LABEL: Record<UsageEvent, Key> = {
  "vault-opened": "usageVault", "import-saved": "usageImport", "sort-done": "usageSort", "lines-opened": "usageLines", ask: "usageAsk",
  "budget-set": "usageBudget", "goal-set": "usageGoal", "review-opened": "usageReview", "report-opened": "usageReport",
  "export-done": "usageExport", "feedback-sent": "usageFeedback", signup: "usageSignup", "survey-done": "usageSurvey", "research-joined":"usageResearchJoined", "research-left":"usageResearchLeft",
};
/** Names in a sentence, one after another. */
export const listed = (names: readonly string[]): string => names.join(getLang() === "zh" ? "、" : ", ");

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
  const today = todayHere(), usage = answer?.usage ?? [];
  const add = (rows: readonly Usage[]): number => rows.reduce((n, row) => n + row.n, 0);
  const of = (event: UsageEvent): number => add(usage.filter((row) => row.event === event));
  const used = USAGE_EVENTS.map((event) => ({ event, n: of(event) })).sort((a, b) => b.n - a.n), never = used.filter((u) => u.n === 0);
  const sources = new Map<string, number>();
  const days = new Map<string, Usage[]>();
  for (const row of usage) {
    if (row.event === "signup") sources.set(row.source, (sources.get(row.source) ?? 0) + row.n);
    days.set(row.day, [...(days.get(row.day) ?? []), row]);
  }
  return <Shell back={back} heading="ownerTitle">
    <p class="hint">{t("ownerIntro")}</p>
    {problem && <Note tone="error">{t("ownerFailed")}</Note>}
    {!answer && loading && <p class="hint" role="status">{t("working")}</p>}
    {answer && <>
      <dl class="privacy-counts">
        {([["usageVault", of("vault-opened")], ["usageImport", of("import-saved")], ["usageSignup", of("signup")], ["ownerWords", answer.feedback.length]] as const).map(([key, n]) => <div key={key}><dt>{t(key)}</dt><dd>{n}</dd></div>)}
      </dl>
      <section class="panel" aria-labelledby="owner-feedback">
        <h2 class="sub" id="owner-feedback">{t("ownerFeedback")}</h2>
        {answer.feedback.length ? <ol class="owner-feedback">{answer.feedback.map((line, i) => <li key={i}>
          <p class="feedback-words">{line.text}</p>
          {line.contact && <p class="feedback-words">{t("ownerContact", { contact: line.contact })}</p>}
          <p class="hint"><time dateTime={line.day}>{dayText(line.day, today)}</time>{` · ${line.lang === "zh" ? t("chinese") : t("english")} · ${line.version}`}</p>
        </li>)}</ol> : <p class="hint">{t("ownerEmpty")}</p>}
      </section>
      <section class="panel" aria-labelledby="owner-usage">
        <h2 class="sub" id="owner-usage">{t("ownerUsage")}</h2>
        {usage.length > 0 ? <BarList rows={used.filter((u) => u.n > 0).map(({ event, n }) => ({ key: event, name: t(EVENT_LABEL[event]), said: String(n), n }))} /> : <p class="hint">{t("ownerEmpty")}</p>}
        {usage.length > 0 && never.length > 0 && <p class="hint">{t("ownerNever", { names: listed(never.map((u) => t(EVENT_LABEL[u.event]))) })}</p>}
        {days.size > 0 && <details class="chart-details"><summary>{t("ownerDaily")}</summary><dl class="owner-days">
          {[...days].sort(([a], [b]) => (a < b ? 1 : -1)).map(([day, rows]) => <div key={day}><dt>{dayText(day, today)}</dt><dd>{listed(rows.map((row) => `${t(EVENT_LABEL[row.event])} ${row.n}`))}</dd></div>)}
        </dl></details>}
      </section>
      <section class="panel" aria-labelledby="owner-sources">
        <h2 class="sub" id="owner-sources">{t("ownerSources")}</h2>
        {sources.size ? <BarList rows={[...sources].sort((a, b) => b[1] - a[1]).map(([source, n]) => ({ key: source, name: source || t("ownerDirect"), said: String(n), n }))} /> : <p class="hint">{t("ownerEmpty")}</p>}
      </section>
      {answer.survey && <OwnerSurvey survey={answer.survey} />}
      <OwnerResearch ask={ask} signedOut={signedOut} />
    </>}
    <button type="button" class="btn btn-quiet" disabled={loading} onClick={() => void load()}>{t(loading ? "working" : "ownerRefresh")}</button>
  </Shell>;
}
