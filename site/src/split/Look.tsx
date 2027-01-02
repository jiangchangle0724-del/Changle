/**
 * 这一笔, to read: a tap on an expense where nothing can be changed, in a 查看链接 or a locked ledger (looking.ts has what is
 * in it). What it came to, then what whoever looks wants to know first, whether they are in on it and for how much; the
 * receipt itself, where there is one (Steve, 2027-01-02: 别的玩家点进去某个账单，应该能看到我上传的receipt); who paid, and everyone
 * with their part; who isn't in on it; and by its receipt, who had which line (Claim.tsx).
 */
import { CircleSlash2 } from "lucide-react";
import { useRef, type ReactNode } from "react";
import type { Lang } from "../i18n";
import { sizeClass } from "../tools/money";
import { Sheet } from "../ui/Sheet";
import { ClaimList, ClaimNotes } from "./Claim";
import type { Expense, Ledger } from "./core";
import { localDay, money, signedMoney } from "./format";
import { categoryOf } from "./kinds";
import { calledOf, CATEGORY_WORD, dayLabel, extrasText, inList, nameFor, spentOn } from "./lines";
import { lookAt } from "./looking";
import { paidAmount } from "./ops";
import { Face } from "./parts";
import { usePhotoTiles } from "./Photos";
import { paidInOf } from "./rates";
import { say } from "./words";

const NONE: string[] = [];

export function LookSheet({ ledger, id, me, lang, onClose }: { ledger: Ledger; /** the expense open; null: none */ id: string | null; me: string | undefined; lang: Lang; onClose: () => void }) {
  const found = ledger.entries.find((e): e is Expense => e.id === id && e.kind === "expense" && e.gone === undefined);
  // (what was open stays drawn while the sheet slides away)
  const last = useRef(found);
  if (found) last.current = found;
  const e = last.current;
  const { tiles, viewer } = usePhotoTiles({ open: !!found, ledger: ledger.id, files: e?.files ?? NONE, lang });
  return (
    <>
      <Sheet open={!!found} onClose={onClose} lang={lang} category="tool" title={e ? (calledOf(e, lang) ?? say(lang, "noNote")) : ""}>
        {e && <Looked e={e} ledger={ledger} me={me} lang={lang} tiles={tiles} />}
      </Sheet>
      {viewer}
    </>
  );
}

function Looked({ e, ledger, me, lang, tiles }: { e: Expense; ledger: Ledger; me: string | undefined; lang: Lang; tiles: ReactNode }) {
  const { paid, shared, out } = lookAt(e, ledger, me);
  const sum = (n: number) => money(n, ledger.currency, lang);
  const total = signedMoney(e.refund ? -e.amount : e.amount, ledger.currency, lang);
  const abroad = paidInOf(e, ledger);
  const about = [
    e.refund ? say(lang, "refund") : "",
    dayLabel(spentOn(e), localDay(Date.now()), lang, true),
    say(lang, CATEGORY_WORD[categoryOf(e)]),
    // (its name when it is called something else)
    e.note && e.merchant ? e.merchant : "",
    e.place ?? "",
    e.payment ?? "",
  ].filter(Boolean);
  const extras = extrasText(e.tip, e.tax, e.paidIn?.currency ?? ledger.currency, lang);
  const mine = me === undefined ? undefined : shared.find(([id]) => id === me)?.[1];
  const people = (rows: [string, number][]) => (
    <ul className="split-rows split-look-people">
      {rows.map(([id, amount]) => (
        <li key={id}>
          <div className={`split-row is-still${id === me ? " is-me" : ""}`}>
            <Face name={ledger.members.find((m) => m.id === id)?.name ?? ""} ledger={ledger} id={id} />
            <span className="split-row-text">
              <strong>{nameFor(ledger, id, me, lang)}</strong>
            </span>
            <span className="split-row-amount">{sum(amount)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="split-look">
      <p className={`split-figure ${sizeClass(total)}`}>{total}</p>
      <p className="split-note">{about.join(" · ")}</p>
      {(abroad || extras) && <p className="split-note">{[abroad ? signedMoney(e.refund ? -abroad.amount : abroad.amount, abroad.currency, lang) : "", extras].filter(Boolean).join(" · ")}</p>}
      {me !== undefined && (
        <p className={`split-look-mine${mine === undefined ? " is-out" : ""}`}>
          {mine !== undefined ? (
            <>
              <span>{say(lang, e.refund ? "lookBack" : "lookMine")}</span>
              <strong>{sum(mine)}</strong>
            </>
          ) : (
            <>
              <CircleSlash2 aria-hidden="true" />
              <span>{say(lang, "lookOut")}</span>
            </>
          )}
        </p>
      )}
      {/* (over the people: a table of fifteen is a screen and a half of them) */}
      {tiles && (
        <>
          <h3 className="split-subhead">{say(lang, "photos")}</h3>
          {tiles}
        </>
      )}
      <h3 className="split-subhead">{say(lang, e.refund ? "payerRefund" : "payer")}</h3>
      {people(paid)}
      <h3 className="split-subhead">
        {say(lang, "sharedBy")} · {say(lang, "people", { n: shared.length })}
      </h3>
      {people(shared)}
      {out.length > 0 && (
        <>
          <h3 className="split-subhead">{say(lang, "lookNotIn")}</h3>
          <p className="split-look-out">{out.map((id) => inList(ledger, id, me, lang)).join(say(lang, "nameAnd"))}</p>
        </>
      )}
      {!!e.items?.length && (
        <>
          <h3 className="split-subhead">{say(lang, "lookItems")}</h3>
          <ClaimList lines={e.items} ledger={ledger} who={me ?? ""} me={me} currency={e.paidIn?.currency ?? ledger.currency} lang={lang} />
          <ClaimNotes lines={e.items} split={e.split} paid={paidAmount(e)} currency={e.paidIn?.currency ?? ledger.currency} lang={lang} />
        </>
      )}
    </div>
  );
}
