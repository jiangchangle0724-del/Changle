import { Pencil, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { PUNCH_TITLES } from "../../data/punchline";
import { AV_COLORS, seatColor } from "../../account/Avatar";
import { GAME_BY_ID } from "../../games/registry";
import { art } from "../../lib/art";
import { haptic, sfx } from "../../lib/sfx";
import { NetFrame } from "../../online/NetFrame";
import { useCue, useReached, useRoom } from "../../online/RoomContext";
import { HostButton, HostRow, useYourTurn, Waiting } from "../../online/games/common";
import type { PunchMatch, PunchView } from "../../shared/protocol";
import { END_BEATS, finalSortAt, forfeitBeats, RESULT_BEATS, type How } from "../../shared/punchline";
import { usePenaltyText, useStore } from "../../store";
import { Button } from "../../ui/Button";
import { prop } from "../../ui/props";
import { Sheet } from "../../ui/Sheet";
import { useWakeLock } from "../sensors";
import { mayGloss, useGloss } from "./gloss";
import { HowForm, saysHow } from "./HowForm";
import { Keepsake } from "./Keepsake";
import { Chat, isHalf, Sent, useIdeas, type Draft } from "./parts";
import { Go } from "./ShellActions";
import { titleS } from "./show/Backstage";
import { useCountdown } from "./show/clock";
import { Comedian, Line, pic, ROWS, SIDES } from "./show/pieces";
import { useLaughs } from "./show/laughs";
import { Stage, type Who } from "./show/Stage";
import { TurnClock } from "./show/Turn";
import { canSpeak, unlockSpeech } from "./show/voice";
import { useWho } from "./show/who";
import "../../styles/party.css";

/**
 * Punchline at an online table. With no big screen in the room, every phone plays the whole show, and
 * you vote by tapping the answers on it. With a TV or computer showing the table, the phones turn into
 * controllers: write, vote, and see how you did once the TV has said it. In 开口说 nobody writes: the
 * phone of whoever has the stage says so, and ends their turn.
 */
export function NetPunch({ v, onLeave }: { v: PunchView; onLeave: () => void }) {
  const { room, me, g, now, isHost } = useRoom();
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  // a TV that blinks off (a reload, a Wi-Fi hiccup) doesn't flip every phone into the show and back
  const tv = useLagOff((room?.screens ?? 0) > 0, 5000);
  const who = useWho(room?.seats ?? []);
  const m = v.match;
  const laugh = useLaughs();
  // the phones stay awake through the reveals (and while waiting to vote)
  useWakeLock(true);
  useEffect(() => unlockSpeech(), []);
  useCue(v.phase === "vote" && !!m?.canVote, () => haptic(10));
  useYourTurn(onStage(v) === me);
  useCue(tv && v.phase === "present" && m?.mine !== null && m?.mine !== undefined, () => haptic([20, 40, 20]));
  const vote = useCallback(
    (slot: number) => {
      g("vote", { slot });
      sfx.tap();
      haptic(10);
    },
    [g],
  );

  // the answers in the other language: one phone has them put into it, once they are up, for the whole table
  const may = mayGloss() && v.how?.gloss !== false && !v.how?.say;
  const nobody = v.glosser !== undefined && v.glosser !== me && !room?.seats.some((s) => s.id === v.glosser && s.on);
  const place = Math.max(0, (room?.seats ?? []).filter((s) => s.on).findIndex((s) => s.id === me));
  useEffect(() => {
    if (!may || !nobody) return;
    // (any phone can: the first at the table says so at once, the next only if nobody has by then)
    const t = window.setTimeout(() => g("gloss", { lines: [] }), place * 400);
    return () => window.clearTimeout(t);
  }, [may, nobody, place, g]);
  useGloss(
    may && v.glosser === me,
    m && m.turn === undefined ? m.answers.flatMap((a) => (a.gloss ? [] : [{ text: a.text, ask: m.prompt }])) : [],
    (room?.seats ?? []).map((s) => s.name),
    (got) => g("gloss", { lines: Object.entries(got).map(([text, gloss]) => ({ text, gloss })) }),
  );

  // what this phone has written: it stays here whatever the screen does meanwhile (a TV coming or going)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  // what it sent, shown at once (the room confirms a moment later), and whether one is being changed
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const [again, setAgain] = useState(false);
  const ideas = useIdeas();
  const throwLine = () => {
    g("line", { idea: ideas.roll()[0], lang });
    sfx.dice(0.5, 0.8);
    haptic(12);
  };
  // (by its words: the table's next game has a first round with a first prompt too, and nobody has answered that one)
  const key = (k: number) => `${v.round}:${k}:${v.mine.find((p) => p.k === k)?.prompt.zh ?? ""}`;
  const asks = v.mine.map((p) => ({ k: p.k, prompt: p.prompt }));
  const done = Object.fromEntries(v.mine.map((p) => [p.k, p.done || !!sent[key(p.k)]]));
  const mine = Object.fromEntries(v.mine.map((p) => [p.k, drafts[key(p.k)] ?? { text: p.text }]));
  const all = asks.every((a) => done[a.k]);
  const titled = useReached(v.phase === "write" && !tv ? v.phaseAt + titleS(v.round) * 1000 : 0);
  const left = useCountdown(v.phase === "write" ? v.endsAt : 0, now);
  const seat = room?.seats.find((s) => s.id === me);
  const color = seat ? AV_COLORS[seatColor(seat)] : "var(--gel-orchid)";
  const chatting = v.phase === "write" && asks.length > 0 && (!all || again);

  const send = (k: number, d: Draft) => {
    const stock = isHalf(d, zh);
    g("answer", stock ? { k, safety: true, idea: d.idea, lang } : { k, text: d.text });
    setDrafts((x) => ({ ...x, [key(k)]: d }));
    setSent((s) => ({ ...s, [key(k)]: true }));
    setAgain(false);
  };

  let page: ReactNode;
  if (chatting && titled)
    page = (
      <>
        <div className="pn-wall" aria-hidden="true" />
        <Chat asks={asks} sent={done} drafts={mine} onDraft={(k, d) => setDrafts((x) => ({ ...x, [key(k)]: d }))} onSend={send} roll={ideas.roll} color={color} left={left} />
      </>
    );
  else if (tv && v.phase !== "vote")
    page = (
      <>
        <div className="pn-wall" aria-hidden="true" />
        <Pad v={v} who={who}>
          {v.phase === "write" && asks.length > 0 && <Sent asks={asks} drafts={mine} color={color} onEdit={() => setAgain(true)} />}
        </Pad>
      </>
    );
  else
    page = (
      <>
        <Stage v={v} who={who} now={now} mode="phone" sound={sound && !tv} voice={isHost && sound && !tv && canSpeak()} lang={lang} me={me} onVote={vote} laugh={laugh} />
        {v.phase === "write" && asks.length > 0 && titled && (
          <button type="button" className="pn-edit" onClick={() => setAgain(true)}>
            <Pencil size={16} strokeWidth={2.6} aria-hidden="true" />
            {zh ? "改我的答案" : "Change my answer"}
          </button>
        )}
      </>
    );

  return (
    <NetFrame title={GAME_BY_ID.punchline.name} rules={<Rules zh={zh} />} onLeave={onLeave}>
      <div className="pn is-net" data-phase={v.phase}>
        {page}
        {v.phase === "write" && !asks.length && !v.how?.say && titled && (
          <Line
            as="p"
            className="pn-watching"
            role="status"
            text={v.audience.includes(me) ? (zh ? "这局你是观众：不用写，等着投票，下一局你先写" : "You're in the audience: no writing, just voting. You write first next game") : zh ? "这一轮你负责投票" : "You're voting this round"}
          />
        )}
        <Foot v={v} who={who} chatting={chatting} onDie={throwLine} />
      </div>
    </NetFrame>
  );
}

/** True right away; false only after it has stayed false for `ms`. */
function useLagOff(on: boolean, ms: number) {
  const [held, setHeld] = useState(on);
  useEffect(() => {
    if (on) {
      setHeld(true);
      return;
    }
    const id = window.setTimeout(() => setHeld(false), ms);
    return () => window.clearTimeout(id);
  }, [on, ms]);
  return on || held;
}

/** 开口说: whose turn it is to say theirs, if anybody's. */
const onStage = (v: PunchView) => (v.phase === "present" && v.match?.turn !== undefined ? (v.match.answers[v.match.turn]?.by ?? null) : null);

/* ------------------------------------------------------------------ the buttons */

function Foot({ v, who, chatting, onDie }: { v: PunchView; who: Who; chatting: boolean; onDie: () => void }) {
  const { me, g, isHost } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const m = v.match;
  const next = () => g(v.phase === "end" ? "again" : "next", { step: v.step });
  /** 开口说: after this one, somebody else has the stage */
  const more = m?.turn !== undefined && m.turn + 1 < m.answers.length;
  if (m?.turn !== undefined && onStage(v) === me)
    return (
      <div className="pn-foot">
        {!m.answers[m.turn].safety && (
          <button type="button" className="pn-go is-keep is-die" onClick={onDie}>
            <img src={prop("die-5")} alt="" width={30} height={30} draggable={false} />
            <span>{zh ? "想不出来" : "Stuck?"}</span>
          </button>
        )}
        <Go onClick={() => g("said", { step: v.step })}>{more ? (zh ? "说完了，下一个" : "Next up!") : zh ? "说完了，投票" : "Vote!"}</Go>
      </div>
    );
  if (v.phase === "end")
    return (
      <div className="pn-foot">
        <Keepsake v={v} who={who} />
        {isHost ? <Go onClick={next}>{zh ? "再来一局" : "Play again"}</Go> : <Waiting>{zh ? "等主人再开一局" : "Waiting for the host"}</Waiting>}
      </div>
    );
  if (!isHost) return null;
  // (someone still writing has the keyboard up: the way to stop everybody waits below it)
  const label =
    v.phase === "write"
      ? zh
        ? "不等了，直接开演"
        : "Don't wait, start the show"
      : v.phase === "present"
        ? more
          ? zh
            ? "下一个"
            : "Next up"
          : zh
            ? "直接投票"
            : "Skip to the vote"
        : v.phase === "vote"
          ? zh
            ? "现在揭晓"
            : "Reveal now"
          : v.phase === "scores"
            ? v.round + 1 >= v.rounds
              ? zh
                ? "最后一轮"
                : "The final round"
              : zh
                ? "下一轮"
                : "Next round"
            : m?.final
              ? zh
                ? "颁奖"
                : "The prizes"
              : m && m.n >= m.of
                ? zh
                  ? "看分数"
                  : "See the scores"
                : zh
                  ? "下一题"
                  : "Next prompt";
  // until the first prompt has been played, how this table plays it can still be changed
  const early = !!v.how && v.round === 1 && (v.phase === "write" || (v.how.say && v.phase === "present" && m?.n === 1));
  return (
    <div className={`pn-foot ${chatting ? "is-low" : ""} ${early ? "is-early" : ""}`}>
      {early && <HowLine how={v.how!} />}
      {/* (nobody starts the show over their own half-written answer: that waits till the host's are in) */}
      {!(early && chatting) && (
        <HostRow>
          <HostButton onClick={next}>{v.phase === "write" && v.how?.say ? (zh ? "开演" : "Start the show") : label}</HostButton>
        </HostRow>
      )}
    </div>
  );
}

/** The host's: how the table plays it, on one line, and the sheet to change it. Everybody starts over with the change. */
function HowLine({ how }: { how: How }) {
  const { g } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [open, setOpen] = useState(false);
  const [mine, setMine] = useState(how);
  // (the line under the answers can come and go without anybody starting over)
  const [was, now] = [how, mine].map((h) => JSON.stringify({ ...h, gloss: true }));
  const changed = was !== now;
  return (
    <>
      <button
        type="button"
        className="pn-how"
        onClick={() => {
          setMine(how);
          setOpen(true);
        }}
      >
        <SlidersHorizontal size={18} aria-hidden="true" />
        <span className="pn-how-says">{[!how.say && (zh ? "偷偷写" : "Written"), ...saysHow(how, zh)].filter(Boolean).join(" · ")}</span>
        <span className="pn-how-change">{zh ? "换" : "Change"}</span>
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        lang={lang}
        title={zh ? "这局怎么玩" : "This game"}
        gel={GAME_BY_ID.punchline.gel}
        footer={
          <Button
            block
            size="lg"
            onClick={() => {
              if (changed || (mine.gloss !== false) !== (how.gloss !== false)) {
                g("choose", { ...mine });
                haptic(12);
              }
              setOpen(false);
            }}
          >
            {changed ? (zh ? "就这么玩，重新开始" : "Play it like this") : zh ? "好了" : "Done"}
          </Button>
        }
      >
        <HowForm net how={mine} onChange={(c) => setMine((x) => ({ ...x, ...c }))} />
      </Sheet>
    </>
  );
}

/* ------------------------------------------------------------------ with a TV: the phone is the controller */

/** One thing at a time, and never before the TV has said it. */
function Pad({ v, who, children }: { v: PunchView; who: Who; children?: ReactNode }) {
  const { me, now } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const m = v.match;
  if (v.phase === "write" && v.how?.say) return <Big mascot="cheer" line={zh ? "这局不用打字" : "No typing this game"} small={v.round >= v.rounds ? (zh ? "同一道题，每人说一句，最后每人选三个" : "One prompt. Everybody says theirs, then you each pick three") : zh ? "轮到你上台就说一句，别人的你来投票" : "When you're up, say yours out loud. Vote on everybody else's"} />;
  if (v.phase === "write")
    return (
      <Big mascot={v.writing.includes(me) ? "wow" : "cheer"} line={children ? (zh ? "写好了" : "All sent") : zh ? "你负责投票" : "You're voting"} small={zh ? `看大屏幕，${v.writing.length ? `还有 ${v.writing.length} 个人在写` : "马上开演"}` : `Watch the big screen. ${v.writing.length ? `${v.writing.length} still writing` : "The show is about to start"}`}>
        {children}
      </Big>
    );
  if (v.phase === "present" && m?.turn !== undefined) {
    const a = m.answers[m.turn];
    if (a.by === me) return <OnStage v={v} m={m} now={now} />;
    const name = a.by ? who(a.by).name : "";
    const mine = m.mine === null ? "" : m.mine > m.turn ? (m.mine === m.turn + 1 ? (zh ? "下一个就是你，想好了吗" : "You're next. Got yours?") : zh ? "一会儿就到你" : "Your turn is coming") : zh ? "你说完了，看他们的" : "Yours is done. Now theirs";
    return <Big mascot={m.mine === m.turn + 1 ? "wow" : "right"} line={zh ? `听 ${name} 说` : `${name} is up`} small={mine || (zh ? "都说完了你来投票" : "You vote once they're done")} />;
  }
  if (v.phase === "present" && m) {
    const mine = m.mine !== null ? m.answers[m.mine] : null;
    if (mine) return <Yours m={m} text={mine.text} />;
    return <Big mascot="right" line={zh ? "看大屏幕" : "Watch the big screen"} small={zh ? "马上轮到你投票" : "You vote in a moment"} />;
  }
  if (v.phase === "result" && m) return <ResultPad v={v} m={m} />;
  return <StandingPad v={v} who={who} />;
}

function Big({ mascot, line, small, children }: { mascot: string; line: string; small?: string; children?: ReactNode }) {
  return (
    <div className="pn-pad">
      <img className="pn-pad-toy" src={art("mascot", mascot)} alt="" draggable={false} />
      <Line className="pn-pad-line" text={line} />
      {small && <Line as="p" className="pn-pad-small" text={small} />}
      {children}
    </div>
  );
}

const sideOf = (m: PunchMatch, slot: number) => (m.final ? ROWS[slot % ROWS.length] : SIDES[slot]);

/** 开口说: the stage is yours. What to do, how long there is, and the line the die gave, if it came to that. */
function OnStage({ v, m, now }: { v: PunchView; m: PunchMatch; now: () => number }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const a = m.answers[m.turn!];
  return (
    <div className="pn-pad is-flood is-on" style={{ ["--side" as string]: sideOf(m, m.turn!) } as React.CSSProperties}>
      <Line className="pn-pad-ask" text={zh ? m.prompt.zh : m.prompt.en} />
      <span className="pn-pad-toy">
        <Comedian side={m.turn === 0 ? 0 : 1} pose="talk" />
      </span>
      <Line className="pn-pad-line" text={a.safety ? (zh ? "念出来！" : "Read it out!") : zh ? "轮到你，说一句！" : "You're up. Say yours!"} />
      {a.safety && <Line as="p" className="pn-pad-quote" text={a.text} />}
      <TurnClock m={m} phaseAt={v.phaseAt} now={now} sound={false} lang={lang} />
    </div>
  );
}

/** Your answer is up there right now, and only you know. */
function Yours({ m, text }: { m: PunchMatch; text: string }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className="pn-pad is-flood" style={{ ["--side" as string]: sideOf(m, m.mine!) } as React.CSSProperties}>
      <span className="pn-pad-toy">
        <Comedian side={m.mine === 0 ? 0 : 1} pose="talk" />
      </span>
      <Line className="pn-pad-line" text={zh ? "台上有你的，别笑场" : "One of these is yours. Keep a straight face"} />
      <Line as="p" className="pn-pad-quote" text={text} />
    </div>
  );
}

