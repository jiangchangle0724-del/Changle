// 桌码 on the shop's board (T91; Board.tsx), for whoever stands at the desk: what the tables ask for by the code on
// them, which table, what and how long ago, each done with one tap (送到了, 去过了) or said not to be had; and what's
// on a table's bill besides its time, which the desk may put there itself when it's asked for out loud.
import "../i18n-book";
import { EXTRA_MAX, extrasSum, withExtras, type BookingPlan, type Extra } from "../../engine/booking";
import { plainDollars } from "../../engine/money";
import { byTable, type MenuItem, type TableWant, type WantMove } from "../../engine/table";
import { getLang, said, t, type Key } from "../i18n";
import { minutesPast, placeOf } from "./BoardParts";
import { Facts } from "./BookCard";
import { IconPlus, Stepper } from "./common";

/** "可乐 ×2、花生 ×1" */
export const extrasText = (lines: readonly Extra[]): string => lines.map((one) => `${said(one.name)} ×${one.n}`).join(getLang() === "zh" ? "、" : ", ");
const ASKS: Record<Exclude<TableWant["what"], "order">, Key> = { help: "bwHelp", more: "bwMore", bill: "bwBill" };
export const wantText = (one: Pick<TableWant, "what" | "lines">): string => (one.what === "order" ? extrasText(one.lines) : t(ASKS[one.what]));

/** What's asked for, the table that has waited longest first. `onTable`: that table's own sheet, where its bill and its time are. */
export function WantList({ plan, wants, now, busy, onMove, onTable }: { plan: BookingPlan; wants: readonly TableWant[]; now: number; busy: boolean; onMove: (one: TableWant, move: WantMove) => void; onTable?: (one: TableWant) => void }) {
  return (
    <ul>
      {(onTable ? byTable(wants) : wants).map((one, at, all) => {
        // (a table that wants several things says which it is once)
        const more = onTable !== undefined && at > 0 && all[at - 1].kind === one.kind && all[at - 1].place === one.place;
        const what = (
          <span>
            <strong>{wantText(one)}</strong>
            <Facts parts={[onTable && !more && one.kind !== null && plan.kinds.length > 1 && plan.kinds.find((each) => each.id === one.kind)?.name, now - one.createdAt < 60_000 ? t("bwNow") : t("bwAgo", { n: minutesPast(one.createdAt, now) }), one.lines.length > 0 && plainDollars(extrasSum(one.lines))]} />
          </span>
        );
        return (
          <li key={one.id} data-more={more ? "" : undefined}>
            {onTable ? (
              <button type="button" class="minding-what" onClick={() => onTable(one)}>
                <strong class="want-place">{placeOf(plan, one.kind, one.place)}</strong>
                {what}
              </button>
            ) : (
              <div class="minding-what">{what}</div>
            )}
            <div class="minding-acts">
              {/* (one tap for what's nearly always so; that there's none left is said in the table's own sheet) */}
              {!onTable && one.what === "order" && (
                <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={() => onMove(one, "no")}>
                  {t("bwNone")}
                </button>
              )}
              {/* (more time, and the bill, are given in the table's own sheet) */}
              {onTable && (one.what === "more" || one.what === "bill") ? (
                <button type="button" class="btn btn-primary btn-sm" onClick={() => onTable(one)}>
                  {t(one.what === "bill" ? "bwToBill" : "bwToMore")}
                </button>
              ) : (
                <button type="button" class="btn btn-primary btn-sm" disabled={busy} onClick={() => onMove(one, "done")}>
                  {t(one.what === "order" ? "bwBrought" : "bwWent")}
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** What's on a table's bill besides its time: one more, one fewer, or something off the list. */
export function Extras({ extras, menu, busy, onChange }: { extras: readonly Extra[]; menu: readonly MenuItem[]; busy: boolean; onChange: (extras: Extra[]) => void }) {
  const rest = menu.filter((one) => !one.out && !extras.some((had) => had.name === one.name && had.price === one.price));
  if (!extras.length && !rest.length) return null;
  return (
    <div class="bill-extras" role="group" aria-label={t("bwExtras")}>
      {extras.length > 0 && (
        <ul>
          {extras.map((one) => (
            <li key={`${one.name}/${one.price}`}>
              <span>
                <strong>{one.name}</strong>
                <span class="hint">{plainDollars(one.price * one.n)}</span>
              </span>
              <Stepper text={String(one.n)} lessLabel={t("bwLess", { name: said(one.name) })} moreLabel={t("bwPlus", { name: said(one.name) })} onLess={() => onChange(withExtras(extras, [{ ...one, n: 1 }], -1))} onMore={() => onChange(withExtras(extras, [{ ...one, n: 1 }]))} canLess={!busy} canMore={!busy && one.n < EXTRA_MAX} />
            </li>
          ))}
        </ul>
      )}
      {rest.length > 0 && (
        <details class="board-rest">
          <summary>
            <IconPlus size={16} />
            {t("bwAdd")}
          </summary>
          <div class="bill-menu">
            {rest.map((one) => (
              <button type="button" key={one.id} class="slot" disabled={busy} onClick={() => onChange(withExtras(extras, [{ name: one.name, price: one.price, n: 1 }]))}>
                <strong>{one.name}</strong>
                <span class="hint">{plainDollars(one.price)}</span>
              </button>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
