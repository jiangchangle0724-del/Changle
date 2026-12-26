// The host's own tools, in one sheet: who was asked, by when, where it is, how few is too few, filling
// in for someone, and running the gathering from another phone. Each opens a sheet of its own.
import { CalendarX2, ChevronRight, HandHelping, KeyRound, ListChecks, MapPin, Smartphone, UsersRound } from "lucide-preact";
import { useState } from "preact/hooks";
import { addDays, clock, dayLabel, deadlineAt, deadlineDays, deadlinePicks, INVITED_MAX, sameName, splitNames, wallAt, weekdayLabel, withNames } from "../../engine";
import type { Day, EventState, Person, Reader } from "../../engine";
import type { HostAction } from "../../room/event";
import { adminCodeOf, api, ApiFail, type Crew } from "../api";
import { t, type Key } from "../i18n";
import { CopyButton, IconStar, Sheet, useLang } from "./common";
import { Face } from "./Faces";
import { field, minutesOf } from "./Times";

const icon = { size: 22, strokeWidth: 2, "aria-hidden": true, focusable: "false" } as const;

export function ManageSheet({ state, say, late, place, onAct, onOpen, onClose }: { state: EventState; say: Reader; late: boolean; /** where it is, once that's known */ place?: string; onAct: (action: HostAction) => void; onOpen: (what: "invited" | "deadline" | "spot" | "proxy" | "move" | "admin") => void; onClose: () => void }) {
  const lang = useLang();
  const names = state.invited.join(lang === "zh" ? "、" : ", ");
  return (
    <Sheet title={t("hostTitle")} onClose={onClose}>
      <ul class="rows">
        {/* (every week: who is asked, by when, and how many it takes is behind them) */}
        {!state.weekly && (
          <>
            <li>
              <button type="button" class="row-btn row-icon" onClick={() => onOpen("invited")}>
                <ListChecks {...icon} />
                <span>
                  <b>{t("invitedTitle")}</b>
                  <small>{names || (state.seats ? t("seatsN", { n: state.seats }) : t("invitedWhy"))}</small>
                </span>
                <ChevronRight {...icon} />
              </button>
            </li>
            <li>
              <button type="button" class="row-btn row-icon" onClick={() => onOpen("deadline")}>
                <CalendarX2 {...icon} />
                <span>
                  <b>{t("deadlineTitle")}</b>
                  <small>{state.deadline === null ? t("deadlineWhy") : late ? t("deadlineOver") : state.auto && !state.settled ? t("deadlineAuto", { when: say.moment(state.deadline) }) : say.moment(state.deadline)}</small>
                </span>
                <ChevronRight {...icon} />
              </button>
            </li>
          </>
        )}
        {/* (for a call nobody goes anywhere) */}
        {!say.call && (
          <li>
            <button type="button" class="row-btn row-icon" onClick={() => onOpen("spot")}>
              <MapPin {...icon} />
              <span>
                <b>{t("spotTitle")}</b>
                <small>{place ?? t("spotWhy")}</small>
              </span>
              <ChevronRight {...icon} />
            </button>
          </li>
        )}
        {!state.weekly && (
          <li>
            <div class="row-btn row-icon">
              <UsersRound {...icon} />
              <span>
                <b id="min-label">{t("minPeople")}</b>
                <small>{t("minWhy")}</small>
              </span>
              <div class="stepper" role="group" aria-labelledby="min-label">
                <button type="button" aria-label={t("fewer")} disabled={state.minPeople <= 1} onClick={() => onAct({ do: "edit", minPeople: state.minPeople - 1 })}>
                  −
                </button>
                <output aria-live="polite">{state.minPeople}</output>
                <button type="button" aria-label={t("more")} disabled={state.minPeople >= 40} onClick={() => onAct({ do: "edit", minPeople: state.minPeople + 1 })}>
                  +
                </button>
              </div>
            </div>
          </li>
        )}
        <li>
          <button type="button" class="row-btn row-icon" onClick={() => onOpen("proxy")}>
            <HandHelping {...icon} />
            <span>
              <b>{t(state.weekly ? "weekAdd" : "proxyTitle")}</b>
              <small>{t(state.weekly ? "weekAddWhy" : "proxyWhy")}</small>
            </span>
            <ChevronRight {...icon} />
          </button>
        </li>
        <li>
          <button type="button" class="row-btn row-icon" onClick={() => onOpen("move")}>
            <Smartphone {...icon} />
            <span>
              <b>{t("hostMove")}</b>
              <small>{t("hostMoveWhy")}</small>
            </span>
            <ChevronRight {...icon} />
          </button>
        </li>
        {adminCodeOf(state.code) && (
          <li>
            <button type="button" class="row-btn row-icon" onClick={() => onOpen("admin")}>
              <KeyRound {...icon} />
              <span>
                <b>{t("adminLabel")}</b>
                <small>{t("adminWhy")}</small>
              </span>
              <ChevronRight {...icon} />
            </button>
          </li>
        )}
      </ul>
      <p class="hint">{t("hostNote")}</p>
    </Sheet>
  );
}

