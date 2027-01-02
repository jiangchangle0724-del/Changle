// 定制 (T83; Steve, 2026-12-21: 私厨蛋糕店会有定制蛋糕做客户想要的样子): the page someone says what they'd like
// made on (/tuan/s/<shop>/custom), and a request's own page (/tuan/c/<code>). Both come in a script of their own,
// with their words (i18n-custom.ts), the first time they're wanted (main.tsx).
//
// Asking is one sheet of paper, as checkout and booking are: pictures first, since a cake is easier shown than
// told, with what the shop made before to point at; a few words; what the shop needs to know; the day; and who
// to answer. What it comes to at least is said over the button as choices are made. What's typed is there again
// if the page is left halfway, and pictures go one by one once the request itself is safe with the shop.
// Asked, it's a ticket that keeps itself up to date: the shop's price to say yes to, then how far it's got, how
// to pay, and what the two of them write to each other.
import "../i18n-custom";
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { CustomOffer, CustomPage } from "../../api";
import { BASE } from "../../base";
import { CUSTOM_ANSWER_MAX, CUSTOM_SENT_MAX, CUSTOM_WORDS_MAX, customFrom, customGot, customOver, customOwed, CUSTOMS_PER_PHONE, quoteOver, type CustomAsk, type CustomMove } from "../../engine/custom";
import { plainDollars } from "../../engine/money";
import { phoneDigits, phoneText, TAIL_RE, typedTail } from "../../engine/phone";
import { whereTo } from "../../engine/place";
import { dayWords } from "../../engine/slots";
import { vancouverDay } from "../../engine/time";
import { ApiFail, booted, customTail, getCustom, getCustomOffer, newKey, photoUrl, pickupIcsUrl, savedMe, saveMe } from "../api";
import { useLookAgain } from "../back";
import { askCustom, changeCustom, customDraft, keepCustomDraft, rememberCustom, reviewCustom, sendCustomPhoto, sendCustomShot, writeCustom, type CustomInput } from "../api-custom";
import { came } from "../came";
import { getLang, slotDayWords, t, type Key } from "../i18n";
import { lookHref } from "../look";
import { go, replaceAddress } from "../nav";
import { Calendar } from "./Calendar";
import { brandStyle, Ghosts, IconBack, IconCheck, IconClose, IconPhoto, IconPin, initial, LangSwitch, Lines, lost, money, Nothing, PayHow, Reach, Rests, Sheet, Toast, TopBar, Translated, useLang, useTitle, useUnsaid, useWide } from "./common";
import { confetti } from "./confetti";
import { fromText } from "./CustomCard";
import { PickPictures, readyAll, type Ready } from "./Chat";
import { MadeTrack, Talk, Wanted } from "./CustomTalk";
import { tick as felt } from "./haptic";
import { PrivatePicture } from "./PrivatePicture";
import { pushCan, PushToggle } from "./push";
import { ReviewForm } from "./ReviewForm";
import { ReviewItem } from "./Reviews";
import { Door, QrCode, Road, Stamp, StubDay, TicketHead, ThereAndThen } from "./Ticket";

/** A step of the sheet: its number, or a tick once it's done (as checkout's). */
function Step({ id, done, children }: { id: string; done: boolean; children: string }) {
  return (
    <h2 class="panel-title step-title" id={id} data-done={done ? "" : undefined}>
      {done && <IconCheck size={14} />}
      {children}
    </h2>
  );
}

// ---------- asking ----------

const TROUBLES: Partial<Record<string, Key>> = { off: "cfOff", notfound: "cfOff", limit: "limit", network: "netDown", day: "cfErrDay", answers: "cfErrAnswers", kind: "cfErrAnswers", words: "cfNeedLook", busy: "failed" };
type Trouble = "look" | "asks" | "day" | "address" | "name" | "phone" | "form";
type Troubles = Partial<Record<Trouble, string>>;

export function CustomView({ slug, query }: { slug: string; query: URLSearchParams }) {
  useLang();
  const [page, setPage] = useState<CustomOffer | null>(() => {
    // (opened by its address: what the shop makes came inside the page)
    const sent = getCustomOffer.kept(slug) ? null : booted<CustomOffer>(`/shops/${slug}/custom`);
    return sent ? getCustomOffer.seed(sent, slug) : getCustomOffer.kept(slug);
  });
  const [trouble, setTrouble] = useState<Key | null>(null);
  useTitle(page ? `${t("customTitle")} · ${page.shop.name}` : t("customTitle"));
  const load = () =>
    getCustomOffer(slug).then(setPage, (e) => {
      const why = e instanceof ApiFail ? e.code : "failed";
      if (why === "off" || why === "notfound") setPage(null);
      setTrouble(TROUBLES[why] ?? "failed");
    });
  useEffect(() => void load(), [slug]);
  useLookAgain(() => void load());
  if (!page)
    return (
      <div class="page page-grouped page-room page-mid" data-waiting={trouble ? undefined : ""}>
        <TopBar />
        {trouble ? (
          <Nothing say={t(trouble)} onAgain={lost(trouble) && load}>
            <a class="btn btn-quiet" href={`${BASE}/s/${slug}`}>
              {t("toShop")}
            </a>
          </Nothing>
        ) : (
          <Ghosts kind="list" />
        )}
      </div>
    );
  return <Asking page={page} kind={query.get("kind")} like={query.get("like")} onAgain={load} />;
}

