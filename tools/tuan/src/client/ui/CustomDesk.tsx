// 定制 on the shop's side (T83): what it's been asked for (/tuan/my/s/<shop>/customs), and one of them
// (/tuan/my/s/<shop>/customs/<code>). The list says what's the shop's to do: a price to name, then what's to be
// made, by the day it's for, each with its next step as its one button; what waits for the customer's yes comes
// after. One of them is what they'd like, their pictures large, and the shop's answer under the thumb: a price
// with a deposit and a line, or that it can't; then being made, ready, handed over. The two of them write to
// each other on the same page. An example shop's list is made up, and all of it can be tried: nothing is sent.
import "../i18n-custom";
import "../i18n-make";
import { useEffect, useRef, useState } from "preact/hooks";
import type { CustomsPage, ShopCustom, ShopCustomPage } from "../../api";
import { BASE } from "../../base";
import { CUSTOM_AHEAD_MAX, CUSTOM_PRICE_MAX, customBack, customFrom, customGot, customOver, customOwed, daysTo, deskPart, moveCustom, QUOTE_DAYS, QUOTE_LEAST, quoteOver, sampleCustoms, type CustomDay, type CustomMove, type CustomNote, type CustomPlan, type SampleWords } from "../../engine/custom";
import type { CustomerNote } from "../../engine/customers";
import { can } from "../../engine/helpers";
import { plainDollars } from "../../engine/money";
import { dialled, phoneKey, phoneText } from "../../engine/phone";
import { dayWords } from "../../engine/slots";
import { vancouverDay } from "../../engine/time";
import { LISTED } from "../../engine/words";
import { ApiFail, photoUrl } from "../api";
import { getCustoms, getShopCustom, moveShopCustom, sendShopCustomPhoto, writeShopCustom } from "../api-custom";
import { cents, centsText } from "../cents";
import { leave, useHalfway } from "../halfway";
import { getLang, slotDayWords, t, whenText, type Key } from "../i18n";
import { nowish } from "../now";
import { IconMade, STATUS_WORDS } from "./CustomCard";
import { Known, NoteForm, SaveNote } from "./CustomerNote";
import { MadeTrack, Talk, Wanted } from "./CustomTalk";
import { Calendar } from "./Calendar";
import { CopyButton, IconCheck, IconDown, IconNext, IconPin, IconPlus, Lines, money, Sheet, Skeleton, Toast, useLang, useTitle } from "./common";
import { StubDay } from "./Ticket";
import { ding } from "./ding";
import { tick as felt } from "./haptic";
import { BackLink, onReturn, TroublePanel, useMerchant } from "./My";
import { PrivatePicture } from "./PrivatePicture";
import { ToBring } from "./ToBring";
import { WriteSheet } from "./CustomWrite";

/** 示例店: what's been done here, on this phone, until the page is loaded again; and what's been written; and the ones written down (记一单). */
const played = new Map<string, { one: ShopCustom; notes: CustomNote[] }>();
const written: { one: ShopCustom; notes: CustomNote[] }[] = [];

/** The example shop's made-up ones, in the reader's language. */
function samplesOf(page: { plan: CustomPlan | null; slug: string; now: number }): { one: ShopCustom; notes: CustomNote[] }[] {
  if (!page.plan) return [];
  const said: SampleWords[] = [
    { name: t("csSampleName1"), words: t("csSampleWords1"), note: t("csSampleNote1") },
    { name: t("csSampleName2"), words: t("csSampleWords2") },
    { name: t("csSampleName3"), words: t("csSampleWords3") },
    { name: t("csSampleName4"), words: t("csSampleWords4"), note: t("csSampleNote4") },
    { name: t("csSampleName5"), words: t("csSampleWords5") },
    { name: t("csSampleName6"), words: t("csSampleWords6") },
  ];
  const made = sampleCustoms(page.plan, page.slug, page.now, said).map(({ one, notes }) => ({ one: { ...one, fresh: one.status === "new" }, notes }));
  return [...made, ...written.filter(({ one }) => one.shopId === page.slug)].map((each) => played.get(each.one.code) ?? each);
}
const LOOK_AGAIN = 20_000;

/** The one thing it needs next, as its card's button says it. */
type Next = "price" | "making" | "ready" | "done" | null;
const nextOf = (one: ShopCustom): Next => (one.status === "new" ? "price" : one.status === "agreed" ? "making" : one.status === "making" ? "ready" : one.status === "ready" ? "done" : null);
const NEXT_WORDS: Record<Exclude<Next, null>, Key> = { price: "csToQuote", making: "csStart", ready: "csReady", done: "csHand" };
const DONE_WORDS: Partial<Record<CustomMove["do"], Key>> = { quote: "csSent", decline: "csDeclined", agree: "csAgreed", making: "csStarted", ready: "csReadySaid", done: "csHanded", back: "csBacked", cancel: "csCancelled" };

const imageOf = (code: string) => (id: string, small: boolean, alt: string) => <PrivatePicture path={`/customs/${code}/photos/${id}`} small={small} alt={alt} />;
/** "今天", "明天", "周三 12月30日" */
function dayName(day: string, now: number): string {
  const { top, date } = slotDayWords(day, vancouverDay(now));
  return daysTo(day, now) === 0 || daysTo(day, now) === 1 ? top : `${top} ${date}`;
}
const whoIs = (one: ShopCustom): string => one.name || (one.phone ? `···· ${one.phone.slice(-4)}` : t("csSome"));

