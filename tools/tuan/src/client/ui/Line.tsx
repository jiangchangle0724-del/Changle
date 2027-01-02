// 排队等位 (T85; Steve, 2026-12-21: 朋友的台球厅，人来了没位置), for whoever waits: the page a number is
// taken on (/tuan/s/<shop>/line), where the code on the shop's door leads, and the number itself
// (/tuan/q/<code>): how many are before it, about how long, and 到你了 the moment the desk calls it, with
// a sound and a buzz. Both come in a script of their own, with their words (i18n-line.ts), the first time
// they're wanted (main.tsx). On the tool's other pages ui/LineWatch.tsx says when it's time.
import "../i18n-line";
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { BookPage, LinePage } from "../../api";
import { BASE } from "../../base";
import { openAt } from "../../engine/booking";
import { lineOpen } from "../../engine/line";
import { phoneDigits, phoneText, TAIL_RE, typedTail } from "../../engine/phone";
import { mapUrl, whereTo } from "../../engine/place";
import { ApiFail, booted, failWord, getBook, getNumber, newKey, numbersNow, numberTail, rememberNumber, savedMe, saveMe } from "../api";
import { leaveLine, takeNumber } from "../api-line";
import { came } from "../came";
import { clockText, type Key, t } from "../i18n";
import { lookHref } from "../look";
import { go, replaceAddress } from "../nav";
import { aboutText, useClock, whenIn } from "./clock";
import { brandStyle, Ghosts, IconBack, IconPin, initial, LangSwitch, lost, Nothing, Reach, Rests, Sheet, Stepper, Toast, TopBar, Translated, useLang, useTitle, useUnsaid, useWide } from "./common";
import { confetti } from "./confetti";
import { tick as felt } from "./haptic";
import { pushCan, PushToggle } from "./push";
import { readySound, ringTurn, useSoundReady } from "./sound";
import { Stamp, TicketHead } from "./Ticket";

const MINUTE = 60_000;

/** How often the page a number is taken on reads the line again. */
const LINE_AGAIN = 20_000;
const TROUBLES: Partial<Record<string, Key>> = { free: "lnErrFree", shut: "lnShut", off: "lnOff", many: "lnErrMany", people: "lnErrPeople", name: "needName", phone: "needPhone", limit: "limit", network: "netDown" };

export function LineView({ slug, query }: { slug: string; query: URLSearchParams }) {
  useLang();
  const [page, setPage] = useState<BookPage | null>(() => {
    // (opened by its address: the shop's line came inside the page)
    const sent = getBook.kept(slug) ? null : booted<BookPage>(`/shops/${slug}/booking`);
    return sent ? getBook.seed(sent, slug) : getBook.kept(slug);
  });
  const [trouble, setTrouble] = useState<Key | null>(null);
  useTitle(page ? `${t("lineTake")} · ${page.shop.name}` : t("lineTake"));
  // (this phone waits here already: the code on the door scanned again leads to its number)
  const held = useMemo(() => numbersNow().find((one) => one.shop.slug === slug), [slug]);
  const load = () =>
    getBook(slug).then(setPage, (e) => {
      const why = e instanceof ApiFail ? e.code : "failed";
      if (why === "off" || why === "notfound") setPage(null);
      setTrouble(why === "off" || why === "notfound" ? "lnOff" : why === "network" ? "netDown" : "failed");
    });
  useLayoutEffect(() => {
    if (held) go(`${BASE}/q/${held.code}`, { replace: true });
  }, []);
  useEffect(() => {
    if (held) return;
    void load();
    const again = () => void (document.hidden || load());
    const timer = setInterval(again, LINE_AGAIN);
    document.addEventListener("visibilitychange", again);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", again);
    };
  }, [slug]);
  if (!page || held)
    return (
      <div class="page page-grouped page-room page-mid" data-waiting={trouble ? undefined : ""}>
        <TopBar />
        {trouble ? <NoLine slug={slug} say={t(trouble)} onAgain={lost(trouble) && load} /> : <Ghosts kind="list" />}
      </div>
    );
  return page.line ? <Take page={page} line={page.line} asked={query.get("kind")} onAgain={load} /> : <Closed page={page} />;
}

