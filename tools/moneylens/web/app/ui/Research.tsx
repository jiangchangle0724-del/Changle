import { useEffect, useState } from "preact/hooks";
import type { Ask } from "../../../src/app/door";
import { contributeResearch, forgetResearch } from "../../../src/app/research";
import type { Store } from "../../../src/vault/sync";
import { CATEGORIES } from "../../../src/core/classify";
import { DIMENSIONS, RESEARCH_HASH, RESEARCH_VERSION, researchCsv, type Dimension, type ResearchReport } from "../../../src/server/research-schema";
import en from "../../../legal/research.en.md";
import zh from "../../../legal/research.zh.md";
import { t } from "../i18n";
import { appVersion, partsOf } from "../legal";
import { downloadText, amountText, Note, useLang } from "./common";
import { choiceLabel, questionLabel } from "./Survey";
import { countUsage } from "./usage";

export function Research({ask,store,signedOut}: {ask:Ask;store:Store;signedOut:()=>void}) {
  const lang=useLang();
  const [again,setAgain]=useState(false),[joined,setJoined]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[failed,setFailed]=useState(false),[done,setDone]=useState(false);
  useEffect(()=>{let live=true;void ask("research").then(r=>{if(!live)return;if(r?.status===401)return signedOut();if(r?.status===200){setAgain(r.json.again===true);setJoined(typeof r.json.id === "string" || r.json.leaving===true);if(r.json.leaving===true){setConfirm(true);setFailed(true);}}else setFailed(true);});return()=>{live=false;};},[ask]);
  const change=async(leave=joined===true)=>{
    if(busy || joined===null)return;
    setBusy(true);setFailed(false);setDone(false);
    const r=await ask(leave?"research/leave":"research/join",leave?{}:{version:RESEARCH_VERSION,hash:RESEARCH_HASH[lang],lang,app:appVersion()});
    if(r?.status===401){setBusy(false);return signedOut();}
    if(r?.status!==200 || !r.json.ok){setBusy(false);setFailed(true);return;}
    if(leave) {forgetResearch(store);await store.flush().catch(()=>undefined);countUsage("research-left");}
    else {countUsage("research-joined");await contributeResearch(store,ask).catch(()=>undefined);}
    setAgain(false);setJoined(!leave);setBusy(false);setConfirm(false);setDone(true);
  };
  return <section class="panel privacy-section research-privacy" aria-labelledby="research-title" id="research">
    <h2 class="sub" id="research-title">{t("researchTitle")}</h2>
    {again && <p role="status">{t("researchAgain")}</p>}
    <details class="chart-details" open={again}><summary>{t("researchRead")}</summary>{partsOf(lang==="zh"?zh:en).parts.map((p,i)=><p key={i}>{p.text}</p>)}</details>
    {again && <div class="row"><button class="btn btn-primary" disabled={busy} onClick={()=>void change(false)}>{t("researchAgreeAgain")}</button><button class="btn btn-quiet" disabled={busy} onClick={()=>{setConfirm(true);setDone(false);}}>{t("researchLeaveAgain")}</button></div>}
    {!again && <label class="survey-choice"><input type="checkbox" role="switch" aria-label={t("researchSwitch")} checked={joined===true} disabled={busy || joined===null} onChange={()=>{setConfirm(true);setDone(false);}}/><span>{t("researchSwitch")}</span></label>}
    {confirm && <div><p>{t(joined?"researchLeaveConfirm":"researchJoinConfirm")}</p><div class="row"><button class="btn btn-primary" disabled={busy} onClick={()=>void change()}>{t(busy?"working":joined?"researchLeave":"researchJoin")}</button><button class="btn btn-quiet" disabled={busy} onClick={()=>setConfirm(false)}>{t("syncCancel")}</button></div></div>}
    {failed && <Note tone="error">{t("researchFailed")}</Note>}
    {done && <Note tone="done">{t(joined?"researchJoined":"researchLeft")}</Note>}
  </section>;
}

