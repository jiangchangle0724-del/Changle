/**
 * The people of a ledger, laid out: 每个人 under the plan to settle up, one person's statement on a
 * sheet, and how they take money (收款方式).
 */
import { Check, Copy, Pencil } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { AdjustButton, Changed, useAdjusting } from "./Adjust";
import type { Ledger, Member } from "./core";
import { canCover, CoverButton, useCovering } from "./Cover";
import { localDay, money } from "./format";
import { useDay } from "./Late";
import { calledOf, dayLabel, nameFor, paysLine, personLine, personStands, spentOn } from "./lines";
import { changedFor, sidesFor } from "./offset";
import { PAY_MAX, tidy } from "./ops";
import { copyText, Face, useKeyboardUp } from "./parts";
import { peopleOf, statementOf } from "./people";
import { record } from "./syncing";
import { say } from "./words";

/**
 * One person's 收款方式 on a transfer to them (or on their statement): what they said, to copy. When
 * they haven't said and they are this phone's owner, a field to say it (the ledger takes it like a
 * name: changes.ts, pay); when it is someone else, that they haven't.
 */
export function PayFor({ ledger, member, me, lang, mayChange }: { ledger: Ledger; member: Member; me: string | undefined; lang: Lang; mayChange: boolean }) {
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const [typed, setTyped] = useState("");
  const mine = member.id === me;
  const of = mine ? say(lang, "payOfYou") : say(lang, "payOf", { who: member.name });
  if (member.pay)
    return (
      <div className="split-pay">
        <span className="split-pay-label">{of}</span>
        <span className="split-pay-line">
          <strong>{member.pay}</strong>
          <Button
            tone="quiet"
            size="sm"
            icon={copied === "done" ? Check : Copy}
            onClick={async () => setCopied((await copyText(member.pay ?? "")) ? "done" : "failed")}
          >
            {say(lang, copied === "done" ? "copied" : copied === "failed" ? "copyFailed" : "copyPay")}
          </Button>
        </span>
      </div>
    );
  if (!mine || !mayChange) return <p className="split-note">{say(lang, "payMissing", { who: nameFor(ledger, member.id, me, lang) })}</p>;
  const pay = tidy(typed, PAY_MAX);
  return (
    <form
      className="split-pay"
      onSubmit={(e) => {
        e.preventDefault();
        if (pay) record(ledger.id, { do: "pay", member: member.id, pay });
      }}
    >
      <label className="split-pay-label" htmlFor="split-pay-mine">
        {say(lang, "payAddMine")}
      </label>
      <span className="field">
        <input id="split-pay-mine" value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={PAY_MAX} placeholder={say(lang, "payHint")} inputMode="email" autoComplete="email" enterKeyHint="done" />
        <Button tone="quiet" size="sm" type="submit" disabled={!pay}>
          {say(lang, "paySave")}
        </Button>
      </span>
    </form>
  );
}

/** Owed in the colour of 借出, owing in the colour of 借入, square quiet: as the rows of 账目 say it. */
export const toneOf = (net: number) => (net > 0 ? "is-owed" : net < 0 ? "is-owing" : "is-even");

/**
 * One person's statement, on a sheet: the sums as a sum, then every expense they paid or share in and
 * every transfer they made or got. Opened from 每个人, and by their face on the ledger's page (Seats.tsx).
 * What they still pay, or get, can be changed here in all (改金额, Adjust.tsx; Steve, 2026-12-25: 修改他个人的总金额), but
 * for your own: yours goes by each transfer.
 */
