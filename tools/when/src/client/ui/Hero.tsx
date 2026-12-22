// The answer, first thing on the page: the best time in large words over the round table with
// everyone who can make it sitting round it. A swipe goes to the second and the third best, the
// turntable turning with the finger, and people get up and sit down as the time changes. The
// swiping is the browser's own scrolling, so it can be caught, reversed and flicked like any other.
import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Activity } from "../../engine";
import { t } from "../i18n";
import { seatAt, seatPlan, VIEW } from "../seats";
import { IconBack, still, useLang } from "./common";
import { RoundTable, type Guest } from "./Table";

/** How far the turntable goes round from one time to the next, in degrees. */
const TURN = 120;

export type HeroTime = { key: string; head: ComponentChildren; label: string };

export function Hero({ times, at, onAt, guests, mine, activity, sitDown, onGuest }: { times: readonly HeroTime[]; at: number; onAt: (at: number) => void; guests: readonly Guest[]; mine: boolean; activity: Activity; sitDown: string | null; onGuest: (id: string) => void }) {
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
  // fewer times than before, and the one shown isn't there any more
  useEffect(() => {
    if (at > times.length - 1) onAt(Math.max(0, times.length - 1));
  }, [times.length]);

  /** The pages lie over the table, so a swipe anywhere moves them: a tap on a person is worked out from where it is. */
  const tapped = (e: MouseEvent) => {
    const box = holder.current?.querySelector("svg")?.getBoundingClientRect();
    if (!box) return;
    const scale = VIEW.w / box.width;
    const who = seatAt(seatPlan(guests.length, mine), (e.clientX - box.left) * scale - VIEW.w / 2, (e.clientY - box.top) * scale - VIEW.h / 2);
    if (who !== null) onGuest(guests[who].id);
  };

  return (
    <section class="hero" data-many={times.length > 1 ? "" : undefined}>
      <div class="hero-table" ref={holder}>
        <RoundTable guests={guests} mine={mine} activity={activity} label={times[at]?.label ?? ""} susan={susan} sitDown={sitDown} />
      </div>
      <div class="hero-track" ref={track} onScroll={scrolled} onClick={tapped}>
        {times.map((time, i) => (
          <div class="hero-page" key={time.key} aria-hidden={i === at ? undefined : "true"}>
            {time.head}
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
