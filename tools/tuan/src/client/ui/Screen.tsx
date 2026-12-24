// 店里的大屏 (T87; Steve, 2026-12-21: 朋友的台球厅，人来了没位置), for a TV on the wall or an old tablet by the
// door: which tables are free, the number the desk calls (with a chime, and read out loud), how many wait,
// and the code to scan. /tuan/my/s/<shop>/screen, or /tuan/s/<shop>/screen typed on the TV; nobody signs in
// for it, and it says numbers only (src/engine/screen.ts). It fills whatever it's on: it's laid out once,
// for a screen lying down and for one standing, and drawn as large as fits. On a phone it's a page to scroll.
import { also } from "../i18n-screen";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { ScreenPage } from "../../api";
import { BASE } from "../../base";
import { labelOf, openAt, priceAt, spareNow } from "../../engine/booking";
import { newCalls, tilesOf, type ScreenCall } from "../../engine/screen";
import { clockOf } from "../../engine/slots";
import { ApiFail, lookAgain, photoUrl, session } from "../api";
import { getLang, t } from "../i18n";
import { aboutText, priceLine, unitCount, useClock, whenIn } from "./BookCard";
import { brandStyle, CopyButton, initial, LangSwitch, Sheet, Skeleton, useLang, useTitle } from "./common";
import { notes, readySound } from "./sound";
import { QrCode } from "./Ticket";

const MINUTE = 60_000;
/** How often it looks: while people wait or are called, with nobody waiting, while the shop's shut, and until it has something to show. */
const LOOK = { line: 8_000, quiet: 25_000, shut: 60_000, first: 5_000 };
/** Its keys (full screen, the language, the way back) go out of sight when nobody has touched it for this long. */
const KEYS_MS = 6_000;
/** As many of the waiting numbers as it writes out. */
const WAITING_SHOWN = 14;

/** Which way the screen lies, and how much larger than it's laid out it's drawn (1280 × 720 lying down, 720 × 1080 standing). */
type Lies = "wide" | "tall" | "phone";
function useFit(): { lies: Lies; k: number } {
  const fit = (): { lies: Lies; k: number } => {
    const [w, h] = [innerWidth, innerHeight];
    if (Math.min(w, h) < 560) return { lies: "phone", k: 1 };
    return h > w ? { lies: "tall", k: Math.min(w / 720, h / 1080) } : { lies: "wide", k: Math.min(w / 1280, h / 720) };
  };
  const [now, set] = useState(fit);
  useEffect(() => {
    const again = () => set(fit());
    addEventListener("resize", again);
    return () => removeEventListener("resize", again);
  }, []);
  return now;
}

/** A screen that's looked at and never touched stays on, where the browser can keep it on. */
function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const take = () => {
      if (!document.hidden) void navigator.wakeLock?.request("screen").then((got) => (lock = got), () => undefined);
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      document.removeEventListener("visibilitychange", take);
      void lock?.release().catch(() => undefined);
    };
  }, []);
}

/** Lines said out loud one after another, each in its language, by the voices the screen has (none for a language: it goes unsaid). */
function speak(lines: [lang: "zh-CN" | "en-CA", text: string][]) {
  const { speechSynthesis } = window;
  if (!speechSynthesis) return;
  const voices = speechSynthesis.getVoices();
  for (const [lang, text] of lines) {
    const voice = voices.find((one) => one.lang.replace("_", "-") === lang) ?? voices.find((one) => one.lang.startsWith(lang.slice(0, 2)));
    if (voices.length && !voice) continue;
    const line = new SpeechSynthesisUtterance(text);
    line.lang = lang;
    line.rate = 0.9;
    if (voice) line.voice = voice;
    speechSynthesis.speak(line);
  }
}
/** Ding, dong; then the numbers called, in the screen's language and in the other. */
function callOut(calls: ScreenCall[]) {
  void notes([[987.8, 0], [784, 0.42]]);
  const zh = getLang() === "zh";
  setTimeout(() => speak(calls.flatMap(({ no }) => [[zh ? "zh-CN" : "en-CA", t("scSaid", { n: no })], [zh ? "en-CA" : "zh-CN", also("scSaid", no)]])), 1100);
}

