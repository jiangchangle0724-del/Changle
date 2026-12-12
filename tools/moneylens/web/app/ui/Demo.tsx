import { useEffect, useState } from "preact/hooks";
import type { Ask } from "../../../src/app/door";
import type { OpenVault } from "../../../src/vault/crypto";
import type { Store } from "../../../src/vault/sync";
import { t } from "../i18n";
import { IconOpen, Title, TopBar, useLang } from "./common";
import { Import } from "./Import";
import { Ledger } from "./Ledger";
import { Sort } from "./Sort";
import { Review } from "./Review";
import { Overview } from "./Overview";
import { Privacy } from "./Privacy";
import { Budgets } from "./Budgets";
import { Goals } from "./Goals";
import { RulesNames } from "./RulesNames";
import { Report } from "./Report";
import { Dashboard } from "./Dashboard";
import { More, Nav, type Place } from "./Nav";
import { moveTo } from "./move";
import type { Lifted } from "./Wallet";

const LAID = ["import", "ledger", "sort", "review", "overview", "privacy", "budgets", "goals", "rules", "report", "more"] as const;
/** The demo's places: those of an open vault but its devices, which it has none of. */
const PLACES: readonly Place[] = ["home", "ledger", "import", "budgets", "goals", "rules", "overview", "report", "privacy"];
type Laid = typeof LAID[number];
const laidOf = (): Laid | null => LAID.includes(history.state?.moneylensDemo) ? history.state.moneylensDemo as Laid : null;
/** How many of the demo's steps the browser stands on (its navigation's home goes back over them all). */
const depthOf = (): number => !laidOf() ? 0 : typeof history.state?.depth === "number" && history.state.depth > 0 ? history.state.depth : 1;
// A guard for the unused door prop: a future import change must not quietly introduce HTTP into the demo.
const noServer: Ask = async () => { throw new Error("demo has no server"); };
const stay = (): void => {};

export function Demo({ vault, store }: { vault: OpenVault; store: Store }) {
  useLang();
  const [laid, setLaid] = useState<Laid | null>(laidOf);
  const [account, setAccount] = useState<string | null>(null);
  const [card, setCard] = useState<Lifted | null>(null);
  const [month, setMonth] = useState<string | undefined>(undefined);
  useEffect(() => {
    const changed = (): void => setLaid(laidOf());
    addEventListener("popstate", changed);
    return () => removeEventListener("popstate", changed);
  }, []);
  const lay = (what: Laid): void => {
    history.pushState({ moneylensDemo: what, depth: depthOf() + 1 }, "");
    setLaid(what);
  };
  // (as the app's own: a place takes the place of the screen laid now, and the home goes back over them all)
  const go = (place: Place): void => {
    const depth = depthOf();
    if (place === "home") return depth > 0 ? history.go(-depth) : setLaid(null);
    if (place === "ledger") (setAccount(null), setCard(null));
    if (laidOf()) history.replaceState({ moneylensDemo: place, depth }, "");
    else history.pushState({ moneylensDemo: place, depth: 1 }, "");
    setLaid(place as Laid);
  };
  const moving = (place: Place): void => moveTo(() => go(place));
  const back = (): void => history.back();
  const props = { vault, back, locked: stay, gone: stay, signedOut: stay };
  return <div class="page page-nav" data-at={laid ?? "home"}>
    <TopBar />
    <Nav at={laid === "sort" ? "ledger" : laid === "review" ? "overview" : laid ?? "home"} go={moving} places={PLACES} />
    <main class="main">
      <aside class="demo-notice" aria-label={t("demoTag")}>
        <span class="demo-tag" aria-hidden="true">{t("demoTag")}</span>
        <p>{t("demoNotice")}</p>
        <a href="https://changle.ca/tools/finance"><span class="wide-only">{t("demoAbout")}</span><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h13M13 6.5 18.5 12 13 17.5" /></svg></a>
      </aside>
      {laid === "import" ? <Import {...props} ask={noServer} />
        : laid === "ledger" ? <Ledger {...props} account={account} card={card} sort={() => lay("sort")} />
        : laid === "sort" ? <Sort {...props} />
        : laid === "budgets" ? <Budgets {...props} />
        : laid === "goals" ? <Goals {...props} />
        : laid === "rules" ? <RulesNames {...props} />
        : laid === "report" ? <Report {...props} />
        : laid === "review" ? <Review {...props} month={month} />
        : laid === "overview" ? <Overview {...props} report={() => lay("report")} review={(m) => (setMonth(m), lay("review"))} />
        : laid === "privacy" ? <Privacy {...props} erase={stay} />
        : laid === "more" ? <More back={back} go={moving} places={PLACES} />
        : <section class="hero">
          <Title quiet><IconOpen />{t("homeTitle")}</Title>
          <Dashboard store={store} importing={() => moving("import")} ledger={(id, lifted) => moveTo(() => { go("ledger"); setAccount(id); setCard(lifted ?? null); })} overview={() => lay("overview")} privacy={() => lay("privacy")} budgets={() => lay("budgets")} goals={() => lay("goals")} sort={() => lay("sort")} review={(m) => (setMonth(m), lay("review"))} />
        </section>}
    </main>
    <footer class="foot"><a href="/licences.txt">{t("licences")}</a></footer>
  </div>;
}
