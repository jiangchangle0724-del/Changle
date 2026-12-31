import { ChevronLeft, LoaderCircle } from "lucide-react";
import { Component, lazy, Suspense, useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import type { Heat } from "../../data/truthDare";
import type { Guest } from "../../data/truthGuests";
import type { Lang } from "../../i18n";
import { lendSound, refreshAudio, unlockAudio } from "../../lib/audio/core";
import { holdBackground } from "../../lib/music";
import type { Hat } from "../../shared/looks";
import type { TruthShown } from "../../shared/protocol";
import { primeVoice } from "../../party/dj/announce";
import { enableSensors } from "../../party/sensors";
import { useBackCloses } from "../../router";
import { Button } from "../../ui";
import { GuestPic, guestName, lightOf } from "./TruthGuest";
import "./guest.css";

/*
 * 串场: the piece of another game itself, over the whole screen, and gone again when it's over: the card (or the bottle) is where it was
 * (Steve, 2026-12-26: "短暂的切过来教玩家跳，结束后还能继续真心话大冒险").
 *
 * A dance is 一起跳's own page (changle.ca/party/bit, games/party-server/src/client/tv/bit.ts) in a frame. It waits behind the card
 * from the moment the card is turned over, so that it can begin inside the tap: an iPhone lets sound out only there. The other three
 * are this site's, each in a file of its own.
 */

/** Somebody at the table, for whoever comes on with them. */
export type GuestPerson = { id: string; name: string; color: string; hat?: Hat };
/** `tap`: call it in the tap that starts it (sound, the motion sensor and YouTube are given to a tap only); then set `playing`. */
export type GuestHandle = { tap: () => void };
/** What each of the pieces is given. */
export type BitProps = { lang: Lang; heat: Heat; people: GuestPerson[]; /** whoever the bottle picked */ who: string; tv: boolean; sound: boolean; /** the same on every screen that plays it */ seed: number; onOver: (how: TruthShown) => void };

const PARTS = {
  freeze: () => import("./FreezeBit"),
  crack: () => import("./CrackBit"),
  topoff: () => import("./TopoffBit"),
};
const Bits = { freeze: lazy(PARTS.freeze), crack: lazy(PARTS.crack), topoff: lazy(PARTS.topoff) };

export function GuestStage({
  guest,
  playing,
  go = false,
  tv = false,
  ref,
  onGo,
  onOver,
  ...bit
}: Omit<BitProps, "tv"> & {
  guest: Guest;
  playing: boolean;
  /** they know the moves: on with the dance */
  go?: boolean;
  /** the lesson is over (by itself, or skipped) */
  onGo?: () => void;
  /** on the big screen: inside its picture, nothing to press */
  tv?: boolean;
  ref?: Ref<GuestHandle>;
}) {
  const dance = useRef<GuestHandle>(null);
  useImperativeHandle(ref, () => ({
    tap: () => {
      unlockAudio();
      if (guest.game === "dance") {
        lendSound(true);
        dance.current?.tap();
        return;
      }
      void refreshAudio();
      if (guest.game !== "topoff") return;
      primeVoice();
      void enableSensors();
    },
  }));
  // (its file, while they read the card)
  useEffect(() => {
    if (guest.game !== "dance") void PARTS[guest.game]().catch(() => {});
  }, [guest.game]);
  // the table's own music waits outside; on an iPhone the sound is the song's until it's over
  useEffect(() => {
    if (!playing) return;
    const back = holdBackground();
    if (guest.game === "dance") lendSound(true);
    return () => {
      lendSound(false);
      back();
    };
  }, [playing, guest.game]);
  const over = useRef(onOver);
  over.current = onOver;
  // the phone's own back: stops it, and doesn't leave the game. (A moment later: the sheets it was started from close first, and whatever
  // was opened over them would close with them)
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!playing) return setSettled(false);
    const id = window.setTimeout(() => setSettled(true), 400);
    return () => window.clearTimeout(id);
  }, [playing]);
  useBackCloses(playing && settled && !tv, () => over.current("done"));

  const stage = (
    <div className="tg-stage" data-on={playing || undefined} data-tv={tv || undefined} style={lightOf(guest)} role={tv ? undefined : "dialog"} aria-label={guestName(guest, bit.lang)} aria-hidden={!playing || undefined} inert={!playing || undefined}>
      {guest.game === "dance" ? (
        <Dance ref={dance} song={guest.song} guest={guest} lang={bit.lang} people={bit.people} tv={tv} playing={playing} go={go} onGo={onGo} onOver={(how) => over.current(how)} />
      ) : (
        playing && <Piece key={bit.seed} guest={guest} {...bit} tv={tv} onOver={(how) => over.current(how)} />
      )}
    </div>
  );
  return tv ? stage : createPortal(stage, document.body);
}

/** One of this site's own. Its file didn't come (no line just now, or a new version went up under this page): say so, and back to the card. */
function Piece({ guest, ...bit }: BitProps & { guest: Guest }) {
  const Bit = Bits[guest.game as keyof typeof Bits];
  return (
    <Safe fallback={<Wait guest={guest} lang={bit.lang} tv={bit.tv} lost onQuit={() => bit.onOver("done")} />}>
      <Suspense fallback={<Wait guest={guest} lang={bit.lang} tv={bit.tv} onQuit={() => bit.onOver("done")} />}>
        <Bit {...bit} />
      </Suspense>
    </Safe>
  );
}
class Safe extends Component<{ children: ReactNode; fallback: ReactNode }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError() {
    return { broke: true };
  }
  render() {
    return this.state.broke ? this.props.fallback : this.props.children;
  }
}

