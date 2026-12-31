import { ArrowLeft, Eye, EyeOff, Flag, ImageDown, Layers, PenLine, RotateCcw, Shuffle, SlidersHorizontal, Undo2, Users } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { deckFor, defaultPacks, freshFirst, heatOf, inTurn, leads, proveOf, TITLE_PACK, TITLES, type Pack } from "../../data/superlatives";
import { allBut, type PenaltyCall } from "../../components/PenaltyStamp";
import { GameShell, usePenalty } from "../../games/GameShell";
import { GameToy } from "../../games/GameToy";
import { Drinkers } from "../../games/rogueDrinkers";
import { Resume, useKeepProgress } from "../../games/Resume";
import { Choice, Toggle } from "../../games/Setup";
import { GAME_BY_ID } from "../../games/registry";
import type { T } from "../../i18n";
import { reduced } from "../../lib/anim";
import { personHue } from "../../lib/people";
import { Deck } from "../../lib/random";
import { haptic, sfx } from "../../lib/sfx";
import { afterTap, Tick } from "../../lib/tick";
import { track } from "../../lib/track";
import { useStaysLit } from "../../lib/wakeLock";
import { usePenaltyText, useStore } from "../../store";
import { tokenMs } from "../../ui/tokenTime";
import { HIDDEN, takeTurns, TOTALS, type Made } from "../../shared/engine/games/superlatives";
import { seatArt, piece, warm, warmNight } from "./art";
import { DOWN, hostTalks, hush, letHostTalk, useHost } from "./host";
import { bestOf, lastTitles, type Won } from "./last";
import { leadIn } from "./lines";
import { meet, metLately } from "./met";
import { useFreshTapGuard, useTopOfMoment } from "./moment";
import { Cast, Doll, type Star } from "./night/Cast";
import { hatArt } from "./night/Hat";
import { Count } from "./night/Count";
import { Envelope, type EnvelopeHandle } from "./night/Envelope";
import { House, type HouseHandle } from "./night/House";
import { Sign } from "./night/Sign";
import { SlipTitle, SlipWinner } from "./night/Slip";
import { Theatre, type Scene } from "./night/Theatre";
import type { WinnerHandle } from "./night/Winner";
import { OursPill, OursRow, OursSheet } from "./Ours";
import { useOursAi } from "./oursAi";
import { Packs, packsSay } from "./Packs";
import { FrontRow, nameless, useWhosHere } from "./People";
import { PosterSheet } from "./PosterSheet";
import { Offer, ProveScene, proveWords } from "./Prove";
import { Retune, samePacks, type Taste } from "./Retune";
import { modeName, modeNote, Rules, type Mode } from "./Rules";
import { play } from "./sounds";
import { askLine, BigName, drinksFor, FinaleScene, hitBy, Named, payLine, Said, tellTitle, Told, WinScene } from "./parts";
import { onward, Parting, WrapRow } from "./Wrap";
import "../../styles/party.css";

type Tally = Record<string, number>;
type Streak = { id: string; n: number } | null;

/**
 * One phone, three ways to hand out the awards.
 *
 * 一起指 (point): title (the sign comes down), three beats and everyone points, pick (tap whoever got the
 * most fingers), win (and back to pick, if that was the wrong one).
 * 悄悄投 (secret): the phone goes round once: pass (the curtain, to a voter), ballot (every award of the
 * set, one after the other). Then doors, and the show: open (pull the winner out of the envelope), win.
 * 偷偷问 (whisper): whisper-pass, ask (the asker alone reads the title and names someone), dare (they pay
 * to see it, or pass), peek-pass, peek (they pull the title out, alone).
 * All end in the ceremony. `who` has the phone (by id: somebody can come, go or change places in the middle of it),
 * `n` is an award of the set.
 */
type Phase =
  | { k: "setup" }
  | { k: "title" }
  | { k: "pick" }
  | { k: "pass"; who: string }
  | { k: "ballot"; who: string; n: number }
  | { k: "doors" }
  | { k: "open" }
  | { k: "win"; winners: string[]; counts: Tally; /** the run of wins before this one, for a tap that is taken back */ was?: Streak; /** AI 写你们的奖: who it was about has been said */ told?: boolean }
  | { k: "whisper-pass"; who: string }
  | { k: "ask"; who: string }
  | { k: "dare"; who: string; named: string }
  | { k: "peek-pass"; who: string; named: string }
  | { k: "peek"; who: string; named: string; seen: boolean }
  | { k: "ceremony" };

/** `own`: the table wrote it; `ours`: the AI did, about one of them (or about them all: null) */
type Titled = { t: T; own?: boolean; ours?: { about: string | null } };
type Kept = {
  mode: Mode;
  /** picked in the middle of the night, for the awards after this one */
  soon?: Mode | null;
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
  /** how often each of them proved it on the spot (来真的) */
  proved?: Tally;
  streak: Streak;
  cards: number[];
  /** this moment's penalty has landed: a game picked up later doesn't take it twice */
  paid: boolean;
  /** who went home with a trophy: they are still in the photograph */
  gone?: Star[];
  /** AI 写你们的奖: what is still to come of them (null: one of the packs' in between), and whether they were written for 全家模式 */
  ours?: { left: (Made | null)[]; family: boolean };
};
/** (a game kept before 2026-12-24 says whose turn it is by their place at the table) */
const byName = (phase: Phase, people: { id: string }[]): Phase => ("i" in phase ? ({ ...phase, who: people[(phase as { i: number }).i]?.id ?? people[0]?.id } as Phase) : phase);

/** fewer than this, and there is nobody to choose between */
const LEAST = GAME_BY_ID.superlatives.solo?.min ?? 3;
/** ms for the house curtain to close (night.css, .aw-drapes) */
const CURTAIN = 540;