/** The code that makes another phone a host too: kept on the phone that made the gathering. */
export function AdminSheet({ code, onClose }: { code: string; onClose: () => void }) {
  useLang();
  const admin = adminCodeOf(code) ?? "";
  return (
    <Sheet title={t("adminLabel")} onClose={onClose}>
      <output class="admin-code">{admin}</output>
      <p class="hint">{t("adminNote")}</p>
      <CopyButton text={admin} label={t("copyAdmin")} kind="ink" />
    </Sheet>
  );
}

/** Someone at the table, to the host: what they gave, whether it can go on without them, and out. `weekly`: where it is every week, whether they come every week, and to the next one. */
export function PersonSheet({ person, tone, weekly, onAct, onFill, onOnly, onClose }: { person: Person; tone: number; weekly?: { every: 1 | 2 | undefined; comes: boolean; onComes: (comes: boolean) => void }; onAct: (action: HostAction) => void; onFill: (id: string) => void; onOnly: () => void; onClose: () => void }) {
  useLang();
  const [asking, setAsking] = useState(false);
  const n = Object.keys(person.answers).length;
  return (
    <Sheet title={person.name} onClose={onClose}>
      <p class="person-line">
        <Face name={person.name} tone={tone} size={52} />
        <span>
          {weekly ? t(weekly.every === 2 ? "personWeekly" : weekly.every === 1 ? "personMaybe" : "personSome") : n === 0 ? t("slotsNone") : n === 1 ? t("slotsPickedOne") : t("slotsPicked", { n })}
          {person.proxy && !weekly && <small>{t("proxyNote")}</small>}
        </span>
      </p>
      {weekly ? (
        <button type="button" class="btn btn-ink btn-block btn-lg" onClick={() => weekly.onComes(!weekly.comes)}>
          {t(weekly.comes ? "personOut" : "personIn")}
        </button>
      ) : (
        <>
          <button type="button" class="btn btn-quiet btn-block" onClick={onOnly}>
            {t("onlyThem", { name: person.name })}
          </button>
          {person.proxy && (
            <button type="button" class="btn btn-quiet btn-block" onClick={() => onFill(person.id)}>
              {t("proxyEdit", { name: person.name })}
            </button>
          )}
          <button type="button" class="btn btn-quiet btn-block" aria-pressed={person.must} onClick={() => onAct({ do: "must", id: person.id, must: !person.must })}>
            <IconStar size={16} />
            {person.must ? t("unmarkMust") : t("markMust")}
          </button>
          <p class="hint">{t("mustNote")}</p>
        </>
      )}
      {asking ? (
        <div class="confirm" role="alert">
          <p>{t("removeAsk", { name: person.name })}</p>
          <div class="pair">
            <button type="button" class="btn btn-quiet" onClick={() => setAsking(false)}>
              {t("cancel")}
            </button>
            <button type="button" class="btn btn-danger" onClick={() => onAct({ do: "remove", id: person.id })}>
              {t("removeYes")}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" class="link-btn danger" onClick={() => setAsking(true)}>
          {t("remove")}
        </button>
      )}
    </Sheet>
  );
}

/** Fill in for someone (代填): whose times. A name filled in for before goes on with that row. `weekly`: there is nothing to fill in, they come every week. */
export function ProxySheet({ people, weekly = false, onStart, onClose }: { people: readonly Person[]; weekly?: boolean; onStart: (name: string) => void; onClose: () => void }) {
  useLang();
  const [typed, setTyped] = useState("");
  const name = typed.trim();
  // someone of that name filled in for themselves: nothing to do for them
  const self = name ? people.find((p) => !p.proxy && sameName(p.name, name)) : undefined;
  const before = name ? people.find((p) => p.proxy && sameName(p.name, name)) : undefined;
  return (
    <Sheet title={t(weekly ? "weekAdd" : "proxyTitle")} onClose={onClose}>
      <form
        class="who-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (name && !self) onStart(name);
        }}
      >
        <p class="hint">{t(weekly ? "weekAddNote" : "proxyNote")}</p>
        <label class="field">
          <span class="field-label">{t(weekly ? "weekAddWho" : "proxyWho")}</span>
          <input data-autofocus type="text" maxLength={16} value={typed} placeholder={t("proxyPlaceholder")} enterkeyhint="go" onInput={(event) => setTyped(event.currentTarget.value)} />
        </label>
        {self && (
          <p class="problem" role="alert">
            {t("proxySelf", { name: self.name })}
          </p>
        )}
        <button type="submit" class="btn btn-ink btn-block btn-lg" disabled={!name || !!self}>
          {weekly ? t("weekAddGo") : before ? t("proxyGoOn", { name: before.name }) : t("proxyGo")}
        </button>
      </form>
    </Sheet>
  );
}

