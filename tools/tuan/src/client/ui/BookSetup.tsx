// 在线预约的设置 (T80; /tuan/my/s/<shop>/booking): what can be booked at a shop, when, and by which rules.
// The first time it asks one thing, what kind of place it is, and fills in what's usual there
// (src/engine/booking.ts presetPlan), so all that's left is how many tables and what an hour costs.
// What's on the page is a whole plan all along: checked here as the server checks it, then saved in one go.
import "../i18n-book";
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { BookingSetup } from "../../api";
import { BASE } from "../../base";
import { BILL_LEASTS, BILL_STEPS, charged, fitLabels, RATES_MAX, readLabels, BOOKING_CLOSE_MAX, BOOKING_COUNT_MAX, BOOKING_KINDS_MAX, BOOKING_NOTE_MAX, BOOKING_PRESETS, BOOKING_SEATS_MAX, BOOKING_STEPS, BOOKING_UNITS, presetPlan, readBookingPlan, type BookingHours, type BookingKind, type BookingPlan, type BookingPreset, type BookingRate, type BookingUnit, type PlanError } from "../../engine/booking";
import { vancouverDay } from "../../engine/time";
import type { ShopKind } from "../../engine/types";
import { ApiFail, getShop } from "../api";
import { getBookSetup, saveBookSetup } from "../api-book";
import { cents, centsText } from "../cents";
import { getLang, slotDayWords, t, type Key } from "../i18n";
import { Facts, longText, priceLine, unitCount } from "./BookCard";
import { BRAND_TOKENS, IconCalendar, IconCheck, IconClose, IconDown, IconNext, IconPlus, Sheet, Skeleton, Stepper, svg, Toast, useLang, useTitle } from "./common";
import { confetti } from "./confetti";
import { IconFloor } from "./Desk";
import { tick as felt } from "./haptic";
import { IconEye } from "./icons-my";
import { BackLink, onReturn, TroublePanel, useMerchant } from "./My";
import { PosterView } from "./PosterView";
import { billText } from "./Times";
import { SaveBar, useEdits, useLeaving } from "./Unsaved";

const DAY = 24 * 60;

/** Each kind of place: its name, a line of what it's for, its drawing (lucide's line set, as the kinds of shops are), and what its first kinds are called. */
const PLACES: Record<BookingPreset, { name: Key; art: ComponentChildren; kinds: Key[]; /** a shop kind's tint (styles.css) */ tint: string }> = {
  pool: {
    name: "bsPool",
    tint: "play",
    kinds: ["bsPool1", "bsPool2"],
    art: (
      <>
        <circle cx="12" cy="12" r="9.5" />
        <circle cx="12" cy="10" r="4.7" />
        <path d="M12 9.9a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zM12 12.9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z" />
      </>
    ),
  },
  ktv: {
    name: "bsKtv",
    tint: "handmade",
    kinds: ["bsKtv1", "bsKtv2"],
    art: (
      <>
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <path d="M12 19v3" />
      </>
    ),
  },
  games: {
    name: "bsGames",
    tint: "bakery",
    kinds: ["bsGames1", "bsGames2"],
    art: (
      <>
        <rect width="18" height="18" x="3" y="3" rx="4" />
        <path d="M16 8h.01M8 8h.01M8 16h.01M16 16h.01M12 12h.01" />
      </>
    ),
  },
  tables: {
    name: "bsTables",
    tint: "kitchen",
    kinds: ["bsTables1", "bsTables2"],
    art: (
      <>
        <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
        <path d="M7 2v20" />
        <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
      </>
    ),
  },
  beauty: {
    name: "bsBeauty",
    tint: "salon",
    kinds: ["bsBeauty1", "bsBeauty2"],
    art: (
      <>
        <circle cx="6" cy="6" r="3" />
        <circle cx="6" cy="18" r="3" />
        <path d="M8.12 8.12 12 12M20 4 8.12 15.88M14.8 14.8 20 20" />
      </>
    ),
  },
  court: {
    name: "bsCourt",
    tint: "care",
    kinds: ["bsCourt1"],
    art: (
      <>
        <rect width="19" height="15" x="2.5" y="4.5" rx="1.5" />
        <path d="M12 4.5v15M2.5 8.5h19M2.5 15.5h19" />
      </>
    ),
  },
  other: {
    name: "bsOther",
    tint: "leader",
    kinds: ["bsOther1"],
    art: (
      <>
        <path d="M8 2v4M16 2v4M3 10h18" />
        <rect width="18" height="18" x="3" y="4" rx="3" />
        <path d="M12 13v5M9.5 15.5h5" />
      </>
    ),
  },
};
const UNIT_WORDS: Record<BookingUnit, Key> = { table: "bsUnitTable", desk: "bsUnitDesk", room: "bsUnitRoom", court: "bsUnitCourt", seat: "bsUnitSeat" };
const TROUBLES: Record<PlanError, Key> = { bad: "failed", kinds: "bsErrKinds", kindname: "bsErrName", count: "bsErrCount", hours: "bsErrHours", length: "bsErrLength" };

