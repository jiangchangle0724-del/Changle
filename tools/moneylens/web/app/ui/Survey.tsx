import { Fragment } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { Ask } from "../../../src/app/door";
import { SURVEY, SHOWN_FROM, type Answers, type Question, type SurveyTotals } from "../../../src/server/survey-schema";
import { t, type Key } from "../i18n";
import { BarList } from "./bars";
import { Note, Shell, todayHere, useLang } from "./common";
import { dayText } from "./meters";
import { SavedMark } from "./SavedMark";
import { countUsage } from "./usage";

const LABELS = {
  "age": {
    "19-24": "survey_age_19_24",
    "25-34": "survey_age_25_34",
    "35-44": "survey_age_35_44",
    "45-54": "survey_age_45_54",
    "55-64": "survey_age_55_64",
    "65+": "survey_age_65_"
  },
  "work": {
    "student": "survey_work_student",
    "employed": "survey_work_employed",
    "business": "survey_work_business",
    "freelance": "survey_work_freelance",
    "retired": "survey_work_retired",
    "caring": "survey_work_caring",
    "looking": "survey_work_looking",
    "other": "survey_work_other"
  },
  "household": {
    "1": "survey_household_1",
    "2": "survey_household_2",
    "3": "survey_household_3",
    "4": "survey_household_4",
    "5+": "survey_household_5_"
  },
  "home": {
    "rented": "survey_home_rented",
    "owned": "survey_home_owned",
    "family": "survey_home_family",
    "other": "survey_home_other"
  },
  "city": {
    "vancouver": "survey_city_vancouver",
    "burnaby": "survey_city_burnaby",
    "richmond": "survey_city_richmond",
    "surrey": "survey_city_surrey",
    "tricities": "survey_city_tricities",
    "northwest": "survey_city_northwest",
    "newwest": "survey_city_newwest",
    "delta": "survey_city_delta",
    "langley": "survey_city_langley",
    "otherbc": "survey_city_otherbc"
  },
  "income": {
    "under40": "survey_income_under40",
    "40-69": "survey_income_40_69",
    "70-99": "survey_income_70_99",
    "100-149": "survey_income_100_149",
    "150-199": "survey_income_150_199",
    "200+": "survey_income_200_"
  },
  "gender": {
    "woman": "survey_gender_woman",
    "man": "survey_gender_man",
    "another": "survey_gender_another"
  },
  "wants": {
    "bank": "survey_wants_bank",
    "ai": "survey_wants_ai",
    "family": "survey_wants_family",
    "alipay": "survey_wants_alipay",
    "investments": "survey_wants_investments",
    "reminders": "survey_wants_reminders",
    "tax": "survey_wants_tax",
    "other": "survey_wants_other"
  },
  "price": {
    "5": "survey_price_5",
    "free": "survey_price_free",
    "2-3": "survey_price_2_3",
    "8-10": "survey_price_8_10",
    "more": "survey_price_more"
  },
  "recommend": {
    "0": "survey_recommend_0",
    "1": "survey_recommend_1",
    "2": "survey_recommend_2",
    "3": "survey_recommend_3",
    "4": "survey_recommend_4",
    "5": "survey_recommend_5",
    "6": "survey_recommend_6",
    "7": "survey_recommend_7",
    "8": "survey_recommend_8",
    "9": "survey_recommend_9",
    "10": "survey_recommend_10"
  }
} as const;
export const questionLabel = (q: Question): string => t(("survey_" + q) as Key);
export const choiceLabel = (q: Question, choice: string): string => t((LABELS[q] as Record<string, Key>)[choice]!);
/** The page's own order: what a person wants of it first, being what they came to say; who they are last. */
const ORDER: readonly Question[] = ["wants", "recommend", "price", "age", "gender", "work", "household", "home", "city", "income"];
/** The first of the questions about the person. */
const ABOUT: Question = "age";
const picked = (answers: Answers, q: Question): string[] => { const a = answers[q]; return Array.isArray(a) ? a : a ? [a] : []; };
type Saved = {answers: Answers; day: string | null; invite: boolean};

function useSurvey(ask: Ask, signedOut: () => void) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [problem, setProblem] = useState(false);
  const load = async () => {
    setProblem(false);
    const result = await ask("survey", {});
    if (result?.status === 401) return signedOut();
    if (result?.status === 200 && result.json.ok) setSaved(result.json as unknown as Saved);
    else setProblem(true);
  };
  useEffect(() => { void load(); }, [ask]);
  return {saved, setSaved, problem, load};
}