/** Before it is there; or it won't come. */
function Wait({ guest, lang, tv, lost = false, onAgain, onQuit }: { guest: Guest; lang: Lang; tv: boolean; lost?: boolean; onAgain?: () => void; onQuit: () => void }) {
  const zh = lang === "zh";
  return (
    <div className="tg-wait" role="status">
      <GuestPic guest={guest} />
      <h2>{guestName(guest, lang)}</h2>
      <p>
        {!lost && <LoaderCircle aria-hidden="true" />}
        {lost ? (zh ? "没加载出来，看看网络" : "It didn't load. Check your internet") : zh ? "马上上场……" : "Coming on…"}
      </p>
      {!tv && (
        <div className="tg-foot">
          <Button tone="quiet" size="lg" onClick={onQuit}>
            {zh ? "不玩了" : "Never mind"}
          </Button>
          {lost && onAgain && (
            <Button size="lg" onClick={onAgain}>
              {zh ? "再试一次" : "Try again"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** What 一起跳's page puts on its window (games/party-server/src/client/tv/bit.ts: PartyBit), and what it says of itself. */
type PartyBit = { start: (o?: { people?: { name: string; color: string }[] }) => void; skip: () => void; stop: () => void };
type BitIs = "here" | "on" | "dance" | "over" | "gone";
/** nothing heard from it by then: it isn't coming */
const LOST_MS = 14_000;

function Dance({ song, guest, lang, people, tv, playing, go, onGo, onOver, ref }: { song: string; guest: Guest; lang: Lang; people: GuestPerson[]; tv: boolean; playing: boolean; go: boolean; onGo?: () => void; onOver: (how: TruthShown) => void; ref: Ref<GuestHandle> }) {
  const frame = useRef<HTMLIFrameElement>(null);
  // (the page is asked for once: another language on the way would start it over)
  const [said] = useState(lang);
  /** a page plays once: a new one waits for the next time */
  const [take, setTake] = useState(0);
  const [is, setIs] = useState<BitIs | "coming" | "lost">("coming");
  const begun = useRef(false);
  const page = () => {
    try {
      return (frame.current?.contentWindow as (Window & { partyBit?: PartyBit }) | null | undefined)?.partyBit;
    } catch {
      // (what came in its place isn't ours to look into: the browser's own "can't be reached")
      return undefined;
    }
  };
  const start = () => {
    const bit = page();
    if (begun.current || !bit) return;
    begun.current = true;
    // (no names in its address: they're handed over)
    bit.start({ people: people.map(({ name, color }) => ({ name, color })) });
  };
  useImperativeHandle(ref, () => ({ tap: start }));

  const over = useRef(onOver);
  over.current = onOver;
  const going = useRef(onGo);
  going.current = onGo;
  useEffect(() => {
    const hear = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
      const now = (e.data as { bit?: BitIs } | null)?.bit;
      if (now === "dance") going.current?.();
      if (now === "here" || now === "on" || now === "dance") setIs(now);
      else if (now === "over" || now === "gone") over.current("done");
    };
    window.addEventListener("message", hear);
    return () => window.removeEventListener("message", hear);
  }, []);
  // it wasn't there yet when they tapped, or no tap started it (a big screen)
  useEffect(() => {
    if (playing && is === "here") start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, is]);
  useEffect(() => {
    if (playing && go && is === "on") page()?.skip();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, go, is]);
  useEffect(() => {
    if (!playing || is !== "coming") return;
    const id = window.setTimeout(() => setIs("lost"), LOST_MS);
    return () => window.clearTimeout(id);
  }, [playing, is]);
  const fresh = () => {
    begun.current = false;
    setIs("coming");
    setTake((n) => n + 1);
  };
  const was = useRef(playing);
  useEffect(() => {
    if (was.current && !playing) fresh();
    was.current = playing;
  }, [playing]);

  const up = is === "on" || is === "dance";
  return (
    <>
      <iframe
        key={take}
        ref={frame}
        className="tg-frame"
        src={`/party/bit?song=${song}&lang=${said}${tv ? "&tv" : ""}`}
        title={guestName(guest, lang)}
        allow="autoplay; fullscreen; encrypted-media; screen-wake-lock"
        data-up={up || undefined}
      />
      {playing && !up && <Wait guest={guest} lang={lang} tv={tv} lost={is === "lost"} onAgain={fresh} onQuit={() => over.current("done")} />}
    </>
  );
}

/** The way out at the top of the three that are this site's own, and what goes on beside it. */
export function BitTop({ lang, onQuit, children }: { lang: Lang; onQuit: () => void; children?: ReactNode }) {
  return (
    <header className="tg-top">
      <button type="button" className="tg-quit" onClick={onQuit}>
        <ChevronLeft aria-hidden="true" />
        {lang === "zh" ? "不玩了" : "Stop"}
      </button>
      {children}
    </header>
  );
}
