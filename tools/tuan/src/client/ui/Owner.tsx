// The site's owner, by hand: set a shop up (or change one), and start a group buy in a shop from
// a document. A stopgap until merchants apply and edit their own group buys: plain forms, and the
// server's own word when something is wrong. Shown on a merchant's home to the owner alone; the
// server checks who's asking either way.
// A file can fill the forms in: a group buy's document, or { "shop": {…}, "offer": {…} } for a
// shop and a group buy in it at once (a merchant's catalogue made ready somewhere else).
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { MyHome, OwnerTask, OwnerTasks, PermitCheck } from "../../api";
import { BASE } from "../../base";
import { fromField, toField } from "../../engine/time";
import { fetched } from "../again";
import { ApiFail, checkPermit, getMissingMedium, getOwnerTasks, getPermitChecks, photoUrl, saveShop, sendMedium } from "../api";
import { startOnce } from "./Editor";
import { SHOP_KINDS } from "../../engine/types";
import { t } from "../i18n";
import { nowish } from "../now";
import { CopyButton, IconNext, kindWord, permitLabels, svg } from "./common";

/** A made-up group buy to try the pages with: a few counted things and one by weight. */
const SAMPLE = {
  title: "测试团 · 样例",
  note: "这是测试用的团，商品是编的。\nA test group buy: the goods are made up.",
  roster: "names",
  items: [
    { section: "米面", name: "样例大米 10kg", detail: "当季新米", price: 3800, unit: "bag", stock: 20000 },
    { section: "米面", name: "样例挂面 1kg", price: 699, unit: "pack", perBuyer: 3000, allergens: "小麦" },
    { section: "蛋肉", name: "样例鸡蛋 30 枚", price: 1350, unit: "box", stock: 5000, allergens: "蛋" },
    { section: "蛋肉", name: "样例羊肉片", detail: "按磅称重", price: 1699, unit: "lb", least: 1000 },
  ],
  points: [
    { name: "样例自提点 A", address: "下单后发具体地址", hours: "周五 4–7pm" },
    { name: "样例自提点 B", address: "下单后发具体地址", hours: "周六 11am–1pm" },
  ],
  rules: [{ label: "样例送货区", min: 5000, fee: 500, freeFrom: 8000, hours: "周五 6–9pm" }],
};

/** The most a file to fill the forms from may be: a group buy of 200 goods is well under it. */
const FILE_MAX = 400_000;
const text = (value: unknown): string => (typeof value === "string" ? value : "");
const count = (value: unknown): number => (Array.isArray(value) ? value.length : 0);
const record = (value: unknown): Record<string, unknown> | null => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);
/** A moment the date-and-time field can show: this century. */
const moment = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value > 0 && value < 4_102_444_800_000;

