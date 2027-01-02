// The home of somebody who has just begun, and has nothing in it: the three steps, and for the first of them, getting at a
// statement, how that goes for where theirs is. One press on where, and the few steps of that way open under it. (Steve, 1
// January 2027: the first time, somebody has to be told how to use it. Getting hold of a statement is what most are stuck at.)
// What comes after the first statement is shown on the home itself, once it has something to show: Tour.tsx.
import { useState } from "preact/hooks";
import { t, type Key } from "../i18n";
import { useLang } from "./common";
import { MARK } from "./marks";

/** Where a statement can be, and what to do there. (The ways' own words are the import page's, which has them too.) */
const WHERE: readonly { at: string; sign: string; said: Key; steps: readonly Key[] }[] = [
  { at: "site", sign: MARK.computer, said: "firstSite", steps: ["importHelp1", "importHelp2", "importHelp3"] },
  { at: "app", sign: MARK.phone, said: "firstApp", steps: ["firstApp1", "firstApp2"] },
  { at: "pay", sign: MARK.words, said: "firstPay", steps: ["importApps1", "importApps2", "importApps3"] },
  { at: "paper", sign: MARK.camera, said: "firstPaper", steps: ["importPaper1", "importPaper2"] },
];
const REST = [["start2", "start2Why"], ["start3", "start3Why"]] as const satisfies readonly (readonly [Key, Key])[];

export function First({ importing, demo }: { importing: () => void; demo: boolean }) {
  useLang();
  const [at, setAt] = useState<string | null>(null);
  const way = WHERE.find((w) => w.at === at);
  return <div class="panel">
    <h2 class="sub" id="start-title">{t("startTitle")}</h2>
    <ol class="points">
      <li>
        <span class="point-n" aria-hidden="true">1</span>
        <div>
          <strong id="first-where">{t("start1")}</strong><small>{t("firstWhere")}</small>
          <div class="first-where" role="group" aria-labelledby="first-where">
            {WHERE.map((w) => <button type="button" key={w.at} class="first-way" aria-expanded={w.at === at} aria-controls={w.at === at ? "first-way" : undefined} onClick={() => setAt(w.at === at ? null : w.at)}>
              <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={w.sign} /></svg>
              <span>{t(w.said)}</span>
            </button>)}
          </div>
          {way && <ul class="first-steps" id="first-way" key={way.at}>{way.steps.map((step) => <li key={step}>{t(step)}</li>)}</ul>}
        </div>
      </li>
      {REST.map(([what, why], i) => <li key={what}><span class="point-n" aria-hidden="true">{i + 2}</span><div><strong>{t(what)}</strong><small>{t(why)}</small></div></li>)}
    </ol>
    <button type="button" class="btn btn-primary btn-lg btn-block" onClick={importing}>{t(way ? "firstGot" : "importFirst")}</button>
    {/* (what it looks like with statements in it, before bringing one: the demo, made-up figures, in this tab, and shown round in it) */}
    {!demo && <a class="btn btn-quiet btn-lg btn-block" href="/demo#tour">{t("dashSeeDemo")}</a>}
  </div>;
}