// ---------- the list ----------

/** The list as it's worked: read, kept up to date, each one's next step, and one written down. */
function useCustoms(slug: string) {
  const { page, setPage, trouble, load } = useMerchant(`/my/shops/${slug}/customs`, () => getCustoms(slug));
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => onReturn(() => void load()), [load]);
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && void load(), LOOK_AGAIN);
    return () => clearInterval(timer);
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  const [, drawAgain] = useState(0);
  // 记一单 (T84): the sheet, and the one just written down (ringed, and brought into sight)
  const [writing, setWriting] = useState(false);
  const [newest, setNewest] = useState<string | null>(null);
  useEffect(() => {
    if (newest) document.getElementById(`custom-${newest}`)?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [newest]);
  // somebody asks, or answers, while it's open (T108): rung, said, and brought into sight, as the board does with a booking
  const heard = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!page || page.demo) return;
    const was = heard.current;
    const fresh = page.customs.filter((one) => one.fresh);
    heard.current = new Set(fresh.map((one) => one.code));
    const came = was ? fresh.filter((one) => !was.has(one.code)) : [];
    if (!came.length) return;
    ding(came.length);
    setNewest(came[0].code);
    setToast(t(came[0].status === "new" ? "csCameNew" : "csCameBack", { name: whoIs(came[0]) }));
  }, [page]);
  function wrote(one: ShopCustom, lost: number) {
    if (page?.demo) written.push({ one: { ...one, code: `S-W${written.length + 1}` }, notes: [] });
    else setPage((was) => was && { ...was, customs: [one, ...was.customs.filter((each) => each.code !== one.code)] });
    setWriting(false);
    setNewest(page?.demo ? written[written.length - 1].one.code : one.code);
    setToast(lost ? t("cwLost", { n: lost }) : t("cwSaved"));
  }

  async function move(one: ShopCustom, what: CustomMove) {
    felt();
    setBusy(one.code);
    try {
      let next: ShopCustom;
      if (page?.demo) {
        const change = moveCustom(one, what, "shop", nowish());
        if (typeof change === "string") throw new ApiFail(change);
        next = { ...one, ...change, fresh: false };
        played.set(one.code, { one: next, notes: played.get(one.code)?.notes ?? samplesOf({ plan: page.plan, slug, now: page.now }).find((each) => each.one.code === one.code)?.notes ?? [] });
        drawAgain((n) => n + 1);
      } else next = (await moveShopCustom(one.code, what)).custom;
      if (what.do === "quote") leave(`quote.${one.code}`, null);
      setPage((was) => was && { ...was, customs: was.customs.map((each) => (each.code === one.code ? next : each)) });
      const said = DONE_WORDS[what.do];
      if (said) setToast(t(said));
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setToast(t(why === "network" ? "netDown" : why === "busy" || why === "state" ? "csBusy" : "failed"));
      if (why !== "network") void load();
    }
    setBusy(null);
  }

  return { page, trouble, load, busy, newest, toast, writing, setWriting, move, wrote };
}

/** A page of its own, where a mail, a notification or 店铺 leads. */
export function Customs({ slug }: { slug: string }) {
  useLang();
  useTitle(t("csTitle"));
  const desk = useCustoms(slug);
  const { page, trouble } = desk;
  return (
    <div class="page page-grouped page-cards" data-waiting={page || trouble ? undefined : ""}>
      <header class="bar">
        <BackLink or={`${BASE}/my`} />
        {page?.plan && can(page.rights, "page") && (
          <a class="link-btn" href={`${BASE}/my/s/${slug}/custom`}>
            {t("csSet")}
          </a>
        )}
      </header>
      <Desk slug={slug} desk={desk} />
    </div>
  );
}
/** …and the same list among the orders (订单, MyOrders.tsx, T108), whose page has the title and the places. */
export const CustomsIn = ({ slug }: { slug: string }) => <Desk slug={slug} desk={useCustoms(slug)} within />;

function Desk({ slug, desk: { page, trouble, load, busy, newest, toast, writing, setWriting, move, wrote }, within = false }: { slug: string; desk: ReturnType<typeof useCustoms>; within?: boolean }) {
  return (
    <>
      {trouble ? <TroublePanel trouble={trouble} onRetry={load} /> : !page ? <Skeleton /> : <List slug={slug} page={page} within={within} busy={busy} newest={newest} onMove={move} onWrite={() => setWriting(true)} />}
      {writing && page?.plan && <WriteSheet slug={slug} plan={page.plan} now={page.now} example={page.demo} onClose={() => setWriting(false)} onWritten={wrote} />}
      <Toast text={toast} />
    </>
  );
}