/** No number to be had: why, and what can be done instead. */
function NoLine({ slug, say, book = false, onAgain }: { slug: string; say: string; book?: boolean; onAgain?: false | (() => unknown) }) {
  return (
    <Nothing say={say} onAgain={onAgain}>
      {book && (
        <a class="btn btn-primary" href={`${BASE}/s/${slug}/book`}>
          {t("bookTimes")}
        </a>
      )}
      <a class="btn btn-quiet" href={`${BASE}/s/${slug}`}>
        {t("toShop")}
      </a>
    </Nothing>
  );
}
function Closed({ page: { plan, shop, now } }: { page: BookPage }) {
  const hours = openAt(plan, now);
  const say = lineOpen(plan, now) === "off" ? t("lnOff") : hours.open ? t("lnShut") : hours.next !== null ? t("lnClosed", { when: whenIn(hours.next, now) }) : t("lnOff");
  return (
    <div class="page page-grouped page-room page-mid">
      <TopBar />
      <NoLine slug={shop.slug} say={say} book />
    </div>
  );
}

/** The sheet a number is taken on: what for, how many people, and a name to call. */
function Take({ page, line, asked, onAgain }: { page: BookPage; line: NonNullable<BookPage["line"]>; asked: string | null; onAgain: () => Promise<void> }) {
  const { plan, shop } = page;
  const saidOf = (id: string) => line.find((one) => one.kind === id);
  const [picked, setPicked] = useState(() => (plan.kinds.find((one) => one.id === asked) ?? plan.kinds.find((one) => !saidOf(one.id)?.free) ?? plan.kinds[0]).id);
  const kind = plan.kinds.find((one) => one.id === picked) ?? plan.kinds[0];
  const free = saidOf(kind.id)?.free === true;
  const me = useMemo(savedMe, []);
  const [people, setPeople] = useState(0);
  const [name, setName] = useState(me.name);
  const [phone, setPhone] = useState(me.phone);
  const [whoOpen, setWhoOpen] = useState(() => !me.name.trim() || !phoneDigits(me.phone));
  const [problems, setProblems] = useState<{ name?: string; phone?: string; form?: string }>({});
  useUnsaid(() => setProblems({}));
  const [busy, setBusy] = useState(false);
  const wide = useWide();
  const form = useRef<HTMLFormElement>(null);
  // (sent again after its answer was lost: the same number, not a second one)
  const key = useRef(newKey());

  const turnBack = (found: typeof problems) => {
    if (found.name || found.phone) setWhoOpen(true);
    setProblems(found);
    requestAnimationFrame(() => {
      const field = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      field?.focus({ preventScroll: true });
      (field ?? form.current?.querySelector('[role="alert"]'))?.scrollIntoView({ block: "center" });
    });
  };
  async function submit(event: Event) {
    event.preventDefault();
    if (busy || free) return;
    // (this tap is what lets the next page ring)
    readySound();
    const found = { ...(name.trim() ? {} : { name: t("needName") }), ...(phoneDigits(phone) ? {} : { phone: t("needPhone") }) };
    if (Object.keys(found).length) return turnBack(found);
    setBusy(true);
    setProblems({});
    saveMe({ ...me, name: name.trim(), phone });
    try {
      const got = await takeNumber(shop.slug, { key: key.current, kind: kind.id, people, name: name.trim(), phone });
      rememberNumber(got);
      getNumber.seed(got, got.ticket.code, got.ticket.tail);
      go(`${BASE}/q/${got.ticket.code}?new=1`, { replace: true });
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      if (why !== "network") key.current = newKey();
      setBusy(false);
      if (why === "name" || why === "phone") return turnBack({ [why]: t(TROUBLES[why]!) });
      turnBack({ form: t(TROUBLES[why] ?? "failed") });
      if (why === "free" || why === "shut" || why === "off" || why === "kind") await onAgain();
    }
  }
  const all = line.every((one) => !one.free);
  // (on a computer it's under who's coming, beside the rest: T99)
  const foot = (
    <>
      {problems.form && (
        <p class="problem center" role="alert">
          {problems.form}
        </p>
      )}
      {!free && (
        <div class="dock">
          <button type="submit" class="btn btn-primary btn-block" disabled={busy} aria-busy={busy}>
            {busy ? t("placing") : t("lnGo")}
          </button>
        </div>
      )}
    </>
  );
  return (
    <form class="page page-with-dock page-grouped page-room page-form" onSubmit={submit} noValidate ref={form}>
      <header class="bar">
        <a class="bar-back" href={`${BASE}/s/${shop.slug}`} data-back="">
          <IconBack />
          {t("back")}
        </a>
        <h1 class="bar-brand">{t("lineTake")}</h1>
        <LangSwitch />
      </header>

      <Rests away={shop.away} now={page.now} />
      <div class="checkout-ticket" style={brandStyle(shop.look.color)}>
        <div class="ticket-head">
          <TicketHead name={shop.name} logo={shop.look.logo} />
        </div>
        <section class="checkout-part" aria-labelledby="line-what">
          <h2 class="panel-title" id="line-what">
            {plan.live && all ? t("bookFullNow") : t("lnWhat")}
          </h2>
          <div class="book-kinds" role="group" aria-labelledby="line-what">
            {plan.kinds.map((one) => {
              const said = saidOf(one.id);
              return (
                <button
                  type="button"
                  key={one.id}
                  class="book-kind"
                  aria-pressed={one.id === kind.id}
                  onClick={() => {
                    felt();
                    setPicked(one.id);
                    if (one.seats && people > one.seats) setPeople(one.seats);
                    setProblems({});
                  }}
                >
                  <span class="book-kind-what">
                    <strong>{one.name}</strong>
                    {one.note && <span class="hint">{one.note}</span>}
                  </span>
                  <span class="book-kind-end">
                    {said?.free ? (
                      <span class="chip chip-good">{t("lnFree")}</span>
                    ) : (
                      <>
                        <strong>{said?.n ? t("lineWaiting", { n: said.n }) : t("lineNobody")}</strong>
                        {!!said?.about && <span class="hint">{t("lineAbout", { time: aboutText(said.about) })}</span>}
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          {free && (
            <div class="book-none" role="status">
              <p>{t("lnFreeLead", { name: kind.name })}</p>
              <a class="btn btn-quiet" href={`${BASE}/s/${shop.slug}/book?kind=${kind.id}`}>
                {t("bookTimes")}
              </a>
            </div>
          )}
        </section>

        {!free && (
          <section class="checkout-part" aria-labelledby="line-who">
            <h2 class="panel-title" id="line-who">
              {t("lnWho")}
            </h2>
            {shop.demo && (
              <p class="demo-note" role="note">
                {t("lnDemo")}{" "}
                {whoOpen && (
                  <button
                    type="button"
                    class="link-btn"
                    onClick={() => {
                      setName(t("demoName"));
                      setPhone(`604555${String(100 + Math.floor(Math.random() * 100)).padStart(4, "0")}`);
                      setProblems({});
                    }}
                  >
                    {t("demoFill")}
                  </button>
                )}
              </p>
            )}
            {kind.seats !== 1 && (
              <div class="book-long">
                <span>
                  <span class="field-label">{t("lnPeople")}</span>
                  {kind.seats > 1 && <span class="hint">{t("lnSeats", { n: kind.seats })}</span>}
                </span>
                <Stepper text={String(people || "–")} lessLabel={t("lnFewer")} moreLabel={t("lnMore")} onLess={() => setPeople(Math.max(0, people - 1))} onMore={() => setPeople(people + 1)} canLess={people > 0} canMore={people < (kind.seats || 99)} large />
              </div>
            )}
            {whoOpen ? (
              <>
                <label class="field">
                  <span class="field-label">{t("name")}</span>
                  <input type="text" name="name" maxLength={30} autocomplete="name" placeholder={t("namePlaceholder")} value={name} aria-invalid={problems.name ? "true" : undefined} onInput={(event) => (setName(event.currentTarget.value), setProblems(({ name: _n, ...rest }) => rest))} />
                  {problems.name && <span class="problem">{problems.name}</span>}
                </label>
                <label class="field">
                  <span class="field-label">{t("phone")}</span>
                  <input type="tel" name="phone" inputMode="tel" maxLength={24} autocomplete="tel" placeholder={t("phonePlaceholder")} value={phone} aria-invalid={problems.phone ? "true" : undefined} onInput={(event) => (setPhone(event.currentTarget.value), setProblems(({ phone: _p, ...rest }) => rest))} />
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
            <p class="hint">{t("lnHow")}</p>
            {wide && foot}
          </section>
        )}
        <Translated of={[shop.name, ...plan.kinds.flatMap((one) => [one.name, one.note])]} />
      </div>

      {(!wide || free) && foot}
    </form>
  );
}

// ---------- the number itself ----------

/** How often a number is looked at again; an example shop's line moves by itself, in seconds. */
const LOOK_AGAIN = 12_000;
const LOOK_AGAIN_DEMO = 2_000;

/** Everyone still before this number, a figure each, and the number itself at the end: as one goes in, the rest step up. */
const FIGURES = 7;
function Queue({ no, ahead }: { no: number; ahead: number }) {
  const shown = Math.min(ahead, FIGURES);
  const most = useRef(shown);
  most.current = Math.max(most.current, shown);
  return (
    <div class="queue" aria-hidden="true">
      {ahead > FIGURES && <span class="queue-more">+{ahead - FIGURES}</span>}
      {Array.from({ length: most.current }, (_, at) => (
        <i key={at} class="queue-one" data-in={at < most.current - shown ? "" : undefined} />
      ))}
      <b class="queue-me">{no}</b>
    </div>
  );
}

export function NumberView({ code, fresh }: { code: string; fresh: boolean }) {
  useLang();
  useSoundReady();
  const [tail, setTail] = useState(numberTail(code) ?? "");
  const [typed, setTyped] = useState("");
  const [page, setPage] = useState<LinePage | null>(() => (tail ? getNumber.kept(code, tail) : null));
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const big = useRef<HTMLElement>(null);
  const shown = useRef(page);
  shown.current = page;

  /** As it stands now: kept, shown, and rung for when it's just been called. */
  const took = (got: LinePage) => {
    const before = shown.current?.ticket.status;
    setPage(got);
    rememberNumber(got);
    if (before === "waiting" && got.ticket.status === "called") {
      ringTurn();
      confetti(big.current);
    }
  };
  async function open(withTail: string) {
    setBusy(true);
    setProblem(null);
    try {
      took(await getNumber(code, withTail));
      setTail(withTail);
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      setProblem(t(why === "notfound" ? "lnTailWrong" : why === "locked" ? "tailLocked" : why === "limit" ? "limit" : why === "network" ? "netDown" : "failed"));
      if (why === "notfound") setTail("");
    }
    setBusy(false);
  }
  useLayoutEffect(() => {
    if (fresh) replaceAddress(location.pathname);
    if (tail) void open(tail);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const status = page?.over ? "over" : page?.ticket.status;
  const live = !!tail && (status === "waiting" || status === "called");
  const demo = page?.shop.demo === true;
  // (passed over: the desk may put them back)
  const looked = live || (!!tail && status === "gone");
  useEffect(() => {
    if (!looked) return;
    const again = () => void (document.hidden || getNumber(code, tail).then(took, () => undefined));
    const timer = setInterval(again, demo ? LOOK_AGAIN_DEMO : LOOK_AGAIN);
    document.addEventListener("visibilitychange", again);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", again);
    };
  }, [looked, tail, demo]);
  const now = useClock(page?.now ?? Date.now(), 5_000);
  const no = page ? t("lineNo", { n: page.ticket.no }) : "";
  // (in the tab's title too: the phone's list of tabs says when it's time)
  useTitle(!page ? t("lnTailTitle") : status === "called" ? `${t("lineTurn")} · ${no}` : status === "waiting" ? `${page.ahead ? t("lineAhead", { n: page.ahead }) : t("lineNext")} · ${no}` : no);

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
              else setProblem(t("lnTailWrong"));
            }}
          >
            <h1 class="panel-title">{t("lnTailTitle")}</h1>
            <label class="field">
              <span class="field-label">{t("lnTailLabel")}</span>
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

  const { ticket, shop, ahead, about } = page;
  const until = (ticket.calledAt ?? now) + page.hold * MINUTE;
  const past = !live;
  const say: Record<NonNullable<typeof status>, [string, ComponentChildren]> = {
    waiting: [ahead ? t("lnAhead", { n: ahead }) : t("lineNext"), !ahead ? t("lnNextLine") : about ? t("lnAbout", { time: aboutText(about) }) : t("lnNoGuess")],
    called: [t("lineTurn"), now < until ? t("lnCalledLine", { n: ticket.no, time: clockText(until) }) : t("lnLateLine")],
    seated: [t("lnSeated"), ""],
    left: [t("lnLeft"), ""],
    gone: [t("lnGone"), t("lnGoneLine")],
    over: [t("lnOver"), t("lnOverLine")],
  };
  const [title, line] = say[status!];
  const people = ticket.people > 1 ? t("lnPeopleN", { n: ticket.people }) : ticket.people === 1 ? t("lnPeopleOne") : "";
  return (
    <>
      {shop.demo && (
        <div class="demo-banner" role="note">
          <p>{t("lnDemo")}</p>
          <a class="demo-link" href={lookHref(shop.slug, `/s/${shop.slug}/bookings`)}>
            {t("lnDemoLook")}
          </a>
        </div>
      )}
      <div class="page page-grouped page-room page-mid">
        <TopBar />
        <section class="hero receipt-head">
          <div class="stage" data-state={status === "called" || status === "seated" ? "done" : past ? "gone" : undefined} aria-live={status === "called" ? "assertive" : "polite"}>
            <h1 class="stage-title" key={title}>
              {title}
            </h1>
            {line && <p class="stage-line">{line}</p>}
          </div>
        </section>

        <div class="ticket-out" data-new={fresh && !navigator.webdriver ? "" : undefined}>
          <section class={past ? "ticket ticket-over" : "ticket"} data-called={status === "called" ? "" : undefined} style={brandStyle(shop.color)} aria-label={t("lnTicket", { n: ticket.no })}>
            <div class="ticket-top">
              <a class="ticket-head" href={`${BASE}/s/${shop.slug}`}>
                <TicketHead name={shop.name} logo={shop.logo} />
              </a>
              <div class="line-face">
                <span class="line-yours">{t("lineYours")}</span>
                <strong class="line-no" ref={big}>
                  {ticket.no}
                </strong>
                <span class="line-what">{[ticket.what, people].filter(Boolean).join(" · ")}</span>
              </div>
            </div>
            <div class="ticket-foot">
              {status === "waiting" && <Queue no={ticket.no} ahead={ahead} />}
              {status === "called" && (
                <span class="line-hold" aria-hidden="true">
                  <i style={{ "--left": Math.min(1, Math.max(0, (until - now) / (page.hold * MINUTE))) }} />
                </span>
              )}
              <p class="ticket-who">
                {ticket.name} · ···· {ticket.tail}
              </p>
              <p class="hint">
                {t("lnTaken", { time: clockText(ticket.createdAt) })} · <span class="code">{ticket.code}</span>
              </p>
              {status === "seated" && <Stamp word={t("lnSat")} />}
              {(status === "gone" || status === "left" || status === "over") && <Stamp word={t(status === "gone" ? "lnMissed" : status === "left" ? "lnGaveUp" : "lnEnded")} bad />}
            </div>
          </section>
        </div>

        {status === "waiting" && !shop.demo && (pushCan() === "yes" ? <PushToggle where={{ kind: "line", code: ticket.code, tail }} label={t("lnPush")} say={setToast} /> : <p class="hint center">{t("lnKeep")}</p>)}
        {live && (
          <div class="book-acts">
            {status === "waiting" && (
              <a class="btn btn-quiet" href={`${BASE}/`}>
                {t("lnBrowse")}
              </a>
            )}
            {page.address && (
              <a class="btn btn-quiet" href={mapUrl(whereTo(page.address) || page.address)} target="_blank" rel="noopener noreferrer">
                <IconPin size={18} />
                {t("directions")}
              </a>
            )}
          </div>
        )}
        {(shop.contact || shop.look.wechat || shop.look.phone) && (
          <section class="panel">
            <Reach look={shop.look} contact={shop.contact} heading="h2" />
          </section>
        )}
        {live && (
          <button type="button" class="btn btn-quiet" onClick={() => setAsking(true)}>
            {t("lnLeave")}
          </button>
        )}
        {past && status !== "seated" && (
          <a class="btn btn-primary btn-block" href={`${BASE}/s/${shop.slug}/line?kind=${ticket.kind}`}>
            {t("lnAgain")}
          </a>
        )}
        <a class="link-btn center" href={`${BASE}/s/${shop.slug}`}>
          {t("toShop")}
        </a>

        {asking && (
          <Sheet
            title={t("lnLeaveAsk")}
            onClose={() => setAsking(false)}
            footer={
              <div class="row">
                <button type="button" class="btn btn-quiet grow" onClick={() => setAsking(false)}>
                  {t("lnStay")}
                </button>
                <button
                  type="button"
                  class="btn btn-danger"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      took(await leaveLine(code, tail));
                    } catch (e) {
                      setToast(t(failWord(e)));
                      if (e instanceof ApiFail && e.code !== "network") void open(tail);
                    }
                    setBusy(false);
                    setAsking(false);
                  }}
                >
                  {t("lnLeave")}
                </button>
              </div>
            }
          >
            <p>{t("lnLeaveBody")}</p>
          </Sheet>
        )}
        <Toast text={toast} />
      </div>
    </>
  );
}

came("line", { LineView, NumberView });
