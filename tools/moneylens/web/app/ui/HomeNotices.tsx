// Home's survey invitation, without loading the survey screen; and the words for an end not done, which Erase shares. Fetched
// once the home stands: it is the last thing there, and whether to ask is the server's word.
import { useEffect, useState } from "preact/hooks";
import type { Failed } from "../../../src/app/devices";
import type { Ask } from "../../../src/app/door";
import { t, type Key } from "../i18n";
import { Note, useLang } from "./common";

export const NOT_DONE: Record<Failed, Key> = { offline: "endOffline", busy: "endBusy", server: "endServer" };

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
    <div class="row">{(["answer","later","never"] as const).map(c => <button class="btn btn-quiet btn-small" key={c} disabled={busy} onClick={() => void choose(c)}>{t(c === "answer" ? "surveyAnswer" : c === "later" ? "surveyLater" : "surveyNever")}</button>)}</div>
    {failed && <Note tone="error">{t("surveyFailed")}</Note>}
  </section>;
}
