import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Sheet } from "../../components/Sheet";
import type { Lang } from "../../i18n";
import { haptic } from "../../lib/sfx";
import { convert, type Code, type Rates } from "../money";
import { NOTES } from "./note";
import { lastMonths, shapeOf, yearOf, type Day } from "./trend";
import { nameOf, rateText } from "./words";

const SPANS = [
  { months: 1, zh: "1 个月", en: "1 month", past: { zh: "过去一个月", en: "the past month" } },
  { months: 3, zh: "3 个月", en: "3 months", past: { zh: "过去三个月", en: "the past 3 months" } },
  { months: 12, zh: "1 年", en: "1 year", past: { zh: "过去一年", en: "the past year" } },
] as const;

const EN_MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** 2026-12-21 as it's said; the year too when it isn't this one */
function dayWords(on: string, lang: Lang) {
  const [y, m, d] = on.split("-").map(Number);
  const other = y !== new Date().getFullYear();
  if (lang === "zh") return `${other ? `${y}年` : ""}${m}月${d}日`;
  return `${EN_MONTH[m - 1]} ${d}${other ? `, ${y}` : ""}`;
}

/** what was looked at last, for the next time it's opened */
const last: { to: Code | null; months: 1 | 3 | 12 } = { to: null, months: 12 };

type Of = { lang: Lang; from: Code; others: Code[]; rates: Rates | null };
export const trendTitle = (from: Code, lang: Lang) => (lang === "zh" ? `${nameOf(from, lang)}的走势` : `${from} over time`);

export function TrendSheet({ open, onClose, ...of }: { open: boolean; onClose: () => void } & Of) {
  return (
    <Sheet open={open} onClose={onClose} title={trendTitle(of.from, of.lang)}>
      <Trend open={open} {...of} />
    </Sheet>
  );
}

/**
 * 走势: is today a high day or a low one? The year's line, a finger along it, and the plain facts. No
 * advice. `open`: the past is asked for only while it is; `brief`: beside the keypad, on a computer.
 */
export function Trend({ open, brief = false, lang, from, others, rates }: { open: boolean; brief?: boolean } & Of) {
  const zh = lang === "zh";
  const [picked, setPicked] = useState(last.to);
  const choices = others.length ? others : ([from === "CNY" ? "CAD" : "CNY"] as Code[]);
  const to = picked && choices.includes(picked) ? picked : choices[0];
  const [months, setMonths] = useState(last.months);
  /** being asked for (undefined), out of reach (null), or here */
  const [year, setYear] = useState<Day[] | null | undefined>(undefined);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!open) return;
    let gone = false;
    setYear(undefined);
    yearOf(from, to).then(
      (d) => !gone && setYear(d.length > 1 ? d : null),
      () => !gone && setYear(null),
    );
    return () => {
      gone = true;
    };
  }, [open, from, to, tries]);

  const live = rates ? convert(rates, 1, from, to) : NaN;
  const now = Number.isFinite(live) ? live : (year?.[year.length - 1]?.rate ?? NaN);
  // a yen is worth less than a cent: a hundred or a thousand of it says more
  const unit = now < 0.01 ? 1000 : now < 0.1 ? 100 : 1;
  const days = useMemo(() => (year ? lastMonths(year, months) : []), [year, months]);
  const shape = shapeOf(days, now);
  const span = SPANS.find((s) => s.months === months)!;
  const [at, setAt] = useState<Day | null>(null);
  useEffect(() => void Object.assign(last, { to: picked, months }), [picked, months]);
  useEffect(() => setAt(null), [days]);

  const sentence = () => {
    if (!shape) return "";
    const past = span.past[lang];
    if (shape.below === 0) return zh ? `今天是${past}里最低的` : `The lowest of ${past}`;
    if (shape.below === shape.count) return zh ? `今天是${past}里最高的` : `The highest of ${past}`;
    const pct = Math.max(1, Math.min(99, Math.round((shape.below / shape.count) * 100)));
    return pct >= 50 ? (zh ? `今天比${past}里 ${pct}% 的日子高` : `Higher than ${pct}% of days in ${past}`) : zh ? `今天比${past}里 ${100 - pct}% 的日子低` : `Lower than ${100 - pct}% of days in ${past}`;
  };
  const figure = (v: number) => rateText(v * unit);

  return (
    <div className="trend">
      {choices.length > 1 && (
        <div className="trend-to" role="group" aria-label={zh ? "换成" : "Against"}>
          {choices.map((c) => (
            <button key={c} type="button" className="day-chip" aria-pressed={c === to} onClick={() => setPicked(c)}>
              {zh ? nameOf(c, lang) : c}
            </button>
          ))}
        </div>
      )}
      <div className="trend-now">
        <span className="trend-day">{at ? dayWords(at.on, lang) : zh ? "现在" : "Now"}</span>
        <strong className="tabular">
          <small>
            {unit} {zh ? nameOf(from, lang) : from} =
          </small>{" "}
          {Number.isFinite(now) ? figure(at ? at.rate : now) : "…"} <small>{zh ? nameOf(to, lang) : to}</small>
        </strong>
        <span className="trend-say" role="status">
          {sentence()}
        </span>
      </div>
      {year === null ? (
        <div className="trend-none">
          <p>{zh ? "取不到历史汇率。上面的换算不受影响。" : "The past rates are out of reach. Converting still works."}</p>
          <button type="button" className="day-chip" onClick={() => setTries((n) => n + 1)}>
            {zh ? "再试一次" : "Try again"}
          </button>
        </div>
      ) : shape ? (
        <Line days={days} now={now} color={NOTES[to].ink[1]} onAt={setAt} at={at} label={sentence()} figure={figure} />
      ) : (
        <div className="trend-wait" aria-busy="true" />
      )}
      <div className="seg">
        {SPANS.map((s) => (
          <button key={s.months} type="button" aria-pressed={s.months === months} onClick={() => setMonths(s.months)}>
            {s[lang]}
          </button>
        ))}
      </div>
      {shape && !brief && (
        <dl className="trend-facts">
          <div>
            <dt>{zh ? "最高" : "Highest"}</dt>
            <dd className="tabular">{figure(shape.high.rate)}</dd>
            <dd>{dayWords(shape.high.on, lang)}</dd>
          </div>
          <div>
            <dt>{zh ? "最低" : "Lowest"}</dt>
            <dd className="tabular">{figure(shape.low.rate)}</dd>
            <dd>{dayWords(shape.low.on, lang)}</dd>
          </div>
          <div>
            <dt>{zh ? `${span.zh}前到现在` : `Since ${span.en} ago`}</dt>
            <dd className="tabular">
              {shape.change >= 0 ? "+" : "−"}
              {Math.abs(shape.change * 100).toFixed(1)}%
            </dd>
            <dd className="tabular">{figure(days[0].rate)}</dd>
          </div>
        </dl>
      )}
      <p className="till-note">
        {brief
          ? zh
            ? "历史来自加拿大央行，每个工作日一个数。"
            : "Past rates: Bank of Canada, one figure each business day."
          : zh
            ? "历史数据来自加拿大央行，每个工作日一个数，是市场中间价，银行和换汇店会差一些。以前的走势说明不了以后。"
            : "Past rates: Bank of Canada, one figure each business day. They're mid-market; banks and exchange counters differ. The past says nothing certain about what comes next."}
      </p>
    </div>
  );
}