const newKind = (): string => `k${Math.random().toString(36).slice(2, 9).padEnd(7, "0")}`;
/** "11:00"; past midnight, the next day's: "第二天 02:00" */
const hourText = (minutes: number): string => {
  const clock = `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  return minutes === DAY ? "24:00" : minutes > DAY ? t("bsNextDay", { time: clock }) : clock;
};
const dayName = (weekday: number): string => new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 0, 4 + weekday)));
/** "周五 12月25日", with the holiday it is */
const HOLIDAYS: Record<string, Key> = { "01-01": "bsNewYear", "12-25": "bsChristmas", "12-26": "bsBoxing", "07-01": "bsCanadaDay" };
const dayWords = (day: string, today: string): string => {
  const { top, date } = slotDayWords(day, today);
  const holiday = HOLIDAYS[day.slice(5)];
  return [top, date, holiday ? t(holiday) : ""].filter(Boolean).join(" ");
};
/** 分时段价格 (T90): the days one may be for, in the phone's own picker: every day, the week, its ends, or a day by itself. */
const RATE_DAYS: readonly (readonly number[])[] = [[0, 1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5], [1, 2, 3, 4], [0, 6], [0, 5, 6], [5, 6], [1], [2], [3], [4], [5], [6], [0]];
/** "周一至周五", "周末", "周五、周六" */
function daysText(days: readonly number[]): string {
  if (days.length === 7) return t("bsRateEvery");
  if (days.join() === "0,6") return t("bsRateWeekend");
  // (a week starts on Monday here)
  const week = days.map((day) => day || 7).sort();
  const run = week.length > 2 && week.every((day, at) => day === week[0] + at);
  const names = week.map((day) => dayName(day % 7));
  return run ? t("bsRateRun", { from: names[0], to: names[names.length - 1] }) : names.join(getLang() === "zh" ? "、" : ", ");
}
const same = (a: BookingHours | null, b: BookingHours | null): boolean => (a === null || b === null ? a === b : a.from === b.from && a.to === b.to);

export function BookSetup({ slug }: { slug: string }) {
  useLang();
  useTitle(t("bsTitle"));
  const { page, trouble, load, setPage } = useMerchant(`/my/shops/${slug}/booking`, () => getBookSetup(slug));
  // (what's typed stays while the page is read again; what the shop has already is where it starts)
  const edits = useEdits<BookingPlan>(`${slug}.booking`, page?.plan);
  const plan = edits.now;
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => onReturn(() => void (plan || load())), [load, plan]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <div class={edits.changed ? "page page-grouped page-with-dock" : page && !plan ? "page" : "page page-grouped"} data-waiting={page || trouble ? undefined : ""}>
      <header class="bar">
        {page?.plan ? <BackLink key="board" or={`${BASE}/my/s/${slug}/bookings`} word="bdTitle" /> : <BackLink or={`${BASE}/my/shop`} />}
      </header>
      {trouble && !plan ? (
        <TroublePanel trouble={trouble} onRetry={load} />
      ) : !page ? (
        <Skeleton />
      ) : !plan ? (
        <First name={page.name} kind={page.kind} onPick={(preset) => (felt(), scrollTo(0, 0), edits.set(presetPlan(preset, PLACES[preset].kinds.map((key) => t(key)))))} />
      ) : (
        <Setup slug={slug} page={page} plan={plan} edits={edits} say={setToast} onSaved={(saved) => (setPage(saved), edits.drop())} />
      )}
      <Toast text={toast} />
    </div>
  );
}

/** What a shop of each kind most likely is. */
const LIKELY: Partial<Record<ShopKind, BookingPreset[]>> = { play: ["pool", "ktv", "games", "court"], salon: ["beauty"], kitchen: ["tables"], bakery: ["tables"] };

/** 你的店是哪种: one tap, and the form is filled in. The likely ones come first. */
function First({ name, kind, onPick }: { name: string; kind: ShopKind; onPick: (preset: BookingPreset) => void }) {
  const likely = LIKELY[kind] ?? [];
  const presets = [...likely, ...BOOKING_PRESETS.filter((one) => !likely.includes(one))];
  return (
    <>
      <section class="hero">
        <h1>{t("bsFirst")}</h1>
        <p>{t("bsFirstLead", { name })}</p>
      </section>
      <div class="kind-tiles">
        {presets.map((preset) => (
          <button type="button" key={preset} class="kind-tile tint" data-kind={PLACES[preset].tint} onClick={() => onPick(preset)}>
            <span class="kind-tile-icon" aria-hidden="true">
              {svg(26, PLACES[preset].art, 1.8)}
            </span>
            {t(PLACES[preset].name)}
          </button>
        ))}
      </div>
    </>
  );
}

/** A tick with its words, and a line of what it does. */
function Tick({ name, on, onChange, title, hint }: { name: string; on: boolean; onChange: (on: boolean) => void; title: string; hint?: string }) {
  return (
    <label class="choice choice-tick">
      <input type="checkbox" name={name} checked={on} onChange={(event) => onChange(event.currentTarget.checked)} />
      <span class="tick" aria-hidden="true">
        <IconCheck size={16} />
      </span>
      <span class="choice-what">
        <strong>{title}</strong>
        {hint && <span class="hint">{hint}</span>}
      </span>
    </label>
  );
}

/** One of a few set answers, in the phone's own picker. */
function Pick({ name, label, value, options, hint, onChange }: { name: string; label: string; value: number; options: { value: number; words: string }[]; /** what the one picked comes to */ hint?: string; onChange: (value: number) => void }) {
  return (
    <label class="field">
      <span class="field-label">{label}</span>
      <select name={name} value={value} onChange={(event) => onChange(Number(event.currentTarget.value))}>
        {options.map((one) => (
          <option key={one.value} value={one.value}>
            {one.words}
          </option>
        ))}
        {!options.some((one) => one.value === value) && <option value={value}>{value}</option>}
      </select>
      {hint && <span class="hint">{hint}</span>}
    </label>
  );
}

function Setup({ slug, page, plan, edits, onSaved, say }: { slug: string; page: BookingSetup; plan: BookingPlan; edits: ReturnType<typeof useEdits<BookingPlan>>; onSaved: (saved: BookingSetup) => void; say: (text: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<Key | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  // (from the first steps on 今天: straight to the sign for the door)
  const [sign, setSign] = useState(() => new URLSearchParams(location.search).has("sign"));
  const [opened, setOpened] = useState(false);
  const fresh = page.plan === null;
  const set = (next: Partial<BookingPlan>) => {
    setWrong(null);
    edits.set({ ...plan, ...next });
  };
  const lengths = Array.from({ length: Math.floor((12 * 60) / plan.step) }, (_, n) => (n + 1) * plan.step);
  const free = plan.kinds.some((kind) => kind.minutes === null);
  /** 计费规则 (T89): only an hour's price is charged by time. */
  const priced = plan.kinds.some((one) => one.minutes === null && one.price !== null);
  const sample = plan.billStep ? 71 : 20;
  // (whose booking waits for the shop: nobody's, theirs who didn't come before, everyone's)
  const asks = plan.ask ? 2 : plan.wary ? 1 : 0;

  /** Saved, or what's wrong said. */
  async function save(): Promise<boolean> {
    const read = readBookingPlan(plan);
    if (typeof read === "string") {
      setWrong(TROUBLES[read]);
      return false;
    }
    setBusy(true);
    setWrong(null);
    try {
      onSaved(await saveBookSetup(slug, read));
      if (!fresh || !read.on) say(t(read.on ? "bsSaved" : "bsSavedOff"));
      if (fresh) scrollTo({ top: 0 });
      setBusy(false);
      return true;
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setWrong(why === "network" ? "netDown" : why === "demo" ? "bsDemo" : why in TROUBLES ? TROUBLES[why as PlanError] : "failed");
    }
    setBusy(false);
    return false;
  }
  const discard = () => {
    setWrong(null);
    edits.drop();
  };
  const leaving = useLeaving(edits.changed && !busy, save, discard);
  const kind = plan.kinds.find((one) => one.id === editing) ?? null;
  return (
    <form
      class="plan-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void save().then((went) => went && fresh && plan.on && setOpened(true));
      }}
    >
      <section class="hero">
        <h1>{t("bsTitle")}</h1>
        <p>{t(fresh ? "bsCheck" : "bsLead")}</p>
        {!page.live && <p class="hint">{t("bsNotYet")}</p>}
        {edits.again && <p class="hint">{t("editStillHere")}</p>}
      </section>
      {!fresh && (
        <nav class="plan-ways" aria-label={t("bsWays")}>
          <a class="how-chip" href={`${BASE}/my/s/${slug}/bookings`}>
            <span>{t("bsToBoard")}</span>
            <IconNext size={16} />
          </a>
          {page.plan?.on && page.live && (
            <>
              <a class="how-chip" href={`${BASE}/s/${slug}/book`}>
                <span>{t("bsToPage")}</span>
                <IconNext size={16} />
              </a>
              <button type="button" class="how-chip" onClick={() => setSign(true)}>
                <span>{t("bsToSign")}</span>
                <IconNext size={16} />
              </button>
              <a class="how-chip" href={`${BASE}/my/s/${slug}/codes`}>
                <span>{t("tsTitle")}</span>
                <IconNext size={16} />
              </a>
              <a class="how-chip" href={`${BASE}/my/s/${slug}/screen?intro`}>
                <span>{t("bsToScreen")}</span>
                <IconNext size={16} />
              </a>
            </>
          )}
        </nav>
      )}

      <Tick name="on" on={plan.on} onChange={(on) => set({ on })} title={t("bsOn")} hint={!plan.on && page.coming > 0 ? t("bsOffComing", { n: page.coming }) : t("bsOnHint")} />

      <section class="panel">
        <h2 class="panel-title">{t("bsWhat")}</h2>
        {plan.shared > 0 && (
          <div class="book-long">
            <span>
              <span class="field-label">{t("bsShared")}</span>
              <span class="hint">{t("bsSharedHint")}</span>
            </span>
            <Stepper text={String(plan.shared)} lessLabel={t("bsFewer")} moreLabel={t("bsMore")} onLess={() => set({ shared: Math.max(1, plan.shared - 1) })} onMore={() => set({ shared: Math.min(BOOKING_COUNT_MAX, plan.shared + 1) })} canLess={plan.shared > 1} canMore={plan.shared < BOOKING_COUNT_MAX} large />
          </div>
        )}
        <ul class="board-list">
          {plan.kinds.map((one) => (
            <li key={one.id}>
              <button type="button" class="board-row" onClick={() => setEditing(one.id)}>
                <span>
                  <strong>{one.name || t("bsNoName")}</strong>
                  <Facts parts={[plan.shared ? "" : unitCount(plan.unit, one.count), !plan.shared && one.labels && t("bsLabelled", { list: one.labels.length > 3 ? `${one.labels[0]}–${one.labels[one.labels.length - 1]}` : one.labels.join(" ") }), one.minutes !== null ? longText(one.minutes) : "", one.price !== null ? priceLine(one) : t("bsNoPrice"), one.seats > 1 ? t("bookSeats", { n: one.seats }) : ""]} />
                </span>
                <IconNext size={16} />
              </button>
            </li>
          ))}
        </ul>
        {plan.kinds.length < BOOKING_KINDS_MAX && (
          <button
            type="button"
            class="btn btn-quiet btn-block"
            onClick={() => {
              const made: BookingKind = { ...plan.kinds[plan.kinds.length - 1], id: newKind(), name: "", note: "", price: null };
              set({ kinds: [...plan.kinds, made] });
              setEditing(made.id);
            }}
          >
            <IconPlus size={18} />
            {t("bsAdd")}
          </button>
        )}
        <label class="field">
          <span class="field-label">{t("bsUnit")}</span>
          {/* (a chair or a person's time: every service is done at the same ones) */}
          <select name="unit" value={plan.unit} onChange={(event) => set({ unit: event.currentTarget.value as BookingUnit, shared: event.currentTarget.value === "seat" ? Math.max(1, plan.shared) : 0 })}>
            {BOOKING_UNITS.map((unit) => (
              <option key={unit} value={unit}>
                {t(UNIT_WORDS[unit])}
              </option>
            ))}
          </select>
        </label>
      </section>

      <Hours plan={plan} onChange={set} />

      <section class="panel">
        <h2 class="panel-title">{t("bsRules")}</h2>
        {free && (
          <div class="plan-two">
            <Pick name="least" label={t("bsLeast")} value={plan.least} options={lengths.filter((one) => one <= 360).map((value) => ({ value, words: longText(value) }))} onChange={(least) => set({ least, most: Math.max(least, plan.most) })} />
            <Pick name="most" label={t("bsMost")} value={plan.most} options={lengths.filter((one) => one >= plan.least).map((value) => ({ value, words: longText(value) }))} onChange={(most) => set({ most })} />
          </div>
        )}
        {priced && (
          <div class="plan-two">
            <Pick name="bill-step" label={t("bsBillStep")} value={plan.billStep ?? 1} options={BILL_STEPS.map((value) => ({ value, words: value === 1 ? t("bsBillMinute") : value === 60 ? t("bsBillHour") : t("bsBillSteps", { n: value }) }))} onChange={(billStep) => set({ billStep: billStep === 1 ? undefined : billStep })} />
            <Pick name="bill-least" label={t("bsBillLeast")} value={plan.billLeast ?? 0} options={BILL_LEASTS.map((value) => ({ value, words: value === 0 ? t("bsBillAny") : longText(value) }))} onChange={(billLeast) => set({ billLeast: billLeast || undefined })} />
            {billText(plan) && <p class="hint">{t("bsBillFor", { rule: billText(plan), n: sample, time: longText(charged(sample, plan)) })}</p>}
          </div>
        )}
        <Pick name="hold" label={t("bsHold")} value={plan.hold} options={[5, 10, 15, 20, 30].map((value) => ({ value, words: t("longMinutes", { n: value }) })).concat({ value: 0, words: t("bsHoldNone") })} onChange={(hold) => set({ hold })} />
        <Pick
          name="ask"
          label={t("bsOnline")}
          value={asks}
          options={([[0, "bsAskNever"], [1, "bsAskWary"], [2, "bsAskAlways"]] as const).map(([value, words]) => ({ value, words: t(words) }))}
          hint={t(asks === 2 ? "bsAskAlwaysHint" : asks === 1 ? "bsAskWaryHint" : "bsAskNeverHint")}
          onChange={(how) => set({ ask: how === 2, wary: how === 1 ? true : undefined })}
        />
        <Tick name="live" on={plan.live} onChange={(live) => set({ live })} title={t("bsLive")} hint={t("bsLiveHint")} />
        <Tick name="line" on={plan.line} onChange={(line) => set({ line })} title={t("bsLine")} hint={t("bsLineHint")} />
        <details class="board-rest">
          <summary>
            {t("bsMoreRules")}
            <IconDown />
          </summary>
          <div class="stack">
            <Pick
              name="step"
              label={t("bsStep")}
              value={plan.step}
              options={BOOKING_STEPS.map((value) => ({ value, words: value === 60 ? t("bsStepHour") : t("bsStepEvery", { n: value }) }))}
              onChange={(step) => set({ step, least: Math.max(step, Math.ceil(plan.least / step) * step), most: Math.max(step, Math.ceil(plan.most / step) * step) })}
            />
            <Pick name="lead" label={t("bsLeadTime")} value={plan.lead} options={[0, 30, 60, 120, 240, 720, 1440].map((value) => ({ value, words: value === 0 ? t("bsLeadNone") : longText(value) }))} onChange={(lead) => set({ lead })} />
            <Pick name="ahead" label={t("bsAhead")} value={plan.ahead} options={[1, 3, 7, 14, 30, 60].map((value) => ({ value, words: value === 1 ? t("bsAheadToday") : t("bkDays", { n: value }) }))} onChange={(ahead) => set({ ahead })} />
            <Pick name="gap" label={t("bsGap")} value={plan.gap} options={[0, 5, 10, 15, 30].map((value) => ({ value, words: value === 0 ? t("bsGapNone") : t("longMinutes", { n: value }) }))} onChange={(gap) => set({ gap })} />
          </div>
        </details>
      </section>

      <section class="panel">
        <h2 class="panel-title">{t("bsSay")}</h2>
        <label class="field">
          <span class="field-label">{t("bsAddress")}</span>
          <input type="text" name="address" maxLength={120} autocomplete="street-address" placeholder={t("bsAddressHint")} value={plan.address} onInput={(event) => set({ address: event.currentTarget.value })} />
        </label>
        <label class="field">
          <span class="field-label">{t("bsNote")}</span>
          <textarea name="note" rows={3} maxLength={BOOKING_NOTE_MAX} placeholder={t("bsNoteHint")} value={plan.note} onInput={(event) => set({ note: event.currentTarget.value })} />
        </label>
      </section>

      {wrong && (
        <p class="problem center" role="alert">
          {t(wrong)}
        </p>
      )}
      {fresh ? (
        <div class="dock">
          <button type="submit" class="btn btn-primary btn-block" disabled={busy} aria-busy={busy}>
            {t(busy ? "bsSaving" : "bsOpen")}
          </button>
        </div>
      ) : (
        edits.changed && <SaveBar busy={busy} onDrop={discard} />
      )}
      {leaving}
      {opened && <Opened slug={slug} live={page.live} onSign={() => (setOpened(false), setSign(true))} onClose={() => setOpened(false)} />}
      {sign && page.plan && page.live && <DoorSign slug={slug} name={page.name} plan={page.plan} onClose={() => setSign(false)} />}
      {kind && (
        <KindSheet
          key={kind.id}
          kind={kind}
          plan={plan}
          onClose={() => {
            setEditing(null);
            // (one added and left without a name never was)
            if (!kind.name.trim() && plan.kinds.length > 1) set({ kinds: plan.kinds.filter((one) => one.id !== kind.id) });
          }}
          onChange={(next) => set({ kinds: plan.kinds.map((one) => (one.id === kind.id ? next : one)) })}
          onDrop={plan.kinds.length > 1 ? () => (setEditing(null), set({ kinds: plan.kinds.filter((one) => one.id !== kind.id) })) : undefined}
        />
      )}
    </form>
  );
}

/** The first save is the moment a place opens for bookings (T106): what to do with it next, the sign that brings people in first. At a shop still waiting for the site's owner, that it's ready. */
function Opened({ slug, live, onSign, onClose }: { slug: string; live: boolean; onSign: () => void; onClose: () => void }) {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => confetti(mark.current), []);
  const ways = [
    { href: `${BASE}/s/${slug}/book`, icon: <IconEye />, name: "bsToPage", line: "bsTryIt" },
    { href: `${BASE}/my/s/${slug}/bookings`, icon: <IconFloor />, name: "bsToBoard", line: "bsBoardLine" },
  ] as const;
  return (
    <Sheet title={t(live ? "bsOpened" : "bsReady")} onClose={onClose}>
      <div class="opened">
        <span class="apply-done-mark" ref={mark} aria-hidden="true">
          <svg width="44" height="44" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
            <path class="apply-done-tick" d="M13 25l7.5 7.5L35 17" />
          </svg>
        </span>
        <p>{t(live ? "bsOpenedLine" : "bsReadyLine")}</p>
        {live ? (
          <>
            <button type="button" class="setup-step" data-next="" onClick={onSign}>
              <Way icon={<IconCalendar />} name="floorSign" line="floorSignLine" />
            </button>
            {ways.map(({ href, ...way }) => (
              <a key={href} class="setup-step" href={href}>
                <Way {...way} />
              </a>
            ))}
          </>
        ) : (
          <a class="btn btn-primary btn-block" href={`${BASE}/my`}>
            {t("bsReadyGo")}
          </a>
        )}
      </div>
    </Sheet>
  );
}
const Way = ({ icon, name, line }: { icon: ComponentChildren; name: Key; line: Key }) => (
  <>
    <span class="setup-icon" aria-hidden="true">
      {icon}
    </span>
    <span class="setup-words">
      <strong>{t(name)}</strong>
      <span class="hint">{t(line)}</span>
    </span>
    <IconNext size={16} />
  </>
);

/** 分时段价格 (T90): the times it costs something else: cheaper on weekday afternoons, dearer at weekends. One tap adds one of those with its days and hours filled in; what it costs then is all there is to type. */
function Rates({ kind, plan, onChange }: { kind: BookingKind; plan: BookingPlan; onChange: (rates: BookingRate[]) => void }) {
  const rates = kind.rates ?? [];
  // (a row's own, so that one taken away takes what was typed in it along)
  const keys = useRef(rates.map((_, at) => at));
  const put = (at: number, next: Partial<BookingRate>) => onChange(rates.map((one, n) => (n === at ? { ...one, ...next } : one)));
  const add = (days: readonly number[], from: number, to: number) => {
    felt();
    keys.current.push(Math.max(-1, ...keys.current) + 1);
    onChange([...rates, { days: [...days], from, to, price: kind.price ?? 0 }]);
  };
  const open = plan.week.filter((one): one is BookingHours => one !== null);
  const [first, last] = [Math.min(...open.map((one) => one.from)), Math.max(...open.map((one) => one.to))];
  const between = Array.from({ length: 72 }, (_, n) => (n + 1) * 30).filter((one) => one > first && one < last);
  return (
    <div class="field rates" role="group" aria-label={t("bsRates")}>
      <span class="field-label">{t("bsRates")}</span>
      {rates.length > 0 && (
        <ul>
          {rates.map((one, at) => (
            <li key={keys.current[at]}>
              <select name={`rate-${at}-days`} aria-label={t("bsRateDays")} value={one.days.join()} onChange={(event) => put(at, { days: event.currentTarget.value.split(",").map(Number) })}>
                {[...RATE_DAYS, ...(RATE_DAYS.some((days) => days.join() === one.days.join()) ? [] : [one.days])].map((days) => (
                  <option key={days.join()} value={days.join()}>
                    {daysText(days)}
                  </option>
                ))}
              </select>
              <RatePrice name={`rate-${at}-price`} price={one.price} onChange={(price) => put(at, { price })} />
              <span class="plan-hours">
                <select name={`rate-${at}-from`} aria-label={t("bsFrom")} value={one.from} onChange={(event) => {
                  const from = Number(event.currentTarget.value);
                  put(at, { from, to: one.to > from ? one.to : BOOKING_CLOSE_MAX });
                }}>
                  {[0, ...new Set([...between, ...(one.from ? [one.from] : [])])].sort((a, b) => a - b).map((minute) => (
                    <option key={minute} value={minute}>
                      {minute === 0 ? t("bsRateOpen") : hourText(minute)}
                    </option>
                  ))}
                </select>
                <span aria-hidden="true">–</span>
                <select name={`rate-${at}-to`} aria-label={t("bsTo")} value={one.to} onChange={(event) => put(at, { to: Number(event.currentTarget.value) })}>
                  {[...new Set([...between, one.to, BOOKING_CLOSE_MAX])].filter((minute) => minute > one.from).sort((a, b) => a - b).map((minute) => (
                    <option key={minute} value={minute}>
                      {minute === BOOKING_CLOSE_MAX ? t("bsRateClose") : hourText(minute)}
                    </option>
                  ))}
                </select>
              </span>
              <button type="button" class="icon-btn" aria-label={t("bsRateDrop")} onClick={() => (keys.current.splice(at, 1), onChange(rates.filter((_, n) => n !== at)))}>
                <IconClose size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {rates.length < RATES_MAX && (
        <span class="row">
          <button type="button" class="tab" onClick={() => add([1, 2, 3, 4, 5], 0, Math.max(first + 30, Math.min(18 * 60, last - 30)))}>
            <IconPlus size={16} />
            {t("bsRateDay")}
          </button>
          <button type="button" class="tab" onClick={() => add([0, 6], 0, BOOKING_CLOSE_MAX)}>
            <IconPlus size={16} />
            {t("bsRateWeekend")}
          </button>
          <button type="button" class="tab" onClick={() => add([0, 1, 2, 3, 4, 5, 6], Math.max(first, Math.min(18 * 60, last - 30)), BOOKING_CLOSE_MAX)}>
            <IconPlus size={16} />
            {t("bsRateOther")}
          </button>
        </span>
      )}
      <span class="hint">{t(rates.length > 1 ? "bsRatesOrder" : "bsRatesHint")}</span>
    </div>
  );
}
/** What it costs then: typed over what it usually is; kept as it was while what's typed isn't a price. */
function RatePrice({ name, price, onChange }: { name: string; price: number; onChange: (price: number) => void }) {
  const [text, setText] = useState(() => centsText(price));
  const bad = cents(text) === null;
  return (
    <label class="rate-price">
      <span aria-hidden="true">$</span>
      <input
        type="text"
        name={name}
        inputMode="decimal"
        maxLength={8}
        autocomplete="off"
        aria-label={t("bsRatePrice")}
        aria-invalid={bad ? "true" : undefined}
        value={text}
        onFocus={(event) => event.currentTarget.select()}
        onInput={(event) => {
          setText(event.currentTarget.value);
          const read = cents(event.currentTarget.value);
          if (read !== null) onChange(read);
        }}
      />
    </label>
  );
}

/** 门口的预约码: a picture to print for the door, or send to the shop's groups: what can be booked, and the code to scan before setting out. */
function DoorSign({ slug, name, plan, onClose }: { slug: string; name: string; plan: BookingPlan; onClose: () => void }) {
  return (
    <PosterView
      title={t("bsSign")}
      name={name}
      onClose={onClose}
      draw={async () => {
        const [{ drawSign }, { shop }] = await Promise.all([import("./poster"), getShop(slug)]);
        return drawSign({
          name,
          logo: shop.look.logo,
          accent: getComputedStyle(document.documentElement).getPropertyValue(BRAND_TOKENS[shop.look.color] ?? BRAND_TOKENS.amber).trim(),
          dark: shop.look.color === "ink",
          head: t(plan.line ? "bsSignLine" : plan.live ? "bsSignLive" : "bsSignHead"),
          also: t(plan.line ? "bsSignLineEn" : plan.live ? "bsSignLiveEn" : "bsSignHeadEn"),
          kinds: plan.kinds.map((kind) => [kind.name, priceLine(kind)].filter(Boolean).join(" ")),
          // (with a line: the shop's page, which starts with what's free, a number to take and the times to book)
          link: `${location.origin}${BASE}/s/${slug}${plan.line ? "" : "/book"}`,
          brand: t("posterBrand"),
        });
      }}
    />
  );
}

/** 营业时间: one row while every day's the same, else a row a day; and the dates it's closed whatever the day. */
function Hours({ plan, onChange }: { plan: BookingPlan; onChange: (next: Partial<BookingPlan>) => void }) {
  const [each, setEach] = useState(() => !plan.week.every((one) => same(one, plan.week[0])));
  const open = plan.week.find((one): one is BookingHours => one !== null) ?? { from: 12 * 60, to: DAY };
  const today = vancouverDay(Date.now());
  const ahead = Array.from({ length: 75 }, (_, n) => new Date(Date.parse(`${today}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10));
  const week = (at: number, hours: BookingHours | null) => onChange({ week: plan.week.map((one, n) => (n === at ? hours : one)) });
  const row = (hours: BookingHours, name: string, onHours: (hours: BookingHours) => void) => (
    <span class="plan-hours">
      <select name={`${name}-from`} aria-label={`${name} ${t("bsFrom")}`} value={hours.from} onChange={(event) => {
        const from = Number(event.currentTarget.value);
        onHours({ from, to: hours.to > from && hours.to - from <= DAY ? hours.to : Math.min(BOOKING_CLOSE_MAX, from + 8 * 60) });
      }}>
        {Array.from({ length: 48 }, (_, n) => n * 30).map((one) => (
          <option key={one} value={one}>
            {hourText(one)}
          </option>
        ))}
      </select>
      <span aria-hidden="true">–</span>
      <select name={`${name}-to`} aria-label={`${name} ${t("bsTo")}`} value={hours.to} onChange={(event) => onHours({ ...hours, to: Number(event.currentTarget.value) })}>
        {Array.from({ length: 72 }, (_, n) => (n + 1) * 30)
          .filter((one) => one > hours.from && one - hours.from <= DAY && one <= BOOKING_CLOSE_MAX)
          .map((one) => (
            <option key={one} value={one}>
              {hourText(one)}
            </option>
          ))}
      </select>
    </span>
  );
  return (
    <section class="panel">
      <h2 class="panel-title">{t("bsHours")}</h2>
      {each ? (
        <ul class="plan-week">
          {[1, 2, 3, 4, 5, 6, 0].map((at) => {
            const hours = plan.week[at];
            return (
              <li key={at}>
                <button type="button" class="tab" aria-pressed={hours !== null} onClick={() => week(at, hours ? null : open)}>
                  {dayName(at)}
                </button>
                {hours ? row(hours, dayName(at), (next) => week(at, next)) : <span class="hint">{t("bookShut")}</span>}
              </li>
            );
          })}
        </ul>
      ) : (
        row(open, t("bsEveryDay"), (next) => onChange({ week: plan.week.map(() => next) }))
      )}
      <Tick name="each" on={!each} title={t("bsEveryDay")} onChange={(all) => {
        setEach(!all);
        if (all) onChange({ week: plan.week.map(() => open) });
      }} />
      <div class="field">
        <span class="field-label">{t("bsShut")}</span>
        {plan.shut.filter((day) => day >= today).length > 0 && (
          <div class="row">
            {plan.shut
              .filter((day) => day >= today)
              .map((day) => (
                <button type="button" key={day} class="tab" aria-label={t("bsShutDrop", { day: dayWords(day, today) })} onClick={() => onChange({ shut: plan.shut.filter((one) => one !== day) })}>
                  {dayWords(day, today)}
                  <IconClose size={14} />
                </button>
              ))}
          </div>
        )}
        <select name="shut" aria-label={t("bsShutPick")} value="" onChange={(event) => event.currentTarget.value && onChange({ shut: [...plan.shut.filter((day) => day >= today), event.currentTarget.value].sort() })}>
          <option value="">{t("bsShutAdd")}</option>
          {ahead
            .filter((day) => !plan.shut.includes(day))
            .map((day) => (
              <option key={day} value={day}>
                {dayWords(day, today)}
              </option>
            ))}
        </select>
      </div>
    </section>
  );
}

