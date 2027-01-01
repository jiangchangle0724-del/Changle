import { useEffect, useState } from "preact/hooks";
import type { Ask } from "../../../src/app/door";
import { contributeResearch, forgetResearch } from "../../../src/app/research";
import type { Store } from "../../../src/vault/sync";
import { CATEGORIES } from "../../../src/core/classify";
import { DIMENSIONS, RESEARCH_HASH, RESEARCH_VERSION, researchCsv, type Dimension, type ResearchReport } from "../../../src/server/research-schema";
import en from "../../../legal/research.en.md";
import zh from "../../../legal/research.zh.md";
import { t, type Key } from "../i18n";
import { appVersion, partsOf } from "../legal";
import { BarList } from "./bars";
import { monthText } from "./charts";
import { dateText, downloadText } from "./aside";
import { amountText, Note, useLang } from "./common";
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
  // each group's own rows, the most first; what came to nothing is left to the table
  const groups = new Map<string, { name: string; people: number; figures: ResearchReport["figures"] }>();
  for (const f of report?.figures ?? []) {
    const name = report!.dimensions.map((d, n) => `${questionLabel(d)} ${f.group[n] === null ? t("researchSkipped") : choiceLabel(d, f.group[n]!)}`).join(" · "), key = `${name} ${f.currency}`;
    const group = groups.get(key) ?? { name, people: f.peopleRounded, figures: [] };
    group.figures.push(f);
    groups.set(key, group);
  }
  const category = (id: string): string => (id === "unsorted" ? t("researchUnsorted") : CATEGORIES.find((c) => c.id === id)?.[lang] ?? id);
  const said = (f: ResearchReport["figures"][number]): string => `${amountText(f.average, f.currency)} ± ${amountText(f.margin, f.currency)}`;
  const pick = (id: string, label: Key, value: string, set: (v: string) => void, options: readonly (readonly [string, string])[]) => <label class="field" for={id}>
    <span class="field-label">{t(label)}</span>
    <select id={id} disabled={busy} value={value} onChange={(e) => set(e.currentTarget.value)}>{options.map(([v, name]) => <option key={v} value={v}>{name}</option>)}</select>
  </label>;
  const dims = (not: Dimension | ""): [string, string][] => [["", t("researchNone")], ...DIMENSIONS.filter((d) => d !== not).map((d): [string, string] => [d, questionLabel(d)])];
  return <section class="panel research-owner" aria-labelledby="owner-research">
    <h2 class="sub" id="owner-research">{t("researchOwner")}</h2>
    <p class="hint">{t("researchReportNote")}</p>
    <div class="owner-picks">
      {pick("research-dimension-0", "researchFirst", first, (v) => { setFirst(v as Dimension | ""); if (v === second) setSecond(""); }, dims(second))}
      {pick("research-dimension-1", "researchSecond", second, (v) => setSecond(v as Dimension | ""), dims(first))}
      {pick("research-period", "researchPeriod", String(months), (v) => setMonths(Number(v) as 3 | 12), [["3", t("researchThree")], ["12", t("researchTwelve")]])}
    </div>
    {busy && <p class="hint" role="status">{t("working")}</p>}
    {failed && <Note tone="error">{t("ownerFailed")}</Note>}
    {report && !report.figures.length && <p class="hint">{t(report.releaseMonth ? "researchFew" : "researchFirstRelease")}</p>}
    {report && report.figures.length > 0 && <>
      <p class="hint">{t("researchSpan", { from: monthText(report.from), to: monthText(report.to) })}{lang === "en" && " "}{report.made !== null && t("researchMadeOn", { at: dateText(report.made) })}</p>
      {[...groups].map(([key, group]) => <section class="owner-group" key={key}>
        <h3>{group.name || t("researchEveryone")}<span class="hint">{` · ${t("researchPeople", { n: group.people })}`}</span></h3>
        <BarList rows={group.figures.filter((f) => f.average > 0).sort((a, b) => b.average - a.average).map((f) => ({ key: f.category, name: category(f.category), said: said(f), n: f.average, category: f.category === "unsorted" ? null : f.category }))} />
      </section>)}
      <p class="hint">{t("researchNoiseNote")}</p>
      <details class="chart-details"><summary>{t("researchTable")}</summary>
        <div class="table-wrap" role="region" aria-label={t("researchOwner")} tabIndex={0}><table class="sample owner-table"><thead><tr><th>{t("researchGroup")}</th><th>{t("researchCategory")}</th><th>{t("researchContributors")}</th><th>{t("researchAverage")}</th></tr></thead>
          <tbody>{[...groups.values()].flatMap((group) => group.figures.map((f) => <tr key={group.name + f.currency + f.category}><td>{group.name || t("researchNone")}</td><td>{category(f.category)}</td><td>{f.peopleRounded}</td><td>{said(f)}</td></tr>))}</tbody></table></div>
      </details>
      <button type="button" class="btn btn-quiet" onClick={() => downloadText(researchCsv(report), "moneylens-statistics.csv", "text/csv;charset=utf-8")}>{t("researchExport")}</button>
    </>}
  </section>;
}