/** …which a browser allows once somebody has touched the page: whether they have. */
function useTouched(): boolean {
  const [touched, set] = useState(() => navigator.userActivation?.hasBeenActive === true);
  useEffect(() => {
    if (touched) return;
    const events = ["pointerup", "keydown"] as const;
    const go = () => {
      readySound();
      // (a voice's first words have to come from a touch as well: these say nothing)
      window.speechSynthesis?.speak(new SpeechSynthesisUtterance(""));
      set(true);
    };
    for (const event of events) addEventListener(event, go, { once: true });
    return () => {
      for (const event of events) removeEventListener(event, go);
    };
  }, [touched]);
  return touched;
}

export function Screen({ slug, query }: { slug: string; query: URLSearchParams }) {
  useLang();
  useAwake();
  const { lies, k } = useFit();
  const touched = useTouched();
  const [page, setPage] = useState<ScreenPage | null>(null);
  const [trouble, setTrouble] = useState<"off" | "lost" | null>(null);
  const [intro, setIntro] = useState(() => query.has("intro"));
  const [born] = useState(Date.now);
  const clock = useClock(page?.now ?? born, 5_000);
  useTitle(page ? `${t("scTitle")} · ${page.shop.name}` : t("scTitle"));

  const missed = useRef(0);
  const look = useRef(() => {});
  look.current = () =>
    void lookAgain<ScreenPage>(`/shops/${slug}/screen`).then(
      (next) => {
        missed.current = 0;
        setTrouble(null);
        setPage(next);
      },
      (e) => {
        const why = e instanceof ApiFail ? e.code : "failed";
        if (why === "off" || why === "notfound") {
          setPage(null);
          setTrouble("off");
          // (one look missed is the Wi-Fi's; two in a row are said)
        } else if (++missed.current > 1) setTrouble("lost");
      },
    );
  const pace = !page ? LOOK.first : !openAt(page.plan, clock).open ? LOOK.shut : page.calls.length + page.waiting.length > 0 ? LOOK.line : LOOK.quiet;
  useEffect(() => look.current(), [slug]);
  useEffect(() => {
    const again = () => document.hidden || look.current();
    const timer = setInterval(again, pace);
    document.addEventListener("visibilitychange", again);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", again);
    };
  }, [pace, slug]);

  // (what was already up when somebody opened it has been heard)
  const heard = useRef<ScreenCall[] | null>(null);
  useEffect(() => {
    if (!page) return;
    const fresh = heard.current ? newCalls(heard.current, page.calls) : [];
    heard.current = page.calls;
    if (fresh.length) callOut(fresh);
  }, [page]);

  if (!page)
    return (
      <div class="page" data-waiting={trouble ? undefined : ""}>
        {trouble ? (
          <div class="empty">
            <p>{t(trouble === "off" ? "scOff" : "scLost")}</p>
            <a class="btn btn-quiet" href={`${BASE}/s/${slug}`}>
              {t("toShop")}
            </a>
          </div>
        ) : (
          <Skeleton />
        )}
      </div>
    );
  const { shop, plan, calls } = page;
  return (
    <main class="screen" data-lies={lies} style={{ ...brandStyle(shop.look.color), "--k": k }}>
      <header class="screen-head">
        <span class="screen-face" aria-hidden="true">
          {shop.look.logo ? <img src={photoUrl(shop.look.logo, true)} alt="" /> : initial(shop.name)}
        </span>
        <h1>{shop.name}</h1>
        {shop.demo && <span class="screen-note">{t("demoChip")}</span>}
        {trouble === "lost" ? <span class="screen-note">{t("scLost")}</span> : !touched && plan.line && <span class="screen-note">{t("scTap")}</span>}
        <time class="screen-clock">{clockOf(clock)}</time>
      </header>
      <section class="screen-side">
        {calls.length > 0 && <Called calls={calls} hold={plan.hold} />}
        <Scan page={page} clock={clock} />
      </section>
      <Tables page={page} clock={clock} fit={`${lies} ${k}`} />
      <Keys back={session() && !shop.demo ? `${BASE}/my/s/${slug}/booking` : `${BASE}/s/${slug}`} />
      {intro && <Intro slug={slug} onClose={() => setIntro(false)} />}
    </main>
  );
}

