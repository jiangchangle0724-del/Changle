import { useEffect, useState } from "preact/hooks";
import { accounts, imports, txns } from "../../../src/app/ledger";
import type { Ask } from "../../../src/app/door";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store } from "../../../src/vault/sync";
import { t } from "../i18n";
import { dateText, Title, TopBar, useLang } from "./common";
import { Import, kindText } from "./Import";
import { Ledger } from "./Ledger";
import { Overview } from "./Overview";
import { Privacy } from "./Privacy";

const LAID = ["import", "ledger", "overview", "privacy"] as const;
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
  const done = imports(store);
  return <div class="page">
    <TopBar />
    <main class="main">
      <aside class="demo-notice" aria-label={t("demoAbout")}>
        <p>{t("demoNotice")}</p>
        <a href="https://changle.ca/tools/finance">{t("demoAbout")}</a>
      </aside>
      {laid === "import" ? <Import {...props} ask={noServer} />
        : laid === "ledger" ? <Ledger {...props} account={account} />
        : laid === "overview" ? <Overview {...props} />
        : laid === "privacy" ? <Privacy {...props} erase={stay} />
        : <section class="hero">
          <Title>{t("homeTitle")}</Title>
          <section class="panel" aria-labelledby="demo-accounts">
            <h2 class="sub" id="demo-accounts">{t("homeAccounts")}</h2>
            <ul class="list">{accounts(store).filter((a) => !a.closed).map((a) => {
              const last = done.filter((i) => i.account === a.id).map((i) => i.at).sort().at(-1);
              return <li key={a.id}><button type="button" class="list-item pick" onClick={() => { setAccount(a.id); lay("ledger"); }}>
                <span class="list-main">{a.name}</span>
                <span class="list-sub facts"><span>{kindText(a.kind)} · {a.currency}</span><span>{t("homeAccountLines", { n: txns(store, a.id).length })}</span>{last && <span>{t("homeAccountLast", { at: dateText(Date.parse(last)) })}</span>}</span>
              </button></li>;
            })}</ul>
          </section>
          <button type="button" class="btn btn-primary btn-block" onClick={() => lay("import")}>{t("importLink")}</button>
          <div class="row overview-links">
            <button type="button" class="btn btn-quiet" onClick={() => { setAccount(null); lay("ledger"); }}>{t("ledgerLink")}</button>
            <button type="button" class="btn btn-quiet" onClick={() => lay("overview")}>{t("overviewLink")}</button>
          </div>
          <button type="button" class="btn btn-quiet btn-block" onClick={() => lay("privacy")}>{t("privacyLink")}</button>
        </section>}
    </main>
    <footer class="foot"><a href="/licences.txt">{t("licences")}</a></footer>
  </div>;
}
