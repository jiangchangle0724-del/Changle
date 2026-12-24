// 桌码's settings (T91; /tuan/my/s/<shop>/codes): what the tables may ask for, and the codes themselves, six to a page,
// to print, cut out and put one on each table: all of them in one PDF, or a page at a time as pictures (which is what
// WeChat can keep). What a code opens is ui/TableTop.tsx; what's asked for there comes up on the shop's board
// (ui/BoardWants.tsx). The codes on the tables stay good whatever is changed here, until the shop asks for new ones.
import "../i18n-book";
import { useEffect, useMemo, useState } from "preact/hooks";
import type { CodesSetup } from "../../api";
import { BASE } from "../../base";
import { labelOf, type BookingPlan } from "../../engine/booking";
import { plainDollars } from "../../engine/money";
import { MENU_MAX, spotRef, tablesOf, type MenuItem, type TableCodes } from "../../engine/table";
import { ApiFail } from "../api";
import { getCodes, saveCodes } from "../api-book";
import { cents, centsText } from "../cents";
import { inWeChat, t, type Key } from "../i18n";
import { saveFile } from "../save";
import { placeOf } from "./BoardParts";
import { Facts } from "./BookCard";
import { BRAND_TOKENS, IconCheck, IconNext, IconPlus, Sheet, Skeleton, Toast, useLang, useTitle } from "./common";
import { tick as felt } from "./haptic";
import { BackLink, onReturn, TroublePanel, useMerchant } from "./My";
import { PosterPicture } from "./PosterView";
import { SaveBar, useEdits, useLeaving } from "./Unsaved";

const newItem = (): string => `m${Math.random().toString(36).slice(2, 9).padEnd(7, "0")}`;
const TROUBLES: Partial<Record<string, Key>> = { itemname: "tsErrName", itemprice: "bsPriceBad", network: "netDown", demo: "bsDemo" };
type Kept = { on: boolean; menu: MenuItem[] };

export function TableSetup({ slug }: { slug: string }) {
  useLang();
  useTitle(t("tsTitle"));
  const { page, trouble, load, setPage } = useMerchant(`/my/shops/${slug}/codes`, () => getCodes(slug));
  const edits = useEdits<Kept>(`${slug}.codes`, useMemo(() => page && { on: page.codes?.on ?? true, menu: page.codes?.menu ?? [] }, [page]));
  const kept = edits.now;
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => onReturn(() => void (kept || load())), [load, kept]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <div class={page?.plan && (edits.changed || !page.codes) ? "page page-grouped page-with-dock" : "page page-grouped"} data-waiting={page || trouble ? undefined : ""}>
      <header class="bar">
        <BackLink or={`${BASE}/my/s/${slug}/booking`} word="bsTitle" />
      </header>
      {trouble && !page ? (
        <TroublePanel trouble={trouble} onRetry={load} />
      ) : !page || !kept ? (
        <Skeleton />
      ) : !page.plan ? (
        <div class="empty">
          <h1 class="panel-title">{t("tsTitle")}</h1>
          <p>{t("tsNoPlan")}</p>
          <a class="btn btn-primary" href={`${BASE}/my/s/${slug}/booking`}>
            {t("bdSetUp")}
          </a>
        </div>
      ) : (
        <Setup slug={slug} page={page} plan={page.plan} kept={kept} edits={edits} onSaved={(saved) => (setPage(saved), edits.drop(), setToast(t(saved.codes!.on ? "bsSaved" : "tsSavedOff")))} onRenewed={(saved) => (setPage(saved), setToast(t("tsRenewed")))} />
      )}
      <Toast text={toast} />
    </div>
  );
}

