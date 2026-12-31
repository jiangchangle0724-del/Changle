import { ArrowLeft, Hand, PenLine, Plus, Undo2 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { TimerArc } from "../../components/TimerArc";
import { isFamily, MILD } from "../../data/prompts";
import { PromptDeck, Stamp } from "../../games/PromptCard";
import { PromptOwn } from "../../games/PromptOwn";
import { PromptPeople } from "../../games/PromptPeople";
import { PromptSay } from "../../games/PromptSay";
import { ClosedCard, WhoCard, WhoCover, type Bagged } from "../../games/WhoCard";
import { useWhoHand } from "../../games/WhoHand";
import type { T } from "../../i18n";
import { confetti } from "../../lib/confetti";
import { haptic, sfx } from "../../lib/sfx";
import { afterTap, Tick } from "../../lib/tick";
import { track } from "../../lib/track";
import type { HuntView, PromptsView } from "../../shared/protocol";
import { PROMPTS_FLIP, promptsFlips } from "../../shared/prompts";
import { DEEDS_EACH, payers, WHO_SHAKE } from "../../shared/whodid";
import { usePenaltyText, useStore } from "../../store";
import { useWatching } from "../players";
import { useCue, useRoom } from "../RoomContext";
import { HostButton, useYourTurn, Waiting } from "./common";
import { useSeated } from "./promptsSeats";
import "./NetWho.css";

/** Taps on the button that goes on closer together than this are one press. */
const TAP_GAP = 600;
/** How long everyone has to point (engine/games/whodid.ts, WHO_GUESS_MS), in seconds. */
const GUESS_S = 60;
/** The stamp comes down this long after the bag is off, or isn't (ms). */
const STAMP_AFTER = 520;

/**
 * 谁干的 online. Everyone hands in something they've done, looking through the deck in private (or in their own
 * words), and a paper bag drops over their head. Then one at a time: whoever reads turns it over, everyone taps
 * whoever they think it was, the faces show whom they picked, and the bag shakes and comes off, or it doesn't.
 */
export function NetWho({ v, h }: { v: PromptsView; h: HuntView }) {
  const { me, isHost, g, nameOf, offset } = useRoom();
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  const still = useReducedMotion() ?? false;
  const pen = usePenaltyText();
  const { players, people, names, face, photo, stand } = useSeated();
  const watching = useWatching();
  const packs = v.packs?.length ? v.packs : MILD;
  const family = isFamily(packs);
  const ids = players.map((s) => s.id);
  const n = ids.length;
  // 限定: whose cards are among those to look through, if any
  const fest = v.festive !== false ? (v.fest ?? null) : null;
  const line = (drink: T, custom: T, fold: T) => (family ? fold[lang] : pen.line(drink, custom));

  /* ---------- handing in ---------- */

  const handing = h.phase === "hand";
  const allIn = handing && ids.every((id) => h.gave.includes(id));
  const [more, setMore] = useState(false);
  const [writing, setWriting] = useState(false);
  // sent, and not heard back yet: how many there were by then (a card somebody else has handed in already is turned away)
  const [sent, setSent] = useState<number | null>(null);
  useEffect(() => {
    if (sent === null) return;
    if (h.given !== sent) return setSent(null);
    const id = window.setTimeout(() => setSent(null), 2500);
    return () => window.clearTimeout(id);
  }, [sent, h.given]);
  const [mine, setMine] = useState<number[]>([]);
  const choosing = handing && !watching && sent === null && (h.given === 0 || more);
  // (looking for another, with one handed in: they can think better of it, or nobody could go on if it's their turn to read)
  const oneMore = choosing && h.given > 0;
  // (thrown to the right without meaning to: while everyone is still handing in, it can come back)
  const undo = handing && !watching && !choosing && sent === null && h.last !== null;
  const handIn = (what: { at: number } | { text: string }) => {
    if ("at" in what) setMine((list) => [...list, what.at]);
    g("hand", what);
    setSent(h.given);
    setMore(false);
    if (sound) window.setTimeout(() => sfx.sit(1, 0.9), 240);
  };
  const deck = useRef<HTMLDivElement>(null);
  const hand = useWhoHand({ deck, packs, fest, share: [Math.max(0, ids.indexOf(me)), n], not: mine, on: choosing, lang, sound, still, onHand: (at) => handIn({ at }) });

  /* ---------- the reveal: whom each picked, the bag shaking, and off it comes, or not ---------- */

  const told = h.phase === "told";
  const verdict = told ? h.verdict : null;
  const burst = useRef<HTMLCanvasElement>(null);
  const [turned, setTurned] = useState(told ? n : 0);
  const [step, setStep] = useState<"turning" | "shaking" | "out" | "stamped">(told ? "stamped" : "turning");
  const timers = useRef<number[]>([]);
  const stop = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
  const off = (big: boolean) => {
    haptic(big ? [24, 40, 24, 40, 50] : [16, 30, 26]);
    if (sound) {
      sfx.whoosh(0.4);
      later(150, () => sfx.reveal());
    }
    if (!still) confetti(burst.current, { x: 0.68, y: 0.26, count: big ? 130 : 70, spread: 110, power: 14 });
  };
  useCue(told, () => {
    stop();
    setStep("turning");
    setTurned(still ? n : 0);
    const flips = still ? 0 : promptsFlips(n);
    if (!still)
      ids.forEach((id, i) =>
        later(260 + i * PROMPTS_FLIP, () => {
          setTurned(i + 1);
          if (sound) (verdict?.votes[id] ? sfx.pluck(4 + (i % 6), 0.7) : sfx.woodblock(0.9, 0.35));
        }),
      );
    later(flips + 80, () => {
      if (still) return;
      setStep("shaking");
      if (sound) sfx.drumroll(WHO_SHAKE / 1000);
      haptic([8, 90, 8, 90, 8, 70, 10, 60, 10, 50, 12]);
    });
    later(flips + (still ? 500 : WHO_SHAKE), () => {
      setStep("out");
      if (verdict?.by) off(verdict.how === "caught");
      else {
        haptic([30, 60, 30]);
        if (sound) sfx.sadTrombone(0.8);
      }
    });
    later(flips + (still ? 500 : WHO_SHAKE) + STAMP_AFTER, () => {
      setStep("stamped");
      if (sound) sfx.stamp(0.8);
    });
  });
  // (the next one can be turned over before the bag has settled)
  useEffect(() => {
    if (told) return;
    stop();
    setTurned(0);
    setStep("turning");
  }, [told]);
  useEffect(() => stop, []);
  const out = step === "out" || step === "stamped";
  // 认了: they owned up after all
  useCue(out && verdict?.how === "owned", () => {
    off(true);
    if (sound) later(420, () => sfx.applause(1.6));
  });
  const by = out ? (verdict?.by ?? null) : null;
  const bag: Bagged = !told || step === "turning" ? "on" : step === "shaking" ? "shaking" : by ? "off" : "kept";

  /* ---------- whose move it is ---------- */

  const upNext = told || h.phase === "over" ? (v.next ?? v.reader) : v.reader;
  const myRead = upNext === me && !watching;
  useYourTurn(myRead && (allIn || told || h.phase === "over"));
  useCue(h.phase === "guess", () => {
    sfx.cardSlide();
    window.setTimeout(() => sfx.flip(), 120);
    haptic(10);
  });
  // (the table's game is counted where it starts; how many rounds of this one, from the host's phone)
  const rounds = useRef(0);
  useCue(h.phase === "guess" && h.n === 1, () => {
    if (isHost) track(rounds.current++ ? "again" : "start", "prompts-who", "net");
  });
  useCue(h.phase === "over", () => {
    if (sound) sfx.crown();
    if (!still) confetti(burst.current, { x: 0.5, y: 0.28, count: 150, spread: 120, power: 17 });
  });
  const lastTap = useRef(Number.NEGATIVE_INFINITY);
  const goOn = () => {
    const now = performance.now();
    if (now - lastTap.current < TAP_GAP) return;
    lastTap.current = now;
    g("draw");
  };

  /* ---------- what it says ---------- */

  const sip = line({ zh: "喝一口", en: "a sip" }, { zh: "受罚", en: "the penalty" }, { zh: "", en: "" });
  const missing = n - h.gave.length;
  const waitingOn = n - v.answered.length;
  const verdictSays = (): string => {
    if (!verdict || !out) return step === "shaking" ? (zh ? "到底是……" : "And it was…") : zh ? "看看都点了谁" : "See who picked whom";
    const who = verdict.by ? nameOf(verdict.by) : "";
    if (verdict.how === "owned") return zh ? `是 ${who}，自己认了。讲讲吧` : `It was ${who}, and they owned up. Story time`;
    if (verdict.how === "caught") {
      const { right } = verdict;
      if (right.length === n - 1 && n > 3) return zh ? `是 ${who}！所有人都猜中了` : `It was ${who}! Every one of you got it`;
      const got = right.length <= 2 ? names(right) : zh ? `${right.length} 个人` : `${right.length} of you`;
      return family ? (zh ? `是 ${who}！${got} 猜中了，讲讲吧` : `It was ${who}! ${got} got it. Story time`) : zh ? `是 ${who}！${got} 猜中了。${sip}，讲讲吧` : `It was ${who}! ${got} got it. Take ${sip}, and tell us`;
    }
    if (verdict.how === "last") return zh ? `没人猜中！可是只剩 ${who} 了` : `Nobody got it! But that leaves only ${who}`;
    const { left } = verdict;
    const among = left.length === n ? "" : zh ? `就在这 ${left.length} 个人里` : `It's one of these ${left.length}`;
    if (family) return zh ? `没人猜中！${among}` : `Nobody got it! ${among}`;
    return zh ? `没人猜中，全桌${sip}。${among}` : `Nobody got it: ${sip} for everyone. ${among}`;
  };
  const ask = (): string => {
    if (handing) {
      if (watching) return zh ? `${h.gave.length} / ${n} 人交了` : `${h.gave.length} of ${n} are in`;
      if (choosing) return more ? (zh ? "再挑一件，别人更难猜" : "One more makes you harder to guess") : zh ? "找一件你真干过的，谁也看不到" : "Find one you've really done. Nobody sees which";
      if (allIn) return myRead ? (zh ? "都交了，你来念第一件" : "All in. You read the first one") : zh ? `都交了，等 ${nameOf(v.reader)} 来念` : `All in. ${nameOf(v.reader)} reads first`;
      return zh ? `交了，还差 ${missing} 个人` : `It's in. ${missing} to go`;
    }
    if (h.phase === "guess") {
      if (watching) return zh ? `${v.answered.length} / ${n} 人点了` : `${v.answered.length} of ${n} have pointed`;
      if (h.yours !== null) return h.pick ? (zh ? "装得不错，等别人点完" : "Nicely done. Wait for the rest") : zh ? "这件是你的！装一下，随便点个别人" : "This one's yours! Play along: tap somebody else";
      return h.pick ? (zh ? `还差 ${waitingOn} 个人，想改就再点` : `${waitingOn} to go. Tap to change it`) : zh ? "谁干的？偷偷点一个人" : "Who did it? Tap someone, in secret";
    }
    if (told) return verdictSays();
    const open = h.cold.filter((c) => !c.by).length;
    return open ? (zh ? "还有人没认，散场前都来得及" : "Someone still hasn't owned up. There's time") : zh ? "全破了，再来一轮？" : "Every one solved. Another round?";
  };
  const stamp =
    step !== "stamped" || !verdict
      ? null
      : verdict.how === "caught"
        ? zh ? "破案！" : "Solved!"
        : verdict.how === "owned"
          ? zh ? "自首！" : "Confessed!"
          : verdict.how === "last"
            ? zh ? "溜了！" : "Got away!"
            : zh ? "悬案" : "Unsolved";

  const voters = handing || h.phase === "over" ? undefined : Object.fromEntries(ids.map((id) => [id, verdict ? people.filter((p) => verdict.votes[p.id] === id) : []]));
  const main = (primary: boolean, label: string, press = goOn) => (
    <button type="button" className={`btn btn-lg btn-block ${primary ? "btn-primary" : "btn-ghost"}`} onClick={press}>
      {label}
      <Tick />
    </button>
  );
  const last = h.left === 0;

  return (
    <>
      <PromptDeck ref={deck}>
        <AnimatePresence initial={false}>
          {!choosing && (
            <motion.div
              key={h.phase === "over" ? "closed" : handing ? "cover" : `card-${h.n}`}
              className="pd-layer"
              initial={still ? { opacity: 0 } : { opacity: 0, y: 34, scale: 0.93, rotate: 2 }}
              animate={{ opacity: 1, y: 0, scale: 1, rotate: -0.6 }}
              exit={still ? { opacity: 0 } : { x: "-125%", y: 30, rotate: -13, transition: { duration: 0.42, ease: [0.3, 0, 0.6, 1] } }}
              transition={{ type: "spring", stiffness: 320, damping: 24 }}
            >
              {h.phase === "over" ? (
                <ClosedCard lang={lang} of={h.n} people={people} tally={h.tally} cold={h.cold} stand={(id, mood) => photo(id, 56) ?? stand(id, mood)} onOwn={(id) => g("own", { id })} />
              ) : !handing && v.card ? (
                <WhoCard card={v.card} lang={lang} tag={zh ? `匿名 · ${h.n} / ${h.n + h.left}` : `Anonymous · ${h.n} of ${h.n + h.left}`} bag={bag} who={by && (photo(by, 160) ?? stand(by, verdict?.how === "caught" ? (step === "stamped" ? "squeeze" : "wow") : "cheer"))}>
                  {stamp && (
                    <Stamp key={stamp} still={still}>
                      {stamp}
                    </Stamp>
                  )}
                </WhoCard>
              ) : watching ? (
                <WhoCover lang={lang} family={family} fest={fest} how={zh ? "每人交一件真干过的事，大家猜是谁" : "Everyone hands in something they've done. Guess whose it is"} />
              ) : (
                <WhoCover lang={lang} bag={h.given ? "kept" : "on"} title={{ zh: "交上去了", en: "It's in" }} how={zh ? "念到的时候别笑，谁也不知道是你" : "Keep a straight face when it's read out. Nobody knows it's you"} />
              )}
            </motion.div>
          )}
        </AnimatePresence>
        {hand.layers}
      </PromptDeck>

      <div className="pd-side">
        <div className={`pd-ask${choosing || undo ? " wd-ask" : ""}${oneMore ? " is-more" : ""}`}>
          {oneMore ? (
            <button type="button" className="pd-undo" onClick={() => afterTap(() => setMore(false))} aria-label={zh ? "不交了，回去" : "Never mind, go back"}>
              <ArrowLeft size={22} aria-hidden="true" />
              <Tick />
            </button>
          ) : choosing || undo ? null : h.phase === "guess" ? <TimerArc seconds={GUESS_S} running endsAt={v.endsAt} offset={offset} size={44} /> : <span />}
          <p role="status" className={out ? "is-said" : undefined}>
            <PromptSay lang={lang}>{ask()}</PromptSay>
          </p>
          {h.phase === "guess" && isHost && (watching || h.pick !== null) ? (
            <HostButton onClick={() => g("force")}>{zh ? "直接开" : "Now"}</HostButton>
          ) : choosing ? (
            <button type="button" className="wd-write" onClick={() => afterTap(() => setWriting(true))}>
              <PenLine size={18} aria-hidden="true" />
              {zh ? "自己写" : "Write one"}
              <Tick />
            </button>
          ) : undo ? (
            <button
              type="button"
              className="wd-write"
              aria-label={zh ? "撤回刚交的那件" : "Undo: take back the last one you handed in"}
              onClick={() => {
                g("take");
                if (sound) sfx.cardSlide();
                haptic(8);
              }}
            >
              <Undo2 size={18} aria-hidden="true" />
              {zh ? "撤回" : "Undo"}
              <Tick />
            </button>
          ) : (
            <span />
          )}
        </div>
        {/* (at the end whoever has a title is on the card, and the card has the room) */}
        {h.phase !== "over" && <PromptPeople
          people={people}
          picked={by ? [by] : h.phase === "guess" && h.pick ? [h.pick] : []}
          cups={verdict && out && !family ? payers(verdict, ids) : []}
          named={null}
          star={by}
          lit={verdict && out && !by ? verdict.left : null}
          glad={out ? (verdict?.right ?? []) : []}
          bagged={handing ? h.gave : []}
          family={family}
          drinks={{}}
          gain={0}
          fingers={0}
          lost={{}}
          custom={pen.isCustom}
          calling={false}
          lang={lang}
          face={face}
          photo={photo}
          stand={stand}
          tight
          turned={told ? turned : undefined}
          me={me}
          answered={h.phase === "guess" ? v.answered : undefined}
          flipping={told && step === "turning"}
          voters={voters}
          onTap={
            h.phase === "guess" && !watching
              ? (pid) => {
                  if (sound) sfx.pluck(6, 0.8);
                  haptic(12);
                  g("guess", { target: pid });
                }
              : undefined
          }
        />}

        <div className="pdn-foot">
          {choosing ? (
            <div className="pdn-answers">
              <button type="button" className="pdn-answer" onClick={hand.skip}>
                {zh ? "没干过" : "Not me"}
                <Tick />
              </button>
              <button type="button" className="pdn-answer nw-give" onClick={() => afterTap(hand.give)}>
                <Hand size={22} strokeWidth={2.4} aria-hidden="true" />
                {zh ? "就交这件" : "That's me"}
                <Tick />
              </button>
            </div>
          ) : handing ? (
            <div className="nw-pair">
              {!watching && h.given < DEEDS_EACH && (
                <button type="button" className="btn btn-lg btn-ghost" onClick={() => afterTap(() => setMore(true))}>
                  <Plus size={20} aria-hidden="true" />
                  {zh ? "再交一件" : "One more"}
                  <Tick />
                </button>
              )}
              {allIn && (myRead || isHost) ? (
                main(myRead, zh ? "念第一件" : "Read the first")
              ) : isHost && h.enough ? (
                main(false, zh ? "不等了" : "Start now")
              ) : (
                allIn && <Waiting>{zh ? "马上开始" : "Almost there"}</Waiting>
              )}
            </div>
          ) : h.phase === "guess" ? (
            <Waiting>{zh ? `${v.answered.length} / ${n} 个人点了` : `${v.answered.length} of ${n} have pointed`}</Waiting>
          ) : told ? (
            <div className="nw-pair">
              {out && verdict?.how === "cold" && h.yours !== null && (
                <button type="button" className="btn btn-lg btn-ghost" onClick={() => g("own", { id: h.yours })}>
                  {zh ? "认了，是我" : "OK, it was me"}
                  <Tick />
                </button>
              )}
              {myRead || isHost ? (
                main(myRead, last ? (zh ? "看结案" : "Wrap it up") : zh ? "下一件" : "Next one")
              ) : (
                <Waiting>{last ? (zh ? "马上结案" : "That was the last one") : zh ? `下一件 ${nameOf(upNext)} 来念` : `${nameOf(upNext)} reads the next one`}</Waiting>
              )}
            </div>
          ) : (
            <div className="nw-pair">{myRead || isHost ? main(myRead, zh ? "再来一轮" : "Another round") : <Waiting>{zh ? `等 ${nameOf(upNext)} 再来一轮` : `${nameOf(upNext)} starts the next round`}</Waiting>}</div>
          )}
        </div>
      </div>

      <PromptOwn deed open={writing && choosing} onClose={() => setWriting(false)} lang={lang} sound={sound} mode="never" onAdd={(_, text) => handIn({ text })} />
      <canvas ref={burst} className="pd-confetti" aria-hidden="true" />
    </>
  );
}
