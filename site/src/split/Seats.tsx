/**
 * 一桌人 (2026-12-21): everyone in the ledger as their face, you first, and under each one where they
 * stand: owed (+) or owing (−). Over them how many they are, which opens everybody on one sheet, to add somebody or take
 * somebody off (Everyone.tsx; Steve, 2026-12-30: 这里应该可以点进去看所有参与的人). A face opens that person's statement, and the last seat is empty: 邀请. It takes
 * the place of a pile of faces that only said how many there are. Those who are one (代付, cover.ts) have one seat:
 * one face of two colours, with what the two come to (Steve, 2026-12-30: 在主界面会把他们两个人合成同一个). While somebody else
 * has something to pay, 替别人付 is at the other end of the line over them (Cover.tsx, CoverSheet; Steve, 2027-01-01: 这个上面应该要有
 * 一个替别人支付的选项).
 *
 * An expense just recorded is seen being shared here: from whoever paid, a light goes to each one who
 * shares it, and what they stand at takes it in.
 */
import { ChevronRight, HandCoins, UserPlus } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { reduced } from "../lib/motion";
import { Button } from "../ui/Button";
import { balances, expensesOf, headOf, oneWith, paidBy, portionsOf, transfersOf, type Ledger } from "./core";
import { canPayFor, CoverSheet } from "./Cover";
import { seatsOf } from "./cover";
import { land } from "./fly";
import { brief, money } from "./format";
import { oneName, personStands, seated } from "./lines";
import { PersonSheet, toneOf } from "./People";
import { OneFace, useLong } from "./parts";
import { change, timings } from "./reveal";
import { say } from "./words";

export function Seats({ ledger, me, lang, landed, mayChange, onInvite, onEdit, onAll }: { ledger: Ledger; me: string | undefined; lang: Lang; landed?: string | null; mayChange?: boolean; onInvite?: () => void; onEdit?: (who: string) => void; /** everybody, on a sheet of their own */ onAll?: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const row = useRef<HTMLUListElement>(null);
  const nets = balances(ledger);
  const started = ledger.members.length > 1 && (expensesOf(ledger).length > 0 || transfersOf(ledger).length > 0);
  // (those who are one sit where the first of them would; somebody who isn't counted any more keeps their seat until they are square)
  const seats = seatsOf(ledger, seated(ledger, me), me);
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
      {(onAll || mayChange) && (
        <div className="split-seats-head">
          {onAll && (
            <button type="button" className="split-seats-all" onClick={onAll}>
              <strong>{say(lang, "people", { n: ledger.members.filter((m) => !m.away).length || ledger.members.length })}</strong>
              <ChevronRight aria-hidden="true" />
              <span className="ui-visually-hidden">{say(lang, "everyoneSee")}</span>
            </button>
          )}
          {mayChange && started && canPayFor(ledger, me) && (
            <Button tone="quiet" size="sm" icon={HandCoins} onClick={() => setPaying(true)}>
              {say(lang, "coverFor")}
            </Button>
          )}
        </div>
      )}
      <ul className={`split-seats${long ? " is-long" : ""}`} ref={row}>
        {seats.map((id) => {
          const net = nets[id] ?? 0;
          const stands = personStands({ net });
          const amount = money(Math.abs(net), ledger.currency, lang);
          return (
            <li key={id} className={oneWith(ledger, id).length > 1 ? "is-one" : undefined}>
              <button type="button" className={`split-seat${started ? ` ${toneOf(net)}` : ""}`} data-seat={id} onClick={() => setOpen(id)}>
                <span className="split-seat-face" data-face={id}>
                  <OneFace ledger={ledger} id={id} />
                </span>
                <span className="split-seat-name">{oneName(ledger, id, me, lang)}</span>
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
      {mayChange && <CoverSheet open={paying} onClose={() => setPaying(false)} ledger={ledger} me={me} lang={lang} />}
    </>
  );
}

/** An expense just recorded, shared out: a light from each one who paid to each one who bears it, and their seat takes it in. */
function share(row: HTMLElement, ledger: Ledger, id: string) {
  const e = ledger.entries.find((x) => x.id === id);
  if (!e || e.kind !== "expense" || reduced()) return;
  const face = (who: string) => row.querySelector<HTMLElement>(`[data-seat="${CSS.escape(who)}"] .split-seat-face`);
  const seats = (of: object) => [...new Set(Object.keys(of).map((id) => headOf(ledger, id)))];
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
  const payers = seats(paidBy(e));
  const sharers = seats(portionsOf(e, ledger));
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
        dot.className = `split-spark ${from.innerHTML.match(/is-tone-\d+/)?.[0] ?? ""}`;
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
