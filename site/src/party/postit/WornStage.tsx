import { Check, EyeOff, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { T } from "../../i18n";
import { sfx } from "../../lib/sfx";
import { afterTap, Tick } from "../../lib/tick";
import { useBackCloses } from "../../router";
import { paperHex, type PaperColor } from "./art";
import { BUZZ, buzz, paper as sound, tick } from "./feel";
import { NoteCard, NoteSays } from "./notes";
import type { Face } from "./paper/faces";
import { usePadStage } from "./paper/stage";
import { Worn } from "./worn";
import "./heads.css";
import "./board.css";
import "./worn.css";

/** raise: put it up. count: 3, 2, 1. on: up there, for as long as it takes. off: taken down, and covered. */
type Step = "raise" | "count" | "on" | "off";
export type WhoSaid = "me" | "them" | "none";

const COUNT_MS = 820;
const BLANK: Face = { k: "blank" };

/**
 * A phone each, held to a forehead until somebody has said what is on theirs. Their own word is on it, so the moment
 * it leaves the forehead (worn.ts) there is nothing to read on it but a question: who was first? Put back up, it goes
 * on. A phone that can't feel itself move is covered by a tap, and says so to whoever stands across.
 */
export function WornStage({
  word,
  paper,
  range,
  points,
  zh,
  feels,
  first,
  onSaid,
  onLeave,
}: {
  word: T;
  paper: PaperColor;
  /** what kind of thing both words are (the deck's name) */
  range: string;
  /** how many this side has got */
  points: number;
  zh: boolean;
  /** the phone feels itself move */
  feels: boolean;
  /** (the first one of an evening: it says how to ask) */
  first: boolean;
  onSaid: (who: WhoSaid) => void;
  /** not yet: before it has gone up */
  onLeave: () => void;
}) {
  const [step, setStep] = useState<Step>("raise");
  const [n, setN] = useState(3);
  const faces: Face[] =
    step === "raise"
      ? [{ k: "raise", big: zh ? "举到｜额头上" : "Up to your forehead", small: feels ? (zh ? "屏幕朝外，｜拿稳就开始" : "Screen out. Hold it still to start") : zh ? "屏幕朝外，｜点一下就开始" : "Screen out, then tap to start" }, { k: "digit", n: 3 }, { k: "digit", n: 2 }]
      : step === "count"
        ? [...[3, 2, 1].filter((x) => x <= n).map((x): Face => ({ k: "digit", n: x })), { k: "word", t: word } as Face, BLANK].slice(0, 3)
        : // (covered, a sheet with nothing on it lies over the word: it flips away when the phone is back up)
          step === "off"
          ? [BLANK, { k: "word", t: word }]
          : [{ k: "word", t: word }, BLANK, BLANK];
  const { root, holder, band, pad, turn, setHeld, w, h } = usePadStage({ paper, zh, faces, step });
  const sense = useRef<Worn | null>(null);
  /** it knows by itself when it is back on the forehead */
  const [knows, setKnows] = useState(false);

  /** (at once, not with the next picture: a finger and the hand may both say it in the same moment) */
  const to = (next: Step) => {
    now.current.step = next;
    setStep(next);
  };
  const raised = () => {
    if (now.current.step !== "raise") return;
    pad.current?.tear("up");
    sound.flip();
    setN(3);
    to("count");
  };
  const shown = () => {
    if (now.current.step !== "off") return;
    pad.current?.tear("up");
    sound.flip();
    buzz(BUZZ.go);
    to("on");
  };
  /** Down from the forehead. Not all the way up yet: from the start then, nothing has been shown. */
  const down = () => {
    if (now.current.step === "count") {
      sense.current?.again();
      sound.stick();
      return to("raise");
    }
    if (now.current.step !== "on") return;
    // (gone there and then: what lies over it comes a moment later, and a hand is quick)
    if (holder.current) holder.current.style.visibility = "hidden";
    setKnows(!!sense.current?.knows);
    // (covered by a finger, that is: the hand has said so itself)
    if (sense.current?.on) sense.current.down();
    sound.stick();
    buzz(BUZZ.no);
    to("off");
  };
  /** Not over: up it goes again, by hand. */
  const goOn = () => {
    sense.current?.again();
    to("raise");
  };
  const now = useRef({ step, raised, shown, down });
  now.current = { step, raised, shown, down };

  useEffect(() => {
    if (!feels) return;
    const s = (sense.current = new Worn());
    s.again();
    const listen = (e: DeviceOrientationEvent) => {
      if (e.beta === null) return;
      const what = s.read(e.alpha, e.beta, e.gamma ?? 0, performance.now());
      setHeld(s.head.turn);
      if (what === "up") (now.current.step === "off" ? now.current.shown : now.current.raised)();
      else if (what === "off") now.current.down();
      // (the paper doesn't stir with the head here: a slow phone would be busy drawing it just when it has to be quick)
    };
    window.addEventListener("deviceorientation", listen);
    return () => {
      window.removeEventListener("deviceorientation", listen);
      sense.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feels]);

  useLayoutEffect(() => {
    if (step !== "off" && holder.current) holder.current.style.visibility = "";
  }, [step, holder]);

  // 3, 2, 1, each on a sheet of its own
  useEffect(() => {
    if (step !== "count") return;
    sfx.countdown(n);
    buzz(BUZZ.count);
    const id = window.setTimeout(() => {
      pad.current?.tear("down");
      sound.tear();
      if (n > 1) return setN(n - 1);
      to("on");
      sfx.gong("small", 0.8);
      buzz(BUZZ.go);
    }, COUNT_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, n]);

  // a call comes in, or it is put away: whoever takes it down sees nothing
  useEffect(() => {
    const vis = () => document.visibilityState === "hidden" && now.current.down();
    document.addEventListener("visibilitychange", vis);
    return () => document.removeEventListener("visibilitychange", vis);
  }, []);
  // a laptop: space covers it, and goes on
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== " " || e.repeat || (e.target as HTMLElement | null)?.closest?.("button")) return;
      const s = now.current.step;
      if (s !== "on" && (s !== "raise" || feels)) return;
      e.preventDefault();
      (s === "on" ? now.current.down : now.current.raised)();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [feels]);
  // the phone's back: not yet, before it starts; then it covers it, and once more goes on
  useBackCloses(step === "raise", onLeave);
  useBackCloses(step === "on" || step === "count", () => now.current.down());
  useBackCloses(step === "off", goOn);

  const says = (who: WhoSaid) => {
    tick();
    if (who === "me") sound.got(3);
    else if (who === "them") sound.no();
    else sound.flip();
    afterTap(() => onSaid(who));
  };
  const reads = step === "on" ? `${zh ? word.zh : word.en} ${zh ? word.en : word.zh}` : step === "count" ? String(n) : step === "raise" ? (zh ? "举到额头上，屏幕朝外" : "Up to your forehead, screen out") : "";
  const choice = (who: "me" | "them", t: T, on: PaperColor) => (
    <button type="button" className={`pi-say ${who === "me" ? "is-yes" : "is-no"}`} aria-label={zh ? `${t.zh}先说中` : `${t.en} first`} onClick={() => says(who)}>
      <NoteCard paper={on}>
        <NoteSays note={t} zh={zh} />
      </NoteCard>
      <Tick />
    </button>
  );

  return (
    <div className={`heads-stage pi-worn is-${step}${h && h < 480 ? " is-low" : ""}`} ref={root} style={{ "--paper": paperHex(paper) } as CSSProperties}>
      <div className={`heads-turn is-turn-${turn < 0 ? "left" : turn}`} style={{ width: w || undefined, height: h || undefined, rotate: `${turn}deg` }} data-turn={turn}>
        <div className="heads-band" ref={band}>
          <strong className="heads-who">{range}</strong>
          {step === "raise" ? (
            <button type="button" className="heads-icon" aria-label={zh ? "先不开始" : "Not yet"} onClick={() => (tick(), afterTap(onLeave))}>
              <X aria-hidden="true" />
              <Tick />
            </button>
          ) : (
            <span className="heads-right">
              <button type="button" className="heads-icon" aria-label={zh ? "盖住" : "Cover it"} disabled={step !== "on"} onClick={() => (tick(), afterTap(down))}>
                <EyeOff aria-hidden="true" />
                <Tick />
              </button>
              <span className="heads-score tabular" aria-label={zh ? `说中 ${points} 个` : `${points} right`}>
                <Check size={26} strokeWidth={3.4} aria-hidden="true" />
                <span key={points}>{points}</span>
              </span>
            </span>
          )}
        </div>
        <div className="heads-pad" ref={holder} role="img" aria-label={reads} />
        {/* (a phone that feels itself move starts on the forehead, never in the hand of whoever is about to read it) */}
        {step === "raise" && !feels && (
          <button type="button" className="heads-zone heads-start" aria-label={zh ? "开始" : "Start"} onClick={() => afterTap(raised)}>
            <Tick />
          </button>
        )}
        {step === "on" && !feels && (
          <button type="button" className="heads-zone heads-start pi-worn-tap" aria-label={zh ? "盖住" : "Cover it"} onClick={() => (tick(), afterTap(down))}>
            <Tick />
          </button>
        )}
        {step === "on" && (!feels || first) && (
          <span className="heads-hint is-ok" aria-hidden="true">
            {feels ? (zh ? "轮流问，只答是或不是" : "Ask by turns, yes or no") : zh ? "放下来以前，点一下盖住" : "Tap to cover it before it comes down"}
          </span>
        )}
      </div>
      {step === "off" && (
        <div className="pi-cover" role="dialog" aria-modal="true" aria-label={zh ? "谁先说中的？" : "Who was first?"}>
          <p className="pi-cover-ask">{zh ? "谁先说中的？" : "Who was first?"}</p>
          <div className="pi-says">
            {choice("me", { zh: "我", en: "Me" }, "lime")}
            {choice("them", { zh: "对面", en: "Them" }, "lemon")}
          </div>
          <p className="pi-cover-on">{knows ? (zh ? "还没说中？举回额头上，接着玩" : "Nobody yet? Back up to your forehead, and on it goes") : zh ? "还没说中？" : "Nobody yet?"}</p>
          <div className="pi-cover-foot">
            {!knows && (
              <button type="button" className="btn btn-moon btn-lg" onClick={() => (tick(), afterTap(goOn))}>
                {zh ? "接着玩" : "Carry on"}
                <Tick />
              </button>
            )}
            <button type="button" className="pi-cover-none" onClick={() => says("none")}>
              {zh ? "都不猜了，揭晓" : "Give up, show it"}
              <Tick />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
