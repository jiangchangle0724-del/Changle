import { ChevronLeft, LoaderCircle } from "lucide-react";
import { Component, lazy, Suspense, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import type { Heat } from "../../data/truthDare";
import type { Guest } from "../../data/truthGuests";
import type { Lang, T } from "../../i18n";
import { audioRunning, bus, lendSound, ownEar, refreshAudio, unlockAudio } from "../../lib/audio/core";
import { holdBackground } from "../../lib/music";
import { aloud } from "../../online/aloud";
import type { Hat } from "../../shared/looks";
import type { TruthLive, TruthShown } from "../../shared/protocol";
import { primeVoice } from "../../party/dj/announce";
import { enableSensors } from "../../party/sensors";
import { useBackCloses } from "../../router";
import { useStore } from "../../store";
import { Button } from "../../ui";
import { IOS } from "../../ui/screenAnchor";
import { GuestPic, guestName, lightOf } from "./TruthGuest";
import "./guest.css";

/*
 * 串场: the piece of another game itself, over the whole screen, and gone again when it's over: the card (or the bottle) is where it was
 * (Steve, 2026-12-26: "短暂的切过来教玩家跳，结束后还能继续真心话大冒险").
 *
 * A dance is 一起跳's own page in a frame, the one it lends to every game that asks (changle.ca/party/act:
 * games/party-server/src/client/act.tsx; 国王游戏's half of it is party/king/DanceAct.tsx). It waits behind the card from the moment the
 * card is turned over, so that it can begin inside the tap: an iPhone lets sound out only there. The others are this site's, each in a file
 * of its own; two of them (你画我猜, 戏精大赏) tell the table how far along they are, and the other screens follow (GuestFollow.tsx).
 */

/** Somebody at the table, for whoever comes on with them. */
export type GuestPerson = { id: string; name: string; color: string; hat?: Hat };
/** `tap`: call it in the tap that starts it (sound, the motion sensor and YouTube are given to a tap only); then set `playing`. */
export type GuestHandle = { tap: () => void };
/** At a table, how far along a piece is that the other screens follow (shared/protocol.ts: TruthLive). `word`: its place among the game's own, or somebody's seat. */
export type Tell = (to: { step: TruthLive["step"]; word?: number | string; line?: number; with?: string }) => void;
/** What each of the pieces is given. */
export type BitProps = {
  guest: Guest;
  lang: Lang;
  heat: Heat;
  /** whoever the bottle picked first, then everybody else */
  people: GuestPerson[];
  /** whoever the bottle picked */
  who: string;
  tv: boolean;
  sound: boolean;
  /** the same on every screen that plays it */
  seed: number;
  /** the one the card means by 左边的人, 对面的人, where the table knows how it sits; and what to call them where it doesn't */
  partner?: GuestPerson;
  aside?: T;
  tell?: Tell;
  live?: TruthLive;
  /** `raced`: who won and who lost it, by name (猜歌名) */
  onOver: (how: TruthShown, raced?: { win: string[]; lose: string[] }) => void;
};

const PARTS = {
  freeze: () => import("./FreezeBit"),
  crack: () => import("./CrackBit"),
  topoff: () => import("./TopoffBit"),
  draw: () => import("./DrawBit"),
  act: () => import("./ActBit"),
  tune: () => import("./TuneBit"),
};
const Bits = { freeze: lazy(PARTS.freeze), crack: lazy(PARTS.crack), topoff: lazy(PARTS.topoff), draw: lazy(PARTS.draw), act: lazy(PARTS.act), tune: lazy(PARTS.tune) };

/*
 * At a table with a big screen the phones are silent (online/oneSound.ts). What is heard from one all the same, while it plays: a dance or
 * 木头人, which somebody has just put on their phone because nobody can see the TV, and which are nothing without their music; and 顶住了,
 * which tells whoever has the glass on their forehead how full it is. The others are quiet there: 你画我猜 and 戏精大赏 are heard from the
 * big screen, which follows them.
 */
let ear: (() => void) | null = null;
function openEar(guest: Guest) {
  if (ear || guest.game === "crack" || guest.game === "draw" || guest.game === "act" || guest.game === "tune") return;
  if (guest.game === "topoff") {
    ear = ownEar();
    return;
  }
  // (its own music, and not the table's: that is the TV's still)
  const hold = holdBackground();
  const end = aloud();
  ear = () => {
    end();
    hold();
  };
}
function closeEar() {
  ear?.();
  ear = null;
}

/** In the tap that starts a piece on this phone, whether its stage is there already or not: sound and the motion sensor are given to a tap only. `beside`: a big screen has the table's sound. */
export function startsHere(guest: Guest, beside: boolean) {
  if (beside) openEar(guest);
  unlockAudio();
  if (guest.game === "dance") return;
  void refreshAudio();
  if (guest.game !== "topoff") return;
  primeVoice();
  void enableSensors();
}

export function GuestStage({
  guest,
  playing,
  by,
  go = false,
  second = false,
  tv = false,
  ref,
  onGo,
  onOver,
  ...bit
}: Omit<BitProps, "tv"> & {
  playing: boolean;
  /** whose dare it is, over the dance's title (nobody's: the whole table wanted one) */
  by?: string;
  /** they know the moves: on with the dance */
  go?: boolean;
  /** the lesson is over (by itself, or skipped) */
  onGo?: () => void;
  /** another big screen has the table's sound: this one dances along without */
  second?: boolean;
  /** on the big screen: inside its picture, nothing to press */
  tv?: boolean;
  ref?: Ref<GuestHandle>;
}) {
  const dance = useRef<GuestHandle>(null);
  const { tvSound, ownSound } = useStore();
  const beside = tvSound && !tv;
  // (a big screen may come, or go, in the middle of it)
  useEffect(() => {
    if (!playing || !beside) return;
    openEar(guest);
    return closeEar;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, beside]);
  useImperativeHandle(ref, () => ({
    tap: () => {
      startsHere(guest, beside);
      dance.current?.tap();
    },
  }));
  // (its file, while they read the card)
  useEffect(() => {
    if (guest.game !== "dance") void PARTS[guest.game]().catch(() => {});
  }, [guest.game]);
  // the table's own music waits outside; what a dance had of this page's sound is its own again after it (Dance)
  useEffect(() => {
    if (!playing) return;
    const back = holdBackground();
    return () => {
      lendSound(false);
      back();
    };
  }, [playing]);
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
  // (猜歌名 has a way back of its own: party/king/play/Frame.tsx)
  useBackCloses(playing && settled && !tv && guest.game !== "tune", () => over.current("done"));
  // a phone that is the big screen (tv/Watch.tsx) shows the TV's picture made small. A dance takes all of that phone instead, laid out as on
  // any phone: its video stays as large as it has to be, and the stage is drawn no larger than it is seen. (undefined: not looked yet)
  const spot = useRef<HTMLSpanElement>(null);
  const [turn, setTurn] = useState<Element | null | undefined>(tv && guest.game === "dance" ? undefined : null);
  useLayoutEffect(() => {
    if (turn === undefined) setTurn(spot.current?.closest(".watch-turn") ?? null);
  }, [turn]);
  const big = tv && !turn;
  // (whoever plays with a keyboard is in here too, and back at their button after)
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!playing || tv) return;
    const from = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    return () => {
      if (from?.isConnected) from.focus({ preventScroll: true });
    };
  }, [playing, tv]);

  const stage = (
    <div ref={box} className="tg-stage" tabIndex={tv ? undefined : -1} data-on={playing || undefined} data-tv={big || undefined} data-in={!!turn || undefined} style={lightOf(guest)} role={tv ? undefined : "dialog"} aria-modal={(playing && !tv) || undefined} aria-label={guestName(guest, bit.lang)} aria-hidden={!playing || undefined} inert={!playing || undefined}>
      {guest.game === "dance" ? (
        <Dance ref={dance} song={guest.song} guest={guest} lang={bit.lang} people={bit.people} by={by} tv={tv} big={big} second={second} playing={playing} go={go} onGo={onGo} onOver={(how) => over.current(how)} />
      ) : (
        playing && <Piece key={bit.seed} guest={guest} {...bit} sound={beside && guest.game === "freeze" ? ownSound : bit.sound} tv={tv} onOver={(how, raced) => over.current(how, raced)} />
      )}
    </div>
  );
  if (turn === undefined) return <span ref={spot} hidden />;
  return big ? stage : createPortal(stage, turn ?? document.body);
}

