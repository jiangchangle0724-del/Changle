// 送礼物 (T158): a gift by its link (/tuan/g/<gift>). Whoever it's for finds it wrapped: a tap and the bow comes undone, the lid
// flies off, what's in it comes up out of the box and the card after it; then they say when and how they'd like it, and it's
// theirs, on a ticket like any order's. Nothing here says what any of it cost. Its giver's phone, on the same address, has the
// link to send and sees how it stands. A script of its own with its words (i18n-present.ts), as few people open one.
import "../i18n-present";
import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { OrderPage, PresentPage, PresentTicket } from "../../api";
import { BASE } from "../../base";
import { TAIL_RE, phoneDigits } from "../../engine/phone";
import { mapUrl, whereTo } from "../../engine/place";
import { cardIn } from "../../engine/present";
import { POSTCODE_RE } from "../../engine/order";
import { vancouverDay } from "../../engine/time";
import type { How } from "../../engine/types";
import { ApiFail, booted, photoUrl, savedMe, saveMe } from "../api";
import { useLookAgain } from "../back";
import { came } from "../came";
import { halfway, leave } from "../halfway";
import { clockSpan, getLang, inWeChat, type Key, slotDayWords, t, whenText } from "../i18n";
import { getPresent, justWrapped, myPresents, noteUnwrapped, openPresent, presentOrdered, seeMyPresent, setPresentPush, takeBackPresent, takePresent, unwrapped } from "../presents";
import { brandStyle, CopyButton, Ghosts, IconCheck, IconCopy, IconNext, IconShare, initial, Lines, money, qtyText, Reach, Sheet, Toast, TopBar, Translated, useLang, useTitle } from "./common";
import { confetti } from "./confetti";
import { GiftBox } from "./GiftBox";
import { tick as felt } from "./haptic";
import { onIPhone } from "./install";
import { Nowhere } from "./NotFound";
import { PushChip, usePush } from "./push";
import { SlotPicker, StepTitle } from "./SlotPicker";
import { Ticket, TicketHead } from "./Ticket";

/** How long the box takes to open before what's under it comes (styles.css: gift-stage). */
const OPENING = 1100;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** While its giver waits, it's looked at again this often. */
const AGAIN = 20_000;

export function PresentView({ token }: { token: string }) {
  useLang();
  const [page, setPage] = useState<PresentPage | null>(() => {
    // (what came inside the page is what anybody with the link sees: its giver, and whoever took it, ask for theirs)
    const sent = getPresent.kept(token) ? null : booted<PresentPage>(`/presents/${token}`);
    return sent && !myPresents().some((one) => one.token === token) ? getPresent.seed(sent, token) : getPresent.kept(token);
  });
  const [trouble, setTrouble] = useState<"none" | Key | null>(null);
  const load = () =>
    getPresent(token).then(
      (got) => {
        setPage(got);
        setTrouble(null);
      },
      (e) => setTrouble(e instanceof ApiFail && e.code === "notfound" ? "none" : e instanceof ApiFail && e.code === "network" ? "netDown" : "failed"),
    );
  useEffect(() => void load(), [token]);
  useLookAgain(() => void load(), 5_000);
  useTitle(page ? (page.mine ? t("presentFor", { name: page.to }) : t("gfFrom", { name: page.from })) : t("presentToggle"));
  if (trouble === "none") return <Nowhere title={t("gfNone")} line={t("gfNoneLine")} />;
  if (!page)
    return (
      <div class="page page-grouped page-room page-mid" data-waiting={trouble ? undefined : ""}>
        <TopBar />
        {trouble ? (
          <div class="empty">
            <p>{t(trouble)}</p>
            <button type="button" class="btn btn-quiet" onClick={() => void load()}>
              {t("retry")}
            </button>
          </div>
        ) : (
          <Ghosts kind="list" />
        )}
      </div>
    );
  if (page.mine) return <Giver page={page} onPage={setPage} onAgain={load} />;
  if (page.ticket) return <Yours page={page} ticket={page.ticket} />;
  if (page.state === "wrapped") return <Unwrap page={page} onPage={setPage} onAgain={load} />;
  return <Over page={page} onPage={setPage} />;
}

