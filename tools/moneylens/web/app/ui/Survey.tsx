import { useEffect, useState } from "preact/hooks";
import type { Ask } from "../../../src/app/door";
import { SURVEY, QUESTIONS, SHOWN_FROM, type Answers, type Question, type SurveyTotals } from "../../../src/server/survey-schema";
import { t, type Key } from "../i18n";
import { Note, Shell, useLang } from "./common";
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
  return <Shell heading="surveyTitle" back={back}>
    <p>{t("surveyIntro")}</p><p class="hint">{t("surveyFuture")}</p>
    {problem && <><Note tone="error">{t("surveyLoadFailed")}</Note><button class="btn btn-quiet" onClick={() => void load()}>{t("retry")}</button></>}
    {done ? <><Note tone="done">{t("surveyThanks")}</Note>{research && <ResearchOffer ask={ask} open={research} />}</> : !saved ? !problem && <p role="status">{t("working")}</p> :
      <form class="survey-form" onSubmit={e => {e.preventDefault(); void submit();}}>
        {QUESTIONS.map((q, index) => q === "wants" ?
          <fieldset class="survey-question" key={q} disabled={busy}>
            <legend>{index + 1}{". "}{questionLabel(q)}</legend>
            <div class="survey-choices">{SURVEY.wants.map(choice => <label class="survey-choice" key={choice}>
              <input type="checkbox" name="wants" value={choice} checked={answers.wants?.includes(choice) ?? false}
                disabled={busy || (!answers.wants?.includes(choice) && (answers.wants?.length ?? 0) >= 3)}
                onChange={e => { const wants = e.currentTarget.checked ? [...(answers.wants ?? []), choice] : (answers.wants ?? []).filter(c => c !== choice);
                  setAnswers({...answers, wants, ...(!wants.includes("other") ? {other: undefined} : {})}); }} />
              <span>{choiceLabel(q, choice)}</span></label>)}
              <button type="button" class="btn btn-quiet" onClick={() => setAnswers({...answers, wants: undefined, other: undefined})}>{t("surveySkip")}</button>
            </div>
            {answers.wants?.includes("other") && <label class="field" for="survey-other"><span class="field-label">{t("surveyOther")}</span>
              <input id="survey-other" autoComplete="off" value={answers.other ?? ""} onInput={e => setAnswers({...answers,other:[...e.currentTarget.value].slice(0,100).join("")})} aria-describedby="survey-other-note" />
              <span class="hint" id="survey-other-note">{t("surveyOtherNote")}</span></label>}
          </fieldset> :
          <label class="field survey-question" for={"survey-" + q} key={q}>
            <span class="field-label">{index + 1}{". "}{questionLabel(q)}</span>
            <select id={"survey-" + q} value={answers[q] ?? ""} disabled={busy} onChange={e => setAnswers({...answers,[q]:e.currentTarget.value || undefined})}>
              <option value="">{t("surveySkip")}</option>
              {SURVEY[q].map(choice => <option value={choice} key={choice}>{choiceLabel(q,choice)}</option>)}
            </select>
          </label>)}
        {failed && <Note tone="error">{t("surveyFailed")}</Note>}
        <button type="submit" class="btn btn-primary" disabled={busy}>{t(busy ? "working" : "surveySave")}</button>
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
    {saved && <>{saved.day && <p class="hint">{t("surveyDay",{day:saved.day})}</p>}
      <dl class="survey-answers">{QUESTIONS.filter(q => saved.answers[q] && (!Array.isArray(saved.answers[q]) || saved.answers[q]!.length)).map(q => <div key={q}>
        <dt>{questionLabel(q)}</dt><dd>{(Array.isArray(saved.answers[q]) ? saved.answers[q] as string[] : [saved.answers[q] as string]).map(c => choiceLabel(q,c)).join(" · ")}</dd>
      </div>)}</dl>
      {saved.answers.other && <p class="feedback-words">{saved.answers.other}</p>}
      {saved.day === null && <p>{t("surveyEmpty")}</p>}
      {saved.day !== null && <button class="btn btn-quiet" disabled={busy} onClick={() => void remove()}>{t(busy ? "working" : "surveyDelete")}</button>}
      {edit && <button class="link-btn" onClick={edit}>{t("surveyEdit")}</button>}
    </>}
    {deleted && <Note tone="done">{t("surveyDeleted")}</Note>}
    {failed && <Note tone="error">{t("surveyDeleteFailed")}</Note>}
  </section>;
}

