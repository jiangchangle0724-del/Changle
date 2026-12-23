// 定制的设置 (T83; /tuan/my/s/<shop>/custom): what a shop makes to order, what it asks about each, and by which
// days and terms. The first time it asks one thing, what it makes, and fills in what's usually asked about that
// (a cake's size, flavour and the words on it), so all that's left is the shop's own prices and pictures. What's
// on the page is a whole plan all along: checked here as the server checks it, then saved in one go.
import "../i18n-custom";
import "../i18n-make";
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { CustomSetup as Setup, Door } from "../../api";
import { BASE } from "../../base";
import type { ShopKind } from "../../engine/types";
import { ASK_KINDS, CUSTOM_ASKS_MAX, CUSTOM_CHOICES_MAX, CUSTOM_KINDS_MAX, CUSTOM_MOST_MAX, CUSTOM_NOTE_MAX, CUSTOM_PHOTOS_MAX, CUSTOM_PRESETS, PRESET_NUMBERS, readCustomPlan, type AskKind, type CustomAsk, type CustomKind, type CustomPlan, type CustomPlanError, type CustomPreset } from "../../engine/custom";
import { plainDollars } from "../../engine/money";
import { vancouverDay } from "../../engine/time";
import { ApiFail, photoUrl } from "../api";
import { getCustomSetup, saveCustomSetup } from "../api-custom";
import { cents, centsText } from "../cents";
import { getLang, slotDayWords, t, type Key } from "../i18n";
import { Facts } from "./BookCard";
import { IconCheck, IconClose, IconNext, IconPlus, Sheet, Skeleton, Stepper, svg, Toast, useLang, useTitle } from "./common";
import { fromText, IconMade } from "./CustomCard";
import { DoorField } from "./DoorField";
import { tick as felt } from "./haptic";
import { IconEye } from "./icons-my";
import { BackLink, onReturn, TroublePanel, useMerchant } from "./My";
import { Opened } from "./Opened";
import { sendPhoto } from "./photos";
import { SaveBar, useEdits, useLeaving } from "./Unsaved";

/** What a kind of maker starts from: its name, its tint and drawing (lucide's line set), what it makes, and what it asks. */
const MAKERS: Record<CustomPreset, { name: Key; /** a shop kind's tint (styles.css) */ tint: string; art: ComponentChildren; kind: Key | null; asks: { name: Key; kind: AskKind; must: boolean; choices?: Key }[] }> = {
  cake: {
    name: "czCake",
    tint: "bakery",
    art: (
      <>
        <path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8" />
        <path d="M4 16s.5-1 2-1 2.500 2 4 2 2.500-2 4-2 2.500 2 4 2 2-1 2-1M2 21h20M7 8v3M12 8v3M17 8v3M7 4h.01M12 4h.01M17 4h.01" />
      </>
    ),
    kind: "czCakeKind",
    asks: [
      { name: "czCakeSize", kind: "one", must: true, choices: "czCakeSizes" },
      { name: "czCakeTaste", kind: "one", must: true, choices: "czCakeTastes" },
      { name: "czCakeSay", kind: "text", must: false },
      { name: "czAvoid", kind: "text", must: false },
    ],
  },
  flowers: {
    name: "czFlowers",
    tint: "handmade",
    art: (
      <>
        <circle cx="12" cy="8" r="2.500" />
        <path d="M12 5.500a2.500 2.500 0 1 1 2.200 3.700 2.500 2.500 0 1 1-4.400 0A2.500 2.500 0 1 1 12 5.500zM12 13v9M12 22c-3.500 0-6-2-6-5 3.500 0 6 2 6 5zM12 19.500c2.800 0 5-1.700 5-4.200-2.800 0-5 1.700-5 4.200z" />
      </>
    ),
    kind: "czFlowersKind",
    asks: [
      { name: "czFlowersFor", kind: "one", must: false, choices: "czFlowersFors" },
      { name: "czFlowersSize", kind: "one", must: true, choices: "czFlowersSizes" },
      { name: "czFlowersTone", kind: "many", must: false, choices: "czFlowersTones" },
      { name: "czFlowersSay", kind: "text", must: false },
    ],
  },
  craft: {
    name: "czCraft",
    tint: "play",
    art: (
      <>
        <path d="M6 3h12l4 6-10 13L2 9Z" />
        <path d="M11 3 8 9l4 13 4-13-3-6M2 9h20" />
      </>
    ),
    kind: "czCraftKind",
    asks: [
      { name: "czCraftWith", kind: "one", must: true, choices: "czCraftWiths" },
      { name: "czCraftSize", kind: "text", must: false },
      { name: "czCraftSay", kind: "text", must: false },
    ],
  },
  feast: {
    name: "czFeast",
    tint: "kitchen",
    art: (
      <>
        <path d="M2 12h20M20 12v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8M4 8l16-4M8.860 6.780l-.450-1.810a2 2 0 0 1 1.450-2.430l1.940-.480a2 2 0 0 1 2.430 1.460l.450 1.800" />
      </>
    ),
    kind: "czFeastKind",
    asks: [
      { name: "czFeastFor", kind: "one", must: true, choices: "czFeastFors" },
      { name: "czFeastTaste", kind: "many", must: false, choices: "czFeastTastes" },
      { name: "czAvoid", kind: "text", must: false },
    ],
  },
  other: {
    name: "czOther",
    tint: "leader",
    art: <path d="M4 20l9.500-9.500M15 4.500v3M15 13v3M9.500 9h3M18 9h3M19 4.500l-1.500 1.500M11 4.500l1.500 1.500M19 13.500L17.500 12" />,
    kind: null,
    asks: [],
  },
};
/** What a shop of a kind most likely makes: first in the row (T108). */
const LIKELY: Partial<Record<ShopKind, readonly CustomPreset[]>> = { bakery: ["cake"], handmade: ["craft", "flowers"], kitchen: ["feast", "cake"] };
const presetsFor = (kind: ShopKind): CustomPreset[] => [...new Set([...(LIKELY[kind] ?? []), ...CUSTOM_PRESETS])];