/** The page a gift is on, in its paper's color. */
function Room({ page, children, dock = false }: { page: PresentPage; children: ComponentChildren; dock?: boolean }) {
  return (
    <div class={dock ? "page page-with-dock page-room page-mid gift-page" : "page page-room page-mid gift-page"} style={brandStyle(page.wrap)}>
      <TopBar />
      {children}
      <Translated of={[page.shop.name, ...page.goods.map((good) => good.name)]} />
    </div>
  );
}

/** The box, and what's in it: wrapped, a button to unwrap it; `open`, what comes up out of it. */
function Stage({ page, open, onOpen }: { page: PresentPage; open: boolean; onOpen?: () => void }) {
  const goods = page.goods.slice(0, 3);
  return (
    <div class="gift-stage" data-open={open ? "" : undefined}>
      <span class="gift-glow" aria-hidden="true" />
      {/* (the same one all along: it's what opens) */}
      {onOpen ? (
        <button type="button" class="gift-tap" aria-label={t("gfTap")} aria-hidden={open ? "true" : undefined} disabled={open} onClick={onOpen}>
          <GiftBox wrap={page.wrap} open={open} />
        </button>
      ) : (
        <span class="gift-tap" aria-hidden="true">
          <GiftBox wrap={page.wrap} open={open} />
        </span>
      )}
      <div class="gift-goods" aria-hidden="true">
        {goods.map((good, n) => (
          <span key={n} class="gift-good" style={{ "--at": n - (goods.length - 1) / 2, "--n": n }}>
            {good.photo ? <img src={photoUrl(good.photo, "m")} alt="" decoding="async" /> : initial(good.name)}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The card, in its giver's words (one of the usual ones in its reader's language). */
function Card({ page }: { page: PresentPage }) {
  const words = cardIn(page.words, getLang());
  return (
    <div class="gift-note">
      <span class="gift-note-to">{t("gfNoteTo", { name: page.to })}</span>
      {words && <Lines text={words} class="gift-note-words" />}
      <span class="gift-note-from">{page.from}</span>
    </div>
  );
}

/** What's in it, and whose it is: no prices. */
function Inside({ page }: { page: PresentPage }) {
  return (
    <section class="panel" aria-labelledby="gift-inside">
      <h2 class="panel-title" id="gift-inside">
        {t("gfInside")}
      </h2>
      <ul class="gift-list">
        {page.goods.map((good, n) => (
          <li key={n}>
            {good.photo ? <img class="sum-pic" src={photoUrl(good.photo, true)} alt="" width={56} height={56} decoding="async" /> : <span class="sum-pic sum-pic-none" aria-hidden="true">{initial(good.name)}</span>}
            <span>
              <strong>{good.name}</strong>
              <span class="hint">× {qtyText(good.unit, good.qty)}</span>
            </span>
          </li>
        ))}
      </ul>
      <a class="gift-shop" href={`${BASE}/s/${page.shop.slug}`} style={brandStyle(page.shop.color)}>
        <TicketHead name={page.shop.name} logo={page.shop.logo} end={<IconNext />} />
      </a>
    </section>
  );
}

// ---------- for whoever it's for ----------

function Unwrap({ page, onPage, onAgain, peek }: { page: PresentPage; onPage: (page: PresentPage) => void; onAgain: () => Promise<void>; /** its giver looks at it as they'd see it: leaving that */ peek?: () => void }) {
  const had = useMemo(() => !peek && unwrapped(page.token), []);
  const [open, setOpen] = useState(had);
  const [out, setOut] = useState(had);
  const top = useRef<HTMLHeadingElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const undo = () => {
    if (open) return;
    felt();
    setOpen(true);
    if (!peek) {
      noteUnwrapped(page.token);
      void openPresent(page.token);
    }
    const wait = still() ? 0 : OPENING;
    if (wait) setTimeout(() => confetti(stage.current?.querySelector(".gift-box") ?? null), 260);
    setTimeout(() => {
      setOut(true);
      top.current?.focus({ preventScroll: true });
    }, wait);
  };
  return (
    <Room page={page} dock={out && !peek && !!page.take}>
      {peek && (
        <p class="demo-note gift-peek" role="note">
          {t("gfPeekOver")}
          <button type="button" class="link-btn" onClick={peek}>
            {t("gfPeekBack")}
          </button>
        </p>
      )}
      <h1 class="gift-title" ref={top} tabIndex={-1}>
        {t("gfFrom", { name: page.from })}
      </h1>
      <div ref={stage}>
        <Stage page={page} open={open} onOpen={undo} />
      </div>
      {!open && <p class="gift-hint">{t("gfTap")}</p>}
      {out && (
        <div class="gift-rest" data-still={had ? "" : undefined}>
          <Card page={page} />
          {!peek && !page.take && (
            <p class="demo-note gift-peek" role="status">
              {t(page.trouble === "closed" ? "gfShut" : "gfOut", { name: page.from })}
            </p>
          )}
          <Inside page={page} />
          {!peek && page.take && <Take page={page} take={page.take} onPage={onPage} onAgain={onAgain} />}
        </div>
      )}
    </Room>
  );
}

type Way = How | "post";
type Problems = Partial<Record<"where" | "address" | "slot" | "name" | "phone" | "form", Key>>;

/** When, how, and how the shop reaches them. */
function Take({ page, take, onPage, onAgain }: { page: PresentPage; take: NonNullable<PresentPage["take"]>; onPage: (page: PresentPage) => void; onAgain: () => Promise<void> }) {
  const me = useMemo(savedMe, []);
  const rulesOf = (way: Way) => take.rules.filter((rule) => (rule.kind === "post") === (way === "post"));
  const ways: Way[] = [...(take.points.length ? (["pickup"] as const) : []), ...(rulesOf("delivery").length ? (["delivery"] as const) : []), ...(rulesOf("post").length ? (["post"] as const) : [])];
  const one = <T extends { id: string }>(list: readonly T[]): string => (list.length === 1 ? list[0].id : "");
  // (what they typed is on this phone till it's sent: halfway.ts)
  const kept = `present.${page.token}`;
  const [form, setForm] = useState(() => ({ how: ways[0], pickupId: one(take.points), ruleId: one(rulesOf(ways[0])), address: me.address, slot: null as number | null, name: me.name, phone: me.phone, note: "", ...halfway<Record<"address" | "name" | "phone" | "note", string>>(kept) }));
  const [problems, setProblems] = useState<Problems>({});
  const [busy, setBusy] = useState(false);
  const sheet = useRef<HTMLFormElement>(null);
  const { how, pickupId, ruleId, address, slot, name, phone, note } = form;
  const set = (change: Partial<typeof form>) => {
    setForm((was) => ({ ...was, ...change }));
    leave(kept, { address, name, phone, note, ...Object.fromEntries(Object.entries(change).filter(([field]) => field in { address, name, phone, note })) });
    setProblems(({ form: _form, ...was }) => Object.fromEntries(Object.entries(was).filter(([field]) => !(field in change) && !(field === "where" && ("pickupId" in change || "ruleId" in change || "how" in change)))));
  };
  const booking = take.slots !== null && how !== "post";
  const times = take.slots ?? [];
  const picked = times.flatMap((day) => day.slots).find((time) => time.at === slot);
  const turnBack = (found: Problems) => {
    setProblems(found);
    requestAnimationFrame(() => {
      const field = sheet.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      field?.focus({ preventScroll: true });
      (field ?? sheet.current?.querySelector('[role="alert"]') ?? sheet.current?.querySelector(".problem"))?.scrollIntoView({ block: "center" });
    });
  };
  async function submit(event: Event) {
    event.preventDefault();
    if (busy) return;
    const found: Problems = {};
    if (how === "pickup" ? !pickupId : !ruleId) found.where = how === "pickup" ? "needWhere" : how === "post" ? "needPost" : "needArea";
    if (how !== "pickup" && !address.trim()) found.address = "needAddress";
    else if (how === "post" && !POSTCODE_RE.test(address)) found.address = "needPostcode";
    if (booking && !picked) found.slot = times.every((day) => day.slots.length === 1) ? "needDay" : "needSlot";
    if (!name.trim()) found.name = "needName";
    if (!phoneDigits(phone)) found.phone = "needPhone";
    if (Object.keys(found).length) return turnBack(found);
    setBusy(true);
    setProblems({});
    try {
      const got = await takePresent(page.token, { name: name.trim(), phone, how: how === "pickup" ? "pickup" : "delivery", ...(how === "pickup" ? { pickupId } : { ruleId, address: address.trim() }), ...(booking && slot !== null ? { slot } : {}), note });
      saveMe({ ...me, name: name.trim(), phone, ...(how === "pickup" ? {} : { address: address.trim() }) });
      leave(kept, null);
      confetti(sheet.current?.querySelector('button[type="submit"]') ?? null);
      scrollTo({ top: 0, behavior: "instant" });
      onPage(got);
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setBusy(false);
      if (why === "slot" || why === "slotfull" || why === "dayfull") {
        await onAgain();
        set({ slot: null });
        return turnBack({ slot: why === "slotfull" ? "errSlotFull" : why === "dayfull" ? "errDayFull" : "errSlot" });
      }
      // (taken, taken back, run out or shut meanwhile: the page says so)
      if (why === "taken" || why === "over" || why === "soldout" || why === "closed" || why === "item" || why === "notfound") return void onAgain();
      turnBack(why === "address" || why === "postcode" ? { address: why === "postcode" ? "needPostcode" : "needAddress" } : why === "how" || why === "min" ? { where: "needWhere" } : why === "name" ? { name: "needName" } : why === "phone" ? { phone: "needPhone" } : { form: why === "network" ? "netDown" : why === "limit" ? "limit" : why === "busy" ? "errBusy" : why === "full" ? "gfShut" : "failed" });
    }
  }
  const choice = (id: string, group: string, on: boolean, title: string, lines: (string | false | undefined)[], pick: () => void) => (
    <label key={id} class="choice">
      <input type="radio" name={group} checked={on} onChange={pick} />
      <span class="choice-what">
        <strong>{title}</strong>
        {lines.map((line) => line && <span key={line} class="hint">{line}</span>)}
      </span>
    </label>
  );
  return (
    <form class="gift-take" onSubmit={submit} noValidate ref={sheet}>
      <div class="checkout-ticket" style={brandStyle(page.wrap)}>
        <section class="checkout-part">
          <StepTitle done={how === "pickup" ? !!pickupId : !!ruleId && (how === "post" ? POSTCODE_RE.test(address) : !!address.trim())}>{t("gfHow")}</StepTitle>
          {ways.length > 1 && (
            <div class="seg" role="group" aria-label={t("howLabel")}>
              {ways.map((way) => (
                <button type="button" key={way} class="seg-btn" aria-pressed={how === way} onClick={() => set({ how: way, ruleId: one(rulesOf(way)) })}>
                  {t(way)}
                </button>
              ))}
            </div>
          )}
          <fieldset class="choices">
            <legend class="field-label">{t(how === "pickup" ? "whereLabel" : how === "post" ? "postLabel" : "areaLabel")}</legend>
            {how === "pickup"
              ? take.points.map((point) => choice(point.id, "pickup", pickupId === point.id, point.name, [point.address, point.hours, point.exact && pickupId === point.id && t("doorLater")], () => set({ pickupId: point.id })))
              : rulesOf(how).map((rule) => choice(rule.id, "area", ruleId === rule.id, rule.label, [rule.hours], () => set({ ruleId: rule.id })))}
          </fieldset>
          {how !== "pickup" && (
            <label class="field">
              <span class="field-label">{t(how === "post" ? "postAddressLabel" : "addressLabel")}</span>
              <textarea name="address" rows={how === "post" ? 3 : 2} maxLength={200} autocomplete="street-address" placeholder={t(how === "post" ? "postAddressPlaceholder" : "addressPlaceholder")} value={address} aria-invalid={problems.address ? "true" : undefined} onInput={(event) => set({ address: event.currentTarget.value })} />
              {problems.address && <span class="problem">{t(problems.address)}</span>}
            </label>
          )}
          {problems.where && (
            <p class="problem" role="alert">
              {t(problems.where)}
            </p>
          )}
        </section>

        {booking && (
          <SlotPicker door={how !== "pickup"} days={times} now={page.now} first={null} none={times.length ? null : <p class="hint">{t("gfNoTimes")}</p>} picked={slot} kept={null} takenUp={NONE} problem={problems.slot ? t(problems.slot) : null} onPick={(at) => (felt(), set({ slot: at }))}>
            {null}
          </SlotPicker>
        )}

        <section class="checkout-part">
          <StepTitle done={!!name.trim() && !!phoneDigits(phone)}>{t("gfReach")}</StepTitle>
          {page.shop.demo && (
            <p class="demo-note" role="note">
              {t("demoCheckout")}
              <button type="button" class="link-btn" onClick={() => set({ name: t("demoName"), phone: `604555${String(100 + Math.floor(Math.random() * 100)).padStart(4, "0")}` })}>
                {t("demoFill")}
              </button>
            </p>
          )}
          <label class="field">
            <span class="field-label">{t("name")}</span>
            <input type="text" name="name" maxLength={30} autocomplete="name" placeholder={t("namePlaceholder")} value={name} aria-invalid={problems.name ? "true" : undefined} onInput={(event) => set({ name: event.currentTarget.value })} />
            {problems.name && <span class="problem">{t(problems.name)}</span>}
          </label>
          <label class="field">
            <span class="field-label">{t("phone")}</span>
            <input type="tel" name="phone" inputMode="tel" maxLength={24} autocomplete="tel" placeholder={t("phonePlaceholder")} value={phone} aria-invalid={problems.phone ? "true" : undefined} onInput={(event) => set({ phone: event.currentTarget.value })} />
            {problems.phone ? <span class="problem">{t(problems.phone)}</span> : <span class="hint">{t("gfReachHint", { name: page.from })}</span>}
          </label>
          <label class="field">
            <span class="field-label">{t("gfNote")}</span>
            <textarea name="note" rows={2} maxLength={300} value={note} onInput={(event) => set({ note: event.currentTarget.value })} />
          </label>
        </section>
      </div>
      {problems.form && (
        <p class="problem center" role="alert">
          {t(problems.form)}
        </p>
      )}
      <div class="dock">
        <p class="dock-when">
          {picked && <strong>{`${slotDayWords(vancouverDay(picked.at), vancouverDay(page.now)).top} ${clockSpan(picked.from ?? picked.at, picked.end)}`}</strong>}
          <span>{t("gfFree", { name: page.from })}</span>
        </p>
        <button type="submit" class="btn btn-primary btn-block" disabled={busy}>
          {t(busy ? "gfTaking" : "gfTake")}
        </button>
      </div>
    </form>
  );
}
const NONE: ReadonlySet<number> = new Set();

/** It's theirs: its ticket, as an order's is, with the card and what's in it. */
function Yours({ page, ticket }: { page: PresentPage; ticket: PresentTicket }) {
  const gone = ticket.status === "cancelled";
  // (an order's own page as its ticket reads it, with none of what it doesn't say)
  const asOrder = {
    order: { ...ticket, tail: myPresents().find((one) => one.token === page.token)?.tail ?? "", wechat: "", note: "", receivedAt: null, pickedAt: null },
    offer: { id: page.offer.id, kind: page.offer.kind, title: "", closesAt: 0, state: "open", arrived: ticket.arrived },
    shop: { slug: page.shop.slug, name: page.shop.name, color: page.shop.color, logo: page.shop.logo },
    point: ticket.point, rule: ticket.rule && { ...ticket.rule, kind: ticket.post ? "post" : "area" }, door: ticket.door, now: page.now,
  } as unknown as OrderPage;
  const place = ticket.how === "pickup" ? whereTo(ticket.door, ticket.point?.address) : "";
  return (
    <Room page={page}>
      <h1 class="gift-title">{t(gone ? "statusCancelled" : ticket.picked ? "gfTook" : "gfYours")}</h1>
      <p class="gift-hint">{gone ? t("gfOff", { name: page.from }) : ticket.picked ? t("gfFrom", { name: page.from }) : t(ticket.how === "pickup" ? "gfYoursPickup" : ticket.post ? "gfYoursPost" : "gfYoursDoor")}</p>
      {!gone && !ticket.picked && (
        <p class={ticket.status === "confirmed" ? "chip chip-good gift-stands" : "chip chip-new gift-stands"} role="status">
          {ticket.status === "confirmed" && <IconCheck size={14} />}
          {ticket.run ? (ticket.run.ahead ? t("cardOut", { n: ticket.run.ahead }) : t("stageNext")) : t(ticket.status === "confirmed" ? "gfConfirmed" : "gfWaits")}
        </p>
      )}
      <Ticket page={asOrder} fresh={false}>
        {place && !ticket.picked && !gone && (
          <a class="btn btn-quiet btn-sm" href={mapUrl(place)} target="_blank" rel="noopener noreferrer">
            {t("directions")}
          </a>
        )}
      </Ticket>
      <Card page={page} />
      <Inside page={page} />
      {page.shop.look && (
        <section class="panel">
          <Reach look={page.shop.look} />
        </section>
      )}
      <Too />
    </Room>
  );
}

/** Theirs, somebody else's by now, or over. */
function Over({ page, onPage }: { page: PresentPage; onPage: (page: PresentPage) => void }) {
  const [tail, setTail] = useState("");
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<Key | null>(null);
  const taken = page.state === "taken";
  async function look(event: Event) {
    event.preventDefault();
    if (busy || !TAIL_RE.test(tail)) return setWrong("gfTailWrong");
    setBusy(true);
    setWrong(null);
    try {
      onPage(await seeMyPresent(page.token, tail));
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setWrong(why === "notfound" ? "gfTailWrong" : why === "network" ? "netDown" : why === "limit" || why === "locked" ? "limit" : "failed");
      setBusy(false);
    }
  }
  return (
    <Room page={page}>
      <h1 class="gift-title">{t(taken ? "gfTakenHere" : page.state === "back" ? "gfWasBack" : "gfWasLapsed", { name: page.from })}</h1>
      <Stage page={{ ...page, goods: [] }} open={false} />
      {taken ? (
        <form class="panel" onSubmit={look} noValidate>
          <label class="field">
            <span class="field-label">{t("gfTailLabel")}</span>
            <input type="text" name="tail" inputMode="numeric" autocomplete="off" maxLength={4} value={tail} aria-invalid={wrong ? "true" : undefined} onInput={(event) => (setTail(event.currentTarget.value.replace(/\D/g, "")), setWrong(null))} />
            {wrong && (
              <span class="problem" role="alert">
                {t(wrong)}
              </span>
            )}
          </label>
          <button type="submit" class="btn btn-primary btn-block" aria-busy={busy} disabled={busy}>
            {t("gfTailGo")}
          </button>
        </form>
      ) : (
        <p class="gift-hint">{t("gfAskThem", { name: page.from })}</p>
      )}
      <Too />
    </Room>
  );
}
const Too = () => (
  <a class="btn btn-quiet btn-block" href={`${BASE}/`}>
    {t("gfToo")}
  </a>
);

// ---------- for whoever gives it ----------

function Giver({ page, onPage, onAgain }: { page: PresentPage; onPage: (page: PresentPage) => void; onAgain: () => Promise<void> }) {
  const mine = page.mine!;
  const { order } = mine;
  const [peek, setPeek] = useState(false);
  const [back, setBack] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const say = (text: string) => {
    setToast(text);
    setTimeout(() => setToast(null), 3_000);
  };
  const waiting = page.state === "wrapped";
  // (straight from checkout: what's in it goes in, the lid comes down on it and the bow is tied)
  const [shut, setShut] = useState(() => !justWrapped(page.token) || still());
  useEffect(() => {
    if (shut) return;
    const timer = setTimeout(() => setShut(true), 450);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void (document.hidden || onAgain()), AGAIN);
    return () => clearInterval(timer);
  }, [waiting]);
  useEffect(() => void presentOrdered(page), [order?.code]);
  if (peek) return <Unwrap page={page} onPage={onPage} onAgain={onAgain} peek={() => (setPeek(false), scrollTo({ top: 0, behavior: "instant" }))} />;
  const link = `${location.origin}${BASE}/g/${page.token}`;
  const words = t("gfSent", { name: page.from });
  const shares = typeof navigator.share === "function";
  const line = page.state === "back" ? "gfBackDone" : page.state === "lapsed" ? "gfWasLapsed" : order ? "gfAccepted" : "gfReady";
  return (
    <Room page={page}>
      <h1 class="gift-title">{t(line, { name: page.to })}</h1>
      <p class="gift-hint">{order ? t("gfPayLine") : waiting ? t("gfReadyLine", { name: page.to }) : page.state === "lapsed" ? t("gfGiverLapsed", { name: page.to }) : t("gfBackLine")}</p>
      <Stage page={page} open={!!order || (waiting && !shut)} />
      {order && (
        <a class="btn btn-primary btn-block" href={`${BASE}/o/${order.code}`}>
          {t("gfPay")}
        </a>
      )}
      {waiting && (
        <>
          {page.trouble && (
            <p class="problem center" role="status">
              {t(page.trouble === "closed" ? "gfGiverShut" : "gfGiverOut")}
            </p>
          )}
          <div class="gift-send">
            {shares && (
              <button type="button" class="btn btn-primary btn-block" onClick={() => void navigator.share({ title: words, ...(!onIPhone() && { text: words }), url: link }).catch(() => undefined)}>
                <IconShare />
                {t("gfSend")}
              </button>
            )}
            <CopyButton text={`${words}\n${link}`} label={t("gfCopy")} class={shares ? "btn btn-quiet btn-block" : "btn btn-primary btn-block"} body={(done) => <>{done ? <IconCheck size={18} /> : <IconCopy />}{t(done ? "copied" : "gfCopy")}</>} />
            {inWeChat() && <p class="hint">{t("gfWeChat")}</p>}
            <button type="button" class="link-btn" onClick={() => (setPeek(true), scrollTo({ top: 0, behavior: "instant" }))}>
              {t("gfPeek")}
            </button>
          </div>
          <section class="panel">
            <p class="row">
              <span class={mine.openedAt ? "chip chip-good" : "chip chip-new"} role="status">
                {t(mine.openedAt ? "gfOpened" : "gfNotYet")}
              </span>
              <span class="hint">{mine.openedAt ? whenText(mine.openedAt) : t("gfUntil", { when: whenText(page.until) })}</span>
            </p>
            <p class="hint">{t("gfAbout", { m: money(mine.goods) })}</p>
            {!page.shop.demo && (
              <div class="row">
                <Bell token={page.token} say={say} />
              </div>
            )}
          </section>
          <Card page={page} />
          <Inside page={page} />
          <button type="button" class="link-btn foot-link" onClick={() => setBack(true)}>
            {t("gfBack")}
          </button>
        </>
      )}
      {!waiting && !order && (
        <a class="btn btn-primary btn-block" href={`${BASE}/s/${page.shop.slug}`}>
          {t("gfAgain")}
        </a>
      )}
      {order && (
        <>
          <Card page={page} />
          <Inside page={page} />
        </>
      )}
      {back && (
        <Sheet
          title={t("gfBack")}
          onClose={() => setBack(false)}
          footer={
            <div class="row gift-back-acts">
              <button type="button" class="btn btn-quiet" onClick={() => setBack(false)}>
                {t("gfBackKeep")}
              </button>
              <button
                type="button"
                class="btn btn-danger"
                aria-busy={busy}
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    onPage(await takeBackPresent(page.token));
                    setBack(false);
                  } catch (e) {
                    say(t(e instanceof ApiFail && e.code === "network" ? "netDown" : "failed"));
                    void onAgain();
                  }
                  setBusy(false);
                }}
              >
                {t("gfBack")}
              </button>
            </div>
          }
        >
          <p>{t("gfBackSure")}</p>
        </Sheet>
      )}
      <Toast text={toast} />
    </Room>
  );
}
function Bell({ token, say }: { token: string; say: (text: string) => void }) {
  const key = useMemo(() => myPresents().find((one) => one.token === token)?.key ?? "", [token]);
  const push = usePush({ kind: "present", code: token, send: (input) => setPresentPush(token, key, input) }, say);
  return <PushChip push={push} label={t("gfTell")} />;
}

came("present", { PresentView, getPresent });
export { getPresent };
