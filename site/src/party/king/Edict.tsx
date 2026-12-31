import { Pause, Play, RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { Fragment, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Lang, T } from "../../i18n";
import type { KingFrom } from "../../shared/protocol";
import { reduced } from "../../lib/anim";
import { haptic, sfx } from "../../lib/sfx";
import { Tick } from "../../lib/tick";
import { useWakeLock } from "../sensors";
import { CROWN_LINE } from "./slipArt";
import { playUnroll } from "./sound";
import { breaks, pieces, wordsOf, type Named } from "./words";

export { plainWords, type Named } from "./words";

/** Words that break between words in Chinese too (with `word-break: keep-all`). */
export const flow = (s: string, lang: Lang, key: number) =>
  lang === "zh" ? (
    <Fragment key={key}>
      {pieces(s).map((w, i, all) => (
        <Fragment key={i}>
          {i > 0 && breaks(all[i - 1], w) && <wbr />}
          {w}
        </Fragment>
      ))}
    </Fragment>
  ) : (
    <Fragment key={key}>{s}</Fragment>
  );

/**
 * An order's words with its numbers standing in them as coins: empty ones while the king is choosing,
 * numbers once they're called, and names once the lamps have found who holds them.
 */
export function OrderWords({ text, lang, nums = [], who = [], at }: { text: T; lang: Lang; nums?: (number | undefined)[]; who?: (Named | undefined)[]; /** the blank being filled now */ at?: number }) {
  // (a coin keeps what belongs to it: 3号, No. 3)
  const parts = wordsOf(text, lang, who.some(Boolean)).split(/((?:No\. )?\{[a-f]\}(?:号|'s)?)/);
  return (
    <>
      {parts.map((p, i) => {
        const m = /^(No\. )?\{([a-f])\}(号|'s)?$/.exec(p);
        if (!m) return p ? flow(p, lang, i) : null;
        const k = "abcdef".indexOf(m[2]);
        const w = who[k];
        if (w)
          return (
            <span key={i} className="kg-nb">
              <span className="kg-who" style={{ "--who": w.color } as CSSProperties}>
                <b className="kg-coin is-tiny">{w.n}</b>
                {w.name}
              </span>
              {m[3]}
            </span>
          );
        const n = nums[k];
        return (
          <span key={i} className="kg-nb">
            {m[1]}
            <b className={`kg-coin${n === undefined ? " is-blank" : ""}${at === k ? " is-next" : ""}`}>{n ?? "?"}</b>
            {m[3]}
          </span>
        );
      })}
    </>
  );
}

/** Where an order comes from, over its words: the flag, the place, and what it's called there. */
export function Origin({ from, lang }: { from: KingFrom; lang: Lang }) {
  return (
    <span className="kg-from">
      <img src={`/art/flags/${from.flag}.svg`} alt="" width="20" height="20" decoding="async" draggable={false} />
      <span>
        <b>{from.place[lang]}</b> {from.name[lang]}
      </span>
    </span>
  );
}

/** An edict that comes from elsewhere unrolls first; this long after, the seal comes down (seconds; king.css has it too). */
export const UNROLL = 0.34;
/** How much there is to read: a Chinese character takes the room of two letters. */
const bulk = (s: string) => [...s].reduce((n, c) => n + (c > "\u2e7f" ? 2 : 1), 0);

/**
 * The edict: gold silk between two lacquer rollers. It unrolls where it arrives and then the seal is
 * slammed on it. On the phone it was written on (`still`) it's open already: it glides from under the
 * king's hands to where it's read, and the seal comes straight down.
 */
export function Edict({ lang, sealed = false, slam = false, still = false, children, foot, say, from, over, size }: { lang: Lang; sealed?: boolean; /** the seal lands now, not already there */ slam?: boolean; still?: boolean; children: ReactNode; foot?: ReactNode; say?: string; from?: KingFrom; /** a line over the words (天意's) */ over?: ReactNode; /** what its letters are sized for, when it isn't what's said now */ size?: string }) {
  const zh = lang === "zh";
  // (as it came: what happens later doesn't roll it up again)
  const [open] = useState(still);
  const calm = reduced();
  useEffect(() => {
    if (!open) playUnroll();
  }, [open]);
  const glide = (open || !sealed) && !calm;
  return (
    <motion.section
      className={`kg-edict${sealed ? " is-sealed" : ""}${slam ? " is-slam" : ""}${open ? " is-still" : ""}`}
      data-long={bulk(size ?? say ?? "") > 64 ? true : undefined}
      aria-label={say && from ? `${from.place[lang]}${zh ? "，" : ", "}${from.name[lang]}${zh ? "。" : ". "}${say}` : say}
      layoutId={glide ? "king-edict" : undefined}
      layout={glide ? "position" : undefined}
      transition={{ type: "spring", duration: 0.42, bounce: 0.14 }}
    >
      <div className="kg-scroll">
        <i className="kg-roller is-l" aria-hidden="true" />
        <div className="kg-silk">
          <p className="kg-proclaim" lang={zh ? "zh-CN" : "en"}>
            {zh ? "奉天承运，国王诏曰" : "By order of the king"}
          </p>
          {from && <Origin from={from} lang={lang} />}
          {over}
          <p className="kg-order" lang={zh ? "zh-CN" : "en"} aria-hidden={say ? true : undefined}>
            {children}
          </p>
          {foot}
          <p className="kg-amen">{zh ? "钦此" : "So be it"}</p>
          <Seal />
        </div>
        <i className="kg-roller is-r" aria-hidden="true" />
      </div>
    </motion.section>
  );
}

const crownD = `M${CROWN_LINE.map(([x, y]) => `${(50 + x * 30).toFixed(1)} ${(42 - y * 26).toFixed(1)}`).join("L")}Z`;
/** The king's seal: a crown over 常乐, cut in red. */
export function Seal() {
  const id = useId();
  return (
    <svg className="kg-seal" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        {/* a seal pressed by hand: the ink takes unevenly */}
        <filter id={id} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" />
        </filter>
      </defs>
      <g filter={`url(#${id})`}>
        <rect x="5" y="5" width="90" height="90" rx="13" fill="#c8102f" />
        <rect x="11.500" y="11.500" width="77" height="77" rx="8" fill="none" stroke="#ffe4b0" strokeWidth="2.6" />
        <path d={crownD} fill="#ffe4b0" stroke="#ffe4b0" strokeWidth="4" strokeLinejoin="round" />
        <text x="50" y="83" textAnchor="middle" fontSize="25" fontWeight="900" fill="#ffe4b0" letterSpacing="3" style={{ fontFamily: "'PingFang SC', 'Noto Sans SC', 'Noto Sans CJK SC', 'Microsoft YaHei', sans-serif" }}>
          常乐
        </text>
      </g>
    </svg>
  );
}

/** An order that names a time gets a clock in the edict: tap to start, tap to hold, and it knocks when it's up. */
export function OrderClock({ seconds, lang }: { seconds: number; lang: Lang }) {
  const zh = lang === "zh";
  const [left, setLeft] = useState(seconds);
  const [on, setOn] = useState(false);
  const ends = useRef(0);
  const last = useRef(seconds);
  useWakeLock(on);
  useEffect(() => {
    if (!on) return;
    ends.current = performance.now() + left * 1000;
    last.current = Math.ceil(left);
    const id = window.setInterval(() => {
      const l = Math.max(0, (ends.current - performance.now()) / 1000);
      setLeft(l);
      const s = Math.ceil(l);
      if (s !== last.current) {
        last.current = s;
        if (s > 0 && s <= 5) sfx.countdown(s);
      }
      if (l <= 0) {
        setOn(false);
        sfx.timeUp();
        haptic([40, 60, 40]);
      }
    }, 100);
    return () => window.clearInterval(id);
    // (what's left is read when it starts)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
  const done = left <= 0;
  const s = Math.ceil(left);
  const shown = s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : String(s);
  const press = () => {
    if (done) {
      setLeft(seconds);
      setOn(true);
    } else setOn((x) => !x);
  };
  const Icon = done ? RotateCcw : on ? Pause : Play;
  return (
    <button type="button" className={`kg-clock${on ? " is-on" : ""}${done ? " is-done" : ""}`} onClick={press} style={{ "--left": left / seconds } as CSSProperties} aria-label={done ? (zh ? "时间到，再来一次" : "Time's up. Go again") : on ? (zh ? `暂停，还剩 ${shown}` : `Pause, ${shown} left`) : undefined}>
      <Icon size={18} aria-hidden="true" />
      <span className="tabular">{done ? (zh ? "时间到" : "Time's up") : shown}</span>
      {!done && !on && <span>{zh ? "开始计时" : "Start"}</span>}
      <Tick />
    </button>
  );
}

/** The numbers to call: coins to tap. The ones picked wear the order they were picked in. (`children`: what else can be called, beside them.) */
export function Numbers({ count, picked, lang, onPick, children }: { count: number; picked: number[]; lang: Lang; onPick: (n: number) => void; children?: ReactNode }) {
  const zh = lang === "zh";
  return (
    <div className={`kg-numbers${count > 10 ? " is-many" : ""}`} role="group" aria-label={zh ? "点号" : "Call numbers"}>
      {Array.from({ length: count }, (_, i) => i + 1).map((n) => {
        const k = picked.indexOf(n);
        return (
          <button key={n} type="button" className={`kg-coin is-pick${k >= 0 ? " is-on" : ""}`} aria-pressed={k >= 0} aria-label={zh ? `${n} 号` : `No. ${n}`} onClick={() => onPick(n)}>
            {n}
            <Tick />
          </button>
        );
      })}
      {children}
    </div>
  );
}
