import { ChevronDown, ChevronLeft, Megaphone, Pencil } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CoverDish } from "../../components/Cloche";
import { DRAW_ASKS, type Guest } from "../../data/truthGuests";
import type { T } from "../../i18n";
import { reduced, setLight } from "../../lib/motion";
import { NetPlate } from "../../online/NetPlate";
import { hintSay, hintZh } from "../../online/games/drawHint";
import { useRoom } from "../../online/RoomContext";
import { CALM, type Neon } from "../../party/draw/neon/neon";
import { lit, mainColor } from "../../party/draw/neon/show";
import { keepInk } from "../../party/draw/Replay";
import { Slots, slotsOf } from "../../party/draw/Slots";
import { useFuse } from "../../party/draw/useFuse";
import { useLights } from "../../party/draw/useLights";
import { Wall } from "../../party/draw/Wall";
import { Word } from "../../party/draw/Word";
import { DRAW_ROUND_MS, type TruthLive } from "../../shared/protocol";
import { RoundTag, TvClock, TvShow } from "../../tv/show";
import { Dumpling } from "../TruthDumpling";
import type { FollowProps } from "./GuestFollow";
import { dareOf } from "./TruthGuest";
import "../../styles/draw.css";
import "../../styles/draw-wall.css";
import "../../styles/tv-draw.css";

const GEL = "#ff5fa2";
type Drawing = Extract<Guest, { game: "draw" }>;

/** What everybody is to do: guess, mostly out loud. */
export function drawSays({ what, ask }: Drawing, by: string): T {
  if (what === "who") return { zh: `${by} 画的是在座的谁？`, en: `Who here is ${by} drawing?` };
  if (what === "own" && ask) return DRAW_ASKS[ask];
  if (what === "look") return { zh: "画得像不像？", en: "Does it look like them?" };
  if (what === "skin") return { zh: "TA 闭着眼睛，能猜出来吗？", en: "Eyes closed. Can they guess it?" };
  if (what === "back") return { zh: "只有背后有手机的人能猜！", en: "Only the person with the phone on their back may guess!" };
  return { zh: "是什么？大声猜！", en: "What is it? Shout it out!" };
}