const ASK_WORDS: Record<AskKind, Key> = { one: "czKindOne", many: "czKindMany", text: "czKindText" };
const TROUBLES: Record<CustomPlanError, Key> = { bad: "failed", kinds: "czErrKinds", kindname: "czErrName", ask: "czErrAsk", choices: "czErrChoices", days: "czErrDays", ways: "czErrWays" };

const newId = (): string => `x${Math.random().toString(36).slice(2, 9).padEnd(7, "0")}`;
const dayName = (weekday: number): string => new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 0, 4 + weekday)));

function startPlan(preset: CustomPreset): CustomPlan {
  const { kind, asks } = MAKERS[preset];
  const { lead, deposit } = PRESET_NUMBERS[preset];
  return {
    on: true, lead, ahead: 90, week: Array.from({ length: 7 }, () => true), shut: [], most: 0, deposit, pickup: true, delivery: false, address: "", note: "",
    kinds: [{ id: newId(), name: kind ? t(kind) : "", note: "", from: null, photos: [], asks: asks.map((ask) => ({ id: newId(), kind: ask.kind, name: t(ask.name), must: ask.must, choices: ask.choices ? t(ask.choices).split(",").map((name) => ({ name, add: 0 })) : [] })) }],
  };
}

export function CustomSetup({ slug }: { slug: string }) {
  useLang();
  useTitle(t("csTitle"));
  const { page, trouble, load, setPage } = useMerchant(`/my/shops/${slug}/custom`, () => getCustomSetup(slug));
  // (what's typed stays while the page is read again; what the shop has already is where it starts)
  const edits = useEdits<Plan>(`${slug}.custom`, page?.plan);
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
      <header class="bar">{page?.plan ? <BackLink key="list" or={`${BASE}/my/s/${slug}/customs`} word="csTitle" /> : <BackLink or={`${BASE}/my/shop`} />}</header>
      {trouble && !plan ? (
        <TroublePanel trouble={trouble} onRetry={load} />
      ) : !page ? (
        <Skeleton />
      ) : !plan ? (
        <>
          <section class="hero">
            <h1>{t("czFirst")}</h1>
            <p>{t("czFirstLead", { name: page.name })}</p>
          </section>
          <div class="kind-tiles">
            {presetsFor(page.kind).map((preset) => (
              <button type="button" key={preset} class="kind-tile tint" data-kind={MAKERS[preset].tint} onClick={() => (felt(), scrollTo(0, 0), edits.set(startPlan(preset)))}>
                <span class="kind-tile-icon" aria-hidden="true">
                  {svg(26, MAKERS[preset].art, 1.8)}
                </span>
                {t(MAKERS[preset].name)}
              </button>
            ))}
          </div>
        </>
      ) : (
        <Form slug={slug} page={page} plan={plan} edits={edits} say={setToast} onPhoto={(id) => setPage((was) => was && { ...was, photos: [id, ...was.photos.filter((one) => one !== id)] })} onSaved={(saved) => (setPage(saved), edits.drop())} />
      )}
      <Toast text={toast} />
    </div>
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
function Pick({ name, label, value, options, onChange }: { name: string; label: string; value: number; options: { value: number; words: string }[]; onChange: (value: number) => void }) {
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
    </label>
  );
}

