import { Wallet } from "lucide-react";
import { isOwner, useAccount } from "../account/AccountContext";
import { launchTile } from "../lib/launch";
import { useStore } from "../store";
import { Tile } from "../ui/Tile";
import { MONEY } from "./financeDoor";
import { straightIn } from "./financeWay";

/**
 * 心里有数 · MoneyLens lives at money.changle.ca (tools/moneylens, its brief docs/briefs/moneylens.md). Its card on the
 * Tools tab opens its page here, /tools/finance (Finance.tsx, FinanceIntro.tsx): what it is, the demo, and that it is
 * not open to everyone yet. For whoever it is open to, signed in here, it opens MoneyLens itself (Steve, 2027-01-01:
 * "如果我已经在主站登陆后，点进这个程序就可以直接进入"); which accounts those are, MoneyLens's own server decides (`GATE`), not this.
 */
export const FINANCE = "/tools/finance";
/** its card says 新 / New until this day: 30 days after it went on the tab (2026-11-28) */
const NEW_UNTIL = "2026-12-28";

/** The card in the Tools tab: a tool's tile, amber like every tool; the whole card opens the page. */
export function FinanceCard() {
  const { lang } = useStore();
  const zh = lang === "zh";
  // (the owner's alone, as long as it is open to him alone)
  const { me } = useAccount();
  const mine = isOwner(me) && me;
  return (
    <section className="tool-finance" id="tool-finance" aria-label={zh ? "心里有数" : "MoneyLens"}>
      <Tile
        {...launchTile("finance", { zh: "心里有数", en: "MoneyLens" }, Wallet, undefined, mine ? () => straightIn(mine.id) : undefined)}
        lang={lang}
        category="tool"
        isNew={new Date().toISOString().slice(0, 10) < NEW_UNTIL}
        line={
          zh
            ? `把银行账单变成看得懂的账，加密存着${mine ? "" : "；还在内测，先看演示"}`
            : `Bank statements, turned into a ledger you can read and kept encrypted.${mine ? "" : " In a closed test: try the demo."}`
        }
        href={mine ? `${MONEY}/` : FINANCE}
      />
    </section>
  );
}