/** Your result, only once the TV has revealed it: the phone never spoils the show. */
function ResultPad({ v, m }: { v: PunchView; m: PunchMatch }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const counts = m.answers.map((a) => a.votes ?? 0);
  const top = Math.max(0, ...counts);
  const slot = m.mine;
  const mine = slot !== null ? m.answers[slot] : null;
  const swept = m.sweep !== null && m.sweep === slot;
  // the moment the TV says it: the votes are in and the points land
  const only = m.answers.find((a) => a.text);
  const at = m.final ? finalSortAt(top) + 2200 : m.forfeit ? forfeitBeats(m.prompt, only?.text ?? "").points : swept ? RESULT_BEATS.decide + 200 : RESULT_BEATS.points;
  const out = useReached(v.phaseAt + at);
  useCue(out && swept, () => haptic([30, 60, 30, 60, 60]));
  if (!out) return <Big mascot="wow" line={zh ? "揭晓了，看大屏幕" : "It's the reveal. Look up"} />;
  if (mine && slot !== null) {
    const n = mine.votes ?? 0;
    const won = n > 0 && n === top && counts.filter((c) => c === top).length === 1;
    const line = m.forfeit ? (mine.text ? (zh ? "对面交了白卷" : "They left it blank") : zh ? "你交了白卷" : "You left it blank") : swept ? "" : won ? (zh ? "你赢了！" : "You won!") : n === top && n > 0 ? (zh ? "平手" : "A tie") : m.final ? (zh ? `${n} 票` : `${n} ${n === 1 ? "vote" : "votes"}`) : zh ? "被钩下台了" : "Off you go";
    return (
      <div className={`pn-pad is-flood ${won || swept ? "is-won" : ""}`} style={{ ["--side" as string]: sideOf(m, slot) } as React.CSSProperties}>
        {swept ? (
          <img className="pn-pad-word" src={pic(`word-${lang}`)} alt={zh ? "神回复！" : "Punchline!"} draggable={false} />
        ) : (
          <span className="pn-pad-toy">
            <Comedian side={slot === 0 ? 0 : 1} pose={won ? "win" : (m.final ? n > 0 : n === top && n > 0) ? "wow" : "lose"} />
          </span>
        )}
        {line && <Line className="pn-pad-line" text={line} />}
        <b className="pn-pad-points tabular">+{mine.points ?? 0}</b>
        {!m.forfeit && !m.final && <p className="pn-pad-small">{zh ? `${n} 票` : `${n} ${n === 1 ? "vote" : "votes"}`}</p>}
        {mine.safety && <p className="pn-pad-small">{zh ? "现成的答案，分数减半" : "Stock answer: half points"}</p>}
      </div>
    );
  }
  const picked = m.final ? undefined : m.myVotes[0];
  if (picked !== undefined) {
    const tie = counts.filter((c) => c === top).length > 1;
    const right = !tie && counts[picked] === top;
    return <Big mascot={tie ? "wow" : right ? "cheer" : "dizzy"} line={tie ? (zh ? "平局" : "A tie") : right ? (zh ? "你有眼光" : "Good taste") : zh ? "你投的输了" : "Yours lost"} small={right ? (zh ? "你投的那句赢了" : "The one you picked won") : undefined} />;
  }
  return <Big mascot="right" line={zh ? "看大屏幕" : "Watch the big screen"} />;
}

