import { useEffect, useState } from "react";
import { effSuit, power } from "../../shared/euchre";
import { adviseBid, isBoss, mindOfView, Weigher, whyCard, type Advice, type Mind } from "../../shared/euchreBrain";
import type { ECard, EuchreView } from "../../shared/protocol";

/** How many ways the unseen cards are dealt out before the whisper is sure of itself. */
const DEALS = 48;
/** ...in slices this long (ms), between frames, so a card in the air never waits for it. */
const SLICE = 5;

/**
 * 队友教我: what to do now and why, for whoever holds this phone. It knows only what this seat can see
 * (mindOfView). Naming trump is a sum and comes at once; a card is weighed by playing the hand out over
 * and over (Weigher), a few milliseconds at a time. Null while it isn't this seat's turn, or still thinking.
 */
export function useWhisper(v: EuchreView, on: boolean): Advice | null {
  const [said, setSaid] = useState<{ turn: string; advice: Advice } | null>(null);
  const mine = v.mySeat !== null && v.turn === v.mySeat && (v.phase === "bid1" || v.phase === "bid2" || v.phase === "discard" || v.phase === "play");
  const turn = on && mine ? `${v.handNo}-${v.phase}-${v.bids.length}-${v.hand.length}-${v.trick.length}` : "";
  useEffect(() => {
    if (!turn) return;
    const m = mindOfView(v);
    if (!m) return;
    if (v.phase !== "play") {
      const advice = adviseBid(m);
      if (advice) setSaid({ turn, advice });
      return;
    }
    const w = new Weigher(m, Math.random);
    const done = () => {
      const card = w.legal.length === 1 ? w.legal[0] : asPeopleLead(m, w.ranked()[0].card);
      setSaid({ turn, advice: { move: { t: "play", card }, why: whyCard(m, card) } });
    };
    if (w.legal.length === 1) return done();
    let id = 0;
    let tries = 0;
    const slice = () => {
      const end = performance.now() + SLICE;
      while (w.n < DEALS && performance.now() < end) {
        w.more();
        // (a deal that fits all that has been seen isn't always found: don't look for ever)
        if (++tries > DEALS * 4) return done();
      }
      if (w.n >= DEALS) return done();
      id = window.setTimeout(slice, 12);
    };
    id = window.setTimeout(slice, 30);
    return () => window.clearTimeout(id);
    // the turn says everything that can change what's best
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn]);
  return said && said.turn === turn ? said.advice : null;
}

/** Two cards that would do the same (the ace and king of a suit, both here): someone leading puts down the bigger one. */
function asPeopleLead(m: Mind, card: ECard): ECard {
  if (m.trick.length) return card;
  const same = m.hand.filter((c) => effSuit(c, m.trump) === effSuit(card, m.trump) && isBoss(c, m));
  if (!same.includes(card)) return card;
  const s = effSuit(card, m.trump);
  return same.reduce((a, b) => (power(b, m.trump!, s) > power(a, m.trump!, s) ? b : a));
}

const KEY = "changle.euchre.coach";

/** Whether this phone wants the whisper: on until someone turns it off. */
export function useCoachOn(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(KEY) !== "0";
    } catch {
      return true;
    }
  });
  return [
    on,
    (next) => {
      setOn(next);
      try {
        localStorage.setItem(KEY, next ? "1" : "0");
      } catch {
        /* a private window: it asks again next time */
      }
    },
  ];
}