/** The host's list of who to ask, as typed: one name a line, or with 、，, between. */
export function InvitedSheet({ invited, crews, onSave, onSeats, onClose }: { invited: string[]; crews: Crew[]; onSave: (list: string[]) => void; /** only how many, without names */ onSeats: () => void; onClose: () => void }) {
  useLang();
  const [text, setText] = useState(() => invited.join("\n"));
  // as the server will keep it: each name once
  const list = splitNames(text).filter((name, i, all) => all.findIndex((other) => sameName(other, name)) === i);
  const many = list.length > INVITED_MAX;
  return (
    <Sheet
      title={t("invitedTitle")}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-ink btn-block btn-lg" disabled={many} onClick={() => onSave(list)}>
          {t("invitedSave")}
        </button>
      }
    >
      {crews.length > 0 && (
        <div class="field">
          <span class="field-label" id="crews-label">
            {t("crewFrom")}
          </span>
          {/* the people of a gathering hosted before, brought onto what's typed */}
          <div class="chips" role="group" aria-labelledby="crews-label">
            {crews.map((c) => (
              <button key={c.code} type="button" class="chip" onClick={() => setText(withNames(splitNames(text), c.names).join("\n"))}>
                {t("crewChip", { title: c.title, n: c.names.length })}
              </button>
            ))}
          </div>
        </div>
      )}
      <label class="field">
        <span class="field-label">{t("invitedHint")}</span>
        <textarea data-autofocus rows={5} maxLength={800} value={text} placeholder={t("invitedPlaceholder")} onInput={(event) => setText(event.currentTarget.value)} />
      </label>
      <p class={many ? "problem" : "hint"} aria-live="polite">
        {many ? t("invitedTooMany", { n: INVITED_MAX }) : list.length === 1 ? t("invitedCountOne") : t("invitedCount", { n: list.length })}
      </p>
      {invited.length === 0 && list.length === 0 && (
        <button type="button" class="link-btn center" onClick={onSeats}>
          {t("seatsOnly")}
        </button>
      )}
    </Sheet>
  );
}

const COUNTS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20] as const;
/** 连你一共几个人: that many chairs go round the table, and the page knows when everyone's in. Names say it better, a tap away. */
export function SeatsSheet({ seats, answered, onSet, onNames, onClose }: { seats: number; /** no fewer chairs than have answered */ answered: number; onSet: (n: number) => void; onNames: () => void; onClose: () => void }) {
  useLang();
  return (
    <Sheet title={t("seatsTitle")} sub={t("seatsWhy")} onClose={onClose}>
      <div class="counts" role="group" aria-label={t("seatsTitle")}>
        {COUNTS.filter((n) => n >= answered).map((n) => (
          <button key={n} type="button" aria-pressed={n === seats} onClick={() => onSet(n)}>
            {n}
          </button>
        ))}
      </div>
      <button type="button" class="link-btn center" onClick={onNames}>
        {t("seatsNames")}
      </button>
      {seats > 0 && (
        <button type="button" class="link-btn center" onClick={() => onSet(0)}>
          {t("seatsNone")}
        </button>
      )}
    </Sheet>
  );
}