const [W, H] = [340, 176];
const PAD = { x: 10, top: 24, bottom: 24 };

function Line({ days, now, color, at, onAt, label, figure }: { days: Day[]; now: number; color: string; at: Day | null; onAt: (d: Day | null) => void; label: string; figure: (v: number) => string }) {
  const id = useId();
  const box = useRef<SVGSVGElement>(null);
  const { low, high } = shapeOf(days, now)!;
  const [lo, hi] = [Math.min(low.rate, now), Math.max(high.rate, now)];
  const x = (i: number) => PAD.x + (i / (days.length - 1)) * (W - 2 * PAD.x);
  const y = (v: number) => H - PAD.bottom - ((v - lo) / (hi - lo || 1)) * (H - PAD.top - PAD.bottom);
  const path = days.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d.rate).toFixed(1)}`).join("");
  const last = days.length - 1;
  const pick = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    const i = Math.max(0, Math.min(last, Math.round((((e.clientX - r.left) / r.width) * W - PAD.x) / ((W - 2 * PAD.x) / last))));
    if (days[i] !== at) {
      onAt(days[i]);
      haptic(3);
    }
  };
  const mark = at ? days.indexOf(at) : -1;
  /** a label over a point, kept inside the picture */
  const tag = (d: Day, above: boolean) => {
    const px = x(days.indexOf(d));
    return (
      <g className="trend-tag">
        <circle cx={px} cy={y(d.rate)} r="3.5" fill={color} />
        <text x={Math.max(26, Math.min(W - 26, px))} y={y(d.rate) + (above ? -9 : 17)} textAnchor="middle">
          {figure(d.rate)}
        </text>
      </g>
    );
  };
  return (
    <svg
      ref={box}
      className="trend-line"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pick(e);
      }}
      onPointerMove={(e) => (e.buttons || e.pointerType === "mouse") && pick(e)}
      onPointerUp={(e) => e.pointerType !== "mouse" && onAt(null)}
      onPointerCancel={() => onAt(null)}
      onPointerLeave={() => onAt(null)}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.3" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${path}L${x(last)} ${H - 6}L${x(0)} ${H - 6}z`} fill={`url(#${id})`} />
      <path key={path.length} className="trend-path" d={path} pathLength={1} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {mark < 0 && tag(high, true)}
      {mark < 0 && low !== high && tag(low, false)}
      {mark >= 0 && (
        <g>
          <line x1={x(mark)} x2={x(mark)} y1="6" y2={H - 6} className="trend-rule" />
          <circle cx={x(mark)} cy={y(days[mark].rate)} r="6" fill={color} className="trend-dot" />
        </g>
      )}
      {mark < 0 && <circle cx={x(last)} cy={y(days[last].rate)} r="5" fill={color} className="trend-dot" />}
    </svg>
  );
}
