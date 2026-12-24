// A new order, said out loud on the merchant's pages (Desk.tsx, MyOffer.tsx), as a takeaway app's
// tablet does: a short chime (sound.ts), a buzz where the phone can, and while the page is out of
// sight, how many came in its tab's title until it's looked at. The chime and the buzz are the
// merchant's to turn off, kept on this phone (on unless turned off).
import { useState } from "preact/hooks";
import { dingOn, pushedHere, setDingOn } from "../api";
import { t } from "../i18n";
import { IconBell, IconBellOff } from "./common";
import { IconSun } from "./icons-my";
import { PushChip, setMorning, usePush } from "./push";
import { notes, readySound } from "./sound";

/** Two bright notes, rising: what a new order sounds like. Silent until a tap has readied the sound. */
const chime = () =>
  notes([
    [880, 0],
    [1318.5, 0.15],
  ]);

// the tab's title while new orders wait to be seen: what it was, and how many came
let titled: string | null = null;
let waiting = 0;
function seen(): void {
  if (document.hidden || titled === null) return;
  document.title = titled;
  titled = null;
  waiting = 0;
  document.removeEventListener("visibilitychange", seen);
}

/** 对上收款: payments matched to orders, as a till rings: three notes rising (unless turned off, and not out of sight). */
export function sold(): void {
  if (!dingOn() || document.hidden) return;
  void notes([
    [1046.5, 0],
    [1318.5, 0.09],
    [1568, 0.18],
  ]);
}

/** `n` new orders came in: the chime and a buzz (unless turned off), and the count in the title while the page is out of sight. */
export function ding(n: number): void {
  if (document.hidden) {
    if (titled === null) {
      titled = document.title;
      document.addEventListener("visibilitychange", seen);
    }
    waiting += n;
    document.title = `(${waiting}) ${t("dingTab")} · ${titled}`;
  }
  if (!dingOn()) return;
  void chime();
  // (a phone buzzes only for a page that has been tapped: asking before that only earns a warning)
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([100, 60, 100]);
}

/**
 * The line over a list that keeps itself up to date: that it does, the sound to turn on or off
 * (turning it on plays it), and the phone told with it locked (push.tsx). `say`: the page's toast. `mornings` (under 店铺):
 * whether that phone hears each morning too what's due (早上一条, T119).
 */
export function DingRow({ say, books = false, mornings = false }: { say: (text: string) => void; /** a place that takes bookings, not orders */ books?: boolean; mornings?: boolean }) {
  const [on, setOn] = useState(dingOn);
  const push = usePush({ kind: "merchant" }, say);
  const [early, setEarly] = useState(() => pushedHere().morning);
  const [asking, setAsking] = useState(false);
  async function turn() {
    setAsking(true);
    const told = await setMorning(!early);
    if (told) setEarly(!early);
    say(t(!told ? "netDown" : early ? "morningOff" : "morningOn"));
    setAsking(false);
  }
  return (
    <div class="ding-row">
      <p class="live">
        <span class="live-dot" aria-hidden="true" />
        {t(books ? "dingLiveBook" : "dingLive")}
      </p>
      <div class="ding-acts">
        <button
          type="button"
          class="tab ding"
          aria-pressed={on}
          onClick={() => {
            setOn(!on);
            setDingOn(!on);
            if (on) return;
            readySound();
            void chime();
          }}
        >
          {on ? <IconBell /> : <IconBellOff />}
          {t("dingLabel")}
        </button>
        <PushChip push={push} label={t("pushMine")} />
        {mornings && push.on && (
          <button type="button" class="tab ding" aria-pressed={early} disabled={asking} onClick={() => void turn()}>
            <IconSun size={18} />
            {t("morningLabel")}
          </button>
        )}
      </div>
    </div>
  );
}
