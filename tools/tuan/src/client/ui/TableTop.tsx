// 桌码 (T91): a table's own page (/tuan/s/<shop>/<x7k2-pool-3>), by the code on it, for whoever plays there. The
// table is at the top as it is in the room, its number on a ball (or a door, or a tent): how long they've had it and
// what that comes to so far. Under it what they may want: somebody to come, more time, the bill, something to drink.
// One tap tells the desk, and the page says when it's on its way and when it's there. Nobody signs in, and it knows
// nobody's name. It comes in a script of its own with its words (i18n-table.ts), the first time it's wanted
// (main.tsx). The desk's side is ui/BoardWants.tsx, on its board; the codes are drawn in ui/TableSetup.tsx.
import "../i18n-table";
import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { TablePage } from "../../api";
import { BASE } from "../../base";
import { billOf, withExtras, type BookingUnit, type Extra } from "../../engine/booking";
import { ORDER_EACH, type WantWhat } from "../../engine/table";
import { ApiFail, ask, booted, newKey } from "../api";
import { came } from "../came";
import { clockText, getLang, type Key, said, t } from "../i18n";
import { lookHref } from "../look";
import { spanText, useClock } from "./clock";
import { Ghosts, IconBell, IconCheck, IconClock, IconDown, IconPlus, lost, money, Nothing, Stepper, svg, Toast, TopBar, Translated, useLang, useTitle } from "./common";
import { confetti } from "./confetti";
import { tick as felt } from "./haptic";
import { ReviewForm } from "./ReviewForm";

/** How often it's read again: sooner while something is on its way. */
const LOOK_AGAIN = 12_000;
const LOOK_SOON = 5_000;
/** So near its end the page counts the minutes left, and more time is one lit tap away. */
const SOON_MS = 15 * 60_000;
/** At an example shop what's asked for comes by itself, this soon. */
const DEMO_BRINGS = 5_000;

type Want = TablePage["wants"][number];
const PLACES: Record<BookingUnit, Key> = { table: "tbTable", desk: "tbDesk", room: "tbRoom", court: "tbCourt", seat: "tbSeat" };
const TROUBLES: Partial<Record<string, Key>> = { out: "tbErrOut", many: "tbErrMany", limit: "limit", network: "netDown", off: "tbGone", notfound: "tbGone" };
/** "可乐 ×2、花生 ×1" */
export const linesText = (lines: readonly Extra[]): string => lines.map((one) => `${said(one.name)} ×${one.n}`).join(getLang() === "zh" ? "、" : ", ");

