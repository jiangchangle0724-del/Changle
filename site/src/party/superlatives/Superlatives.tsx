import { ArrowLeft, Eye, EyeOff, ImageDown, PenLine, Shuffle, Users } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { deckFor, defaultPacks, TITLES, type Pack } from "../../data/superlatives";
import { GameShell, usePenalty } from "../../games/GameShell";
import { GameToy } from "../../games/GameToy";
import { Drinkers } from "../../games/rogueDrinkers";
import { Resume, useKeepProgress } from "../../games/Resume";
import { Choice } from "../../games/Setup";
import { GAME_BY_ID } from "../../games/registry";
import type { T } from "../../i18n";
import { reduced } from "../../lib/anim";
import { AV_COLORS } from "../../lib/people";
import { Deck } from "../../lib/random";
import { haptic, sfx } from "../../lib/sfx";
import { track } from "../../lib/track";
import { usePenaltyText, useStore } from "../../store";
import { HIDDEN } from "../../shared/engine/games/superlatives";
import { seatArt, piece, warm, warmNight } from "./art";
import { flavorOf } from "./flavor";
import { bestOf, lastTitles, type Won } from "./last";
import { useFreshTapGuard, useTopOfMoment } from "./moment";
import { Cast, Doll, type Star } from "./night/Cast";
import { Count } from "./night/Count";
import { Envelope, type EnvelopeHandle } from "./night/Envelope";
import { Finale } from "./night/Finale";
import { House, type HouseHandle } from "./night/House";
import { Sign } from "./night/Sign";
import { SlipTitle, SlipWinner } from "./night/Slip";
import { paperFor, Theatre, usePaper, type Scene } from "./night/Theatre";
import { Winner, type WinnerHandle } from "./night/Winner";
import { Packs } from "./Packs";
import { PosterSheet } from "./PosterSheet";
import { play } from "./sounds";
import "../../styles/party.css";

type Mode = "point" | "secret" | "whisper";
type Tally = Record<string, number>;

/**
 * One phone, three ways to hand out the awards.
 *
 * 一起指 (point): title (the sign comes down), three beats and everyone points, pick (tap whoever got the
 * most fingers), win.
 * 悄悄投 (secret): the phone goes round once: pass (the curtain, to a voter), ballot (every award of the
 * set, one after the other). Then doors, and the show: open (pull the winner out of the envelope), win.
 * 偷偷问 (whisper): whisper-pass, ask (the asker alone reads the title and names someone), dare (they pay
 * to see it, or pass), peek-pass, peek (they pull the title out, alone).
 * All end in the ceremony. `i` is a seat, `n` an award of the set.
 */
type Phase =
  | { k: "setup" }
  | { k: "title" }
  | { k: "pick" }
  | { k: "pass"; i: number }
  | { k: "ballot"; i: number; n: number }
  | { k: "doors" }
  | { k: "open" }
  | { k: "win"; winners: string[]; counts: Tally }
  | { k: "whisper-pass"; i: number }
  | { k: "ask"; i: number }
  | { k: "dare"; i: number; named: string }
  | { k: "peek-pass"; i: number; named: string }
  | { k: "peek"; i: number; named: string; seen: boolean }
  | { k: "ceremony" };

type Titled = { t: T; own?: boolean };
type Kept = {
  mode: Mode;
  total: number;
  round: number;
  packs: Pack[];
  phase: Phase;
  /** the title on the sign */
  title: Titled;
  /** 悄悄投: this set's titles, and the round the first of them is */
  slate: Titled[];
  first: number;
  /** 悄悄投: who each voter picked, award by award */
  ballots: Record<string, string[]>;
  awards: Record<string, Won[]>;
  hits: Tally;
  nods: Tally;
  threw: Tally;
  streak: { id: string; n: number } | null;
  cards: number[];
  /** this moment's penalty has landed: a game picked up later doesn't take it twice */
  paid: boolean;
};

/** ms for the house curtain to close (night.css, .aw-drapes) */
const CURTAIN = 620;

