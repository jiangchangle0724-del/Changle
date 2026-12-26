/**
 * 一桌人 (2026-12-21): everyone in the ledger as their face, you first, and under each one where they
 * stand: owed (+) or owing (−). A face opens that person's statement. Whoever should pay next has a
 * mark on theirs, and the last seat is empty: 邀请. It takes the place of a pile of faces that only
 * said how many there are.
 *
 * An expense just recorded is seen being shared here: from whoever paid, a light goes to each one who
 * shares it, and what they stand at takes it in.
 */
import { UserPlus, Wallet } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { reduced } from "../lib/motion";
import { balances, expensesOf, paidBy, portionsOf, transfersOf, type Ledger } from "./core";
import { land } from "./fly";
import { brief, money } from "./format";
import { nameFor, personStands, seated } from "./lines";
import { nextPayer } from "./next";
import { PersonSheet, toneOf } from "./People";
import { Face, useLong } from "./parts";
import { change, timings } from "./reveal";
import { say } from "./words";

export function Seats({ ledger, me, lang, landed, mayChange, onInvite, onEdit }: { ledger: Ledger; me: string | undefined; lang: Lang; landed?: string | null; mayChange?: boolean; onInvite?: () => void; onEdit?: (who: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const row = useRef<HTMLUListElement>(null);
  const nets = balances(ledger);
  const started = ledger.members.length > 1 && (expensesOf(ledger).length > 0 || transfersOf(ledger).length > 0);
  const next = nextPayer(ledger)?.id;
  const seats = seated(ledger, me);
  const latest = useRef(ledger);
  latest.current = ledger;
  useEffect(() => {
    if (landed && row.current) share(row.current, latest.current, landed);
  }, [landed]);
  // (back from 结清: everyone comes to their seat from where they stood in the picture. They come from
  // outside the row, which would cut them off at its edge: it lets them through until they have sat down)
  useLayoutEffect(() => {
    const el = row.current;
    if (!el || !land(el).size || el.scrollWidth > el.clientWidth + 1) return;
    el.classList.add("is-arriving");
    const { emphasis, enter } = timings();
    const timer = window.setTimeout(() => el.classList.remove("is-arriving"), emphasis + enter);
    return () => window.clearTimeout(timer);
  }, []);
  // (longer than the phone is wide: it slides, and the empty seat stays at the edge)
  const long = useLong(row, [ledger, lang]);
  return (
    <>
      <ul className={`split-seats${long ? " is-long" : ""}`} ref={row}>
        {seats.map((m) => {
          const net = nets[m.id] ?? 0;
          const stands = personStands({ net });
          const name = nameFor(ledger, m.id, me, lang);
          const amount = money(Math.abs(net), ledger.currency, lang);
          return (
            <li key={m.id}>
              <button type="button" className={`split-seat${started ? ` ${toneOf(net)}` : ""}`} data-seat={m.id} onClick={() => setOpen(m.id)}>
                <span className="split-seat-face" data-face={m.id}>
                  <Face name={m.name} ledger={ledger} id={m.id} />
                  {m.id === next && (
                    <span className="split-seat-next" aria-hidden="true">
                      <Wallet />
                    </span>
                  )}
                </span>
                <span className="split-seat-name">{name}</span>
                {started && (
                  <>
                    <span className="split-seat-stands" aria-hidden="true">
                      {net ? `${net > 0 ? "+" : "\u2212"}${brief(net, ledger.currency, lang)}` : say(lang, "personSquare")}
                    </span>
                    <span className="ui-visually-hidden">
                      {say(lang, stands.word)} {net ? amount : ""}
                    </span>
                  </>
                )}
              </button>
            </li>
          );
        })}
        {onInvite && (
          <li className="is-empty">
            <button type="button" className="split-seat" onClick={onInvite}>
              <span className="split-seat-face">
                <UserPlus aria-hidden="true" />
              </span>
              <span className="split-seat-name">{say(lang, "inviteShort")}</span>
            </button>
          </li>
        )}
      </ul>
      <PersonSheet ledger={ledger} who={open} onClose={() => setOpen(null)} me={me} lang={lang} mayChange={mayChange} onEdit={onEdit} />
    </>
  );
}

/** An expense just recorded, shared out: a light from each one who paid to each one who bears it, and their seat takes it in. */
function share(row: HTMLElement, ledger: Ledger, id: string) {
  const e = ledger.entries.find((x) => x.id === id);
  if (!e || e.kind !== "expense" || reduced()) return;
  const face = (who: string) => row.querySelector<HTMLElement>(`[data-seat="${CSS.escape(who)}"] .split-seat-face`);
  const box = row.getBoundingClientRect();
  const middle = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2 - box.left + row.scrollLeft, y: r.top + r.height / 2 - box.top };
  };
  const seen = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return r.right > box.left && r.left < box.right;
  };
  const { enter, emphasis, out, pop } = timings();
  // (a refund comes back the same way it went)
  const payers = Object.keys(paidBy(e));
  const sharers = Object.keys(portionsOf(e, ledger));
  payers.forEach((payer) => {
    const from = face(payer);
    if (!from || !seen(from)) return;
    sharers
      .filter((s) => s !== payer)
      .forEach((sharer, i) => {
        const to = face(sharer);
        if (!to || !seen(to)) return;
        const [a, b] = e.refund ? [middle(to), middle(from)] : [middle(from), middle(to)];
        const dot = document.createElement("li");
        dot.className = `split-spark ${from.firstElementChild?.className.match(/is-tone-\d+/)?.[0] ?? ""}`;
        dot.setAttribute("aria-hidden", "true");
        row.append(dot);
        const lift = Math.min(28, 10 + Math.abs(b.x - a.x) / 8);
        const delay = enter + i * 60;
        const flight = dot.animate(
          [
            { transform: `translate(${a.x}px, ${a.y}px) scale(0.4)`, opacity: 0 },
            { transform: `translate(${a.x + (b.x - a.x) * 0.5}px, ${(a.y + b.y) / 2 - lift}px) scale(1)`, opacity: 1, offset: 0.45 },
            { transform: `translate(${b.x}px, ${b.y}px) scale(0.5)`, opacity: 0.2 },
          ],
          { duration: emphasis + enter, easing: out, delay, fill: "backwards" },
        );
        const over = () => dot.remove();
        flight.finished.then(over, over);
        change(to, [{ transform: "none" }, { transform: "scale(1.12)" }, { transform: "none" }], emphasis, pop, delay + emphasis);
      });
  });
}