/** When to answer by: one of the evenings coming up, with one tap; or any day and time up to the last day asked about. */
export function DeadlineSheet({ state, say, onSet, onClear, onClose }: { state: EventState; say: Reader; onSet: (at: number) => void; onClear: () => void; onClose: () => void }) {
  const lang = useLang();
  const now = Date.now();
  const today = say.today(now);
  // (in a call: the days as they are by the host's own clock)
  const asked = state.days.map((d) => say.dayOf(d, "eve", 18 * 60));
  const picks = deadlinePicks(now, asked, say.tz);
  const days = deadlineDays(today, asked);
  const set = state.deadline !== null && state.deadline > now ? state.deadline : null;
  const [own, setOwn] = useState(picks.length === 0 || (set !== null && picks.every((pick) => pick.at !== set)));
  // the deadline there is, while it's ahead; otherwise the first evening offered
  const [[day, minutes], setPick] = useState<[Day, number]>(() => (set !== null ? [wallAt(say.tz, set).day, wallAt(say.tz, set).minutes] : [picks[0]?.day ?? days[days.length - 1], picks[0]?.minutes ?? 20 * 60]));
  const at = deadlineAt(day, minutes, say.tz);
  const past = at <= now;
  const typed = (event: Event) => {
    const next = minutesOf((event.currentTarget as HTMLInputElement).value);
    if (next !== null) setPick([day, next]);
  };
  return (
    <Sheet
      title={t("deadlineTitle")}
      onClose={onClose}
      footer={
        own ? (
          <button type="button" class="btn btn-ink btn-block btn-lg" disabled={past} onClick={() => onSet(at)}>
            {t("deadlineGo")}
          </button>
        ) : undefined
      }
    >
      <p class="hint">{t("deadlineHint")}</p>
      {picks.length > 0 && (
        <div class="choice choice-3" role="group" aria-label={t("deadlineTitle")}>
          {picks.map((pick) => (
            <button key={pick.at} type="button" aria-pressed={state.deadline === pick.at} onClick={() => onSet(pick.at)}>
              <b>{pick.in === 0 ? t("deadlineTonight") : pick.in === 1 ? t("deadlineNext") : t("deadlineEvening", { day: weekdayLabel(pick.day, lang) })}</b>
              <small>{clock(pick.minutes, lang)}</small>
            </button>
          ))}
        </div>
      )}
      {own ? (
        <div class="deadline-fields">
          <label class="field">
            <span class="field-label">{t("deadlineDay")}</span>
            <select value={day} onChange={(event) => setPick([event.currentTarget.value as Day, minutes])}>
              {days.map((d) => (
                <option key={d} value={d}>
                  {d === today ? t("deadlineToday", { day: dayLabel(d, lang) }) : d === addDays(today, 1) ? t("deadlineTomorrow", { day: dayLabel(d, lang) }) : dayLabel(d, lang)}
                </option>
              ))}
            </select>
          </label>
          <label class="field">
            <span class="field-label">{t("deadlineTime")}</span>
            <input type="time" step={60} value={field(minutes)} onInput={typed} onChange={typed} />
          </label>
        </div>
      ) : (
        <button type="button" class="link-btn" onClick={() => setOwn(true)}>
          {t("deadlineOther")}
        </button>
      )}
      {own && past && (
        <p class="problem" role="alert">
          {t("deadlinePast")}
        </p>
      )}
      {state.deadline !== null && (
        <button type="button" class="link-btn" onClick={onClear}>
          {t("deadlineClear")}
        </button>
      )}
    </Sheet>
  );
}

/** The host on a phone that isn't one yet: the six digits make it one. */
export function ClaimSheet({ code, onDone, onClose }: { code: string; onDone: () => void; onClose: () => void }) {
  useLang();
  const [digits, setDigits] = useState("");
  const [problem, setProblem] = useState<Key | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(event: Event) {
    event.preventDefault();
    if (busy || digits.length !== 6) return;
    setBusy(true);
    setProblem(null);
    try {
      await api.claim(code, digits);
      onDone();
    } catch (error) {
      const why = error instanceof ApiFail ? error.code : "network";
      setProblem(why === "wrong" ? "claimWrong" : why === "locked" ? "claimLocked" : why === "limit" ? "claimLimit" : "failed");
      setBusy(false);
    }
  }
  return (
    <Sheet title={t("claimTitle")} onClose={onClose}>
      <form class="who-form" onSubmit={submit}>
        <p class="hint">{t("claimHint")}</p>
        <label class="field">
          <span class="sr-only">{t("adminLabel")}</span>
          <input class="code-input" data-autofocus type="text" inputMode="numeric" autocomplete="off" pattern="[0-9]*" maxLength={6} value={digits} onInput={(event) => (setDigits(event.currentTarget.value.replace(/\D/g, "")), setProblem(null))} />
        </label>
        {problem && (
          <p class="problem" role="alert">
            {t(problem)}
          </p>
        )}
        <button type="submit" class="btn btn-ink btn-block btn-lg" disabled={busy || digits.length !== 6}>
          {t("claimDo")}
        </button>
      </form>
    </Sheet>
  );
}
