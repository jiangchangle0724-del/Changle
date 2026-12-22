/**
 * 账本回顾 (review.ts works it out): a ledger's story, a page at a time. Each page is as tall as the
 * screen and settles into place as it is scrolled to; as it comes into view its figure rolls up
 * and its bars grow (with reduced motion, all of it is simply there). The cover (its name, its
 * days, its people), what it all came to, where it went, the dearest day, the dearest thing, who
 * paid, and how few transfers square it, with its picture to send (paint.ts, paintReview). It takes
 * the whole screen, as 记一笔 does; the ledger's ⋯ and 总结 on 结清 open it.
 */
import { ChevronDown, Share } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import type { Lang } from "../i18n";
import { sizeClass } from "../tools/money";
import { Button } from "../ui/Button";
import type { Ledger } from "./core";
import { dayName, money, percent } from "./format";
import { CATEGORY_GEL } from "./categories";
import { CATEGORY_WORD, nameFor, paidBy, spentOn } from "./lines";
import { Bar, Face, FacePile, KindMark, Rolling } from "./parts";
import { tonesOf } from "./people";
import { PosterSheet } from "./PosterSheet";
import { lookOf, paintReview } from "./paint";
import { reviewOf, reviewPicture, type Review } from "./review";
import { WorldPicture } from "./World";
import { worldOf } from "./worldname";
import { say, W } from "./words";

/** The kinds of spending shown as bars: the most first, the rest only in the list on 结清. */
const KINDS_SHOWN = 5;
/** The people shown as bars, the most paid first. */
const PAYERS_SHOWN = 6;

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
function Page({ head, cover = false, children }: { head?: string; cover?: boolean; children: (seen: boolean) => ReactNode }) {
  const [ref, seen] = useSeen<HTMLElement>();
  return (
    <section ref={ref} className={`split-review-page${cover ? " is-cover" : ""}${seen ? " is-in" : ""}`}>
      {head && <h2 className="split-review-head">{head}</h2>}
      {children(seen)}
    </section>
  );
}

/** A bar as long as its share of the longest (an SVG, so its length is an attribute, never a style). */
function Gauge({ part, top = false, tone }: { part: number; top?: boolean; tone: string }) {
  return (
    <svg className={`split-review-bar ${tone}${top ? " is-top" : ""}`} viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true">
      <rect className="split-review-bar-track" width="100" height="6" rx="3" />
      <rect className="split-review-bar-fill" width={Math.max(2, part * 100)} height="6" rx="3" />
    </svg>
  );
}

export function ReviewPage({ ledger, me, lang, onClose, onSettle }: { ledger: Ledger; me: string | undefined; lang: Lang; onClose: () => void; onSettle?: () => void }) {
  const r = useMemo(() => reviewOf(ledger), [ledger]);
  const [poster, setPoster] = useState(false);
  const year = new Date().getFullYear();
  const content = useMemo(() => (r ? JSON.stringify(reviewPicture(ledger, r, lang, year)) : ""), [ledger, r, lang, year]);
  return (
    <div className="split-page split-review">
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

function Story({ ledger, r, me, lang, year, onSettle, onSend }: { ledger: Ledger; r: Review; me: string | undefined; lang: Lang; year: number; onSettle?: () => void; onSend: () => void }) {
  const sum = (n: number) => money(n, ledger.currency, lang);
  const day = (d: string, weekday = false) => dayName(d, lang, year, weekday);
  const month = (m: string) => new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en-CA", { timeZone: "UTC", month: "short", ...(+m.slice(0, 4) === year ? {} : { year: "numeric" }) }).format(new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 1)));
  const kinds = r.kinds.slice(0, KINDS_SHOWN);
  const allKinds = r.kinds.reduce((n, k) => n + k.amount, 0);
  const payers = r.payers.slice(0, PAYERS_SHOWN);
  // (each one's bar in the colour of their face)
  const tones = tonesOf(ledger.members);
  const allPaid = r.payers.reduce((n, p) => n + p.amount, 0);
  const highest = Math.max(...r.bars.map((b) => b.amount));
  const left = r.transfers - r.done;
  const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
  return (
    <div className="split-review-pages">
      <Page cover>
        {() => (
          <>
            <WorldPicture world={worldOf(ledger)} big />
            <p className="split-review-name">{ledger.name}</p>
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
          </>
        )}
      </Page>
      {kinds.length > 0 && (
        <Page head={say(lang, "reviewKindsHead")}>
          {() => (
            <>
              <p className="split-review-lead">{say(lang, "reviewKindTop", { kind: say(lang, CATEGORY_WORD[kinds[0].kind]), share: percent(kinds[0].amount, allKinds, lang) })}</p>
              <ul className="split-review-list">
                {kinds.map((k, i) => (
                  <li key={k.kind}>
                    <KindMark kind={k.kind} />
                    <span className="split-review-what">{say(lang, CATEGORY_WORD[k.kind])}</span>
                    <span className="split-review-sum">
                      {sum(k.amount)}
                      <small>{percent(k.amount, allKinds, lang)}</small>
                    </span>
                    <Gauge part={k.amount / kinds[0].amount} top={i === 0} tone={`is-kind ${CATEGORY_GEL[k.kind]}`} />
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
              <figure className="split-review-chart">
                <svg viewBox={`0 0 ${r.bars.length * 10} 60`} preserveAspectRatio="none" aria-hidden="true">
                  {r.bars.map((b, i) => {
                    const h = highest ? (b.amount / highest) * 56 : 0;
                    const top = r.by === "day" ? b.when === r.topDay.day : b.when === r.topDay.day.slice(0, 7);
                    return <rect key={b.when} className={top ? "is-top" : undefined} x={i * 10 + 1.5} y={60 - Math.max(h, b.amount ? 1.5 : 0.5)} width="7" height={Math.max(h, b.amount ? 1.5 : 0.5)} rx="1.5" />;
                  })}
                </svg>
                <figcaption className="split-review-axis">
                  <span>{r.by === "day" ? day(r.bars[0].when) : month(r.bars[0].when)}</span>
                  {r.by === "month" && <span>{say(lang, "reviewMonths")}</span>}
                  <span>{r.by === "day" ? day(r.bars[r.bars.length - 1].when) : month(r.bars[r.bars.length - 1].when)}</span>
                </figcaption>
              </figure>
            </>
          )}
        </Page>
      )}
      <Page head={say(lang, "reviewDearestHead")}>
        {() => (
          <>
            <p className="split-review-lead">{r.dearest.note || r.dearest.merchant || say(lang, "noNote")}</p>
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
                {payers.map((p, i) => (
                  <li key={p.id}>
                    <Face name={ledger.members.find((m) => m.id === p.id)?.name ?? ""} ledger={ledger} id={p.id} />
                    <span className="split-review-what">{nameFor(ledger, p.id, me, lang)}</span>
                    <span className="split-review-sum">
                      {sum(p.amount)}
                      <small>{percent(p.amount, allPaid, lang)}</small>
                    </span>
                    <Gauge part={p.amount / payers[0].amount} top={i === 0} tone={`is-tone-${tones[p.id] ?? 0}`} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </Page>
      )}
      <Page>
        {(seen) => (
          <div className="split-review-end">
            {left === 0 && (
              <div className={`split-square${seen ? " is-stamping" : ""}`}>
                {/* (a div: on 结清 the box's last paragraph is its small print) */}
                <div className="split-seal" aria-hidden="true">
                  <span lang="zh-CN">{W.name.zh}</span>
                  <span lang="en">{W.name.en}</span>
                </div>
              </div>
            )}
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
          </div>
        )}
      </Page>
    </div>
  );
}