/** One kind of what can be booked: its name, how many, what it costs, how many people, and how long where that's set. */
function KindSheet({ kind, plan, onClose, onChange, onDrop }: { kind: BookingKind; plan: BookingPlan; onClose: () => void; onChange: (next: BookingKind) => void; onDrop?: () => void }) {
  const [price, setPrice] = useState(kind.price === null ? "" : centsText(kind.price));
  const bad = price.trim() !== "" && cents(price) === null;
  const set = (next: Partial<BookingKind>) => onChange({ ...kind, ...next });
  // 编号 (T88): the numbers on the tables; as many tables as numbers typed, and one more table takes the next number
  const [labels, setLabels] = useState(kind.labels?.join(" ") ?? "");
  const count = (next: number) => {
    const fitted = kind.labels && fitLabels(kind.labels, next);
    if (fitted) setLabels(fitted.join(" "));
    set({ count: next, labels: fitted });
  };
  return (
    <Sheet
      title={kind.name || t("bsAdd")}
      onClose={onClose}
      footer={
        <button
          type="button"
          class="btn btn-primary btn-block"
          disabled={!kind.name.trim() || bad}
          onClick={() => {
            // (a time whose price isn't one yet: that's what is left to type)
            const left = document.querySelector<HTMLInputElement>('.rates [aria-invalid="true"]');
            if (left) left.focus();
            else onClose();
          }}
        >
          {t("bsDone")}
        </button>
      }
    >
      <div class="stack">
        <label class="field">
          <span class="field-label">{t("bsName")}</span>
          <input type="text" name="kind-name" maxLength={24} autocomplete="off" placeholder={t("bsNameHint")} value={kind.name} data-autofocus={kind.name ? undefined : ""} onInput={(event) => set({ name: event.currentTarget.value })} />
        </label>
        {!plan.shared && (
          <div class="book-long">
            <span class="field-label">{t("bsCount")}</span>
            <Stepper text={unitCount(plan.unit, kind.count)} lessLabel={t("bsFewer")} moreLabel={t("bsMore")} onLess={() => count(Math.max(1, kind.count - 1))} onMore={() => count(Math.min(BOOKING_COUNT_MAX, kind.count + 1))} canLess={kind.count > 1} canMore={kind.count < BOOKING_COUNT_MAX} large />
          </div>
        )}
        {!plan.shared && (
          <label class="field">
            <span class="field-label">{t("bsLabels")}</span>
            <input
              type="text"
              name="kind-labels"
              maxLength={400}
              autocomplete="off"
              placeholder={t("bsLabelsHint")}
              value={labels}
              onInput={(event) => {
                setLabels(event.currentTarget.value);
                const read = readLabels(event.currentTarget.value);
                set(read.length ? { labels: read, count: read.length } : { labels: undefined });
              }}
            />
            <span class="hint">{kind.labels && kind.labels.length > 1 ? t("bsLabelsRead", { list: kind.labels.length > 8 ? `${kind.labels.slice(0, 7).join(" ")} … ${kind.labels[kind.labels.length - 1]}` : kind.labels.join(" ") }) : t("bsLabelsLine")}</span>
          </label>
        )}
        <Pick name="kind-minutes" label={t("bsMinutes")} value={kind.minutes ?? 0} options={[{ value: 0, words: t("bsMinutesFree") }, ...[15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240, 300].map((value) => ({ value, words: longText(value) }))]} onChange={(value) => set({ minutes: value || null })} />
        <label class="field">
          <span class="field-label">{t(kind.minutes === null ? "bsPriceHour" : "bsPriceTime")}</span>
          <input
            type="text"
            name="kind-price"
            inputMode="decimal"
            maxLength={8}
            autocomplete="off"
            placeholder={t("bsPriceHint")}
            value={price}
            aria-invalid={bad ? "true" : undefined}
            onInput={(event) => {
              setPrice(event.currentTarget.value);
              const read = event.currentTarget.value.trim() === "" ? null : cents(event.currentTarget.value);
              if (event.currentTarget.value.trim() === "" || read !== null) set({ price: read });
            }}
          />
          {bad && <span class="problem">{t("bsPriceBad")}</span>}
        </label>
        {kind.price !== null && <Rates kind={kind} plan={plan} onChange={(rates) => set({ rates: rates.length ? rates : undefined })} />}
        {plan.unit !== "seat" && (
          <div class="book-long">
            <span>
              <span class="field-label">{t("bsSeats")}</span>
              <span class="hint">{t("bsSeatsHint")}</span>
            </span>
            <Stepper text={kind.seats ? String(kind.seats) : t("bsSeatsAny")} lessLabel={t("bookFewer")} moreLabel={t("bookOneMore")} onLess={() => set({ seats: Math.max(0, kind.seats - 1) })} onMore={() => set({ seats: Math.min(BOOKING_SEATS_MAX, kind.seats + 1) })} canLess={kind.seats > 0} canMore={kind.seats < BOOKING_SEATS_MAX} large />
          </div>
        )}
        <label class="field">
          <span class="field-label">{t("bsKindNote")}</span>
          <input type="text" name="kind-note" maxLength={60} autocomplete="off" placeholder={t("bsKindNoteHint")} value={kind.note} onInput={(event) => set({ note: event.currentTarget.value })} />
        </label>
        {onDrop && (
          <button type="button" class="link-btn danger center" onClick={onDrop}>
            {t("bsDrop")}
          </button>
        )}
      </div>
    </Sheet>
  );
}