export function SurveyInvite({ask, imports, answer, signedOut}: {ask: Ask; imports: number; answer: () => void; signedOut: () => void}) {
  useLang();
  const [show,setShow] = useState(false), [busy,setBusy] = useState(false), [failed,setFailed] = useState(false);
  useEffect(() => { let live = true; void ask("survey",{imports}).then(result => { if(live && result?.status === 200) setShow(result.json.invite === true); }); return () => {live=false;}; },[ask,imports]);
  const choose = async (choice: "answer" | "later" | "never") => {
    if(busy) return;
    setBusy(true);setFailed(false);
    const result = await ask("survey/invite",{choice});
    setBusy(false);
    if(result?.status === 401) return signedOut();
    if(result?.status !== 200 || !result.json.ok) return setFailed(true);
    setShow(false);
    if(choice === "answer") answer();
  };
  if(!show) return null;
  return <section class="panel survey-invite" aria-labelledby="survey-invite-title">
    <h2 class="sub" id="survey-invite-title">{t("surveyTitle")}</h2><p>{t("surveyInvite")}</p>
    <div class="row">{(["answer","later","never"] as const).map(c => <button class="btn btn-quiet" key={c} disabled={busy} onClick={() => void choose(c)}>{t(c === "answer" ? "surveyAnswer" : c === "later" ? "surveyLater" : "surveyNever")}</button>)}</div>
    {failed && <Note tone="error">{t("surveyFailed")}</Note>}
  </section>;
}

export function OwnerSurvey({survey}: {survey: SurveyTotals}) {
  useLang();
  // (the server sends no answers for a question fewer than SHOWN_FROM people answered: forOwner)
  const few = (n: number) => n > 0 && n < SHOWN_FROM;
  return <section class="owner-section"><h2 class="sub">{t("surveyTotals")}</h2>
    <p>{few(survey.answered.recommend) ? t("surveyFew",{n:SHOWN_FROM}) : survey.nps === null ? t("surveyNpsNone") : t("surveyNps",{n:survey.nps})}</p>
    {QUESTIONS.map(q => <section class="survey-total-question" key={q}><h3 class="sub">{questionLabel(q)}</h3><p class="hint">{t("surveyAnswered",{n:survey.answered[q]})}</p>
      {few(survey.answered[q]) ? <p class="hint">{t("surveyFew",{n:SHOWN_FROM})}</p> : <div class="table-wrap"><table class="sample owner-table"><tbody>{SURVEY[q].map(choice => <tr key={choice}><th scope="row">{choiceLabel(q,choice)}</th><td>{survey.counts.find(c => c.question === q && c.answer === choice)?.n ?? 0}</td></tr>)}</tbody></table></div>}
    </section>)}
    <h3 class="sub">{t("surveyOtherLines")}</h3>
    <ul class="owner-feedback">{survey.counts.filter(c=>c.question === "other").map(c => <li key={c.answer}><span class="feedback-words">{c.answer}</span>{" · "}{c.n}</li>)}</ul>
  </section>;
}

function ResearchOffer({ask,open}:{ask:Ask;open:()=>void}) {
  const [show,setShow]=useState(false);
  useEffect(()=>{let live=true;void ask("research").then(r=>{if(live && r?.status===200 && !r.json.id)setShow(true);});return()=>{live=false;};},[ask]);
  return show?<p class="hint"><button type="button" class="link-btn" onClick={open}>{t("researchOffer")}</button></p>:null;
}