function Setup({ slug, page, plan, kept, edits, onSaved, onRenewed }: { slug: string; page: CodesSetup; plan: BookingPlan; kept: Kept; edits: ReturnType<typeof useEdits<Kept>>; onSaved: (saved: CodesSetup) => void; onRenewed: (saved: CodesSetup) => void }) {
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<Key | null>(null);
  const { codes } = page;
  const set = (next: Partial<Kept>) => {
    setWrong(null);
    edits.set({ ...kept, ...next });
  };
  /** Saved, or what's wrong said. */
  async function save(): Promise<boolean> {
    setBusy(true);
    setWrong(null);
    try {
      onSaved(await saveCodes(slug, kept));
      setBusy(false);
      return true;
    } catch (e) {
      setWrong(TROUBLES[e instanceof ApiFail ? e.code : "failed"] ?? "failed");
    }
    setBusy(false);
    return false;
  }
  const discard = () => {
    setWrong(null);
    edits.drop();
  };
  const leaving = useLeaving(edits.changed && !busy, save, discard);
  return (
    <form
      class="plan-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <section class="hero">
        <h1>{t("tsTitle")}</h1>
        <p>{t("tsLead")}</p>
        {edits.again && <p class="hint">{t("editStillHere")}</p>}
      </section>
      <label class="choice choice-tick">
        <input type="checkbox" name="on" checked={kept.on} onChange={(event) => set({ on: event.currentTarget.checked })} />
        <span class="tick" aria-hidden="true">
          <IconCheck size={16} />
        </span>
        <span class="choice-what">
          <strong>{t("tsOn")}</strong>
          <span class="hint">{t(kept.on ? "tsOnHint" : "tsOffHint")}</span>
        </span>
      </label>
      <section class="panel" aria-labelledby="codes-menu">
        <h2 class="panel-title" id="codes-menu">
          {t("tsMenu")}
        </h2>
        <p class="hint">{t("tsMenuLead")}</p>
        {kept.menu.length > 0 && (
          <ul class="board-list">
            {kept.menu.map((one) => (
              <li key={one.id}>
                <button type="button" class="board-row" onClick={() => setEditing(one)}>
                  <span>
                    <strong>{one.name}</strong>
                    <Facts parts={[plainDollars(one.price)]} />
                  </span>
                  {one.out && <span class="chip chip-bad">{t("tsOutChip")}</span>}
                  <IconNext size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {kept.menu.length < MENU_MAX && (
          <button type="button" class="btn btn-quiet btn-block" onClick={() => setEditing({ id: newItem(), name: "", price: 0 })}>
            <IconPlus size={18} />
            {t("tsAdd")}
          </button>
        )}
      </section>
      {codes && <Codes slug={slug} page={page} plan={plan} codes={codes} onRenewed={onRenewed} />}
      {wrong && (
        <p class="problem center" role="alert">
          {t(wrong)}
        </p>
      )}
      {!codes ? (
        <div class="dock">
          <button type="submit" class="btn btn-primary btn-block" disabled={busy} aria-busy={busy}>
            {t(busy ? "bsSaving" : "tsMake")}
          </button>
        </div>
      ) : (
        edits.changed && <SaveBar busy={busy} onDrop={discard} />
      )}
      {leaving}
      {editing && (
        <ItemSheet
          key={editing.id}
          item={editing}
          fresh={!kept.menu.some((one) => one.id === editing.id)}
          full={kept.menu.length + 1 >= MENU_MAX}
          onClose={() => setEditing(null)}
          onKeep={(item, again) => {
            felt();
            set({ menu: kept.menu.some((one) => one.id === item.id) ? kept.menu.map((one) => (one.id === item.id ? item : one)) : [...kept.menu, item] });
            setEditing(again ? { id: newItem(), name: "", price: 0 } : null);
          }}
          onDrop={() => (set({ menu: kept.menu.filter((one) => one.id !== editing.id) }), setEditing(null))}
        />
      )}
    </form>
  );
}

/** One thing on the list: its name and its price; and whether there's any just now. */
function ItemSheet({ item, fresh, full, onClose, onKeep, onDrop }: { item: MenuItem; fresh: boolean; full: boolean; onClose: () => void; onKeep: (item: MenuItem, again: boolean) => void; onDrop: () => void }) {
  const [name, setName] = useState(item.name);
  const [price, setPrice] = useState(fresh ? "" : centsText(item.price));
  const [out, setOut] = useState(item.out === true);
  const read = cents(price);
  const ready = name.trim() !== "" && read !== null;
  const keep = (again: boolean) => ready && onKeep({ id: item.id, name: name.trim(), price: read, ...(out ? { out } : {}) }, again);
  return (
    <Sheet
      title={item.name || t("tsAdd")}
      onClose={onClose}
      footer={
        <div class="row">
          {fresh && !full && (
            <button type="button" class="btn btn-quiet" disabled={!ready} onClick={() => keep(true)}>
              {t("tsAgain")}
            </button>
          )}
          <button type="button" class="btn btn-primary grow" disabled={!ready} onClick={() => keep(false)}>
            {t("bsDone")}
          </button>
        </div>
      }
    >
      <div class="stack">
        <label class="field">
          <span class="field-label">{t("bsName")}</span>
          <input type="text" name="item-name" maxLength={30} autocomplete="off" enterkeyhint="next" placeholder={t("tsItemHint")} value={name} data-autofocus={fresh ? "" : undefined} onInput={(event) => setName(event.currentTarget.value)} />
        </label>
        <label class="field">
          <span class="field-label">{t("tsItemPrice")}</span>
          <input
            type="text"
            name="item-price"
            inputMode="decimal"
            maxLength={8}
            autocomplete="off"
            enterkeyhint="done"
            value={price}
            aria-invalid={price.trim() !== "" && read === null ? "true" : undefined}
            onInput={(event) => setPrice(event.currentTarget.value)}
            onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), keep(fresh && !full))}
          />
          {price.trim() !== "" && read === null && <span class="problem">{t("bsPriceBad")}</span>}
        </label>
        {!fresh && (
          <label class="choice choice-tick">
            <input type="checkbox" name="item-out" checked={out} onChange={(event) => setOut(event.currentTarget.checked)} />
            <span class="tick" aria-hidden="true">
              <IconCheck size={16} />
            </span>
            <span class="choice-what">
              <strong>{t("tsOut")}</strong>
              <span class="hint">{t("tsOutHint")}</span>
            </span>
          </label>
        )}
        {!fresh && (
          <button type="button" class="link-btn danger center" onClick={onDrop}>
            {t("tsDrop")}
          </button>
        )}
      </div>
    </Sheet>
  );
}

/** Codes to a page: two across, three down. */
const PER_PAGE = 6;
/** The codes themselves: every page in one PDF, or a page at a time as a picture; what one of them opens; and new ones, when somebody plays about with these. */
function Codes({ slug, page, plan, codes, onRenewed }: { slug: string; page: CodesSetup; plan: BookingPlan; codes: TableCodes; onRenewed: (saved: CodesSetup) => void }) {
  const tables = useMemo(() => tablesOf(plan), [plan]);
  const pages = Math.ceil(tables.length / PER_PAGE);
  const [at, setAt] = useState(0);
  // the page it's drawing, while it makes the PDF; then the file, to send on
  const [drawing, setDrawing] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [wrong, setWrong] = useState<Key | null>(null);
  const [renewing, setRenewing] = useState(false);
  const link = (one: (typeof tables)[number]) => `${location.origin}${BASE}/s/${slug}/${spotRef(codes.mark, one)}`;
  const printed = `${codes.mark}/${plan.kinds.map((kind) => `${kind.name}${kind.count}${kind.labels?.join()}`).join()}`;
  useEffect(() => setFile(null), [printed]);
  const draw = async (n: number, fine = false) =>
    (await import("./poster")).drawCodes(
      {
        name: page.name,
        logo: page.look.logo,
        accent: getComputedStyle(document.documentElement).getPropertyValue(BRAND_TOKENS[page.look.color] ?? BRAND_TOKENS.amber).trim(),
        dark: page.look.color === "ink",
        head: t(plan.live ? "tsCodeHead" : "tsCodeHeadPlain"),
        also: t(plan.live ? "tsCodeHeadEn" : "tsCodeHeadPlainEn"),
        tables: tables.slice(n * PER_PAGE, (n + 1) * PER_PAGE).map((one) => ({ no: labelOf(plan, one.kind, one.place), place: placeOf(plan, one.kind, one.place), what: plan.kinds.find((kind) => kind.id === one.kind)?.name ?? "", link: link(one) })),
      },
      fine,
    );
  async function print() {
    if (drawing !== null) return;
    if (file) return saveFile(file.name, file);
    setWrong(null);
    setDrawing(0);
    try {
      const [{ CODES_PAGE }, { pdfOf }] = await Promise.all([import("./poster"), import("../pdf")]);
      const drawn: Uint8Array<ArrayBuffer>[] = [];
      for (let n = 0; n < pages; n++) {
        setDrawing(n);
        drawn.push(new Uint8Array(await (await draw(n, true)).arrayBuffer()));
      }
      const made = new File([pdfOf(drawn, CODES_PAGE[0] * 2, CODES_PAGE[1] * 2)], `${page.name} ${t("tsTitle")}.pdf`, { type: "application/pdf" });
      setFile(made);
      saveFile(made.name, made);
    } catch (e) {
      console.error("tuan codes", e);
      setWrong("tsPdfFailed");
    }
    setDrawing(null);
  }
  const sendable = file !== null && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  return (
    <section class="panel" aria-labelledby="codes-print">
      <h2 class="panel-title" id="codes-print">
        {t("tsPrint")}
      </h2>
      <p class="hint">{t("tsPrintLead", { n: PER_PAGE })}</p>
      {!inWeChat() && (
        <div class="row">
          <button type="button" class="btn btn-primary grow" disabled={drawing !== null} aria-busy={drawing !== null} onClick={() => void print()}>
            {drawing !== null ? t("tsPdfBusy", { n: drawing + 1, of: pages }) : t(file ? "tsPdfAgain" : "tsPdf", { n: pages })}
          </button>
          {sendable && (
            <button type="button" class="btn btn-quiet" onClick={() => void navigator.share({ files: [file], title: file.name }).catch(() => undefined)}>
              {t("posterShare")}
            </button>
          )}
        </div>
      )}
      {wrong && (
        <p class="problem" role="alert">
          {t(wrong)}
        </p>
      )}
      {pages > 1 && (
        <div class="row" role="group" aria-label={t("tsPrint")}>
          {Array.from({ length: pages }, (_, n) => (
            <button type="button" key={n} class="tab" aria-pressed={n === at} onClick={() => setAt(n)}>
              {t("tsPage", { n: n + 1 })}
            </button>
          ))}
        </div>
      )}
      <PosterPicture key={`${at}/${printed}`} name={`${page.name} ${t("tsTitle")} ${at + 1}`} size={[1275, 1650]} quiet draw={() => draw(at)} />
      <a class="btn btn-quiet btn-block" href={link(tables[0]).slice(location.origin.length)}>
        {t("tsSee")}
      </a>
      <button type="button" class="link-btn center" onClick={() => setRenewing(true)}>
        {t("tsRenew")}
      </button>
      {renewing && <RenewSheet slug={slug} codes={codes} onClose={() => setRenewing(false)} onRenewed={(saved) => (setRenewing(false), onRenewed(saved))} />}
    </section>
  );
}

/** 换一套码: the ones on the tables stop working, so it asks first. */
function RenewSheet({ slug, codes, onClose, onRenewed }: { slug: string; codes: TableCodes; onClose: () => void; onRenewed: (saved: CodesSetup) => void }) {
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<Key | null>(null);
  async function renew() {
    setBusy(true);
    setWrong(null);
    try {
      // (what's on the list as it was saved: what's being changed on the page isn't, yet)
      onRenewed(await saveCodes(slug, { on: codes.on, menu: codes.menu, renew: true }));
    } catch (e) {
      setWrong(TROUBLES[e instanceof ApiFail ? e.code : "failed"] ?? "failed");
      setBusy(false);
    }
  }
  return (
    <Sheet
      title={t("tsRenewSure")}
      onClose={onClose}
      footer={
        <div class="row">
          <button type="button" class="btn btn-quiet" disabled={busy} onClick={onClose}>
            {t("tsRenewKeep")}
          </button>
          <button type="button" class="btn btn-danger grow" disabled={busy} aria-busy={busy} onClick={() => void renew()}>
            {t("tsRenewDo")}
          </button>
        </div>
      }
    >
      <p>{t("tsRenewLead")}</p>
      {wrong && (
        <p class="problem" role="alert">
          {t(wrong)}
        </p>
      )}
    </Sheet>
  );
}