function List({ slug, page, within, busy, newest, onMove, onWrite }: { slug: string; page: CustomsPage; within: boolean; busy: string | null; newest: string | null; onMove: (one: ShopCustom, what: CustomMove) => Promise<void>; onWrite: () => void }) {
  const { plan, now } = page;
  const link = `${location.origin}${BASE}/s/${slug}/custom`;
  if (!plan)
    return (
      <div class="empty">
        <span class="made-empty" aria-hidden="true">
          <IconMade size={40} />
        </span>
        <h1 class="panel-title">{t("csNotYet")}</h1>
        <p>{t("csNotYetLine")}</p>
        {can(page.rights, "page") && (
          <a class="btn btn-primary" href={`${BASE}/my/s/${slug}/custom`}>
            {t("csSetUp")}
          </a>
        )}
      </div>
    );
  const customs = [...page.customs, ...(page.demo ? samplesOf({ plan, slug, now }).map(({ one }) => one) : [])].map((one) => played.get(one.code)?.one ?? one);
  const part = (which: ReturnType<typeof deskPart>) => customs.filter((one) => deskPart(one) === which);
  const answer = part("answer").sort((a, b) => a.createdAt - b.createdAt);
  const make = part("make").sort((a, b) => a.day.localeCompare(b.day) || a.createdAt - b.createdAt);
  const wait = part("wait").sort((a, b) => a.day.localeCompare(b.day));
  // (called off with money of theirs still here, T205: not over yet)
  const back = part("over").filter((one) => customBack(one) > 0).sort((a, b) => a.updatedAt - b.updatedAt);
  const over = part("over").filter((one) => !back.includes(one)).sort((a, b) => b.updatedAt - a.updatedAt);
  const today = vancouverDay(now);
  const days = [...new Set(make.map((one) => (one.day < today ? "" : one.day)))];
  const card = (one: ShopCustom, dated = false) => <Card key={one.code} slug={slug} one={one} now={now} dated={dated} came={one.fresh || one.code === newest} busy={busy !== null} onMove={(what) => void onMove(one, what)} />;
  // (a line over the list: an example's, or that it isn't taking any now)
  const noted = page.demo || !plan.on;
  return (
    <div class={within ? "made-in" : "made-list"} data-noted={noted ? "" : undefined}>
      <section class={within ? "made-acts" : "wb-title"}>
        {!within && <h1>{t("csTitle")}</h1>}
        {within && page.demo && <p class="hint">{t("csSample")}</p>}
        {within && !plan.on && <p class="made-newday">{t("csOff")}</p>}
        <button type="button" class="btn btn-quiet btn-sm" onClick={onWrite}>
          <IconPlus size={18} />
          {t("cwGo")}
        </button>
        {!within && page.demo && <p class="hint made-sample">{t("csSample")}</p>}
        {!within && !plan.on && <p class="made-newday">{t("csOff")}</p>}
      </section>
      {/* (送货路线, T118: what's to be brought goes on a round, with the goods') */}
      {page.bring && <ToBring slug={slug} n={page.bring.n} runs={page.bring.runs} looking={false} />}
      {answer.length > 0 && (
        <section class="wb-group" data-part="here">
          <h2 class="wb-part-title">
            {t("csAnswer")} <span class="wb-part-n">{answer.length}</span>
          </h2>
          <ul>{answer.map((one) => card(one))}</ul>
        </section>
      )}
      {days.map((day) => {
        const its = make.filter((one) => (one.day < today ? "" : one.day) === day);
        const { top, date } = day ? slotDayWords(day, today) : { top: t("csMakeLate"), date: "" };
        return (
          <section key={day} class="wb-group" data-part={day ? undefined : "issue"}>
            <h2 class="wb-part-title">
              {day ? `${top} · ${date}` : top} <span class="wb-part-n">{its.length}</span>
            </h2>
            <ul>{its.map((one) => card(one, day !== ""))}</ul>
          </section>
        );
      })}
      {back.length > 0 && (
        <section class="wb-group">
          <h2 class="wb-part-title">
            {t("wbPartOwes")} <span class="wb-part-n">{back.length}</span>
          </h2>
          <ul>{back.map((one) => card(one))}</ul>
        </section>
      )}
      {wait.length > 0 && (
        <section class="wb-group">
          <h2 class="wb-part-title">
            {t("csWait")} <span class="wb-part-n">{wait.length}</span>
          </h2>
          <ul>{wait.map((one) => card(one))}</ul>
        </section>
      )}
      {!answer.length && !make.length && !wait.length && !back.length && (
        <div class="wb-done">
          {over.length > 0 ? (
            <>
              <span class="wb-done-tick" aria-hidden="true">
                <IconCheck size={40} />
              </span>
              <h2>{t("csClear")}</h2>
            </>
          ) : (
            <>
              <span class="made-empty" aria-hidden="true">
                <IconMade size={40} />
              </span>
              <h2>{t("csNone")}</h2>
            </>
          )}
          {plan.on && (
            <>
              <p class="hint">{t("csNoneLine")}</p>
              <CopyButton text={link} label={t("csLink")} />
            </>
          )}
        </div>
      )}
      {over.length > 0 && (
        <details class="board-rest made-over">
          <summary>
            {t("csOver")} · {over.length}
            <IconDown />
          </summary>
          <ul>{over.map((one) => card(one))}</ul>
        </details>
      )}
    </div>
  );
}