export function Superlatives({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="superlatives" version={2}>
      {(saved) => <SuperGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

const add = (t: Tally, id: string, n = 1): Tally => ({ ...t, [id]: (t[id] ?? 0) + n });

/**
 * The packs in play, shuffled. The titles of `turns` (the 18+ packs, else 年终盘点; in the middle of a night, the packs
 * just picked) come every other time, the first one too, so that a table that asked for them meets them; the ones tonight has `had` stay
 * out, and the ones this phone met on other nights come last.
 */
function deckOf(packs: readonly Pack[], family: boolean, turns: readonly string[] = leads(packs), had?: ReadonlySet<string>): Deck<T> {
  const places = deckFor(packs, family);
  const d = new Deck<T>(places.map((i) => TITLES[i]));
  const left = had ? d.keep().filter((k) => !had.has(TITLES[places[k]].zh)) : [];
  const cards = freshFirst(left.length ? left : d.keep(), metLately().map((i) => places.indexOf(i)));
  d.restore(inTurn(cards, (k) => turns.includes(TITLE_PACK[places[k]])));
  return d;
}

function SuperGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, lang, family, sound, ui } = useStore();
  const zh = lang === "zh";
  const tr = (t: T) => (zh ? t.zh : t.en);
  const [packs, setPacks] = useState<Pack[]>(saved?.packs ?? defaultPacks(family));
  const [firstDeck] = useState(() => {
    const d = deckOf(packs, family);
    if (saved) d.restore(saved.cards);
    return d;
  });
  const deck = useRef(firstDeck);
  /** the titles tonight has met: other packs in the middle of it don't bring them back */
  const had = useRef(new Set(saved ? [saved.title.t, ...saved.slate.map((x) => x.t), ...Object.values(saved.awards).flat()].map((t) => t.zh) : []));
  /** AI 写你们的奖: titles about the people here, before the packs' (what was written for a table without children isn't for one with them) */
  const ours = useRef<(Made | null)[]>(saved?.ours && (saved.ours.family || !family) ? saved.ours.left : []);
  const oursFor = useRef(saved?.ours?.family ?? family);
  const drawn = (): Titled => {
    while (ours.current.length) {
      const next = ours.current.shift();
      if (!next) break;
      const { about, ...t } = next;
      // (whoever has gone home takes theirs along)
      if (!about || players.some((p) => p.id === about)) return { t, ours: { about } };
    }
    const { card } = deck.current.draw();
    had.current.add(card.zh);
    return { t: card };
  };
  const [mode, setMode] = useState<Mode>(saved?.mode ?? "point");
  const [soon, setSoon] = useState<Mode | null>(saved?.soon ?? null);
  /** the sheet with the packs and the way to play, in the middle of the night or at its end */
  const [retune, setRetune] = useState(false);
  const [total, setTotal] = useState(saved?.total ?? 5);
  const [round, setRound] = useState(saved?.round ?? 1);
  const [title, setTitle] = useState<Titled>(() => saved?.title ?? drawn());
  const [slate, setSlate] = useState<Titled[]>(saved?.slate ?? []);
  const [first, setFirst] = useState(saved?.first ?? 1);
  const [ballots, setBallots] = useState<Record<string, string[]>>(saved?.ballots ?? {});
  const [phase, setPhase] = useState<Phase>(saved ? byName(saved.phase, players) : { k: "setup" });
  const [awards, setAwards] = useState<Record<string, Won[]>>(saved?.awards ?? {});
  const [hits, setHits] = useState<Tally>(saved?.hits ?? {});
  const [nods, setNods] = useState<Tally>(saved?.nods ?? {});
  const [threw, setThrew] = useState<Tally>(saved?.threw ?? {});
  const [proved, setProved] = useState<Tally>(saved?.proved ?? {});
  const [streak, setStreak] = useState<Streak>(saved?.streak ?? null);
  const [paid, setPaid] = useState(saved?.paid ?? false);

  const ai = useOursAi();
  /** the sheet where they say a line about each of them */
  const [asking, setAsking] = useState(false);
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const [counting, setCounting] = useState(false);
  /** whoever is lit up on the stage before the button says so (a tie, the last vote, a name to say) */
  const [picked, setPicked] = useState<string[]>([]);
  const [tie, setTie] = useState(false);
  /** 来真的: the winners are at it, instead of drinking */
  const [proving, setProving] = useState(false);
  /** 收场 has been tapped once: the foot asks whether the photograph really is next */
  const [sure, setSure] = useState(false);
  /** the envelope's seal is broken: the button that would open it says the line instead */
  const [unsealed, setUnsealed] = useState(false);
  /** the curtain is on its way across, with something changing behind it */
  const [covering, setCovering] = useState(false);
  /** whose picture the sheet shows; "" is everyone's */
  const [poster, setPoster] = useState<string | null>(null);
  const [talks, setTalks] = useState(hostTalks);
  const mc = useHost(sound && talks, lang);

  const penalty = usePenalty();
  const pen = usePenaltyText();
  // (the color and the hat they have on the home page, lib/crowd.ts)
  const stars: Star[] = useMemo(() => players.map((p, i) => ({ id: p.id, name: p.name, color: personHue(i), hat: p.h })), [players]);
  // (and everybody who was here tonight: whoever went home keeps their name, their colour and their hat)
  const everyone = useRef<Record<string, Star>>(Object.fromEntries((saved?.gone ?? []).map((s) => [s.id, s])));
  const star = useMemo(() => (everyone.current = { ...everyone.current, ...Object.fromEntries(stars.map((s) => [s.id, s])) }), [stars]);
  const name = (id: string) => star[id]?.name ?? "?";
  const and = (ids: string[]) => ids.map(name).join(zh ? "、" : " & ");
  const here = (id: string) => players.some((p) => p.id === id);
  /** the photograph: everyone at the table, and whoever left with a trophy */
  const gone = Object.keys(awards).filter((id) => awards[id].length > 0 && !here(id) && star[id]);
  const crew = [...stars, ...gone.map((id) => star[id])];

  // Private screens (a ballot, a title only one may read) come back as the curtain before them.
  const keptPhase: Phase = phase.k === "ballot" ? { k: "pass", who: phase.who } : phase.k === "ask" ? { k: "whisper-pass", who: phase.who } : phase.k === "peek" && phase.seen ? { k: "peek-pass", who: phase.who, named: phase.named } : phase;
  useKeepProgress<Kept>({ mode, soon, total, round, packs, phase: keptPhase, title, slate, first, ballots, awards, hits, nods, threw, proved, streak, cards: deck.current.keep(), paid, gone: gone.map((id) => star[id]), ours: { left: ours.current, family: oursFor.current } }, phase.k !== "setup" && phase.k !== "ceremony");
  // (it lies in the middle of the table while somebody makes their speech: an iPhone left alone goes dark after half a minute, and then asks for its owner's face)
  useStaysLit(phase.k !== "setup", phase.k === "ceremony" ? 3 : 10);

  // the pictures of the next moment are asked for in this one
  useEffect(() => {
    ["stage-tall", "sign", "sign-0", "sign-1", "drape"].forEach((n) => warm(piece(n)));
    stars.forEach((s) => {
      (["idle", "wow", "cheer"] as const).forEach((m) => warm(seatArt(s.color, m)));
      if (s.hat) warm(hatArt(s.hat));
    });
  }, [stars]);
  useEffect(() => {
    if (phase.k !== "setup") warmNight(stars.map((s) => s.color));
  }, [phase.k, stars]);

  /* ---------------------------------------------------------------- the host's voice */
  const read = useRef(0);
  /** the title, as its sign comes down (not on a ballot, or to someone who is to read it alone) */
  const announce = () => {
    if (phase.k !== "title" && phase.k !== "open") return;
    mc.say([leadIn({ round, total, year: packs.includes("year"), again: read.current === round }), award.own || award.ours ? null : award.t], DOWN);
    read.current = round;
  };
  const crowd = phase.k === "win" ? phase.winners.length : 0;
  useEffect(() => {
    if (phase.k === "setup") mc.ready([packs.includes("year") ? "year" : "welcome", title.t]);
    // (pointed at, everybody knows already: no wait for a name)
    if (crowd) mc.say([crowd > 1 ? "tie" : "won"], 1700);
    if (phase.k === "doors") mc.ready(slate.filter((x) => !x.own && !x.ours).map((x) => x.t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mc, phase.k, round, crowd, title]);

  const moment = phase.k === "ballot" ? `ballot:${phase.who}:${phase.n}` : "who" in phase ? `${phase.k}:${phase.who}` : `${phase.k}:${phase.k === "win" || phase.k === "open" || phase.k === "title" ? round : 0}`;
  const body = useRef<HTMLDivElement>(null);
  useTopOfMoment(moment, body);
  const { fresh, guard } = useFreshTapGuard(`${moment}${paid ? "+" : ""}${sure ? "?" : ""}${proving ? "!" : ""}${phase.k === "win" && phase.told ? "=" : ""}`);
  useEffect(() => setSure(false), [moment]);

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
    setUnsealed(false);
    setPaid(false);
    setPicked([]);
    setTie(false);
    setProving(false);
    setWriting(false);
    setText("");
  };

  /** Awards `from` to `upTo`, chosen this way, with `dealt` for the first of them. */
  const open = (from: number, upTo: number, m: Mode, dealt: Titled) => {
    clean();
    setMode(m);
    setSoon(null);
    setRound(from);
    setTotal(upTo);
    if (m === "secret") {
      setSlate([dealt, ...Array.from({ length: upTo - from }, drawn)]);
      setFirst(from);
      setBallots({});
      setPhase({ k: "pass", who: players[0].id });
      return;
    }
    setTitle(dealt);
    setPhase(m === "whisper" ? { k: "whisper-pass", who: players[0].id } : { k: "title" });
  };
  /** the curtain is shut already: it only has to open (and the first title is dealt) */
  const begin = () => {
    sfx.showtime();
    open(1, total, mode, title);
  };
  /** The same in the middle of the night, or at its end: the curtain goes across, and opens on it. */
  const restage = (from: number, upTo: number, m: Mode) => {
    const dealt = drawn();
    behind(() => open(from, upTo, m, dealt));
  };

  /** Other packs at the setup: a new deck from them. */
  const pickPacks = (next: Pack[]) => {
    // (one about them that nobody has seen yet is still the first)
    if (title.ours) ours.current.unshift({ ...title.t, about: title.ours.about });
    setPacks(next);
    had.current.clear();
    deck.current = deckOf(next, family);
    setTitle(drawn());
  };
  /** Other packs in the middle of the night: the new ones in turn with the rest, and nothing tonight has had already. */
  const takePacks = (next: Pack[]) => {
    const fresh = next.filter((p) => !packs.includes(p));
    setPacks(next);
    // (they were asked for: what is left of those about the people here takes turns with them)
    ours.current = takeTurns(ours.current);
    deck.current = deckOf(next, family, fresh.length ? fresh : undefined, had.current);
  };

  /* ---------------------------------------------------------------- the title on the sign */
  const ballot = phase.k === "ballot" ? phase : null;
  const award = mode === "secret" && slate.length ? slate[ballot ? ballot.n : Math.min(slate.length - 1, Math.max(0, round - first))] : title;
  // (met on this phone: the next night starts with others)
  const onSign = phase.k === "title" || phase.k === "ballot" || phase.k === "ask" ? award.t : null;
  useEffect(() => {
    if (onSign) meet(onSign);
  }, [onSign]);
  /** the title can still change: nobody has voted on it, pointed at anyone, or named anyone for it */
  const canChange = phase.k === "title" || phase.k === "ask" || (!!ballot && Object.keys(ballots).every((id) => id === ballot.who));
  const change = (next: Titled) => {
    if (ballot) setSlate((s) => s.map((x, i) => (i === ballot.n ? next : x)));
    else setTitle(next);
    setPicked([]);
    setWriting(false);
    setText("");
  };

  /** nobody has voted, pointed or named anyone since this award (悄悄投: this set) came up: it can still become another kind */
  const untouched = phase.k === "title" || phase.k === "ask" || phase.k === "whisper-pass" || ((phase.k === "pass" || !!ballot) && !Object.keys(ballots).length);
  /** The sheet is done with, in the middle of the night: at once where nobody has voted, else from the next award (a set being voted on: after it). */
  const retuned = (to: Taste) => {
    setRetune(false);
    const others = !samePacks(to.packs, packs);
    if (untouched && (others || to.mode !== mode)) {
      // (what is up gives way: one about somebody here is kept, for after the others)
      const up = (mode === "secret" ? slate : [title]).flatMap((x) => (x.ours ? [{ ...x.t, about: x.ours.about }] : []));
      if (up.length) ours.current = [...(ours.current.length ? ours.current : [null]), ...up];
    }
    if (others) takePacks(to.packs);
    if (to.mode !== mode && untouched) return restage(mode === "secret" ? first : round, total, to.mode);
    setSoon(to.mode === mode ? null : to.mode);
    if (!others || !untouched) return;
    if (mode !== "secret") return change(drawn());
    setSlate(slate.map(drawn));
    setPicked([]);
  };

  /** AI 写你们的奖: they come next, instead of what was left of the last ones; at once if nobody has voted yet. Before the show, everybody who was spoken of gets one. */
  const [, redraw] = useState(0);
  const takeOurs = (made: Made[], spoken: number) => {
    ours.current = [...made];
    oursFor.current = family;
    redraw((n) => n + 1);
    if (phase.k === "setup") {
      setTitle(drawn());
      const enough = TOTALS.find((n) => n >= spoken) ?? total;
      if (enough > total) return setTotal(enough), enough;
    } else if (untouched) {
      if (mode === "secret") setSlate(slate.map(drawn)), setPicked([]);
      else change(drawn());
    }
  };
  /** what of them is still to come (before the show, the one behind the curtain too) */
  const waiting = ours.current.filter(Boolean).length + (phase.k === "setup" && title.ours ? 1 : 0);
  /** (from another sheet, which goes first) */
  const askAbout = (leave: () => void) => {
    leave();
    window.setTimeout(() => setAsking(true), tokenMs("--dur-exit") + 20);
  };

  /* ---------------------------------------------------------------- the award */
  /** Award `r` is theirs, and what its votes say of everyone is added to the night. */
  const give = (r: number, title: T, winners: string[], counts: Tally) => {
    const won: Won = { ...title, n: winners.length ? counts[winners[0]] : undefined };
    setAwards((a) => ({ ...a, ...Object.fromEntries(winners.map((w) => [w, [...(a[w] ?? []), won]])) }));
    if (mode !== "secret") return;
    setNods((x) => Object.entries(counts).reduce((t, [id, k]) => add(t, id, k), x));
    setHits((x) => Object.keys(ballots).reduce((t, id) => (winners.includes(ballots[id][r - first]) ? add(t, id) : t), x));
  };
  const crown = (winners: string[], counts: Tally) => {
    give(round, award.t, winners, counts);
    const one = winners.length === 1 ? winners[0] : null;
    setStreak((s) => (one ? { id: one, n: s?.id === one ? s.n + 1 : 1 } : null));
    setPaid(false);
    setPicked([]);
    setTie(false);
    setPhase({ k: "win", winners, counts, was: streak });
  };
  /** 一起指: a thumb landed on the wrong one. The award comes off their shelf, and the table taps again. */
  const takeBack = () => {
    if (phase.k !== "win") return;
    hush();
    setAwards((a) => ({ ...a, ...Object.fromEntries(phase.winners.map((w) => [w, (a[w] ?? []).slice(0, -1)])) }));
    setStreak(phase.was ?? null);
    setPhase({ k: "pick" });
  };

  /** 悄悄投: how the votes fell for an award (the one on now). Whoever has gone home since can't come up for it, unless nobody else got a vote. */
  const tally = (r = round) => {
    const all: Tally = {};
    for (const b of Object.values(ballots)) if (b[r - first]) all[b[r - first]] = (all[b[r - first]] ?? 0) + 1;
    const in_ = Object.keys(all).filter(here);
    const counts: Tally = in_.length ? Object.fromEntries(in_.map((id) => [id, all[id]])) : all;
    const top = Math.max(0, ...Object.values(counts));
    return { counts, winners: Object.keys(counts).filter((id) => counts[id] === top) };
  };

  /** The curtain goes across and opens on the photograph; behind it, whatever is still to be settled. */
  const finish = (settle?: () => void) => {
    // (over the closing curtain: the flash goes as they finish)
    mc.say(["photo"]);
    behind(() => {
      clean();
      settle?.();
      setPhase({ k: "ceremony" });
      sfx.win();
    });
  };
  /** awards that are somebody's, the one on the stage now with them */
  const given = phase.k === "win" || phase.k === "ceremony" || "named" in phase ? round : round - 1;
  /** 悄悄投: envelopes still to be opened, with everybody's vote in them */
  const sealed = mode === "secret" && (phase.k === "doors" || phase.k === "open" || phase.k === "win") ? total - given : 0;
  /** the night can end here: something for the photograph, and an award left that it would come before */
  const canWrap = phase.k !== "setup" && phase.k !== "ceremony" && given < total && given + sealed > 0;
  /** 收场: the photograph now. A title nobody has won yet goes; the envelopes everybody has voted on are opened for it. */
  const wrap = () => {
    // (a second tap on a sheet that is on its way out: the curtain is closing already)
    if (covering) return;
    setRetune(false);
    read.current = 0;
    finish(() => {
      for (let r = given + 1; r <= given + sealed; r++) {
        const t = tally(r);
        give(r, slate[r - first].t, t.winners, t.counts);
      }
      if (sealed) setStreak(null);
      setRound(given + sealed);
      setTotal(given + sealed);
    });
  };
  const next = () => {
    if (round >= total) return finish();
    // (悄悄投's set is voted on already: another way to play waits until it is through)
    if (soon && mode !== "secret") return restage(round + 1, total, soon);
    clean();
    setRound(round + 1);
    if (mode === "secret") setPhase({ k: "open" });
    else {
      setTitle(drawn());
      setPhase({ k: "title" });
    }
  };
  const more = (to: Taste, n: number) => {
    setRetune(false);
    track("again", "superlatives", "one");
    if (!samePacks(to.packs, packs)) takePacks(to.packs);
    restage(round + 1, round + n, to.mode);
  };

  /** The winners' sip (or whatever this table does), then on: to the next award, or (收场, on the stamp itself) to the photograph. */
  const early = useRef(false);
  const pay = (winners: string[], how: Pick<PenaltyCall, "kind" | "note"> = { kind: "sip", note: tr(award.t) }) => {
    hush();
    setPaid(true);
    early.current = false;
    penalty.show({ who: winners.map(name), ...how }, () => (early.current ? wrap() : next()));
  };
  /** 来真的, over: they did it, and everybody else drinks; or they didn't (dare), and it is two sips */
  const judged = (winners: string[], did: boolean) => {
    setProving(false);
    if (!did) {
      sfx.sadTrombone(0.7);
      return pay(winners, { kind: "two", note: tr(award.t) });
    }
    setProved((t) => winners.reduce((x, id) => add(x, id), t));
    sfx.cheer();
    const rest = players.map((p) => p.id).filter((id) => !winners.includes(id));
    // (everybody was up there: nobody is left to drink)
    if (!rest.length) return next();
    pay(rest, { kind: "sip", note: pen.line({ zh: `${and(winners)} 来真的了，全场陪一口`, en: `${and(winners)} proved it. Everyone else drinks` }, { zh: `${and(winners)} 来真的了，别人受罚`, en: `${and(winners)} proved it. A penalty for everyone else` }) });
  };
  const toast = () => {
    hush();
    setPaid(true);
    penalty.show({ who: [], kind: "everyone", note: pen.line({ zh: "颁奖夜，全场干杯", en: "Awards night: everyone drinks" }, { zh: "颁奖夜，全场一起来", en: "Awards night: everyone joins in" }) });
  };

  /* ---------------------------------------------------------------- 悄悄投 */
  const cast = (to: string) => {
    if (!ballot) return;
    const lastOne = ballot.n + 1 >= slate.length;
    sfx.tap();
    haptic(10);
    setPicked([to]);
    setBallots((b) => ({ ...b, [ballot.who]: Object.assign([...(b[ballot.who] ?? [])], { [ballot.n]: to }) }));
    // the last one waits for "done": it is also where the phone changes hands
    window.clearTimeout(hop.current);
    if (!lastOne) hop.current = window.setTimeout(() => turnTo(ballot.who, ballot.n + 1), reduced() ? 0 : 330);
  };
  const hop = useRef(0);
  useEffect(() => () => window.clearTimeout(hop.current), []);
  /** `who` at award `n`, with whoever they had picked for it, if they have been there. */
  const turnTo = (who: string, n: number) => {
    window.clearTimeout(hop.current);
    const had = ballots[who]?.[n];
    setPicked(had ? [had] : []);
    setWriting(false);
    setPhase({ k: "ballot", who, n });
  };
  /** Whoever has this set still to vote on, as they sit (somebody late comes last); `but` has just done it. */
  const toVote = (but?: string) => players.find((p) => p.id !== but && slate.some((_, n) => !ballots[p.id]?.[n]));
  const handTo = (p?: { id: string }) => {
    setPicked([]);
    setPhase(p ? { k: "pass", who: p.id } : { k: "doors" });
  };

  /* ---------------------------------------------------------------- 偷偷问 */
  /** the asker said a name out loud; the title goes on that shelf, seen or not */
  const nameOut = (who: string, named: string) => {
    setAwards((a) => ({ ...a, [named]: [...(a[named] ?? []), { ...award.t, by: who }] }));
    setPicked([]);
    setPhase({ k: "dare", who, named });
  };
  const look = (who: string, named: string) =>
    penalty.show({ who: [name(named)], kind: "sip", note: pen.line({ zh: "偷偷问：喝一口看题", en: "Paranoia: a sip to see it" }, { zh: "偷偷问：受罚才能看题", en: "Paranoia: the penalty buys a look" }) }, () => setPhase({ k: "peek-pass", who, named }));
  const nextAsk = (named: string) => {
    if (round >= total) return finish();
    if (soon) return restage(round + 1, total, soon);
    clean();
    setRound(round + 1);
    setTitle(drawn());
    setPhase({ k: "whisper-pass", who: here(named) ? named : players[0].id });
  };

  /* ---------------------------------------------------------------- 谁来了, in the middle of it */
  const whos = useWhosHere();
  const table = players.map((p) => p.id).join();
  /** Somebody went home, and it was their turn, or their name on the stage: on without them. */
  useEffect(() => {
    setPicked((x) => (x.every(here) ? x : x.filter(here)));
    if ((phase.k === "pass" || phase.k === "ballot") && !here(phase.who)) handTo(toVote());
    else if ((phase.k === "whisper-pass" || phase.k === "ask") && !here(phase.who)) setPhase({ k: "whisper-pass", who: players[0].id });
    else if ((phase.k === "dare" || phase.k === "peek-pass") && !here(phase.named)) setPhase({ k: "peek", who: phase.who, named: phase.named, seen: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table]);

  /* ---------------------------------------------------------------- what the room looks like */
  const envelope = useRef<EnvelopeHandle>(null);
  const winnerRef = useRef<WinnerHandle>(null);
  const house = useRef<HouseHandle>(null);
  const curtained = phase.k === "setup" || phase.k === "pass" || phase.k === "whisper-pass" || phase.k === "peek-pass" || phase.k === "doors";
  const scene: Scene = phase.k === "setup" ? "wait" : curtained ? "shut" : phase.k === "ballot" || phase.k === "ask" ? "ballot" : phase.k === "open" || phase.k === "peek" ? "open" : phase.k === "win" ? "win" : phase.k === "ceremony" ? "photo" : phase.k === "pick" ? "pick" : phase.k === "dare" ? "hush" : "title";
  // (偷偷问: who said it was them, by the name they have now; a game kept before 2026-12-24 has the name itself)
  const shelves = useMemo(() => Object.fromEntries(Object.entries(awards).map(([id, list]) => [id, list.map((a) => (a.by ? { ...a, by: star[a.by]?.name ?? a.by } : a))])), [awards, star]);
  const last = lastTitles({ ids: crew.map((p) => p.id), awards: shelves, hits, nods, threw, proved, rounds: round });
  const best = bestOf({ ids: crew.map((p) => p.id), awards });

  const btn = (label: React.ReactNode, run: () => void, o: { off?: boolean; ghost?: boolean; stamp?: boolean; cls?: string } = {}) => (
    <button type="button" className={`btn ${o.ghost ? "btn-ghost" : o.stamp ? "btn-moon stamp-done" : "btn-primary"} btn-lg ${o.cls ?? ""}`} disabled={o.off} aria-disabled={fresh || covering || undefined} onClick={guard(() => !covering && afterTap(run))}>
      {label}
      <Tick />
    </button>
  );
  /** on to the next award, or 收场 beside it while the night can end here */
  const goOn = (go: React.ReactNode, run: () => void) => (canWrap ? onward({ btn, zh, sure, ask: () => setSure(true), go, next: run, wrap, sealed }) : btn(go, run));
  const holder = phase.k === "peek-pass" ? star[phase.named] : phase.k === "pass" || phase.k === "whisper-pass" ? star[phase.who] : null;
  // the sign waits for the curtain it comes down behind
  const wasShut = useRef(true);
  const late = wasShut.current ? 0.3 : 0;
  useEffect(() => {
    wasShut.current = curtained || covering;
  });
  /** whoever opens tonight's envelopes, in turn round the table */
  const host = stars[(round - 1) % stars.length];

  /** 来真的: what whoever won this title can do about it, until they have drunk or done it */
  const dare = phase.k === "win" && !paid && !award.own && !award.ours ? proveOf(award.t) : null;
  const saying = proveWords(zh, pen.isCustom);
  /** AI 写你们的奖: who the award on the stage was written about, if they are still here; told once the winner has had their moment */
  const about = phase.k === "win" && award.ours?.about && here(award.ours.about) ? award.ours.about : null;
  const told = phase.k === "win" && !!phase.told && !!about;
  const drinks = phase.k === "win" ? drinksFor(phase.winners, about) : [];
  const tell = () => {
    if (phase.k !== "win" || !about) return;
    setPhase({ ...phase, told: true });
    tellTitle(hitBy(phase.winners, about));
  };

  /** 悄悄投: who gets the phone after the one who has it */
  const after = ballot ? toVote(ballot.who) : undefined;
  /** too few to choose between: at the start, or because the others went home with an award still to give */
  const short = (phase.k === "setup" ? LEAST : phase.k === "win" || phase.k === "ceremony" ? 0 : 2) - players.length;
  const actions =
    short > 0 ? (
      btn(zh ? `还差 ${short} 个人` : `${short} more to go`, () => whos.ask())
    ) : phase.k === "setup" ? (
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
        <>
          {btn(
            <>
              <RotateCcw size={18} aria-hidden="true" /> {zh ? "再数一次" : "Count again"}
            </>,
            () => setCounting(true),
            { ghost: true },
          )}
          {btn(
            <>
              <Users size={18} aria-hidden="true" /> {zh ? "平手" : "It's a tie"}
            </>,
            () => setTie(true),
            { ghost: true },
          )}
        </>
      )
    ) : phase.k === "pass" || phase.k === "whisper-pass" ? (
      btn(zh ? `我是 ${name(phase.who)}` : `I'm ${name(phase.who)}`, () => (phase.k === "pass" ? turnTo(phase.who, Math.min(slate.length - 1, ballots[phase.who]?.length ?? 0)) : setPhase({ k: "ask", who: phase.who })))
    ) : ballot ? (
      ballot.n + 1 >= slate.length ? (
        <>
          {ballot.n > 0 && btn(<ArrowLeft size={20} aria-label={zh ? "上一个奖" : "The one before"} />, () => turnTo(ballot.who, ballot.n - 1), { ghost: true, cls: "aw-step-back" })}
          {btn(after ? (zh ? `投完了，交给 ${after.name}` : `Done. Over to ${after.name}`) : zh ? "投完了" : "All done", () => handTo(after), { off: !picked.length })}
        </>
      ) : ballot.n > 0 ? (
        btn(
          <>
            <ArrowLeft size={18} aria-hidden="true" /> {zh ? "改上一个" : "Change the last one"}
          </>,
          () => turnTo(ballot.who, ballot.n - 1),
          { ghost: true },
        )
      ) : (
        // (as tall as the button that takes its place: nobody on the stage moves between two awards)
        <p className="aw-foot-note">{zh ? "点一下就投，投错了能改" : "One tap votes. You can change it"}</p>
      )
    ) : phase.k === "doors" ? (
      btn(zh ? "拉开大幕" : "Raise the curtain", () => {
        sfx.showtime();
        setPhase({ k: "open" });
      })
    ) : phase.k === "open" ? (
      unsealed ? (
        <p className="aw-foot-note is-loud">{zh ? "得奖的是……" : "And the award goes to…"}</p>
      ) : (
        btn(zh ? "拆开" : "Open it", () => envelope.current?.open(), { ghost: true })
      )
    ) : phase.k === "win" ? (
      paid ? (
        goOn(round >= total ? (zh ? "全场大合照" : "The group photo") : zh ? "下一个奖" : "Next award", next)
      ) : (
        <>
          {mode === "point" &&
            !proving &&
            (dare
              ? btn(<Undo2 size={20} aria-label={zh ? "点错了" : "Wrong one"} />, takeBack, { ghost: true, cls: "aw-step-back" })
              : btn(
                  <>
                    <Undo2 size={18} aria-hidden="true" /> {zh ? "点错了" : "Wrong one"}
                  </>,
                  takeBack,
                  { ghost: true, cls: "aw-wrap" },
                ))}
          {dare && btn(proving ? saying.failed : saying.no, () => judged(phase.winners, false), { ghost: true })}
          {dare && btn(proving ? saying.done : saying.yes, () => (proving ? judged(phase.winners, true) : (hush(), sfx.showtime(), setProving(true))))}
          {!dare && (about && !told ? btn(zh ? "写的到底是谁？" : "Who was it about?", tell) : btn(payLine(and(drinks), drinks.length, zh, pen.isCustom), () => pay(drinks)))}
        </>
      )
    ) : phase.k === "ask" ? (
      btn(picked[0] ? (zh ? `说出来了：${name(picked[0])}！` : `Said it: ${name(picked[0])}!`) : zh ? "先点一个人" : "Pick someone first", () => nameOut(phase.who, picked[0]), { off: !picked[0] })
    ) : phase.k === "dare" ? (
      <>
        {btn(
          <>
            <EyeOff size={18} aria-hidden="true" /> {zh ? "不看" : "Pass"}
          </>,
          () => setPhase({ k: "peek", who: phase.who, named: phase.named, seen: false }),
          { ghost: true },
        )}
        {btn(
          <>
            <Eye size={18} aria-hidden="true" /> {pen.line({ zh: "喝一口看题", en: "I'll drink" }, { zh: "受罚看题", en: "I'll pay" })}
          </>,
          () => look(phase.who, phase.named),
        )}
      </>
    ) : phase.k === "peek-pass" ? (
      btn(zh ? `我是 ${name(phase.named)}` : `I'm ${name(phase.named)}`, () => setPhase({ k: "peek", who: phase.who, named: phase.named, seen: true }))
    ) : phase.k === "peek" ? (
      goOn(round >= total ? (zh ? "全场大合照" : "The group photo") : phase.seen ? (zh ? "看完了，下一题我来问" : "Done. My turn to ask") : askLine(name(phase.named), zh), () => nextAsk(phase.named))
    ) : (
      <>
        {btn(
          <>
            <ImageDown size={18} aria-hidden="true" /> {zh ? "存合照" : "Photo"}
          </>,
          () => setPoster(""),
          { ghost: true },
        )}
        {paid ? btn(zh ? "再来几个奖" : "More awards", () => setRetune(true)) : btn(pen.line({ zh: "全场干杯", en: "Cheers, all" }, { zh: "全场一起来", en: "All together" }), toast)}
      </>
    );

  const announcer = <Toggle label={zh ? "主持人念称号" : "Announcer"} note={heatOf(packs) ? (zh ? "18+ 的称号也大声念出来" : "Reads the 18+ titles out loud too") : zh ? "念给大家听，不用凑过来看" : "Reads every title out, so nobody has to lean in"} on={talks} onChange={(on) => (letHostTalk(on), setTalks(on))} />;
  const setup =
    phase.k === "setup"
      ? {
          says: [modeName(mode, zh), zh ? `${total} 个奖` : `${total} awards`, packsSay(packs, family, zh)],
          children: (close: () => void) => (
            <>
              <Choice label={zh ? "怎么评" : "How to choose"} value={mode} onPick={setMode} note={modeNote(mode, zh, pen.isCustom)} options={(["point", "secret", "whisper"] as const).map((m) => ({ value: m, label: modeName(m, zh) }))} />
              <Choice label={zh ? "几个奖" : "How many awards"} value={total} onPick={setTotal} options={[5, 8, 12].map((n) => ({ value: n, label: n }))} />
              <Packs family={family} picked={packs} onChange={pickPacks} />
              <OursRow ai={ai} zh={zh} waiting={waiting} onOpen={() => askAbout(close)} />
              {announcer}
            </>
          ),
        }
      : undefined;

  const wrapping = canWrap ? { zh, given, left: total - given, sealed, go: wrap } : null;
  /** the winners' stamp is the pause between two awards here (what it goes on to starts by itself): 收场 stands on it */
  const onStamp =
    wrapping && phase.k === "win" && penalty.call ? (
      <div className="aw-after">
        {onward({
          btn: (label, run, o) => btn(label, run, { ...o, stamp: true }),
          zh,
          sure,
          ask: () => setSure(true),
          go: ui("continue"),
          next: penalty.done,
          stay: ui("continue"),
          wrap: () => {
            early.current = true;
            penalty.done();
          },
          sealed,
        })}
      </div>
    ) : undefined;
  // (a stamp hands the keyboard its first button: here too that is the one that goes on)
  const stamped = !!onStamp;
  useEffect(() => {
    if (stamped) document.querySelector<HTMLElement>(".aw-after > .stamp-done")?.focus({ preventScroll: true });
  }, [stamped]);

  const hidden = phase.k === "dare" || (phase.k === "peek" && !phase.seen);
  const signed = phase.k === "title" || phase.k === "pick" || phase.k === "ballot" || phase.k === "open" || phase.k === "ask" || phase.k === "dare" || (phase.k === "peek" && !phase.seen);
  const shownTitle = hidden ? HIDDEN : award.t;
  // (来真的 done: everybody but the winner)
  const landed = penalty.call?.who ?? [];
  const drinkers = penalty.call?.kind === "everyone" ? stars : phase.k === "win" ? (landed.length ? crew.filter((s) => landed.includes(s.name)) : phase.winners.map((id) => star[id])) : "named" in phase ? [star[phase.named]] : [];

  return (
    <GameShell
      setup={setup}
      // (behind ⋯ on a phone: from anywhere in the night)
      right={[{ icon: Users, label: zh ? "谁来了" : "Who's here", onClick: () => whos.ask() }, ...(phase.k === "setup" || phase.k === "ceremony" ? [] : [{ icon: SlidersHorizontal, label: zh ? "题库和玩法" : "Packs and mode", onClick: () => setRetune(true) }])]}
      title={GAME_BY_ID.superlatives.name} rules={<Rules zh={zh} custom={pen.isCustom} real={packs.includes("extreme")} ours={!!waiting || !!award.ours} />} onBack={onBack} penalty={penalty.call} onPenaltyDone={penalty.done} drink={onStamp} recap={wrapping ? (keep) => <Parting {...wrapping} go={() => (keep(), wrap())} /> : undefined} status={phase.k === "setup" ? undefined : { kind: "round", current: ballot ? first + ballot.n : phase.k === "pass" || phase.k === "doors" ? first : round, total }} actions={actions} names={allBut(landed, players.map((p) => p.name), zh) ?? undefined} figure={drinkers.length ? <Drinkers colors={drinkers.map((s) => s.color)} hats={drinkers.map((s) => s.hat)} mood={pen.isCustom ? "wow" : "drink"} /> : undefined}>
      <Theatre scene={scene} heat={heatOf(packs)} shut={covering || curtained} inner={body}>
        {phase.k === "setup" && (
          <div className="aw-wait">
            <GameToy id="superlatives">
              {mode === "point" ? (zh ? "看称号，想好是谁，数到三一起指" : "Read the title, think who, and on three everyone points") : mode === "secret" ? (zh ? "手机传一圈悄悄投票，再一起拆信封颁奖" : "Pass the phone round to vote, then open the envelopes together") : modeNote("whisper", zh, pen.isCustom)}
            </GameToy>
            <OursPill ai={ai} zh={zh} waiting={waiting} onOpen={() => setAsking(true)} />
          </div>
        )}
        {phase.k === "setup" && <FrontRow people={stars} zh={zh} onAsk={() => whos.ask()} />}

        {signed && (
          <Sign
            className={phase.k === "open" ? "is-small" : ""}
            late={late}
            main={tr(shownTitle)}
            second={hidden || award.own ? undefined : zh ? shownTitle.en : shownTitle.zh}
            onDown={() => (play("sign"), announce())}
            under={
              canChange && (
                <div className="aw-tags">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => change(drawn())}>
                    <Shuffle size={15} aria-hidden="true" />
                    {zh ? "换一个" : "Another"}
                    <Tick />
                  </button>
                  {award.ours ? (
                    // (not one to play: it goes, and we hear about it. Only its words do)
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => (ai.report(award.t), change(drawn()))}>
                      <Flag size={15} aria-hidden="true" />
                      {zh ? "不合适" : "Not OK"}
                      <Tick />
                    </button>
                  ) : (
                    <button type="button" className="btn btn-ghost btn-sm" aria-expanded={writing} onClick={() => setWriting((w) => !w)}>
                      <PenLine size={15} aria-hidden="true" />
                      {zh ? "自己出" : "Write one"}
                      <Tick />
                    </button>
                  )}
                  <button type="button" className="btn btn-ghost btn-sm" aria-haspopup="dialog" onClick={() => setRetune(true)}>
                    <Layers size={15} aria-hidden="true" />
                    {zh ? "换题库" : "Packs"}
                    <Tick />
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
            {award.ours && <p className="aw-ask">{award.ours.about ? (zh ? "写的是你们当中一个人，是谁？" : "It was written about one of you. Who?") : zh ? "写的是你们这一桌，给谁？" : "It was written about all of you. Who gets it?"}</p>}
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
            <BigName>{holder.name}</BigName>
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
                <li key={i} className={`${i === ballot.n ? "is-now" : ""} ${i < ballot.n || (i === ballot.n && picked.length) ? "is-lit" : ""}`} />
              ))}
            </ol>
            <p className="aw-ask">{award.ours?.about ? (zh ? `${name(ballot.who)}，这写的是谁？` : `${name(ballot.who)}, who is this about?`) : zh ? `${name(ballot.who)}，这个奖给谁？` : `${name(ballot.who)}, who gets it?`}</p>
            <div className="aw-gap" />
            <Cast people={stars} picked={picked} off={ballot.who} label={zh ? "投给谁" : "Your vote"} onPick={cast} />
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
              card={<SlipWinner stars={t.winners.map((id) => star[id])} names={and(t.winners)} title={tr(award.t)} />}
              onStep={(s) => {
                setUnsealed(true);
                if (s === "seal") mc.say(["goes"], 150);
              }}
              onOut={() => crown(t.winners, t.counts)}
            />
          );
        })()}

        {phase.k === "win" && dare && proving && (
          <ProveScene stars={phase.winners.map((id) => star[id])} names={and(phase.winners)} dare={dare} zh={zh} handle={winnerRef}>
            <House ref={house} people={stars.filter((s) => !phase.winners.includes(s.id))} target={winnerRef} label={zh ? "点自己，往台上扔东西" : "Tap yourself to throw something at the stage"} onToss={(from) => setThrew((t) => add(t, from))} />
          </ProveScene>
        )}
        {phase.k === "win" && !(dare && proving) && (
          <WinScene
            winners={phase.winners.map((id) => star[id])}
            names={and(phase.winners)}
            title={tr(award.t)}
            handle={winnerRef}
            again={told ? "told" : ""}
            said={
              <>
                {told && about ? <Told zh={zh} name={name(about)} hit={hitBy(phase.winners, about)} /> : <Said zh={zh} winners={phase.winners} counts={phase.counts} voted={mode === "secret" ? Object.keys(ballots) : []} streak={streak?.n ?? 0} name={name} plain={!dare} />}
                {dare && <Offer dare={dare} zh={zh} />}
              </>
            }
          >
            <House ref={house} people={stars.filter((s) => !phase.winners.includes(s.id))} target={winnerRef} label={zh ? "点自己，往台上扔东西" : "Tap yourself to throw something at the stage"} hint={dare ? undefined : zh ? "点自己的团子，往台上扔花" : "Tap yourself to throw flowers"} caught={told ? about : null} onToss={(from) => setThrew((t) => add(t, from))} />
          </WinScene>
        )}

        {phase.k === "ask" && (
          <>
            <p className="aw-ask">{picked[0] ? (zh ? `大声说出来：${name(picked[0])}！` : `Say it out loud: ${name(picked[0])}!`) : zh ? `${name(phase.who)}，最像谁？` : `${name(phase.who)}, who does it fit?`}</p>
            <div className="aw-gap" />
            <Cast people={stars} picked={picked} off={phase.who} label={zh ? "点谁的名" : "Who do you name"} onPick={(id) => (sfx.tap(), haptic(8), setPicked([id]))} />
          </>
        )}

        {(phase.k === "dare" || (phase.k === "peek" && !phase.seen)) && (
          <Named
            star={star[phase.named]}
            mood="wow"
            lead={zh ? `${name(phase.who)} 说的是` : `${name(phase.who)} says`}
            name={zh ? `${name(phase.named)}！` : `${name(phase.named)}!`}
            line={phase.k === "dare" ? pen.line({ zh: "想知道题目吗？喝一口就给你看", en: "Want to know the title? Drink and it's yours" }, { zh: "想知道题目吗？受罚就给你看", en: "Want to know the title? Pay up and it's yours" }) : zh ? "不想知道也行，最后大合照时揭晓" : "Fair enough. It comes out with the group photo"}
          />
        )}
        {phase.k === "peek" && phase.seen && (
          <Envelope key={`peek-${round}`} label={zh ? "装着题目的信封，往上拉开" : "The title's envelope: pull the card up"} hint={zh ? "往上拉，偷偷看" : "Pull it up and peek"} card={<SlipTitle main={tr(award.t)} second={award.own ? undefined : zh ? award.t.en : award.t.zh} />} />
        )}

        {phase.k === "ceremony" && <FinaleScene people={crew} last={last} awards={awards} best={best} tr={tr} zh={zh} onPick={setPoster} />}
        <PosterSheet
          open={poster !== null}
          who={poster || null}
          onWho={(id) => setPoster(id ?? "")}
          onClose={() => setPoster(null)}
          night={{ year: packs.includes("year"), lang: zh ? "zh" : "en", people: crew, titles: last, awards: shelves, best }}
          mode="one"
          // (then back to the picture, with the names on it)
          nameless={nameless(stars) ? { n: nameless(stars), ask: () => (setPoster(null), whos.ask(() => setPoster(poster), true)) } : undefined}
        />
      </Theatre>
      <Retune
        open={retune && phase.k !== "setup"}
        now={{ packs, mode: soon ?? mode }}
        modes={["point", "secret", "whisper"]}
        family={family}
        when={phase.k === "ceremony" ? undefined : untouched ? (zh ? "这个奖还没评，换了马上生效" : "Nobody has picked yet. It takes over right away") : mode === "secret" ? (zh ? "这一套已经在投了，颁完再换" : "This set is being voted on. It changes after that") : zh ? "从下一个奖开始换" : "From the next award on"}
        more={phase.k === "ceremony" ? more : undefined}
        onDone={retuned}
        onClose={() => setRetune(false)}
        ours={(leave) => <OursRow ai={ai} zh={zh} waiting={waiting} onOpen={() => askAbout(leave)} />}
      >
        {announcer}
        {wrapping && <WrapRow {...wrapping} />}
      </Retune>
      {whos.sheet}
      <OursSheet
        open={asking}
        onClose={() => {
          setAsking(false);
          // (at the end of the night: back to how many more)
          if (phase.k === "ceremony" && waiting) window.setTimeout(() => setRetune(true), tokenMs("--dur-exit") + 20);
        }}
        ai={ai}
        people={stars}
        zh={zh}
        family={family}
        spicy={heatOf(packs) > 0}
        onTitles={takeOurs}
        go={phase.k === "setup" && players.length >= LEAST ? begin : undefined}
      />
      {counting && (
        <Count
          zh={zh}
          onBeat={(n) => mc.say([(["point", "one", "two", "three"] as const)[n]])}
          onDone={() => {
            setCounting(false);
            setPhase({ k: "pick" });
          }}
        />
      )}
    </GameShell>
  );
}