/** The board as it is drawn, and the lights at the end of it, the same as on the phone that draws. */
function useBoard(live: TruthLive | undefined, seen: Neon | null, soft: boolean, quiet: boolean) {
  const { strokes, offset } = useRoom();
  const lights = useLights(seen, GEL, soft);
  const { calm } = lights;
  const [color, setColor] = useState(GEL);
  const [shown, setShown] = useState(false);
  const step = live?.step;
  useFuse(seen, { seconds: DRAW_ROUND_MS / 1000, running: step === "draw", round: live?.at ?? 0, gel: GEL, endsAt: live?.ends ?? 0, offset, quiet });
  useEffect(() => () => setLight(GEL), []);
  const was = useRef(step);
  useEffect(() => {
    const before = was.current;
    was.current = step;
    if (step !== "won" && step !== "lost") {
      setShown(false);
      calm();
      if (seen) Object.assign(seen.look, step === "draw" ? { frame: CALM.frame } : { frame: 0.12 });
      return;
    }
    const ink = keepInk(strokes.list);
    const c = mainColor(ink, GEL);
    setColor(c);
    // (a screen that opens on an answer already up: no show)
    if (before === step) {
      if (seen) {
        seen.set(ink, true);
        Object.assign(seen.look, step === "won" ? lit(c) : { lit: 0.12, frame: 0 });
        seen.wake();
      }
      setShown(true);
    } else if (step === "won") lights.on(ink, c, () => setShown(true));
    else lights.off(ink, () => setShown(true));
    // (once as it ends: the strokes are the whole drawing then)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, seen]);
  return { color, shown };
}

/** How long the word is (blanks), or in words what there is to guess; then what it was. */
function Clue({ live, guest, by, zh, shown }: { live: TruthLive | undefined; guest: Drawing; by: string; zh: boolean; shown: boolean }) {
  const says = drawSays(guest, by);
  if (live && live.step !== "draw") {
    if (!shown) return null;
    const won = live.step === "won";
    const text = live.word ? (zh ? live.word.zh : live.word.en) : guest.what === "look" ? (won ? (zh ? "像！" : "It's them!") : zh ? "一点也不像" : "Not them at all") : won ? (zh ? "猜中了！" : "Got it!") : zh ? "没人猜中" : "Nobody got it";
    return <Word as="b" text={text} most={9} className={`tg-clue-word ${zh ? "zh-display" : "en-display"}`} />;
  }
  if (live?.hint) return zh ? live.hint.latin ? <span className="tg-clue-says">{hintZh(live.hint)}</span> : <Slots words={[Array<string>(live.hint.zh).fill("")]} label={hintZh(live.hint)} /> : <Slots words={slotsOf(live.hint.en)} label={hintSay(live.hint.en)} />;
  return <span className="tg-clue-says">{zh ? says.zh : says.en}</span>;
}

/** 你画我猜 for a dare, on every screen but the one it's drawn on: the drawing, line by line, and a minute to shout. */
export default function DrawWatch({ show, lang, by, face, people, tv, sound, second, onQuit, onHide }: FollowProps) {
  const zh = lang === "zh";
  const guest = show.guest as Drawing;
  const live = show.live;
  const wall = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const [neon, setNeon] = useState<Neon | null>(null);
  const bare = guest.what === "skin";
  // (the big screen ticks for the room; with one at the table the phones say nothing anyway)
  const { color, shown } = useBoard(live, neon, !tv || second, tv || !sound);
  const over = live && live.step !== "draw";
  const says = drawSays(guest, by);
  const waits = guest.what === "who" ? (zh ? `${by} 在想画谁` : `${by} is choosing someone`) : zh ? `${by} 在挑词` : `${by} is choosing a word`;
  // (drawn on somebody's back: whoever has it there would see it here. It comes up when it's over)
  const hidden = guest.what === "back" && !over;
  const plate = !bare && !hidden && <NetPlate neon={neon} still={!!over && !!neon} />;
  const word = <Clue live={live} guest={guest} by={by} zh={zh} shown={shown} />;
  // (nothing is drawn where anyone can see it, or nothing yet: the lid, and who has it)
  const cover: ReactNode = !live ? (
    <div className="tg-clue-wait">
      <CoverDish />
      <p>{waits}</p>
    </div>
  ) : hidden || (bare && !over) ? (
    <div className="tg-clue-wait">
      <Pencil aria-hidden="true" />
      <p>{hidden ? (zh ? `${by} 正在 TA 背上画` : `${by} is drawing on their back`) : zh ? `${by} 正在用手指画` : `${by} is drawing with a finger`}</p>
    </div>
  ) : null;
  const ink = { "--ink": color, ...(over && shown ? { "--gel": color } : {}) } as CSSProperties;

  if (tv)
    return (
      <TvShow
        game="draw"
        className="tvdr is-draw tg-tvdraw"
        phase={over ? "result" : "draw"}
        round={<RoundTag>{dareOf(by, lang)}</RoundTag>}
        clock={live?.step === "draw" ? <TvClock endsAt={live.ends ?? 0} total={DRAW_ROUND_MS} sound={sound} label={(s) => Math.min(DRAW_ROUND_MS / 1000, s)} /> : undefined}
        set={
          <>
            <div ref={wall} className="tvdr-room" />
            <Wall at={board} onNeon={setNeon} inside={wall} quiet={false} />
          </>
        }
      >
        <div ref={board} className="tvdr-board">
          {plate}
          {cover}
        </div>
        <aside className="tvdr-side" style={ink}>
          <p className="tvdr-who">
            {face}
            <Pencil size={30} strokeWidth={2.4} aria-hidden="true" />
            {!live ? waits : zh ? (over ? `${by} 画的` : `${by} 在画`) : over ? `Drawn by ${by}` : `${by} is drawing`}
          </p>
          <div className="tg-clue" key={over ? "word" : "clue"}>
            {live && word}
          </div>
          {live?.step === "draw" && (live.hint ? <p className="tg-shout">{zh ? says.zh : says.en}</p> : guest.what !== "look" && <p className="tg-shout">{zh ? "大声猜！" : "Shout it out!"}</p>)}
          {over && shown && live.word && <p className="tg-shout">{live.step === "won" ? (zh ? "猜中了！" : "They got it!") : zh ? "没人猜中，认罚！" : "Nobody got it. Take the penalty!"}</p>}
          {/* (whom it can be) */}
          {guest.what === "who" && live?.step === "draw" && (
            <ul className="tg-tvfaces" style={{ "--cols": people.length > 15 ? 7 : people.length > 8 ? 5 : 4 } as CSSProperties}>
              {people.map((p) => (
                <li key={p.id}>
                  <Dumpling color={p.color} wear={{ hat: p.hat }} face="idle" />
                  <span>{p.name}</span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </TvShow>
    );
  return (
    <div className="tg-draw is-watching" style={{ ...ink, "--gel": over && shown ? color : GEL } as CSSProperties}>
      <div ref={wall} className="tg-draw-wall" aria-hidden="true" />
      <Wall at={board} onNeon={setNeon} inside={wall} bricks={1} quiet={false} />
      <header className="tg-top">
        <button type="button" className="tg-quit" onClick={onQuit ?? onHide}>
          {onQuit ? <ChevronLeft aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          {onQuit ? (zh ? "不玩了" : "Stop") : zh ? "收起" : "Hide"}
        </button>
        <p className="tg-by">
          {face}
          <span>{!live ? waits : zh ? (over ? `${by} 画的` : `${by} 在画`) : over ? `Drawn by ${by}` : `${by} is drawing`}</span>
        </p>
      </header>
      <div className="dg is-net" data-phase={over ? (shown ? "result" : "show") : "draw"}>
        <div className="dg-top">
          {live?.step === "draw" && <Left ends={live.ends ?? 0} />}
          <div className="tg-clue" key={over ? "word" : "clue"}>
            {live && word}
          </div>
        </div>
        <div className="dg-stage">
          <div ref={board} className="dg-board">
            {plate}
            {cover}
          </div>
        </div>
        <p className="tg-shout">
          {live?.step === "draw" && <Megaphone aria-hidden="true" />}
          {over ? (shown ? (live.step === "won" ? (zh ? "猜中了！" : "They got it!") : zh ? "认罚！" : "Take the penalty!") : "") : live?.hint ? (zh ? says.zh : says.en) : live ? (guest.what === "look" ? "" : zh ? "大声猜！" : "Shout it out!") : ""}
        </p>
      </div>
    </div>
  );
}

/** The seconds left, by the table's clock. */
function Left({ ends }: { ends: number }) {
  const { now } = useRoom();
  const [, look] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => look((n) => n + 1), reduced() ? 1000 : 200);
    return () => window.clearInterval(id);
  }, []);
  const secs = Math.max(0, Math.min(DRAW_ROUND_MS / 1000, Math.ceil((ends - now()) / 1000)));
  return (
    <span className="dg-clock is-side tabular" data-last={secs <= 10 ? "" : undefined} role="timer">
      {secs}
    </span>
  );
}
