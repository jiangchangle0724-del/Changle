import { Dices, Flag, PenLine, SlidersHorizontal, Trophy } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { seatColor } from "../../account/Avatar";
import { TimerArc } from "../../components/TimerArc";
import { FAMILY_ALL, isFamily, MILD, type Mode } from "../../data/prompts";
import { PromptAi, PromptAiNote, usePromptsAi } from "../../games/PromptAi";
import { CatTiles, CoverCard, PromptCard, PromptDeck, PromptsRecap, ShowCard, Stamp, toggled } from "../../games/PromptCard";
import { PromptOwn } from "../../games/PromptOwn";
import { PromptPeople, type One } from "../../games/PromptPeople";
import { Choice, More, Toggle } from "../../games/Setup";
import { UI, type T } from "../../i18n";
import { art } from "../../lib/art";
import { confetti } from "../../lib/confetti";
import { haptic, sfx } from "../../lib/sfx";
import type { PromptsView } from "../../shared/protocol";
import { asFingers, familyFingers, FINGERS, PROMPTS_FLIP, promptsFlips, PROMPTS_STAGE } from "../../shared/prompts";
import { usePenaltyText, useStore } from "../../store";
import { Button, Sheet } from "../../ui";
import { prop } from "../../ui/props";
import { NetFrame } from "../NetFrame";
import { SeatFace } from "../People";
import { useCue, useRoom } from "../RoomContext";
import { usePlayers, useWatching } from "../players";
import { HostButton, joinNames, useYourTurn, Waiting } from "./common";
import { Sitter } from "../table/Sitter";
import { photoOf } from "./truthSeat";
import "../../games/PromptDecks.css";
import "../../games/GameShell.css";
import "./NetPrompts.css";

/** Taps on the button that deals closer together than this are one press. */
const TAP_GAP = 600;

/**
 * 我从来没有 online: the card on everyone's phone, everyone's face under it. Each answers in secret
 * (or points at someone); then the faces turn over one by one, on every phone at once. Whoever reads
 * next deals the next card with one tap.
 */
