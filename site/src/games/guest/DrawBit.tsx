import { Check, Eye, RefreshCw, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { Cloche } from "../../components/Cloche";
import { DrawingPlate, type DrawingPlateHandle, type Tool, type Wire } from "../../components/DrawingPlate";
import { BRUSHES, PLATE_LABELS } from "../../components/plateLabels";
import { DRAW_WORDS } from "../../data/drawGuess";
import { DRAW_ASKS, type Guest } from "../../data/truthGuests";
import type { T } from "../../i18n";
import { reduced, setLight } from "../../lib/motion";
import { haptic, sfx } from "../../lib/sfx";
import { useRoomIfAny } from "../../online/RoomContext";
import { useDrawWire } from "../../online/useDrawWire";
import { digit } from "../../party/draw/neon/digits";
import { CALM, type Neon } from "../../party/draw/neon/neon";
import { mainColor, written } from "../../party/draw/neon/show";
import { PadTools, Pens } from "../../party/draw/Pens";
import { drawSound } from "../../party/draw/sound";
import { useFuse } from "../../party/draw/useFuse";
import { useLights } from "../../party/draw/useLights";
import { Wall } from "../../party/draw/Wall";
import { Word } from "../../party/draw/Word";
import { WordCards } from "../../party/draw/WordCards";
import { Words } from "../../party/drama/Words";
import { useWakeLock } from "../../party/sensors";
import { DRAW_ROUND_MS, INK_COLORS, TRUTH_DRAW_COUNT_MS, type TruthShown } from "../../shared/protocol";
import { useStore } from "../../store";
import { Button } from "../../ui";
import { Dumpling } from "../TruthDumpling";
import { BitTop, type BitProps } from "./GuestStage";
import "../../styles/draw.css";
import "../../styles/draw-wall.css";

const GEL = "#ff5fa2";
const SECONDS = DRAW_ROUND_MS / 1000;
const BEAT_MS = TRUTH_DRAW_COUNT_MS / 3;
/** the answer stays up this long, if nobody taps */
const END_MS = 4200;

type Drawing = Extract<Guest, { game: "draw" }>;
/** What they are drawing: `at`, how the table is told (a word's place, somebody's seat). */
type Subject = T & { at?: number | string };

/** Three of the game's words, one of each difficulty. */
const three = (): (Subject & { d: 1 | 2 | 3 })[] =>
  ([1, 2, 3] as const).map((d) => {
    const at = DRAW_WORDS.flatMap((w, i) => (w.d === d ? [i] : []));
    const i = at[Math.floor(Math.random() * at.length)];
    return { zh: DRAW_WORDS[i].zh, en: DRAW_WORDS[i].en, d, at: i };
  });

/**
 * 你画我猜 for a dare, on the phone of whoever was picked: that game's own wall and pens (games/DrawGuess.tsx), one round of it. They look at
 * what it is, 3, 2, 1, and draw for a minute while everybody shouts; a tap says somebody has got it, and the lights go through the drawing.
 *
 *   word    what to draw: one of three words, or somebody here (on one phone, under a lid)
 *   ready   it's drawn on somebody, or against their back: get into place first
 *   count   3, 2, 1 (at a table the others hear of it now: it's their clock too)
 *   draw    a minute
 *   show    the lights
 *   end     what it was, and back to the card
 *
 * At a table every line goes to the other screens as it is drawn (online/useDrawWire.ts), and they show it with DrawWatch.tsx.
 */
export default function DrawBit(p: BitProps) {
  const plate = useRef<DrawingPlateHandle>(null);
  const room = useRoomIfAny();
  return room && p.tell ? <Wired {...p} plate={plate} /> : <Board {...p} plate={plate} />;
}
type Boarded = BitProps & { plate: RefObject<DrawingPlateHandle | null> };
/** ...told to the table, line by line. */
function Wired(p: Boarded) {
  const wire = useDrawWire(p.plate, p.live?.step === "draw");
  return <Board {...p} wire={wire} />;
}

function Board({ guest, lang, people, who, tell, plate, wire, onOver }: Boarded & { wire?: Wire }) {
  const { what, ask } = guest as Drawing;
  const { tr } = useStore();
  const zh = lang === "zh";
  useWakeLock(true);
  /** their own phone (at a table), or the one everybody looks at */
  const own = !!tell;
  const words = what === "word" || what === "skin" || what === "back";
  /** drawn with a finger on somebody: the board only keeps the time */
  const bare = what === "skin";
  const [phase, setPhase] = useState<"word" | "ready" | "count" | "draw" | "show" | "end">(words || what === "who" ? "word" : "count");
  const [lidOpen, setLidOpen] = useState(own);
  const [choices, setChoices] = useState(three);
  const [again, setAgain] = useState(false);
  const [subject, setSubject] = useState<Subject | null>(null);
  const [peek, setPeek] = useState(false);
  const [count, setCount] = useState(3);
  const [round, setRound] = useState(0);
  const [up, setUp] = useState(false);
  const [asking, setAsking] = useState(false);
  const [how, setHow] = useState<Exclude<TruthShown, "done">>("won");
  const [color, setColor] = useState(GEL);

  const wall = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const [neon, setNeon] = useState<Neon | null>(null);
  const [tool, setTool] = useState<Tool>({ color: INK_COLORS[0], width: BRUSHES[1], erasing: false });
  const [inkNow, setInkNow] = useState({ empty: true, canUndo: false });
  const lights = useLights(neon, GEL);
  const { calm } = lights;
  const drawing = phase === "draw";
  const secs = useFuse(neon, { seconds: SECONDS, running: drawing && !up && !asking, round, gel: GEL, onEnd: () => setUp(true) });
  // (the page's own light, in the drawing's color while it was up)
  useEffect(() => () => setLight(GEL), []);
  useEffect(() => {
    if (neon) calm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [neon]);
  useEffect(() => {
    if (!neon || phase !== "word") return;
    neon.look.frame = lidOpen ? 0.1 : CALM.frame;
    neon.wake();
  }, [neon, phase, lidOpen]);
  useEffect(() => {
    if (!neon || !up || phase !== "draw") return;
    Object.assign(neon.look, { fuse: 0, tip: 0 });
    neon.wake();
  }, [neon, up, phase]);

  const say = useRef(tell);
  say.current = tell;
  const over = useRef(onOver);
  over.current = onOver;

  const chosen = (s: Subject) => {
    sfx.pop();
    haptic(10);
    setSubject(s);
    setPhase(what === "skin" || what === "back" ? "ready" : "count");
  };
  const begin = useCallback(() => {
    plate.current?.reset();
    // (no board to clear: the last figure goes)
    if (bare) neon?.set([], true);
    calm();
    setUp(false);
    setRound((n) => n + 1);
    drawSound.ready();
    setPhase("draw");
  }, [calm, plate, bare, neon]);

  // 3, 2, 1; the others' clock starts with it
  const begun = useRef(false);
  useEffect(() => {
    if (phase !== "count") return;
    if (!begun.current) say.current?.({ step: "draw", word: subject?.at });
    begun.current = true;
    let timer = 0;
    const tick = (n: number) => {
      if (!n) return begin();
      setCount(n);
      sfx.countdown(n);
      if (neon) {
        neon.set(digit(n as 1 | 2 | 3, GEL), true);
        const t0 = performance.now();
        const still = reduced();
        neon.tick = (now) => {
          Object.assign(neon.look, still ? { lit: 1.2, head: -1, gain: 0, ahead: 1, behind: 1 } : written(now - t0, BEAT_MS), { frame: 0.12 });
          return !still && now - t0 < BEAT_MS;
        };
        neon.wake(BEAT_MS + 60);
      }
      timer = window.setTimeout(() => tick(n - 1), BEAT_MS);
    };
    tick(3);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, neon, begin]);

  /** Somebody got it, or nobody did: the lights, then what it was. */
  const finish = (won: boolean) => {
    if (phase !== "draw") return;
    plate.current?.lift();
    const lines = plate.current?.ink() ?? [];
    const c = mainColor(lines, GEL);
    setHow(won ? "won" : "lost");
    setColor(c);
    haptic(won ? [12, 40, 12] : [40, 30, 80]);
    say.current?.({ step: won ? "won" : "lost" });
    setPhase("show");
    if (won) lights.on(lines, c, () => setPhase("end"));
    else lights.off(lines, () => setPhase("end"));
  };
  useEffect(() => {
    if (phase !== "end") return;
    if (how === "won") sfx.win();
    else sfx.sadTrombone(0.6);
    const id = window.setTimeout(() => over.current(how), END_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const question = ask ? DRAW_ASKS[ask] : null;
  const rival = what === "skin" || what === "back";
  const line = {
    word: own || lidOpen ? (what === "who" ? (zh ? "你要画谁？" : "Who will you draw?") : zh ? "点一个词" : "Tap a word") : zh ? `只有 ${who} 能看` : `Only ${who} may look`,
    ready: zh ? "记住了吗？" : "Got it?",
    count: own || rival ? (question ? tr(question) : zh ? "准备画……" : "Get ready…") : zh ? "手机放到大家都看得见的地方" : "Put it where everyone can see",
  };
  const seen = useMemo(() => people.map((q) => ({ ...q, at: q.id })), [people]);
  const answer = subject && (phase === "show" || phase === "end") ? subject : null;
  const foot =
    phase === "word" ? (
      words && lidOpen && !again ? (
        <Button
          tone="quiet"
          size="lg"
          icon={RefreshCw}
          onClick={() => {
            sfx.shuffle();
            setChoices(three());
            setAgain(true);
          }}
        >
          {zh ? "换三个（一次）" : "Three others (once)"}
        </Button>
      ) : null
    ) : phase === "ready" ? (
      <Button size="lg" onClick={() => setPhase("count")}>
        {zh ? "准备好了" : "Ready"}
      </Button>
    ) : phase === "draw" && what === "look" && !asking ? (
      <Button size="lg" icon={Check} disabled={inkNow.empty} onClick={() => (plate.current?.lift(), setAsking(true))}>
        {zh ? "画好了，给 TA 看" : "Done. Show them"}
      </Button>
    ) : phase === "draw" ? (
      <>
        <Button tone="quiet" size="lg" icon={what === "look" ? ThumbsDown : X} onClick={() => finish(false)}>
          {what === "look" ? (zh ? "不像" : "Not at all") : rival ? (zh ? "TA 没猜中" : "They can't") : zh ? "没人猜中" : "Nobody"}
        </Button>
        <Button size="lg" icon={what === "look" ? ThumbsUp : Check} onClick={() => finish(true)}>
          {what === "look" ? (zh ? "像！" : "Yes!") : rival ? (zh ? "TA 猜中了" : "They got it") : zh ? "猜中了" : "Got it!"}
        </Button>
      </>
    ) : phase === "end" ? (
      <Button size="lg" onClick={() => over.current(how)}>
        {zh ? "回到牌上" : "Back to the card"}
      </Button>
    ) : null;

  return (
    <div className="tg-draw" data-phase={phase} data-how={phase === "end" || phase === "show" ? how : undefined} style={{ "--gel": GEL, "--ink": color } as CSSProperties}>
      <div ref={wall} className="tg-draw-wall" aria-hidden="true" />
      <Wall at={board} onNeon={setNeon} inside={wall} bricks={1} quiet={false} />
      <BitTop lang={lang} onQuit={() => onOver("done")}>
        {drawing && !bare && !asking && <PadTools tool={tool} onTool={setTool} canUndo={inkNow.canUndo} empty={inkNow.empty} onUndo={() => plate.current?.undo()} onWipe={() => plate.current?.wipe()} />}
      </BitTop>
      <div className="dg" data-phase={phase === "end" ? "result" : phase} data-up={up ? "" : undefined}>
        <div className="dg-top" key={phase === "word" ? `word-${lidOpen}` : phase}>
          {phase === "word" && <p className="dg-line">{line.word}</p>}
          {phase === "ready" && <p className="dg-line">{line.ready}</p>}
          {phase === "count" && <p className="dg-line">{line.count}</p>}
          {drawing && (
            <>
              {asking ? (
                <p className="dg-line">{zh ? "拿给 TA 看：像不像？" : "Show them. Does it look like them?"}</p>
              ) : (
                <>
                  {subject ? (
                    own ? (
                      <span className="dg-peek is-word">
                        <Word text={tr(subject)} most={9} />
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="dg-peek"
                        aria-label={zh ? "按住看画什么" : "Hold to see what it is"}
                        onPointerDown={() => setPeek(true)}
                        onPointerUp={() => setPeek(false)}
                        onPointerLeave={() => setPeek(false)}
                        onPointerCancel={() => setPeek(false)}
                        onContextMenu={(e) => e.preventDefault()}
                      >
                        {peek ? (
                          <Word text={tr(subject)} most={9} />
                        ) : (
                          <>
                            <Eye size={18} aria-hidden="true" />
                            <span>{zh ? "看一眼" : "Peek"}</span>
                          </>
                        )}
                      </button>
                    )
                  ) : (
                    <span />
                  )}
                  {up ? (
                    <strong className="dg-up">{zh ? "时间到" : "Time's up"}</strong>
                  ) : (
                    <span className="dg-clock tabular" data-last={secs <= 10 ? "" : undefined}>
                      {secs}
                    </span>
                  )}
                </>
              )}
            </>
          )}
          {phase === "end" && (
            <p className="dg-answer" lang={zh ? "zh-CN" : "en"}>
              <Word as="b" text={answer ? tr(answer) : how === "won" ? (what === "look" ? (zh ? "像！" : "It's them!") : zh ? "猜中了！" : "Got it!") : what === "look" ? (zh ? "一点也不像" : "Not them at all") : zh ? "没人猜中" : "Nobody got it"} most={13} className={zh ? "zh-display" : "en-display"} />
            </p>
          )}
        </div>
        <div className="dg-stage">
          <div ref={board} className="dg-board" data-bare={bare || undefined}>
            {!bare && <DrawingPlate ref={plate} neon={neon} tool={tool} disabled={!drawing || up || asking} label={tr(PLATE_LABELS.board)} wire={wire} onChange={setInkNow} />}
            {phase === "word" && what === "who" ? (
              <Lid own={own} open={lidOpen} onOpen={() => setLidOpen(true)}>
                <ul className="tg-draw-who" style={{ "--cols": seen.length > 16 ? 5 : seen.length > 9 ? 4 : seen.length > 4 ? 3 : 2 } as CSSProperties}>
                  {seen.map((q) => (
                    <li key={q.id}>
                      <button type="button" onClick={() => chosen({ zh: q.name, en: q.name, at: q.id })}>
                        <Dumpling color={q.color} wear={{ hat: q.hat }} face="idle" />
                        <span>{q.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Lid>
            ) : phase === "word" ? (
              <Lid own={own} open={lidOpen} onOpen={() => setLidOpen(true)}>
                <WordCards choices={choices} onChoose={(k) => chosen(choices[k])} />
              </Lid>
            ) : null}
            {phase === "ready" && subject && (
              <div className="tg-draw-ready">
                <Word as="b" text={tr(subject)} most={6} className={zh ? "zh-display" : "en-display"} />
                <p>
                  <Words text={bare ? (zh ? "用手指画在 TA 身上，别让 TA 看到手机" : "Draw it on them with your finger. Don't let them see the phone") : zh ? "把手机贴到 TA 背上，再点「准备好了」" : "Hold the phone against their back, then tap Ready"} />
                </p>
              </div>
            )}
            {phase === "count" && !neon && (
              <span className="dg-digit" key={count} aria-hidden="true">
                {count}
              </span>
            )}
            {drawing && bare && (
              <div className="tg-draw-ready">
                <p>
                  <Words text={up ? (zh ? "TA 猜中了吗？" : "Did they get it?") : zh ? "慢慢画，多画几遍也行。TA 闭着眼睛猜！" : "Take it slow, and draw it as often as you like. They guess with their eyes closed!"} />
                </p>
              </div>
            )}
            {drawing && !bare && inkNow.empty && !up && <p className="dg-tip">{question ? tr(question) : what === "look" ? (zh ? "画吧！画得越像越好" : "Draw! Make it look like them") : zh ? "画吧！不能写字，不能说话" : "Draw! No letters, no talking"}</p>}
            {drawing && !asking && secs <= 10 && secs > 0 && (
              <span className="dg-last" key={secs} aria-hidden="true">
                {secs}
              </span>
            )}
            {phase === "show" && <button type="button" className="dg-skip" onClick={lights.skip} aria-label={zh ? "跳过" : "Skip"} />}
          </div>
        </div>
        <div className="dg-rack">
          {drawing && !bare && !asking ? <Pens tool={tool} onTool={setTool} disabled={up} /> : phase === "end" && <p className="tg-draw-says">{how === "won" ? (zh ? "做到了！" : "You did it!") : zh ? "认罚！" : "Take the penalty!"}</p>}
        </div>
      </div>
      <div className="tg-foot">{foot}</div>
    </div>
  );
}

/** What they are to draw, for their eyes only: on one phone it's under the lid until they lift it. */
function Lid({ own, open, onOpen, children }: { own: boolean; open: boolean; onOpen: () => void; children: React.ReactNode }) {
  const { lang } = useStore();
  if (own) return <div className="dg-words">{children}</div>;
  return (
    <Cloche open={open} onOpen={onOpen} label={lang === "zh" ? "掀开看看" : "Lift it"}>
      {children}
    </Cloche>
  );
}
