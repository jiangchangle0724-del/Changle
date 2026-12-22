import { Check } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { PACKS, PUNCH_FINAL, PUNCH_NAMED, PUNCH_PROMPTS, PUNCH_SAFETY, withName, type Pack } from "../../data/punchline";
import { GameShell, usePenalty } from "../../games/GameShell";
import { GameToy } from "../../games/GameToy";
import { Resume, useKeepProgress } from "../../games/Resume";
import { Choice, Several, Toggle, Ways } from "../../games/Setup";
import type { PenaltyCall } from "../../components/PenaltyStamp";
import { GAME_BY_ID } from "../../games/registry";
import type { T } from "../../i18n";
import { art } from "../../lib/art";
import { holdBackground } from "../../lib/music";
import { personColor } from "../../lib/people";
import { shuffle } from "../../lib/random";
import { haptic, sfx } from "../../lib/sfx";
import type { PunchMatch, PunchView } from "../../shared/protocol";
import { bestLines, countWriters, END_BEATS, finalPoints, HANDS_BEATS, headToHeadPoints, MAX_WRITERS, namedOf, nextWriters, presentBeats, titlesOf, type Played } from "../../shared/punchline";
import { usePenaltyText, useStore, type Player } from "../../store";
import { NameFace } from "../common";
import { useWakeLock } from "../sensors";
import { prop } from "../../ui/props";
import { Keepsake } from "./Keepsake";
import { Chat, Curtain, useIdeas, type Draft } from "./parts";
import { pickCard, poolOf, readKept, writeKept, type Choices } from "./piles";
import { Go } from "./ShellActions";
import { pic } from "./show/pieces";
import { Stage, type Who } from "./show/Stage";
import { canSpeak, unlockSpeech } from "./show/voice";
import "../../styles/party.css";

/** One matchup on this phone: who wrote it, what they wrote, and how the hands went. */
type LMatch = {
  prompt: T;
  authors: string[];
  answers: string[];
  safety: boolean[];
  /** display order: order[slot] is the author index shown in that slot */
  order: number[];
  counts: number[];
  points: number[];
  sweep: number | null;
};
type Step = "present" | "vote" | "result";
type Phase =
  | { k: "setup" }
  | { k: "pass"; i: number }
  | { k: "write"; i: number }
  | { k: "ready" }
  /** `turn` (开口说): who has the stage, of those who answer this one */
  | { k: "show"; m: number; step: Step; at: number; turn?: number }
  | { k: "scores"; at: number }
  | { k: "end"; at: number; winners: string[]; last: string[] };
type Drafts = Record<string, Record<number, Draft>>;
type Pending = { call: PenaltyCall; ms: number };
type Kept = {
  round: number;
  rounds: number;
  order: Player[];
  matches: LMatch[];
  phase: Phase;
  scores: Record<string, number>;
  before: Record<string, number>;
  tally: number[];
  drafts: Drafts;
  ideas: number[];
  about: string[];
  log: Played[];
  pending: Pending | null;
  advancing: boolean;
  writers: string[];
  written: Record<string, number>;
  say?: boolean;
};

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/**
 * One phone for the whole table. The phone goes round behind its curtain and everyone writes in private;
 * then it stands in the middle and plays the same show the TV does (the prompt, the answers, the
 * reveal, the prizes), and the table votes by show of hands, counted by tapping the answers.
 * 开口说 leaves out the writing: the two whose prompt it is say theirs out loud, one after the other.
 */
export function Punchline({ onBack }: { onBack: () => void }) {
  return (
    <Resume<Kept> game="punchline" version={2}>
      {(saved) => <PunchGame onBack={onBack} saved={saved} />}
    </Resume>
  );
}