/** The number called last, as large as it goes, and the others still called. */
function Called({ calls: [last, ...others], hold }: { calls: ScreenCall[]; hold: number }) {
  return (
    <div class="screen-call" key={`${last.no}/${last.at}`} data-more={others.length ? "" : undefined} role="status">
      <p class="screen-say">
        <strong>{t("scCall")}</strong>
        <span>{also("scCall")}</span>
      </p>
      <p class="screen-no" data-long={last.no > 99 ? "" : undefined} aria-label={t("scNo", { n: last.no })}>
        {last.no}
      </p>
      <p class="screen-what">
        <strong>{last.what}</strong>
        {hold > 0 && <span>{t("scKept", { time: clockOf(last.at + hold * MINUTE) })}</span>}
      </p>
      {others.length > 0 && (
        <p class="screen-others">
          <span>{t("scCallMore")}</span>
          {others.map((one) => (
            <strong key={one.no}>{one.no}</strong>
          ))}
        </p>
      )}
    </div>
  );
}

/** The code: a number to take where the shop has a line, else a time to book. */
function Scan({ page: { shop, plan, line, waiting }, clock }: { page: ScreenPage; clock: number }) {
  const { open } = openAt(plan, clock);
  const waits = plan.line && open;
  const abouts = (line ?? []).filter((one) => !one.free).map((one) => one.about).filter((one): one is number => !!one);
  return (
    <div class="screen-scan">
      <QrCode text={`${location.origin}${BASE}/s/${shop.slug}${plan.line ? "" : "/book"}`} label={t("scCode", { name: shop.name })} />
      <p class="screen-say">
        <strong>{t(waits ? "scScanLine" : "scScanBook")}</strong>
        <span>{also(waits ? "scScanLine" : "scScanBook")}</span>
        <span class="screen-hint">{t(waits ? "scScanLineHint" : "scScanBookHint")}</span>
        {waits && (waiting.length > 0 || abouts.length > 0) && (
          <span class="screen-hint">{[waiting.length > 0 && t("lineWaiting", { n: waiting.length }), abouts.length > 0 && t("lineAbout", { time: aboutText(Math.min(...abouts)) })].filter(Boolean).join(" · ")}</span>
        )}
      </p>
    </div>
  );
}

/** The sizes its tables are drawn in, the largest that fits: a dozen of them, or fifty; past that (and where nobody says which are free), a line a kind. */
const SIZES = ["large", "middle", "small", "rows", "list"] as const;
function useSize(from: number, of: unknown[]) {
  const box = useRef<HTMLDivElement>(null);
  const [at, set] = useState(from);
  useLayoutEffect(() => set(from), [from, ...of]);
  useLayoutEffect(() => {
    const el = box.current;
    if (el && at < SIZES.length - 1 && el.scrollHeight > el.clientHeight + 1) set(at + 1);
  });
  return { box, size: SIZES[at], tiles: at < 3 };
}

