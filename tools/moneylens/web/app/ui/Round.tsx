// On a merchant's own lines (Ledger.tsx): what of it keeps coming round, and that it is cancelled, as the person says
// (ACC-12). Nothing expects it then; and what it takes all the same is said here and on the home.
import { cancelledOf } from "../../../src/app/cancelled";
import { chargedAgain, comesRound, giveUp, takeUp } from "../../../src/app/cancelling";
import { inOne } from "../../../src/app/onemoney";
import { nextOf } from "../../../src/app/series";
import type { Day } from "../../../src/core/dates";
import { fold } from "../../../src/core/text";
import type { Store } from "../../../src/vault/sync";
import { t } from "../i18n";
import { amountText, roundText } from "./common";
import { dayText } from "./meters";

export function Round({ store, merchant, currency, today, saved }: { store: Store; merchant: string; currency: string; today: Day; saved: (ok: boolean) => void }) {
  const rounds = comesRound(store, merchant, currency, today), gone = cancelledOf(inOne(store)).filter((c) => c.key === fold(merchant)), again = chargedAgain(store, today);
  if (!rounds.length && !gone.length) return null;
  const day = (on: Day): string => dayText(on, today);
  return <>
    {gone.map((c) => {
      const charge = again.find((a) => a.word.id === c.id)?.charge;
      return <div class="round" key={c.id}>
        <p class="hint" role="status">{charge ? t("roundAgain", { day: day(c.on), again: day(charge.posted), amount: amountText(-charge.amount, charge.currency) }) : t("roundGone", { day: day(c.on) })}</p>
        <button type="button" class="btn btn-quiet btn-small" onClick={() => saved(takeUp(store, c.id))}>{t("roundStill")}</button>
      </div>;
    })}
    {rounds.map((r) => {
      const amount = r.varies ? t("overviewAbout", { amount: roundText(r.typical, currency) }) : amountText(r.typical, currency);
      return <div class="round" key={r.ids[0]}>
        <p class="hint">{t("roundNow", { rhythm: t(`rhythm_${r.rhythm}`), amount, next: t(r.next < r.through ? "overviewDueUnseen" : "overviewNext", { day: day(nextOf(r, today)) }) })}</p>
        <button type="button" class="btn btn-quiet btn-small" onClick={() => saved(giveUp(store, r, today))}>{rounds.length > 1 ? t("roundStopOne", { amount }) : t("roundStop")}</button>
      </div>;
    })}
  </>;
}
