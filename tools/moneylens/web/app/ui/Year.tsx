// The person's year, told in petals (Steve, 2026-12-25: 「你能做出的最惊艳的产品」). What they spent falls as blossom, settles
// into a flower for each month, gathers into the one flower the year comes to, and leaves its seeds: what was kept. A
// scene at a time, on by a tap wherever they like; everything is worked out and drawn on this device, and at the end the
// flower is a picture to keep or to send, without amounts unless they ask. Words here; the petals are yearstage.ts.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { bloomOf, worthOf, yearBloom } from "../../../src/app/bloom";
import { bookOf } from "../../../src/app/ledger";
import { ownNames } from "../../../src/app/names";
import { storyOf, type YearStory } from "../../../src/app/yearstory";
import type { Store } from "../../../src/vault/sync";
import { getLang, t, type Key } from "../i18n";
import { inSentence } from "./category";
import { categoryClass, monthName, shareText, shortMonth } from "./charts";
import { amountText, todayHere, useLang } from "./common";
import { merchantText } from "./MerchantName";
import { gestures } from "./motion";
import { inksOf, roundText } from "./petals";
import { drawPoster, type Poster } from "./poster";
import { useSheet } from "./sheet";
import { yearStage, type Scene, type YearCast, type YearStage } from "./yearstage";

type Step = Scene | "poster";
/** The days of the week (Monday is 0) in the order of the petals. */
const ROUND = [0, 6, 5, 4, 3, 2, 1];
/** A finger that moved less than this meant to go on. */
const TAP = 9;
const MEANINGS: Record<string, Key> = {
  groceries: "meansGroceries", dining: "meansDining", travel: "meansTravel", shopping: "meansShopping", transport: "meansTransport", gifts: "meansGifts", entertainment: "meansEntertainment",
  health: "meansHealth", education: "meansEducation", family: "meansFamily", kept: "meansKept",
};
const weekday = (i: number, width: "long" | "narrow" | "short"): string => new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { weekday: width, timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i)));

/** A figure that counts up to what it is as its scene opens. Read out, it is the figure at once. */
function Counted({ to, currency }: { to: number; currency: string }) {
  const shown = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const it = shown.current!, began = performance.now();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const tick = (now: number): void => {
      const part = Math.min(1, Math.max(0, (now - began) / 1500));
      it.textContent = amountText(Math.round(to * (1 - (1 - part) ** 4)), currency);
      if (part < 1) frame = requestAnimationFrame(tick);
    };
    tick(began);
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <><span class="sr-only">{amountText(to, currency)}</span><span ref={shown} aria-hidden="true">{amountText(to, currency)}</span></>;
}

export function Year({ store, year, back }: { store: Store; year: string; back: () => void }) {
  useLang();
  const today = todayHere(), lang = getLang();
  const story = useMemo(() => storyOf(store, year, today), [store, store.changes, year, today]);
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useSheet(dialog, back, (sheet) => sheet.querySelector<HTMLElement>("[data-on]")?.focus({ preventScroll: true }));
  return <dialog class="year" ref={dialog} aria-label={t("yearTitle", { year })} onCancel={(e) => { e.preventDefault(); close(); }}>
    {story ? <Told story={story} store={store} lang={lang} close={() => close()} /> : <div class="year-words"><p class="year-big">{t("yearNone")}</p><button type="button" class="btn btn-primary" onClick={() => close()}>{t("yearClose")}</button></div>}
  </dialog>;
}