/** What it should look like, small: their first picture, else the shop's own they pointed at, else a drawing. */
function Face({ one }: { one: ShopCustom }) {
  return (
    <span class="made-face" aria-hidden="true">
      {one.photos.length ? imageOf(one.code)(one.photos[0], true, "") : one.like.length ? <img src={photoUrl(one.like[0], true)} alt="" decoding="async" /> : <IconMade size={24} />}
      {one.photos.length > 1 && <span class="made-face-n">{one.photos.length}</span>}
    </span>
  );
}

/** One in the list: whose it is, what they'd like in a line, the day (unless it's under it: `dated`), where it stands; and its next step. */
function Card({ slug, one, now, dated, came, busy, onMove }: { slug: string; one: ShopCustom; now: number; dated: boolean; came: boolean; busy: boolean; onMove: (what: CustomMove) => void }) {
  const next = nextOf(one);
  const href = `${BASE}/my/s/${slug}/customs/${one.code}`;
  const said = [...one.answers.flatMap((answer) => (answer.own ? [answer.value] : answer.value.split(LISTED))), one.words.split("\n")[0]].filter(Boolean).join(" · ");
  const owed = customOwed(one);
  return (
    <li id={`custom-${one.code}`} class="wb-order" data-came={came ? "" : undefined}>
      <div class="wb-order-in">
        <div class="wb-order-card" data-gone={one.status === "cancelled" || one.status === "declined" ? "" : undefined}>
          <a class="wb-order-main made-row" href={href}>
            <Face one={one} />
            <span class="made-row-what">
              <span class="wb-order-top">
                <strong class="wb-order-who">{whoIs(one)}</strong>
                {one.quote && <span class="wb-order-due">{money(one.quote.price)}</span>}
              </span>
              <span class="made-row-kind">{one.what}</span>
              {said && <span class="wb-order-goods made-row-said">{said}</span>}
            </span>
          </a>
          <div class="wb-order-foot">
            <span class="wb-order-states">
              {!dated && <span class="chip">{dayName(one.day, now)}</span>}
              {one.fresh && one.status !== "new" && <span class="chip chip-new">{t("csFresh")}</span>}
              {(one.status === "agreed" || one.status === "making" || one.status === "ready") && one.quote && (
                <span class={owed === 0 ? "chip chip-good" : "chip"}>{owed === 0 ? t("statPaid") : customGot(one) > 0 ? t("csOwed", { m: plainDollars(owed) }) : t("wbUnpaid")}</span>
              )}
              {customBack(one) > 0 && <span class="chip chip-bad">{t("soOwesChip", { m: plainDollars(customBack(one)) })}</span>}
              {customOver(one.status) && <span class={one.status === "done" ? "chip chip-good" : "chip chip-bad"}>{t(STATUS_WORDS[one.status])}</span>}
              {one.status === "quoted" && one.unseen && <span class="chip">{t("csUnseen")}</span>}
            </span>
            {next === "price" || (next === "done" && owed > 0) ? (
              <a class={next === "price" ? "btn btn-primary btn-sm wb-order-act" : "btn btn-quiet btn-sm wb-order-act"} href={next === "price" ? `${href}?quote=1` : href}>
                {t(NEXT_WORDS[next])}
                <IconNext size={16} />
              </a>
            ) : (
              next && (
                <button type="button" class="btn btn-primary btn-sm wb-order-act" disabled={busy} aria-label={t("wbActOf", { act: t(NEXT_WORDS[next]), name: whoIs(one) })} onClick={() => onMove({ do: next })}>
                  {t(NEXT_WORDS[next])}
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

// ---------- one of them ----------

type Asking = "quote" | "decline" | "cancel" | "note" | null;

export function CustomOne({ slug, code, query }: { slug: string; code: string; query: URLSearchParams }) {
  useLang();
  const sample = code.startsWith("S-");
  // (a made-up one is made here, from the example shop's list)
  const real = useMerchant(sample ? null : `/my/customs/${code}`, () => getShopCustom(code));
  const list = useMerchant(sample ? `/my/shops/${slug}/customs` : null, () => getCustoms(slug));
  const { load } = sample ? list : real;
  const trouble = sample ? list.trouble : real.trouble;
  const [, drawAgain] = useState(0);
  let page: ShopCustomPage | null = real.page;
  if (sample && list.page) {
    const { plan, name, look, demo, rights, now } = list.page;
    const found = samplesOf({ plan, slug, now }).find(({ one }) => one.code === code);
    page = found ? { custom: found.one, notes: found.notes, shop: { slug, name, look, demo }, plan, thatDay: 0, rights, now } : null;
  } else if (page && played.has(code)) page = { ...page, custom: played.get(code)!.one, notes: played.get(code)!.notes };
  const demo = !!page?.shop.demo;
  useTitle(page ? `${whoIs(page.custom)} · ${page.custom.what}` : t("csTitle"));

  const [asking, setAsking] = useState<Asking>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  // (from the list's 报价: the sheet to name a price is opened with the page, once)
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !page) return;
    opened.current = true;
    if (query.has("quote")) {
      history.replaceState(history.state, "", location.pathname);
      if (page.custom.status === "new") setAsking("quote");
    }
  }, [page]);
  useEffect(() => onReturn(() => void load()), [load]);
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && void load(), LOOK_AGAIN);
    return () => clearInterval(timer);
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const play = (one: ShopCustom, notes: CustomNote[]) => {
    played.set(code, { one, notes });
    drawAgain((n) => n + 1);
  };
  async function move(...moves: CustomMove[]) {
    if (!page) return;
    felt();
    setBusy(true);
    try {
      let { custom } = page;
      for (const what of moves) {
        if (demo) {
          const change = moveCustom(custom, what, "shop", nowish());
          if (typeof change === "string") throw new ApiFail(change);
          custom = { ...custom, ...change, fresh: false };
          play(custom, page.notes);
        } else {
          const got = await moveShopCustom(code, what);
          custom = got.custom;
          real.setPage(got);
        }
      }
      if (moves[0].do === "quote") leave(`quote.${code}`, null);
      const said = DONE_WORDS[moves[moves.length - 1].do];
      if (said) setToast(t(said));
      setAsking(null);
      if (["quote", "ready"].includes(moves[moves.length - 1].do)) scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setToast(t(why === "network" ? "netDown" : why === "busy" || why === "state" || why === "price" ? "csBusy" : "failed"));
      if (why !== "network") void load();
    }
    setBusy(false);
  }

  return (
    <div class="page page-grouped page-with-dock" data-waiting={page || trouble ? undefined : ""}>
      <header class="bar">
        <BackLink or={`${BASE}/my/s/${slug}/customs`} word="csTitle" />
        <span class="code">{sample ? "" : code}</span>
      </header>
      {trouble ? (
        <TroublePanel trouble={trouble} onRetry={load} />
      ) : !page ? (
        sample && list.page ? <TroublePanel trouble="notfound" onRetry={load} /> : <Skeleton />
      ) : (
        <One
          slug={slug}
          page={page}
          sample={sample}
          busy={busy}
          asking={asking}
          onAsk={setAsking}
          onMove={move}
          say={setToast}
          onNote={async (note) => {
            if (demo) play(page!.custom, [...page!.notes, { id: `me${page!.notes.length}`, byShop: true, words: note.words, photos: [], at: nowish() }]);
            else real.setPage(await writeShopCustom(code, note));
          }}
          onAbout={(about) => {
            real.setPage((had) => had && { ...had, about });
            setAsking(null);
            setToast(t("custSaved"));
          }}
        />
      )}
      <Toast text={toast} />
    </div>
  );
}

function stageOf(one: ShopCustom, now: number): { title: Key; line: string } {
  const left = daysTo(one.day, now);
  const due = left > 0 ? t("csDue", { n: left }) : left === 0 ? t("csDueToday") : t("csDuePast", { n: -left });
  switch (one.status) {
    case "new":
      return { title: "csStageNew", line: t("csCame", { when: whenText(one.createdAt) }) };
    case "quoted":
      return { title: "csStageQuoted", line: one.quote ? (quoteOver(one, now) ? t("ctOver") : t("csQuotedLine", { m: money(one.quote.price), day: dayWords(one.quote.until, getLang()) })) : "" };
    case "agreed":
      return { title: "csStageAgreed", line: due };
    case "making":
      return { title: "csStageMaking", line: due };
    case "ready":
      return { title: "csStageReady", line: due };
    case "done":
      return { title: "csStageDone", line: "" };
    case "declined":
      return { title: "csStageDeclined", line: one.why };
    case "cancelled":
      return { title: one.byShop ? "csStageByYou" : "csStageGone", line: one.why };
  }
}

function One({ slug, page, sample, busy, asking, onAsk, onMove, onNote, onAbout, say }: {
  slug: string;
  page: ShopCustomPage;
  sample: boolean;
  busy: boolean;
  asking: Asking;
  onAsk: (what: Asking) => void;
  onMove: (...moves: CustomMove[]) => Promise<void>;
  onNote: (note: { words: string; photos: string[] }) => Promise<void>;
  /** 顾客备注和标签 (T101): the shop's word about whoever asked, as it is now */
  onAbout: (about: CustomerNote) => void;
  say: (text: string) => void;
}) {
  const { custom: one, notes, shop, plan, now } = page;
  const { quote, status } = one;
  const [noting, setNoting] = useState(false);
  const lang = getLang();
  const { title, line } = stageOf(one, now);
  const image = imageOf(one.code);
  const over = customOver(status);
  const going = status === "agreed" || status === "making" || status === "ready";
  const owed = customOwed(one);
  const [got, back] = [customGot(one), customBack(one)];
  const link = `${location.origin}${BASE}/c/${one.code}`;
  const tell = status === "quoted" && quote ? t("csSayQuoted", { shop: shop.name, what: one.what, m: money(quote.price), link }) : status === "ready" ? t("csSayReady", { shop: shop.name, what: one.what, link }) : "";
  // (a number only those who may see customers see whole)
  const phone = /^\d{10,}$/.test(one.phone) ? one.phone : "";
  return (
    <>
      <section class="hero receipt-head">
        <div class="stage" data-state={status === "declined" || status === "cancelled" ? "gone" : over ? "done" : undefined} aria-live="polite">
          <h1 class="stage-title" key={title}>
            {t(title)}
          </h1>
          {line && <Lines class="stage-line" text={line} />}
        </div>
        <MadeTrack status={status} />
      </section>

      {tell && !sample && (phone || !page.shop.demo) && (
        <section class="panel made-tell">
          <p>{t(status === "ready" ? "csTellReady" : "csTellQuoted")}</p>
          <div class="book-acts">
            {phone && (
              <a class="btn btn-quiet" href={`sms:${phone.length === 10 ? `+1${phone}` : `+${phone}`}?&body=${encodeURIComponent(tell)}`}>
                {t("csText")}
              </a>
            )}
            <CopyButton text={tell} label={t("csCopySay")} />
          </div>
        </section>
      )}

      <section class="panel made-big" aria-labelledby="made-wanted">
        <h2 class="panel-title" id="made-wanted">
          {t("csWanted")}
        </h2>
        <div class="made-head">
          <StubDay day={one.day} now={now} />
          <span class="made-head-what">
            <strong>{one.what}</strong>
            <span class="hint">{t(one.how)}</span>
            {page.thatDay > 0 && !over && <span class="hint">{t("csThatDay", { n: page.thatDay })}</span>}
          </span>
        </div>
        {one.day !== one.askedDay && <p class="hint">{t("csAsked", { day: dayWords(one.askedDay, lang), day2: dayWords(one.day, lang) })}</p>}
        {one.hidden && <p class="hint">{t("csHidden")}</p>}
        <Wanted one={one} image={image} name={whoIs(one)} />
        {one.how === "delivery" && one.address && (
          <p class="book-address">
            <IconPin size={18} />
            <Lines text={one.address} />
          </p>
        )}
      </section>

      {going && quote && (
        <section class="panel" aria-labelledby="made-money">
          <div class="row-between">
            <h2 class="panel-title" id="made-money">
              {t("csMoney")}
            </h2>
            <strong>{money(quote.price)}</strong>
          </div>
          <div class="made-ticks">
            {quote.deposit > 0 && quote.deposit < quote.price && (
              <Tick on={one.depositAt !== null || one.paidAt !== null} disabled={busy || one.paidAt !== null} label={t("csDepositIn", { m: money(quote.deposit) })} onChange={(on) => void onMove({ do: "deposit", on })} />
            )}
            <Tick on={one.paidAt !== null} disabled={busy} label={t("csPaidIn", { m: money(quote.price) })} onChange={(on) => void onMove({ do: "paid", on })} />
          </div>
          {back > 0 ? <Back key={status} said={t("csTooMuch", { m: money(got), d: money(back) })} busy={busy} onMove={onMove} /> : owed > 0 && <p class="hint">{[got > 0 && one.got != null && t("csHad", { m: money(got) }), t("csOwed", { m: money(owed) })].filter(Boolean).join(" · ")}</p>}
        </section>
      )}
      {/* (priced again after something was paid for it; or called off with that still here: T205) */}
      {!going && got > 0 && status !== "done" && (
        <section class="panel" aria-labelledby="made-money">
          <h2 class="panel-title" id="made-money">
            {t("csMoney")}
          </h2>
          {back > 0 ? <Back key={status} said={t("csGive", { m: money(back) })} keep busy={busy} onMove={onMove} /> : <p class="hint">{t(one.backAt ? "csGave" : "csHad", { m: money(got) })}</p>}
        </section>
      )}

      <section class="panel" aria-labelledby="made-talk">
        <h2 class="panel-title" id="made-talk">
          {t("talkTitle")}
        </h2>
        <Talk
          code={one.code}
          notes={notes}
          mine="shop"
          theirs={one.name || t("csThey")}
          empty={t("csTalkNone")}
          image={image}
          send={onNote}
          sendPhoto={(large, small) => (page.shop.demo ? Promise.resolve({ id: "" }) : sendShopCustomPhoto(one.code, large, small))}
        />
      </section>

      <section class="panel" aria-labelledby="made-who">
        <h2 class="panel-title" id="made-who">
          {t("csWho")}
        </h2>
        <div class="row-between">
          <p class="made-who">
            <strong>{whoIs(one)}</strong>
            {one.phone && <span class="hint">{phone ? phoneText(phone) : one.phone}</span>}
          </p>
          {phone && !page.shop.demo && (
            <a class="btn btn-quiet btn-sm" href={`tel:${dialled(phone)}`}>
              {t("csCall")}
            </a>
          )}
        </div>
        {page.about !== undefined && <Known note={page.about} onEdit={phone && !page.shop.demo ? () => onAsk("note") : undefined} />}
        {phone && !page.shop.demo && (
          <>
            <CopyButton text={link} label={t("csLinkOne")} />
            <p class="hint">{t("csLinkOneHint", { tail: phone.slice(-4) })}</p>
          </>
        )}
      </section>

      <div class="made-more">
        {(status === "making" || status === "ready" || status === "done") && (
          <button type="button" class="link-btn" disabled={busy} onClick={() => void onMove({ do: "back" })}>
            {t("csBack")}
          </button>
        )}
        {status === "agreed" && (
          <button type="button" class="link-btn" disabled={busy} onClick={() => onAsk("quote")}>
            {t("csRequote")}
          </button>
        )}
        {going && (
          <button type="button" class="link-btn danger" disabled={busy} onClick={() => onAsk("cancel")}>
            {t("csCancel")}
          </button>
        )}
      </div>

      {!over && (
        <div class="dock">
          {status === "new" && (
            <>
              <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => onAsk("decline")}>
                {t("csDecline")}
              </button>
              <button type="button" class="btn btn-primary grow" disabled={busy} onClick={() => onAsk("quote")}>
                {t("csName")}
              </button>
            </>
          )}
          {status === "quoted" && quote && (
            <>
              <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => onAsk("quote")}>
                {t("csRequote")}
              </button>
              <button type="button" class="btn btn-primary grow" disabled={busy} title={t("csAgreeHint")} onClick={() => void onMove({ do: "agree", price: quote.price })}>
                {t("csAgreeFor")}
              </button>
            </>
          )}
          {status === "agreed" && (
            <button type="button" class="btn btn-primary btn-block" disabled={busy} onClick={() => void onMove({ do: "making" })}>
              {t("csStart")}
            </button>
          )}
          {status === "making" && (
            <button type="button" class="btn btn-primary btn-block" disabled={busy} onClick={() => void onMove({ do: "ready" })}>
              {t("csReady")}
            </button>
          )}
          {status === "ready" &&
            (owed > 0 ? (
              <>
                <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => void onMove({ do: "done" })}>
                  {t("csHand")}
                </button>
                <button type="button" class="btn btn-primary grow" disabled={busy} onClick={() => void onMove({ do: "paid", on: true }, { do: "done" })}>
                  {t("csHandPaid", { m: plainDollars(owed) })}
                </button>
              </>
            ) : (
              <button type="button" class="btn btn-primary btn-block" disabled={busy} onClick={() => void onMove({ do: "done" })}>
                {t("csHand")}
              </button>
            ))}
        </div>
      )}

      {asking === "note" && (
        <Sheet title={whoIs(one)} onClose={() => onAsk(null)} footer={<SaveNote busy={noting} />}>
          <NoteForm slug={slug} number={phoneKey(phone)} note={page.about} line={`${phoneText(phone)} · ${one.what}`} onBusy={setNoting} onSaved={onAbout} />
        </Sheet>
      )}
      {asking === "quote" && <QuoteSheet one={one} plan={plan} now={now} busy={busy} onClose={() => onAsk(null)} onSend={(what) => void onMove(what)} />}
      {asking === "decline" && <WhySheet title="csDeclineTitle" body="csDeclineBody" go="csDecline" busy={busy} picks={["csWhyFull", "csWhyHard", "csWhyRest"]} onClose={() => onAsk(null)} onSend={(words) => void onMove({ do: "decline", words })} />}
      {asking === "cancel" && <WhySheet title="csCancelTitle" body="csCancelBody" go="csCancel" busy={busy} picks={[]} onClose={() => onAsk(null)} onSend={(words) => void onMove({ do: "cancel", words })} />}
    </>
  );
}

