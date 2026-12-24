// 排队等位 on the shop's board (T85; Board.tsx), for whoever stands at the desk: who waits, the first to be
// called first; 叫号, which rings their phone, 入座, which opens a table for them, and 过号 for one who
// isn't there, who can be put back. A row whose turn it could be, with a table free, says so. Someone
// with no phone in their hand is written down here (帮客人取号).
import { useState } from "preact/hooks";
import { BASE } from "../../base";
import type { BookingPlan } from "../../engine/booking";
import type { LineMove, Waiter } from "../../engine/line";
import type { ShopLook } from "../../engine/look";
import { t } from "../i18n";
import { Facts } from "./BookCard";
import { minutesPast, Person, running } from "./BoardParts";
import { IconDown, IconPlus } from "./common";
import { useWide } from "./Desk";
import { PeopleStepper } from "./Times";

/** "3 人" */
const peopleOf = (one: Pick<Waiter, "people">): string | false => one.people > 0 && t(one.people === 1 ? "bookPeopleOne" : "bookPeopleN", { n: one.people });

/** How long since: "26 分", and past an hour as a clock runs, "1:24". */
const sinceText = (since: number, now: number): string => (now - since < 3_600_000 ? t("blMinutes", { n: minutesPast(since, now) }) : running(now - since));