/** What the server said, as the owner needs it: the error's code, and which item or place when it names one. */
const why = (e: unknown): string => (e instanceof ApiFail ? `${e.code}${e.detail.at === undefined ? "" : ` #${e.detail.at + 1}`}` : "failed");

/** What a step came to, in words: with the shop's address when it saved one, or the group buy's when it started one. */
type Said = { ok: boolean; text: string; slug?: string; offerId?: string };

function SaidLine({ said }: { said: Said }) {
  return (
    <p class={said.ok ? "hint" : "problem"} role="status">
      {said.text}{" "}
      {said.offerId && (
        <a class="link-btn" href={`${BASE}/t/${said.offerId}`}>
          {t("viewPublic")}
        </a>
      )}
    </p>
  );
}

const labels = {
  application: "tasksApply", issue: "tasksIssue", question: "tasksQuestion",
  empty: "tasksEmpty", confirmation: "tasksConfirm",
} as const;

function age(ms: number) {
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor(ms / 60_000);
  if (hours >= 24) return t(hours < 48 ? "tasksDay" : "tasksDays", { n: Math.floor(hours / 24) });
  if (hours) return t(hours === 1 ? "tasksHour" : "tasksHours", { n: hours });
  return t(minutes === 1 ? "tasksMinute" : "tasksMinutes", { n: minutes });
}

export function FirstThings({ home, loading, focusNext, tasks, onTasks }: { home: MyHome; loading: boolean; focusNext: { current: boolean }; /** as they were read last */ tasks: OwnerTasks | null; /** read, or they couldn't be (null) */ onTasks: (tasks: OwnerTasks | null) => void }) {
  const panel = useRef<HTMLElement>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    // The first render on reload can be a cached home. Wait for its refresh.
    if (loading) return;
    let active = true;
    getOwnerTasks().then((data) => {
      if (!active) return;
      setFailed(false);
      onTasks(data);
    }, () => {
      if (!active) return;
      setFailed(true);
      onTasks(null);
    });
    return () => { active = false; };
  }, [home.now, loading, retry]);

  useLayoutEffect(() => {
    if (!focusNext.current || !tasks) return;
    focusNext.current = false;
    panel.current?.querySelector("a")?.focus();
  }, [tasks]);

  function taskLink({ kind, name, slug, code, good, ageMs, href }: OwnerTask, indexInQueue: number) {
    const first = indexInQueue === 0;
    const index = home.shops.findIndex((shop) => shop.slug === slug);
    // The picker and new-offer editor only know the newest 50 shops. For an
    // older shop, go directly to its contact details so the owner can follow up.
    const contact = index < 0 && (kind === "question" || kind === "empty");
    return (
      <a class="setup-step" key={href} data-next={first ? "" : undefined} href={contact ? `${BASE}/my/s/${slug}` : href}
        target={kind === "application" ? "_self" : undefined}>
        <span class="setup-words">
          {first && <strong>{t("tasksNext", { time: age(ageMs) })}</strong>}
          <strong>{name}</strong>
          <span class="hint">{t(labels[kind])}{code ? " · " + t("orderTitle", { code }) : good ? " · " + good : ""}</span>
          {contact && <span class="hint">{t("tasksContact")}</span>}
        </span>
        {!first && <span class="hint">{age(ageMs)}</span>}
        <IconNext size={16} />
      </a>
    );
  }

  const kinds = Object.keys(labels) as OwnerTask["kind"][];
  return (
    <section ref={panel} class="panel" aria-labelledby="tasks-title">
      <h2 class="panel-title" id="tasks-title">{t("tasksTitle")}</h2>
      {failed ? (
        <div class="row-between" role="alert">
          {t("netDown")}
          <button class="btn btn-quiet btn-sm" type="button" onClick={() => { setFailed(false); setRetry(retry + 1); }}>{t("retry")}</button>
        </div>
      ) : !tasks ? <p class="hint">{t("loading")}</p> : (
        <>
          {tasks.oldest.length === 0 ? <strong>{t("tasksClear")}</strong> : taskLink(tasks.oldest[0], 0)}
          <div class="row">
            {kinds.map((kind) => <span key={kind} class={tasks.counts[kind] ? "chip" : "hint"}>{t(labels[kind])} {tasks.counts[kind]}</span>)}
          </div>
          {tasks.oldest.length > 1 && <div>{tasks.oldest.slice(1).map((task, at) => taskLink(task, at + 1))}</div>}
        </>
      )}
      <div class="merchant-pair">
        <a class={tasks?.oldest.length ? "btn btn-quiet" : "btn btn-primary"} href={`${BASE}/my/owner/growth`}>{t("tasksGrowth")}</a>
        <a class="btn btn-quiet" href={`${BASE}/my/owner/weekly`}>{t("tasksWeekly")}</a>
      </div>
    </section>
  );
}

/** 中等尺寸图片 (T61): the pictures kept before cards had a medium copy. This phone draws each from its large copy, as an
 * upload would, and sends it, saying how far it's got. Leaving the page stops it; it can run again, and goes on where it was. */
/**
 * 卫生许可核实 (T75): the shops that registered a health permit, the unchecked first. The owner checks
 * the number against the health authority's records and marks it: the shop's mark becomes
 * 「卫生许可 · 已核实」 until its details change (src/engine/badges.ts healthOf).
 */
