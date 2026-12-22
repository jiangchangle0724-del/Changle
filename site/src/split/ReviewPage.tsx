/**
 * 账本回顾 (review.ts works it out): a ledger's story, a page at a time. Each page is as tall as the
 * screen and settles into place as it is scrolled to; as it comes into view its figure rolls up
 * and its bars grow (with reduced motion, all of it is simply there). The cover (its name, its
 * days, its people), what it all came to, where it went, the dearest day, the dearest thing, who
 * paid, and how few transfers square it, with its picture to send (paint.ts, paintReview). It takes
 * the whole screen, as 记一笔 does; the ledger's ⋯ and 总结 on 结清 open it.
 *
 * The ledger's little world stands over the whole of it (2026-12-21), and the story is told on it: it
 * turns once round for every page, as the finger scrolls; where the money went, and who paid, are
 * laid round the edge of its turntable, each part in its own colour; and squared, the seal comes down
 * on it at the end.
 */
import { ChevronDown, CupSoda, Share } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import type { Lang } from "../i18n";
import { reduced } from "../lib/motion";
import { haptic } from "../lib/sound";
import { sizeClass } from "../tools/money";
import { Button } from "../ui/Button";
import type { Ledger } from "./core";
import { dayName, money, percent } from "./format";
import { CATEGORY_GEL } from "./categories";
import { categoryOf } from "./kinds";
import { throwLights } from "./lights";
import { calledOf, CATEGORY_WORD, nameFor, paidBy, spentOn } from "./lines";
import { Bar, Face, FacePile, KindMark, Rolling } from "./parts";
import { tonesOf } from "./people";
import { PosterSheet } from "./PosterSheet";
import { lookOf, paintReview } from "./paint";
import { inTeas, reviewOf, reviewPicture, type Review } from "./review";
import { TurningWorld, type Turner } from "./TurningWorld";
import { worldOf } from "./worldname";
import { say, W } from "./words";

/** The kinds of spending listed: the most first, the rest only in the list on 结清 (the ring has them all). */
const KINDS_SHOWN = 5;
/** The people listed, the most paid first. */
const PAYERS_SHOWN = 6;

/** A name that would take more than two lines at the cover's size: about seven Chinese characters, twice as many Latin letters. */
const isLong = (name: string) => [...name].reduce((n, c) => n + (c > "\u2e80" ? 2 : 1), 0) > 14;

/** True once the element has been more than a third in view (and from then on): what starts a page's motion. */
function useSeen<T extends Element>(): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const watch = new IntersectionObserver((seenNow) => seenNow.some((s) => s.isIntersecting) && setSeen(true), { threshold: 0.35 });
    watch.observe(el);
    return () => watch.disconnect();
  }, [seen]);
  return [ref, seen];
}

/** One page of the story: as tall as the screen, its head, and what it shows once it is in view. */
function Page({ head, kind = "", children }: { head?: string; kind?: "is-cover" | "is-end" | ""; children: (seen: boolean) => ReactNode }) {
  const [ref, seen] = useSeen<HTMLElement>();
  return (
    <section ref={ref} className={`split-review-page ${kind}${seen ? " is-in" : ""}`}>
      {head && <h2 className="split-review-head">{head}</h2>}
      {children(seen)}
    </section>
  );
}

// ---------- the turntable's edge as a ring ----------