export function Survey({ask, back, signedOut, research}: {ask: Ask; back: () => void; signedOut: () => void; research?: () => void}) {
  useLang();
  const {saved, problem, load} = useSurvey(ask, signedOut);
  const [answers, setAnswers] = useState<Answers>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { if (saved) setAnswers(saved.answers); }, [saved]);
  const submit = async () => {
    if (busy || !saved) return;
    setBusy(true); setFailed(false);
    const result = await ask("survey/save", {answers});
    setBusy(false);
    if (result?.status === 401) return signedOut();
    if (result?.status === 200 && result.json.ok) { countUsage("survey-done"); setDone(true); }
    else setFailed(true);
  };
  const count = ORDER.filter((q) => picked(answers, q).length).length;
  /** An answer pressed is taken, in place of the one there was; pressed again, it is taken back. */
  const choose = (q: Question, choice: string): void => {
    const now = picked(answers, q), on = now.includes(choice);
    if (q !== "wants") return setAnswers({ ...answers, [q]: on ? undefined : choice });
    const wants = on ? now.filter((c) => c !== choice) : [...now, choice];
    setAnswers({ ...answers, wants, ...(wants.includes("other") ? {} : { other: undefined }) });
  };
  return <Shell heading="surveyTitle" back={back}>
    {!done && <><p>{t("surveyIntro")}</p><p class="hint">{t("surveyFuture")}</p></>}
    {problem && <><Note tone="error">{t("surveyLoadFailed")}</Note><button class="btn btn-quiet" onClick={() => void load()}>{t("retry")}</button></>}
    {done ? <section class="hero">
      <SavedMark />
      <p class="lead" role="status">{t("surveyThanks")}</p>
      <button type="button" class="btn btn-primary btn-lg btn-block" onClick={back}>{t("importDone")}</button>
      {research && <ResearchOffer ask={ask} open={research} />}
    </section> : !saved ? !problem && <p role="status">{t("working")}</p> :
      <form class="survey-form" onSubmit={e => {e.preventDefault(); void submit();}}>
        {ORDER.map((q) => {
          const now = picked(answers, q);
          return <Fragment key={q}>
            {q === ABOUT && <p class="survey-about">{t("surveyAbout")}</p>}
            <section class="panel survey-question" role="group" aria-labelledby={`survey-${q}`}>
              <h2 class="sub" id={`survey-${q}`}>{questionLabel(q)}</h2>
              <div class={q === "recommend" ? "survey-scale" : "chips"}>
                {SURVEY[q].map((choice) => <button type="button" key={choice} class="btn btn-small chip" value={choice} aria-pressed={now.includes(choice)}
                  disabled={busy || (q === "wants" && now.length >= 3 && !now.includes(choice))} onClick={() => choose(q, choice)}>{choiceLabel(q, choice)}</button>)}
              </div>
              {q === "recommend" && <p class="survey-ends hint" aria-hidden="true"><span>{t("surveyUnlikely")}</span><span>{t("surveyLikely")}</span></p>}
              {q === "wants" && now.includes("other") && <label class="field" for="survey-other"><span class="field-label">{t("surveyOther")}</span>
                <input id="survey-other" autoComplete="off" value={answers.other ?? ""} onInput={e => setAnswers({...answers,other:[...e.currentTarget.value].slice(0,100).join("")})} aria-describedby="survey-other-note" />
                <span class="hint" id="survey-other-note">{t("surveyOtherNote")}</span></label>}
            </section>
          </Fragment>;
        })}
        {failed && <Note tone="error">{t("surveyFailed")}</Note>}
        {/* (in sight all the way down: whoever has answered enough can stop) */}
        <div class="consent-go survey-go">
          <p class="hint" role="status">{t("surveyCount", { n: count, of: ORDER.length })}</p>
          <button type="submit" class="btn btn-primary btn-lg btn-block" disabled={busy}>{t(busy ? "working" : "surveySave")}</button>
        </div>
      </form>}
  </Shell>;
}