export function Superlatives({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="superlatives" version={2}>
      {(saved) => <SuperGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

const add = (t: Tally, id: string, n = 1): Tally => ({ ...t, [id]: (t[id] ?? 0) + n });

function SuperGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, lang, family } = useStore();
  const zh = lang === "zh";
  const tr = (t: T) => (zh ? t.zh : t.en);
  const [packs, setPacks] = useState<Pack[]>(saved?.packs ?? defaultPacks(family));
  const [firstDeck] = useState(() => {
    const d = new Deck<T>(deckFor(packs, family).map((i) => TITLES[i]));
    if (saved) d.restore(saved.cards);
    return d;
  });
  const deck = useRef(firstDeck);
  const drawn = (): Titled => ({ t: deck.current.draw().card });
  const [mode, setMode] = useState<Mode>(saved?.mode ?? "point");
  const [total, setTotal] = useState(saved?.total ?? 5);
  const [round, setRound] = useState(saved?.round ?? 1);
  const [title, setTitle] = useState<Titled>(() => saved?.title ?? drawn());
  const [slate, setSlate] = useState<Titled[]>(saved?.slate ?? []);
  const [first, setFirst] = useState(saved?.first ?? 1);
  const [ballots, setBallots] = useState<Record<string, string[]>>(saved?.ballots ?? {});
  const [phase, setPhase] = useState<Phase>(saved?.phase ?? { k: "setup" });
  const [awards, setAwards] = useState<Record<string, Won[]>>(saved?.awards ?? {});
  const [hits, setHits] = useState<Tally>(saved?.hits ?? {});
  const [nods, setNods] = useState<Tally>(saved?.nods ?? {});
  const [threw, setThrew] = useState<Tally>(saved?.threw ?? {});
  const [streak, setStreak] = useState<Kept["streak"]>(saved?.streak ?? null);
  const [paid, setPaid] = useState(saved?.paid ?? false);

  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const [counting, setCounting] = useState(false);
  /** whoever is lit up on the stage before the button says so (a tie, the last vote, a name to say) */
  const [picked, setPicked] = useState<string[]>([]);
  const [tie, setTie] = useState(false);
  /** the curtain is on its way across, with something changing behind it */
  const [covering, setCovering] = useState(false);
  /** whose picture the sheet shows; "" is everyone's */
  const [poster, setPoster] = useState<string | null>(null);

  const penalty = usePenalty();
  const pen = usePenaltyText();
  const stars: Star[] = useMemo(() => players.map((p, i) => ({ id: p.id, name: p.name, color: i % AV_COLORS.length })), [players]);
  const star = useMemo(() => Object.fromEntries(stars.map((s) => [s.id, s])), [stars]);
  const name = (id: string) => star[id]?.name ?? "?";
  const and = (ids: string[]) => ids.map(name).join(zh ? "、" : " & ");

  // Private screens (a ballot, a title only one may read) come back as the curtain before them.
  const keptPhase: Phase = phase.k === "ballot" ? { k: "pass", i: phase.i } : phase.k === "ask" ? { k: "whisper-pass", i: phase.i } : phase.k === "peek" && phase.seen ? { k: "peek-pass", i: phase.i, named: phase.named } : phase;
  useKeepProgress<Kept>({ mode, total, round, packs, phase: keptPhase, title, slate, first, ballots, awards, hits, nods, threw, streak, cards: deck.current.keep(), paid }, phase.k !== "setup" && phase.k !== "ceremony");

  // the pictures of the next moment are asked for in this one
  useEffect(() => {
    ["stage-tall", "sign", "sign-0", "sign-1", "drape"].forEach((n) => warm(piece(n)));
    stars.forEach((s) => (["idle", "wow", "cheer"] as const).forEach((m) => warm(seatArt(s.color, m))));
  }, [stars]);
  useEffect(() => {
    if (phase.k !== "setup") warmNight(stars.map((s) => s.color));
  }, [phase.k, stars]);

  const moment = phase.k === "ballot" ? `ballot:${phase.i}:${phase.n}` : "i" in phase ? `${phase.k}:${phase.i}` : `${phase.k}:${phase.k === "win" || phase.k === "open" || phase.k === "title" ? round : 0}`;
  const body = useRef<HTMLDivElement>(null);
  useTopOfMoment(moment, body);
  const { fresh, guard } = useFreshTapGuard(`${moment}${paid ? "+" : ""}`);

  /** Change the scene behind the closed curtain. */
  const cover = useRef(0);
  useEffect(() => () => window.clearTimeout(cover.current), []);
  const behind = (then: () => void) => {
    if (reduced()) return then();
    setCovering(true);
    cover.current = window.setTimeout(() => {
      then();
      // (a frame with the new scene standing there, then the curtain goes)
      cover.current = window.setTimeout(() => setCovering(false), 60);
    }, CURTAIN);
  };

  const clean = () => {
    setPaid(false);
    setPicked([]);
    setTie(false);
    setWriting(false);
    setText("");
  };

  /** The first award of a set (the night's, or five more). */
  const open = (from: number, upTo: number) => {
    clean();
    if (mode === "secret") {
      setSlate(Array.from({ length: upTo - from + 1 }, drawn));
      setFirst(from);
      setBallots({});
      setPhase({ k: "pass", i: 0 });
    } else if (mode === "whisper") setPhase({ k: "whisper-pass", i: 0 });
    else setPhase({ k: "title" });
  };
  /** the curtain is shut already: it only has to open */
  const begin = () => {
    sfx.showtime();
    open(1, total);
  };

  /** Other packs at the setup: a new deck from them. */
  const pickPacks = (next: Pack[]) => {
    setPacks(next);
    deck.current = new Deck<T>(deckFor(next, family).map((i) => TITLES[i]));
    setTitle(drawn());
  };

  /* ---------------------------------------------------------------- the title on the sign */
  const ballot = phase.k === "ballot" ? phase : null;
  const award = mode === "secret" && slate.length ? slate[ballot ? ballot.n : Math.min(slate.length - 1, Math.max(0, round - first))] : title;
  /** the title can still change: nobody has voted on it, pointed at anyone, or named anyone for it */
  const canChange = phase.k === "title" || phase.k === "ask" || (!!ballot && ballot.i === 0);
  const change = (next: Titled) => {
    if (ballot) setSlate((s) => s.map((x, i) => (i === ballot.n ? next : x)));
    else setTitle(next);
    setPicked([]);
    setWriting(false);
    setText("");
  };

  /* ---------------------------------------------------------------- the award */
  const crown = (winners: string[], counts: Tally) => {
    const won: Won = { ...award.t, n: winners.length ? counts[winners[0]] : undefined };
    setAwards((a) => ({ ...a, ...Object.fromEntries(winners.map((w) => [w, [...(a[w] ?? []), won]])) }));
    if (mode === "secret") {
      const n = round - first;
      setNods((x) => Object.entries(counts).reduce((t, [id, k]) => add(t, id, k), x));
      setHits((x) => players.reduce((t, p) => (winners.includes(ballots[p.id]?.[n]) ? add(t, p.id) : t), x));
    }
    const one = winners.length === 1 ? winners[0] : null;
    setStreak((s) => (one ? { id: one, n: s?.id === one ? s.n + 1 : 1 } : null));
    setPaid(false);
    setPicked([]);
    setTie(false);
    setPhase({ k: "win", winners, counts });
  };

  /** 悄悄投: how the votes fell for the award on now. */
  const tally = () => {
    const counts: Tally = {};
    for (const p of players) {
      const to = ballots[p.id]?.[round - first];
      if (to) counts[to] = (counts[to] ?? 0) + 1;
    }
    const top = Math.max(0, ...Object.values(counts));
    return { counts, winners: Object.keys(counts).filter((id) => counts[id] === top) };
  };

  const finish = () => {
    clean();
    behind(() => {
      setPhase({ k: "ceremony" });
      sfx.win();
    });
  };
  const next = () => {
    if (round >= total) return finish();
    clean();
    setRound(round + 1);
    if (mode === "secret") setPhase({ k: "open" });
    else {
      setTitle(drawn());
      setPhase({ k: "title" });
    }
  };
  const more = () => {
    track("again", "superlatives", "one");
    const from = round + 1;
    setTotal(round + 5);
    setRound(from);
    if (mode !== "secret") setTitle(drawn());
    behind(() => open(from, round + 5));
  };

  /** The winners' sip (or whatever this table does), then on. */
  const pay = (winners: string[]) => {
    setPaid(true);
    penalty.show({ who: winners.map(name), kind: "sip", note: tr(award.t) }, next);
  };
  const toast = () => {
    setPaid(true);
    penalty.show({ who: [], kind: "everyone", note: pen.line({ zh: "颁奖夜，全场干杯", en: "Awards night: everyone drinks" }, { zh: "颁奖夜，全场一起来", en: "Awards night: everyone joins in" }) });
  };

  /* ---------------------------------------------------------------- 悄悄投 */
  const cast = (to: string) => {
    if (!ballot) return;
    const voter = players[ballot.i];
    const lastOne = ballot.n + 1 >= slate.length;
    sfx.tap();
    haptic(10);
    setPicked([to]);
    setBallots((b) => ({ ...b, [voter.id]: Object.assign([...(b[voter.id] ?? [])], { [ballot.n]: to }) }));
    // the last one waits for "done": it is also where the phone changes hands
    if (!lastOne) hop.current = window.setTimeout(() => turnTo(ballot.i, ballot.n + 1), reduced() ? 0 : 330);
  };
  const hop = useRef(0);
  useEffect(() => () => window.clearTimeout(hop.current), []);
  /** Voter `i` at award `n`, with whoever they had picked for it, if they have been there. */
  const turnTo = (i: number, n: number) => {
    window.clearTimeout(hop.current);
    const had = ballots[players[i].id]?.[n];
    setPicked(had ? [had] : []);
    setWriting(false);
    setPhase({ k: "ballot", i, n });
  };
  const handOn = () => {
    if (!ballot) return;
    setPicked([]);
    setPhase(ballot.i + 1 < players.length ? { k: "pass", i: ballot.i + 1 } : { k: "doors" });
  };

  /* ---------------------------------------------------------------- 偷偷问 */
  /** the asker said a name out loud; the title goes on that shelf, seen or not */
  const nameOut = (i: number, named: string) => {
    setAwards((a) => ({ ...a, [named]: [...(a[named] ?? []), { ...award.t, by: name(players[i].id) }] }));
    setPicked([]);
    setPhase({ k: "dare", i, named });
  };
  const look = (i: number, named: string) =>
    penalty.show({ who: [name(named)], kind: "sip", note: pen.line({ zh: "偷偷问：喝一口看题", en: "Paranoia: a sip to see it" }, { zh: "偷偷问：受罚才能看题", en: "Paranoia: the penalty buys a look" }) }, () => setPhase({ k: "peek-pass", i, named }));
  const nextAsk = (named: string) => {
    if (round >= total) return finish();
    clean();
    setRound(round + 1);
    setTitle(drawn());
    setPhase({ k: "whisper-pass", i: Math.max(0, players.findIndex((p) => p.id === named)) });
  };

  /* ---------------------------------------------------------------- what the room looks like */
  const envelope = useRef<EnvelopeHandle>(null);
  const winnerRef = useRef<WinnerHandle>(null);
  const house = useRef<HouseHandle>(null);
  const curtained = phase.k === "setup" || phase.k === "pass" || phase.k === "whisper-pass" || phase.k === "peek-pass" || phase.k === "doors";
  const scene: Scene = phase.k === "setup" ? "wait" : curtained ? "shut" : phase.k === "ballot" || phase.k === "ask" ? "ballot" : phase.k === "open" || phase.k === "peek" ? "open" : phase.k === "win" ? "win" : phase.k === "ceremony" ? "photo" : phase.k === "pick" ? "pick" : phase.k === "dare" ? "hush" : "title";
  const last = useMemo(() => lastTitles({ ids: players.map((p) => p.id), awards, hits, nods, threw, rounds: round }), [players, awards, hits, nods, threw, round]);

  const btn = (label: React.ReactNode, run: () => void, o: { off?: boolean; ghost?: boolean; cls?: string } = {}) => (
    <button type="button" className={`btn ${o.ghost ? "btn-ghost" : "btn-primary"} btn-lg ${o.cls ?? ""}`} disabled={o.off} aria-disabled={fresh || covering || undefined} onClick={guard(() => !covering && run())}>
      {label}
    </button>
  );
  const holder = "named" in phase && phase.k === "peek-pass" ? star[phase.named] : phase.k === "pass" || phase.k === "whisper-pass" ? stars[phase.i] : null;
  // the sign waits for the curtain it comes down behind
  const wasShut = useRef(true);
  const late = wasShut.current ? 0.3 : 0;
  useEffect(() => {
    wasShut.current = curtained || covering;
  });
  /** whoever opens tonight's envelopes, in turn round the table */
  const host = stars[(round - 1) % stars.length];

  const actions =
    phase.k === "setup" ? (
      btn(zh ? "开始颁奖" : "Start the show", begin)
    ) : phase.k === "title" ? (
      btn(zh ? "三、二、一，指！" : "3, 2, 1, point!", () => setCounting(true))
    ) : phase.k === "pick" ? (
      tie ? (
        <>
          {btn(zh ? "不是平手" : "No tie", () => (setTie(false), setPicked([])), { ghost: true })}
          {btn(zh ? "一起上台" : "All on stage", () => crown(picked, {}), { off: picked.length < 2 })}
        </>
      ) : (
        btn(
          <>
            <Users size={18} aria-hidden="true" /> {zh ? "平手，不止一个" : "A tie: more than one"}
          </>,
          () => setTie(true),
          { ghost: true },
        )
      )
    ) : phase.k === "pass" || phase.k === "whisper-pass" ? (
      btn(zh ? `我是 ${name(players[phase.i].id)}` : `I'm ${name(players[phase.i].id)}`, () => (phase.k === "pass" ? turnTo(phase.i, Math.min(slate.length - 1, ballots[players[phase.i].id]?.length ?? 0)) : setPhase({ k: "ask", i: phase.i })))
    ) : ballot ? (
      ballot.n + 1 >= slate.length ? (
        <>
          {ballot.n > 0 && btn(<ArrowLeft size={20} aria-label={zh ? "上一个奖" : "The one before"} />, () => turnTo(ballot.i, ballot.n - 1), { ghost: true, cls: "aw-step-back" })}
          {btn(ballot.i + 1 < players.length ? (zh ? `投完了，交给 ${players[ballot.i + 1].name}` : `Done. Over to ${players[ballot.i + 1].name}`) : zh ? "投完了" : "All done", handOn, { off: !picked.length })}
        </>
      ) : ballot.n > 0 ? (
        btn(
          <>
            <ArrowLeft size={18} aria-hidden="true" /> {zh ? "改上一个" : "Change the last one"}
          </>,
          () => turnTo(ballot.i, ballot.n - 1),
          { ghost: true },
        )
      ) : undefined
    ) : phase.k === "doors" ? (
      btn(zh ? "拉开大幕" : "Raise the curtain", () => {
        sfx.showtime();
        setPhase({ k: "open" });
      })
    ) : phase.k === "open" ? (
      btn(zh ? "拆开" : "Open it", () => envelope.current?.open(), { ghost: true })
    ) : phase.k === "win" ? (
      paid ? (
        btn(round >= total ? (zh ? "全场大合照" : "The group photo") : zh ? "下一个奖" : "Next award", next)
      ) : (
        btn(pen.line({ zh: `${and(phase.winners)} 喝一口`, en: `${and(phase.winners)}, drink` }, { zh: `${and(phase.winners)} 受罚`, en: `${and(phase.winners)}, pay up` }), () => pay(phase.winners))
      )
    ) : phase.k === "ask" ? (
      btn(picked[0] ? (zh ? `说出来了：${name(picked[0])}！` : `Said it: ${name(picked[0])}!`) : zh ? "先点一个人" : "Pick someone first", () => nameOut(phase.i, picked[0]), { off: !picked[0] })
    ) : phase.k === "dare" ? (
      <>
        {btn(
          <>
            <EyeOff size={18} aria-hidden="true" /> {zh ? "不看" : "Pass"}
          </>,
          () => setPhase({ k: "peek", i: phase.i, named: phase.named, seen: false }),
          { ghost: true },
        )}
        {btn(
          <>
            <Eye size={18} aria-hidden="true" /> {pen.line({ zh: "喝一口看题", en: "Drink, see it" }, { zh: "受罚看题", en: "Pay, see it" })}
          </>,
          () => look(phase.i, phase.named),
        )}
      </>
    ) : phase.k === "peek-pass" ? (
      btn(zh ? `我是 ${name(phase.named)}` : `I'm ${name(phase.named)}`, () => setPhase({ k: "peek", i: phase.i, named: phase.named, seen: true }))
    ) : phase.k === "peek" ? (
      btn(round >= total ? (zh ? "全场大合照" : "The group photo") : phase.seen ? (zh ? "看完了，下一题我来问" : "Done. My turn to ask") : zh ? `下一题，${name(phase.named)} 来问` : `Next: ${name(phase.named)} asks`, () => nextAsk(phase.named))
    ) : (
      <>
        {btn(
          <>
            <ImageDown size={18} aria-hidden="true" /> {zh ? "存合照" : "The photo"}
          </>,
          () => setPoster(""),
          { ghost: true },
        )}
        {paid ? btn(zh ? "再来五个奖" : "Five more", more) : btn(pen.line({ zh: "全场干杯", en: "Cheers, all" }, { zh: "全场一起来", en: "All together" }), toast)}
      </>
    );

  const modes: Record<Mode, string> = { point: zh ? "一起指" : "Point", secret: zh ? "悄悄投" : "Secret vote", whisper: zh ? "偷偷问" : "Paranoia" };
  const notes: Record<Mode, string> = {
    point: zh ? "手机放中间，数到三一起指人" : "The phone in the middle: on three, everyone points",
    secret: zh ? "手机传一圈，每人一口气投完，再一起拆信封" : "The phone goes round once, everyone votes on every award, then you open the envelopes",
    whisper: pen.line({ zh: "一个人偷看题目，当众点名。被点的人喝一口才能看题", en: "One person reads the title alone and names someone, who drinks to see it" }, { zh: "一个人偷看题目，当众点名。被点的人受罚才能看题", en: "One person reads the title alone and names someone, who pays to see it" }),
  };
  const setup =
    phase.k === "setup"
      ? {
          says: [modes[mode], zh ? `${total} 个奖` : `${total} awards`, zh ? `${packs.length} 个题库` : `${packs.length} pack${packs.length > 1 ? "s" : ""}`],
          children: (
            <>
              <Choice label={zh ? "怎么评" : "How to choose"} value={mode} onPick={setMode} note={notes[mode]} options={(["point", "secret", "whisper"] as const).map((m) => ({ value: m, label: modes[m] }))} />
              <Choice label={zh ? "几个奖" : "How many awards"} value={total} onPick={setTotal} options={[5, 8, 12].map((n) => ({ value: n, label: n }))} />
              <Packs picked={packs} onChange={pickPacks} />
            </>
          ),
        }
      : undefined;

  const rules = (
    <>
      <p>{zh ? "每轮一个称号，给全场最像的那个人。" : "Every round has one title, for whoever at the table fits it best."}</p>
      <p>
        <strong>{modes.point}</strong> {notes.point}{zh ? "，被指最多的上台领奖。" : ". Most fingers takes the award."}
      </p>
      <p>
        <strong>{modes.secret}</strong> {notes.secret}{zh ? "。谁投了谁，永远没人知道。" : ". Nobody ever learns who voted for whom."}
      </p>
      <p>
        <strong>{modes.whisper}</strong> {notes.whisper}{zh ? "。所有题目最后一起公布。" : ". Every title comes out at the end."}
      </p>
      <p>{pen.line({ zh: "拿奖的人喝一口，平手一起喝。最后拍一张大合照，每个人都有一个称号。", en: "Whoever wins drinks; a tie drinks together. The night ends with a group photo, and everyone goes home with a title." }, { zh: "拿奖的人受罚，平手一起受罚。最后拍一张大合照，每个人都有一个称号。", en: "Whoever wins takes the penalty; a tie takes it together. The night ends with a group photo, and everyone goes home with a title." })}</p>
    </>
  );

  const hidden = phase.k === "dare" || (phase.k === "peek" && !phase.seen);
  const signed = phase.k === "title" || phase.k === "pick" || phase.k === "ballot" || phase.k === "open" || phase.k === "ask" || phase.k === "dare" || (phase.k === "peek" && !phase.seen);
  const shownTitle = hidden ? HIDDEN : award.t;
  const drinkers = penalty.call?.kind === "everyone" ? stars : phase.k === "win" ? phase.winners.map((id) => star[id]) : "named" in phase ? [star[phase.named]] : [];

  return (
    <GameShell setup={setup} title={GAME_BY_ID.superlatives.name} rules={rules} onBack={onBack} penalty={penalty.call} onPenaltyDone={penalty.done} status={phase.k === "setup" ? undefined : { kind: "round", current: ballot ? first + ballot.n : phase.k === "pass" || phase.k === "doors" ? first : round, total }} actions={actions} figure={drinkers.length ? <Drinkers colors={drinkers.map((s) => s.color)} mood={pen.isCustom ? "wow" : "drink"} /> : undefined}>
      <Theatre scene={scene} shut={covering || curtained} inner={body}>
        {phase.k === "setup" && (
          <div className="aw-wait">
            <GameToy id="superlatives">
              {mode === "point" ? (zh ? "看称号，想好是谁，数到三一起指" : "Read the title, think who, and on three everyone points") : mode === "secret" ? (zh ? "手机传一圈悄悄投票，再一起拆信封颁奖" : "Pass the phone round to vote, then open the envelopes together") : notes.whisper}
            </GameToy>
          </div>
        )}

        {signed && (
          <Sign
            className={phase.k === "open" ? "is-small" : ""}
            late={late}
            main={tr(shownTitle)}
            second={hidden || award.own ? undefined : zh ? shownTitle.en : shownTitle.zh}
            onDown={() => play("sign")}
            under={
              canChange && (
                <div className="aw-tags">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => change(drawn())}>
                    <Shuffle size={15} aria-hidden="true" />
                    {zh ? "换一个" : "Another"}
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" aria-expanded={writing} onClick={() => setWriting((w) => !w)}>
                    <PenLine size={15} aria-hidden="true" />
                    {zh ? "自己出" : "Write one"}
                  </button>
                </div>
              )
            }
          />
        )}
        {canChange && writing && (
          <form
            className="field aw-write"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) change({ t: { zh: text.trim(), en: text.trim() }, own: true });
            }}
          >
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={30} aria-label={zh ? "自己出一个称号" : "Your own title"} placeholder={zh ? "比如：今晚最会点歌" : "e.g. Best playlist tonight"} autoFocus />
            <button type="submit" className="btn btn-primary btn-sm" disabled={!text.trim()}>
              {zh ? "用这个" : "Use it"}
            </button>
          </form>
        )}

        {phase.k === "title" && (
          <>
            <div className="aw-gap" />
            <Cast people={stars} label={zh ? "今晚的人" : "Tonight's people"} />
          </>
        )}

        {phase.k === "pick" && (
          <>
            <p className="aw-ask">{tie ? (zh ? "把一样多的都点上" : "Tap everyone who tied") : zh ? "谁被指得最多？点一下" : "Who got the most fingers? Tap them"}</p>
            <div className="aw-gap" />
            <Cast people={stars} picked={picked} mood="wow" label={zh ? "谁被指得最多" : "Who got the most fingers"} onPick={(id) => (tie ? (sfx.tap(), setPicked((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]))) : crown([id], {}))} />
          </>
        )}

        {holder && (
          <div className="aw-pass" key={holder.id}>
            <Doll star={holder} />
            <p className="aw-pass-lead">{zh ? "把手机交给" : "Hand the phone to"}</p>
            <h2 className="aw-pass-name">{holder.name}</h2>
            <p className="aw-pass-note">
              {phase.k === "pass"
                ? zh ? `一个人偷偷投，${slate.length} 个奖一口气投完` : `Vote in private: all ${slate.length} awards in one go`
                : phase.k === "whisper-pass"
                  ? zh ? "题目只给你一个人看" : "Only you get to see the title"
                  : pen.line({ zh: "喝过了，题目只给你看", en: "You drank: the title is yours alone to read" }, { zh: "罚过了，题目只给你看", en: "You paid: the title is yours alone to read" })}
            </p>
          </div>
        )}

        {ballot && (
          <>
            <ol className="aw-steps" aria-label={zh ? `第 ${ballot.n + 1} 个，共 ${slate.length} 个` : `${ballot.n + 1} of ${slate.length}`}>
              {slate.map((_, i) => (
                <li key={i} className={i < ballot.n || (i === ballot.n && picked.length) ? "is-lit" : ""} />
              ))}
            </ol>
            <p className="aw-ask">{zh ? `${players[ballot.i].name}，这个奖给谁？` : `${players[ballot.i].name}, who gets it?`}</p>
            <div className="aw-gap" />
            <Cast people={stars} picked={picked} off={players[ballot.i].id} label={zh ? "投给谁" : "Your vote"} onPick={cast} />
          </>
        )}

        {phase.k === "doors" && (
          <div className="aw-pass">
            <img className="aw-doors-cup" src="/art/v1/hero/superlatives.webp" alt="" width={576} height={576} />
            <h2 className="aw-pass-name is-wide">{zh ? "投票结束" : "The votes are in"}</h2>
            <p className="aw-pass-note">{zh ? `${slate.length} 个信封封好了，手机放中间，颁奖夜开场` : `${slate.length} envelopes, sealed. Put the phone in the middle: it's showtime`}</p>
          </div>
        )}

        {phase.k === "open" && (() => {
          const t = tally();
          return (
            <Envelope
              key={round}
              ref={envelope}
              label={zh ? "装着得奖人的信封，往上拉开" : "The winner's envelope: pull the card up"}
              hint={zh ? `请 ${host.name} 往上拉` : `${host.name}, pull it up`}
              card={<SlipWinner stars={t.winners.map((id) => star[id])} names={and(t.winners)} />}
              onOut={() => crown(t.winners, t.counts)}
            />
          );
        })()}

        {phase.k === "win" && (
          <WinScene
            winners={phase.winners.map((id) => star[id])}
            names={and(phase.winners)}
            title={tr(award.t)}
            handle={winnerRef}
            said={(() => {
              const f = flavorOf({ winners: phase.winners, counts: phase.counts, voted: mode === "secret" ? players.map((p) => p.id) : [], streak: streak?.n ?? 0, name });
              const others = Object.entries(phase.counts).filter(([id]) => !phase.winners.includes(id)).sort((a, b) => b[1] - a[1]);
              const n = phase.counts[phase.winners[0]];
              return (
                <>
                  {f && <span className={`aw-flavor is-${f.kind}`}>{tr(f.text)}</span>}
                  {!!n && <span>{zh ? `${n} 票` : `${n} vote${n > 1 ? "s" : ""}`}</span>}
                  {others.length > 0 && <span className="is-quiet">{others.slice(0, 4).map(([id, k]) => `${name(id)} ${k}`).join(" · ")}</span>}
                  {!f && !n && <span>{zh ? "请发表获奖感言" : "Acceptance speech, please"}</span>}
                </>
              );
            })()}
          >
            <House ref={house} people={stars.filter((s) => !phase.winners.includes(s.id))} target={winnerRef} label={zh ? "点自己，往台上扔东西" : "Tap yourself to throw something at the stage"} hint={zh ? "点自己的团子，往台上扔花" : "Tap your own dumpling to throw flowers"} onToss={(from) => setThrew((t) => add(t, from))} />
          </WinScene>
        )}

        {phase.k === "ask" && (
          <>
            <p className="aw-ask">{picked[0] ? (zh ? `大声说出来：${name(picked[0])}！` : `Say it out loud: ${name(picked[0])}!`) : zh ? `${players[phase.i].name}，最像谁？` : `${players[phase.i].name}, who does it fit?`}</p>
            <div className="aw-gap" />
            <Cast people={stars} picked={picked} off={players[phase.i].id} label={zh ? "点谁的名" : "Who do you name"} onPick={(id) => (sfx.tap(), haptic(8), setPicked([id]))} />
          </>
        )}

        {(phase.k === "dare" || (phase.k === "peek" && !phase.seen)) && (
          <div className="aw-named">
            <p className="aw-pass-lead">{zh ? `${players[phase.i].name} 说的是` : `${players[phase.i].name} says`}</p>
            <h2 className="aw-pass-name">{zh ? `${name(phase.named)}！` : `${name(phase.named)}!`}</h2>
            <Doll star={star[phase.named]} mood="wow" />
            <p className="aw-ask">{phase.k === "dare" ? pen.line({ zh: "想知道题目吗？喝一口就给你看", en: "Want to know the title? Drink and it's yours" }, { zh: "想知道题目吗？受罚就给你看", en: "Want to know the title? Pay up and it's yours" }) : zh ? "不想知道也行，最后大合照时揭晓" : "Fair enough. It comes out with the group photo"}</p>
          </div>
        )}
        {phase.k === "peek" && phase.seen && (
          <Envelope key={`peek-${round}`} label={zh ? "装着题目的信封，往上拉开" : "The title's envelope: pull the card up"} hint={zh ? "往上拉，偷偷看" : "Pull it up and peek"} card={<SlipTitle main={tr(award.t)} second={award.own ? undefined : zh ? award.t.en : award.t.zh} />} />
        )}

        {phase.k === "ceremony" && <FinaleScene people={stars} last={last} awards={awards} best={bestOf({ ids: players.map((p) => p.id), awards })} tr={tr} zh={zh} onPick={setPoster} />}
        <PosterSheet open={poster !== null} who={poster || null} onWho={(id) => setPoster(id ?? "")} onClose={() => setPoster(null)} night={{ lang: zh ? "zh" : "en", people: stars, titles: last, awards, best: bestOf({ ids: players.map((p) => p.id), awards }) }} mode="one" />
      </Theatre>
      {counting && (
        <Count
          zh={zh}
          onDone={() => {
            setCounting(false);
            setPhase({ k: "pick" });
          }}
        />
      )}
    </GameShell>
  );
}