export function PersonSheet({ ledger, who, onClose, me, lang, mayChange, onEdit }: { ledger: Ledger; who: string | null; onClose: () => void; me: string | undefined; lang: Lang; /** not a locked ledger, nor one opened to look at */ mayChange?: boolean; /** on to their line on the people's own sheet, where a name and 收款方式 are changed */ onEdit?: (who: string) => void }) {
  // the person the sheet shows, kept while it slides away so it doesn't empty on its way out
  const last = useRef<string | null>(null);
  if (who) last.current = who;
  const shown = who ?? last.current;
  const person = shown ? peopleOf(ledger).find((p) => p.id === shown) : undefined;
  const statement = shown ? statementOf(ledger, shown) : null;
  const sum = (n: number) => money(n, ledger.currency, lang);
  const today = localDay(Date.now());
  const paidCount = statement?.expenses.filter((x) => x.paid > 0).length ?? 0;
  const shareCount = statement?.expenses.filter((x) => x.share > 0).length ?? 0;
  const counted = (n: number) => (n === 1 ? say(lang, "personCountOne") : say(lang, "personCount", { n }));
  const sides = useMemo(() => (shown && mayChange ? sidesFor(ledger, shown, me) : null), [ledger, shown, me, mayChange]);
  const adjusting = useAdjusting({ ledger, sides, me, lang, now: useDay(), keyboard: useKeyboardUp(!!who), onSaved: onClose });
  // 替别人付 (Cover.tsx): they pay for others, or somebody else pays all of theirs
  const whose = useMemo(() => (shown && mayChange && canCover(ledger, { who: shown }) ? { who: shown } : null), [ledger, shown, mayChange]);
  const covering = useCovering({ ledger, whose, me, lang, now: useDay(), onSaved: onClose });
  // (closed in the middle of a change, it comes up as itself again)
  useLayoutEffect(() => {
    if (!who) return;
    adjusting.stop();
    covering.stop();
  }, [who]);
  return (
    <Sheet open={!!who} onClose={onClose} lang={lang} category="tool" title={shown ? nameFor(ledger, shown, me, lang) : ""} footer={adjusting.ends ?? covering.ends}>
      {adjusting.body}
      {covering.body}
      {person && statement && !adjusting.on && !covering.on && (
        <div className="split-statement">
          <dl className="split-summary">
            <div>
              <dt>{say(lang, "personPaid")}</dt>
              <dd>
                {sum(person.paid)}
                {paidCount > 0 && <small>{counted(paidCount)}</small>}
              </dd>
            </div>
            <div>
              <dt>{say(lang, "personShare")}</dt>
              <dd>
                {sum(person.share)}
                {shareCount > 0 && <small>{counted(shareCount)}</small>}
              </dd>
            </div>
            {person.sent > 0 && (
              <div>
                <dt>{say(lang, "personSent")}</dt>
                <dd>{sum(person.sent)}</dd>
              </div>
            )}
            {person.received > 0 && (
              <div>
                <dt>{say(lang, "personReceived")}</dt>
                <dd>{sum(person.received)}</dd>
              </div>
            )}
            {person.carried !== 0 && (
              <div>
                <dt>{say(lang, person.carried > 0 ? "personBroughtGets" : "personBroughtOwes")}</dt>
                <dd>{sum(Math.abs(person.carried))}</dd>
              </div>
            )}
            {person.offset !== 0 && (
              <div>
                <dt>{say(lang, person.offset > 0 ? "personOffsetGets" : "personOffsetOwes")}</dt>
                <dd>{sum(Math.abs(person.offset))}</dd>
              </div>
            )}
            {person.covers !== 0 && (
              <div>
                <dt>{say(lang, person.covers > 0 ? "personCoverGets" : "personCoverOwes")}</dt>
                <dd>{sum(Math.abs(person.covers))}</dd>
              </div>
            )}
            <div className="is-total">
              <dt>{say(lang, personStands(person).word)}</dt>
              <dd>{sum(Math.abs(person.net))}</dd>
            </div>
          </dl>
          <p className="split-note">{say(lang, person.offset || person.covers ? "personHowOffset" : "personHow")}</p>
          {(sides || whose) && (
            <div className="split-statement-change">
              {sides && <AdjustButton lang={lang} onClick={adjusting.begin} />}
              {whose && <CoverButton lang={lang} onClick={covering.begin} />}
              <Changed ledger={ledger} told={changedFor(ledger, person.id)} amount={Math.abs(person.net)} me={me} lang={lang} mayChange />
            </div>
          )}
          {/* (a 查看链接's ledger has nobody's: the server keeps it back) */}
          {(() => {
            const m = ledger.members.find((x) => x.id === person.id);
            return m?.pay ? <PayFor ledger={ledger} member={m} me={me} lang={lang} mayChange={false} /> : null;
          })()}
          {statement.expenses.length > 0 && (
            <>
              <h3 className="split-subhead">{say(lang, "statementExpenses")}</h3>
              <ul className="split-rows">
                {statement.expenses.map(({ expense: e, paid, share }) => (
                  <li key={e.id}>
                    <div className="split-row is-still">
                      <span className="split-row-text">
                        <strong className={calledOf(e, lang) ? undefined : "is-quiet"}>{calledOf(e, lang) ?? say(lang, "noNote")}</strong>
                        <span>
                          {dayLabel(spentOn(e), today, lang)}
                          {/* (a refund: what they got back, and their part of it, back to them) */}
                          {paid > 0 && ` · ${say(lang, e.refund ? "refundGot" : "personPaid")} ${sum(paid)}`}
                        </span>
                      </span>
                      <span className="split-row-amount">
                        {share > 0 ? (
                          <>
                            <small>{say(lang, e.refund ? "refundBack" : "personShare")}</small>
                            {sum(share)}
                          </>
                        ) : (
                          <small>{say(lang, "personNoShare")}</small>
                        )}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          {statement.transfers.length > 0 && (
            <>
              <h3 className="split-subhead">{say(lang, "statementTransfers")}</h3>
              <ul className="split-rows">
                {statement.transfers.map((t) => (
                  <li key={t.id}>
                    <div className="split-row is-still">
                      <span className="split-row-text">
                        <strong>{paysLine(ledger, t.from, t.to, me, lang)}</strong>
                        <span>{dayLabel(localDay(t.at), today, lang)}</span>
                      </span>
                      <span className="split-row-amount">
                        {sum(t.amount)}
                        {!!t.late && <small>{say(lang, "lateExtra", { amount: sum(t.late) })}</small>}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          {onEdit && (
            <Button
              tone="quiet"
              block
              icon={Pencil}
              onClick={() => {
                onClose();
                if (who) onEdit(who);
              }}
            >
              {say(lang, "personEdit")}
            </Button>
          )}
        </div>
      )}
    </Sheet>
  );
}

/**
 * 每个人: a row each, in the roster's order: their name and what they paid and shared (and sent and
 * received), and on the right where that leaves them. A row opens that person's statement.
 */
export function People({ ledger, me, lang, mayChange }: { ledger: Ledger; me: string | undefined; lang: Lang; mayChange?: boolean }) {
  const people = peopleOf(ledger);
  const [open, setOpen] = useState<string | null>(null);
  const sum = (n: number) => money(n, ledger.currency, lang);
  const stands = (p: { net: number }) => {
    const s = personStands(p);
    return (
      <span className={`split-row-amount ${toneOf(p.net)}`}>
        <small>{say(lang, s.word)}</small>
        {s.amount !== null && sum(s.amount)}
      </span>
    );
  };
  // each one's balance as a bar from the middle, against the biggest: owed to the right, owing to the
  // left, so who is furthest out reads down the list at a glance (2026-12-20)
  const most = Math.max(1, ...people.map((p) => Math.abs(p.net)));
  return (
    <>
      <h3 className="split-subhead">{say(lang, "eachPerson")}</h3>
      <ul className="split-rows split-people">
        {people.map((p) => {
          const reach = (Math.abs(p.net) / most) * 100;
          return (
            <li key={p.id}>
              <button type="button" className="split-row is-person" onClick={() => setOpen(p.id)}>
                <Face name={ledger.members.find((m) => m.id === p.id)?.name ?? ""} ledger={ledger} id={p.id} />
                <span className="split-row-text">
                  <strong>{nameFor(ledger, p.id, me, lang)}</strong>
                  {/* (it breaks between its parts, never inside one: 已收 stays one word, its dot at the line's end) */}
                  <span className="split-person-line">
                    {personLine(p, ledger.currency, lang)
                      .split(" · ")
                      .map((part, i, all) => (
                        <span key={i} className="split-part">
                          {part}
                          {i < all.length - 1 && " · "}
                        </span>
                      ))}
                  </span>
                </span>
                {stands(p)}
                {/* (under the words and the amount, every row's bar as long as the next one's, so their
                    middles line up down the list) */}
                <svg className={`split-balance ${toneOf(p.net)}`} viewBox="-100 0 200 4" preserveAspectRatio="none" aria-hidden="true">
                  <rect x={-100} width={200} height={4} />
                  {reach > 0 && <rect x={p.net < 0 ? -reach : 0} width={reach} height={4} />}
                  <rect x={-0.6} width={1.2} height={4} />
                </svg>
              </button>
            </li>
          );
        })}
      </ul>
      <PersonSheet ledger={ledger} who={open} onClose={() => setOpen(null)} me={me} lang={lang} mayChange={mayChange} />
    </>
  );
}
