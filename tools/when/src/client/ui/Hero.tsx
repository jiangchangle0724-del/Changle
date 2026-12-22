// The answer, first thing on the page: the best time in large words over the round table with
// everyone who can make it sitting round it. A swipe goes to the second and the third best, the
// turntable turning with the finger, and people get up and sit down as the time changes. The
// swiping is the browser's own scrolling, so it can be caught, reversed and flicked like any other.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import type { Activity } from "../../engine";
import { t } from "../i18n";
import { useRoom, viewHeight } from "../room";
import { seatAt, seatPlan, VIEW } from "../seats";
import { GLIDE, IconBack, still, useLang } from "./common";
import { RoundTable, type Guest } from "./Table";

/** How far the turntable goes round from one time to the next, in degrees. */
const TURN = 120;
/** The smallest the table gets where there's little height: the names round it can still be read. */
const TABLE_LEAST = 300;

export type HeroTime = { key: string; head: ComponentChildren; label: string };

export function Hero({ times, at, onAt, guests, mine, exact, activity, sitDown, onGuest }: { times: readonly HeroTime[]; at: number; onAt: (at: number) => void; guests: readonly Guest[]; mine: boolean; /** the table is set for these guests and no more */ exact: boolean; activity: Activity; sitDown: string | null; onGuest: (id: string) => void }) {
  useLang();
  const track = useRef<HTMLDivElement>(null);
  const susan = useRef<SVGGElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  // where the pages are going, while the arrows move them: the pages passed on the way aren't picked
  const going = useRef<number | null>(null);

  const scrolled = () => {
    const el = track.current!;
    const x = el.clientWidth ? el.scrollLeft / el.clientWidth : 0;
    if (susan.current && !still()) susan.current.style.transform = `rotate(${-x * TURN}deg)`;
    const now = Math.min(times.length - 1, Math.max(0, Math.round(x)));
    if (going.current !== null) {
      if (Math.abs(x - going.current) < 0.02) going.current = null;
      return;
    }
    if (now !== at) onAt(now);
  };
  const go = (to: number) => {
    const next = Math.min(times.length - 1, Math.max(0, to));
    going.current = next;
    onAt(next);
    track.current?.scrollTo({ left: next * track.current.clientWidth, behavior: still() ? "auto" : "smooth" });
  };
  // the page's width changed (a phone turned round): the time shown stays the one shown
  useEffect(() => {
    const keep = () => track.current && (track.current.scrollLeft = at * track.current.clientWidth);
    addEventListener("resize", keep);
    return () => removeEventListener("resize", keep);
  }, [at]);
  // Answers came in and the best times are others now. Whoever was looking at the best still is;
  // whoever had gone on to another time stays with that one, wherever it comes now.
  const shown = useRef(times[at]?.key);
  useLayoutEffect(() => {
    const now = at === 0 ? 0 : Math.max(0, times.findIndex((time) => time.key === shown.current));
    if (now !== at) onAt(now);
    if (track.current) track.current.scrollLeft = now * track.current.clientWidth;
  }, [times.map((time) => time.key).join()]);
  useEffect(() => void (shown.current = times[at]?.key));

  // where there's little height, the table takes what's left between the words (the longest of the
  // three) and the button, so everyone's seat is in sight, the nearest one too
  const room = useRoom();
  const words = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = words.current!;
    el.style.removeProperty("--table-w");
    const foot = document.querySelector<HTMLElement>(".foot-in");
    if (room === "plenty" || !foot) return;
    const head = Math.max(...[...el.querySelectorAll<HTMLElement>(".hero-head")].map((x) => x.offsetHeight));
    const button = foot.offsetHeight + parseFloat(getComputedStyle(foot.parentElement!).paddingBottom);
    const fits = Math.floor(((viewHeight() - button - (el.getBoundingClientRect().top + scrollY) - head) * VIEW.w) / VIEW.h);
    if (fits < holder.current!.querySelector("svg")!.clientWidth) el.style.setProperty("--table-w", `${Math.max(TABLE_LEAST, fits)}px`);
  });

  // the words over it take more room, or less (the first best time, in place of "waiting for friends"):
  // the table glides to where it stands now, growing into its new size as it goes
  const stood = useRef<{ top: number; wide: number; page: number } | null>(null);
  useLayoutEffect(() => {
    const el = holder.current!;
    const was = stood.current;
    const now = (stood.current = { top: el.offsetTop, wide: el.querySelector("svg")!.clientWidth, page: innerWidth });
    // a phone turned round is another page altogether
    if (!was || was.page !== now.page || (Math.abs(was.top - now.top) < 2 && Math.abs(was.wide - now.wide) < 2) || still() || typeof el.animate !== "function") return;
    const from = `translateY(${was.top - now.top}px) scale(${now.wide ? was.wide / now.wide : 1})`;
    el.animate([{ transform: from, transformOrigin: "50% 0" }, { transform: "none", transformOrigin: "50% 0" }], { duration: 480, easing: GLIDE });
  });

  /** The pages lie over the table, so a swipe anywhere moves them: a tap on a person is worked out from where it is. */
  const tapped = (e: MouseEvent) => {
    const box = holder.current?.querySelector("svg")?.getBoundingClientRect();
    if (!box) return;
    const scale = VIEW.w / box.width;
    const who = seatAt(seatPlan(guests.length, mine, exact), (e.clientX - box.left) * scale - VIEW.w / 2, (e.clientY - box.top) * scale - VIEW.h / 2);
    if (who !== null) onGuest(guests[who].id);
  };

  return (
    <section class="hero" ref={words} data-many={times.length > 1 ? "" : undefined}>
      <div class="hero-table" ref={holder}>
        <RoundTable guests={guests} mine={mine} exact={exact} activity={activity} label={times[at]?.label ?? ""} susan={susan} sitDown={sitDown} />
      </div>
      <div class="hero-track" ref={track} onScroll={scrolled} onClick={tapped} {...(times.length > 1 ? { role: "group", tabIndex: 0, "aria-label": t("heroTimes") } : {})}>
        {/* a page is a place, not a time: the browser keeps to the element it stands on when they change places */}
        {times.map((time, i) => (
          <div class="hero-page" key={i} aria-hidden={i === at ? undefined : "true"}>
            <div class="hero-head" key={time.key}>
              {time.head}
            </div>
          </div>
        ))}
      </div>
      {times.length > 1 && (
        <div class="hero-dots" role="group" aria-label={t("heroTimes")}>
          <button type="button" class="hero-go" aria-label={t("heroBefore")} disabled={at === 0} onClick={() => go(at - 1)}>
            <IconBack size={18} />
          </button>
          {times.map((time, i) => (
            <button type="button" key={time.key} class="hero-dot" aria-label={t("heroNth", { n: i + 1 })} aria-current={i === at ? "true" : undefined} onClick={() => go(i)}>
              <i />
            </button>
          ))}
          <button type="button" class="hero-go hero-next" aria-label={t("heroAfter")} disabled={at === times.length - 1} onClick={() => go(at + 1)}>
            <IconBack size={18} />
          </button>
        </div>
      )}
    </section>
  );
}