/** Every table, free or taken, by kind; and the numbers that wait. */
function Tables({ page: { plan, held, line, waiting }, clock, fit }: { page: ScreenPage; clock: number; fit: string }) {
  const open = openAt(plan, clock);
  const spare = spareNow(plan, held, clock);
  const groups = tilesOf(plan, held, clock);
  const live = plan.live && open.open;
  const { box, size, tiles } = useSize(live ? 0 : 3, [groups.map((one) => one.tables.length).join(), waiting.length, fit]);
  return (
    <section class="screen-floor">
      <p class="screen-free" data-say={!live ? "plain" : spare.free === 0 ? "full" : undefined} role="status">
        <strong>{!open.open ? (open.next !== null ? t("bdClosedTill", { when: whenIn(open.next, clock) }) : t("scShut")) : !live ? t("scWalkIn") : spare.free > 0 ? t("bookFreeNow", { what: unitCount(plan.unit, spare.free) }) : t("scFull")}</strong>
        <span>{!open.open ? also("scShut") : !live ? also("scWalkIn") : spare.free > 0 ? also("scFree", spare.free) : also("scFull")}</span>
      </p>
      <div ref={box} class="screen-kinds" data-size={size}>
        {groups.map(({ kind, tables }) => {
          const free = tables.filter(Boolean).length;
          // (all taken: about how long, where there's a line for it)
          const about = live && free === 0 ? line?.find((one) => !kind || one.kind === kind.id)?.about : null;
          // (分时段价格: what it is this minute, once it's open)
          const price = kind ? priceLine(live ? { price: priceAt(kind, clock, plan), minutes: kind.minutes } : kind) : "";
          return (
            <div class="screen-kind" key={kind?.id ?? "all"}>
              <h2>
                <span>{kind ? kind.name : plan.kinds.map((one) => one.name).join(" · ")}</span>
                {live && price && <span class="screen-hint">{price}</span>}
                <span class="screen-count" data-free={live ? (free > 0 ? "some" : "none") : undefined}>
                  {about ? <span class="screen-hint">{t("lineAbout", { time: aboutText(about) })}</span> : null}
                  {live ? `${free} / ${tables.length}` : price}
                </span>
              </h2>
              {live && tiles && (
                <ol class="screen-tiles" data-long={kind?.labels?.some((label) => label.length > 3) ? "" : undefined}>
                  {tables.map((free, at) => (
                    <li key={at} data-free={free ? "" : undefined}>
                      <strong>{labelOf(plan, kind?.id ?? null, at + 1)}</strong>
                      {size !== "small" && <span>{t(free ? "scTileFree" : "scTileBusy")}</span>}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          );
        })}
      </div>
      {plan.line && open.open && (
        <p class="screen-waiting">
          <span>
            {t(waiting.length ? "scWaiting" : "scNobody")} <span class="screen-hint">{also(waiting.length ? "scWaiting" : "scNobody")}</span>
          </span>
          {waiting.slice(0, WAITING_SHOWN).map((no) => (
            <strong key={no}>{no}</strong>
          ))}
          {waiting.length > WAITING_SHOWN && <span class="screen-hint">+{waiting.length - WAITING_SHOWN}</span>}
        </p>
      )}
    </section>
  );
}

const fullScreen = () => void document.documentElement.requestFullscreen?.().catch(() => undefined);
/** What a hand on it may want: the whole screen, the other language, the way back. Out of sight while nobody touches it. */
function Keys({ back }: { back: string }) {
  const [shown, setShown] = useState(true);
  const [full, setFull] = useState(() => !!document.fullscreenElement);
  useEffect(() => {
    let timer = setTimeout(() => setShown(false), KEYS_MS);
    const show = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setShown(false), KEYS_MS);
      setShown(true);
    };
    const filled = () => setFull(!!document.fullscreenElement);
    const events = ["pointerdown", "pointermove", "keydown", "focusin"] as const;
    for (const event of events) addEventListener(event, show);
    document.addEventListener("fullscreenchange", filled);
    return () => {
      clearTimeout(timer);
      for (const event of events) removeEventListener(event, show);
      document.removeEventListener("fullscreenchange", filled);
    };
  }, []);
  return (
    <div class="screen-keys" data-shown={shown ? "" : undefined}>
      {!full && document.fullscreenEnabled && (
        <button type="button" class="btn btn-primary btn-sm" onClick={fullScreen}>
          {t("scFullScreen")}
        </button>
      )}
      <LangSwitch />
      <a class="btn btn-quiet btn-sm" href={back}>
        {t("scLeave")}
      </a>
    </div>
  );
}

/** The first time, from the shop's settings: what it's for, the address to type on a TV, and showing it here. */
function Intro({ slug, onClose }: { slug: string; onClose: () => void }) {
  const address = `${location.host}${BASE}/s/${slug}/screen`;
  return (
    <Sheet
      title={t("scTitle")}
      onClose={onClose}
      footer={
        <button
          type="button"
          class="btn btn-primary btn-block"
          onClick={() => {
            fullScreen();
            onClose();
          }}
        >
          {t("scGo")}
        </button>
      }
    >
      <p>{t("scIntro")}</p>
      <div class="screen-address">
        <span class="field-label">{t("scAddress")}</span>
        <strong>{address}</strong>
        <CopyButton text={`https://${address}`} label={t("scCopy")} />
      </div>
    </Sheet>
  );
}