/** The winner on the podium with the house in front, and paper over all of it as they land. */
export function WinScene({ winners, names, title, handle, said, quiet, children }: { winners: Parameters<typeof Winner>[0]["stars"]; names: string; title: string; handle: React.RefObject<WinnerHandle | null>; said?: React.ReactNode; quiet?: boolean; children?: React.ReactNode }) {
  const paper = usePaper();
  const rain = () => {
    const colors = paperFor(AV_COLORS[winners[0]?.color ?? 0]);
    paper({ count: 80, x: 0, y: 0.72, spread: 34, power: 25, angle: -66, colors });
    paper({ count: 80, x: 1, y: 0.72, spread: 34, power: 25, angle: -114, colors });
  };
  return (
    <>
      <Winner ref={handle} stars={winners} names={names} title={title} said={said} quiet={quiet} onLand={rain} />
      {children}
    </>
  );
}

/** The group photo, with a sign over it. */
function FinaleScene({ people, last, awards, best, tr, zh, onPick }: { people: Star[]; last: ReturnType<typeof lastTitles>; awards: Record<string, Won[]>; best: string[]; tr: (t: T) => string; zh: boolean; onPick: (id: string) => void }) {
  const paper = usePaper();
  useEffect(() => {
    const t = window.setTimeout(() => {
      const colors = paperFor(AV_COLORS[0]);
      paper({ count: 90, x: 0, y: 0.75, spread: 34, power: 26, angle: -66, colors });
      paper({ count: 90, x: 1, y: 0.75, spread: 34, power: 26, angle: -114, colors });
    }, 1900);
    return () => window.clearTimeout(t);
  }, [paper]);
  return (
    <>
      <Sign className="is-small is-line" main={zh ? "今晚的称号" : "Tonight's Titles"} />
      <Finale people={people} titles={last} awards={awards} best={best} tr={tr} onPick={onPick} label={zh ? "每个人今晚的称号" : "Everyone's title tonight"} />
    </>
  );
}