/** One of the shop's questions: a few to pick one or any of, each with what it adds, or a line to write. */
function Ask({ ask, value, bad, onValue }: { ask: CustomAsk; value: string | string[] | undefined; bad: boolean; onValue: (value: string | string[]) => void }) {
  const picked = Array.isArray(value) ? value : value ? [value] : [];
  const head = (
    <>
      {ask.name}
      {(!ask.must || ask.kind === "many") && <span class="made-ask-hint">{[ask.kind === "many" ? t("cfMany") : "", ask.must ? "" : t("cfOptional")].filter(Boolean).join(" · ")}</span>}
    </>
  );
  if (ask.kind === "text")
    return (
      <label class="field">
        <span class="field-label">{head}</span>
        <input type="text" name={`ask-${ask.id}`} maxLength={CUSTOM_ANSWER_MAX} autocomplete="off" value={picked[0] ?? ""} aria-invalid={bad ? "true" : undefined} onInput={(event) => onValue(event.currentTarget.value)} />
      </label>
    );
  return (
    <fieldset class="made-ask" data-bad={bad ? "" : undefined}>
      <legend class="field-label">{head}</legend>
      <div class="made-picks">
        {ask.choices.map((choice) => {
          const on = picked.includes(choice.name);
          return (
            <button
              type="button"
              key={choice.name}
              class="tab made-pick"
              aria-pressed={on}
              onClick={() => {
                felt();
                // (one again: a question that may be left out can be)
                if (ask.kind === "one") onValue(on && !ask.must ? "" : choice.name);
                else onValue(on ? picked.filter((one) => one !== choice.name) : [...picked, choice.name]);
              }}
            >
              {choice.name}
              {choice.add > 0 && <span class="made-add">+{plainDollars(choice.add)}</span>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function Asking({ page, kind: askedKind, like: askedLike, onAgain }: { page: CustomOffer; kind: string | null; like: string | null; onAgain: () => Promise<void> }) {
  const { plan, shop, days } = page;
  const [form, setForm] = useState<Omit<CustomInput, "photos">>(() => {
    const kept = customDraft(shop.slug);
    const kind = plan.kinds.find((one) => one.id === (askedKind ?? kept?.kind)) ?? plan.kinds[0];
    const like = [...(kept?.kind === kind.id ? kept.like : []), ...(askedLike ? [askedLike] : [])].filter((id, at, all) => kind.photos.includes(id) && all.indexOf(id) === at);
    const how = plan[kept?.how ?? "pickup"] ? (kept?.how ?? "pickup") : plan.pickup ? "pickup" : "delivery";
    return { kind: kind.id, answers: kept?.kind === kind.id ? kept.answers : {}, words: kept?.words ?? "", like, day: days.some((one) => one.day === kept?.day && one.state === "open") ? kept!.day : "", how, address: kept?.address ?? "" };
  });
  const kind = plan.kinds.find((one) => one.id === form.kind) ?? plan.kinds[0];
  const [pics, setPics] = useState<Ready[]>([]);
  const [reading, setReading] = useState(false);
  const me = useMemo(savedMe, []);
  const [name, setName] = useState(me.name);
  const [phone, setPhone] = useState(me.phone);
  const [whoOpen, setWhoOpen] = useState(() => !me.name.trim() || !phoneDigits(me.phone));
  const [problems, setProblems] = useState<Troubles>({});
  useUnsaid(() => setProblems({}));
  // (read again after a while: a day that has filled up since, or come too near, isn't picked any more)
  useEffect(() => {
    if (form.day && !days.some((one) => one.day === form.day && one.state === "open")) setForm((had) => ({ ...had, day: "" }));
  }, [days]);
  const [missing, setMissing] = useState<ReadonlySet<string>>(() => new Set());
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const wide = useWide();
  const el = useRef<HTMLFormElement>(null);
  // (the same request sent again, its answer lost on the way, is one request; one that was changed is another)
  const sent = useRef<{ json: string; key: string } | null>(null);

  const set = (next: Partial<typeof form>, clears: Trouble) => {
    setForm((had) => ({ ...had, ...next }));
    if (problems[clears] || problems.form) setProblems(({ [clears]: _one, form: _form, ...rest }) => rest);
  };
  // what's typed is kept a moment after it's typed
  useEffect(() => {
    const timer = setTimeout(() => keepCustomDraft(shop.slug, form), 400);
    return () => clearTimeout(timer);
  }, [form]);

  const picked = kind.asks.flatMap((ask) => {
    const value = form.answers[ask.id];
    const names = Array.isArray(value) ? value : value ? [value] : [];
    return ask.choices.filter((choice) => names.includes(choice.name));
  });
  const from = customFrom(kind, picked);
  const answered = (ask: CustomAsk): boolean => {
    const value = form.answers[ask.id];
    return ask.kind === "text" ? typeof value === "string" && !!value.trim() : (Array.isArray(value) ? value : value ? [value] : []).some((one) => ask.choices.some((choice) => choice.name === one));
  };
  const asksDone = kind.asks.every((ask) => !ask.must || answered(ask));
  const looks = !!form.words.trim() || pics.length > 0 || form.like.length > 0;
  const none = !days.some((one) => one.state === "open");

  async function add(files: File[]) {
    setReading(true);
    setProblems(({ look: _look, ...rest }) => rest);
    const room = CUSTOM_SENT_MAX - pics.length;
    const bad = await readyAll(files.slice(0, room), (one) => setPics((had) => [...had, one])).catch(() => files.length);
    setReading(false);
    if (bad) setProblems((had) => ({ ...had, look: t("cfPhotoBad") }));
    else if (files.length > room) setProblems((had) => ({ ...had, look: t("cfPhotoMost", { n: CUSTOM_SENT_MAX }) }));
  }

  const turnBack = (found: Troubles) => {
    if (found.name || found.phone) setWhoOpen(true);
    setProblems(found);
    setTries((n) => n + 1);
  };
  useEffect(() => {
    if (!tries) return;
    const field = el.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-bad] button');
    const alert = el.current?.querySelector<HTMLElement>('[role="alert"]');
    // (the first thing wrong on the page, whichever kind it is)
    const first = field && alert ? (field.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING ? field : alert) : (field ?? alert);
    if (first === field) field?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: "center" });
  }, [tries]);

  async function submit(event: Event) {
    event.preventDefault();
    if (busy || reading) return;
    const found: Troubles = {};
    const left = kind.asks.filter((ask) => ask.must && !answered(ask));
    setMissing(new Set(left.map((ask) => ask.id)));
    if (!looks) found.look = t("cfNeedLook");
    if (left.length) found.asks = t("cfNeedAnswer", { name: left[0].name });
    if (!form.day) found.day = t("cfNeedDay");
    if (form.how === "delivery" && !form.address.trim()) found.address = t("needAddress");
    if (!name.trim()) found.name = t("needName");
    if (!phoneDigits(phone)) found.phone = t("needPhone");
    if (Object.keys(found).length) return turnBack(found);
    setBusy(t("cfSending"));
    setProblems({});
    const input = { ...form, photos: pics.length > 0, name: name.trim(), phone };
    const json = JSON.stringify(input);
    if (sent.current?.json !== json) sent.current = { json, key: newKey() };
    saveMe({ ...me, name: name.trim(), phone });
    let got: CustomPage;
    try {
      got = await askCustom(shop.slug, { ...input, key: sent.current.key });
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setBusy(null);
      if (why === "day" || why === "answers" || why === "kind") {
        await onAgain();
        if (why === "day") setForm((had) => ({ ...had, day: "" }));
        return turnBack({ [why === "day" ? "day" : "asks"]: t(TROUBLES[why]!) });
      }
      if (why === "name") return turnBack({ name: t("needName") });
      if (why === "phone") return turnBack({ phone: t("needPhone") });
      if (why === "address") return turnBack({ address: t("needAddress") });
      return turnBack({ form: why === "many" ? t("cfErrMany", { n: CUSTOMS_PER_PHONE }) : t(TROUBLES[why] ?? "failed") });
    }
    // it's with the shop now: its pictures after it, each tried twice; what still won't go is said on its page
    rememberCustom(got);
    keepCustomDraft(shop.slug, null);
    const { code, tail } = got.custom;
    let lost = 0;
    for (const [at, pic] of pics.entries()) {
      setBusy(t("cfSendingPic", { n: at + 1, of: pics.length }));
      const send = () => sendCustomPhoto(code, tail, pic.large, pic.small, true);
      await send().catch(send).catch(() => lost++);
    }
    if (pics.length) await getCustom(code, tail, getLang()).catch(() => undefined);
    else getCustom.seed(got, code, tail, getLang());
    go(`${BASE}/c/${code}?new=1${lost ? `&lost=${lost}` : ""}`, { replace: true });
  }

  const today = vancouverDay(page.now);
  const dayText = form.day ? `${slotDayWords(form.day, today).top} ${slotDayWords(form.day, today).date}` : "";
  // (on a computer it's under what happens next, beside the rest: T99)
  const foot = (
    <>
      {problems.form && (
        <p class="problem center" role="alert">
          {problems.form}
        </p>
      )}

      <div class="dock">
        <p class="dock-when">
          <strong>{from !== null ? t("cfAbout", { m: plainDollars(from) }) : t("cfAboutAsk")}</strong>
          {dayText && <span>{dayText}</span>}
        </p>
        <button type="submit" class="btn btn-primary btn-block" disabled={!!busy || reading || none} aria-busy={!!busy}>
          {busy ?? t("cfSend")}
        </button>
      </div>
    </>
  );
  return (
    <form class="page page-with-dock page-grouped page-room page-form" onSubmit={submit} noValidate ref={el}>
      <header class="bar">
        <a class="bar-back" href={`${BASE}/s/${shop.slug}`} data-back="">
          <IconBack />
          {t("back")}
        </a>
        <h1 class="bar-brand">{t("customTitle")}</h1>
        <LangSwitch />
      </header>

      <Rests away={shop.away} now={page.now} />
      <div class="checkout-ticket" style={brandStyle(shop.look.color)}>
        <div class="ticket-head">
          <TicketHead name={shop.name} logo={shop.look.logo} />
        </div>

        {plan.kinds.length > 1 && (
          <section class="checkout-part" aria-labelledby="made-kind">
            <Step id="made-kind" done>
              {t("cfKind")}
            </Step>
            <div class="book-kinds" role="group" aria-labelledby="made-kind">
              {plan.kinds.map((one) => (
                <button
                  type="button"
                  key={one.id}
                  class="book-kind made-kind"
                  aria-pressed={one.id === kind.id}
                  onClick={() => {
                    if (one.id === kind.id) return;
                    felt();
                    setMissing(new Set());
                    set({ kind: one.id, answers: {}, like: [] }, "asks");
                  }}
                >
                  {one.photos[0] && <img class="made-kind-pic" src={photoUrl(one.photos[0], true)} alt="" />}
                  <span class="book-kind-what">
                    <strong>{one.name}</strong>
                    {one.note && <span class="hint">{one.note}</span>}
                  </span>
                  {one.from !== null && (
                    <span class="book-kind-end">
                      <strong>{fromText(one.from)}</strong>
                    </span>
                  )}
                </button>
              ))}
            </div>
          </section>
        )}

        <section class="checkout-part" aria-labelledby="made-look">
          <Step id="made-look" done={looks}>
            {t("cfLook")}
          </Step>
          <p class="hint">{t("cfLookHint", { n: CUSTOM_SENT_MAX })}</p>
          <ul class="album">
            {pics.map((pic, at) => (
              <li key={pic.key} class="album-pic">
                <img src={pic.url} alt="" />
                <button type="button" class="icon-btn album-out" aria-label={t("cfDrop", { n: at + 1 })} onClick={() => setPics((had) => had.filter((one) => one.key !== pic.key))}>
                  <IconClose size={18} />
                </button>
              </li>
            ))}
            {pics.length < CUSTOM_SENT_MAX && (
              <li class={pics.length ? undefined : "made-add-first"}>
                <PickPictures class="album-add" name="look" label={t("cfAdd")} disabled={reading} onFiles={(files) => void add(files)}>
                  <IconPhoto size={26} />
                  {t(reading ? "cfReading" : "cfAdd")}
                </PickPictures>
              </li>
            )}
          </ul>
          {kind.photos.length > 0 && (
            <div class="made-like">
              <span class="field-label" id="made-like">
                {t("cfLike")}
              </span>
              <div class="made-like-row" role="group" aria-labelledby="made-like" data-scroll-row="like">
                {kind.photos.map((id, at) => {
                  const on = form.like.includes(id);
                  return (
                    <button
                      type="button"
                      key={id}
                      class="made-like-pic"
                      aria-pressed={on}
                      aria-label={t("cfLikeOne", { n: at + 1 })}
                      onClick={() => {
                        felt();
                        set({ like: on ? form.like.filter((one) => one !== id) : [...form.like, id] }, "look");
                      }}
                    >
                      <img src={photoUrl(id, "m")} alt="" loading="lazy" decoding="async" />
                      {on && (
                        <span class="made-like-tick" aria-hidden="true">
                          <IconCheck size={16} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <label class="field">
            <span class="field-label">{t("cfWords")}</span>
            <textarea name="words" rows={3} maxLength={CUSTOM_WORDS_MAX} placeholder={t("cfWordsHint")} value={form.words} onInput={(event) => set({ words: event.currentTarget.value }, "look")} />
          </label>
          {problems.look && <Problem>{problems.look}</Problem>}
        </section>

        {kind.asks.length > 0 && (
          <section class="checkout-part" aria-labelledby="made-asks">
            <Step id="made-asks" done={asksDone && kind.asks.some(answered)}>
              {t("cfWant")}
            </Step>
            {kind.asks.map((ask) => (
              <Ask
                key={ask.id}
                ask={ask}
                value={form.answers[ask.id]}
                bad={missing.has(ask.id) && !answered(ask)}
                onValue={(value) => set({ answers: { ...form.answers, [ask.id]: value } }, "asks")}
              />
            ))}
            {problems.asks && <Problem>{problems.asks}</Problem>}
          </section>
        )}

        <section class="checkout-part" aria-labelledby="made-day">
          <Step id="made-day" done={!!form.day}>
            {t("cfDay")}
          </Step>
          {plan.lead > 0 && <p class="hint">{t("cfDayHint", { n: plan.lead })}</p>}
          {none ? <p>{t("cfDayNone")}</p> : <Calendar days={days} day={form.day || null} label={t("cfDay")} onPick={(day) => (felt(), set({ day }, "day"))} />}
          {problems.day && <Problem>{problems.day}</Problem>}
        </section>

        <section class="checkout-part" aria-labelledby="made-how">
          <Step id="made-how" done={form.how === "pickup" || !!form.address.trim()}>
            {t("cfHow")}
          </Step>
          {plan.pickup && plan.delivery && (
            <div class="made-how" role="group" aria-labelledby="made-how">
              {(["pickup", "delivery"] as const).map((how) => (
                <button type="button" key={how} class="tab" aria-pressed={form.how === how} onClick={() => (felt(), set({ how }, "address"))}>
                  {t(how)}
                </button>
              ))}
            </div>
          )}
          {form.how === "delivery" ? (
            <label class="field">
              <span class="field-label">{t("addressLabel")}</span>
              <textarea name="address" rows={2} maxLength={200} autocomplete="street-address" value={form.address} aria-invalid={problems.address ? "true" : undefined} onInput={(event) => set({ address: event.currentTarget.value }, "address")} />
              {problems.address && <span class="problem">{problems.address}</span>}
            </label>
          ) : (
            <>
              {(plan.address || !plan.exact) && (
                <p class="book-address">
                  <IconPin size={18} />
                  <span>{plan.address || t("cfPlaceAsk")}</span>
                </p>
              )}
              {plan.exact && <p class="hint">{t("cfDoorLater")}</p>}
            </>
          )}
        </section>

        <section class="checkout-part" aria-labelledby="made-who">
          <Step id="made-who" done={!!name.trim() && !!phoneDigits(phone)}>
            {t("cfWho")}
          </Step>
          {shop.demo && (
            <p class="demo-note" role="note">
              {t("demoCheckout")}{" "}
              {whoOpen && (
                <button
                  type="button"
                  class="link-btn"
                  onClick={() => {
                    setName(t("demoName"));
                    setPhone(`604555${String(100 + Math.floor(Math.random() * 100)).padStart(4, "0")}`);
                    setProblems(({ name: _name, phone: _phone, ...rest }) => rest);
                  }}
                >
                  {t("demoFill")}
                </button>
              )}
            </p>
          )}
          {whoOpen ? (
            <>
              <label class="field">
                <span class="field-label">{t("name")}</span>
                <input type="text" name="name" maxLength={30} autocomplete="name" placeholder={t("namePlaceholder")} value={name} aria-invalid={problems.name ? "true" : undefined} onInput={(event) => (setName(event.currentTarget.value), setProblems(({ name: _name, ...rest }) => rest))} />
                {problems.name && <span class="problem">{problems.name}</span>}
              </label>
              <label class="field">
                <span class="field-label">{t("phone")}</span>
                <input type="tel" name="phone" inputMode="tel" maxLength={24} autocomplete="tel" placeholder={t("phonePlaceholder")} value={phone} aria-invalid={problems.phone ? "true" : undefined} onInput={(event) => (setPhone(event.currentTarget.value), setProblems(({ phone: _phone, ...rest }) => rest))} />
                {problems.phone && <span class="problem">{problems.phone}</span>}
              </label>
            </>
          ) : (
            <div class="who-card">
              <span class="who-mark" aria-hidden="true">
                {initial(name)}
              </span>
              <span class="who-what">
                <strong>{name.trim()}</strong>
                <span class="hint">{phoneText(phoneDigits(phone) ?? "")}</span>
              </span>
              <button type="button" class="link-btn" aria-label={t("whoChangeLabel")} onClick={() => setWhoOpen(true)}>
                {t("whoChange")}
              </button>
            </div>
          )}
        </section>

        <section class="checkout-part book-terms" aria-labelledby="made-next">
          <h2 class="panel-title" id="made-next">
            {t("cfNext")}
          </h2>
          <ol class="made-next">
            <li>{t("cfNext1")}</li>
            <li>{t("cfNext2")}</li>
            <li>{t("cfNext3")}</li>
          </ol>
          <p class="hint">{t("cfNoPay")}</p>
          {plan.note && <Lines class="hint" text={plan.note} />}
          <Translated of={[shop.name, shop.away?.say, plan.address, plan.note, ...plan.kinds.flatMap((one) => [one.name, one.note]), ...kind.asks.flatMap((ask) => [ask.name, ...ask.choices.map((choice) => choice.name)])]} />
          {wide && foot}
        </section>
      </div>

      {!wide && foot}
    </form>
  );
}
const Problem = ({ children }: { children: ComponentChildren }) => (
  <p class="problem" role="alert">
    {children}
  </p>
);

// ---------- a request's own page ----------

const LIVE_MS = 20_000;
/** (an example shop answers in seconds: looked at more often) */
const DEMO_LIVE_MS = 4_000;

export function CustomTicket({ code, fresh, lost, asked = false }: { code: string; fresh: boolean; lost: number; /** from 评价提醒 */ asked?: boolean }) {
  const lang = useLang();
  const [tail, setTail] = useState(customTail(code) ?? "");
  const [typed, setTyped] = useState("");
  const [page, setPage] = useState<CustomPage | null>(() => (tail ? getCustom.kept(code, tail, lang) : null));
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<"yes" | "no" | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  useTitle(t("ctTitle", { code }));
  const take = (got: CustomPage) => {
    setPage(got);
    rememberCustom(got);
  };

  async function open(withTail: string) {
    setBusy(true);
    setProblem(null);
    try {
      take(await getCustom(code, withTail, lang));
      setTail(withTail);
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setProblem(t(why === "notfound" ? "ctTailWrong" : why === "locked" ? "tailLocked" : why === "limit" ? "limit" : why === "network" ? "netDown" : "failed"));
      if (why === "notfound") setTail("");
    }
    setBusy(false);
  }
  useLayoutEffect(() => {
    if (fresh || asked) replaceAddress(location.pathname);
    if (tail) void open(tail);
    if (lost) setToast(t("cfSome", { n: lost }));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  const mark = useRef<SVGSVGElement>(null);
  const cheered = useRef(false);
  useEffect(() => {
    if (!fresh || cheered.current || !mark.current) return;
    cheered.current = true;
    confetti(mark.current);
  });

  // live, until it's over: the shop's price, and each step after it, show as they come
  const status = page?.custom.status;
  const live = !!page && !!tail && !!status && !customOver(status);
  const demo = !!page?.shop.demo;
  const moving = useRef(false);
  useEffect(() => {
    if (!live) return;
    const again = () => {
      if (!document.hidden && !moving.current) getCustom(code, tail, lang).then((got) => moving.current || take(got), () => undefined);
    };
    const timer = setInterval(again, demo ? DEMO_LIVE_MS : LIVE_MS);
    document.addEventListener("visibilitychange", again);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", again);
    };
  }, [live, demo, tail, lang]);

  if (!page)
    return (
      <div class="page page-grouped page-room page-mid" data-waiting={tail && !problem ? "" : undefined}>
        <TopBar />
        {tail && !problem ? (
          <Ghosts kind="list" />
        ) : (
          <form
            class="panel"
            onSubmit={(event) => {
              event.preventDefault();
              if (TAIL_RE.test(typed)) void open(typed);
              else setProblem(t("ctTailWrong"));
            }}
          >
            <h1 class="panel-title">{t("ctTailTitle", { code })}</h1>
            <label class="field">
              <span class="field-label">{t("ctTailLabel")}</span>
              <input type="text" name="tail" inputMode="numeric" pattern="[0-9]*" maxLength={24} autocomplete="off" class="code-input" value={typed} aria-invalid={problem ? "true" : undefined} onInput={(event) => setTyped((event.currentTarget.value = typedTail(event.currentTarget.value)))} />
            </label>
            {problem && (
              <p class="problem" role="alert">
                {problem}
              </p>
            )}
            <button type="submit" class="btn btn-primary" disabled={busy || typed.length !== 4}>
              {t("open")}
            </button>
          </form>
        )}
      </div>
    );

  const { custom, shop, notes } = page;
  const { quote } = custom;
  const image = (id: string, small: boolean, alt: string) => <PrivatePicture path={`/customs/${code}/photos/${id}`} tail={tail} small={small} alt={alt} />;
  const over = customOver(custom.status);
  const gone = custom.status === "declined" || custom.status === "cancelled";
  // (priced again after something was paid, T205: that counts towards its deposit, and all of it)
  const got = customGot(custom);
  const had = t("ctHad", { m: money(got) });
  const first = !quote || !quote.deposit ? (got > 0 ? had : t("ctNoDeposit")) : quote.deposit > got ? t("ctDeposit", { m: money(quote.deposit - got) }) : had;
  const coming = custom.status === "agreed" || custom.status === "making" || custom.status === "ready";
  const expired = quoteOver(custom, page.now);
  // (送货路线, T118: once it's on its way, that's what it says, and how many doors are before theirs)
  const run = coming ? page.run : undefined;
  const [title, line] = run ? ([run.ahead ? "stageOut" : "stageNext", null] as const) : ({
    new: ["ctStageNew", "ctLineNew"],
    quoted: ["ctStageQuoted", expired ? "ctOver" : "ctLineQuoted"],
    agreed: ["ctStageAgreed", quote?.deposit && custom.depositAt === null && custom.paidAt === null ? "ctLineDeposit" : "ctLineAgreed"],
    making: ["ctStageMaking", "ctLineMaking"],
    ready: ["ctStageReady", custom.how === "pickup" ? "ctLineReadyPick" : "ctLineReadySend"],
    done: ["ctStageDone", null],
    declined: ["ctStageDeclined", "ctLineDeclined"],
    cancelled: ["ctStageGone", custom.byShop ? "ctByShop" : null],
  } as const satisfies Record<typeof custom.status, readonly [Key, Key | null]>)[custom.status];

  async function move(what: CustomMove, done: Key) {
    setBusy(true);
    moving.current = true;
    try {
      take(await changeCustom(code, tail, what));
      setToast(t(done));
      if (what.do === "agree") {
        const seal = document.querySelector(".track-done:last-of-type, .stage-title");
        if (seal) confetti(seal);
      }
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setToast(t(why === "price" || why === "state" ? "ctErrPrice" : why === "day" ? "ctErrDay" : why === "gone" ? "ctOver" : why === "network" ? "netDown" : "failed"));
      if (why !== "network") await getCustom(code, tail, lang).then(take, () => undefined);
    }
    moving.current = false;
    setBusy(false);
    setAsking(null);
  }

  return (
    <>
      {shop.demo && (
        <div class="demo-banner" role="note">
          <p>{t("ctDemo")}</p>
          <a class="demo-link" href={lookHref(shop.slug, `/s/${shop.slug}/customs`)}>
            {t("ctDemoLook")}
          </a>
        </div>
      )}
      <div class="page page-grouped page-room page-mid">
        <TopBar />
        <section class="hero receipt-head">
          {fresh && custom.status === "new" && (
            <p class="placed">
              <svg class="placed-tick" ref={mark} viewBox="0 0 48 48" aria-hidden="true">
                <circle class="placed-ring" cx="24" cy="24" r="22" />
                <path class="placed-mark" d="M14 24.5l7 7 13-14" pathLength={1} />
              </svg>
              {t("ctSent")}
            </p>
          )}
          <div class="stage" data-state={gone ? "gone" : over ? "done" : undefined} aria-live="polite">
            <h1 class="stage-title" key={title}>
              {t(title)}
            </h1>
            {line && <p class="stage-line" key={line}>{t(line)}</p>}
            {run && <p class="stage-line">{run.ahead ? t("wayAhead", { n: run.ahead }) : t("stageNextLine")}</p>}
            {custom.why && <Lines class="stage-line" text={custom.why} />}
            {/* (what they had paid for one that's called off, T205) */}
            {gone && got > 0 && <p class="stage-line">{t(custom.backAt ? "goneGave" : custom.byShop || custom.status === "declined" ? "goneGive" : "ctYouPaid", { m: money(got) })}</p>}
          </div>
          {run ? <Road {...run} /> : <MadeTrack status={custom.status} />}
        </section>

        {quote && custom.status === "quoted" && (
          <section class="panel made-quote" aria-label={t("ctStageQuoted")}>
            <p class="made-quote-price">
              <span>{t("ctPrice")}</span>
              <strong key={quote.price}>{money(quote.price)}</strong>
            </p>
            <p class="made-quote-facts">
              <span>{first}</span>
              {got > 0 && first !== had && <span>{had}</span>}
              {!expired && <span>{t("ctUntil", { day: dayWords(quote.until, lang) })}</span>}
            </p>
            {custom.day !== custom.askedDay && <p class="made-newday">{t("ctNewDay", { day: dayWords(custom.day, lang) })}</p>}
            {quote.words && <Lines class="made-quote-words" text={quote.words} />}
            <div class="row">
              <button type="button" class="btn btn-primary grow" disabled={busy || expired} onClick={() => setAsking("yes")}>
                {t("ctYes")}
              </button>
              <button type="button" class="btn btn-quiet" disabled={busy} onClick={() => setAsking("no")}>
                {t("ctNo")}
              </button>
            </div>
            <button
              type="button"
              class="link-btn center"
              onClick={() => {
                const field = document.querySelector<HTMLTextAreaElement>('textarea[name="talk"]');
                field?.focus({ preventScroll: true });
                field?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
              }}
            >
              {t("ctAskFirst")}
            </button>
          </section>
        )}

        {coming && quote && (
          <section class="panel">
            <div class="row-between">
              <h2 class="panel-title">{t("ctPay")}</h2>
              <strong>{money(quote.price)}</strong>
            </div>
            <ul class="made-pay">
              {quote.deposit > 0 && (
                <li data-done={custom.depositAt !== null || custom.paidAt !== null ? "" : undefined}>
                  <span class="made-pay-tick" aria-hidden="true">
                    {(custom.depositAt !== null || custom.paidAt !== null) && <IconCheck size={14} />}
                  </span>
                  {custom.depositAt !== null || custom.paidAt !== null ? t("ctDepositIn") : t("ctPayDeposit", { m: money(quote.deposit - got) })}
                </li>
              )}
              {(custom.paidAt !== null || quote.price > quote.deposit) && (
                <li data-done={custom.paidAt !== null ? "" : undefined}>
                  <span class="made-pay-tick" aria-hidden="true">
                    {custom.paidAt !== null && <IconCheck size={14} />}
                  </span>
                  {custom.paidAt !== null ? t("ctPaidIn") : quote.deposit > 0 || got > 0 ? t("ctPayRest", { m: money(Math.min(customOwed(custom), quote.price - quote.deposit)) }) : t("ctPayAll", { m: money(quote.price) })}
                </li>
              )}
            </ul>
            {got > quote.price && <p class="hint">{t("ctTooMuch", { m: money(got - quote.price) })}</p>}
            {custom.paidAt === null && (
              <>
                <PayHow shop={shop} heading={null} />
                <p class="hint">{t("ctPayNote", { code: custom.code })}</p>
              </>
            )}
          </section>
        )}

        <div class="ticket-out" data-new={fresh && !over && !navigator.webdriver ? "" : undefined}>
          <section class={over ? "ticket ticket-over" : "ticket"} style={brandStyle(shop.color)} aria-label={t("ctTitle", { code: custom.code })}>
            <div class="ticket-top">
              <a class="ticket-head" href={`${BASE}/s/${shop.slug}`}>
                <TicketHead name={shop.name} logo={shop.logo} />
              </a>
              <div class="ticket-when">
                <StubDay day={custom.day} now={page.now} />
                <div class="ticket-facts fact">
                  <strong class="ticket-time">{custom.what}</strong>
                  <h2 class="ticket-place">{t(custom.how)}</h2>
                  {custom.how === "delivery" ? <Lines text={custom.address} class="ticket-address" /> : page.place && <p class="ticket-address">{page.place}</p>}
                </div>
              </div>
              <Door door={page.door} place={whereTo(page.door, page.place)} soon="ctDoorSoon" />
              {page.words && <Lines text={page.words} class="ticket-note" />}
              <div class="made-wanted">
                <h2 class="field-label">{t("ctWanted")}</h2>
                <Wanted one={custom} image={image} name={custom.name} />
              </div>
            </div>
            <div class="ticket-foot">
              {coming && custom.how === "pickup" && (
                <>
                  <h2 class="ticket-show">{t("ctShow")}</h2>
                  <QrCode text={`${location.origin}${BASE}/my/s/${shop.slug}/customs/${custom.code}`} label={t("ctCode")} />
                </>
              )}
              <strong class="code ticket-code">{custom.code}</strong>
              <p class="ticket-who">
                {custom.name} · ···· {custom.tail}
              </p>
              {custom.status === "done" && <Stamp word={t("ctStageDone")} />}
              {gone && <Stamp word={t(custom.status === "declined" ? "cuDeclined" : "cuCancelled")} bad />}
            </div>
          </section>
        </div>
        <Translated of={[shop.name, custom.what, page.place, page.words, ...custom.answers.flatMap((answer) => [answer.name, answer.own ? "" : answer.value])]} />

        {/* (T110: agreed, and still to come: where, and which day) */}
        <ThereAndThen
          place={coming && !run && custom.how === "pickup" && !page.door ? whereTo(page.place) : ""}
          ics={coming && !run ? pickupIcsUrl(shop.slug, { day: custom.day }, custom.how, "", getLang()) : null}
          bell={live && !shop.demo && pushCan() !== "no" && <PushToggle where={{ kind: "custom", code: custom.code, tail }} label={t("pushMe")} say={setToast} />}
        />

        {/* (T100) they have it: how it turned out, with a picture of it if they like */}
        <ReviewForm of={code} mine={page.review ?? null} may={page.mayReview === true} ask="reviewAskMade" asked={asked} send={async (review) => take(await reviewCustom(code, tail, review))} photo={(large, small, medium) => sendCustomShot(code, tail, large, small, medium)}>
          {page.review && (
            <ul class="reviews">
              <ReviewItem review={{ ...page.review, name: custom.name, goods: "" }} helpful="count" />
            </ul>
          )}
        </ReviewForm>

        <section class="panel" aria-labelledby="made-talk">
          <h2 class="panel-title" id="made-talk">
            {t("talkTitle")}
          </h2>
          <Talk
            code={code}
            notes={notes}
            mine="buyer"
            theirs={shop.name}
            empty={t("talkNone")}
            image={image}
            send={async (note) => take(await writeCustom(code, tail, note))}
            sendPhoto={(large, small) => sendCustomPhoto(code, tail, large, small)}
          />
        </section>
        {(shop.contact || shop.look.wechat || shop.look.phone) && (
          <section class="panel">
            <Reach look={shop.look} contact={shop.contact} heading="h2" />
          </section>
        )}
        {(custom.status === "new" || custom.status === "agreed") && (
          <button type="button" class="link-btn center" onClick={() => setAsking("no")}>
            {t("ctCancel")}
          </button>
        )}
        {over && (
          <a class="btn btn-primary btn-block" href={`${BASE}/s/${shop.slug}/custom?kind=${custom.kind}`}>
            {t("ctAgain")}
          </a>
        )}
        <a class="link-btn center" href={`${BASE}/s/${shop.slug}`}>
          {t("toShop")}
        </a>

        {asking === "yes" && quote && (
          <Sheet
            title={t("ctYesTitle", { m: money(quote.price) })}
            onClose={() => setAsking(null)}
            footer={
              <button type="button" class="btn btn-primary btn-block" disabled={busy} aria-busy={busy} onClick={() => void move({ do: "agree", price: quote.price }, "ctYesDone")}>
                {t("ctYes")}
              </button>
            }
          >
            <div class="stack">
              <p class="made-sum">
                <strong>{custom.what}</strong>
                <span>{dayWords(custom.day, lang)}</span>
                <span>{first}</span>
              </p>
              <p class="hint">{t("ctYesBody")}</p>
            </div>
          </Sheet>
        )}
        {asking === "no" && (
          <Sheet
            title={t("ctCancelAsk")}
            onClose={() => setAsking(null)}
            footer={
              <div class="row">
                <button type="button" class="btn btn-quiet grow" onClick={() => setAsking(null)}>
                  {t("ctCancelNo")}
                </button>
                <button type="button" class="btn btn-danger" disabled={busy} onClick={() => void move({ do: "cancel", words: "" }, "ctCancelled")}>
                  {t("ctCancel")}
                </button>
              </div>
            }
          >
            <p>{t("ctCancelBody")}</p>
          </Sheet>
        )}
        <Toast text={toast} />
      </div>
    </>
  );
}

came("custom", { CustomTicket, CustomView });