function Told({ story, store, lang, close }: { story: YearStory; store: Store; lang: string; close: () => void }) {
  const { currency, whole, months, most, place, week } = story;
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<YearStage | null>(null);
  const spots = useRef<HTMLOListElement>(null);
  const [flat, setFlat] = useState(false);
  const [at, setAt] = useState(0);
  const names = useMemo(() => {
    const all = new Map(bookOf(store).categories.map((c) => [c.id, c[lang === "zh" ? "zh" : "en"]])), own = ownNames(store);
    return { category: (id: string | null): string => (id === null ? undefined : all.get(id)) ?? t("overviewUnsorted"), merchant: (name: string): string => merchantText(name, own) };
  }, [store, lang]);
  const { worth, bloom, from, order } = useMemo(() => {
    const worth = worthOf([whole]), made = yearBloom(whole, months, worth);
    return { worth, ...made, order: made.bloom.parts.map((p) => p.category) };
  }, [story]);
  const steps = useMemo((): Step[] => ["fall", "months", ...(most ? ["month" as const] : []), "year", ...(place ? ["place" as const] : []), ...(week ? ["week" as const] : []), ...(bloom.seeds > 0 ? ["kept" as const] : []), "back", "poster"], [story]);
  const step = steps[at]!, amount = (n: number): string => amountText(n, currency);

  useEffect(() => {
    const it = canvas.current!, ink = inksOf(root.current!), top = Math.max(1, ...months.map((m) => m.spending));
    const cast: YearCast = {
      petals: bloom.parts.flatMap((p) => Array.from({ length: p.petals }, () => ({ ink: ink(p.category), group: order.indexOf(p.category) }))).map((p, i) => ({ ...p, month: from[i]! })),
      seeds: bloom.seeds, months: months.map((m) => ({ seeds: bloomOf(m, worth).seeds, tall: Math.max(0, m.spending) / top })),
      most: most ? months.findIndex((m) => m.month === most.month) : null,
      place: place && { seeds: bloom.seeds, petals: Array.from({ length: Math.min(90, place.times) }, () => ({ ink: ink(place.category), group: 0 })) },
      // (petals go round from the first one's right hand to its left: the days, as on a clock)
      week: week && { seeds: bloom.seeds, petals: ROUND.map((day) => ({ ink: ink(day === week.top ? "is-top" : "is-day"), group: day, long: 0.86 * Math.max(0.12, week.days[day]! / week.days[week.top]!) })) },
    };
    let live = true;
    const start = (): void => {
      stage.current = yearStage(it, cast, { moved, failed: () => setFlat(true) });
      if (stage.current) stage.current.go(shown.current); else setFlat(true);
    };
    const lost = (e: Event): void => e.preventDefault(), again = (): void => { if (live) stage.current?.stop(true), start(); };
    start();
    it.addEventListener("webglcontextlost", lost);
    it.addEventListener("webglcontextrestored", again);
    return () => { live = false; it.removeEventListener("webglcontextlost", lost); it.removeEventListener("webglcontextrestored", again); stage.current?.stop(); stage.current = null; };
  }, [story]);
  const shown = useRef<Scene>("fall");
  shown.current = step === "poster" ? "back" : step;
  useEffect(() => { stage.current?.go(shown.current); }, [step]);
  /** The words that stand beside petals go where those are. */
  const moved = (): void => {
    const list = spots.current, points = shown.current === "week" ? stage.current?.tips() : stage.current?.months();
    if (list) [...list.children].forEach((li, i) => { const p = points?.[i]; if (p) (li as HTMLElement).style.transform = `translate(${p.x}px, ${p.y}px)`; });
  };
  useLayoutEffect(moved, [step]);

  const go = (by: number): void => {
    const next = Math.max(0, Math.min(steps.length - 1, at + by));
    if (next === at) return;
    gestures?.tick();
    setAt(next);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      const by = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
      if (by) e.preventDefault(), go(by);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [at, steps]);
  // a tap goes on (or back, on the left); a finger across turns the flower
  const held = useRef<{ id: number; x: number; y: number; last: number; time: number; moved: boolean; speed: number } | null>(null);
  const down = (e: PointerEvent): void => { if (e.isPrimary && e.button === 0) held.current = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientX, time: e.timeStamp, moved: false, speed: 0 }; };
  const move = (e: PointerEvent): void => {
    const h = held.current;
    if (h?.id !== e.pointerId) return;
    if (!h.moved && Math.hypot(e.clientX - h.x, e.clientY - h.y) < TAP) return;
    if (!h.moved) (h.moved = true), (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const by = (e.clientX - h.last) * 0.0085;
    h.speed = h.speed * 0.6 + by / Math.max(0.001, (e.timeStamp - h.time) / 1000) * 0.4;
    h.last = e.clientX;
    h.time = e.timeStamp;
    stage.current?.spin(by);
  };
  const up = (e: PointerEvent): void => {
    const h = held.current;
    held.current = null;
    if (h?.id !== e.pointerId || e.type !== "pointerup") return;
    if (h.moved) return void stage.current?.spin(0, e.timeStamp - h.time > 90 ? 0 : h.speed);
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    go(e.clientX - box.left < box.width * 0.28 ? -1 : 1);
  };

  const meaning = MEANINGS[story.meaning] ?? "meansMixed";
  const tint = step === "place" ? place!.category : step === "month" ? most!.why?.category ?? null : step === "year" ? whole.shares[0]?.category ?? null : undefined;
  return <div class={`year-scene is-${step}${tint === undefined ? "" : ` ${categoryClass(tint)}`}`} ref={root}>
    <div class="year-sky" aria-hidden="true" />
    <canvas class="year-stage" ref={canvas} aria-hidden="true" />
    <div class="year-touch" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
    {(step === "months" || step === "week") && !flat && <ol class={`year-spots is-${step}`} key={step} ref={spots} aria-hidden="true">
      {step === "months" ? months.map((m) => <li key={m.month}><span>{shortMonth(m.month)}</span></li>) : ROUND.map((day) => <li key={day}><span class={day === week!.top ? "is-top" : undefined}>{weekday(day, lang === "zh" ? "narrow" : "short")}</span></li>)}
    </ol>}
    <div class="year-top">
      <div class="year-steps" aria-hidden="true">{steps.map((s, i) => <i key={s} class={i <= at ? "is-past" : undefined} />)}</div>
      <button type="button" class="year-close" aria-label={t("yearClose")} onClick={close}><svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
    </div>
    <div class="year-words" key={step} aria-live="polite">
      {step === "fall" && <>
        <h2 class="year-huge">{t("yearTitle", { year: story.year })}</h2>
        <p class="year-body">{t("yearStart", { n: story.lines, petals: bloom.petals, worth: roundText(worth, currency) })}</p>
      </>}
      {step === "months" && <>
        <p class="year-small">{t("yearMonths", { n: months.length })}</p>
        <h2 class="year-big"><Counted to={whole.spending} currency={currency} /></h2>
        <p class="year-body">{t("yearMonthsWhy")}</p>
      </>}
      {step === "month" && most && <>
        <p class="year-small">{t("yearMost")}</p>
        <h2 class="year-big">{monthName(most.month)}</h2>
        <p class="year-body">{t("yearMostBy", { amount: amount(most.amount), by: amount(most.amount - most.usual) })}{most.why && t("yearMostWhy", { category: inSentence(most.why.category, names.category(most.why.category)) })}</p>
      </>}
      {step === "year" && <Parts story={story} name={names.category} point={(category) => stage.current?.focus(category === undefined ? null : order.indexOf(category))} />}
      {step === "place" && place && <>
        <p class="year-small">{t("yearPlace")}</p>
        <h2 class="year-big">{names.merchant(place.merchant)}</h2>
        <p class="year-body">{t("yearPlaceWhy", { n: place.times, amount: amount(place.amount) })}</p>
      </>}
      {step === "week" && week && <>
        <p class="year-small">{t("yearWeek")}</p>
        <h2 class="year-big">{weekday(week.top, "long")}</h2>
        <p class="year-body">{t("yearWeekWhy", { amount: amount(week.days[week.top]!), others: amount(Math.round(week.days.reduce((sum, n, i) => sum + (i === week.top ? 0 : n), 0) / 6)) })}</p>
      </>}
      {step === "kept" && <>
        <p class="year-small">{t("yearKept")}</p>
        <h2 class="year-big"><Counted to={whole.net} currency={currency} /></h2>
        <p class="year-body">{t("yearKeptWhy", { n: bloom.seeds, worth: roundText(worth, currency) })}</p>
      </>}
      {step === "back" && <>
        <p class="year-small">{t("yearMeaning")}</p>
        <h2 class="year-big">{t(meaning)}</h2>
        <p class="year-body">{story.meaning === "kept" ? t("yearMeaningKept", { share: shareText(whole.net, whole.income) }) : story.meaning === "mixed" ? t("yearMeaningMixed") : t("yearMeaningWhy", { category: inSentence(story.meaning, names.category(story.meaning)) })}</p>
      </>}
      {step === "poster" && <Keep story={story} meaning={t(meaning)} stage={stage.current} again={() => setAt(0)} />}
    </div>
    {step !== "poster" && <div class="year-ways">
      <button type="button" class="year-way" aria-label={t("yearBefore")} disabled={at === 0} onClick={() => go(-1)}><svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg></button>
      <button type="button" class="btn btn-primary btn-lg" data-on onClick={() => go(1)}>{t(at === 0 ? "yearBegin" : "yearNext")}</button>
    </div>}
  </div>;
}

