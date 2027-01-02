/**
 * 怎么算出来的, on the screen (worked.ts has the sums): under a transfer, and on a person's statement. Every bill they are in
 * on, with how their part of it comes about (a friend's $312.00 ÷ 12 人); what they laid out themselves, which comes off;
 * what they have transferred already; and what it comes to. Of two who are one (代付), each on their own first, then the two
 * together: $134.00 − $54.00 = $80.00. A bill opens over it to read, with its receipt (Look.tsx).
 */
import { ChevronDown, Paperclip } from "lucide-react";
import { useId, useState } from "react";
import type { Lang } from "../i18n";
import { daysLate, type Expense, lateOn, type Ledger, portionsOf, type Step } from "./core";
import { localDay, money, signedMoney } from "./format";
import { dueNow, lateDays } from "./interest";
import { calledOf, carriedLine, dayLabel, inList, nameFor, offsetLine, paidBy, paysLine, personStands, sharedHow, spentOn, transferLine } from "./lines";
import { LookSheet } from "./Look";
import { Face } from "./parts";
import { say } from "./words";
import { madeUpOf, whoseSum, workedOut, type WorkedLine } from "./worked";

type Props = {
  ledger: Ledger;
  /** whose sum: themselves, or anybody they are one with */
  id: string;
  me: string | undefined;
  lang: Lang;
  /** all there ever was, and not only since everyone was last square */
  every?: boolean;
  /** the transfer it is under, of these: when theirs are several, which ones they are. `now`: still to be made, with the interest on it so far */
  on?: { step: Step; of: readonly Step[]; now?: number };
  /** shut until it is asked for: on a sheet that has something else to do first */
  folded?: boolean;
};

export function WorkedOut({ ledger, id, me, lang, every, on, folded = false }: Props) {
  const [open, setOpen] = useState(!folded);
  /** the bill open over it */
  const [bill, setBill] = useState<string | null>(null);
  const body = useId();
  const w = workedOut(ledger, id, every);
  if (!w.people.some((p) => p.lines.length) && !w.transfers.length) return null;
  // (said as it is for whoever it is: a payer's bills add up to what they pay, somebody owed has theirs the other way round)
  const way = w.by < 0 ? -1 : 1;
  const sum = (n: number) => money(n, ledger.currency, lang);
  const signed = (by: number) => signedMoney(way * by || 0, ledger.currency, lang);
  const today = localDay(Date.now());
  const stands = (by: number) => {
    const s = personStands({ net: -by });
    return `${say(lang, s.word)}${s.amount === null ? "" : ` ${sum(s.amount)}`}`;
  };
  const together = w.people.length > 1;
  const made = on ? madeUpOf(on.of, w.people[0].id) : [];
  // (利息, on each of theirs: it comes on top of what the bills come to)
  const now = on?.now;
  const late = now === undefined ? 0 : way * (made.length ? made : [on!.step]).reduce((n, s) => n + lateOn(ledger, s, now), 0);
  const all = w.by + late;
  const title = say(lang, "worked");
  return (
    <section className="split-worked">
      <h3 className="split-subhead">
        {folded ? (
          <button type="button" className="split-worked-open" aria-expanded={open} aria-controls={body} onClick={() => setOpen((was) => !was)}>
            {title}
            <ChevronDown aria-hidden="true" />
          </button>
        ) : (
          title
        )}
      </h3>
      {open && (
        <div id={body}>
          {/* (都转给一个人: the money only goes through whoever passes it on) */}
          {on && whoseSum(ledger, on.step) !== on.step.from && (
            <p className="split-note">{say(lang, "workedThrough", { hub: nameFor(ledger, on.step.from, me, lang), who: inList(ledger, on.step.to, me, lang) })}</p>
          )}
          {w.people.map((p) => (
            <div key={p.id} className="split-worked-one">
              {together && (
                <p className="split-worked-who">
                  <Face name={ledger.members.find((m) => m.id === p.id)?.name ?? ""} ledger={ledger} id={p.id} />
                  <strong>{nameFor(ledger, p.id, me, lang)}</strong>
                  {/* (what changed hands comes after the two of them: then this is what their bills alone come to) */}
                  <span>{w.transfers.length ? say(lang, "workedBills", { stands: stands(p.by) }) : stands(p.by)}</span>
                </p>
              )}
              {p.lines.length > 0 && (
                <ul className="split-rows">
                  {p.lines.map((x) => (
                    <Line key={x.e.id} title={calledOf(x.e, lang)} onOpen={x.e.carried || x.e.offset ? undefined : () => setBill(x.e.id)} clip={!!x.e.files?.length} how={`${calledOf(x.e, lang) ? "" : `${dayLabel(spentOn(x.e), today, lang)} · `}${howSaid(x, ledger, p.id, me, lang)}`} amount={signed(x.by)} lang={lang} />
                  ))}
                </ul>
              )}
            </div>
          ))}
          {(w.transfers.length > 0 || late !== 0) && (
            <ul className="split-rows split-worked-sent">
              {w.transfers.map(({ t, by }) => (
                <Line key={t.id} title={transferLine(ledger, t, me, lang)} how={`${dayLabel(localDay(t.at), today, lang)} · ${t.moved ? say(lang, "movedTo", { name: t.moved.name }) : say(lang, "paid")}`} amount={signed(by)} lang={lang} />
              ))}
              {late !== 0 && <Line title={say(lang, "workedLate")} how={lateDays(daysLate(ledger, now!), lang)} amount={signed(late)} lang={lang} />}
            </ul>
          )}
          <p className="split-worked-total">
            <span>{say(lang, together ? "workedTogether" : "workedTotal")}</span>
            <strong>{stands(all)}</strong>
            {together && <small>{added([...w.people.map((p) => p.by), ...w.transfers.map((x) => x.by), ...(late ? [late] : [])].map((by) => way * by), all * way, sum)}</small>}
          </p>
          {made.length > 1 && (
            <ul className="split-worked-made">
              {made.map((s) => (
                <li key={`${s.from}-${s.to}`} className={s.from === on!.step.from && s.to === on!.step.to ? "is-this" : undefined}>
                  <span>{paysLine(ledger, s.from, s.to, me, lang)}</span>
                  <span>{sum(now === undefined ? s.amount : dueNow(ledger, s, now))}</span>
                </li>
              ))}
            </ul>
          )}
          {w.earlier && <p className="split-note">{say(lang, "workedEarlier")}</p>}
          <LookSheet ledger={ledger} id={bill} me={me} lang={lang} onClose={() => setBill(null)} />
        </div>
      )}
    </section>
  );
}

