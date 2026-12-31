// 告诉温村好物 (T201), as the site's owner reads it (SiteTab.tsx): what buyers told of shops, the latest first. Its shop can be
// stopped there and then, asked twice, and put back; and each is done with when it's been looked into. The shop sees none of it.
import "../i18n-report";
import { useEffect, useState } from "preact/hooks";
import type { ReportMove } from "../../api";
import { BASE } from "../../base";
import type { ReportSeen } from "../../engine/reports";
import { ApiFail, moveReport } from "../api";
import { t, whenText, type Key } from "../i18n";
import { Lines } from "./common";
import { WHY_WORDS } from "./ReportSheet";

export function Reports({ reports, onReports }: { reports: readonly ReportSeen[]; onReports: (reports: ReportSeen[]) => void }) {
  const [busy, setBusy] = useState("");
  const [sure, setSure] = useState("");
  const [problem, setProblem] = useState<Key | null>(null);
  useEffect(() => {
    if (!sure) return;
    const timer = setTimeout(() => setSure(""), 5000);
    return () => clearTimeout(timer);
  }, [sure]);
  async function move(id: string, what: ReportMove["do"]) {
    setBusy(id);
    setSure("");
    setProblem(null);
    try {
      onReports((await moveReport(id, what)).reports);
    } catch (e) {
      setProblem(e instanceof ApiFail && e.code === "network" ? "netDown" : "failed");
    }
    setBusy("");
  }
  return (
    <section class="panel" aria-labelledby="reports-title">
      <h2 class="panel-title" id="reports-title">
        {t("repTitle")} <span class="home-count">{reports.length}</span>
      </h2>
      <p class="hint">{t("repLead")}</p>
      {problem && (
        <p class="problem" role="alert">
          {t(problem)}
        </p>
      )}
      <ul class="permit-list">
        {reports.map((one) => (
          <li key={one.id} class="permit-row">
            <div class="permit-what">
              <strong>
                {t(WHY_WORDS[one.why])}
                {!one.shop.live && (
                  <>
                    {" "}
                    <span class="chip chip-bad">{t("repStopped")}</span>
                  </>
                )}
              </strong>
              <a class="link-btn told-shop" href={one.goodRef ? `${BASE}/t/${one.goodRef.replace(".", "/")}` : `${BASE}/s/${one.shop.slug}`}>
                {[one.shop.name, one.good].filter(Boolean).join(" · ")}
              </a>
              {one.words && <Lines text={one.words} />}
              <span class="hint">{[whenText(one.at), one.order && t("orderTitle", { code: one.order }), one.same > 1 && t("repSame", { n: one.same })].filter(Boolean).join(" · ")}</span>
              {one.reach && <span>{t("repReach", { reach: one.reach })}</span>}
              <div class="row">
                <button type="button" class="btn btn-primary btn-sm" disabled={!!busy} onClick={() => void move(one.id, "close")}>
                  {t("repDone")}
                </button>
                {one.shop.live ? (
                  <button type="button" class="link-btn danger" disabled={!!busy} data-sure={sure === one.id ? "" : undefined} onClick={() => (sure === one.id ? void move(one.id, "stop") : setSure(one.id))}>
                    {t(sure === one.id ? "repStopSure" : "repStop")}
                  </button>
                ) : (
                  <button type="button" class="link-btn" disabled={!!busy} onClick={() => void move(one.id, "open")}>
                    {t("repOpen")}
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
