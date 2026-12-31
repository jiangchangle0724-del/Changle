/**
 * 一本正经 · In All Seriousness online: every phone its own. The rooms server runs the one-phone game's
 * engine (src/shared/engine/games/straightface.ts); this screen renders this phone's own part (`v.me`)
 * and what the whole table may see (`v.table`), and sends what this player does. Everyone has their own
 * dictionary in their hand all round: hold the button by the thumb and it opens. Somebody at the table who
 * isn't in this game gets no part, watches the table's view, and backs whom they believe.
 */
import { BookOpen, Gavel, SlidersHorizontal } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PlayerPicker } from "../../components/PlayerPicker";
import { defaultPacks, type Pack } from "../../data/straightfacePacks";
import { GameToy } from "../../games/GameToy";
import { GAME_BY_ID } from "../../games/registry";
import { haptic, sfx } from "../../lib/sfx";
import { afterTap, Tick } from "../../lib/tick";
import { NetFrame } from "../../online/NetFrame";
import { useCue, useRoom } from "../../online/RoomContext";
import { bringIntoView } from "../../online/useActionsInView";
import { usePlayers } from "../../online/players";
import { HostButton, HostRow, joinNames, useYourTurn, Waiting } from "../../online/games/common";
import { isOwn, MAX_PLAYERS, MIN_PLAYERS } from "../../shared/straightface/engine";
import { GAVEL_MS, runningTime } from "../../shared/straightface/show";
import type { StraightFaceView } from "../../shared/straightface/types";
import { usePenaltyText, useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { warmPacks } from "./art";
import { PeekBook, usePeek } from "./Dictionary";
import { WordLine } from "./Entry";
import { cardStats, markSeen, seenCards, sendRound } from "./feedback";
import { Night, type NightData, type NightRow } from "./Night";
import { OwnForm } from "./own";
import { aboutMinutes, InSeason, levelName, LevelChoice, Options, useConfetti, usualRounds, type Choices } from "./parts";
import { PartPage } from "./PartPage";
import { Decide, Fan, Moment, Result, Talk, WordUp, type Word } from "./Round";
import { useRoomSize } from "./room";
import { Said, useSay } from "./say";
import { useSeatPeople } from "./seatWho";
import { NightPicture, warmPicture } from "./share";
import { useCalmSheet } from "./sheet";
import { BookShow, type Standing } from "./Show";
import { cue } from "./sounds";
import { GavelDown, OverAll, Speakers } from "./Stage";
import { S } from "./text";
import { tonight } from "./tonight";
import { CAST, warmThings, warmVerdict } from "./things";
import { useFromTheTop } from "./fromTheTop";
import type { Who } from "./who";
import "../../games/GameShell.css";
import "../../styles/party.css";
import "./straightface.css";
import "./short.css";

/** The reveal on this phone: the gavel and the books, then (once nobody's drink is on the screen) what it all meant. */
type Stage = "gavel" | "show" | "result";

export default function NetStraightFace({ v, onLeave }: { v: StraightFaceView; onLeave: () => void }) {
  const { room, me, isHost, g, nameOf, offset, now, pens } = useRoom();
  const size = useRoomSize("net");
  const { lang } = useStore();
  const say = useSay();
  const pen = usePenaltyText();
  const seated = usePlayers();
  const seats = room?.seats;
  const who = useSeatPeople(seats);
  /** In a row of faces this phone's own is "你"; in a sentence it has its name, like everyone. */
  const rowOf = useMemo(() => {
    const you = say(S.you);
    return (ids: string[]): Who[] => ids.map((id) => (id === me ? { ...who(id), name: you } : who(id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [who, me, lang]);
  const t = v.table;
  const mine = v.me;
  const phase = v.phase;
  const round = t?.roundNumber ?? 0;
  const judge = who(t?.judgeId);
  const amJudge = !!t?.judgeId && t.judgeId === me;
  const word: Word | null = t?.term ? { term: t.term, pack: t.pack, level: t.level } : null;
  const order = t?.speakOrder ?? [];
  const idx = t?.speakerId ? order.indexOf(t.speakerId) : -1;
  const penaltyWord = say(pen.isCustom ? S.penaltyWord : S.drinkWord);

  useEffect(() => warmThings(), []);
  const packs = v.setup.packs as Pack[] | null;
  useEffect(() => {
    const id = window.setTimeout(() => warmPacks(packs ?? []), 1200);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packs?.join()]);

  // what only this phone keeps: whom it bet on, whom the judge's finger is on, the sheets
  const [myBet, setMyBet] = useState<string | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [setOpen, setSetOpen] = useState(false);
  const [levelOpen, setLevelOpen] = useState(false);
  const settingUp = setOpen && isHost && phase === "setup";
  const leveling = levelOpen && isHost && phase === "reveal";
  useCalmSheet(settingUp || leveling);
  const [looked, setLooked] = useState("");
  // (a round dealt again after someone left keeps its number, not its word)
  const roundKey = t?.term ? `${round}:${t.term.zh}` : "";
  useEffect(() => {
    setMyBet(null);
    setPick(null);
  }, [roundKey]);

  // one's own dictionary: in the hand while everyone reads, and a press away for the rest of the round
  const reader = !!mine?.role && mine.role !== "judge";
  const inRound = phase === "peek" || phase === "explain" || phase === "bets" || phase === "accuse";
  const peek = usePeek(reader && inRound ? roundKey : "", () => setLooked(roundKey));

  // 自己出题: this phone is changing the word it handed in
  const [rewriting, setRewriting] = useState(false);

  // how each card has played on changle, for the reveal
  const [stats, setStats] = useState<Record<string, [number, number]>>({});
  useEffect(() => {
    void cardStats().then(setStats);
  }, []);

  // before the deal, this phone hands in the cards it has played (the table deals others first)
  useEffect(() => {
    if (phase === "setup" && seated.some((s) => s.id === me)) {
      const ids = seenCards();
      if (ids.length) g("seen", { ids });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase === "setup"]);

  // at the reveal: the card counts as played on this phone, and the host's phone sends the round's
  // outcome for the card's numbers (once: one phone per table)
  const sent = useRef(new Set<string>());
  useEffect(() => {
    // (a player's own word is no card: no numbers, nothing to remember)
    if (phase !== "reveal" || !v.cardId || !v.facts || isOwn(v.cardId)) return;
    markSeen(v.cardId);
    const key = `${room?.code}:${round}:${v.cardId}`;
    if (!isHost || sent.current.has(key)) return;
    sent.current.add(key);
    sendRound(v.cardId, v.facts.accusedId !== v.facts.honestId, v.players.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, v.cardId]);

  // the host's phone puts in the packs for its own language until the host picks
  useEffect(() => {
    if (isHost && phase === "setup" && v.setup.packs === null) g("config", { packs: defaultPacks(lang, tonight()) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHost, phase, v.setup.packs, lang]);

  /* ---------- the reveal, in this phone's own time ---------- */
  const f = v.facts;
  const revealKey = phase === "reveal" && f ? `${round}:${v.cardId}` : "";
  const length = f ? runningTime(order, f.accusedId, f.honestId) : 0;
  // a phone that comes back when it is all over goes straight to what it meant
  const late = useRef({ key: "", yes: false });
  if (revealKey && late.current.key !== revealKey) late.current = { key: revealKey, yes: now() - v.stepAt > GAVEL_MS + length };
  const [shown, setShown] = useState<{ key: string; at: Stage }>({ key: "", at: "gavel" });
  const stage: Stage = shown.key === revealKey ? shown.at : late.current.yes ? "result" : "gavel";
  const [hammered, setHammered] = useState("");
  const [ended, setEnded] = useState("");
  // the drinks land as the last book has been seen; what it all meant waits until they are off the screen
  const drinking = pens.length > 0;
  useEffect(() => {
    if (!revealKey || ended !== revealKey || stage !== "show" || drinking) return;
    const id = window.setTimeout(() => {
      setShown({ key: revealKey, at: "result" });
      cue.wipe();
    }, 750);
    return () => window.clearTimeout(id);
  }, [revealKey, ended, stage, drinking]);
  useEffect(() => {
    if (phase !== "accuse" && phase !== "bets") return;
    warmVerdict();
    warmPicture((seats ?? []).map((s) => s.name));
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // the sounds of the night, on each phone
  useCue(phase === "peek", () => {
    cue.deal();
    cue.termUp();
  });
  const { burst, layer } = useConfetti();
  useCue(phase === "finished", () => {
    cue.finale();
    window.setTimeout(() => burst({ y: 0.3, count: 220 }), 300);
  });
  const iSpeak = phase === "explain" && !!t?.speakerId && t.speakerId === me;
  useYourTurn(iSpeak);
  useYourTurn(!!mine?.canBet);
  useYourTurn(amJudge && phase === "accuse");
  const iPick = phase === "reveal" && v.master === me && stage === "result";
  useCue(iPick, () => cue.master());

  const rules = (
    <p>
      {lang === "zh"
        ? `每轮一个裁判，一个没人听过的词。其他人每人手机里一本词典，只有一本印了释义，拿到它的是老实人；别人的都漏印了，只好现编。大家轮流上台解释，裁判可以追问，也可以给一个人贴问号。4 人以上时，讲完先在手机上押谁是老实人，再由裁判落槌。被裁判指到的人得分，不管他是不是老实人；指对了裁判也得分。问号贴对了裁判 +1，贴到老实人 −2；押对的 +1。${pen.isCustom ? "裁判看走眼要受罚，被贴中的也要受罚，骗到裁判的人挑一个人受罚。" : "裁判看走眼喝一口，被贴中的喝一口，骗到裁判的人挑一个人喝。"}分最高的赢，同分看谁骗到裁判的次数多。`
        : `Each round has a judge, and a word nobody knows. Everyone else has a dictionary on their phone; only one has the meaning printed in it, and whoever has that one is the honest one. The others came out blank, so they make it up. They take the lectern in turn; the judge may ask questions, and may stick one question mark on somebody. With 4 or more, everyone then bets on their phone on who is honest, and the judge brings the gavel down. Whoever the judge names scores, honest or not; if the judge is right, so does the judge. A question mark on a bluffer is +1 for the judge, on the honest one −2; a right bet is +1. ${pen.isCustom ? "A fooled judge takes the penalty, so does whoever was rightly tagged, and the bluffer who fooled the judge picks someone to take it." : "A fooled judge drinks, so does whoever was rightly tagged, and the bluffer who fooled the judge picks someone to drink."} Most points wins; ties go to whoever fooled the judge more.`}
    </p>
  );

  /* ---------- the audience: at the table, not in this game (sat down after the deal, or after the first nine) ---------- */
  const crowd = v.crowd;
  const audience = !!t && !mine && seated.some((s) => s.id === me);
  const backing =
    audience && crowd
      ? {
          picked: crowd.mine,
          onPick: crowd.canBet
            ? (id: string) => {
                g("guess", { target: id });
                cue.bet(crowd.count + 1);
                haptic(8);
              }
            : undefined,
        }
      : undefined;
  const aside = !audience ? null : !crowd ? (
    <p className="sf-aside">{say(S.lateJoin)}</p>
  ) : (
    <p className="sf-aside">
      {crowd.mine ? <strong><Said t={S.crowdDone} name={nameOf(crowd.mine)} /></strong> : say(crowd.canBet ? S.backHint : S.crowdWait)}
      {crowd.count > 0 && (
        <>
          <br />
          <span className="tabular">{say(S.crowdCount, { n: crowd.count })}</span>
        </>
      )}
    </p>
  );

  /* ---------- what the phone shows ---------- */

  let body: ReactNode = null;
  let row: ReactNode = null;
  let wait: ReactNode = null;
  let host: ReactNode = null;
  let screen: string = phase;
  const main = (label: ReactNode, onClick: () => void, more: { disabled?: boolean; quiet?: boolean; key?: string } = {}) => (
    <button key={more.key} type="button" className={`btn btn-lg ${more.quiet ? "btn-quiet" : "btn-primary"}`} onClick={() => afterTap(onClick)} disabled={more.disabled}>
      {label}
      {!more.disabled && <Tick />}
    </button>
  );
  /** The button one's own dictionary is held open with: the same one all round, by the thumb. */
  const grip = (first = false) =>
    reader && (
      <button key="grip" type="button" className={`btn btn-lg peek-grip ${first ? "btn-primary" : "btn-quiet"} ${!first && row && !peek.held ? "is-small" : ""}`} aria-pressed={peek.held} {...peek.bind}>
        <BookOpen size={20} aria-hidden="true" /> {say(peek.held ? S.peekHeld : first ? S.peekHow : row ? S.peekAgain : S.lookAgain)}
      </button>
    );
  const self = who(me);
  const book = reader && word && mine && (
    <PeekBook peek={peek} color={self.color} face={self.face(100)} title={say(S.dictName, { name: self.name })} sub={say(S.dictOf)} label={say(S.peekLabel, { name: self.name })}>
      <PartPage honest={mine.role === "honest"} term={word.term} definition={mine.definition} seeds={mine.bluffSeeds} round={round} seat={order.indexOf(me)} wrote={mine.wrote} />
    </PeekBook>
  );

  if (phase === "setup") {
    const n = Math.min(seated.length, MAX_PLAYERS);
    const extra = seated.length - n;
    const choices: Choices = { level: v.setup.level, rounds: v.setup.rounds ?? usualRounds(n), vote: v.setup.bets, seeds: v.setup.seeds, own: v.setup.own, packs: (v.setup.packs ?? defaultPacks(lang, tonight())) as Pack[] };
    const plan = Math.min(choices.rounds || n, n);
    const says = [levelName(say, choices.level), n >= MIN_PLAYERS && say(S.aboutMins, { r: plan, m: aboutMinutes(n, plan, true) }), choices.own && say(S.ownOn)].filter(Boolean).join(" · ");
    const w = v.writing;
    const sitting = seated.some((x) => x.id === me);
    const written = w ? w.written.filter((id) => seated.some((x) => x.id === id)).length : 0;
    if (w && sitting && (!w.mine || rewriting)) {
      // 自己出题: the word to write comes first, it is what every phone has to do now
      screen = "write";
      body = (
        <OwnForm
          draft={w.mine}
          onShow={(first) => bringIntoView([first])}
          onSave={(d) => {
            g("write", d);
            setRewriting(false);
          }}
          onSkip={w.mine ? () => setRewriting(false) : undefined}
          skipLabel={say(S.ownKeep)}
        />
      );
    } else {
      body = (
        <div className="sf-lobby">
          <GameToy id="straightface">
            <strong className="sf-start">{say(S.startLine)}</strong>
            <span className="sf-start-more">{say(S.startLine2)}</span>
            {!w?.mine && extra <= 0 && <InSeason packs={v.setup.packs} />}
          </GameToy>
          <Fan people={seated.slice(0, MAX_PLAYERS).map((s) => who(s.id))} />
          {extra > 0 && <p className="sf-aside">{say(choices.vote ? S.crowdOverflow : S.crowdOverflowQuiet, { k: extra })}</p>}
          {w?.mine && (
            <p className="sf-aside sf-handed">
              <strong>{say(S.ownHanded, { term: w.mine.term })}</strong>
              <br />
              <button type="button" className="link-btn" onClick={() => setRewriting(true)}>
                {say(S.ownChange)}
              </button>{" "}
              <button type="button" className="link-btn" onClick={() => g("write", { term: "" })}>
                {say(S.ownTakeBack)}
              </button>
            </p>
          )}
        </div>
      );
    }
    const count = w ? `${say(S.ownWritten, { n: written, m: n })} · ` : "";
    const writing = screen === "write";
    if (isHost) {
      wait = (
        <>
          {w && !writing && written < n && <p className="sf-aside">{say(S.ownWaitOthers)}</p>}
          <button type="button" className="game-setup" aria-haspopup="dialog" onClick={() => setSetOpen(true)}>
            <SlidersHorizontal aria-hidden="true" />
            <span className="game-setup-says">{says}</span>
            <span className="game-setup-change">{lang === "zh" ? "换" : "Change"}</span>
          </button>
        </>
      );
      row = main(n < MIN_PLAYERS ? say(S.needMore, { n: MIN_PLAYERS - n }) : count + say(S.start), () => g("deal"), { disabled: n < MIN_PLAYERS, quiet: writing });
    } else {
      wait = writing ? (
        <Waiting>{say(S.ownWritten, { n: written, m: n })}</Waiting>
      ) : (
        <>
          <p className="sf-aside">{says}</p>
          <Waiting>
            {count}
            {n < MIN_PLAYERS ? say(S.needMore, { n: MIN_PLAYERS - n }) : <Said t={S.waitDeal} name={nameOf(room?.host)} />}
          </Waiting>
        </>
      );
    }
  } else if (phase === "peek" && t && word) {
    const count = say(S.readyN, { n: t.peekedCount, m: t.peekTotal });
    if (reader) {
      // one's own dictionary comes down, shut: hold it and it opens
      const seen = looked === roundKey;
      body = (
        <div className="sf-look">
          <WordLine term={word.term} />
          <motion.div key={roundKey} className="sf-look-book side-picture" initial={{ y: -420, rotate: -16, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 190, damping: 22 }}>
            {book}
          </motion.div>
        </div>
      );
      if (mine!.mayPeekNow) row = seen && !peek.held && main(say(S.peekDone), () => g("peeked"), { key: "go" });
      else wait = <Waiting>{`${say(S.waitOthers)} · ${count}`}</Waiting>;
      row = (
        <>
          {grip(!seen)}
          {row}
        </>
      );
    } else {
      body = (
        <WordUp word={word} readers={rowOf(v.players.filter((id) => id !== t.judgeId))} judge={judge} line={amJudge ? say(S.youJudge) : <Said t={S.judgeSits} name={judge.name} />}>
          {aside}
        </WordUp>
      );
      wait = <Waiting>{`${say(S.readingParts)} · ${count}`}</Waiting>;
    }
    if (t.peekedCount < t.peekTotal) host = <HostButton onClick={() => g("force")}>{say(S.startNow)}</HostButton>;
  } else if (phase === "explain" && t && word) {
    const next = () => g("next", { at: idx });
    const my = order.indexOf(me);
    const people = rowOf(order);
    if (idx < 0) {
      body = (
        <Moment who={judge} as="judge" title={say(S.allSeen)} lead={amJudge ? say(S.callThem) : my >= 0 ? say(S.youNth, { i: my + 1 }) : undefined}>
          <Speakers people={people} at={-1} tagged={null} />
          {aside}
        </Moment>
      );
      if (amJudge) row = main(say(S.judgeOpens), next);
      else wait = <Waiting><Said t={S.waitJudgeStart} name={judge.name} /></Waiting>;
    } else {
      const line = iSpeak ? say(S.explainHint) : my === idx + 1 ? say(S.youNext) : say(S.nthOf, { i: idx + 1, n: order.length });
      body = (
        <Talk
          word={word}
          people={people}
          name={iSpeak ? <em className="sf-mine">{say(S.yourTurnExplain)}</em> : undefined}
          at={idx}
          seconds={t.timers.explain}
          resetKey={`${round}-${idx}`}
          endsAt={v.stepAt + t.timers.explain * 1000}
          offset={offset}
          tagged={mine?.suspectId ?? null}
          seed={round * 7 + (room?.code.charCodeAt(0) ?? 0)}
          onTag={amJudge ? (id) => g("tag", { target: id }) : undefined}
          line={line}
          backing={backing}
          quiet={!iSpeak && !amJudge}
        >
          {aside}
        </Talk>
      );
      const last = idx + 1 >= order.length;
      const votes = v.setup.bets && v.players.length >= 4;
      if (amJudge) row = main(last ? say(votes ? S.allBet : S.allDecide) : say(S.nextIs, { name: nameOf(order[idx + 1]) }), next);
      else if (iSpeak) row = main(say(S.done), next, { key: "go" });
    }
    if (reader)
      row = (
        <>
          {grip()}
          {!peek.held && row}
        </>
      );
    if (!amJudge && !iSpeak) host = <HostButton onClick={next}>{idx < 0 ? say(S.startSpeaking) : say(S.nextSpeaker)}</HostButton>;
  } else if (phase === "bets" && t && word) {
    const count = say(S.betsIn, { n: t.betsPlaced, m: t.betsExpected });
    if (mine?.canBet) {
      body = (
        <div className="sf-accuse">
          <div className="sf-ask side-picture">
            <WordLine term={word.term} />
            <h2 className="sf-title">{say(S.betPick)}</h2>
          </div>
          <PlayerPicker
            players={order.filter((id) => id !== me).map((id) => ({ id, name: nameOf(id) }))}
            face={(p, size) => who(p.id).face(size)}
            onPick={(p) => {
              g("bet", { target: p.id });
              setMyBet(p.id);
              cue.bet(t.betsPlaced + 1);
              haptic(8);
            }}
          />
          <p className="sf-lead">{say(S.betHint)}</p>
        </div>
      );
    } else if (myBet) body = <Moment who={who(myBet)} as="honest" title={<Said t={S.betDone} name={nameOf(myBet)} />} />;
    else
      body = (
        <Moment who={judge} as="judge" title={say(S.betsNow)} lead={mine?.wrote ? say(S.ownYours) : undefined}>
          {audience && <Speakers people={rowOf(order)} at={order.length} tagged={null} backing={backing} />}
          {aside}
        </Moment>
      );
    if (!mine?.canBet) wait = <Waiting>{count}</Waiting>;
    if (amJudge) row = main(say(S.closeBets), () => g("close"), { quiet: true });
    else host = <HostButton onClick={() => g("close")}>{say(S.closeBets)}</HostButton>;
    if (reader) row = grip();
  } else if (phase === "accuse" && t && word) {
    if (amJudge) {
      body = <Decide word={word} judge={judge} people={rowOf(order)} tagged={mine?.suspectId ?? null} pick={pick} onPick={setPick} />;
      row = main(
        pick ? (
          <>
            <Gavel size={20} aria-hidden="true" /> {say(S.accuseGavel, { name: nameOf(pick) })}
          </>
        ) : (
          say(S.accusePick)
        ),
        () => pick && g("accuse", { target: pick }),
        { disabled: !pick },
      );
    } else {
      body = (
        <Moment who={judge} as="judge" title={<Said t={S.judgeDeciding} name={judge.name} />}>
          <Speakers people={rowOf(order)} at={order.length} tagged={null} backing={backing} />
          {aside}
        </Moment>
      );
      row = grip();
    }
  } else if (phase === "reveal" && t && word && t.reveal && f) {
    const rv = t.reveal;
    const right = f.accusedId === f.honestId;
    screen = stage === "result" ? (iPick ? "pick" : "result") : "show";
    if (stage !== "result") {
      const verdict = { judge, accused: who(f.accusedId), honest: who(f.honestId), speakers: order.map(who) };
      body = stage === "show" && <BookShow verdict={verdict} onEnd={() => setEnded(revealKey)} onTruth={(at) => burst({ ...at, count: right ? 200 : 90 })} />;
    } else if (iPick) {
      body = (
        <Moment art={<img className="sf-master" src={CAST.master} alt="" width={480} height={480} />} title={say(S.youMaster, { penalty: penaltyWord })}>
          <PlayerPicker players={v.players.filter((id) => id !== me).map((id) => ({ id, name: nameOf(id) }))} face={(p, size) => who(p.id).face(size)} onPick={(p) => g("pick", { target: p.id })} />
        </Moment>
      );
    } else {
      const rows: Standing[] = rowOf([f.judgeId, ...order]).map((x) => ({
        who: x,
        part: x.id === f.judgeId ? "judge" : x.id === f.honestId ? "honest" : "bluffer",
        tagged: f.suspectId === x.id,
        delta: rv.result.deltas[x.id] ?? 0,
        total: t.scores[x.id] ?? 0,
      }));
      // the audience: how many backed the honest one, and (on an audience phone) whether this one did
      const backed = crowd?.bets ? Object.values(crowd.bets) : [];
      body = (
        <Result
          word={word}
          definition={rv.definition}
          fact={rv.funFact}
          author={t.own ? nameOf(t.authorId) : null}
          numbers={(v.cardId && stats[v.cardId]) || [0, 0]}
          judge={judge.name}
          accused={nameOf(f.accusedId)}
          right={right}
          rows={rows}
          fresh={!late.current.yes}
          cardId={t.own ? null : v.cardId}
        >
          {v.picked && <p className="sf-note"><Said t={S.masterPicked} name={nameOf(f.accusedId)} target={nameOf(v.picked)} /></p>}
          {backed.length > 0 && (
            <p className="sf-aside tabular">
              {audience && crowd?.mine && <strong>{say(crowd.mine === rv.honestId ? S.crowdRight : S.crowdWrong)} </strong>}
              {say(S.crowdResult, { n: backed.filter((x) => x === rv.honestId).length, m: backed.length })}
            </p>
          )}
        </Result>
      );
      const last = round >= t.roundsPlanned;
      if (v.master) {
        wait = <Waiting><Said t={S.masterPicking} name={nameOf(v.master)} /></Waiting>;
        host = <HostButton onClick={() => g("round")}>{say(S.dontWait)}</HostButton>;
      } else {
        if (amJudge || isHost) row = main(last ? say(S.seeNight) : v.nextJudge ? say(S.nextRoundJudge, { name: nameOf(v.nextJudge) }) : say(S.nextRound), () => g("round"));
        else wait = <Waiting><Said t={S.waitNext} name={judge.name} /></Waiting>;
        if (!last)
          host = (
            <>
              <HostButton onClick={() => setLevelOpen(true)}>{say(S.levelNow, { level: levelName(say, v.setup.level) })}</HostButton>
              <HostButton onClick={() => g("finish")}>{say(S.stopHere)}</HostButton>
            </>
          );
      }
    }
  } else if (phase === "between" || phase === "lobby") {
    // (seldom seen: the next round is dealt as this one is done, unless somebody left just then)
    const next = who(v.nextJudge);
    body = <Moment who={next} as="judge" title={v.nextJudge === me ? say(S.youJudgeNext) : <Said t={S.nextRoundJudge} name={next.name} />} />;
    if (isHost || v.nextJudge === me) row = main(say(S.startRound, { n: round + 1 }), () => g("start"));
    else wait = <Waiting><Said t={S.waitStart} name={next.name} /></Waiting>;
  } else if (phase === "finished" && t) {
    // the first place goes by score, then by who fooled a judge more often; then it is shared
    const board: NightRow[] = v.players.map((id) => ({ id, score: t.scores[id] ?? 0, place: 0 })).sort((a, b) => b.score - a.score || (v.fooled[b.id] ?? 0) - (v.fooled[a.id] ?? 0) || nameOf(a.id).localeCompare(nameOf(b.id)));
    board.forEach((b, i) => {
      const prev = board[i - 1];
      b.place = prev && prev.score === b.score && (v.fooled[prev.id] ?? 0) === (v.fooled[b.id] ?? 0) ? prev.place : i + 1;
    });
    const night: NightData = {
      words: (v.learned ?? []).map((l) => ({ term: l.term, definition: l.definition, pack: l.pack ?? "", level: l.level ?? 2 })),
      careers: v.night?.careers ?? {},
      seed: v.night?.turn ?? 0,
    };
    const crowdRight = Object.entries(v.crowd?.right ?? {});
    const best = Math.max(0, ...crowdRight.map(([, n]) => n));
    body = (
      <>
        <Night night={night} who={who} board={board} penalty={penaltyWord} />
        {best > 0 && <p className="sf-aside">{say(S.crowdBest, { names: joinNames(crowdRight.filter(([, n]) => n === best).map(([id]) => nameOf(id)), lang), n: best })}</p>}
      </>
    );
    row = (
      <>
        <NightPicture night={night} who={who} board={board} />
        {isHost && main(say(S.playAgain), () => g("again"))}
      </>
    );
    if (!isHost) wait = <Waiting><Said t={S.waitAgain} name={nameOf(room?.host)} /></Waiting>;
  }

  useFromTheTop(`${screen}-${round}`);
  // under way, the bar says which round this is; the game's name goes under it
  const bar = t && phase !== "setup" && phase !== "finished" && (
    <span className="bi-title bi-sm">
      <span className="tabular">{say(S.roundOf, { n: Math.max(1, phase === "between" || phase === "lobby" ? round + 1 : round), m: t.roundsPlanned })}</span>
      <span>{GAME_BY_ID.straightface.name[lang]}</span>
    </span>
  );
  return (
    <NetFrame title={GAME_BY_ID.straightface.name} center={bar || undefined} rules={rules} onLeave={onLeave}>
      <div className="sf sf-net" data-room={size}>
        <div className="sf-phase" key={`${screen}-${round}`} data-phase={screen}>
          {body}
        </div>
        {(row || wait || host) && (
          <div className="sf-foot" data-follow={screen === "write" ? undefined : "no"}>
            {wait}
            {row && <div className="sf-foot-row">{row}</div>}
            <HostRow>{host}</HostRow>
          </div>
        )}
        {/* one's own dictionary again, over whatever is going on, for as long as it is held */}
        <AnimatePresence>
          {phase !== "peek" && peek.held && book && (
            <motion.div className="sf-over" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
              <motion.div initial={{ y: 120, rotate: 5 }} animate={{ y: 0, rotate: 0 }} exit={{ y: 160 }} transition={{ type: "spring", stiffness: 320, damping: 28 }}>
                {book}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        {revealKey && !late.current.yes && hammered !== revealKey && (
          <OverAll>
            <GavelDown key={revealKey} onHit={() => setShown({ key: revealKey, at: "show" })} onDone={() => setHammered(revealKey)} />
          </OverAll>
        )}
        {layer}
      </div>
      <Sheet open={settingUp} onClose={() => setSetOpen(false)} lang={lang} gel={GAME_BY_ID.straightface.gel} title={lang === "zh" ? "这局怎么玩" : "This game"}>
        <div className="game-setup-body">
          <Options
            online
            people={Math.min(seated.length, MAX_PLAYERS)}
            value={{ level: v.setup.level, rounds: v.setup.rounds ?? usualRounds(Math.min(seated.length, MAX_PLAYERS)), vote: v.setup.bets, seeds: v.setup.seeds, own: v.setup.own, packs: (v.setup.packs ?? defaultPacks(lang, tonight())) as Pack[] }}
            onChange={({ vote, ...c }) => {
              sfx.tap();
              g("config", vote === undefined ? c : { ...c, bets: vote });
            }}
          />
        </div>
        <div className="game-setup-done">
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => setSetOpen(false)}>
            {lang === "zh" ? "好了" : "Done"}
          </button>
        </div>
      </Sheet>
      <Sheet open={leveling} onClose={() => setLevelOpen(false)} lang={lang} gel={GAME_BY_ID.straightface.gel} title={say(S.levelSheet)}>
        <LevelChoice level={v.setup.level} onPick={(level) => g("config", { level })} />
      </Sheet>
    </NetFrame>
  );
}