function PunchGame({ onBack, saved }: { onBack: () => void; saved: Kept | null }) {
  const { players, lang, sound } = useStore();
  const zh = lang === "zh";
  const phone = useRef(readKept());
  const [choices, setChoices] = useState<Choices>(() => ({ say: phone.current.say, packs: phone.current.packs, named: phone.current.named, voice: phone.current.voice, rounds: phone.current.rounds }));
  const choose = (c: Partial<Choices>) => {
    const next = { ...choices, ...c };
    setChoices(next);
    Object.assign(phone.current, next);
    writeKept(phone.current);
  };
  const ideas = useIdeas(saved?.ideas);
  // up to eight write; anyone else at the table is the audience, votes, and writes first next game
  // (before the first game, simply the first eight of the list, which can still change)
  const [writerIds, setWriterIds] = useState<string[] | null>(() => saved?.writers ?? null);
  const [written, setWritten] = useState<Record<string, number>>(saved?.written ?? {});
  const writers = useMemo(() => {
    const picked = writerIds ? players.filter((p) => writerIds.includes(p.id)) : [];
    return picked.length ? picked : players.slice(0, MAX_WRITERS);
  }, [players, writerIds]);
  const audience = useMemo(() => players.filter((p) => !writers.includes(p)), [players, writers]);
  // five and more writers on one phone: one round fewer, or the phone goes round for half an hour
  const wanted = choices.rounds ?? (writers.length >= 5 ? 2 : 3);
  /** this game is said, not written */
  const [say, setSay] = useState(saved?.say ?? false);
  const [rounds, setRounds] = useState(saved?.rounds ?? wanted);
  const [round, setRound] = useState(saved?.round ?? 1);
  const [order, setOrder] = useState<Player[]>(saved?.order ?? writers);
  const [matches, setMatches] = useState<LMatch[]>(saved?.matches ?? []);
  const [phase, setPhase] = useState<Phase>(() => (saved ? ("at" in saved.phase ? { ...saved.phase, at: Date.now() } : saved.phase) : { k: "setup" }));
  const [scores, setScores] = useState<Record<string, number>>(saved?.scores ?? {});
  const [before, setBefore] = useState<Record<string, number>>(saved?.before ?? {});
  const [tally, setTally] = useState<number[]>(saved?.tally ?? []);
  const [drafts, setDrafts] = useState<Drafts>(saved?.drafts ?? {});
  const [sent, setSent] = useState<Record<number, boolean>>({});
  const [log, setLog] = useState<Played[]>(saved?.log ?? []);
  const about = useRef<string[]>(saved?.about ?? []);
  const [pending, setPending] = useState<Pending | null>(saved?.pending ?? null);
  const [advancing, setAdvancing] = useState(saved?.advancing ?? false);
  const penalty = usePenalty();
  const custom = usePenaltyText().isCustom;
  const final = round >= rounds;
  const playing = phase.k !== "setup";
  useWakeLock(playing);
  // the show has its own music: keep the lounge loop off for the whole game, not just while the stage is up
  useEffect(() => (playing && sound ? holdBackground() : undefined), [playing, sound]);
  useEffect(() => unlockSpeech(), []);
  const name = useMemo(() => Object.fromEntries(players.map((p) => [p.id, p.name])), [players]);
  const colorOf = useCallback((pid: string) => personColor(Math.max(0, players.findIndex((p) => p.id === pid))), [players]);

  const who: Who = useCallback(
    (pid: string) => {
      const n = name[pid] ?? "?";
      return { name: n, face: (size: number) => <NameFace name={n} size={size} />, color: colorOf(pid) };
    },
    [name, colorOf],
  );

  /** A game starts with these writers (in list order), counted for who writes the one after. */
  const deal = (ids: string[], had: Record<string, number>) => {
    setWriterIds(ids);
    setWritten(countWriters(had, ids));
    setScores({});
    setLog([]);
    setRounds(wanted);
    setSay(choices.say);
    startRound(1, wanted, {}, players.filter((p) => ids.includes(p.id)), choices.say);
  };

  /** Somebody at the table who isn't writing this one, whoever hasn't come up for the longest. */
  const subject = (pair: string[]) => {
    const here = shuffle(players.filter((p) => !pair.includes(p.id)));
    here.sort((a, b) => about.current.indexOf(a.id) - about.current.indexOf(b.id));
    const one = here[0];
    if (one) about.current = [...about.current.filter((id) => id !== one.id), one.id];
    return one?.name;
  };

  const startRound = (r: number, of: number, from: Record<string, number>, who: Player[] = writers, out = say) => {
    setDrafts({});
    setSent({});
    const ord = shuffle(who);
    const n = ord.length;
    const { seen } = phone.current;
    const blank = (prompt: T, authors: string[]): LMatch => ({
      prompt: { zh: prompt.zh, en: prompt.en },
      authors,
      answers: authors.map(() => ""),
      safety: authors.map(() => false),
      order: shuffle(range(authors.length)),
      counts: authors.map(() => 0),
      points: authors.map(() => 0),
      sweep: null,
    });
    let ms: LMatch[];
    if (r < of) {
      const pool = poolOf(choices.packs);
      const personal = new Set(choices.named ? shuffle(range(n)).slice(0, namedOf(n)) : []);
      ms = range(n).map((k) => {
        const pair = [ord[k].id, ord[(k + 1) % n].id];
        const one = personal.has(k) ? subject(pair) : undefined;
        return blank(one ? withName(PUNCH_NAMED[pickCard(range(PUNCH_NAMED.length), seen.named)], one) : PUNCH_PROMPTS[pickCard(pool, seen.prompts)], pair);
      });
    } else ms = [blank(PUNCH_FINAL[pickCard(range(PUNCH_FINAL.length), seen.finals)], ord.map((p) => p.id))];
    writeKept(phone.current);
    setRound(r);
    setOrder(ord);
    setMatches(ms);
    setBefore(from);
    setPhase(out ? { k: "ready" } : { k: "pass", i: 0 });
  };

  const asksOf = (pid: string) => matches.flatMap((m, k) => (m.authors.includes(pid) ? [{ k, prompt: m.prompt }] : []));
  const box = useRef<HTMLTextAreaElement>(null);

  /** The curtain opens for whoever says it's theirs, and the keyboard comes up with it (an iPhone only brings it from a tap). */
  const mine = (i: number) => {
    flushSync(() => {
      setSent({});
      setPhase({ k: "write", i });
    });
    haptic(10);
    box.current?.focus({ preventScroll: true });
  };

  const send = (pid: string, k: number, d: Draft) => {
    const all = { ...drafts[pid], [k]: d };
    setDrafts((x) => ({ ...x, [pid]: all }));
    const done = { ...sent, [k]: true };
    setSent(done);
    const asks = asksOf(pid);
    if (!asks.every((a) => done[a.k])) return;
    // both are in: they go into the pile, and the curtain shuts on them
    box.current?.blur();
    setMatches((ms) =>
      ms.map((m, j) => {
        const one = all[j];
        const i = m.authors.indexOf(pid);
        if (i < 0 || !one) return m;
        return { ...m, answers: m.answers.map((a, x) => (x === i ? one.text : a)), safety: m.safety.map((s, x) => (x === i ? one.idea !== undefined : s)) };
      }),
    );
    const at = order.findIndex((p) => p.id === pid);
    setPhase(at + 1 < order.length ? { k: "pass", i: at + 1 } : { k: "ready" });
  };

  const openShow = (m: number, ms = matches) => {
    setDrafts({});
    setTally(range(ms[m].answers.length).map(() => 0));
    setPhase({ k: "show", m, step: "present", at: Date.now(), ...(say ? { turn: 0 } : {}) });
  };

  /** 开口说: they've said it. The next one has the stage, or the hands go up. */
  const said = () => {
    if (phase.k !== "show" || phase.turn === undefined) return;
    const next = phase.turn + 1;
    setPhase(next < matches[phase.m].order.length ? { ...phase, turn: next, at: Date.now() } : { ...phase, step: "vote", at: Date.now() });
    haptic(10);
  };
  /** 开口说, and nothing comes to mind: the die gives whoever is on a stock line to read out (it scores half). */
  const throwLine = () => {
    if (phase.k !== "show" || phase.turn === undefined) return;
    const { m, turn } = phase;
    const card = PUNCH_SAFETY[ideas.roll()[0]];
    sfx.dice(0.5, 0.8);
    haptic(12);
    setMatches((ms) =>
      ms.map((x, k) => {
        if (k !== m) return x;
        const ai = x.order[turn];
        return { ...x, answers: x.answers.map((a, i) => (i === ai ? (zh ? card.zh : card.en) : a)), safety: x.safety.map((s, i) => s || i === ai) };
      }),
    );
  };

  // the answers go up one by one; then the vote opens by itself
  const showKey = phase.k === "show" && phase.step === "present" ? phase.at : 0;
  useEffect(() => {
    if (!showKey || phase.k !== "show" || phase.turn !== undefined) return;
    const m = matches[phase.m];
    const ms = presentBeats(m.prompt, m.order.map((i) => m.answers[i]), final).end;
    const id = window.setTimeout(() => setPhase((p) => (p.k === "show" && p.at === showKey ? { ...p, step: "vote", at: Date.now() } : p)), ms);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showKey]);

  /**
   * A stamp that waits for the show to play out (the vote reveal, the final standings). Moving on
   * before it lands brings it first, then goes on: it used to land seconds later on top of the
   * next prompt, or of the next game.
   */
  const stamp = useRef<{ timer: number; call: PenaltyCall } | null>(null);
  useEffect(() => () => window.clearTimeout(stamp.current?.timer), []);
  const later = (call: PenaltyCall, ms: number) => {
    setPending({ call, ms });
    window.clearTimeout(stamp.current?.timer);
    const timer = window.setTimeout(() => {
      stamp.current = null;
      setPending(null);
      penalty.show(call);
    }, ms);
    stamp.current = { timer, call };
  };
  const stampFirst = (then: () => void, advance = false) => {
    const waiting = stamp.current;
    if (!waiting) return false;
    window.clearTimeout(waiting.timer);
    stamp.current = null;
    setPending(null);
    setAdvancing(advance);
    penalty.show(waiting.call, () => {
      setAdvancing(false);
      then();
    });
    return true;
  };

  const voters = final ? players.length : players.length - 2;
  const reveal = () => {
    if (phase.k !== "show") return;
    const mi = phase.m;
    const m = matches[mi];
    const counts = m.authors.map(() => 0);
    m.order.forEach((ai, slot) => (counts[ai] = tally[slot] ?? 0));
    let points: number[];
    let sweep: number | null = null;
    if (final) points = finalPoints(counts, m.safety);
    else {
      const r = headToHeadPoints(counts, round, m.safety);
      points = r.points;
      sweep = r.sweep >= 0 ? r.sweep : null;
      if (r.winner >= 0) {
        const loser = m.authors[1 - r.winner];
        later(
          {
            who: [name[loser]],
            kind: sweep !== null ? "two" : "sip",
            note:
              sweep !== null
                ? zh
                  ? "神回复：一票都没有"
                  : "Punchline: not a single vote"
                : custom
                  ? zh
                    ? "神回复：票少的受罚"
                    : "Punchline: fewer votes takes the penalty"
                  : zh
                    ? "神回复：票少的喝"
                    : "Punchline: fewer votes drinks",
          },
          HANDS_BEATS.stamp,
        );
      }
    }
    setMatches((ms) => ms.map((x, k) => (k === mi ? { ...x, counts, points, sweep } : x)));
    setLog((l) => [...l, { round, final, prompt: m.prompt, authors: m.authors, answers: m.answers, safety: m.safety, counts, voters, forfeit: false, ...(say ? { said: true } : {}) }]);
    setScores((s) => {
      const next = { ...s };
      m.authors.forEach((pid, i) => (next[pid] = (next[pid] ?? 0) + points[i]));
      return next;
    });
    setPhase({ ...phase, step: "result", at: Date.now() });
    haptic(12);
  };

  const afterResult = () => {
    if (phase.k !== "show") return;
    if (stampFirst(afterResult, true)) return;
    if (phase.m + 1 < matches.length) return openShow(phase.m + 1);
    if (!final) return setPhase({ k: "scores", at: Date.now() });
    const vals = writers.map((p) => scores[p.id] ?? 0);
    const hi = Math.max(...vals);
    const lo = Math.min(...vals);
    const winners = writers.filter((p) => (scores[p.id] ?? 0) === hi).map((p) => p.id);
    const last = lo < hi ? writers.filter((p) => (scores[p.id] ?? 0) === lo).map((p) => p.id) : [];
    setPhase({ k: "end", at: Date.now(), winners, last });
    if (last.length) later({ who: last.map((id) => name[id]), kind: "full", note: zh ? "神回复：最后一名" : "Punchline: last place" }, END_BEATS.stamp);
  };

  const continued = useRef(false);
  useEffect(() => {
    if (saved?.advancing && !continued.current) {
      continued.current = true;
      setAdvancing(false);
      afterResult();
    } else if (saved?.pending) later(saved.pending.call, saved.pending.ms);
    // The restored show restarts its wait, but scores and landed penalties never replay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // what the show draws right now
  const v: PunchView | null = useMemo(() => {
    if (phase.k !== "show" && phase.k !== "scores" && phase.k !== "end") return null;
    const ids = writers.map((p) => p.id);
    const base = {
      id: "punchline" as const,
      round,
      rounds,
      endsAt: 0,
      step: 0,
      players: ids,
      audience: audience.map((p) => p.id),
      mine: [],
      writing: [] as string[],
      match: null as PunchMatch | null,
      scores: Object.fromEntries(ids.map((id) => [id, scores[id] ?? 0])),
      before: Object.fromEntries(ids.map((id) => [id, before[id] ?? 0])),
      winners: null as string[] | null,
      last: null as string[] | null,
    };
    if (phase.k === "scores") return { ...base, phase: "scores", phaseAt: phase.at };
    if (phase.k === "end") return { ...base, phase: "end", phaseAt: phase.at, winners: phase.winners, last: phase.last, best: bestLines(log), titles: titlesOf(log, ids, base.scores) };
    const m = matches[phase.m];
    const shown = phase.step === "result";
    // (开口说: it's their name that is up there, or the line the die gave them)
    const out = phase.turn !== undefined;
    return {
      ...base,
      phase: phase.step,
      phaseAt: phase.at,
      endsAt: phase.step === "present" && !out ? phase.at + presentBeats(m.prompt, m.order.map((i) => m.answers[i]), final).end : 0,
      match: {
        k: phase.m,
        n: phase.m + 1,
        of: matches.length,
        final,
        prompt: m.prompt,
        answers: m.order.map((ai) => ({
          text: m.answers[ai] || (out ? (name[m.authors[ai]] ?? "") : ""),
          by: shown || out ? m.authors[ai] : null,
          votes: shown ? m.counts[ai] : null,
          voters: null,
          points: shown ? m.points[ai] : null,
          safety: shown ? m.safety[ai] : null,
        })),
        canVote: false,
        maxVotes: 0,
        myVotes: [],
        mine: null,
        voted: [],
        voters: 0,
        sweep: shown && m.sweep !== null ? m.order.indexOf(m.sweep) : null,
        forfeit: false,
        ...(out ? { turn: phase.step === "present" ? phase.turn : m.order.length } : {}),
      },
    };
  }, [phase, matches, round, rounds, final, scores, before, writers, audience, log, name]);

  const writer = phase.k === "pass" || phase.k === "write" ? order[phase.i] : null;
  const counted = tally.reduce((a, b) => a + b, 0);

  const rules = <Rules custom={custom} zh={zh} rounds={rounds} say={playing ? say : choices.say} />;

  const actions =
    phase.k === "setup" ? (
      <button type="button" className="btn btn-primary btn-lg" onClick={() => deal(nextWriters(players.map((p) => p.id), null, {}), {})}>
        {zh ? "开始" : "Start"}
      </button>
    ) : phase.k === "pass" && writer ? (
      <Go onClick={() => mine(phase.i)}>{zh ? `我是 ${writer.name}` : `I'm ${writer.name}`}</Go>
    ) : phase.k === "ready" ? (
      <Go onClick={() => openShow(0)}>{zh ? "开演" : "Start the show"}</Go>
    ) : phase.k === "show" && matches[phase.m] ? (
      phase.step === "present" && phase.turn !== undefined ? (
        <>
          {!matches[phase.m].safety[matches[phase.m].order[phase.turn]] && (
            <button type="button" className="pn-go is-keep is-die" onClick={throwLine}>
              <img src={prop("die-5")} alt="" width={30} height={30} draggable={false} />
              <span>{zh ? "想不出来" : "Stuck?"}</span>
            </button>
          )}
          <Go onClick={said}>{phase.turn + 1 < matches[phase.m].order.length ? (zh ? "说完了，下一个" : "Next up!") : zh ? "说完了，举手" : "Hands up!"}</Go>
        </>
      ) : phase.step === "present" ? (
        <Go quiet onClick={() => setPhase({ ...phase, step: "vote", at: Date.now() })}>
          {zh ? "直接投票" : "Skip to the vote"}
        </Go>
      ) : phase.step === "vote" ? (
        <Go quiet={!counted} onClick={reveal}>
          {counted ? (say ? (zh ? "看谁赢了" : "See who won") : zh ? "揭晓是谁写的" : "Reveal who wrote it") : final ? (zh ? "没人举手" : "No hands at all") : zh ? "没人举手，跳过" : "No hands, move on"}
        </Go>
      ) : (
        <Go onClick={afterResult}>{phase.m + 1 < matches.length ? (zh ? "下一题" : "Next prompt") : final ? (zh ? "颁奖" : "The prizes") : zh ? "看分数" : "See the scores"}</Go>
      )
    ) : phase.k === "scores" ? (
      <Go onClick={() => startRound(round + 1, rounds, scores)}>{round + 1 >= rounds ? (zh ? "最后一轮" : "The final round") : zh ? "下一轮" : "Next round"}</Go>
    ) : phase.k === "end" && v ? (
      <>
        <Keepsake v={v} who={who} />
        <Go
          onClick={() => {
            const again = () => deal(nextWriters(players.map((p) => p.id), writers.map((p) => p.id), written), written);
            if (!stampFirst(again)) again();
          }}
        >
          {zh ? "再来一局" : "Play again"}
        </Go>
      </>
    ) : undefined;

  // Drafts are kept on every edit. Private writing returns behind its writer's curtain;
  // show clocks restart from the beginning of their step, with the answers and votes intact.
  const keptPhase: Phase = phase.k === "write" ? { k: "pass", i: phase.i } : "at" in phase ? { ...phase, at: 0 } : phase;
  useKeepProgress<Kept>(
    { round, rounds, order, matches, phase: keptPhase, scores, before, tally, drafts, ideas: ideas.keep(), about: about.current, log, pending, advancing, writers: writers.map((p) => p.id), written, say },
    phase.k !== "setup" && phase.k !== "end",
  );

  const off = phase.k === "pass" || phase.k === "write" || phase.k === "ready";
  const packNames = choices.packs.map((id) => PACKS.find((p) => p.id === id)!.name);
  return (
    <GameShell
      title={GAME_BY_ID.punchline.name}
      rules={rules}
      onBack={onBack}
      penalty={penalty.call}
      onPenaltyDone={penalty.done}
      roster={phase.k === "setup" ? {} : undefined}
      status={playing ? { kind: "round", current: round, total: rounds } : undefined}
      actions={actions}
      setup={
        phase.k === "setup"
          ? {
              says: [choices.say && (zh ? "开口说" : "Say it"), wanted === 2 ? (zh ? "两轮" : "2 rounds") : zh ? "三轮" : "3 rounds", packNames.length ? packNames.map((t) => (zh ? t.zh : t.en)).join(zh ? "、" : ", ") : zh ? "什么题都有" : "Any prompts", choices.voice && canSpeak() && (zh ? "主持人念题" : "Read aloud")],
              children: (
                <>
                  <Ways<"write" | "say">
                    label={zh ? "怎么答" : "How you answer"}
                    value={choices.say ? "say" : "write"}
                    options={[
                      { value: "write", label: zh ? "偷偷写" : "Write in secret", note: zh ? "手机传一圈，写完再开演，不说是谁写的" : "Pass the phone round, then the show. Nobody says whose is whose" },
                      { value: "say", label: zh ? "开口说" : "Say it out loud", note: zh ? "不用打字，两个人当场各说一句" : "No typing. Two people each say theirs on the spot" },
                    ]}
                    onPick={(way) => choose({ say: way === "say" })}
                  />
                  <Several<Pack>
                    label={zh ? "题目" : "Prompts"}
                    note={zh ? "不选就是什么都有。" : "Pick none for a bit of everything."}
                    picked={choices.packs}
                    options={PACKS.map((p) => ({ value: p.id, label: zh ? p.name.zh : p.name.en }))}
                    onToggle={(id) => choose({ packs: choices.packs.includes(id) ? choices.packs.filter((x) => x !== id) : [...choices.packs, id] })}
                  />
                  <Choice<2 | 3>
                    label={zh ? "玩多久" : "How long"}
                    note={zh ? "两轮更快，适合五个人以上轮流写。" : "Two rounds is quicker with five or more sharing the phone."}
                    value={wanted}
                    options={[
                      { value: 2, label: zh ? "两轮" : "Two rounds" },
                      { value: 3, label: zh ? "三轮" : "Three rounds" },
                    ]}
                    onPick={(n) => choose({ rounds: n })}
                  />
                  <Toggle label={zh ? "点名题" : "Prompts about you"} note={zh ? "有些题会写到在座的人" : "Some of them are about people here"} on={choices.named} onChange={(on) => choose({ named: on })} />
                  {canSpeak() && <Toggle label={zh ? "主持人念出来" : "Read out loud"} note={zh ? "题目和答案由手机念给大家听" : "The phone reads the prompts and the answers"} on={choices.voice} onChange={(on) => choose({ voice: on })} />}
                </>
              ),
            }
          : undefined
      }
    >
      <div className="pn" data-phase={phase.k}>
        {phase.k === "setup" && (
          <GameToy id="punchline">
            {zh ? "同一道题，看谁的回答更好笑" : "Same prompt. Whose answer is funnier?"}
            <small>
              {choices.say
                ? zh
                  ? "不用打字：两个人当场各说一句，别人举手投票"
                  : "No typing: two people each say theirs on the spot, and everyone else votes with their hands"
                : zh
                  ? "手机传一圈，偷偷写。写完开演，举手投票"
                  : "Pass the phone and write in secret. Then the show starts, and you vote with your hands"}
              {audience.length > 0 && (zh ? `。${audience.map((p) => p.name).join("、")} 这局当观众，下一局先写` : `. ${audience.map((p) => p.name).join(", ")} watch this one and write first next game`)}
            </small>
          </GameToy>
        )}

        {off && (
          <>
            <div className="pn-wall" aria-hidden="true" />
            {phase.k === "write" && writer && (
              <Chat
                key={`${round}-${writer.id}`}
                asks={asksOf(writer.id)}
                sent={sent}
                drafts={drafts[writer.id] ?? {}}
                onDraft={(k, d) => setDrafts((x) => ({ ...x, [writer.id]: { ...x[writer.id], [k]: d } }))}
                onSend={(k, d) => send(writer.id, k, d)}
                roll={ideas.roll}
                color={colorOf(writer.id)}
                box={box}
              />
            )}
            <Curtain shut={phase.k !== "write"}>
              {phase.k === "pass" && writer && (
                <Front key={writer.id} name={writer.name} title={phase.i === 0 ? `round-${final ? 3 : Math.min(2, round)}-${lang}` : null} note={final ? (zh ? "写一个答案" : "One answer to write") : zh ? "写两个答案，别让人看见" : "Two answers to write. Keep it hidden"}>
                  <ul className="pn-round-row">
                    {order.map((p, i) => (
                      <li key={p.id} className={i < phase.i ? "is-done" : i === phase.i ? "is-next" : ""}>
                        <NameFace name={p.name} size={34} />
                        {i < phase.i && (
                          <span className="pn-ok">
                            <Check strokeWidth={3.6} aria-hidden="true" />
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </Front>
              )}
              {phase.k === "ready" && say && (
                <Front key={round} title={`round-${final ? 3 : Math.min(2, round)}-${lang}`} note={final ? (zh ? "同一道题，每人说一句，最后一起举手" : "One prompt. Everybody says theirs, then the hands go up") : zh ? "两个人各说一句，别人举手" : "Two people each say theirs. Everyone else raises a hand"} />
              )}
              {phase.k === "ready" && !say && (
                <>
                  <img className="pn-front-host" src={art("mascot", "cheer")} alt="" draggable={false} />
                  <strong className="pn-front-name">{zh ? "都写好了！" : "All in!"}</strong>
                  <p className="pn-front-note">{zh ? "手机放中间，让大家都看得到" : "Put the phone where everyone can see it"}</p>
                </>
              )}
            </Curtain>
          </>
        )}

        {v && (
          <Stage
            v={v}
            who={who}
            now={Date.now}
            mode="phone"
            sound={sound}
            voice={sound && choices.voice && canSpeak()}
            lang={lang}
            me={null}
            tally={phase.k === "show" ? { counts: tally, of: final ? players.length - 1 : voters, set: setTally } : undefined}
          />
        )}
      </div>
    </GameShell>
  );
}

/** What stands in front of the shut curtain: whose turn it is to take the phone. */
function Front({ name, title, note, children }: { /** nobody in particular: the round's name stands there on its own */ name?: string; title: string | null; note: string; children?: React.ReactNode }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  useEffect(() => {
    if (title) sfx.showtime();
  }, [title]);
  return (
    <>
      {title && <img className={`pn-front-round ${name ? "" : "is-alone"}`} src={pic(title)} alt="" draggable={false} />}
      {name && (
        <>
          <span className="pn-front-face">
            <NameFace name={name} size={title ? 92 : 124} />
          </span>
          <p className="pn-front-lead">{zh ? "手机交给" : "Pass the phone to"}</p>
          <strong className="pn-front-name" lang={/[\u4e00-\u9fff]/.test(name) ? "zh-CN" : "en"}>
            {name}
          </strong>
        </>
      )}
      <p className="pn-front-note">{note}</p>
      {children}
    </>
  );
}

function Rules({ custom, zh, rounds, say }: { custom: boolean; zh: boolean; rounds: number; say: boolean }) {
  const two = rounds === 3;
  if (say) return <SayRules custom={custom} zh={zh} two={two} />;
  if (zh)
    return (
      <>
        <p>
          {two ? "前两轮" : "第一轮"}：手机传一圈，每人偷偷写两道题，每道题有两个人写。写完开演，答案一题一题亮出来，不说是谁写的。没写这题的人举手投票，点一下答案就是多一只手，也可以直接拖中间的线。
        </p>
        <p>每题 1000 分，按票数分，赢的多 100。拿走所有票就是神回复，再加 250。{two && "第二轮分数翻倍。"}{custom ? "票少的受罚。" : "票少的喝一口，一票都没有的喝两口。"}</p>
        <p>最后一轮：所有人写同一道题，每人举手选三个，按票数分 4000 分。{custom ? "总分最低的受罚。" : "总分最低的喝一杯。"}</p>
        <p>想不出来就掷骰子，有三句现成的可以挑，分数减半。</p>
      </>
    );
  return (
    <>
      <p>
        {two ? "Rounds one and two" : "Round one"}: the phone goes round and everyone privately answers two prompts. Each prompt has two writers. Then the show starts: the answers go up one prompt at a time, without names. Everyone who didn't write that one votes by show of hands. Tap an answer for every hand, or pull the line between the two.
      </p>
      <p>
        Each prompt splits 1,000 points by votes, plus 100 for the winner. Take every vote for a Punchline: 250 more. {two && "Round two counts double. "}
        {custom ? "Fewer votes takes the penalty." : "Fewer votes drinks a sip, two if there were none at all."}
      </p>
      <p>The last round: everyone answers the same prompt and raises a hand for three favorites, 4,000 points split by votes. {custom ? "The lowest total takes the penalty." : "The lowest total drinks a full glass."}</p>
      <p>Stuck? Throw the die for three stock answers. They score half.</p>
    </>
  );
}

function SayRules({ custom, zh, two }: { custom: boolean; zh: boolean; two: boolean }) {
  if (zh)
    return (
      <>
        <p>手机放中间，不用打字。每道题上来两个人，轮到谁，谁当场说一句，说完点「说完了」。别人举手投票，点一下名字就是多一只手，也可以直接拖中间的线。每人每轮上两次台。</p>
        <p>每题 1000 分，按票数分，赢的多 100。拿走所有票就是神回复，再加 250。{two && "第二轮分数翻倍。"}{custom ? "票少的受罚。" : "票少的喝一口，一票都没有的喝两口。"}</p>
        <p>最后一轮：同一道题，每人说一句，然后每人举手选三个，按票数分 4000 分。{custom ? "总分最低的受罚。" : "总分最低的喝一杯。"}</p>
        <p>十五秒还想不出来，就点骰子，念它给的那句，分数减半。</p>
      </>
    );
  return (
    <>
      <p>Put the phone in the middle. No typing. Two people are up for each prompt: whoever's turn it is says theirs out loud, then taps Done. Everyone else votes by show of hands: tap a name for every hand, or pull the line between the two. You're up twice a round.</p>
      <p>
        Each prompt splits 1,000 points by votes, plus 100 for the winner. Take every vote for a Punchline: 250 more. {two && "Round two counts double. "}
        {custom ? "Fewer votes takes the penalty." : "Fewer votes drinks a sip, two if there were none at all."}
      </p>
      <p>The last round: one prompt, everybody says theirs, then you each raise a hand for three favorites, 4,000 points split by votes. {custom ? "The lowest total takes the penalty." : "The lowest total drinks a full glass."}</p>
      <p>Nothing after fifteen seconds? Tap the die and read out the line it gives you. It scores half.</p>
    </>
  );
}