/** What's to go back to them, till it has: each asked twice, since they're told. `keep`: it may be the shop's to keep, where the two of them said so. */
function Back({ said, keep = false, busy, onMove }: { said: string; keep?: boolean; busy: boolean; onMove: (what: CustomMove) => void }) {
  const [sure, setSure] = useState<"gaveback" | "keep" | null>(null);
  const ask = (what: "gaveback" | "keep", word: Key, again: Key) => (
    <button type="button" class="link-btn" disabled={busy} data-sure={sure === what ? "" : undefined} onClick={() => (sure === what ? onMove({ do: what }) : setSure(what))}>
      {t(sure === what ? again : word)}
    </button>
  );
  return (
    <div class="wb-claimed wb-owes">
      <span>{said}</span>
      <span class="back-acts">
        {ask("gaveback", "csGaveBack", "csGaveSure")}
        {keep && ask("keep", "csKeep", "csKeepSure")}
      </span>
    </div>
  );
}

function Tick({ on, disabled, label, onChange }: { on: boolean; disabled: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <label class="choice choice-tick">
      <input type="checkbox" checked={on} disabled={disabled} onChange={(event) => onChange(event.currentTarget.checked)} />
      <span class="tick" aria-hidden="true">
        <IconCheck size={16} />
      </span>
      <span>{label}</span>
    </label>
  );
}