function PermitChecks() {
  const [list, setList] = useState<PermitCheck[] | null>(null);
  const [busy, setBusy] = useState("");
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    getPermitChecks().then((got) => !gone.current && setList(got.shops), () => undefined);
    return () => {
      gone.current = true;
    };
  }, []);
  async function mark(one: PermitCheck) {
    setBusy(one.slug);
    try {
      await checkPermit(one.slug, one.checked ? null : one.at);
      if (!gone.current) setList((now) => now?.map((each) => (each.slug === one.slug ? { ...each, checked: !one.checked } : each)) ?? null);
    } catch (error) {
      // (stated anew since this list was read: read it again, to check what it says now)
      if (error instanceof ApiFail && error.code === "busy") getPermitChecks().then((got) => !gone.current && setList(got.shops), () => undefined);
    } finally {
      if (!gone.current) setBusy("");
    }
  }
  if (!list) return null;
  const waiting = list.filter((one) => !one.checked).length;
  return (
    <details class="permit-checks">
      <summary>
        {t("ownerPermitsTitle")}
        {waiting > 0 && <span class="home-count">{waiting}</span>}
      </summary>
      <p class="hint">{t("ownerPermitsHint")}</p>
      {list.length ? (
        <ul class="permit-list">
          {list.map((one) => (
            <li key={one.slug} class="permit-row">
              <div class="permit-what">
                <strong>{one.name}</strong>
                <span class="hint">{one.kinds.map((kind) => t(permitLabels[kind])).join(" · ")}</span>
                <span class="permit-no">{one.permit}</span>
              </div>
              <div class="row">
                <CopyButton text={one.permit} label={t("ownerPermitsCopy")} />
                {one.checked && <span class="chip chip-good">{t("ownerPermitsChecked")}</span>}
                <button type="button" class={one.checked ? "btn btn-quiet btn-sm" : "btn btn-primary btn-sm"} disabled={busy === one.slug} onClick={() => void mark(one)}>
                  {t(one.checked ? "ownerPermitsUndo" : "ownerPermitsCheck")}
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p class="hint">{t("ownerPermitsNone")}</p>
      )}
    </details>
  );
}

function MediumFill() {
  const [left, setLeft] = useState<number | null>(null);
  const [run, setRun] = useState<{ done: number; of: number } | null>(null);
  const [missed, setMissed] = useState(0);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    getMissingMedium().then((got) => !gone.current && setLeft(got.left), () => undefined);
    return () => {
      gone.current = true;
    };
  }, []);
  async function fill() {
    const { mediumOf } = await fetched(() => import("./photos"));
    // (a picture that won't go is tried once a run: the list asks for it again, and it's skipped)
    const failed = new Set<string>();
    let batch = await getMissingMedium().catch(() => null);
    if (!batch) return;
    const of = batch.left;
    let done = 0;
    setMissed(0);
    setRun({ done, of });
    for (;;) {
      const todo = batch.ids.filter((id) => !failed.has(id));
      if (!todo.length || gone.current) break;
      for (const id of todo) {
        if (gone.current) return;
        try {
          const large = await fetch(photoUrl(id, false));
          if (!large.ok) throw new Error("large");
          await sendMedium(id, await mediumOf(await large.blob()));
        } catch {
          failed.add(id);
          setMissed(failed.size);
        }
        done++;
        setRun({ done: Math.min(done, of), of });
      }
      const next = await getMissingMedium().catch(() => null);
      if (!next) break;
      batch = next;
      setLeft(next.left);
    }
    if (!gone.current) setRun(null);
  }
  // (all there: nothing to say)
  if (left === null || (!left && !run && !missed)) return null;
  return (
    <div class="medium-fill">
      <span>{left ? t("ownerMedium", { n: left }) : t("ownerMediumDone")}</span>
      {run ? (
        <span class="hint" role="status">
          {run.done}/{run.of}
        </span>
      ) : (
        left > 0 && (
          <button type="button" class="btn btn-quiet" onClick={() => void fill()}>
            {t("ownerMediumFill")}
          </button>
        )
      )}
      {missed > 0 && !run && <span class="hint">{t("ownerMediumMissed", { n: missed })}</span>}
    </div>
  );
}