export function SurveyPrivacy({ask, signedOut, edit}: {ask: Ask; signedOut: () => void; edit?: () => void}) {
  useLang();
  const {saved,setSaved,problem,load} = useSurvey(ask,signedOut);
  const [busy,setBusy] = useState(false);
  const [deleted,setDeleted] = useState(false);
  const [failed,setFailed] = useState(false);
  const remove = async () => {
    if (busy) return;
    setBusy(true);setFailed(false);
    const result = await ask("survey/delete", {});
    setBusy(false);
    if (result?.status === 401) return signedOut();
    if (result?.status === 200 && result.json.ok) { setSaved({answers:{},day:null,invite:false});setDeleted(true); }
    else setFailed(true);
  };
  return <section class="panel survey-privacy" aria-labelledby="survey-privacy-title">
    <h2 class="sub" id="survey-privacy-title">{t("surveySaved")}</h2>
    {problem && <><Note tone="error">{t("surveyLoadFailed")}</Note><button class="btn btn-quiet" onClick={() => void load()}>{t("retry")}</button></>}
    {saved && <>{saved.day && <p class="hint">{t("surveyDay", { day: dayText(saved.day, todayHere()) })}</p>}
      {saved.day !== null && <dl class="survey-answers">{ORDER.filter(q => picked(saved.answers, q).length).map(q => <div key={q}>
        <dt>{questionLabel(q)}</dt><dd>{picked(saved.answers, q).map(c => choiceLabel(q,c)).join(" · ")}</dd>
      </div>)}</dl>}
      {saved.answers.other && <p class="feedback-words">{saved.answers.other}</p>}
      {saved.day === null && <p class="hint">{t("surveyEmpty")}</p>}
      {saved.day !== null && <button class="btn btn-quiet" disabled={busy} onClick={() => void remove()}>{t(busy ? "working" : "surveyDelete")}</button>}
      {edit && <button class="btn btn-quiet" onClick={edit}>{t(saved.day === null ? "surveyAnswer" : "surveyEdit")}</button>}
    </>}
    {deleted && <Note tone="done">{t("surveyDeleted")}</Note>}
    {failed && <Note tone="error">{t("surveyDeleteFailed")}</Note>}
  </section>;
}

export function OwnerSurvey({survey}: {survey: SurveyTotals}) {
  useLang();
  // (the server sends no answers for a question fewer than SHOWN_FROM people answered: forOwner)
  const shown = ORDER.filter((q) => survey.answered[q] >= SHOWN_FROM), few = ORDER.filter((q) => survey.answered[q] > 0 && survey.answered[q] < SHOWN_FROM);
  const others = survey.counts.filter((c) => c.question === "other");
  return <section class="panel" aria-labelledby="owner-survey"><h2 class="sub" id="owner-survey">{t("surveyTotals")}</h2>
    {!shown.length && !few.length && <p class="hint">{t("ownerEmpty")}</p>}
    {survey.nps !== null && shown.includes("recommend") && <p>{t("surveyNps", { n: survey.nps })}</p>}
    {shown.map((q) => <section class="owner-group" key={q}><h3>{questionLabel(q)}</h3><p class="hint">{t("surveyAnswered", { n: survey.answered[q] })}</p>
      <BarList rows={SURVEY[q].map((choice) => {
        const n = survey.counts.find((c) => c.question === q && c.answer === choice)?.n ?? 0;
        return { key: choice, name: choiceLabel(q, choice), said: `${n} · ${Math.round((n / survey.answered[q]) * 100)}%`, n };
      })} />
    </section>)}
    {few.length > 0 && <div class="owner-group"><p class="hint">{t("surveyFew", { n: SHOWN_FROM })}</p>
      <BarList rows={few.map((q) => ({ key: q, name: questionLabel(q), said: t("surveyAnswered", { n: survey.answered[q] }), n: survey.answered[q] }))} /></div>}
    {others.length > 0 && <section class="owner-group"><h3>{t("surveyOtherLines")}</h3>
      <ul class="owner-feedback">{others.map((c) => <li key={c.answer}><span class="feedback-words">{c.answer}</span>{c.n > 1 && ` · ${c.n}`}</li>)}</ul></section>}
  </section>;
}

/** To the statistics, which are a little way down the page they are on (Privacy.tsx). */
function toResearch(open: () => void): void {
  open();
  let tries = 0;
  const look = setInterval(() => {
    const at = document.getElementById("research");
    if (at || ++tries > 60) clearInterval(look);
    at?.scrollIntoView({ block: "start" });
  }, 50);
}

function ResearchOffer({ask,open}:{ask:Ask;open:()=>void}) {
  const [show,setShow]=useState(false);
  useEffect(()=>{let live=true;void ask("research").then(r=>{if(live && r?.status===200 && !r.json.id)setShow(true);});return()=>{live=false;};},[ask]);
  return show?<p class="hint"><button type="button" class="link-btn" onClick={() => toResearch(open)}>{t("researchOffer")}</button></p>:null;
}
