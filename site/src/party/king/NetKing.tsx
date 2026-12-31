import { ArrowRight, Drum, Flag, GlassWater, Music, Palette, ScanEye, ThumbsDown, Zap } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Heat } from "../../data/king";
import { danceById } from "../../data/kingDance";
import { seatArt, warm } from "../../games/rogueArt";
import { UI } from "../../i18n";
import { reduced } from "../../lib/anim";
import { durationOf } from "../../lib/duration";
import { Tick } from "../../lib/tick";
import { HostButton, HostRow, joinNames, useYourTurn } from "../../online/games/common";
import { NetFrame } from "../../online/NetFrame";
import { usePlayers, useWatching } from "../../online/players";
import { useRoom } from "../../online/RoomContext";
import { crew } from "../../shared/kingPlay";
import type { DrawView, KingView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { Choose } from "./Choose";
import { useBehind, useHeld } from "./behind";
import { Court, type CourtRef, type Cue, type Mark } from "./Court";
import { castOf, DanceAct, NO_STAGE } from "./DanceAct";
import { DanceAgain, DanceMark } from "./DanceSheet";
import { Edict, OrderClock, OrderWords, plainWords, type Named } from "./Edict";
import { HoldButton } from "./HoldButton";
import { useKeep } from "./Keep";
import { Peek } from "./Peek";
import { Rules } from "./Rules";
import { Say } from "./Say";
import { FateMark, FateWords, useTold } from "./Fate";
import { bodyOf } from "./colors";
import { meet, metBefore } from "./met";
import { OWN } from "./sound";
import { Curtain } from "./play/Curtain";
import { Lent, useLentScreen } from "./play/Lent";
import { outcome } from "./play/outcome";
import { castLine, Played, PlayMark } from "./play/Played";
import { useInk } from "./play/useInk";
import { useSwap } from "./play/useSwap";
import { useKingShow } from "./useKingShow";
import { useTheirDance } from "./useTheirDance";
import { useWakeLock } from "../sensors";
import "./king.css";

/** 国王游戏 online: everyone pulls on their own phone, and all the phones and the TV play one show (the TV first, where there is one: behind.ts). */
export function NetKing({ v: latest, onLeave }: { v: KingView; onLeave: () => void }) {
  const { me, g, nameOf, now, isHost } = useRoom();
  const { ui, lang, sound, family } = useStore();
  const pen = usePenaltyText();
  const zh = lang === "zh";
  useWakeLock(true);
  const watching = useWatching();
  const behind = useBehind();
  const v = useHeld(latest, me, behind);
  const s = useKingShow(v, me, behind);
  const inRound = v.inRound.includes(me);
  const amKing = v.king === me;
  const ready = v.ready.includes(me);
  const calm = reduced();
  const court = useRef<CourtRef>(null);
  const [dock, setDock] = useState<HTMLDivElement | null>(null);
  const inDock = (buttons: ReactNode) => (dock ? createPortal(buttons, dock) : null);

  /* ——— my slip ——— */
  const mark: Mark | null = v.myToken === "K" ? "king" : v.myToken;
  const [out, setOut] = useState(false);
  const [up, setUp] = useState(false);
  const [seen, setSeen] = useState(false);
  const [peek, setPeek] = useState(false);
  const passing = useRef(false);
  const hand = `${v.deal ?? v.round}`;
  useEffect(() => {
    setOut(false);
    setUp(false);
    setSeen(false);
    setPeek(false);
    passing.current = false;
  }, [hand]);
  useEffect(() => {
    if (!up || mark === null) return;
    const id = window.setTimeout(() => setSeen(true), 420);
    return () => window.clearTimeout(id);
  }, [up, mark]);
  const pass = () => {
    if (passing.current) return;
    passing.current = true;
    const done = () => g("ready");
    if (out) court.current?.handOver(me, done);
    else done();
  };
  const pulling = s.beat === "deal" && inRound && !ready;
  // (the king has an edict to write: the reactions make room)
  const choosing = s.beat === "order" && amKing && !!v.offer?.length;

  /* ——— orders this phone has heard on other nights come after the ones nobody here knows (met.ts) ——— */
  const handedIn = useRef(false);
  useEffect(() => {
    if (handedIn.current || watching) return;
    handedIn.current = true;
    // (and what this phone reads: a race for songs is over ones its racers know)
    g("met", { ids: metBefore(), zh });
  }, [g, watching, zh]);
  const heard = v.phase === "command" ? v.cmd?.id : undefined;
  useEffect(() => {
    if (heard) meet(heard);
  }, [heard]);

  /* ——— a family table keeps it mild ——— */
  useEffect(() => {
    if (family && amKing && (v.heat ?? 1) > 1 && v.phase === "crown") g("heat", { n: 1 });
  }, [family, amKing, v.heat, v.phase, g]);

  const [judging, setJudging] = useState(false);
  useEffect(() => setJudging(false), [s.beat, v.refused.length]);
  const mineCalled = s.called.some((c) => c.id === me);
  const settled = v.refused.includes(me);
  useYourTurn((s.beat === "order" && amKing) || (s.found && mineCalled && !amKing));
  // (whoever may have to pay, fetched ahead: on the penalty's stamp they're drinking, in their own colour)
  useEffect(() => {
    if (s.found) for (const id of [v.king, ...s.called.map((c) => c.id)]) warm(seatArt(bodyOf(s.colorOf(id)), pen.isCustom ? "wow" : "drink"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.found]);

  /* ——— an order that's a dance: on the big screen, or (none here) on this phone if it's the king's ——— */
  const dance = danceById(v.cmd?.dance);
  const all = !!v.cmd?.all;
  const theirs = useTheirDance(v, (d) => !d.tv && d.by === me);
  const d = v.dance ?? null;
  /** the stage's phone, when it's somebody else's */
  const stageOf = theirs.on && !d!.tv && d!.by !== me ? d!.by : null;
  const goDance = () => g("dance", { go: true, tv: behind > 0, quick: theirs.taught });

  /* ——— or a turn of 你画我猜 or 猜歌名: that game's own screen, on every phone, and then the court again (play/) ——— */
  const play = v.cmd?.play;
  const p = latest.play ?? null;
  const seats = usePlayers();
  /** the game that's borrowed, or has just been (a round that's gone takes its order with it, and the curtain's still shutting) */
  const [lent, setLent] = useState(play?.game);
  if (play && play.game !== lent) setLent(play.game);
  const swap = useSwap(!!p?.v, useLentScreen(lent));
  /** enough of them are still up for it */
  const canPlay = !!play && !!crew(play, s.called.map((c) => c.id).filter((id) => !v.refused.includes(id)), seats.map((x) => x.id), all ? "all" : v.cmd!.nums.length);
  const goPlay = () => g("play", { go: true });
  /** it's been on (while the curtain shuts on the court, the court stays as it is) */
  const played = !!p && (swap.away || !!p.over);
  /** how it came out (said once the court's in sight again) */
  const over = play && swap.back ? (p?.over ?? null) : null;
  const ink = useInk(p?.over?.word ? p.at : null);

  const people: Named[] = s.called.map((c) => ({ n: c.n, name: c.id === me ? ui("you") : nameOf(c.id), color: s.colorOf(c.id) }));
  const words = v.cmd?.raw ?? v.cmd?.text ?? null;
  /** who goes in which blank (someone called who has left since leaves theirs to the number) */
  const inBlanks = (who: Named[]) => (v.cmd?.raw ? v.cmd.nums.map((n) => who.find((p) => p.n === n)) : []);
  const [camera, keepsake] = useKeep(court);
  const seconds = v.cmd ? durationOf(v.cmd.text) : null;
  const fate = v.cmd?.fate;
  const [told, tell] = useTold(`${v.at}`, fate, s.found, now() - (v.at ?? 0) > 20_000);
  const spoken = fate && !told ? fate.tease : words;
  const still = [...new Set(s.called.map((c) => c.id))].filter((id) => !v.refused.includes(id));
  const Name = ({ id }: { id: string | null | undefined }) => <b style={{ color: s.colorOf(id) }}>{id === me ? ui("you") : nameOf(id)}</b>;

  /** (these begin a line) */
  const Names = (ids: readonly string[]) => ids.map((id, i) => <span key={id}>{i > 0 && (zh ? "、" : " & ")}{id === me && !zh && !i ? <b style={{ color: s.colorOf(id) }}>You</b> : <Name id={id} />}</span>);
  const ended = over && play ? outcome({ play, over, called: s.called.map((c) => c.id), king: v.king, all, lang, custom: pen.isCustom, name: Names, me }) : null;
  // (once a game has settled it, only whoever the order now has something for is still on the hook)
  const left = ended ? still.filter((id) => ended.owes.includes(id)) : still;

  const onWhich = behind ? (zh ? "在大屏幕上跳" : "It plays on the big screen") : zh ? "手机立起来，让大家都看得见" : "Prop your phone up where everyone can see";

  const playHint = !amKing ? (zh ? "国王一喊开始，大家的手机一起切过去" : "When the king says go, every phone switches over") : play?.game === "tune" ? (zh ? "你一喊开抢，大家的手机一起切过去" : "Say go and every phone switches over") : zh ? "你一喊开画，大家的手机一起切过去" : "Say go and every phone switches over";

  /* ——— what's said at the top ——— */
  let say: ReactNode;
  let hint: ReactNode = null;
  let sayKey: string = s.beat;
  let big = false;
  if (s.beat === "deal") {
    const waiting = v.inRound.filter((id) => !v.ready.includes(id));
    if (!inRound) {
      sayKey = "out";
      say = zh ? "发签中" : "Sticks going round";
      hint = watching ? null : zh ? "这一轮你还没入座，下一轮带上你" : "You sat down after this round was dealt. Next round.";
    } else if (ready) {
      sayKey = "ready";
      say = zh ? "记住你的签" : "Keep it to yourself";
      hint = waiting.length ? (zh ? `还差 ${joinNames(waiting.map(nameOf), "zh")}` : `Waiting for ${joinNames(waiting.map(nameOf), "en")}`) : null;
    } else if (out) {
      sayKey = `out-${up}`;
      say = up ? (zh ? "记住它" : "Remember it") : zh ? "别让人看见" : "Show nobody";
      hint = up ? (zh ? "松手就藏起来" : "Let go to hide it") : zh ? "按住签可以再看" : "Hold the stick to look again";
    } else if (v.pulled) {
      sayKey = "again";
      say = zh ? "看看你的签" : "Look at your stick";
      hint = zh ? "只有你能看" : "Your eyes only";
    } else {
      sayKey = "pull";
      say = zh ? "拔一支签" : "Pull a stick";
      hint = zh ? "捏住一支往上拔，只有你能看" : "Pinch one and pull up. Your eyes only.";
    }
  } else if (s.beat === "drum" || (s.beat === "crown" && !s.landed)) {
    sayKey = "drum";
    say = zh ? "谁是国王？" : "Who's the king?";
    hint = behind ? (zh ? "边敲边看大屏" : "Drum, eyes on the big screen") : zh ? "大家一起敲屏幕" : "Everyone, drum on the screen";
  } else if (s.beat === "crown") {
    sayKey = "king";
    big = true;
    const again = v.last === v.king;
    say = amKing ? (zh ? (again ? "你连任国王！" : "你是国王！") : again ? "You're king again!" : "You're king!") : zh ? <><Name id={v.king} />{again ? " 连任国王！" : " 是国王！"}</> : <><Name id={v.king} />{again ? " is king again!" : " is king!"}</>;
  } else if (s.beat === "order") {
    if (amKing) {
      say = zh ? "陛下，下旨吧" : "Your Majesty?";
      hint = zh ? "挑一道，点号，盖章" : "Pick one, call numbers, seal it";
    } else {
      say = zh ? <><Name id={v.king} /> 在拟旨</> : <><Name id={v.king} /> is thinking</>;
      hint = typeof v.myToken === "number" ? (zh ? "只点号码，不点名字。你藏好了吗？" : "Numbers only, no names. Is yours safe?") : null;
    }
  } else if (s.beat === "toss") {
    const r = v.revolt!;
    if (s.landed) {
      sayKey = "won";
      big = true;
      say = r.wins ? (zh ? "造反成功！" : "Overthrown!") : zh ? "造反失败！" : "The revolt failed!";
    } else {
      say = zh ? <><Name id={r.who} /> 造反！</> : r.who === me ? "You revolt!" : <><Name id={r.who} /> revolts!</>;
      hint = zh ? "皇冠落在谁头上，谁就赢" : "Whoever the crown lands on wins";
    }
  } else if (s.found && theirs.on) {
    sayKey = "dancing";
    const me = mineCalled && !settled;
    if (!stageOf && !d!.tv) say = zh ? "开跳！" : "Dance!";
    else if (stageOf) say = zh ? <>看 <Name id={stageOf} /> 的手机{me ? "，跟着跳！" : "！"}</> : me ? <>Watch <Name id={stageOf} />'s phone and dance!</> : <>Look at <Name id={stageOf} />'s phone!</>;
    else say = me ? (zh ? "看大屏幕，跟着跳！" : "Follow the big screen!") : zh ? "快看大屏幕！" : "Eyes on the big screen!";
    hint = d!.say === "dance" ? null : zh ? "老师先教两个动作" : "First, two moves from the coach";
  } else if (s.found && theirs.done && left.length) {
    sayKey = "danced";
    say = theirs.lost ? NO_STAGE.say[lang] : zh ? "跳得怎么样？" : "How was that?";
    hint = theirs.lost ? NO_STAGE.hint[lang] : amKing ? (zh ? "算不算数，你说了算" : "You say if it counts") : zh ? "算不算数，国王说了算" : "The king says if it counts";
  } else if (s.found && ended) {
    sayKey = `played-${p!.at}`;
    big = true;
    say = ended.say;
    hint = ended.hint;
  } else if (all && play) {
    sayKey = s.found ? "found" : "hunt";
    big = true;
    say = s.found ? (zh ? "人人有份！" : "Everyone's in!") : zh ? "全体竖起耳朵！" : "Everyone, ears up!";
    if (s.found && amKing && !played && canPlay) hint = zh ? "你一喊开抢，大家的手机一起切过去" : "Say go and every phone switches over";
  } else if (all) {
    sayKey = s.found ? "found" : "hunt";
    big = true;
    say = !s.found ? (zh ? "全体起立！" : "Everyone up!") : amKing ? (zh ? "陛下，带大家跳！" : "Lead them, Your Majesty!") : zh ? "跟着国王跳！" : "Follow the king!";
    if (s.found && amKing && !d && left.length) hint = onWhich;
  } else if (!s.found) {
    sayKey = "hunt";
    const nums = v.cmd?.nums ?? [];
    say = zh ? `谁是 ${nums.join("、")} 号？` : nums.length > 1 ? `Who are ${nums.join(" and ")}?` : `Who's No. ${nums[0]}?`;
  } else if (mineCalled && settled) {
    sayKey = "off";
    say = v.revolt?.who === me && v.revolt.wins ? (zh ? "造反成功，不用做" : "You won. You're off the hook") : zh ? "认了，不用做" : "Paid. You're off the hook";
  } else if (mineCalled) {
    sayKey = "me";
    big = true;
    say = amKing ? (zh ? "点到了你自己！" : "You called yourself!") : zh ? "是你！" : "It's you!";
    if (dance && amKing && !d) hint = onWhich;
    if (play && !played && canPlay) hint = playHint;
  } else {
    sayKey = "found";
    const ids = [...new Set(s.called.map((c) => c.id))];
    say = ids.length === 1 && ids[0] === v.king ? (zh ? "国王点到了自己！" : "The king's own number!") : <>{ids.map((id, i) => <span key={id}>{i > 0 && (zh ? "、" : " & ")}<Name id={id} /></span>)}{zh ? "，接旨！" : ", you're up!"}</>;
    if (dance && amKing && !d && left.length) hint = onWhich;
    if (play && !played && amKing && canPlay) hint = playHint;
  }

  const order = useMemo(() => (words && v.cmd ? { words, nums: v.cmd.nums, who: s.found ? inBlanks(people) : [] } : null), [v.at, s.found, lang, words?.zh, s.called.length]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ——— at the foot of the edict: a clock, or once more ——— */
  const clock = seconds !== null && told ? <OrderClock key={`${v.at}`} seconds={seconds} lang={lang} /> : undefined;
  const foot = dance ? (
    amKing && told && !!d && !theirs.on && left.length > 0 && <DanceAgain lang={lang} onClick={goDance} />
  ) : !play ? (
    clock
  ) : ended ? (
    <Played lang={lang} word={over!.word} ink={ink} off={over!.off} onAgain={amKing && canPlay ? goPlay : undefined}>
      {left.length > 0 && clock}
    </Played>
  ) : undefined;

  const look = typeof v.myToken === "number" || v.myToken === "K";
  const peeking = (label: string, primary = false) => (
    <HoldButton key="mine" primary={primary} onHold={setPeek}>
      <ScanEye size={20} aria-hidden="true" />
      {label}
    </HoldButton>
  );

  return (
    <>
    <NetFrame title={UI.gameKing} rules={<Rules custom={pen.isCustom} zh={zh} />} onLeave={onLeave} className={`is-king${swap.away ? " is-away" : ""}`} dock={!choosing}>
      <div className={`kg is-net is-${s.beat === "call" && judging ? "judge" : s.beat}`}>
        <div className="kg-says" aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={sayKey} initial={calm ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={calm ? { opacity: 0 } : { opacity: 0, y: -12 }} transition={{ type: "spring", duration: 0.42, bounce: big ? 0.42 : 0.12 }}>
              <Say className={`kg-say${big ? " is-big" : ""}`}>{say}</Say>
              {hint && <p className={dance || play ? "kg-hint is-dance" : "kg-hint"}>{hint}</p>}
            </motion.div>
          </AnimatePresence>
          {s.beat === "deal" && (
            <p className="kg-count" role="img" aria-label={zh ? `${v.ready.length} 个人看完了，共 ${v.count} 个` : `${v.ready.length} of ${v.count} have looked`}>
              {v.inRound.map((id) => (
                <i key={id} className={v.ready.includes(id) ? "is-done" : v.pulledIds.includes(id) ? "is-now" : ""} style={{ "--who": s.colorOf(id) } as CSSProperties} />
              ))}
            </p>
          )}
          {/* (in the picture everyone goes by their name, whoever's phone it is) */}
          {camera(s.beat === "call" && told && words && v.king ? { words, from: v.cmd!.from, people: inBlanks(people.map((p, i) => ({ ...p, name: nameOf(s.called[i].id) }))), king: { id: v.king, name: nameOf(v.king) }, guests: s.guests, called: s.called, all, glad: ended && !over!.off ? ended.glad : undefined, drawing: over?.word && ink?.length ? { ink, word: over.word } : undefined } : null)}
        </div>

        <Court
          ref={court}
          guests={s.guests}
          show={ended && s.show.at === "call" && !over!.off ? { ...s.show, won: ended.glad } : s.show}
          away={swap.away}
          open={pulling && !v.pulled && !out}
          mark={mark}
          drums={s.beat === "drum" || s.beat === "crown"}
          sound={sound}
          asleep={theirs.open}
          hush={behind ? (c: Cue) => !OWN.has(c) && !(c === "seal" && amKing) : undefined}
          onOut={(slot) => {
            setOut(true);
            g("pull", { slot });
          }}
          onFace={setUp}
          onDone={s.onDone}
          onCue={s.onCue}
          label={zh ? "国王的大殿" : "The king's court"}
        />

        {choosing && v.offer && (
          <Choose
            offer={v.offer}
            count={v.count}
            heat={(v.heat ?? 2) as Heat}
            lang={lang}
            hotter={!family}
            onHeat={(n) => g("heat", { n })}
            onMore={() => g("reroll")}
            onGive={(o) => g("issue", o)}
            dock={inDock}
          />
        )}
        {s.beat === "call" && words && !judging && (
          <Edict lang={lang} sealed slam={!s.found} still={amKing && !s.found} say={plainWords(spoken!, lang, v.cmd!.nums, s.found ? inBlanks(people) : [])} foot={foot} from={v.cmd!.from} over={fate ? <FateMark lang={lang} /> : dance ? <DanceMark lang={lang} /> : play && <PlayMark game={play.game} lang={lang} />} size={fate && plainWords(words, lang, v.cmd!.nums)}>
            {fate ? <FateWords fate={fate} words={words} lang={lang} nums={v.cmd!.nums} who={s.found ? inBlanks(people) : []} found={s.found} told={told} quiet={!sound || behind > 0} onTold={tell} /> : <OrderWords text={words} lang={lang} nums={v.cmd!.nums} who={s.found ? inBlanks(people) : []} />}
          </Edict>
        )}
        {s.beat === "call" && judging && (
          <motion.div className="kg-panel" initial={calm ? { opacity: 0 } : { opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", duration: 0.45, bounce: 0.12 }}>
            <ul className="kg-judge">
              {left.map((id) => (
                <li key={id}>
                  <Name id={id} />
                  <button type="button" className="btn btn-quiet" onClick={() => g("refuse", { target: id })}>
                    <GlassWater size={18} aria-hidden="true" />
                    {pen.isCustom ? (zh ? "让他受罚" : "Penalty") : zh ? "让他喝" : "Drink"}
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        )}

        <div className="kg-dock" ref={setDock} />
        {pulling &&
          inDock(
            !v.pulled && !out ? (
              <button key="pull" type="button" className="btn btn-quiet btn-lg" onClick={() => court.current?.pull()}>
                {zh ? "帮我拔一支" : "Pull one for me"}
              </button>
            ) : (
              <>
                <HoldButton key="look" primary={!seen} label={seen ? (zh ? "按住再看一眼" : "Hold to look again") : zh ? "按住看签" : "Hold to look"} onHold={(on) => (out ? court.current?.peek(on) : (setPeek(on), on && setSeen(true)))}>
                  <ScanEye size={20} aria-hidden="true" />
                  {seen ? (zh ? "再看" : "Look") : zh ? "按住看签" : "Hold to look"}
                </HoldButton>
                {seen && (
                  <button key="pass" type="button" className="btn btn-primary btn-lg kg-wide" onClick={pass}>
                    {zh ? "记住了" : "Got it"}
                    <ArrowRight size={20} aria-hidden="true" />
                    <Tick />
                  </button>
                )}
              </>
            ),
          )}
        {s.beat === "deal" && ready && inDock(peeking(zh ? "按住再看一眼" : "Hold to look again"))}
        {s.beat === "drum" &&
          inDock(
            <button key="drum" type="button" className="btn btn-primary btn-lg kg-drumbtn" onPointerDown={(e) => { e.preventDefault(); court.current?.drum(); }} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !e.repeat && court.current?.drum()}>
              <Drum size={22} aria-hidden="true" />
              {zh ? "敲！" : "Drum!"}
              <Tick />
            </button>,
          )}
        {s.beat === "order" && amKing && !choosing && inDock(<button type="button" className="btn btn-primary btn-lg" onClick={() => g("command")}>{zh ? "下旨" : "Give an order"}</button>)}
        {s.beat === "order" && !amKing && inRound && look && inDock(peeking(zh ? "按住看我的签" : "Hold to see my stick"))}
        {s.beat === "call" &&
          told &&
          (judging
            ? inDock(
                <button key="back" type="button" className="btn btn-quiet btn-lg" onClick={() => setJudging(false)}>
                  {zh ? "返回" : "Back"}
                </button>,
              )
            : theirs.on
              ? amKing &&
                inDock(
                  // (the big screen has it, and this is its remote)
                  <>
                    <button key="stop" type="button" className="btn btn-quiet btn-lg" onClick={() => g("dance", { off: true })}>
                      {zh ? "不跳了" : "Stop"}
                    </button>
                    {d!.say === "learn" && !d!.skip && (
                      <button key="skip" type="button" className="btn btn-primary btn-lg kg-wide" onClick={() => g("dance", { skip: true })}>
                        {zh ? "会了，直接跳" : "Got it. Music!"}
                        <Tick />
                      </button>
                    )}
                  </>,
                )
            : amKing
              ? inDock(
                  <>
                    {left.length > 0 && (
                      <button key="no" type="button" className="btn btn-quiet btn-lg" onClick={() => setJudging(true)}>
                        <ThumbsDown size={19} aria-hidden="true" />
                        {zh ? "有人不做" : "Refused"}
                      </button>
                    )}
                    {dance && !d && left.length > 0 ? (
                      <button key="go" type="button" className="btn btn-primary btn-lg kg-wide" onClick={goDance}>
                        <Music size={21} aria-hidden="true" />
                        {zh ? "开跳！" : "Dance!"}
                        <Tick />
                      </button>
                    ) : play && !played && canPlay ? (
                      <button key="go" type="button" className="btn btn-primary btn-lg kg-wide" onClick={goPlay}>
                        {play.game === "draw" ? <Palette size={21} aria-hidden="true" /> : <Zap size={21} aria-hidden="true" />}
                        {play.game === "draw" ? (zh ? "开画！" : "Draw!") : zh ? "开抢！" : "Go!"}
                        <Tick />
                      </button>
                    ) : (
                      <button key="yes" type="button" className="btn btn-primary btn-lg kg-wide" onClick={() => g("next")}>
                        {left.length ? (zh ? "做到了，下一轮" : "Done. Next round") : zh ? "下一轮" : "Next round"}
                      </button>
                    )}
                  </>,
                )
              : mineCalled && !settled && !theirs.done && (!played || left.includes(me))
                ? inDock(
                    <>
                      <button key="pay" type="button" className="btn btn-quiet btn-lg" onClick={() => g("refuse")}>
                        <GlassWater size={19} aria-hidden="true" />
                        {zh ? "不做，认罚" : "Pay up"}
                      </button>
                      <button key="revolt" type="button" className="btn btn-lg kg-revolt" onClick={() => g("revolt")}>
                        <Flag size={19} aria-hidden="true" />
                        {zh ? "不做，造反！" : "Revolt!"}
                      </button>
                    </>,
                  )
                : look && inRound && inDock(peeking(zh ? "按住看我的签" : "Hold to see my stick")))}
      </div>
      <Peek mark={mark} open={peek} lang={lang} />
      {keepsake}
      {dance && s.beat === "call" && (theirs.up || (amKing && !behind && s.found && !d && left.length > 0)) && (
        <DanceAct
          key={`${v.at}:${theirs.take}`}
          dance={dance.id}
          who={castOf(s.called, { all, king: v.king, guests: s.guests, name: nameOf, out: v.refused })}
          lang={lang}
          // (a phone kept quiet for the game still plays what they dance to: the king has just asked for it)
          sound
          by={zh ? `国王 ${nameOf(v.king)} 有旨` : `By order of King ${nameOf(v.king)}`}
          open={theirs.open}
          quick={theirs.quick}
          onStep={theirs.onStep}
          onClose={theirs.onClose}
        />
      )}

      {/* (a king with the order in hand has enough to press) */}
      {!(s.beat === "order" && amKing) && (
      <HostRow>
        {v.phase === "deal" && <HostButton onClick={() => g("force")}>{ui("goNow")}</HostButton>}
        {s.beat === "order" && !amKing && <HostButton onClick={() => g("command")}>{zh ? "替国王下一道" : "Order for the king"}</HostButton>}
        {s.beat === "call" && !amKing && <HostButton onClick={() => g("next")}>{zh ? "下一轮" : "Next round"}</HostButton>}
        {(s.beat === "order" || (s.beat === "deal" && v.pulledIds.length > 0)) && <HostButton onClick={() => g("redeal")}>{zh ? "重新发签" : "Deal again"}</HostButton>}
      </HostRow>
      )}
    </NetFrame>
    {swap.away && <Lent play={p} runs={amKing || isHost} order={order} onLeave={onLeave} />}
    {lent && <Curtain at={swap.cloth} game={lent} going={swap.going} lang={lang} who={p && castLine({ game: lent, who: p.who, lead: (p.v as DrawView | null)?.drawer, only: play?.only, all, lang, me, name: (id) => (id !== me ? nameOf(id) : zh ? "你" : "You") })} />}
    </>
  );
}