export function OwnerPanel({ home, onChange }: { home: MyHome; onChange: () => void }) {
  const [shop, setShop] = useState({ slug: "", name: "", kind: "leader", about: "", contact: "", pay: "", members: home.me.email });
  const [imported, setImported] = useState<{ demo?: unknown; status?: unknown }>({});
  const [editing, setEditing] = useState(false);
  const [fields, setFields] = useState<Set<string>>(new Set());
  const [retrySlug, setRetrySlug] = useState("");
  const retry = !editing && retrySlug !== "" && retrySlug === shop.slug.trim();
  const labels = {
    name: t("ownerName"), kind: t("ownerKind"), about: t("ownerAbout"),
    contact: t("ownerContact"), pay: t("ownerPay"), members: t("ownerReplaceMembers"),
  };
  const changes = (Object.keys(labels) as (keyof typeof labels)[]).filter(key => fields.has(key));
  const tooLong = shop.slug.trim().length > 40;
  const canSave = !!shop.slug.trim() && !tooLong && (editing ? changes.length > 0 : !!shop.name.trim());
  const [shopSaid, setShopSaid] = useState<Said | null>(null);
  const [slug, setSlug] = useState(home.shops[0]?.slug ?? "");
  const [closes, setCloses] = useState(() => `${toField(nowish() + 7 * 86_400_000).slice(0, 11)}20:00`);
  const [doc, setDoc] = useState("");
  const [offerSaid, setOfferSaid] = useState<Said | null>(null);
  const [busy, setBusy] = useState(false);
  /** what the last file held, and then what its one button came to; `both` while that button is still to press: the file brought a shop along with its group buy */
  const [fileSaid, setFileSaid] = useState<{ said: Said[]; both: boolean } | null>(null);

  /** Save the shop as the form has it. */
  async function keepShop(): Promise<Said | null> {
    if (!canSave) return null;
    const data = { ...shop, slug: shop.slug.trim(), members: shop.members.split(/[\s,;]+/).filter(Boolean) };
    const patch = Object.fromEntries(changes.map(key => [key, data[key]]));
    if (editing) {
      const summary = changes.map(key => {
        const value = key === "members" ? data.members.join(", ") : data[key].trim();
        return labels[key] + " → " + (value || t("ownerClear"));
      });
      if (!window.confirm([t("ownerConfirm", { slug: data.slug }), ...summary].join("\n"))) return null;
    }
    setBusy(true);
    try {
      const made = await saveShop(editing ? { action: "update", slug: data.slug, ...patch } : { ...data, ...imported });
      setFields(new Set());
      setSlug(made.id);
      onChange();
      return { ok: true, text: t("ownerSaved"), slug: made.id };
    } catch (e) {
      return { ok: false, text: t("ownerErr", { why: why(e) }) };
    } finally {
      setBusy(false);
    }
  }

  /** Start the group buy the document describes, in this shop. */
  async function start(into: string): Promise<Said> {
    let offer: unknown;
    try {
      offer = JSON.parse(doc);
    } catch {
      return { ok: false, text: t("ownerBadJson") };
    }
    const closesAt = fromField(closes);
    setBusy(true);
    try {
      const made = await startOnce(into, { ...(offer as object), ...(closesAt === null ? {} : { closesAt }) });
      onChange();
      return { ok: true, text: t("ownerStarted"), offerId: made.id };
    } catch (e) {
      return { ok: false, text: t("ownerErr", { why: why(e) }) };
    } finally {
      setBusy(false);
    }
  }

  /** The file's one button: the shop, then the group buy in it. Said where the button is; it goes once both went in. */
  async function both(): Promise<void> {
    // If only the offer failed, retry it without writing the shop a second time.
    const kept = retry
      ? { ok: true, text: t("ownerSaved"), slug: retrySlug }
      : await keepShop();
    if (!kept) return;
    const started = kept.slug ? await start(kept.slug) : null;
    setRetrySlug(kept.slug && !started?.ok ? kept.slug : "");
    setFileSaid({ said: started ? [kept, started] : [kept], both: !started?.ok });
  }

  /** A file fills the forms in; nothing is sent until the owner presses a button. */
  async function fromFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setOfferSaid(null);
    setShopSaid(null);
    const bad = (line: string) => setFileSaid({ said: [{ ok: false, text: line }], both: false });
    if (file.size > FILE_MAX) return bad(t("ownerFileBig"));
    let whole: Record<string, unknown> | null = null;
    try {
      whole = record(JSON.parse(await file.text()));
    } catch {
      // not a document: said below
    }
    if (!whole) return bad(t("ownerBadJson"));
    const offer = record(whole.offer) ?? whole;
    const from = record(whole.shop);
    setEditing(false);
    setFields(new Set());
    if (from) {
      // Pass through even invalid flags: the API rejects them instead of defaulting to live.
      if (from.demo !== imported.demo || from.status !== imported.status) setRetrySlug("");
      setImported({ demo: from.demo, status: from.status });
      setShop({ slug: text(from.slug), name: text(from.name), kind: text(from.kind) || "leader", about: text(from.about), contact: text(from.contact), pay: text(from.pay), members: Array.isArray(from.members) ? from.members.map(text).join("\n") : home.me.email });
    }
    setDoc(JSON.stringify(offer));
    // when the file says when it closes, the field says so too: the field is what's sent
    if (moment(offer.closesAt)) setCloses(toField(offer.closesAt));
    setFileSaid({ said: [{ ok: true, text: t("ownerFileRead", { shop: from ? text(from.name) : "—", title: text(offer.title), n: count(offer.items), p: count(offer.points), r: count(offer.rules) }) }], both: from !== null });
  }

  return (
    <section class="panel">
      <h2 class="panel-title">{t("ownerRest")}</h2>
      <MediumFill />
      <PermitChecks />

      {/* (what the site began with: 帮人开一家店 above does it for most) */}
      <details class="fold">
        <summary>
          <span>
            <strong>{t("ownerByHand")}</strong>
            <span class="hint">{t("ownerByHandLine")}</span>
          </span>
          {svg(20, <path d="M6.5 9.5L12 15l5.5-5.5" />)}
        </summary>
        <div class="stack">
          <div class="stack">
            <label class="btn btn-quiet file-pick">
              {t("ownerFile")}
              {/* any file may be picked: a phone can grey a .json out when the field asks for a kind */}
              <input type="file" name="file" onChange={fromFile} />
            </label>
            {fileSaid?.said.map((said) => <SaidLine key={said.text} said={said} />)}
            {fileSaid?.both && (
              <button type="button" class="btn btn-primary" disabled={busy || !canSave || !doc.trim()} onClick={() => void both()}>
                {t(editing ? "ownerEditBoth" : retry ? "ownerRetry" : "ownerBoth")}
              </button>
            )}
          </div>

          <form
            class="stack"
            onSubmit={async (event) => {
              event.preventDefault();
              setShopSaid(await keepShop());
            }}
          >
            <h3 class="field-label">{t("ownerShopTitle")}</h3>
            <p class="hint">{t("ownerNote")}</p>
            <label class="choice">
              <input type="checkbox" name="editShop" checked={editing} onChange={event => {
                setEditing(event.currentTarget.checked);
                setFields(new Set());
                setShopSaid(null);
              }} />
              {t("ownerEdit")}
            </label>
            {editing && <fieldset class="stack">
              <legend>{t("ownerFields")}</legend>
              {(Object.keys(labels) as (keyof typeof labels)[]).map(key => (
                <label class="choice" key={key}>
                  <input type="checkbox" name={`change-${key}`} checked={fields.has(key)} onChange={event => {
                    const next = new Set(fields);
                    if (event.currentTarget.checked) next.add(key);
                    else next.delete(key);
                    setFields(next);
                  }} />
                  {labels[key]}
                </label>
              ))}
            </fieldset>}
            <label class="field">
              <span class="field-label">{t("ownerSlug")}</span>
              <input type="text" name="slug" aria-invalid={tooLong} autocomplete="off" autocapitalize="off" spellcheck={false} value={shop.slug} onInput={(event) => { setFields(new Set()); setShop({ ...shop, slug: event.currentTarget.value }); }} />
              {tooLong && <span class="problem" role="alert">{t("ownerSlugLong")}</span>}
            </label>
            <label class="field">
              <span class="field-label">{t("ownerName")}</span>
              <input type="text" name="shopname" maxLength={40} autocomplete="off" disabled={editing && !fields.has("name")} value={shop.name} onInput={(event) => setShop({ ...shop, name: event.currentTarget.value })} />
            </label>
            <label class="field">
              <span class="field-label">{t("ownerKind")}</span>
              <select name="kind" disabled={editing && !fields.has("kind")} value={shop.kind} onChange={(event) => setShop({ ...shop, kind: event.currentTarget.value })}>
                {SHOP_KINDS.map((each) => (
                  <option key={each} value={each}>
                    {kindWord(each)}
                  </option>
                ))}
              </select>
            </label>
            <label class="field">
              <span class="field-label">{t("ownerAbout")}</span>
              <textarea name="about" rows={2} maxLength={600} disabled={editing && !fields.has("about")} value={shop.about} onInput={(event) => setShop({ ...shop, about: event.currentTarget.value })} />
            </label>
            <label class="field">
              <span class="field-label">{t("ownerContact")}</span>
              <textarea name="contact" rows={2} maxLength={300} disabled={editing && !fields.has("contact")} value={shop.contact} onInput={(event) => setShop({ ...shop, contact: event.currentTarget.value })} />
            </label>
            <label class="field">
              <span class="field-label">{t("ownerPay")}</span>
              <textarea name="pay" rows={2} maxLength={600} disabled={editing && !fields.has("pay")} value={shop.pay} onInput={(event) => setShop({ ...shop, pay: event.currentTarget.value })} />
            </label>
            <label class="field">
              <span class="field-label">{t("ownerMembers")}</span>
              <textarea name="members" rows={2} maxLength={800} autocapitalize="off" spellcheck={false} disabled={editing && !fields.has("members")} value={shop.members} onInput={(event) => setShop({ ...shop, members: event.currentTarget.value })} />
            </label>
            {shopSaid && <SaidLine said={shopSaid} />}
            <button type="submit" class="btn btn-quiet" disabled={busy || !canSave}>
              {t("ownerSave")}
            </button>
          </form>

          <form
            class="stack"
            onSubmit={async (event) => {
              event.preventDefault();
              setOfferSaid(await start(slug));
            }}
          >
            <h3 class="field-label">{t("ownerOfferTitle")}</h3>
            <label class="field">
              <span class="field-label">{t("ownerShop")}</span>
              <select name="shop" value={slug} onChange={(event) => setSlug(event.currentTarget.value)}>
                {home.shops.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name} ({s.slug})
                  </option>
                ))}
              </select>
            </label>
            <label class="field">
              <span class="field-label">{t("ownerCloses")}</span>
              <input type="datetime-local" name="closes" value={closes} onInput={(event) => setCloses(event.currentTarget.value)} />
            </label>
            <label class="field">
              <span class="field-label">{t("ownerDoc")}</span>
              <textarea name="doc" rows={6} maxLength={200000} autocapitalize="off" spellcheck={false} value={doc} onInput={(event) => setDoc(event.currentTarget.value)} />
            </label>
            {offerSaid && <SaidLine said={offerSaid} />}
            <div class="row">
              <button type="button" class="btn btn-quiet" onClick={() => setDoc(JSON.stringify(SAMPLE, null, 1))}>
                {t("ownerSample")}
              </button>
              <button type="submit" class="btn btn-primary grow" disabled={busy || !slug || !doc.trim()}>
                {t("ownerStart")}
              </button>
            </div>
          </form>
        </div>
      </details>
    </section>
  );
}