/** 报价: what it comes to (by the shop's own prices to start with), what's ahead, which day, how long it holds, and a line. */
function QuoteSheet({ one, plan, now, busy, onClose, onSend }: { one: ShopCustom; plan: CustomPlan | null; now: number; busy: boolean; onClose: () => void; onSend: (what: CustomMove) => void }) {
  const kind = plan?.kinds.find((each) => each.id === one.kind);
  const from = kind ? customFrom(kind, one.answers) : null;
  const [price, setPrice] = useState(() => (one.quote ? centsText(one.quote.price) : from ? centsText(from) : ""));
  const [percent, setPercent] = useState(() => (one.quote ? Math.round((one.quote.deposit / one.quote.price) * 100) : (plan?.deposit ?? 0)));
  const [day, setDay] = useState(one.day);
  const [picking, setPicking] = useState(false);
  const [holds, setHolds] = useState<number>(3);
  const [words, setWords] = useHalfway(`quote.${one.code}`, one.quote?.words ?? "");
  const [tried, setTried] = useState(false);
  const read = cents(price);
  const good = read !== null && read >= QUOTE_LEAST && read <= CUSTOM_PRICE_MAX ? read : null;
  const deposit = good === null ? 0 : Math.round((good * percent) / 100);
  const parts = kind && kind.from !== null ? [plainDollars(kind.from), ...one.answers.filter((answer) => answer.add > 0).map((answer) => `${answer.own ? answer.name : answer.value} ${plainDollars(answer.add)}`)] : [];
  const lang = getLang();
  // (any day from today on: the shop knows its own)
  const days: CustomDay[] = Array.from({ length: CUSTOM_AHEAD_MAX + 1 }, (_, at) => ({ day: new Date(Date.parse(`${vancouverDay(now)}T12:00:00Z`) + at * 86_400_000).toISOString().slice(0, 10), state: "open" }));
  return (
    <Sheet
      title={t(one.quote ? "csRequote" : "csName")}
      onClose={onClose}
      footer={
        <button
          type="button"
          class="btn btn-primary btn-block"
          disabled={busy}
          aria-busy={busy}
          onClick={() => {
            if (good === null) return setTried(true);
            onSend({ do: "quote", price: good, deposit, words: words.trim(), days: holds, ...(day === one.day ? {} : { day }) });
          }}
        >
          {good === null ? t("csSendBare") : t("csSend", { m: money(good) })}
        </button>
      }
    >
      <div class="stack">
        <label class="field">
          <span class="field-label">{t("csPrice")}</span>
          <input type="text" name="price" inputMode="decimal" maxLength={9} autocomplete="off" class="made-price" placeholder="$" value={price} data-autofocus={price ? undefined : ""} aria-invalid={tried && good === null ? "true" : undefined} onInput={(event) => setPrice(event.currentTarget.value)} />
          {tried && good === null && <span class="problem">{t("csPriceBad")}</span>}
          {parts.length > 0 && <span class="hint">{t("csPriceFrom", { sum: parts.join(" + ") })}</span>}
        </label>
        <fieldset class="made-ask">
          <legend class="field-label">{t("csDeposit")}</legend>
          <div class="made-picks">
            {[...new Set([0, 30, 50, 100, percent])].sort((a, b) => a - b).map((value) => (
              <button type="button" key={value} class="tab made-pick" aria-pressed={value === percent} onClick={() => (felt(), setPercent(value))}>
                {value === 0 ? t("csDepositNone") : value === 100 ? t("csDepositAll") : `${value}%`}
                {value > 0 && value < 100 && good !== null && <span class="made-add">{plainDollars(Math.round((good * value) / 100))}</span>}
              </button>
            ))}
          </div>
        </fieldset>
        <div class="field">
          <span class="field-label">{t("csDay")}</span>
          <div class="row-between">
            <strong>{day === one.askedDay ? t("csDaySame", { day: dayWords(day, lang) }) : dayWords(day, lang)}</strong>
            <button type="button" class="link-btn" aria-expanded={picking} onClick={() => setPicking(!picking)}>
              {t("csDayOther")}
            </button>
          </div>
          {picking && <Calendar days={days} day={day} label={t("csDay")} onPick={(picked) => (felt(), setDay(picked), setPicking(false))} />}
        </div>
        <fieldset class="made-ask">
          <legend class="field-label">{t("csHolds")}</legend>
          <div class="made-picks">
            {QUOTE_DAYS.map((value) => (
              <button type="button" key={value} class="tab made-pick" aria-pressed={value === holds} onClick={() => (felt(), setHolds(value))}>
                {t("csHoldDays", { n: value })}
              </button>
            ))}
          </div>
        </fieldset>
        <label class="field">
          <span class="field-label">{t("csWords")}</span>
          <textarea name="quote-words" rows={3} maxLength={500} placeholder={t("csWordsHint")} value={words} onInput={(event) => setWords(event.currentTarget.value)} />
        </label>
      </div>
    </Sheet>
  );
}

/** Turning one down, or calling one off: a line on why, one tap for the usual ones. */
function WhySheet({ title, body, go, picks, busy, onClose, onSend }: { title: Key; body: Key; go: Key; picks: Key[]; busy: boolean; onClose: () => void; onSend: (words: string) => void }) {
  const [words, setWords] = useState("");
  return (
    <Sheet
      title={t(title)}
      onClose={onClose}
      footer={
        <button type="button" class="btn btn-danger btn-block" disabled={busy} aria-busy={busy} onClick={() => onSend(words.trim())}>
          {t(go)}
        </button>
      }
    >
      <div class="stack">
        <p>{t(body)}</p>
        {picks.length > 0 && (
          <div class="made-picks">
            {picks.map((pick) => (
              <button type="button" key={pick} class="tab made-pick" aria-pressed={words === t(pick)} onClick={() => (felt(), setWords(t(pick)))}>
                {t(pick)}
              </button>
            ))}
          </div>
        )}
        <textarea name="why" rows={2} maxLength={200} aria-label={t(body)} value={words} onInput={(event) => setWords(event.currentTarget.value)} />
      </div>
    </Sheet>
  );
}