export function NetPrompts({ v, onLeave }: { v: PromptsView; onLeave: () => void }) {
  const { room, me, isHost, g, nameOf, offset } = useRoom();
  const { lang, sound, family: mine } = useStore();
  const zh = lang === "zh";
  const still = useReducedMotion() ?? false;
  const pen = usePenaltyText();
  // who answers: the players (someone just watching doesn't, and isn't counted)
  const players = usePlayers();
  const watching = useWatching();
  const never = v.mode === "never";
  // (a room from before 分类 and 数手指 sends neither: every 分类 but 辣, not counting)
  const packs = v.packs?.length ? v.packs : MILD;
  // 全家版: the table is a family one for everybody when the host's phone is in 全家模式 as the game begins
  const family = isFamily(packs);
  const asFamily = isHost && mine && !family && v.phase === "draw" && !v.n;
  useEffect(() => {
    if (asFamily) g("packs", { packs: FAMILY_ALL });
  }, [asFamily, g]);
  /** What a card costs, in a line: a drink; at a table with a penalty of its own, that; at a family one, a finger. */
  const line = (drink: T, custom: T, fold: T) => (family ? fold[lang] : pen.line(drink, custom));
  const fingers = asFingers(v.fingers);
  const twist = v.twist ?? null;
  const flip = twist === "flip";
  const result = v.phase === "reveal" ? v.result : null;
  // 点名卡: the player the card names sits it out (doesn't answer 我从来没有, can't be voted for)
  const who = v.who ?? null;
  const aboutMe = never && !!who && who === me;
  const seatOf = (pid: string) => room?.seats.find((s) => s.id === pid);
  const people: One[] = players.map((s) => ({ id: s.id, name: s.name, hue: seatColor(s) }));
  const face = (pid: string, size: number) => <SeatFace seat={seatOf(pid)} size={size} />;
  const names = (ids: readonly string[]) => joinNames(ids.map(nameOf), lang);
  const slips = v.slips ?? { never: 0, likely: 0, mine: 0 };

  const [setupOpen, setSetupOpen] = useState(false);
  const [ownOpen, setOwnOpen] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  // AI 出题: the host asks from their own phone, and hands the ten to the table
  const ai = usePromptsAi(isHost);
  const [aiOpen, setAiOpen] = useState(false);
  const askAi = async (theme: string) => {
    const mode = v.mode;
    const cards = await ai.deal({ game: mode, spicy: packs.includes("spicy"), family: family || mine, theme, players: players.length });
    if (!cards) return;
    g("ai", { mode, cards: cards.map((c) => ({ zh: c.zh, en: c.en })) });
    if (sound) sfx.shuffle();
    haptic([10, 40, 14]);
    setAiOpen(false);
    setSetupOpen(false);
  };
  /** Not one to play: nobody drinks, the next one comes, and we hear about it. */
  const flag = () => {
    if (!v.card || !v.ai) return;
    ai.report(v.card);
    g(v.phase === "answer" ? "skip" : "draw");
  };

  // whoever reads the next one deals it, straight from the reveal; the host can too
  // (a room on a server from before 12-22 passes the turn first)
  const upNext = v.phase === "reveal" ? (v.next ?? v.reader) : v.reader;
  const myDeal = upNext === me && !watching;
  useYourTurn(myDeal && v.phase !== "answer");
  // a new card asks everyone at once
  const fresh = `${v.n ?? 0}:${v.card?.zh ?? ""}`;
  useCue(v.phase === "answer", () => {
    sfx.cardSlide();
    window.setTimeout(() => (twist ? sfx.rimshot(0.6) : sfx.flip()), 120);
    haptic(twist ? [10, 40, 14] : 10);
  });

  // the reveal: a note for each face as it turns, higher for each one who has; then what it came to
  const burst = useRef<HTMLCanvasElement>(null);
  const [told, setTold] = useState(v.phase === "reveal");
  // (how many faces have turned: each one's answer shows as it comes round)
  const [turned, setTurned] = useState(v.phase === "reveal" ? players.length : 0);
  const flips = still ? 0 : promptsFlips(players.length);
  const hits = result ? (result.yes ?? result.top ?? []) : [];
  const all = !!result && "all" in result && !!result.all;
  const only = result && "only" in result ? (result.only ?? null) : null;
  const revealing = v.phase === "reveal";
  const timers = useRef<number[]>([]);
  useCue(revealing, () => {
    setTold(false);
    setTurned(still ? players.length : 0);
    let n = 0;
    players.forEach((s, i) => {
      const yes = hits.includes(s.id);
      if (yes) n++;
      const step = 4 + n;
      if (still) return;
      timers.current.push(
        window.setTimeout(() => {
          setTurned(i + 1);
          if (!sound) return;
          if (yes) sfx.pluck(step, 0.8);
          else sfx.woodblock(0.9, 0.35);
        }, 260 + i * PROMPTS_FLIP),
      );
    });
    timers.current.push(
      window.setTimeout(() => {
        setTold(true);
        haptic(hits.length ? [16, 30, 26] : 8);
        if (all && !still) confetti(burst.current, { x: 0.5, y: 0.3, count: 170, spread: 120, power: 18 });
        if (sound) {
          if (all) sfx.cheer(1.6);
          else if (only) sfx.reveal();
        }
      }, flips + 60),
    );
  });
  // a family table: once everyone has seen whose last finger that was, they're called on stage
  const out = result?.out ?? [];
  const calls = family && out.length > 0;
  const [staged, setStaged] = useState(false);
  useEffect(() => {
    if (!calls) return setStaged(false);
    const roll = window.setTimeout(() => sound && sfx.drumroll(1), still ? 0 : flips + 700);
    const up = window.setTimeout(() => {
      setStaged(true);
      haptic([10, 40, 14]);
      if (sound) sfx.showtime();
    }, PROMPTS_STAGE + (still ? 0 : flips));
    return () => (window.clearTimeout(roll), window.clearTimeout(up));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calls]);
  const ownPenalty = (room?.penalty ?? "").trim();
  const act: T | null = calls ? (result?.act ?? { zh: ownPenalty, en: ownPenalty }) : null;
  const onStage = staged && !!act && !!(act.zh || act.en);

  // (the next card can be dealt before the last face has turned)
  useEffect(() => {
    if (revealing) return;
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setTold(false);
  }, [revealing]);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const lastTap = useRef(Number.NEGATIVE_INFINITY);
  const deal = () => {
    const now = performance.now();
    if (now - lastTap.current < TAP_GAP) return;
    lastTap.current = now;
    if (v.phase === "reveal" && !v.next) g("next");
    else g("draw");
  };

  /* ---------- what it says ---------- */

  const sip = twist === "double" ? pen.line({ zh: "喝两口", en: "two sips" }, { zh: "罚两次", en: "the penalty twice" }) : line({ zh: "喝一口", en: "a sip" }, { zh: "受罚", en: "the penalty" }, { zh: "弯一根手指", en: "a finger down" });
  const drink = result?.drink ?? hits;
  const verdict = (): string => {
    if (!result) return "";
    if (result.out?.length) return zh ? `${names(result.out)} 的手指先弯完，${family ? "上台！" : "这局结束"}` : `${names(result.out)} ran out of fingers. ${family ? "On stage!" : "Game over"}`;
    if (result.yes) {
      const yes = result.yes;
      if (flip) return !drink.length ? (zh ? "全都做过，谁都不用喝" : "Every one of you has. Nobody pays") : zh ? `没做过的 ${drink.length <= 3 ? names(drink) : `${drink.length} 个人`}，${sip}` : `${drink.length <= 3 ? names(drink) : `${drink.length} of you`} never have: ${sip}`;
      if (!yes.length) return zh ? "全场清白" : "Clean sweep. Nobody has";
      if (all) return line({ zh: "全员沦陷，一起举杯", en: "Every one of you. Raise your glasses" }, { zh: "全员沦陷，一起受罚", en: "Every one of you. Everyone pays" }, { zh: "全员沦陷，一起弯一根", en: "Every one of you. A finger down each" });
      if (only) return zh ? `只有 ${nameOf(only)} 做过，讲讲吧` : `Only ${nameOf(only)} has. Story time`;
      return zh ? `${yes.length <= 3 ? names(yes) : `${yes.length} 个人`} 做过，${sip}` : `${yes.length <= 3 ? names(yes) : `${yes.length} of you`} have: ${sip}`;
    }
    const top = result.top;
    if (!top.length) return zh ? "没人投票" : "No votes";
    if (flip) return zh ? `最不可能的是 ${names(top)}，${sip}` : `Least likely: ${names(top)}. ${sip}`;
    return zh ? `就是 ${names(top)} 了，${sip}` : `It's ${names(top)}: ${sip}`;
  };
  const answering = players.length - (never && who ? 1 : 0);
  const ask = (): string => {
    if (v.phase === "draw" && v.aiLeft) return zh ? `AI 写好了 ${v.aiLeft} 张，${myDeal ? "抽一张" : `等 ${nameOf(v.reader)} 抽`}` : `The AI wrote ${v.aiLeft}. ${myDeal ? "Draw one" : `${nameOf(v.reader)} draws`}`;
    if (v.phase === "draw") return myDeal ? (zh ? "你来念，抽一张" : "You read. Draw a card") : zh ? `等 ${nameOf(v.reader)} 抽一张` : `Waiting for ${nameOf(v.reader)} to draw`;
    if (v.phase === "reveal") return told ? verdict() : zh ? "亮答案" : "And…";
    if (watching) return zh ? `${v.answered.length} / ${answering} 人答了` : `${v.answered.length} of ${answering} in`;
    if (aboutMe) return zh ? "这张说的是你，看看谁会承认" : "This one's about you. See who owns up";
    if (!never) return v.mine ? (zh ? `还差 ${players.length - v.answered.length} 个人，想改就再点` : `${players.length - v.answered.length} to go. Tap to change it`) : flip ? (zh ? "偷偷点一个最不可能的" : "In secret, tap the least likely") : zh ? "偷偷点一个人，不能点自己" : "In secret, tap someone. Not yourself";
    return v.mine === null ? (zh ? "偷偷选，最后一起亮" : "Answer in secret. All at once in the end") : zh ? `还差 ${answering - v.answered.length} 个人，想改就再点` : `${answering - v.answered.length} to go. Tap to change it`;
  };

  /* ---------- the setup, one line; the host changes it ---------- */

  const says = [
    never ? (zh ? "我从来没有" : "Never have I ever") : zh ? "谁最有可能" : "Most likely to",
    family ? (zh ? "全家版" : "Family") : packs.includes("spicy") ? (zh ? "带辣" : "Spicy included") : packs.length === MILD.length && (zh ? "不带辣" : "Nothing spicy"),
    packs.length < (family ? FAMILY_ALL : MILD).length && !packs.includes("spicy") && (zh ? `${packs.length} 类题` : `${packs.length} categor${packs.length > 1 ? "ies" : "y"}`),
    fingers > 0 && (zh ? `${family ? "" : "数 "}${fingers} 根手指` : `${fingers} fingers`),
  ]
    .filter(Boolean)
    .join(" · ");
  const top = (
    <div className="pdn-top">
      {isHost ? (
        <button type="button" className="game-setup" aria-haspopup="dialog" onClick={() => setSetupOpen(true)}>
          <SlidersHorizontal aria-hidden="true" />
          <span className="game-setup-says">{says}</span>
          <span className="game-setup-change">{zh ? "换" : "Change"}</span>
        </button>
      ) : (
        <p className="pdn-says">{says}</p>
      )}
      <button type="button" className="pd-undo" onClick={() => setRecapOpen(true)} aria-label={zh ? "这局小结" : "This game so far"}>
        <Trophy size={20} aria-hidden="true" />
      </button>
    </div>
  );

  const rules = (
    <p>
      {line(
        {
          zh: "我从来没有：每张卡大家在自己手机上偷偷选做过还是没做过，最后一张脸一张脸翻开，做过的喝；只有一个人做过，就请 TA 讲讲。谁最有可能：偷偷点一个人，票最多的喝，谁点了谁也会亮出来。三十秒没选完就直接亮。轮到谁念，谁抽下一张。加料卡会改喝法：双倍喝两口，反转是没做过的喝（谁最有可能就选最不可能的）。点铅笔可以自己写题，谁也看不到是谁写的。数手指：每人五根或十根，喝一次弯一根，谁先弯完谁喝一杯，这局结束。玩法和分类由主人在上面那一行里换，辣是大胆的成人题，选上才会出。",
          en: "Never Have I Ever: everyone secretly answers each card on their own phone; then the faces turn over one by one, and whoever has done it drinks. If only one person has, they tell the story. Most Likely To: secretly tap someone; the most votes drinks, and you see who picked whom. After thirty seconds the answers flip anyway. Whoever reads next deals the next card. Now and then a card has a twist: double is two sips; flipped means whoever hasn't drinks (or pick the least likely). Tap the pencil to write cards of your own; nobody sees who wrote them. Fingers: everyone starts with five or ten and folds one each time they drink. The first to run out finishes their drink and the game is over. The host changes the game and its categories in the line at the top; Spicy is the bold, adults-only one, dealt only when it's on.",
        },
        {
          zh: "我从来没有：每张卡大家在自己手机上偷偷选做过还是没做过，最后一张脸一张脸翻开，做过的受罚；只有一个人做过，就请 TA 讲讲。谁最有可能：偷偷点一个人，票最多的受罚，谁点了谁也会亮出来。三十秒没选完就直接亮。轮到谁念，谁抽下一张。加料卡会改罚法：双倍罚两次，反转是没做过的受罚（谁最有可能就选最不可能的）。点铅笔可以自己写题，谁也看不到是谁写的。数手指：每人五根或十根，罚一次弯一根，谁先弯完谁受大罚，这局结束。玩法和分类由主人在上面那一行里换，辣是大胆的成人题，选上才会出。",
          en: "Never Have I Ever: everyone secretly answers each card on their own phone; then the faces turn over one by one, and whoever has done it takes the penalty. If only one person has, they tell the story. Most Likely To: secretly tap someone; the most votes takes the penalty, and you see who picked whom. After thirty seconds the answers flip anyway. Whoever reads next deals the next card. Now and then a card has a twist: double is twice the penalty; flipped means whoever hasn't pays (or pick the least likely). Tap the pencil to write cards of your own; nobody sees who wrote them. Fingers: everyone starts with five or ten and folds one for each penalty. The first to run out takes the big one and the game is over. The host changes the game and its categories in the line at the top; Spicy is the bold, adults-only one, dealt only when it's on.",
        },
        {
          zh: "每人五根手指。我从来没有：每张卡大家在自己手机上偷偷选做过还是没做过，最后一张脸一张脸翻开，做过的弯一根手指；只有一个人做过，就请 TA 讲讲。谁最有可能：偷偷点一个人，票最多的弯一根，谁点了谁也会亮出来。三十秒没选完就直接亮。轮到谁念，谁抽下一张。谁的手指先弯完，谁上台演一个小节目，这局结束，再来一局。点铅笔可以自己写题，谁也看不到是谁写的。玩法、分类和手指的数目由主人在上面那一行里换。",
          en: "Everyone has five fingers. Never Have I Ever: everyone secretly answers each card on their own phone; then the faces turn over one by one, and whoever has done it folds a finger. If only one person has, they tell the story. Most Likely To: secretly tap someone; the most votes folds one, and you see who picked whom. After thirty seconds the answers flip anyway. Whoever reads next deals the next card. Whoever runs out of fingers first goes on stage with a little act, and the game is over. Play again! Tap the pencil to write cards of your own; nobody sees who wrote them. The host changes the game, its categories and how many fingers in the line at the top.",
        },
      )}
    </p>
  );

  const stamp = !told || !result ? null : result.yes && !result.yes.length ? (zh ? "清白！" : "Clean!") : !drink.length ? null : all && !flip ? (zh ? "全员沦陷" : "Everyone!") : drink.includes(me) ? (zh ? "有你！" : "You too!") : line({ zh: twist === "double" ? "两口！" : "喝！", en: twist === "double" ? "Two sips!" : "Drink!" }, { zh: "罚！", en: "Pay up!" }, { zh: "弯一根！", en: "One down!" });
  const voters = never
    ? undefined
    : Object.fromEntries(
        players.map((s) => [
          s.id,
          result?.votes
            ? Object.entries(result.votes)
                .filter(([, to]) => to === s.id)
                .flatMap(([from]) => people.filter((p) => p.id === from))
            : [],
        ]),
      );

  return (
    <NetFrame title={UI.gamePrompts} rules={rules} onLeave={onLeave} className="pdn-screen">
      <div className={`pd-table pdn${players.length > 6 ? " is-many" : ""}`}>
        {top}
        <PromptDeck>
          <AnimatePresence initial={false}>
            <motion.div
              key={onStage ? `stage:${act.zh}` : v.card ? fresh : `cover-${v.mode}`}
              className="pd-layer"
              initial={still ? { opacity: 0 } : { opacity: 0, y: 34, scale: 0.93, rotate: 2 }}
              animate={{ opacity: 1, y: 0, scale: 1, rotate: -0.6 }}
              exit={still ? { opacity: 0 } : { x: "-125%", y: 30, rotate: -13, transition: { duration: 0.42, ease: [0.3, 0, 0.6, 1] } }}
              transition={{ type: "spring", stiffness: 320, damping: 24 }}
            >
              {onStage ? (
                <ShowCard lang={lang} who={names(out)} act={act} />
              ) : v.card ? (
                <PromptCard mode={v.mode} card={v.card} lang={lang} name={who ? nameOf(who) : ""} from={v.ai ? "ai" : v.own ? "own" : "deck"} twist={twist}>
                  {stamp && (
                    <Stamp key={stamp} still={still}>
                      {stamp}
                    </Stamp>
                  )}
                </PromptCard>
              ) : (
                <CoverCard mode={v.mode} lang={lang} family={family} how={never ? (zh ? "偷偷选做过没做过，一张脸一张脸翻开" : "Answer in secret, then the faces turn over one by one") : zh ? "偷偷点一个人，看谁点了谁" : "Secretly tap someone, then see who picked whom"} />
              )}
            </motion.div>
          </AnimatePresence>
        </PromptDeck>

        <div className="pd-side">
          <div className="pd-ask">
            {v.phase === "answer" ? <TimerArc seconds={30} running endsAt={v.endsAt} offset={offset} size={44} /> : <span />}
            <p role="status" className={told ? "is-said" : undefined}>
              {ask()}
            </p>
            {/* the host has answered and doesn't want to wait for the rest */}
            {v.phase === "answer" && isHost && (watching || aboutMe || v.mine !== null) ? (
              <HostButton onClick={() => g("force")}>{zh ? "直接开" : "Now"}</HostButton>
            ) : v.ai && isHost ? (
              <button type="button" className="pd-undo pdn-pen" onClick={flag} aria-label={zh ? "这张不合适，换一张" : "Not this one: report it and move on"}>
                <Flag size={20} aria-hidden="true" />
              </button>
            ) : !watching && (
              <button type="button" className="pd-undo pdn-pen" onClick={() => setOwnOpen(true)} aria-label={zh ? "自己出题" : "Write your own card"}>
                <PenLine size={20} aria-hidden="true" />
                {slips.never + slips.likely > 0 && <b className="tabular">{slips.never + slips.likely}</b>}
              </button>
            )}
          </div>
          <PromptPeople
            key={v.mode}
            people={people}
            picked={result ? hits : !never && typeof v.mine === "string" ? [v.mine] : []}
            cups={result ? drink : []}
            named={who}
            star={result && only && !flip && !onStage ? only : null}
            lit={result && !onStage ? [...new Set([...hits, ...drink])] : null}
            stage={onStage ? out : undefined}
            family={family}
            drinks={{}}
            gain={0}
            fingers={fingers}
            lost={v.lost ?? {}}
            custom={pen.isCustom}
            calling={false}
            lang={lang}
            face={face}
            photo={(pid, size) => photoOf(seatOf(pid), size)}
            stand={(pid, mood) => {
              const s = seatOf(pid);
              return s && <Sitter seat={s} crown={pid === room?.host} mood={s.on ? mood : "sleep"} />;
            }}
            tight
            turned={revealing ? turned : undefined}
            me={me}
            answered={v.phase === "answer" ? v.answered : undefined}
            flipping={revealing}
            voters={voters}
            onTap={
              !never && v.phase === "answer" && !watching
                ? (pid) => {
                    if (pid === me) return;
                    if (sound) sfx.pluck(6, 0.8);
                    haptic(12);
                    g("vote", { target: pid });
                  }
                : undefined
            }
          />

          <div className="pdn-foot">
            {never && v.phase === "answer" && !watching && !aboutMe && (
              <div className="pdn-answers">
                <button type="button" className={`pdn-answer is-yes${v.mine === false ? " is-less" : ""}`} aria-pressed={v.mine === true} onClick={() => (haptic(14), sound && sfx.pluck(7, 0.8), g("ans", { yes: true }))}>
                  <img src={family ? prop("hand-4") : art("thumb", pen.isCustom ? "shock" : "cheers")} alt="" width={288} height={288} draggable={false} />
                  {zh ? "做过" : "I have"}
                </button>
                <button type="button" className={`pdn-answer is-no${v.mine === true ? " is-less" : ""}`} aria-pressed={v.mine === false} onClick={() => (haptic(14), sound && sfx.pluck(4, 0.8), g("ans", { yes: false }))}>
                  <img src={art("thumb", "prompts")} alt="" width={288} height={288} draggable={false} />
                  {zh ? "没做过" : "Never"}
                </button>
              </div>
            )}
            {/* on stage: they can draw another act, or the host can for them */}
            {onStage && result?.act && (isHost || out.includes(me)) && (
              <button type="button" className="btn btn-lg btn-block btn-ghost" onClick={() => g("act")}>
                <Dices size={20} aria-hidden="true" />
                {zh ? "换一个" : "Another"}
              </button>
            )}
            {v.phase !== "answer" &&
              (myDeal || isHost ? (
                <button type="button" className={`btn btn-lg btn-block ${myDeal || out.length ? "btn-primary" : "btn-ghost"}`} onClick={deal}>
                  {out.length ? (zh ? "再来一局" : "Play again") : v.phase === "draw" ? (zh ? "抽一张" : "Draw a card") : zh ? "下一张" : "Next card"}
                </button>
              ) : (
                <Waiting>{v.phase === "draw" ? (zh ? "马上开始" : "Almost there") : out.length ? (zh ? `等 ${nameOf(upNext)} 再来一局` : `${nameOf(upNext)} starts the next game`) : zh ? `下一张 ${nameOf(upNext)} 来念` : `${nameOf(upNext)} reads the next one`}</Waiting>
              ))}
          </div>
        </div>
      </div>

      <Sheet open={setupOpen && isHost} onClose={() => setSetupOpen(false)} lang={lang} title={zh ? "这局怎么玩" : "This game"} gel="var(--gel-mint)" footer={<Button tone="primary" size="lg" block onClick={() => setSetupOpen(false)}>{zh ? "好了" : "Done"}</Button>}>
        <div className="game-setup-body">
          <Choice<Mode>
            label={zh ? "玩法" : "Way to play"}
            value={v.mode}
            onPick={(m) => g("mode", { mode: m })}
            note={never ? line({ zh: "每人偷偷选，做过的喝", en: "Everyone answers in secret. Whoever has, drinks" }, { zh: "每人偷偷选，做过的受罚", en: "Everyone answers in secret. Whoever has takes the penalty" }, { zh: "每人偷偷选，做过的弯一根手指", en: "Everyone answers in secret. Whoever has folds a finger" }) : line({ zh: "每人偷偷点一个，票最多的喝", en: "Everyone secretly picks someone. The most votes drinks" }, { zh: "每人偷偷点一个，票最多的受罚", en: "Everyone secretly picks someone. The most votes takes the penalty" }, { zh: "每人偷偷点一个，票最多的弯一根", en: "Everyone secretly picks someone. The most votes folds a finger" })}
            options={[
              { value: "never", label: zh ? "我从来没有" : "Never have I ever" },
              { value: "likely", label: zh ? "谁最有可能" : "Most likely to" },
            ]}
          />
          <section className="set-item">
            <h3 className="set-label">{zh ? "抽哪些题" : "Which cards"}</h3>
            <CatTiles packs={packs} onToggle={(c) => g("packs", { packs: toggled(packs, c) })} own={slips.never + slips.likely} onWrite={() => setOwnOpen(true)} />
            {packs.includes("spicy") && <p className="set-note">{zh ? "辣是大胆的成人题" : "Spicy cards are bold, for adults only"}</p>}
            {family && <p className="set-note">{zh ? "全家版：不喝酒，也没有大人的题" : "The family edition: no drinks, nothing for adults only"}</p>}
          </section>
          {ai.status?.on && (
            <div className="set-list">
              <More
                icon={<img className="pd-more-toy" src={art("thumb", "oracle")} alt="" width={288} height={288} draggable={false} />}
                label={zh ? "AI 出题" : "AI cards"}
                note={<PromptAiNote lang={lang} left={ai.status.left} />}
                count={v.aiLeft ?? 0}
                onOpen={() => {
                  ai.clear();
                  ai.refresh();
                  setAiOpen(true);
                }}
              />
            </div>
          )}
          <Choice
            label={family ? (zh ? "每人几根手指" : "Fingers each") : zh ? "数手指" : "Fingers"}
            value={fingers}
            onPick={(f) => g("fingers", { n: f })}
            note={v.phase === "answer" ? (zh ? "这张答完才能改" : "You can change this once the card is answered") : line({ zh: "喝一次弯一根，谁先弯完谁喝一杯，这局结束", en: "Fold one each time you drink. The first to run out finishes their drink and the game is over" }, { zh: "罚一次弯一根，谁先弯完谁受大罚，这局结束", en: "Fold one for each penalty. The first to run out takes the big one and the game is over" }, { zh: "谁先弯完，谁上台演一个小节目", en: "The first to run out goes on stage with a little act" })}
            options={(family ? familyFingers : FINGERS).map((f) => ({ value: f, label: f === 0 ? (zh ? "不数" : "Off") : zh ? `${f} 根` : f, off: v.phase === "answer" }))}
          />
          {!family && <Toggle label={zh ? "加料卡" : "Twists"} note={fingers ? (zh ? "数手指的时候不出" : "Not while counting fingers") : zh ? "偶尔来一张双倍或者反转" : "Now and then a card comes doubled or flipped"} on={v.twists !== false && !fingers} disabled={!!fingers} onChange={(on) => g("twists", { on })} />}
        </div>
      </Sheet>
      <PromptOwn
        open={ownOpen}
        onClose={() => setOwnOpen(false)}
        lang={lang}
        sound={sound}
        mode={v.mode}
        pile={{ waiting: slips.never + slips.likely, mine: slips.mine }}
        onAdd={(mode, text) => g("add", { mode, text })}
        onClear={isHost ? () => g("clearOwn") : undefined}
      />
      <PromptAi open={aiOpen && isHost} onClose={() => setAiOpen(false)} lang={lang} family={family} left={ai.status?.left ?? null} off={ai.off} busy={ai.busy} onDeal={askAi} onOwn={() => (setAiOpen(false), setOwnOpen(true))} />
      <Sheet open={recapOpen} onClose={() => setRecapOpen(false)} lang={lang} title={zh ? "这局小结" : "This game so far"}>
        <PromptsRecap lang={lang} people={people} tally={v.tally ?? {}} />
      </Sheet>
      <canvas ref={burst} className="pd-confetti" aria-hidden="true" />
    </NetFrame>
  );
}
