// 出错的地方 (T135, src/engine/faults.ts), for the site's owner: what broke on people's phones and what the server couldn't do,
// the last seven days, to hand to whoever mends it. Nothing broke: one line at the foot of the page.
import type { FaultSeen } from "../../engine/faults";
import { t, whenText } from "../i18n";
import { CopyButton } from "./common";

const SHOWN = 5;
const asText = (faults: readonly FaultSeen[]): string =>
  faults.map((one) => `${one.what}\n  /${one.page} | ${one.place}\n  ${one.n}x | ${one.browsers.join(", ")} | ${new Date(one.firstAt).toISOString()} - ${new Date(one.lastAt).toISOString()}`).join("\n\n");

export function Faults({ faults }: { faults: readonly FaultSeen[] }) {
  return (
    <section class="panel" aria-labelledby="faults-title">
      <h2 class="panel-title" id="faults-title">
        {t("faultsTitle")} <span class="home-count">{faults.length}</span>
      </h2>
      <p class="hint">{t("faultsLead")}</p>
      <ul class="permit-list">
        {faults.slice(0, SHOWN).map((one) => (
          <li key={`${one.what}${one.place}${one.page}`} class="permit-row">
            <div class="permit-what">
              <strong class="permit-no">{one.page === "server" ? one.place : one.what}</strong>
              <span class="hint">{[one.page === "server" ? t("faultsServer") : `/${one.page}`, t("faultsTimes", { n: one.n }), ...one.browsers.slice(0, 3)].join(" · ")}</span>
              <span class="hint">{t("faultsLast", { when: whenText(one.lastAt) })}</span>
            </div>
          </li>
        ))}
      </ul>
      <CopyButton text={asText(faults)} label={t("faultsCopy")} />
    </section>
  );
}