const STANDINGS_AT = 2900; // the TV's score race changes places then

function StandingPad({ v, who }: { v: PunchView; who: Who }) {
  const { me } = useRoom();
  const { lang } = useStore();
  const custom = usePenaltyText().isCustom;
  const zh = lang === "zh";
  const end = v.phase === "end";
  const out = useReached(v.phaseAt + (end ? END_BEATS.winner + 300 : STANDINGS_AT));
  const titled = useReached(v.phaseAt + END_BEATS.titles);
  const ranked = v.players.slice().sort((a, b) => (v.scores[b] ?? 0) - (v.scores[a] ?? 0));
  const place = (pid: string) => 1 + ranked.filter((p) => (v.scores[p] ?? 0) > (v.scores[pid] ?? 0)).length;
  if (!out) return <Big mascot="wow" line={end ? (zh ? "金话筒要揭晓了" : "Here comes the golden mic") : zh ? "看大屏幕上的排名" : "Standings on the big screen"} />;
  if (!v.players.includes(me)) {
    const lead = ranked[0];
    return (
      <Big mascot="cheer" line={lead ? (end ? (zh ? `${who(lead).name} 赢了` : `${who(lead).name} wins`) : zh ? `${who(lead).name} 领先` : `${who(lead).name} leads`) : ""} small={zh ? "下一局你先写" : "You write first next game"} />
    );
  }
  const n = place(me);
  const title = titled ? v.titles?.[me] : undefined;
  return (
    <div className="pn-pad">
      <span className="pn-pad-face">
        {who(me).face(112)}
        {n === 1 && <img className="pn-crown" src={pic("crown")} alt="" draggable={false} />}
      </span>
      <strong className="pn-pad-line">{end && title ? (zh ? PUNCH_TITLES[title].name.zh : PUNCH_TITLES[title].name.en) : zh ? `第 ${n} 名` : `#${n}`}</strong>
      <b className="pn-pad-points tabular">{v.scores[me] ?? 0}</b>
      <p className="pn-pad-small">
        {end && title ? (zh ? PUNCH_TITLES[title].why.zh : PUNCH_TITLES[title].why.en) : zh ? "分" : "points"}
        {end && v.last?.includes(me) && (custom ? (zh ? "。最后一名受罚" : ". Last place takes the penalty") : zh ? "。最后一名喝一杯" : ". Last place drinks a full glass")}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ the rules */

function Rules({ zh }: { zh: boolean }) {
  const custom = usePenaltyText().isCustom;
  if (zh)
    return (
      <>
        <p>前两轮：每道题两个人写，每人写两道。写完开演，答案一题一题亮出来，不说是谁写的，其他人点一下投票。</p>
        <p>每题 1000 分，按票数分，赢的多 100。拿走所有票就是神回复，再加 250。第二轮分数翻倍。{custom ? "票少的受罚。" : "票少的喝一口，一票都没有的喝两口。"}</p>
        <p>最后一轮：所有人写同一道题，每人选三个最好笑的，按票数分 4000 分。{custom ? "总分最低的受罚。" : "总分最低的喝一杯。"}</p>
        <p>主人开局时可以换玩法：选题目，或者「开口说」。开口说不用打字，轮到谁上台，谁当场说一句，说完在自己手机上点一下，其他人投票。</p>
        <p>想不出来就掷骰子，有三句现成的可以挑，分数减半。超过 8 个人时，多出来的人当观众，一起投票，下一局先写。有电视或电脑当大屏幕时，手机就是遥控器。</p>
      </>
    );
  return (
    <>
      <p>Rounds one and two: every prompt goes to two players, and everyone writes two. Then the show starts: the answers go up one prompt at a time, without names, and everyone else taps to vote.</p>
      <p>Each prompt splits 1,000 points by votes, plus 100 for the winner. Take every vote for a Punchline: 250 more. Round two counts double. {custom ? "Fewer votes takes the penalty." : "Fewer votes drinks a sip, two if there were none at all."}</p>
      <p>The last round: everyone answers the same prompt and picks three favorites, 4,000 points split by votes. {custom ? "The lowest total takes the penalty." : "The lowest total drinks a full glass."}</p>
      <p>At the start the host can change how you play: what the prompts are about, or saying it out loud. Then nobody types: whoever is up says theirs on the spot, taps their phone when they're done, and everyone else votes.</p>
      <p>Stuck? Throw the die for three stock answers. They score half. Past eight players, the rest are the audience: they vote too, and write first next game. With a TV or computer as the big screen, the phones are the controllers.</p>
    </>
  );
}