/** On a phone the tables come under the line: this many of those who wait are over them, with whoever's turn it could be, and the rest a tap away. */
const NEXT_SHOWN = 3;
/** The line, on 现在. `ready`: whose turn it could be now, a table of theirs being free. */
export function LinePart({ plan, line, now, ready, busy, onMove, onSeat, onOpen, onAdd }: { plan: BookingPlan; line: readonly Waiter[]; now: number; ready: ReadonlySet<string>; busy: boolean; onMove: (one: Waiter, move: LineMove) => void; onSeat: (one: Waiter) => void; onOpen: (one: Waiter) => void; onAdd: () => void }) {
  const called = line.filter((one) => one.status === "called").sort((a, b) => (a.calledAt ?? 0) - (b.calledAt ?? 0));
  const waiting = line.filter((one) => one.status === "waiting").sort((a, b) => a.no - b.no);
  const gone = line.filter((one) => one.status === "gone").sort((a, b) => b.updatedAt - a.updatedAt);
  const wide = useWide();
  const [all, setAll] = useState(false);
  const next = waiting.filter((one, at) => at < NEXT_SHOWN || ready.has(one.code));
  // (one more is as short as saying there's one more)
  const more = wide || waiting.length - next.length < 2 ? 0 : waiting.length - next.length;
  const row = (one: Waiter) => {
    const late = one.status === "called" && plan.hold > 0 && now - (one.calledAt ?? now) > plan.hold * 60_000;
    return (
      <li key={one.code} data-ready={ready.has(one.code) || one.status === "called" ? "" : undefined}>
        <button type="button" class="minding-what" onClick={() => onOpen(one)}>
          <strong class="waiter-no">{one.no}</strong>
          <span>
            <strong>{one.name || t("bdSomeone")}</strong>
            <Facts class={late ? "problem" : "hint"} parts={[one.status === "called" ? t("blCalledFor", { time: sinceText(one.calledAt ?? now, now) }) : t("blWaited", { time: sinceText(one.createdAt, now) }), peopleOf(one), plan.kinds.length > 1 && one.what]} />
          </span>
        </button>
        <div class="minding-acts">
          {one.status === "called" ? (
            <>
              <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={() => onMove(one, "gone")}>
                {t("blGone")}
              </button>
              <button type="button" class="btn btn-primary btn-sm" disabled={busy} onClick={() => onSeat(one)}>
                {t("blSeat")}
              </button>
            </>
          ) : (
            <button type="button" class={ready.has(one.code) ? "btn btn-primary btn-sm" : "btn btn-quiet btn-sm"} disabled={busy} onClick={() => onMove(one, "call")}>
              {t("blCall")}
            </button>
          )}
        </div>
      </li>
    );
  };
  return (
    <section class="panel board-line" aria-labelledby="board-line">
      <h2 class="board-line-head" id="board-line">
        <strong>{t("blTitle")}</strong>
        <span class="hint">{waiting.length ? t("lineWaiting", { n: waiting.length }) : t("lineNobody")}</span>
        <button type="button" class="link-btn" onClick={onAdd}>
          <IconPlus size={16} />
          {t("blAdd")}
        </button>
      </h2>
      {called.length + waiting.length > 0 && <ul>{[...called, ...(more && !all ? next : waiting)].map(row)}</ul>}
      {more > 0 && (
        <button type="button" class="board-line-more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t("blFewer") : t("blMore", { n: more })}
          <IconDown />
        </button>
      )}
      {gone.length > 0 && (
        <details class="board-rest">
          <summary>
            {t("blMissed", { n: gone.length })}
            <IconDown />
          </summary>
          <ul class="board-list">
            {gone.map((one) => (
              <li key={one.code} class="waiter-gone">
                <span>
                  <strong>{t("lineNo", { n: one.no })}</strong> {one.name}
                </span>
                <button type="button" class="btn btn-quiet btn-sm" disabled={busy} onClick={() => onMove(one, "back")}>
                  {t("blBack")}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

/** One of them: how long they've waited, who it is and how to reach them, and what can be done. */
export function WaiterCard({ one, plan, shop, now, busy, onMove, onSeat }: { one: Waiter; plan: BookingPlan; shop: { name: string; look: Pick<ShopLook, "color"> }; now: number; busy: boolean; onMove: (move: LineMove) => void; onSeat: () => void }) {
  const digits = /^\d{10}$/.test(one.phone);
  // (one message in both languages: whoever waits reads one of them; the address opens with their last four)
  const text = `${t("blSms", { shop: shop.name, n: one.no })} ${location.origin}${BASE}/q/${one.code}`;
  return (
    <div class="stack">
      <p class="hint">{[one.what, one.status === "called" ? t("blCalledFor", { time: sinceText(one.calledAt ?? now, now) }) : t("blWaited", { time: sinceText(one.createdAt, now) }), one.status === "called" && plan.hold > 0 && t("blHold", { n: plan.hold })].filter(Boolean).join(" · ")}</p>
      <Person one={one} />
      <div class="board-lengths">
        {digits && (
          <a class="slot" href={`sms:+1${one.phone}?&body=${encodeURIComponent(text)}`}>
            <strong>{t("blText")}</strong>
          </a>
        )}
        <button type="button" class="slot" disabled={busy} onClick={() => onMove("call")}>
          <strong>{t(one.status === "called" ? "blAgain" : "blCall")}</strong>
        </button>
        <button type="button" class="slot" disabled={busy} onClick={() => onMove("gone")}>
          <strong>{t("blGone")}</strong>
        </button>
      </div>
      <button type="button" class="btn btn-primary btn-block" disabled={busy} onClick={onSeat}>
        {t("blSeat")}
      </button>
    </div>
  );
}

/** Whoever a table could go to, in the sheet of the one that's free now. */
export function NextUp({ one, act, busy, onAct }: { one: Waiter; act: string; busy: boolean; onAct: () => void }) {
  return (
    <div class="board-next">
      <p>{t("blNextUp", { n: one.no, name: one.name || t("bdSomeone") })}</p>
      <button type="button" class="btn btn-primary btn-sm" disabled={busy} onClick={onAct}>
        {act}
      </button>
    </div>
  );
}

/** 帮客人取号: a name is enough; with a number, they can be called or sent a message. `start`: the kind there's a wait for. */
export function WaiterForm({ plan, start, busy, onSave }: { plan: BookingPlan; start: string; busy: boolean; onSave: (input: { kind: string; people: number; name: string; phone: string }) => void }) {
  const [kindId, setKind] = useState(start);
  const kind = plan.kinds.find((one) => one.id === kindId) ?? plan.kinds[0];
  const [people, setPeople] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [missing, setMissing] = useState(false);
  return (
    <form
      class="stack"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) return setMissing(true);
        onSave({ kind: kind.id, people, name: name.trim(), phone: phone.trim() });
      }}
    >
      <p class="hint">{t("blAddHint")}</p>
      {plan.kinds.length > 1 && (
        <div class="row" role="group" aria-label={t("bookKind")}>
          {plan.kinds.map((one) => (
            <button type="button" key={one.id} class="tab" aria-pressed={one.id === kind.id} onClick={() => (setKind(one.id), setPeople(one.seats ? Math.min(people, one.seats) : people))}>
              {one.name}
            </button>
          ))}
        </div>
      )}
      <label class="field">
        <span class="field-label">{t("name")}</span>
        <input type="text" name="name" maxLength={30} autocomplete="off" data-autofocus="" placeholder={t("bdAddName")} value={name} aria-invalid={missing ? "true" : undefined} onInput={(event) => (setName(event.currentTarget.value), setMissing(false))} />
        {missing && <span class="problem">{t("needName")}</span>}
      </label>
      <label class="field">
        <span class="field-label">{t("bdAddPhone")}</span>
        <input type="tel" name="phone" inputMode="tel" maxLength={24} autocomplete="off" placeholder={t("phonePlaceholder")} value={phone} onInput={(event) => setPhone(event.currentTarget.value)} />
      </label>
      <PeopleStepper kind={kind} people={people} onPick={setPeople} />
      <button type="submit" class="btn btn-primary btn-block" disabled={busy}>
        {t("blTake")}
      </button>
    </form>
  );
}