/** The turntable's edge in the picture of a world, in thousandths of it: its middle, and how far it reaches across and toward you. A ring lies just outside it. */
const RIM = { x: 500, y: 700, across: 486, toward: 286 };
const onRim = (deg: number) => `${(RIM.x + RIM.across * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(RIM.y + RIM.toward * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
const along = (from: number, to: number) => `A ${RIM.across} ${RIM.toward} 0 ${from - to > 180 ? 1 : 0} 0 ${onRim(to)}`;

/** Parts of a whole laid round the turntable, the biggest across its front: from its left edge, along the front, and round the back. */
function Ring({ parts, on }: { parts: { part: number; tone: string }[]; on: boolean }) {
  const whole = parts.reduce((sum, p) => sum + p.part, 0);
  // (a sliver between them; the smallest part still shows)
  const gap = parts.length > 1 ? 3 : 0;
  let at = 180;
  return (
    <g className={on ? "split-review-ring is-on" : "split-review-ring"}>
      {parts.map((p, i) => {
        const from = at;
        const wide = whole > 0 ? (p.part / whole) * 360 : 0;
        at -= wide;
        const to = Math.min(from - 1, at + gap);
        const d = parts.length === 1 ? `M ${onRim(180)} ${along(180, 0)} ${along(0, -180)}` : `M ${onRim(from)} ${along(from, to)}`;
        return (
          <g key={i} className={p.tone}>
            <path className="split-review-ring-glow" d={d} pathLength={1} />
            <path d={d} pathLength={1} />
          </g>
        );
      })}
    </g>
  );
}

// ---------- where the world stands ----------

/**
 * The world over the story, driven by its scroll: large on the cover, smaller over the pages after it,
 * larger again on the last, and once round from each page to the next. With less motion it stands still
 * and is simply where the page has it. Says which page is nearest.
 */
function useStage(count: number, onPage: (page: number) => void) {
  const stage = useRef<HTMLDivElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const turner = useRef<Turner>(null);
  const tell = useRef(onPage);
  tell.current = onPage;
  useLayoutEffect(() => {
    const el = stage.current;
    const list = pages.current;
    if (!el || !list) return;
    /** for each page, where its world stands and how large, where it begins, and how much longer than the screen it is */
    let spots: { y: number; size: number; top: number; more: number }[] = [];
    let full = 1;
    const place = () => {
      let i = 0;
      while (i < count - 1 && spots[i + 1].top <= list.scrollTop) i++;
      const next = spots[i + 1];
      // (a page longer than the screen is read to its end first, and its world goes up with it: never over its words)
      const read = Math.min(spots[i].more, list.scrollTop - spots[i].top);
      let part = next ? Math.max(0, list.scrollTop - spots[i].top - spots[i].more) / (next.top - spots[i].top - spots[i].more) : 0;
      tell.current(part > 0.5 ? i + 1 : i);
      if (reduced()) [i, part] = [part > 0.5 ? i + 1 : i, 0];
      const [a, b] = [spots[i], spots[i + 1] ?? spots[i]];
      const mix = (from: number, to: number) => from + (to - from) * part;
      el.style.transform = `translate3d(-50%, ${mix(a.y - read, b.y).toFixed(2)}px, 0) scale(${(mix(a.size, b.size) / full).toFixed(4)})`;
      turner.current?.to(-360 * part);
      // (one page's words are gone before they'd come up under the world, and then the next one's come)
      [...list.children].forEach((page, at) => {
        const near = at === i ? 1 - part * 4.5 : at === i + 1 ? part * 2 - 0.9 : 0;
        (page as HTMLElement).style.opacity = String(Math.max(0, Math.min(1, near)));
      });
    };
    const measure = () => {
      const [w, h] = [list.clientWidth, list.clientHeight];
      // (on a short screen, less of it: the words come first)
      const short = h < 560;
      full = Math.min(w * 0.94, h * (short ? 0.42 : 0.5));
      const small = Math.min(w * 0.74, h * (short ? 0.3 : 0.34));
      const last = Math.min(w * 0.8, h * 0.44);
      const down = h * 0.04;
      el.style.width = el.style.height = `${full}px`;
      list.style.setProperty("--stage-cover", `${full + down}px`);
      list.style.setProperty("--stage", `${small}px`);
      list.style.setProperty("--stage-end", `${last + down}px`);
      spots = ([...list.children] as HTMLElement[]).map((page, i) => ({
        ...(i === 0 ? { y: down, size: full } : i === count - 1 ? { y: down, size: last } : { y: 0, size: small }),
        top: page.offsetTop - list.offsetTop,
        more: Math.max(0, page.offsetHeight - h),
      }));
      place();
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(list);
    list.addEventListener("scroll", place, { passive: true });
    return () => {
      watch.disconnect();
      list.removeEventListener("scroll", place);
    };
  }, [count]);
  return { stage, pages, turner };
}

export function ReviewPage({ ledger, me, lang, onClose, onSettle }: { ledger: Ledger; me: string | undefined; lang: Lang; onClose: () => void; onSettle?: () => void }) {
  const r = useMemo(() => reviewOf(ledger), [ledger]);
  const [poster, setPoster] = useState(false);
  const year = new Date().getFullYear();
  const content = useMemo(() => (r ? JSON.stringify(reviewPicture(ledger, r, lang, year)) : ""), [ledger, r, lang, year]);
  return (
    <div className={`split-page split-review is-world-${worldOf(ledger)}`}>
      <Bar lang={lang} onBack={onClose} title={say(lang, "reviewTitle")} right={r && <Button tone="icon" icon={Share} label={say(lang, "reviewSend")} onClick={() => setPoster(true)} />} />
      {r && <Story ledger={ledger} r={r} me={me} lang={lang} year={year} onSettle={onSettle} onSend={() => setPoster(true)} />}
      {r && (
        <PosterSheet
          open={poster}
          onClose={() => setPoster(false)}
          lang={lang}
          title={say(lang, "reviewTitle")}
          failed="reviewFailed"
          content={content}
          make={async () => {
            const picture = reviewPicture(ledger, r, lang, year);
            return { canvas: await paintReview(picture, lookOf(picture.world)), text: picture.text };
          }}
        />
      )}
    </div>
  );
}

/** The spending over time, a bar a day or a month, the dearest lit and with its sum over it. An SVG as wide as the page: its lengths are attributes, never a style. */
function Days({ r, sum, label, caption }: { r: Review; sum: (n: number) => string; label: (when: string, short: boolean) => string; caption?: string }) {
  const n = r.bars.length;
  const [WIDE, BASE, TALL] = [320, 122, 88];
  const slot = Math.min(n < 5 ? 76 : 52, WIDE / n);
  const wide = Math.min(46, slot * 0.64);
  const left = (WIDE - slot * n) / 2;
  const highest = Math.max(...r.bars.map((b) => b.amount), 1);
  const topAt = r.by === "day" ? r.topDay.day : r.topDay.day.slice(0, 7);
  const few = n <= 7;
  return (
    <figure className="split-review-chart">
      <svg viewBox={`0 0 ${WIDE} 146`} aria-hidden="true">
        {r.bars.map((b, i) => {
          const h = Math.max(b.amount ? 4 : 2, (b.amount / highest) * TALL);
          const mid = left + slot * (i + 0.5);
          const isTop = b.when === topAt;
          return (
            <g key={b.when} className={isTop ? "is-top" : undefined}>
              <rect x={mid - wide / 2} y={BASE - h} width={wide} height={h} rx={Math.min(6, wide / 2, h / 2)} />
              {isTop && (
                <text className="split-review-chart-sum" x={Math.min(WIDE - 40, Math.max(40, mid))} y={BASE - h - 9}>
                  {sum(b.amount)}
                </text>
              )}
              {(few || i === 0 || i === n - 1) && (
                <text className={few ? undefined : i ? "is-last" : "is-first"} x={few ? mid : i ? WIDE : 0} y={BASE + 18}>
                  {label(b.when, few)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {caption && <figcaption className="split-review-sub">{caption}</figcaption>}
    </figure>
  );
}

function Story({ ledger, r, me, lang, year, onSettle, onSend }: { ledger: Ledger; r: Review; me: string | undefined; lang: Lang; year: number; onSettle?: () => void; onSend: () => void }) {
  const sum = (n: number) => money(n, ledger.currency, lang);
  const day = (d: string, weekday = false) => dayName(d, lang, year, weekday);
  const locale = lang === "zh" ? "zh-CN" : "en-CA";
  const month = (m: string) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "short", ...(+m.slice(0, 4) === year ? {} : { year: "numeric" }) }).format(new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 1)));
  const weekday = (d: string) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", weekday: "short" }).format(new Date(`${d}T00:00:00Z`));
  const kinds = r.kinds.slice(0, KINDS_SHOWN);
  const allKinds = r.kinds.reduce((n, k) => n + k.amount, 0);
  const payers = r.payers.slice(0, PAYERS_SHOWN);
  // (each one's part in the colour of their face)
  const tones = tonesOf(ledger.members);
  const allPaid = r.payers.reduce((n, p) => n + p.amount, 0);
  const left = r.transfers - r.done;
  const teas = inTeas(r.spent, ledger.currency);
  const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

  // the pages there are, in order: which is on show says what the turntable's edge has round it
  const names = ["cover", "spent", ...(kinds.length ? ["kinds"] : []), ...(r.bars.length > 1 ? ["days"] : []), "dearest", ...(payers.length ? ["payers"] : []), "end"];
  const [now, setNow] = useState(0);
  const page = names[now];
  const { stage, pages, turner } = useStage(names.length, (to) => {
    if (to === now) return;
    setNow(to);
    haptic(8);
  });
  // squared, and at the last page: the seal comes down on the world, once
  const [sealed, setSealed] = useState(false);
  useEffect(() => {
    if (left || page !== "end" || sealed) return;
    setSealed(true);
    haptic([24, 40, 12]);
    if (stage.current) throwLights(stage.current, Object.values(tones));
  }, [left, page, sealed, stage, tones]);

  return (
    <div className="split-review-story">
      <div className="split-review-steps" aria-hidden="true">
        {names.map((name, i) => (
          <span key={name} className={i <= now ? "is-done" : undefined} />
        ))}
      </div>
      <div className="split-review-scene">
        <div className={`split-review-stage${sealed ? " is-stamping" : ""}`} ref={stage} aria-hidden="true">
          <svg className="split-review-rings" viewBox="0 0 1000 1000">
            <Ring on={page === "spent"} parts={[{ part: 1, tone: "is-whole" }]} />
            <Ring on={page === "kinds"} parts={r.kinds.map((k) => ({ part: k.amount, tone: `is-kind ${CATEGORY_GEL[k.kind]}` }))} />
            <Ring on={page === "payers"} parts={r.payers.map((p) => ({ part: p.amount, tone: `is-tone-${tones[p.id] ?? 0}` }))} />
          </svg>
          <TurningWorld world={worldOf(ledger)} big turner={turner} />
          {!left && (
            <div className="split-seal">
              <span lang="zh-CN">{W.name.zh}</span>
              <span lang="en">{W.name.en}</span>
            </div>
          )}
        </div>
        {/* (a scroller of its own: it takes the keyboard's PageDown and space too) */}
        <div className="split-review-pages" ref={pages} tabIndex={0} role="region" aria-label={say(lang, "reviewTitle")}>
          <Page kind="is-cover">
            {() => (
              <>
                <p className={isLong(ledger.name) ? "split-review-name is-long" : "split-review-name"}>{ledger.name}</p>
                <p className="split-review-sub">{r.days > 1 ? say(lang, "reviewDays", { from: day(r.first), to: day(r.last), n: r.days }) : say(lang, "reviewOneDay", { day: day(r.first) })}</p>
                <FacePile ledger={ledger} most={6} />
                <p className="split-review-sub">{r.count === 1 ? say(lang, "reviewPeopleOne", { n: ledger.members.length }) : say(lang, "reviewPeople", { n: ledger.members.length, count: r.count })}</p>
                <p className="split-review-on" aria-hidden="true">
                  <ChevronDown />
                  {say(lang, "reviewOn")}
                </p>
              </>
            )}
          </Page>
          <Page head={say(lang, "reviewSpentHead")}>
            {(seen) => (
              <>
                <p className={`split-figure ${sizeClass(sum(r.spent))}`}>{seen ? <Rolling value={r.spent} from={0} currency={ledger.currency} lang={lang} /> : <span aria-hidden="true">{sum(0)}</span>}</p>
                <p className="split-review-sub">{r.days > 1 ? say(lang, "reviewEach", { each: sum(r.each), daily: sum(r.daily) }) : say(lang, "reviewEachOnly", { each: sum(r.each) })}</p>
                {teas && (
                  <p className="split-review-teas">
                    <CupSoda aria-hidden="true" />
                    <span>
                      <strong>{say(lang, "reviewTeas", { n: new Intl.NumberFormat(locale).format(teas.cups) })}</strong>
                      <small>{say(lang, "reviewTeasAt", { price: sum(teas.price) })}</small>
                    </span>
                  </p>
                )}
              </>
            )}
          </Page>
          {kinds.length > 0 && (
            <Page head={say(lang, "reviewKindsHead")}>
              {() => (
                <>
                  <p className="split-review-lead">{say(lang, "reviewKindTop", { kind: say(lang, CATEGORY_WORD[kinds[0].kind]), share: percent(kinds[0].amount, allKinds, lang) })}</p>
                  <ul className="split-review-list">
                    {kinds.map((k) => (
                      <li key={k.kind} className={`is-kind ${CATEGORY_GEL[k.kind]}`}>
                        <KindMark kind={k.kind} />
                        <span className="split-review-what">{say(lang, CATEGORY_WORD[k.kind])}</span>
                        <span className="split-review-sum">{sum(k.amount)}</span>
                        <span className="split-review-part">{percent(k.amount, allKinds, lang)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Page>
          )}
          {r.bars.length > 1 && (
            <Page head={say(lang, "reviewDaysHead")}>
              {() => (
                <>
                  <p className="split-review-lead">{say(lang, "reviewTopDay", { day: day(r.topDay.day, true), amount: sum(r.topDay.amount) })}</p>
                  <Days r={r} sum={sum} label={(when, short) => (r.by === "month" ? month(when) : short ? weekday(when) : day(when))} caption={r.by === "month" ? say(lang, "reviewMonths") : undefined} />
                </>
              )}
            </Page>
          )}
          <Page head={say(lang, "reviewDearestHead")}>
            {() => (
              <>
                <span className="split-review-mark">
                  <KindMark kind={categoryOf(r.dearest)} />
                </span>
                <p className="split-review-lead">{calledOf(r.dearest, lang) ?? say(lang, "reviewMystery")}</p>
                <p className={`split-figure ${sizeClass(sum(r.dearest.amount))}`}>{sum(r.dearest.amount)}</p>
                <p className="split-review-sub">{say(lang, "reviewDearestOn", { paid: paidBy(r.dearest, ledger, me, lang), day: day(spentOn(r.dearest)) })}</p>
              </>
            )}
          </Page>
          {payers.length > 0 && (
            <Page head={say(lang, "reviewPayersHead")}>
              {() => (
                <>
                  <p className="split-review-lead">{cap(say(lang, "reviewPayerTop", { who: nameFor(ledger, payers[0].id, me, lang), share: percent(payers[0].amount, allPaid, lang) }))}</p>
                  <ul className="split-review-list">
                    {payers.map((p) => (
                      <li key={p.id} className={`is-tone-${tones[p.id] ?? 0}`}>
                        <Face name={ledger.members.find((m) => m.id === p.id)?.name ?? ""} ledger={ledger} id={p.id} />
                        <span className="split-review-what">{nameFor(ledger, p.id, me, lang)}</span>
                        <span className="split-review-sum">{sum(p.amount)}</span>
                        <span className="split-review-part">{percent(p.amount, allPaid, lang)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Page>
          )}
          <Page kind="is-end">
            {() => (
              <>
                <p className="split-review-lead">
                  {r.transfers === 0 ? say(lang, "momentNobody") : left === 0 ? (r.transfers === 1 ? say(lang, "momentOne") : say(lang, "momentTransfers", { n: r.transfers })) : left === 1 ? say(lang, "reviewEndLeftOne") : say(lang, "reviewEndLeft", { n: left })}
                </p>
                <div className="split-review-acts">
                  <Button size="lg" block icon={Share} onClick={onSend}>
                    {say(lang, "reviewSend")}
                  </Button>
                  {left > 0 && onSettle && (
                    <Button tone="quiet" block onClick={onSettle}>
                      {say(lang, "reviewToSettle")}
                    </Button>
                  )}
                </div>
              </>
            )}
          </Page>
        </div>
      </div>
    </div>
  );
}
