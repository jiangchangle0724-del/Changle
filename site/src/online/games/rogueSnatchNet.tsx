/**
 * 抢票 online (games/rogueSnatch.tsx has how it looks and sounds): the room says who is after the bathroom pass,
 * waits for its holder to take them on, picks the moment for the word and decides; every screen shows it from
 * its own side. The two of them slap on their own phones, and each phone times its own owner's hand from when
 * its own screen said 抢, so nobody loses the pass to their Wi-Fi.
 */
import { AnimatePresence } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { TimerArc } from "../../components/TimerArc";
import { canSnatch, SNATCH_MS } from "../../data/rogue13";
import { warmFight } from "../../games/rogueHost";
import { Snatch, useSnatchSound, warmSnatch, type SnatchNow } from "../../games/rogueSnatch";
import { haptic, sfx } from "../../lib/sfx";
import type { RogueView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { useWatching } from "../players";
import { useReached, useRoom } from "../RoomContext";

/** The taps that come right behind the one that took it up are the same finger's. */
const SETTLE_MS = 450;

/** The fight as the room tells it, for a phone or the big screen (TvRogue.tsx); `mine`: what this phone's own hand has done that the room hasn't said yet. */
export function useFight(v: RogueView, colors: Record<string, number>, mine?: { me: string; at: number; ms: number } | null): SnatchNow | null {
  const { nameOf } = useRoom();
  const it = v.interrupt?.kind === "snatch" ? v.interrupt : null;
  const word = useReached(it?.phase === "set" ? it.opens : null);
  if (!it) return null;
  const f = (id: string) => ({ id, name: nameOf(id), color: colors[id] ?? 0 });
  const step = it.phase === "set" ? (word ? "go" : "wait") : it.phase;
  return { holder: f(it.holder), taker: f(it.by), step, slaps: it.phase === "set" ? (mine?.at === it.opens ? { [mine.me]: mine.ms } : {}) : it.slaps, won: it.won, why: it.why };
}

/** Everybody's phone: the two who are at it have a half to slap, the others look on. */
export function NetSnatch({ v, colors, sound, offset }: { v: RogueView; colors: Record<string, number>; sound: boolean; offset: number }) {
  const { me, g, nameOf } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const watching = useWatching();
  const it = v.interrupt?.kind === "snatch" ? v.interrupt : null;
  const mine = !!it && !watching && (it.by === me || it.holder === me);
  const [hand, setHand] = useState<{ me: string; at: number; ms: number } | null>(null);
  const now = useFight(v, colors, hand);
  // (one voice for the two of them: the phone of whoever came for it. The others are in the same room)
  useSnatchSound(now, { hits: sound && mine, voice: sound && it?.by === me, lang, custom });
  // (a pass that can be taken: this phone may be in it at any moment)
  const about = !!v.tried && canSnatch(v.house) && !v.wcUsed ? v.holders.wc : undefined;
  useEffect(() => {
    if (about) warmSnatch([colors[about] ?? 0, colors[me] ?? 0]);
  }, [about, colors, me]);
  useEffect(() => {
    if (about && sound) warmFight(lang);
  }, [about, sound, lang]);

  const step = now?.step ?? null;
  // when this screen showed the word, and since when a tap is meant for it
  const shown = useRef(0);
  const since = useRef(0);
  useLayoutEffect(() => {
    since.current = performance.now();
    if (step === "go") {
      shown.current = performance.now();
      if (mine) haptic([40]);
    }
    if (step === "dare" && it?.holder === me) haptic([60, 60, 60, 60, 120]);
    if (step === "done" && mine && it?.why !== "nobody") haptic(it?.won === me ? [20, 40, 60] : 120);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  const [told, setTold] = useState(0);
  const answer = (no: boolean) => {
    if (!it || told === it.endsAt) return;
    setTold(it.endsAt);
    haptic(14);
    g("take", no ? { no } : {});
  };
  const slap = () => {
    if (!it || it.phase !== "set" || hand?.at === it.opens) return;
    if (step === "wait") {
      if (performance.now() - since.current > SETTLE_MS) g("slap", { early: true });
      return;
    }
    const ms = Math.round(performance.now() - shown.current);
    setHand({ me, at: it.opens, ms });
    g("slap", { ms });
    haptic([14, 20, 30]);
    if (sound) sfx.slam(1.1);
  };

  return (
    <AnimatePresence>
      {now && it && (
        <Snatch
          key="snatch"
          now={now}
          way={mine ? "mine" : "watch"}
          me={me}
          hands={mine && it.phase === "set" ? [me] : []}
          onHand={slap}
          clock={it.phase === "dare" ? <TimerArc seconds={SNATCH_MS.dare / 1000} running endsAt={it.endsAt} offset={offset} size={56} ticking={false} /> : undefined}
          buttons={
            it.phase === "dare" && it.holder === me && !watching ? (
              <>
                <button type="button" className="btn btn-lg btn-ghost" disabled={told === it.endsAt} onClick={() => answer(true)}>
                  {zh ? "让给他" : `Let ${nameOf(it.by)} have it`}
                </button>
                <button type="button" className="btn btn-lg btn-gold" disabled={told === it.endsAt} onClick={() => answer(false)}>
                  {zh ? "接招" : "Bring it on"}
                </button>
              </>
            ) : undefined
          }
        />
      )}
    </AnimatePresence>
  );
}