export function TableView({ slug, spot }: { slug: string; spot: string }) {
  useLang();
  const path = `/shops/${slug}/table/${spot}`;
  const [page, setPage] = useState<TablePage | null>(() => booted<TablePage>(path));
  const [trouble, setTrouble] = useState<Key | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  /** 示例店: what was asked for there is kept on this phone, and comes by itself */
  const [played, setPlayed] = useState<Want[]>([]);
  const shown = useRef(page);
  shown.current = page;

  /** As it stands now, and what has just been brought said out loud. */
  const took = (got: TablePage) => {
    const before = shown.current;
    setPage(got);
    setTrouble(null);
    const settled = got.wants.find((one) => one.status !== "new" && before?.wants.some((had) => had.id === one.id && had.status === "new"));
    if (settled) tell(settled);
    if (before?.stay && !got.stay && got.over) confetti(document.querySelector(".felt"));
  };
  const tell = (one: Want) => {
    if (one.what === "order") setToast(t(one.status === "done" ? "tbHereSay" : "tbNoneSay", { list: linesText(one.lines) }));
  };
  const load = () =>
    ask<TablePage>(path).then(took, (e) => {
      const why = e instanceof ApiFail ? e.code : "failed";
      if (why === "off" || why === "notfound") setPage(null);
      if (why === "off" || why === "notfound" || !shown.current) setTrouble(TROUBLES[why] ?? "failed");
    });
  const wants = page ? [...played, ...page.wants] : [];
  const waiting = wants.some((one) => one.status === "new");
  const demo = page?.shop.demo === true;
  useEffect(() => {
    if (!page) void load();
  }, [path]);
  useEffect(() => {
    const again = () => void (document.hidden || load());
    const timer = setInterval(again, waiting && !demo ? LOOK_SOON : LOOK_AGAIN);
    document.addEventListener("visibilitychange", again);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", again);
    };
  }, [path, waiting && !demo]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  const place = page ? t(PLACES[page.unit], { n: page.label }) : "";
  useTitle(page ? `${place} · ${page.shop.name}` : null);

  /** Something asked for: true once the shop has it. `key`: the same one until then, so a lost answer doesn't ask twice. */
  async function send(key: string, what: WantWhat, lines: { id: string; n: number }[] = []): Promise<boolean> {
    felt();
    try {
      const got = await ask<TablePage>(path, { method: "POST", body: { key, what, lines } });
      const [made] = got.wants;
      if (!demo) took(got);
      else if (made) {
        setPlayed((had) => [made, ...had]);
        setTimeout(() => {
          const done: Want = { ...made, status: "done", updatedAt: made.createdAt + DEMO_BRINGS };
          setPlayed((had) => had.map((one) => (one.id === made.id ? done : one)));
          tell(done);
        }, DEMO_BRINGS);
      }
      return true;
    } catch (e) {
      const why = e instanceof ApiFail ? e.code : "failed";
      if (why === "out" || why === "off" || why === "notfound") await load();
      setToast(t(TROUBLES[why] ?? "failed"));
      return false;
    }
  }

  /** (T100) How it was, once their bill is closed: which visit, by when that was. */
  const review = async (at: number, { stars, words }: { stars: number; words: string }) => took(await ask<TablePage>(path, { method: "POST", body: { key: newKey(), what: "review", at, stars, words } }));

  if (!page)
    return (
      <div class="page page-grouped page-room page-mid" data-waiting={trouble ? undefined : ""}>
        <TopBar />
        {trouble ? (
          <Nothing say={t(trouble)} onAgain={lost(trouble) && load}>
            <a class="btn btn-quiet" href={`${BASE}/s/${slug}`}>
              {t("tbShop")}
            </a>
          </Nothing>
        ) : (
          <Ghosts kind="list" />
        )}
      </div>
    );
  return (
    <>
      {demo && (
        <div class="demo-banner" role="note">
          <p>{t("tbDemo")}</p>
          <a class="demo-link" href={lookHref(slug, `/s/${slug}/bookings`)}>
            {t("tbDemoLook")}
          </a>
        </div>
      )}
      <Table page={page} place={place} wants={wants} played={played} onSend={send} onReview={review} onSay={setToast} />
      <Toast text={toast} />
    </>
  );
}