/** A plan as its shop sets it: with its 门牌 (T111), which nobody else's copy has. */
type Plan = CustomPlan & Door;

function Form({ slug, page, plan, edits, onSaved, onPhoto, say }: { slug: string; page: Setup; plan: Plan; edits: ReturnType<typeof useEdits<Plan>>; onSaved: (saved: Setup) => void; onPhoto: (id: string) => void; say: (text: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<Key | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const fresh = page.plan === null;
  const set = (next: Partial<Plan>) => {
    setWrong(null);
    edits.set({ ...plan, ...next });
  };
  /** Saved, or what's wrong said. */
  async function save(): Promise<boolean> {
    // (a choice or a question left empty was never one)
    const tidy: CustomPlan = { ...plan, kinds: plan.kinds.map((kind) => ({ ...kind, asks: kind.asks.filter((ask) => ask.name.trim() || ask.choices.some((choice) => choice.name.trim())).map((ask) => ({ ...ask, choices: ask.choices.filter((choice) => choice.name.trim()) })) })) };
    const read = readCustomPlan(tidy);
    if (typeof read === "string") {
      setWrong(TROUBLES[read]);
      return false;
    }
    setBusy(true);
    setWrong(null);
    try {
      onSaved(await saveCustomSetup(slug, { ...read, door: plan.door?.trim() }));
      if (!fresh || !read.on) say(t(read.on ? "czSaved" : "czSavedOff"));
      if (fresh) scrollTo({ top: 0 });
      setBusy(false);
      return true;
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setWrong(why === "network" ? "netDown" : why === "demo" ? "czDemo" : why === "photo" ? "czErrPhoto" : why in TROUBLES ? TROUBLES[why as CustomPlanError] : "failed");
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
  const today = vancouverDay(Date.now());
  const later = Array.from({ length: 180 }, (_, n) => new Date(Date.parse(`${today}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10));
  const dayText = (day: string): string => {
    const { top, date } = slotDayWords(day, today);
    return `${date} ${top}`;
  };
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
        <h1>{t("csTitle")}</h1>
        <p>{t(fresh ? "czCheck" : "czLead")}</p>
        {edits.again && <p class="hint">{t("editStillHere")}</p>}
      </section>
      {!fresh && (
        <nav class="plan-ways" aria-label={t("czWays")}>
          <a class="how-chip" href={`${BASE}/my/s/${slug}/customs`}>
            <span>{t("czToList")}</span>
            <IconNext size={16} />
          </a>
          {page.plan?.on && page.live && (
            <a class="how-chip" href={`${BASE}/s/${slug}/custom`}>
              <span>{t("czToPage")}</span>
              <IconNext size={16} />
            </a>
          )}
        </nav>
      )}

      <Tick name="on" on={plan.on} onChange={(on) => set({ on })} title={t("czOn")} hint={!plan.on && page.open > 0 ? t("czOffOpen", { n: page.open }) : t("czOnHint")} />

      <section class="panel">
        <h2 class="panel-title">{t("czWhat")}</h2>
        <ul class="board-list">
          {plan.kinds.map((one) => (
            <li key={one.id}>
              <button type="button" class="board-row" onClick={() => setEditing(one.id)}>
                <span class="made-kind-line">
                  {one.photos[0] && <img class="made-kind-pic" src={photoUrl(one.photos[0], true)} alt="" />}
                  <span>
                    <strong>{one.name || t("czNoName")}</strong>
                    <Facts parts={[fromText(one.from) || t("czNoFrom"), one.asks.length ? t("czAsksN", { n: one.asks.length }) : "", one.photos.length ? t("czPicsN", { n: one.photos.length }) : ""]} />
                  </span>
                </span>
                <IconNext size={16} />
              </button>
            </li>
          ))}
        </ul>
        {plan.kinds.length < CUSTOM_KINDS_MAX && (
          <button
            type="button"
            class="btn btn-quiet btn-block"
            onClick={() => {
              const made: CustomKind = { id: newId(), name: "", note: "", from: null, photos: [], asks: [] };
              set({ kinds: [...plan.kinds, made] });
              setEditing(made.id);
            }}
          >
            <IconPlus size={18} />
            {t("czAdd")}
          </button>
        )}
      </section>

      <section class="panel">
        <h2 class="panel-title">{t("czDays")}</h2>
        <div class="plan-two">
          <Pick name="lead" label={t("czLeadDays")} value={plan.lead} options={[0, 1, 2, 3, 5, 7, 10, 14, 21, 30].map((value) => ({ value, words: value === 0 ? t("czLeadNone") : t("czDaysN", { n: value }) }))} onChange={(lead) => set({ lead, ahead: Math.max(lead, plan.ahead) })} />
          <Pick name="ahead" label={t("czAhead")} value={plan.ahead} options={[14, 30, 60, 90, 180].filter((value) => value >= plan.lead).map((value) => ({ value, words: t("czDaysN", { n: value }) }))} onChange={(ahead) => set({ ahead })} />
        </div>
        <div class="book-long">
          <span>
            <span class="field-label">{t("czMost")}</span>
            <span class="hint">{t("czMostHint")}</span>
          </span>
          <Stepper text={plan.most ? String(plan.most) : t("czMostAny")} lessLabel={t("czFewer")} moreLabel={t("czMore")} onLess={() => set({ most: Math.max(0, plan.most - 1) })} onMore={() => set({ most: Math.min(CUSTOM_MOST_MAX, plan.most + 1) })} canLess={plan.most > 0} canMore={plan.most < CUSTOM_MOST_MAX} large />
        </div>
        <div class="field">
          <span class="field-label">{t("czWeek")}</span>
          <div class="made-week" role="group" aria-label={t("czWeek")}>
            {[1, 2, 3, 4, 5, 6, 0].map((at) => (
              <button type="button" key={at} class="tab" aria-pressed={plan.week[at]} aria-label={dayName(at)} onClick={() => (felt(), set({ week: plan.week.map((on, n) => (n === at ? !on : on)) }))}>
                {dayName(at).replace("周", "")}
              </button>
            ))}
          </div>
        </div>
        <div class="field">
          <span class="field-label">{t("czShut")}</span>
          {plan.shut.some((day) => day >= today) && (
            <div class="row made-shut">
              {plan.shut
                .filter((day) => day >= today)
                .map((day) => (
                  <button type="button" key={day} class="tab" aria-label={t("czShutDrop", { day: dayText(day) })} onClick={() => set({ shut: plan.shut.filter((one) => one !== day) })}>
                    {dayText(day)}
                    <IconClose size={14} />
                  </button>
                ))}
            </div>
          )}
          <select name="shut" aria-label={t("czShut")} value="" onChange={(event) => event.currentTarget.value && set({ shut: [...plan.shut.filter((day) => day >= today), event.currentTarget.value].sort() })}>
            <option value="">{t("czShutAdd")}</option>
            {later
              .filter((day) => !plan.shut.includes(day))
              .map((day) => (
                <option key={day} value={day}>
                  {dayText(day)}
                </option>
              ))}
          </select>
        </div>
      </section>

      <section class="panel">
        <h2 class="panel-title">{t("czGive")}</h2>
        <div class="made-how" role="group" aria-label={t("czGive")}>
          <button type="button" class="tab" aria-pressed={plan.pickup} onClick={() => (felt(), set({ pickup: !plan.pickup }))}>
            {t("pickup")}
          </button>
          <button type="button" class="tab" aria-pressed={plan.delivery} onClick={() => (felt(), set({ delivery: !plan.delivery }))}>
            {t("delivery")}
          </button>
        </div>
        {plan.pickup && (
          <label class="field">
            <span class="field-label">{t("czAddress")}</span>
            <input type="text" name="address" maxLength={120} autocomplete="street-address" placeholder={t("czAddressHint")} value={plan.address} onInput={(event) => set({ address: event.currentTarget.value })} />
          </label>
        )}
        {plan.pickup && <DoorField door={plan.door ?? ""} onDoor={(door) => set({ door })} />}
        <Pick name="deposit" label={t("czDeposit")} value={plan.deposit} options={[0, 20, 30, 50, 100].map((value) => ({ value, words: value === 0 ? t("czDepositNone") : value === 100 ? t("csDepositAll") : `${value}%` }))} onChange={(deposit) => set({ deposit })} />
        <label class="field">
          <span class="field-label">{t("czSay")}</span>
          <textarea name="note" rows={3} maxLength={CUSTOM_NOTE_MAX} placeholder={t("czSayHint")} value={plan.note} onInput={(event) => set({ note: event.currentTarget.value })} />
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
            {t(busy ? "czSaving" : "czOpen")}
          </button>
        </div>
      ) : (
        edits.changed && <SaveBar busy={busy} onDrop={discard} />
      )}
      {leaving}
      {opened && (
        <Opened
          title={page.live ? "czOpened" : "czReady"}
          line={page.live ? "openedNext" : "czReadyLine"}
          steps={
            page.live
              ? [
                  { name: "shareCustom", line: "shareCustomLine", copy: `${location.origin}${BASE}/s/${slug}/custom` },
                  { icon: <IconEye />, name: "czToPage", line: "czTryIt", href: `${BASE}/s/${slug}/custom` },
                  { icon: <IconMade size={20} />, name: "czToList", line: "czListLine", href: `${BASE}/my/s/${slug}/customs` },
                ]
              : []
          }
          onClose={() => setOpened(false)}
        />
      )}
      {kind && (
        <KindSheet
          key={kind.id}
          slug={slug}
          kind={kind}
          theirs={page.photos}
          onPhoto={onPhoto}
          onClose={() => {
            setEditing(null);
            // (one added and left without a name never was)
            if (!kind.name.trim() && !kind.asks.length && !kind.photos.length && plan.kinds.length > 1) set({ kinds: plan.kinds.filter((one) => one.id !== kind.id) });
          }}
          onChange={(next) => set({ kinds: plan.kinds.map((one) => (one.id === kind.id ? next : one)) })}
          onDrop={plan.kinds.length > 1 ? () => (setEditing(null), set({ kinds: plan.kinds.filter((one) => one.id !== kind.id) })) : undefined}
        />
      )}
    </form>
  );
}

/** One of what it makes: its name and starting price, pieces it made before, and what it asks. */
function KindSheet({ slug, kind, theirs, onPhoto, onClose, onChange, onDrop }: { slug: string; kind: CustomKind; theirs: readonly string[]; onPhoto: (id: string) => void; onClose: () => void; onChange: (next: CustomKind) => void; onDrop?: () => void }) {
  const [from, setFrom] = useState(kind.from === null ? "" : centsText(kind.from));
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const bad = from.trim() !== "" && cents(from) === null;
  const set = (next: Partial<CustomKind>) => onChange({ ...kind, ...next });
  const ask = (id: string, next: Partial<CustomAsk> | null) => set({ asks: next === null ? kind.asks.filter((one) => one.id !== id) : kind.asks.map((one) => (one.id === id ? { ...one, ...next } : one)) });
  // (the ones picked first, then the rest it has)
  const pics = [...kind.photos, ...theirs.filter((id) => !kind.photos.includes(id))];
  async function add(file: File | undefined) {
    if (!file) return;
    setSending(true);
    setProblem(null);
    try {
      const id = await sendPhoto(slug, file);
      onPhoto(id);
      set({ photos: [...kind.photos.filter((one) => one !== id), id].slice(-CUSTOM_PHOTOS_MAX) });
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setProblem(t(why === "limit" ? "limit" : why === "network" ? "netDown" : why === "demo" ? "czDemo" : "cfPhotoBad"));
    }
    setSending(false);
  }
  return (
    <Sheet
      title={kind.name || t("czAdd")}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-primary btn-block" disabled={!kind.name.trim() || bad || sending} onClick={onClose}>
          {t("czDone")}
        </button>
      }
    >
      <div class="stack">
        <label class="field">
          <span class="field-label">{t("czName")}</span>
          <input type="text" name="kind-name" maxLength={24} autocomplete="off" placeholder={t("czNameHint")} value={kind.name} data-autofocus={kind.name ? undefined : ""} onInput={(event) => set({ name: event.currentTarget.value })} />
        </label>
        <label class="field">
          <span class="field-label">{t("czFrom")}</span>
          <input
            type="text"
            name="kind-from"
            inputMode="decimal"
            maxLength={9}
            autocomplete="off"
            placeholder={t("czFromHint")}
            value={from}
            aria-invalid={bad ? "true" : undefined}
            onInput={(event) => {
              setFrom(event.currentTarget.value);
              const read = cents(event.currentTarget.value);
              if (event.currentTarget.value.trim() === "" || read !== null) set({ from: read || null });
            }}
          />
          {bad && <span class="problem">{t("czErrPrice")}</span>}
        </label>
        <label class="field">
          <span class="field-label">{t("czNote")}</span>
          <textarea name="kind-note" rows={2} maxLength={CUSTOM_NOTE_MAX} placeholder={t("czNoteHint")} value={kind.note} onInput={(event) => set({ note: event.currentTarget.value })} />
        </label>

        <div class="field">
          <span class="field-label">{t("czPics")}</span>
          <span class="hint">{t("czPicsHint")}</span>
          <ul class="made-pics">
            <li>
              <label class="album-add" aria-busy={sending ? "true" : undefined}>
                <input
                  type="file"
                  accept="image/*"
                  name="kind-photo"
                  disabled={sending}
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    void add(file);
                  }}
                />
                <IconPlus />
                {t(sending ? "cfReading" : "czPicAdd")}
              </label>
            </li>
            {pics.map((id, at) => {
              const on = kind.photos.includes(id);
              return (
                <li key={id}>
                  <button
                    type="button"
                    class="made-like-pic"
                    aria-pressed={on}
                    aria-label={t("czPicOne", { n: at + 1 })}
                    disabled={!on && kind.photos.length >= CUSTOM_PHOTOS_MAX}
                    onClick={() => (felt(), set({ photos: on ? kind.photos.filter((one) => one !== id) : [...kind.photos, id] }))}
                  >
                    <img src={photoUrl(id, true)} alt="" loading="lazy" decoding="async" />
                    {on && (
                      <span class="made-like-tick" aria-hidden="true">
                        {kind.photos.indexOf(id) + 1}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {problem && (
            <span class="problem" role="alert">
              {problem}
            </span>
          )}
        </div>

        <div class="made-asks">
          <span class="field-label">{t("czAsks")}</span>
          <span class="hint">{t("czAsksHint")}</span>
          {kind.asks.map((one, at) => (
            <AskEdit key={one.id} ask={one} first={at === 0} onChange={(next) => ask(one.id, next)} onUp={() => set({ asks: kind.asks.map((each, n) => (n === at - 1 ? one : n === at ? kind.asks[at - 1] : each)) })} />
          ))}
          {kind.asks.length < CUSTOM_ASKS_MAX && (
            <button type="button" class="btn btn-quiet btn-block" onClick={() => set({ asks: [...kind.asks, { id: newId(), kind: "one", name: "", must: true, choices: [{ name: "", add: 0 }, { name: "", add: 0 }] }] })}>
              <IconPlus size={18} />
              {t("czAskAdd")}
            </button>
          )}
        </div>
        {onDrop && (
          <button type="button" class="link-btn danger center" onClick={onDrop}>
            {t("czKindDrop")}
          </button>
        )}
      </div>
    </Sheet>
  );
}

/** One question: what it asks, how it's answered, and its choices with what each adds. */
function AskEdit({ ask, first, onChange, onUp }: { ask: CustomAsk; first: boolean; onChange: (next: Partial<CustomAsk> | null) => void; onUp: () => void }) {
  // (what's typed for a price is kept as it's typed; a whole number of cents is what's saved)
  const [adds, setAdds] = useState<Record<number, string>>({});
  const choice = (at: number, next: { name?: string; add?: number } | null) => onChange({ choices: next === null ? ask.choices.filter((_, n) => n !== at) : ask.choices.map((one, n) => (n === at ? { ...one, ...next } : one)) });
  return (
    <div class="made-ask-edit">
      <label class="field">
        <span class="field-label">{t("czAskName")}</span>
        <input type="text" name={`ask-${ask.id}`} maxLength={30} autocomplete="off" placeholder={t("czAskNameHint")} value={ask.name} onInput={(event) => onChange({ name: event.currentTarget.value })} />
      </label>
      <div class="made-how" role="group" aria-label={t("czAskName")}>
        {ASK_KINDS.map((kind) => (
          <button type="button" key={kind} class="tab" aria-pressed={ask.kind === kind} onClick={() => (felt(), onChange({ kind, choices: kind === "text" ? [] : ask.choices.length ? ask.choices : [{ name: "", add: 0 }, { name: "", add: 0 }] }))}>
            {t(ASK_WORDS[kind])}
          </button>
        ))}
      </div>
      {ask.kind !== "text" && (
        <ul class="made-choices" aria-label={t("czChoices")}>
          {ask.choices.map((one, at) => (
            <li key={at}>
              <input type="text" maxLength={30} autocomplete="off" aria-label={t("czChoice", { n: at + 1 })} placeholder={t("czChoice", { n: at + 1 })} value={one.name} onInput={(event) => choice(at, { name: event.currentTarget.value })} />
              <span class="made-choice-add">
                <span aria-hidden="true">+$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  maxLength={7}
                  autocomplete="off"
                  aria-label={t("czChoiceAdds", { n: at + 1 })}
                  placeholder="0"
                  value={adds[at] ?? (one.add ? plainDollars(one.add).slice(1) : "")}
                  onInput={(event) => {
                    const typed = event.currentTarget.value;
                    setAdds({ ...adds, [at]: typed });
                    const read = typed.trim() === "" ? 0 : cents(typed);
                    if (read !== null) choice(at, { add: read });
                  }}
                />
              </span>
              <button type="button" class="icon-btn" aria-label={t("czChoiceDrop", { n: at + 1 })} disabled={ask.choices.length < 2} onClick={() => (setAdds({}), choice(at, null))}>
                <IconClose size={16} />
              </button>
            </li>
          ))}
          {ask.choices.length < CUSTOM_CHOICES_MAX && (
            <li>
              <button type="button" class="link-btn more-btn" onClick={() => onChange({ choices: [...ask.choices, { name: "", add: 0 }] })}>
                <IconPlus size={16} />
                {t("czChoiceAdd")}
              </button>
            </li>
          )}
        </ul>
      )}
      <Tick name={`must-${ask.id}`} on={ask.must} onChange={(must) => onChange({ must })} title={t("czMust")} />
      <div class="row-between">
        {first ? (
          <span />
        ) : (
          <button type="button" class="link-btn" onClick={onUp}>
            {t("czAskUp")}
          </button>
        )}
        <button type="button" class="link-btn danger" onClick={() => onChange(null)}>
          {t("czAskDrop")}
        </button>
      </div>
    </div>
  );
}