/** One of this site's own. Its file didn't come (no line just now, or a new version went up under this page): say so, and back to the card. */
function Piece(bit: BitProps) {
  const { guest } = bit;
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

/** Before it is there; or it won't come; or it came after their tap, and a phone wants another for the sound. */
function Wait({ guest, lang, tv, lost = false, onAgain, onStart, onQuit }: { guest: Guest; lang: Lang; tv: boolean; lost?: boolean; onAgain?: () => void; onStart?: () => void; onQuit: () => void }) {
  const zh = lang === "zh";
  const on = lost ? onAgain : onStart;
  return (
    <div className="tg-wait" role="status">
      <GuestPic guest={guest} />
      <h2>{guestName(guest, lang)}</h2>
      <p>
        {!lost && !onStart && <LoaderCircle aria-hidden="true" />}
        {lost ? (zh ? "没加载出来，看看网络" : "It didn't load. Check your internet") : onStart ? (zh ? "准备好了" : "It's ready") : zh ? "马上上场……" : "Coming on…"}
      </p>
      {!tv && (
        <div className="tg-foot">
          <Button tone="quiet" size="lg" onClick={onQuit}>
            {zh ? "不玩了" : "Never mind"}
          </Button>
          {on && (
            <Button size="lg" onClick={on}>
              {lost ? (zh ? "再试一次" : "Try again") : zh ? "开始" : "Start"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * What 一起跳's page and the page it's in say to each other (games/party-server/src/client/act-link.ts: the two are built apart). It asks
 * `window.partyAct` here what to dance and who with, and says how far it is; `window.partyActPage` in there is what it can be told.
 */
type ActStep = "wait" | "title" | "learn" | "cue" | "dance" | "over" | "gone";
type ActAsk = { dance: string; who: { id: string; name: string; color: string; hat?: string }[]; lang: Lang; sound: boolean; quick?: boolean; by?: string };
type ActHost = { ask(): ActAsk; on(): boolean; audio(): { ctx: AudioContext; clock: () => number } | null; at(step: ActStep): void };
type ActPage = { go(): void; skip(): void; stop(): void; speak(lang: Lang): void };
type Linked = Window & { partyAct?: ActHost; partyActPage?: ActPage };
/** nothing heard from it by then: it isn't coming */
const LOST_MS = 14_000;
/** more than this many names lie over each other on a phone's stage; a big screen has room for a whole table */
const ON_A_PHONE = 8;
/** a page that has played is changed for a fresh one this long after (making its stage is heavy, and the card is just coming back) */
const FRESH_MS = 1500;

type DanceProps = { song: string; guest: Guest; lang: Lang; people: GuestPerson[]; by?: string; /** nobody taps here: it begins when the table says so */ tv: boolean; /** laid out for a TV, which asks for the taps it needs itself */ big: boolean; second: boolean; playing: boolean; go: boolean; onGo?: () => void; onOver: (how: TruthShown) => void; ref: Ref<GuestHandle> };

function Dance({ song, guest, lang, people, by, tv, big, second, playing, go, onGo, onOver, ref }: DanceProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [take, setTake] = useState(0);
  const [is, setIs] = useState<ActStep | "coming" | "lost">("coming");
  const live = useRef({ song, lang, people, by, second, playing, go, onGo, onOver });
  live.current = { song, lang, people, by, second, playing, go, onGo, onOver };
  const page = () => {
    try {
      return (frame.current?.contentWindow as Linked | null | undefined)?.partyActPage;
    } catch {
      // (what came in its place isn't ours to look into: the browser's own "can't be reached")
      return undefined;
    }
  };
  const start = () => page()?.go();
  useImperativeHandle(ref, () => ({ tap: start }));
  /** It can be heard without a tap of its own: anywhere but on an iPhone, and there too while this page's sound is on, which it plays through (`audio`). */
  const free = () => big || live.current.second || !IOS || audioRunning();

  // what it asks of this page: here before its script runs
  useLayoutEffect(() => {
    const here = window as Linked;
    const host: ActHost = {
      ask: () => {
        const { song, people, lang, second, go, by } = live.current;
        // (a dance is nothing without its music: it is heard where the rest of the game is kept quiet too. `quick`: a TV that comes back to one
        // that was being danced already doesn't teach it again)
        return { dance: song, who: (big ? people : people.slice(0, ON_A_PHONE)).map(({ id, name, color, hat }) => ({ id, name, color, hat })), lang, sound: !second, quick: go, by };
      },
      // (it came after their tap: it begins by itself where it can be heard)
      on: () => live.current.playing && free(),
      // (this page has had its tap: the teacher's voice and the beat come out of the sound it already has)
      audio: () => {
        const b = audioRunning() ? bus() : null;
        return b && { ctx: b.c, clock: () => performance.now() };
      },
      at: (step) => {
        // (a big screen nobody had clicked: the click its page asks for in there wakes this one's sound too, and the phones hear of it)
        if (step === "wait") frame.current?.contentWindow?.addEventListener("pointerdown", () => unlockAudio());
        setIs(step);
        // (it has what it wants of this page's sound: from here on nothing here may stop or start it, or an iPhone takes the sound from the song)
        if (step === "title") lendSound(true, true);
        if (step === "cue" || step === "dance") live.current.onGo?.();
        if (step === "gone" && live.current.playing) live.current.onOver("done");
      },
    };
    here.partyAct = host;
    return () => {
      if (here.partyAct === host) delete here.partyAct;
    };
  }, [big]);

  // a big screen has no tap of its own to begin in
  const byItself = tv && free();
  useEffect(() => {
    if (playing && byItself && is === "wait") start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, byItself, is]);
  useEffect(() => {
    if (playing && go && (is === "title" || is === "learn")) page()?.skip();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, go, is]);
  useEffect(() => page()?.speak(lang), [lang]);
  useEffect(() => {
    if (!playing || is !== "coming") return;
    const id = window.setTimeout(() => setIs("lost"), LOST_MS);
    return () => window.clearTimeout(id);
  }, [playing, is]);
  const fresh = () => {
    setIs("coming");
    setTake((n) => n + 1);
  };
  // a page plays once. It's over, or somebody stopped it: the song fades as the card comes back, and a new page waits for the next time
  const was = useRef(false);
  useEffect(() => {
    if (playing) {
      was.current = true;
      if (is === "gone" || is === "lost") fresh();
      return;
    }
    if (!was.current) return;
    was.current = false;
    page()?.stop();
    const id = window.setTimeout(fresh, FRESH_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const up = is !== "coming" && is !== "lost" && is !== "wait";
  return (
    <>
      <iframe
        key={take}
        ref={frame}
        className="tg-frame"
        // (no names in its address: it asks for them)
        src={`/party/act${big ? "?tv" : ""}`}
        title={guestName(guest, lang)}
        allow="autoplay; fullscreen; encrypted-media; screen-wake-lock"
        data-up={up || undefined}
        // (something came, and it isn't the stage: no use waiting)
        onLoad={() => !page() && setIs("lost")}
      />
      {playing && !up && <Wait guest={guest} lang={lang} tv={big} lost={is === "lost"} onAgain={fresh} onStart={is === "wait" && !byItself ? start : undefined} onQuit={() => onOver("done")} />}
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