/** What the year's flower is made of: the largest categories, each brought forward in turn, or by a tap. */
function Parts({ story, name, point }: { story: YearStory; name: (id: string | null) => string; point: (category: string | null | undefined) => void }) {
  const parts = story.whole.shares.filter((s) => s.amount > 0).slice(0, 4), total = story.whole.shares.reduce((sum, s) => sum + Math.max(0, s.amount), 0);
  const [on, setOn] = useState<number | null>(null), [touched, touch] = useState(false);
  useEffect(() => {
    if (touched || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // (once it has gathered, one after the other, and all of it again)
    const timers = [...parts, null].map((_, i) => setTimeout(() => setOn(i < parts.length ? i : null), 2600 + i * 1500));
    return () => timers.forEach(clearTimeout);
  }, [touched]);
  useEffect(() => { point(on === null ? undefined : parts[on]!.category); return () => point(undefined); }, [on]);
  return <>
    <p class="year-small">{t("yearWhole")}</p>
    <h2 class="year-big">{amountText(story.whole.spending, story.currency)}</h2>
    <ul class="year-parts">{parts.map((p, i) => <li key={p.category ?? ""}>
      <button type="button" class={categoryClass(p.category)} aria-pressed={on === i} onClick={() => { touch(true); setOn(on === i ? null : i); }}>
        <i aria-hidden="true" /><span>{name(p.category)}</span><strong>{shareText(p.amount, total)}</strong>
      </button>
    </li>)}</ul>
  </>;
}

/** The flower to take along: the picture as it will be, and what to do with it. */
function Keep({ story, meaning, stage, again }: { story: YearStory; meaning: string; stage: YearStage | null; again: () => void }) {
  const picture = useRef<HTMLCanvasElement>(null);
  const file = useRef<File | null>(null);
  const [flower, setFlower] = useState<ImageData | null>(null), [figures, setFigures] = useState(false);
  useEffect(() => {
    let live = true;
    stage?.picture(1120, 1120, { far: 5.9 }, (made) => { if (live) setFlower(made); });
    return () => { live = false; };
  }, [stage]);
  const shares = typeof navigator.canShare === "function" && navigator.canShare({ files: [new File([], "a.png", { type: "image/png" })] });
  useEffect(() => {
    const it = picture.current!, style = getComputedStyle(it);
    if (!flower) return;
    const probe = document.createElement("span");
    probe.className = "sr-only";
    it.parentElement!.append(probe);
    const ink = (token: string): string => { probe.style.color = `var(${token})`; return getComputedStyle(probe).color; };
    const poster: Poster = {
      whose: t("yearMine"), year: story.year, saying: t("yearMeaning"), meaning, brand: getLang() === "zh" ? "心里有数 MoneyLens" : "MoneyLens 心里有数", place: "money.changle.ca",
      figures: figures ? t("yearFigures", { spent: amountText(story.whole.spending, story.currency), kept: amountText(story.whole.net, story.currency) }) : null,
    };
    const draw = (): void => {
      drawPoster(it, flower, poster, ink, style.fontFamily);
      // (made ahead: a phone only shares what is ready when the finger lifts)
      it.toBlob((blob) => { file.current = blob && new File([blob], `moneylens-${story.year}.png`, { type: "image/png" }); }, "image/png");
    };
    draw();
    // (the page's own letters may still be on their way)
    let live = true;
    void Promise.all(["700 54px", "800 86px", "600 34px", "500 28px"].map((f) => document.fonts.load(`${f} ${style.fontFamily}`, "2026 MoneyLens"))).then(() => { if (live) draw(); }, () => {});
    return () => { live = false; probe.remove(); };
  }, [figures, flower]);
  const save = (): void => {
    if (!file.current) return;
    const url = URL.createObjectURL(file.current), link = document.createElement("a");
    link.href = url;
    link.download = file.current.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
  const send = (): void => { if (file.current) navigator.share({ files: [file.current] }).catch(() => { /* (put away without sending) */ }); };
  return <div class="year-keep">
    <h2 class="year-title">{t("yearPoster")}</h2>
    <canvas class="year-poster" ref={picture} role="img" aria-label={t("yearPosterSaid", { year: story.year, meaning })} />
    <label class="check year-figures"><input type="checkbox" checked={figures} onChange={(e) => setFigures(e.currentTarget.checked)} /><span>{t("yearAmounts")}</span></label>
    <div class="year-acts">
      {shares && <button type="button" class="btn btn-primary btn-lg" onClick={send}>{t("yearShare")}</button>}
      <button type="button" class={shares ? "btn btn-quiet btn-lg" : "btn btn-primary btn-lg"} onClick={save}>{t("yearSave")}</button>
    </div>
    <button type="button" class="link-btn" onClick={again}>{t("yearAgain")}</button>
  </div>;
}