export function OwnerResearch({ask,signedOut}: {ask:Ask;signedOut:()=>void}) {
  const lang=useLang();
  const [first,setFirst]=useState<Dimension | "">("");
  const [second,setSecond]=useState<Dimension | "">("");
  const [months,setMonths]=useState<3|12>(3);
  const [report,setReport]=useState<ResearchReport|null>(null);
  const [failed,setFailed]=useState(false),[busy,setBusy]=useState(false);
  const load=async()=>{
    setReport(null);setFailed(false);setBusy(true);
    const r=await ask("owner/research",{dimensions:[first,second].filter(Boolean),months});
    setBusy(false);
    if(r?.status===401)return signedOut();
    if(r?.status!==200 || !r.json.ok)return setFailed(true);
    setReport(r.json.report as ResearchReport);
  };
  useEffect(()=>{void load();},[ask,first,second,months]);
  return <section class="owner-section research-owner"><h2 class="sub">{t("researchOwner")}</h2><p>{t("researchReportNote")}</p>
    {([false,true] as const).map((last,i)=><label class="field" for={"research-dimension-"+i} key={i}><span class="field-label">{t(last?"researchSecond":"researchFirst")}</span><select id={"research-dimension-"+i} disabled={busy} value={last?second:first} onChange={e=>{const d=e.currentTarget.value as Dimension|"";if(last)setSecond(d);else {setFirst(d);if(d===second)setSecond("");}}}><option value="">{t("researchNone")}</option>{DIMENSIONS.filter(d=>last?d!==first:d!==second).map(d=><option key={d} value={d}>{questionLabel(d)}</option>)}</select></label>)}
    <label class="field" for="research-period"><span class="field-label">{t("researchPeriod")}</span><select id="research-period" value={months} disabled={busy} onChange={e=>setMonths(Number(e.currentTarget.value) as 3|12)}><option value={3}>{t("researchThree")}</option><option value={12}>{t("researchTwelve")}</option></select></label>
    <button class="btn btn-quiet" disabled={busy} onClick={()=>void load()}>{t(busy?"working":"ownerRefresh")}</button>
    {failed && <Note tone="error">{t("ownerFailed")}</Note>}
    {report && <>{report.releaseMonth && <><p>{t("researchRelease")}: {report.releaseMonth} · {t("researchMade")}: {report.made===null?"":new Date(report.made).toISOString()}</p><p>{report.from}{" – "}{report.to}</p></>}{!report.releaseMonth && <p class="hint">{t("researchFirstRelease")}</p>}{(report.releaseMonth && !report.figures.length) && <p class="hint">{t("researchFew")}</p>}
      <button class="btn btn-quiet" onClick={()=>downloadText(researchCsv(report),"moneylens-statistics.csv","text/csv;charset=utf-8")}>{t("researchExport")}</button>
      {report.figures.length>0 && <div class="table-wrap" role="region" aria-label={t("researchOwner")} tabIndex={0}><table class="sample owner-table"><thead><tr><th>{t("researchGroup")}</th><th>{t("researchCategory")}</th><th>{t("researchContributors")}</th><th>{t("researchAverage")}</th></tr></thead><tbody>{report.figures.map((f,i)=><tr key={i}><td>{report.dimensions.length?report.dimensions.map((d,n)=>f.group[n]===null?t("researchSkipped"):choiceLabel(d,f.group[n]!)).join(" · "):t("researchNone")}</td><td>{f.category==="unsorted"?t("researchUnsorted"):CATEGORIES.find(c=>c.id===f.category)?.[lang]}</td><td>{f.peopleRounded}</td><td>{amountText(f.average,f.currency)} ± {amountText(f.margin,f.currency)}</td></tr>)}</tbody></table></div>}
      <p class="hint">{t("researchNoiseNote")}</p>
    </>}
  </section>;
}