function Table({ page, place, wants, played, onSend, onReview, onSay }: { page: TablePage; place: string; wants: readonly Want[]; played: readonly Want[]; onSend: (key: string, what: WantWhat, lines?: { id: string; n: number }[]) => Promise<boolean>; onReview: (at: number, review: { stars: number; words: string }) => Promise<void>; onSay: (say: string) => void }) {
  const { shop, stay, over, menu, rule } = page;
  const now = useClock(page.now, 1000);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const key = useRef(newKey());

  // (at an example shop what's been brought is on this phone's bill only)
  const extras = useMemo(() => played.filter((one) => one.what === "order" && one.status === "done").reduce((sum, one) => withExtras(sum, one.lines), stay?.extras ?? []), [stay, played]);
  const bill = stay && billOf({ ...stay, hereAt: stay.since, doneAt: null, extras }, now, rule);
  const picked = menu.filter((one) => !one.out && cart[one.id]);
  const sum = picked.reduce((all, one) => all + one.price * cart[one.id], 0);
  const put = (id: string, n: number) => {
    felt();
    setCart((had) => ({ ...had, [id]: n }));
  };
  const asked = (what: WantWhat) => wants.some((one) => one.what === what && one.status === "new");
  const left = stay && stay.until !== null ? stay.until - now : null;
  const soon = left !== null && left <= SOON_MS;

  async function order() {
    if (busy || !picked.length) return;
    setBusy(true);
    const sent = await onSend(key.current, "order", picked.map((one) => ({ id: one.id, n: cart[one.id] })));
    setBusy(false);
    if (!sent) return;
    key.current = newKey();
    setCart({});
    onSay(t("tbSent"));
    scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  async function want(what: WantWhat) {
    // (said already: it's on its way)
    if (asked(what) || (await onSend(newKey(), what))) onSay(t("tbAskedSay"));
  }

  return (
    <div class={picked.length ? "page page-grouped page-with-dock page-room page-mid" : "page page-grouped page-room page-mid"}>
      <TopBar />
      <section class="felt" data-unit={page.unit} data-state={stay ? "on" : over ? "over" : page.live ? "idle" : undefined} aria-label={place}>
        <div class="felt-cloth">
          <div class="felt-head">
            <Token unit={page.unit} label={page.label} />
            <div>
              <h1>{place}</h1>
              <p>{[said(page.what), said(shop.name)].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          {stay && bill ? (
            <>
              <Clock ms={now - stay.since} />
              {bill.amount !== null && (
                <details class="felt-check">
                  <summary>
                    {t("tbSoFar", { m: money(bill.amount) })}
                    <IconDown size={18} />
                  </summary>
                  <ul>
                    {bill.time !== null && (
                      <li>
                        <span>{[t("tbTime"), spanText(bill.minutes), bill.billed !== bill.minutes && t("tbBilled", { time: spanText(bill.billed) })].filter(Boolean).join(" · ")}</span>
                        <span>{money(bill.time)}</span>
                      </li>
                    )}
                    {extras.map((one) => (
                      <li key={`${one.name}/${one.price}`}>
                        <span>{linesText([one])}</span>
                        <span>{money(one.price * one.n)}</span>
                      </li>
                    ))}
                  </ul>
                  <p>{t("tbPay")}</p>
                </details>
              )}
              <p class="felt-line">
                {soon && <strong>{left < -60_000 ? t("tbPast", { n: Math.round(-left / 60_000) }) : t("tbLeft", { n: Math.max(0, Math.ceil(left / 60_000)) })}</strong>}
                {[t("tbSince", { time: clockText(stay.since) }), stay.until !== null && t("tbUntil", { time: clockText(stay.until) }), page.next !== null && t("tbNext", { time: clockText(page.next) })].filter(Boolean).join(" · ")}
              </p>
              {stay.until !== null && <span class="felt-bar" data-soon={soon ? "" : undefined} style={{ "--done": Math.min(1, Math.max(0, (now - stay.since) / Math.max(1, stay.until - stay.since))) }} aria-hidden="true" />}
            </>
          ) : over ? (
            <>
              <p class="felt-say">{t("tbOver")}</p>
              {over.amount !== null && <p class="felt-sum">{money(over.amount)}</p>}
              <p class="felt-line">{t("tbOverLine", { time: spanText(over.minutes) })}</p>
            </>
          ) : (
            <>
              <p class="felt-say">{t(page.live ? "tbIdle" : "tbOpen")}</p>
              {page.live && <p class="felt-line">{t("tbIdleLine")}</p>}
            </>
          )}
        </div>
      </section>

      {over && !stay ? (
        <>
          <ReviewForm of={`${shop.slug}.${over.at}`} mine={over.stars ? { stars: over.stars, words: "", reply: "", photos: [] } : null} may={over.stars === null} ask="reviewAskVisit" send={(review) => onReview(over.at, review)} />
          <a class="btn btn-quiet btn-block" href={`${BASE}/s/${shop.slug}/book`}>
            {t("tbOverBook")}
          </a>
        </>
      ) : (
        <>
          <div class="table-asks" role="group" aria-label={t("tbOpen")}>
            <Ask what="tbHelp" on={asked("help")} icon={<IconBell />} onAsk={() => void want("help")} />
            {stay && stay.until !== null && <Ask what="tbMore" on={asked("more")} lit={soon} icon={<IconClock size={20} />} onAsk={() => void want("more")} />}
            {(stay || !page.live) && <Ask what="tbBill" on={asked("bill")} icon={svg(20, <path d="M6 3.500h12v17l-2.400-1.700-2.400 1.700-2.400-1.700-2.400 1.700L6 20.500zM9.500 8.500h5M9.500 12.500h5" />, 2)} onAsk={() => void want("bill")} />}
          </div>
          <Wanted wants={wants.filter((one) => one.what === "order")} />
          {menu.length > 0 && (
            <section class="panel" aria-labelledby="table-menu">
              <h2 class="panel-title" id="table-menu">
                {t("tbMenu")}
              </h2>
              <ul class="table-menu">
                {menu.map((one) => {
                  const n = cart[one.id] ?? 0;
                  const name = said(one.name);
                  return (
                    <li key={one.id} data-out={one.out ? "" : undefined}>
                      <span>
                        <strong>{one.name}</strong>
                        <span class="hint">{money(one.price)}</span>
                      </span>
                      {one.out ? (
                        <span class="hint">{t("tbSoldOut")}</span>
                      ) : n ? (
                        <Stepper text={String(n)} lessLabel={t("tbLess", { name })} moreLabel={t("tbPlus", { name })} onLess={() => put(one.id, n - 1)} onMore={() => put(one.id, n + 1)} canMore={n < ORDER_EACH} arrives />
                      ) : (
                        <button type="button" class="add" aria-label={t("tbAdd", { name })} onClick={() => put(one.id, 1)}>
                          <IconPlus size={18} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}
      <a class="link-btn center" href={`${BASE}/s/${shop.slug}`}>
        {t("tbShop")}
      </a>
      <Translated of={[shop.name, page.what, ...menu.map((one) => one.name)]} />
      {picked.length > 0 && (
        <div class="dock">
          <button type="button" class="btn btn-primary btn-block" disabled={busy} aria-busy={busy} onClick={() => void order()}>
            {busy ? t("tbSending") : t("tbSend", { place, m: money(sum) })}
          </button>
        </div>
      )}
    </div>
  );
}

/** Its number, on what it's on in such a place: a ball, a door's plate, a tent on the table. */
function Token({ unit, label }: { unit: BookingUnit; label: string }) {
  // (as the balls are: one to eight whole, nine to fifteen with a band, and round again)
  const n = (((Number(/\d+/.exec(label)?.[0] ?? 8) || 8) - 1) % 15) + 1;
  return (
    <span class="token" data-unit={unit} data-ball={unit === "table" ? (n > 8 ? n - 8 : n) : undefined} data-band={unit === "table" && n > 8 ? "" : undefined} aria-hidden="true">
      <b data-long={label.length > 2 ? "" : undefined}>{label}</b>
    </span>
  );
}

/** How long they've had it, running: "1:24:07", the seconds small. */
function Clock({ ms }: { ms: number }) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  return (
    <p class="felt-clock" role="timer" aria-label={spanText(Math.floor(seconds / 60))}>
      <span aria-hidden="true">
        {Math.floor(seconds / 3600)}:{two(Math.floor(seconds / 60) % 60)}
        <small>:{two(seconds % 60)}</small>
      </span>
    </p>
  );
}

/** Something to ask for with one tap; asked, it says so until somebody has seen to it. */
function Ask({ what, on, lit = false, icon, onAsk }: { what: Key; on: boolean; /** likely what's wanted now */ lit?: boolean; icon: ComponentChildren; onAsk: () => void }) {
  return (
    <button type="button" class="table-ask" aria-pressed={on} data-lit={lit && !on ? "" : undefined} onClick={onAsk}>
      <span class="table-ask-icon" aria-hidden="true">
        {on ? <IconCheck size={20} /> : icon}
      </span>
      <strong>{t(what)}</strong>
      {on && <span class="table-ask-say">{t("tbAsked")}</span>}
    </button>
  );
}

const STATES: Record<Want["status"], [Key, string]> = { new: ["tbComing", "chip chip-new"], done: ["tbHere", "chip chip-good"], no: ["tbNone", "chip chip-bad"] };
/** What was ordered since they came, and where it is, the newest first. */
function Wanted({ wants }: { wants: readonly Want[] }) {
  if (!wants.length) return null;
  return (
    <section class="panel" aria-labelledby="table-wanted" aria-live="polite">
      <h2 class="panel-title" id="table-wanted">
        {t("tbWanted")}
      </h2>
      <ul class="table-wanted">
        {wants.map((one) => (
          <li key={one.id}>
            <span>
              <strong>{linesText(one.lines)}</strong>
              <span class="hint">{clockText(one.createdAt)}</span>
            </span>
            <span class={STATES[one.status][1]} key={one.status}>
              {t(STATES[one.status][0])}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

came("table", { TableView, linesText });
