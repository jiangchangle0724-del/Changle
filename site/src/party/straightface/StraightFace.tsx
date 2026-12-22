/**
 * 一本正经 · In All Seriousness on one phone, passed round the table. The pure engine
 * (src/shared/straightface) holds the game; this screen only dispatches events and shows what
 * `privateView` lets the phone's holder see and what `publicView` lets the table see.
 *
 * A round, screen by screen: the word goes up with its meaning blacked out; the phone goes round and
 * everyone opens their own dictionary (the shut book is the curtain between two people); the judge calls
 * them to the lectern one by one; three two one and the whole table points; the gavel comes down; the
 * books open; and the bars run off the meaning.
 */
import { BookOpen, Gauge, Gavel } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { PlayerPicker } from "../../components/PlayerPicker";
import { CARDS, defaultPacks, PACKS, type Pack } from "../../data/straightface";
import { GameShell, usePenalty, type GameShellProps } from "../../games/GameShell";
import { GameToy } from "../../games/GameToy";
import { GAME_BY_ID } from "../../games/registry";
import { Resume, useKeepProgress } from "../../games/Resume";
import { Choice, Toggle } from "../../games/Setup";
import { haptic, sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { cleanOwn, createGame, DEFAULT_OPTIONS, GameError, isOwn, leaderboard, MAX_PLAYERS, MIN_PLAYERS, nextJudge, OWN_LIMITS, OWN_PREFIX, privateView, publicView, reduce, type Deps } from "../../shared/straightface/engine";
import type { GameEvent, GameState, Level, OwnCard, OwnDraft, PenaltyWhy } from "../../shared/straightface/types";
import { usePenaltyText, useStore } from "../../store";
import { Sheet } from "../../ui/Sheet";
import { DictBook, PeekBook, useOpening, usePeek, type Peek } from "./Dictionary";
import { Entry, WordLine } from "./Entry";
import { cardStats, markSeen, seenCards, sendRound } from "./feedback";
import { Night, nightOf } from "./Night";
import { NightPicture } from "./NightPicture";
import { OwnForm } from "./own";
import { PackPicker, ReportCard, useConfetti } from "./parts";
import { PartPage } from "./PartPage";
import { useSay } from "./say";
import { BookShow, Standings, type Standing } from "./Show";
import { cue } from "./sounds";
import { AskCard, CountIn, GavelDown, Lectern, OverAll, Speakers } from "./Stage";
import { S } from "./text";
import { CAST, warmThings, warmVerdict } from "./things";
import { usePhonePeople, Worn, type Who } from "./who";
import "../../styles/party.css";
import "./straightface.css";

const deps: Deps = { cards: CARDS };
const LEVELS: Level[] = [1, 2, 3];
const vars = (v: Record<string, string | number>) => v as CSSProperties;

/** After the verdict: the books open, the drinks land, the bluffer picks someone, and then what it all meant. */
type After = "show" | "stamps" | "pick" | "result";

/** What this phone keeps of a game that was left halfway (Resume.tsx). */
type Kept = { game: GameState | null; level: Level; point: boolean; termSeen: boolean; after: After; master: string | null };

export function StraightFace({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="straightface" version={1}>
      {(kept) => <Table onBack={onBack} kept={kept} />}
    </Resume>
  );
}

/** Roughly how long: everyone looks, everyone talks, and the verdict. */
const minutes = (people: number, rounds: number) => Math.max(5, Math.round((rounds * ((people - 1) * 0.75 + 0.9)) / 5) * 5);
/** What everyone waits for before passing the phone on: about the time the meaning takes to read, the same for all, so nobody can tell who had something to read. */
const lookSeconds = (definition: string) => Math.min(9, Math.max(5, Math.round(3 + [...definition].reduce((n, c) => n + (c > "⺀" ? 1 : 0.4), 0) / 9)));

function Table({ onBack, kept }: { onBack: () => void; kept: Kept | null }) {
  const { players, lang } = useStore();
  const say = useSay();
  const pen = usePenaltyText();
  const penalty = usePenalty();
  const who = usePhonePeople();
  const n = players.length;

  // what the host chose before the first round
  const [level, setLevel] = useState<Level>(kept?.level ?? 2);
  const [packs, setPacks] = useState<Pack[]>(() => defaultPacks(lang));
  const packsTouched = useRef(false);
  useEffect(() => {
    if (!packsTouched.current) setPacks(defaultPacks(lang));
  }, [lang]);
  const [seeds, setSeeds] = useState(true);
  const [point, setPoint] = useState(kept?.point ?? true);
  // a big table's whole round of judges is most of an hour: it starts on five
  const [long, setLong] = useState<number | null>(null);
  const rounds = long ?? (n > 6 ? 5 : 0);
  // 自己出题: the phone goes round once before the game, each player writing their word (or not)
  const [own, setOwn] = useState(false);
  const [writing, setWriting] = useState<{ at: number; drafts: Record<string, OwnDraft>; open: boolean } | null>(null);
  const [levelOpen, setLevelOpen] = useState(false);

  // the engine's state, in a ref too so two taps in one frame both see the newest game
  const gameRef = useRef<GameState | null>(kept?.game ?? null);
  const [game, setGameState] = useState<GameState | null>(kept?.game ?? null);
  const setGame = (g: GameState | null) => {
    gameRef.current = g;
    setGameState(g);
  };
  // the choreography round the engine
  const [termSeen, setTermSeen] = useState(kept?.termSeen ?? false);
  const [counting, setCounting] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  const [gavel, setGavel] = useState(false);
  // (what was on its way when the phone was put down has been: the books are open, the drinks drunk)
  const [after, setAfter] = useState<After>(kept ? (kept.after === "pick" ? "pick" : "result") : "show");
  const [master, setMaster] = useState<string | null>(kept?.master ?? null);
  const cameBack = useRef(!!kept);
  // whose dictionary has been opened, and whether they have had it for as long as everyone gets
  const [look, setLook] = useState<{ id: string; ready: boolean } | null>(null);
  const lookTimer = useRef(0);
  const look0 = useRef(0);
  useEffect(() => () => window.clearTimeout(lookTimer.current), []);
  // whose face stands on the penalty stamp
  const [figure, setFigure] = useState<string | null>(null);

  useEffect(() => warmThings(), []);

  /** One event through the rules. A tap that came twice, or one the rules refuse, changes nothing. */
  const act = (ev: GameEvent): GameState | null => {
    const g = gameRef.current;
    if (!g) return null;
    try {
      const next = reduce(g, ev, deps);
      setGame(next);
      return next;
    } catch (e) {
      if (!(e instanceof GameError)) throw e;
      return null;
    }
  };

  // how each card has played on changle, for the reveal
  const [stats, setStats] = useState<Record<string, [number, number]>>({});
  useEffect(() => {
    void cardStats().then(setStats);
  }, []);

  const fresh = () => {
    setTermSeen(false);
    setCounting(false);
    setPick(null);
    setGavel(false);
    setAfter("show");
    setMaster(null);
    cameBack.current = false;
    cue.deal();
    cue.termUp();
  };

  const begin = (ownCards: OwnCard[]) => {
    const g = createGame(
      players.map((p, i) => ({ id: p.id, name: p.name, seat: i })),
      // (the whole table points out loud instead of betting in secret: no second trip round for the phone)
      { ...DEFAULT_OPTIONS, mode: "pass", bluffSeeds: seeds, sideBets: false, maxRounds: rounds, packs: packs.length === PACKS.length ? [] : packs },
    );
    // cards this phone has played before come last; the players' own words come first
    setGame(reduce({ ...g, usedCardIds: seenCards(), ownCards }, { type: "START_ROUND", level }, deps));
    fresh();
  };

  const start = () => {
    if (n < MIN_PLAYERS || n > MAX_PLAYERS) return;
    track("start", "straightface", "one");
    if (own) setWriting({ at: 0, drafts: {}, open: false });
    else begin([]);
  };

  /** One player has written (or skipped): the next one's turn, or the game once everyone has had theirs. */
  const nextWriter = (drafts: Record<string, OwnDraft>) => {
    if (!writing) return;
    const at = writing.at + 1;
    if (at < players.length) {
      setWriting({ at, drafts, open: false });
      cue.handOff();
      return;
    }
    setWriting(null);
    begin(
      Object.entries(drafts)
        .map(([id, d]) => ({ id: OWN_PREFIX + id, authorId: id, term: cleanOwn(d.term, OWN_LIMITS.term), definition: cleanOwn(d.definition, OWN_LIMITS.definition), fact: cleanOwn(d.fact, OWN_LIMITS.fact) }))
        .filter((o) => o.term && o.definition),
    );
  };

  const pub = game ? publicView(game, deps) : null;
  const r = game?.current ?? null;
  const judge = who(r?.judgeId);
  const holder = pub?.phoneHolderId ?? null;
  const speakers = useMemo(() => (r?.speakOrder ?? []).map(who), [r?.speakOrder, who]);
  const last = !!game && game.rounds.length + 1 >= game.roundsPlanned;

  useKeepProgress<Kept>({ game, level, point, termSeen, after, master }, !!game && game.phase !== "finished");

  // everyone has their dictionary for about as long as the meaning takes to read, whether there is one in it or not
  const lookTime = lookSeconds(CARDS.find((c) => c.id === r?.cardId)?.definition[lang] ?? "");
  const peeking = pub?.phase === "peek" && termSeen ? (holder ?? "") : "";
  const peek = usePeek(peeking, () => {
    look0.current = performance.now();
    setLook({ id: peeking, ready: false });
    window.clearTimeout(lookTimer.current);
    lookTimer.current = window.setTimeout(() => setLook({ id: peeking, ready: true }), lookTime * 1000);
  });

  const passOn = () => {
    if (!holder) return;
    const next = act({ type: "PEEKED", playerId: holder });
    if (!next) return;
    window.clearTimeout(lookTimer.current);
    setLook(null);
    cue.handOff();
    haptic(10);
    if (next.phase !== "peek") warmVerdict();
  };

  const nextSpeaker = () => {
    const next = act({ type: "NEXT_SPEAKER" });
    if (!next) return;
    setPick(null);
    if (next.phase !== "accuse") cue.speakerUp();
    else if (point && speakers.length > 2) setCounting(true);
  };

  const tag = (id: string) => {
    if (r) act({ type: "TAG_SUSPECT", byPlayerId: r.judgeId, targetId: id });
  };

  /** The gavel has landed: the verdict is in, and this phone won't deal the card first again. */
  const accuse = () => {
    if (!r || !pick) return;
    const next = act({ type: "ACCUSE", byPlayerId: r.judgeId, targetId: pick });
    const done = next?.current;
    // (a player's own word is no card: no numbers, nothing to remember)
    if (next && done?.result && !isOwn(done.cardId)) {
      sendRound(done.cardId, done.result.outcome === "judge_wrong", next.players.length);
      markSeen(done.cardId);
    }
  };

  const { burst, layer } = useConfetti();

  // one stamp after another, then the bluffer who fooled the judge picks somebody, then what it all meant
  const stamp = (list: { who: string; why: PenaltyWhy }[], then: () => void) => {
    const [first, ...rest] = list;
    if (!first) return then();
    setFigure(first.why === "fooled" ? CAST.fooled : CAST.caught);
    penalty.show({ who: [who(first.who).name], kind: "sip", note: first.why === "fooled" ? say(S.penFooled) : say(S.penCaught) }, () => stamp(rest, then));
  };
  const shown = () => {
    if (after !== "show" || !r?.result) return;
    const by = r.result.penalties.find((p) => p.why === "master")?.playerId ?? null;
    setMaster(by);
    setAfter("stamps");
    stamp(
      r.result.penalties.filter((p) => p.why !== "master").map((p) => ({ who: p.playerId, why: p.why })),
      () => {
        setAfter(by ? "pick" : "result");
        if (by) cue.master();
        else cue.wipe();
      },
    );
  };
  const masterPick = (id: string) => {
    if (!master) return;
    const by = who(master).name;
    setMaster(null);
    setAfter("stamps");
    setFigure(CAST.master);
    penalty.show({ who: [who(id).name], kind: "sip", note: say(S.penMaster, { name: by }) }, () => {
      setAfter("result");
      cue.wipe();
    });
  };

  const pointed = useMemo(() => Object.keys(r?.bets ?? {}), [r?.bets]);
  const point1 = (id: string) => {
    const on = !pointed.includes(id);
    if (!act({ type: "POINTED", playerIds: on ? [...pointed, id] : pointed.filter((x) => x !== id) })) return;
    haptic(8);
    if (on) cue.bet(pointed.length + 1);
    else sfx.tap();
  };

  const finale = () => {
    cue.finale();
    window.setTimeout(() => burst({ y: 0.3, count: 220 }), 300);
  };
  const nextRound = () => {
    const next = act({ type: "NEXT_ROUND" });
    if (!next) return;
    if (next.phase === "finished") return finale();
    if (act({ type: "START_ROUND", level })) fresh();
  };
  const stopHere = () => {
    if (act({ type: "FINISH" })) finale();
  };

  const levelLabel = (l: Level) => say(l === 1 ? S.level1 : l === 2 ? S.level2 : S.level3);
  const sips = pen.isCustom ? say(S.penaltyWord) : say(S.drinkWord);
  const rules = (
    <p>
      {lang === "zh"
        ? `每轮一个裁判，一个没人听过的词。其他人每人一本词典，只有一本印了释义，拿到它的是老实人；别人的都漏印了，只好现编。大家轮流上台解释，裁判可以追问，也可以给一个人贴问号。讲完全桌一起指，再由裁判落槌，说谁是老实人。被裁判指到的人得分，不管他是不是老实人；指对了裁判也得分。问号贴对了裁判 +1，贴到老实人 −2；一起指的时候指对的 +1。${pen.isCustom ? "裁判看走眼要受罚，被贴中的也要受罚，骗到裁判的人挑一个人受罚。" : "裁判看走眼喝一口，被贴中的喝一口，骗到裁判的人挑一个人喝。"}分最高的赢，同分看谁骗到裁判的次数多。`
        : `Each round has a judge, and a word nobody knows. Everyone else gets a dictionary; only one has the meaning printed in it, and whoever has that one is the honest one. The others came out blank, so they make it up. They take the lectern in turn; the judge may ask questions, and may stick one question mark on somebody. Then everyone points, and the judge brings the gavel down on who is honest. Whoever the judge names scores, honest or not; if the judge is right, so does the judge. A question mark on a bluffer is +1 for the judge, on the honest one −2; pointing at the right one is +1. ${pen.isCustom ? "A fooled judge takes the penalty, so does whoever was rightly tagged, and the bluffer who fooled the judge picks someone to take it." : "A fooled judge drinks, so does whoever was rightly tagged, and the bluffer who fooled the judge picks someone to drink."} Most points wins; ties go to whoever fooled the judge more.`}
    </p>
  );

  /* ---------- what the phone shows ---------- */

  let body: ReactNode = null;
  let actions: ReactNode = undefined;
  let setup: GameShellProps["setup"];
  let roster: GameShellProps["roster"];
  let phase = "setup";
  const main = (label: ReactNode, onClick: () => void, more: { disabled?: boolean; wait?: number; since?: number; key?: string } = {}) => (
    <button key={more.key} type="button" className={`btn btn-primary btn-lg ${more.wait ? "sf-wait" : ""}`} style={more.wait ? vars({ "--wait": `${more.wait}s`, "--gone": `${Math.round((more.since ?? 0) - performance.now())}ms` }) : undefined} onClick={onClick} disabled={more.disabled}>
      {label}
    </button>
  );

  if (writing) {
    // 自己出题: the phone goes round, each player writing their word where nobody else can see
    const writer = who(players[writing.at].id);
    phase = `write-${writing.at}-${writing.open ? 1 : 0}`;
    body = writing.open ? (
      <OwnForm key={writer.id} draft={writing.drafts[writer.id]} onSave={(d) => nextWriter({ ...writing.drafts, [writer.id]: d })} onSkip={() => nextWriter(writing.drafts)} />
    ) : (
      <div className="sf-hand">
        <ShutBook who={writer} />
        <p className="sf-lead">{say(S.ownCurtain)}</p>
      </div>
    );
    if (!writing.open) actions = main(say(S.iAm, { name: writer.name }), () => setWriting({ ...writing, open: true }));
  } else if (!game || !pub || !r) {
    const bad = n < MIN_PLAYERS || n > MAX_PLAYERS;
    const plan = Math.min(rounds || n, n);
    roster = {};
    body = (
      <GameToy id="straightface">
        {n > MAX_PLAYERS ? (
          say(S.tooMany)
        ) : (
          <>
            <strong className="sf-start">{say(S.startLine)}</strong>
            <span className="sf-start-more">{say(S.startLine2)}</span>
          </>
        )}
      </GameToy>
    );
    setup = {
      says: [levelLabel(level), n >= MIN_PLAYERS && say(S.aboutMins, { r: plan, m: minutes(n, plan) }), own && say(S.ownOn)],
      children: (
        <>
          <Choice label={say(S.level)} value={level} onPick={setLevel} options={LEVELS.map((l) => ({ value: l, label: levelLabel(l) }))} />
          {n > 3 && <Choice label={say(S.howLong)} value={rounds} onPick={setLong} options={[3, 5].filter((k) => k < n).map((k) => ({ value: k, label: say(S.longN, { n: k }) })).concat({ value: 0, label: say(S.longAll) })} />}
          {n >= 4 && <Toggle label={say(S.pointOn)} note={say(S.pointHint)} on={point} onChange={setPoint} />}
          <Toggle label={say(S.seedsOn)} note={say(S.seedsHint)} on={seeds} onChange={setSeeds} />
          <Toggle label={say(S.ownOn)} note={say(S.ownHint)} on={own} onChange={setOwn} />
          <section className="set-item">
            <h3 className="set-label">
              {say(S.packs)} <small className="sf-sub-inline">{say(S.packsPicked, { n: packs.length })}</small>
            </h3>
            <PackPicker
              picked={packs}
              onChange={(next) => {
                packsTouched.current = true;
                setPacks(next);
              }}
            />
          </section>
        </>
      ),
    };
    actions = main(say(S.start), start, { disabled: bad });
  } else if (pub.phase === "peek" && !termSeen) {
    // the word goes up for the whole table, its meaning blacked out, and the books are dealt
    phase = `word-${r.index}`;
    const first = who(r.peekQueue[0]);
    body = (
      <div className="sf-word">
        <Entry term={pub.term!} pack={pub.pack} level={pub.level} className="is-dealt" />
        <div className="sf-fan" aria-hidden="true">
          {r.peekQueue.map((id, i) => (
            <span key={id} style={vars({ "--i": i, "--n": r.peekQueue.length })}>
              <ShutBook who={who(id)} />
            </span>
          ))}
        </div>
        <p className="sf-judge">
          <Worn who={judge} as="judge" size={44} />
          <span>{say(S.judgeSits, { name: judge.name })}</span>
        </p>
      </div>
    );
    actions = main(say(S.handOut, { name: first.name }), () => {
      setTermSeen(true);
      cue.handOff();
    });
  } else if (pub.phase === "peek" && holder) {
    const next = who(r.peekQueue[1] ?? r.judgeId);
    const mine = look?.id === holder ? look : null;
    // (one place for the whole trip round: only the book changes hands)
    phase = `peek-${r.index}`;
    body = <Looking game={game} holder={who(holder)} peek={peek} opened={!!mine} />;
    actions = (
      <>
        {/* the same button all along: the thumb that holds the book open is on it */}
        <button key="grip" type="button" className={`btn btn-lg peek-grip ${mine ? "btn-quiet" : "btn-primary"} ${mine && !peek.held ? "is-small" : ""}`} aria-pressed={peek.held} {...peek.bind}>
          <BookOpen size={20} aria-hidden="true" /> {say(peek.held ? S.peekHeld : mine ? S.peekAgain : S.peekHow)}
        </button>
        {mine && !peek.held && (mine.ready ? main(say(r.peekQueue.length < 2 ? S.passBack : S.passOn, { name: next.name }), passOn, { key: "go" }) : main(say(S.peekWait), () => {}, { disabled: true, wait: lookTime, since: look0.current, key: "wait" }))}
      </>
    );
  } else if (pub.phase === "explain" && r.speakerIdx < 0) {
    // everyone has looked: the phone is the judge's from here on
    phase = `back-${r.index}`;
    body = (
      <div className="sf-hand">
        <Worn who={judge} as="judge" size={132} className="sf-hand-face" />
        <h2 className="sf-title">{say(S.allSeen)}</h2>
        <p className="sf-lead">{say(S.phoneYours, { name: judge.name })}</p>
        <Speakers people={speakers} at={-1} tagged={null} />
      </div>
    );
    actions = main(say(S.judgeOpens), nextSpeaker);
  } else if (pub.phase === "explain") {
    const idx = r.speakerIdx;
    const next = speakers[idx + 1];
    phase = `talk-${r.index}`;
    body = (
      <div className="sf-talk">
        <WordLine term={pub.term!} />
        <Lectern who={speakers[idx]} seconds={pub.timers.explain} resetKey={idx} tagged={r.suspectId === speakers[idx].id} line={say(S.nthOf, { i: idx + 1, n: speakers.length })} />
        <AskCard seed={game.seed + r.index} />
        <Speakers people={speakers} at={idx} tagged={r.suspectId} onTag={tag} />
      </div>
    );
    actions = main(next ? say(S.nextIs, { name: next.name }) : say(point && speakers.length > 2 ? S.allPoint : S.allDecide), nextSpeaker);
  } else if (pub.phase === "accuse") {
    phase = `accuse-${r.index}`;
    body = (
      <div className="sf-accuse">
        <WordLine term={pub.term!} />
        <h2 className="sf-title sf-title-face">
          <Worn who={judge} as="judge" size={56} />
          <span>{say(S.accuseWho, { name: judge.name })}</span>
        </h2>
        <PlayerPicker
          players={speakers.map((x) => ({ id: x.id, name: x.name }))}
          selected={pick ? [pick] : []}
          exclude={r.suspectId ? [r.suspectId] : []}
          face={(p, size) => <Worn who={who(p.id)} size={size} tagged={r.suspectId === p.id} />}
          onPick={(p) => {
            setPick(p.id === pick ? null : p.id);
            sfx.tap();
            haptic(8);
          }}
        />
        <p className="sf-lead">{r.suspectId ? say(S.accuseNotTagged, { name: who(r.suspectId).name }) : say(S.accuseHint)}</p>
      </div>
    );
    actions = main(
      pick ? (
        <>
          <Gavel size={20} aria-hidden="true" /> {say(S.accuseGavel, { name: who(pick).name })}
        </>
      ) : (
        say(S.accusePick)
      ),
      () => !gavel && setGavel(true),
      { disabled: !pick },
    );
  } else if (pub.phase === "reveal" && pub.reveal) {
    const rv = pub.reveal;
    const res = rv.result;
    const honest = who(rv.honestId);
    const accused = who(r.accusedId);
    const right = res.outcome === "judge_right";
    if (after === "show" || after === "stamps") {
      phase = `show-${r.index}`;
      body = <BookShow verdict={{ judge, accused, honest, speakers }} onEnd={shown} onTruth={(at) => burst({ ...at, count: right ? 200 : 90 })} settled={cameBack.current} />;
    } else if (after === "pick" && master) {
      phase = `pick-${r.index}`;
      body = (
        <div className="sf-hand">
          <img className="sf-master" src={CAST.master} alt="" width={480} height={480} />
          <h2 className="sf-title">{say(S.masterTitle, { name: who(master).name })}</h2>
          <p className="sf-lead">{say(S.masterDo, { penalty: sips })}</p>
          <PlayerPicker players={players.filter((p) => p.id !== master)} onPick={(p) => masterPick(p.id)} />
        </div>
      );
    } else {
      phase = `result-${r.index}`;
      const next = who(nextJudge({ ...game, rounds: [...game.rounds, r] }));
      const canPoint = point && speakers.length > 2;
      const rows: Standing[] = [judge, ...speakers].map((x) => ({
        who: x,
        part: x.id === judge.id ? "judge" : x.id === honest.id ? "honest" : "bluffer",
        tagged: r.suspectId === x.id,
        delta: res.deltas[x.id] ?? 0,
        total: game.scores[x.id] ?? 0,
      }));
      const [plays, fooled] = stats[r.cardId] ?? [0, 0];
      body = (
        <div className="sf-result">
          <h2 className={`sf-title sf-title-art ${right ? "is-right" : "is-fooled"}`}>
            <img src={right ? CAST.right : CAST.fooled} alt="" width={480} height={480} />
            <span>{right ? say(S.resultRight, { judge: judge.name, name: accused.name }) : say(S.resultFooled, { judge: judge.name, name: accused.name })}</span>
          </h2>
          <Entry term={pub.term!} pack={pub.pack} level={pub.level} definition={rv.definition} wiping={!cameBack.current} shown>
            {(rv.funFact[lang] || pub.own) && (
              <p className="entry-fact">
                {pub.own ? <b>{say(S.ownBy, { name: who(pub.authorId).name })}</b> : null}
                {rv.funFact[lang]}
                {plays >= 3 && <small className="tabular">{say(S.numbers, { n: plays, k: fooled })}</small>}
              </p>
            )}
          </Entry>
          <Standings rows={rows} pointed={canPoint ? pointed : undefined} onPoint={canPoint ? point1 : undefined} />
          <p className="sf-note">
            {canPoint && <span>{say(S.pointedTap, { name: honest.name })}</span>}
            {!pub.own && <ReportCard card={r.cardId} term={pub.term!} />}
          </p>
        </div>
      );
      actions = (
        <>
          {!last && (
            <button type="button" className="btn btn-quiet btn-lg sf-stop" onClick={stopHere}>
              {say(S.stopHere)}
            </button>
          )}
          {main(last ? say(S.seeNight) : say(S.nextRoundJudge, { name: next.name }), nextRound)}
        </>
      );
    }
  } else if (pub.phase === "finished") {
    phase = "night";
    const board = leaderboard(game);
    const night = nightOf(game, deps);
    body = <Night night={night} who={who} board={board} penalty={sips} />;
    actions = (
      <>
        <NightPicture night={night} who={who} board={board} />
        {main(say(S.playAgain), () => {
          track("again", "straightface", "one");
          setGame(null);
          setAfter("show");
          cameBack.current = false;
        })}
      </>
    );
  }

  const status = pub && pub.phase !== "lobby" && pub.phase !== "finished" ? ({ kind: "round", current: pub.roundNumber, total: pub.roundsPlanned } as const) : undefined;

  return (
    <GameShell
      title={GAME_BY_ID.straightface.name}
      rules={rules}
      onBack={onBack}
      penalty={penalty.call}
      onPenaltyDone={penalty.done}
      figure={figure ? <img className="sf-stamp-art" src={figure} alt="" width={480} height={480} /> : undefined}
      status={status}
      roster={roster}
      actions={actions}
      setup={setup}
      right={game && pub?.phase !== "finished" ? { icon: Gauge, label: say(S.levelNow, { level: levelLabel(level) }), onClick: () => setLevelOpen(true) } : undefined}
    >
      <div className="sf">
        <div className="sf-phase" key={phase} data-phase={phase.split("-")[0]}>
          {body}
        </div>
        {counting && (
          <OverAll>
            <CountIn onDone={() => setCounting(false)} />
          </OverAll>
        )}
        {gavel && (
          <OverAll>
            <GavelDown onHit={accuse} onDone={() => setGavel(false)} />
          </OverAll>
        )}
        {layer}
      </div>
      <Sheet open={levelOpen} onClose={() => setLevelOpen(false)} lang={lang} gel={GAME_BY_ID.straightface.gel} title={say(S.levelSheet)}>
        <Choice label={say(S.level)} value={level} onPick={setLevel} options={LEVELS.map((l) => ({ value: l, label: levelLabel(l) }))} />
      </Sheet>
    </GameShell>
  );
}

/** Somebody's dictionary, shut: for a deal, and for passing the phone when there is nothing to look at yet. */
function ShutBook({ who }: { who: Who }) {
  const { p } = useOpening();
  const say = useSay();
  return <DictBook p={p} color={who.color} face={who.face(100)} title={who.name} sub={say(S.dictOf)} />;
}

/**
 * One after another looks in their own dictionary. The shut book with the next one's face on it is the
 * curtain between two people: it goes off to the left with one, and comes in from the right for the next.
 */
function Looking({ game, holder, peek, opened }: { game: GameState; holder: Who; peek: Peek; opened: boolean }) {
  const say = useSay();
  const r = game.current!;
  const view = privateView(game, holder.id, deps);
  if (!view.term) return null;
  return (
    <div className="sf-look">
      <WordLine term={view.term} />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={holder.id} className="sf-look-book side-picture" initial={{ x: 380, rotate: 14, opacity: 0 }} animate={{ x: 0, rotate: 0, opacity: 1 }} exit={{ x: -380, rotate: -14, opacity: 0 }} transition={{ type: "spring", stiffness: 210, damping: 26 }}>
          <PeekBook peek={peek} color={holder.color} face={holder.face(100)} title={holder.name} sub={say(S.dictOf)} label={say(S.peekLabel, { name: holder.name })}>
            <PartPage honest={view.role === "honest"} term={view.term} definition={view.definition} seeds={view.bluffSeeds} round={r.index} seat={r.speakOrder.indexOf(holder.id)} wrote={r.authorId === holder.id} />
          </PeekBook>
        </motion.div>
      </AnimatePresence>
      {/* (the one with the phone knows by now; this is for whoever hands it over) */}
      <p className={`sf-look-who ${opened ? "is-away" : ""}`}>{say(S.phoneTo, { name: holder.name })}</p>
    </div>
  );
}