/** One line of it. `onOpen`: a bill, which opens; `clip`: it has its receipt. */
function Line({ title, how, amount, lang, onOpen, clip = false }: { title: string | null; how: string; amount: string; lang: Lang; onOpen?: () => void; clip?: boolean }) {
  const line = (
    <>
      <span className="split-row-text">
        <span className="split-row-title">
          <strong className={title ? undefined : "is-quiet"}>{title ?? say(lang, "noNote")}</strong>
          {clip && (
            <>
              <Paperclip aria-hidden="true" />
              <span className="ui-visually-hidden"> {say(lang, "photoMark")}</span>
            </>
          )}
        </span>
        <span>{how}</span>
      </span>
      <span className="split-row-amount">{amount}</span>
    </>
  );
  return (
    <li>
      {onOpen ? (
        <button type="button" className="split-row" onClick={onOpen}>
          {line}
        </button>
      ) : (
        <div className="split-row is-still">{line}</div>
      )}
    </li>
  );
}

/** $134.00 − $54.00 = $80.00: what adds first, then what comes off. */
function added(parts: number[], all: number, sum: (n: number) => string): string {
  const [more, less] = [parts.filter((n) => n > 0), parts.filter((n) => n < 0)];
  return `${[...more, ...less].map((n, i) => `${i === 0 ? (n < 0 ? "−" : "") : n < 0 ? " − " : " + "}${sum(Math.abs(n))}`).join("")} = ${sum(all)}`;
}

/** How somebody's part of an expense comes about, where that is a sum anyone can do: $312.00 ÷ 12 人, $90.00 × 2/5 份. */
function divided(e: Expense, l: Ledger, who: string, lang: Lang): string | null {
  const amount = money(e.amount, l.currency, lang);
  if (e.items) return null;
  if (e.split.how === "equal") return e.split.among.length > 1 ? say(lang, "workedEven", { amount, n: e.split.among.length }) : null;
  if (e.split.how === "exact") return null;
  return say(lang, "workedShares", { amount, n: e.split.shares[who] ?? 0, all: Object.values(e.split.shares).reduce((a, n) => a + n, 0) });
}

/** A line of it in words: who paid and how theirs comes about; of what they paid themselves, how much that was, and what of it is theirs. */
function howSaid({ e, paid, share }: WorkedLine, l: Ledger, who: string, me: string | undefined, lang: Lang): string {
  if (e.carried) return carriedLine(e, l, me, lang);
  if (e.offset) return offsetLine(e, l, me, lang);
  const sum = (n: number) => money(n, l.currency, lang);
  const how = divided(e, l, who, lang);
  if (!paid) return `${paidBy(e, l, me, lang)} · ${how ?? `${sum(e.amount)} · ${sharedHow(e, l, me, lang)}`}`;
  const said = { paid: sum(paid), share: sum(share) };
  if (!(who in portionsOf(e, l))) return say(lang, e.refund ? "workedGotAll" : "workedPaidAll", said);
  const own = how ? say(lang, "workedOwn", { how, share: said.share }) : say(lang, "workedOwnSaid", { share: said.share, how: sharedHow(e, l, me, lang) });
  return `${say(lang, e.refund ? "workedGot" : "workedPaid", said)} · ${own}`;
}
