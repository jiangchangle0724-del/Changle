import { useEffect, useState } from "preact/hooks";
import type { Ask } from "../../../src/app/door";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store } from "../../../src/vault/sync";
import { t } from "../i18n";
import { Title, TopBar, useLang } from "./common";
import { Import } from "./Import";
import { Ledger } from "./Ledger";
import { Overview } from "./Overview";
import { Privacy } from "./Privacy";
import { Budgets } from "./Budgets";
import { Goals } from "./Goals";
import { Report } from "./Report";
import { Dashboard } from "./Dashboard";

const LAID = ["import", "ledger", "overview", "privacy", "budgets", "goals", "report"] as const;
type Laid = typeof LAID[number];
const laidOf = (): Laid | null => LAID.includes(history.state?.moneylensDemo) ? history.state.moneylensDemo as Laid : null;
// A guard for the unused door prop: a future import change must not quietly introduce HTTP into the demo.
const noServer: Ask = async () => { throw new Error("demo has no server"); };
const stay = (): void => {};

export function Demo({ vault, store }: { vault: OpenVault; store: Store }) {
  useLang();
  const [laid, setLaid] = useState<Laid | null>(laidOf);
  const [account, setAccount] = useState<string | null>(null);
  useEffect(() => {
    const changed = (): void => setLaid(laidOf());
    addEventListener("popstate", changed);
    return () => removeEventListener("popstate", changed);
  }, []);
  const lay = (what: Laid): void => {
    history.pushState({ moneylensDemo: what }, "");
    setLaid(what);
  };
  const back = (): void => history.back();
  const props = { vault, back, locked: stay, gone: stay, signedOut: stay };
  return <div class="page">
    <TopBar />
    <main class="main">
      <aside class="demo-notice" aria-label={t("demoAbout")}>
        <p>{t("demoNotice")}</p>
        <a href="https://changle.ca/tools/finance">{t("demoAbout")}</a>
      </aside>
      {laid === "import" ? <Import {...props} ask={noServer} />
        : laid === "ledger" ? <Ledger {...props} account={account} />
        : laid === "budgets" ? <Budgets {...props} />
        : laid === "goals" ? <Goals {...props} />
        : laid === "report" ? <Report {...props} />
        : laid === "overview" ? <Overview {...props} report={() => lay("report")} />
        : laid === "privacy" ? <Privacy {...props} erase={stay} />
        : <section class="hero">
          <Title>{t("homeTitle")}</Title>
          <Dashboard store={store} accountsId="demo-accounts" importing={() => lay("import")} ledger={(id) => { setAccount(id); lay("ledger"); }} overview={() => lay("overview")} privacy={() => lay("privacy")} budgets={() => lay("budgets")} goals={() => lay("goals")} />
        </section>}
    </main>
    <footer class="foot"><a href="/licences.txt">{t("licences")}</a></footer>
  </div>;
}
