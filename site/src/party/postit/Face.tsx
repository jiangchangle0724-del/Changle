import { Eye, Flag, Lightbulb } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Sheet } from "../../components/Sheet";
import type { HeadsDeck } from "../../data/postit";
import type { T } from "../../i18n";
import { personHue } from "../../lib/people";
import { afterTap, Tick } from "../../lib/tick";
import { track } from "../../lib/track";
import type { Player } from "../../store";
import type { usePenalty } from "../../games/GameShell";
import { Switch } from "../../ui/Switch";
import { useWakeLock } from "../sensors";
import { Board, type Seat } from "./Board";
import { answered, facing as faceUp, giveUp, gotIt, HINTS, hinted, last, lookAgain, looked, mended, notYet, offer, other, push, setAside, turned, type Duel, type Side } from "./duel";
import { paper as sound, tick } from "./feel";
import { NoteSays, Who } from "./notes";
import { Peek } from "./Peek";
import { Podium } from "./Podium";
import { Reveal } from "./Reveal";
import { TEAMS, upFor } from "./teams";
import { markSeen, pileOf } from "./words";
import "./face.css";

export type FaceKept = { d: Duel; facing: boolean };
/** How far a match has got when they go back to the shelf for another deck in the middle of it. */
type So = { round: number; wins: [number, number] };

/** a finger's phone lies between two people; a computer's screen stands in front of both */
const across = () => typeof matchMedia === "undefined" || matchMedia("(pointer: coarse)").matches;

/**
 * 面对面, the whole of it on one phone (duel.ts has the rules): each looks at the other's word, the phone goes down
 * between them (Board.tsx), and whoever says their own word first takes it off their forehead (Reveal.tsx). The game's
 * frame asks for what there is to show and to press.
 */
export function useFace({
  deck,
  family,
  zh,
  players,
  sides,
  penalty,
  saved,
  onLosing,
  onOut,
  onShelf,
}: {
  deck: HeadsDeck;
  family: boolean;
  zh: boolean;
  players: Player[];
  /** the two sides, by player (empty where nobody has said a name) */
  sides: string[][];
  penalty: ReturnType<typeof usePenalty>;
  saved?: FaceKept;
  /** the name a penalty is stamped with when it isn't everybody's own */
  onLosing: (name: string | undefined) => void;
  /** what was on their foreheads is no secret any more */
  onOut: (words: T[]) => void;
  /** back to the decks */
  onShelf: () => void;
}) {
  const [d, setD] = useState<Duel | null>(saved?.d ?? null);
  const [facing, setFacing] = useState(saved?.facing ?? across());
  const [menu, setMenu] = useState(false);
  const [seen, setSeen] = useState(false);
  const so = useRef<So | null>(null);
  const pile = useRef<T[]>([]);
  const lang = zh ? "zh" : "en";
  const step = d?.step;
  useWakeLock(step === "peek" || step === "board" || step === "won");

  /** Who is up for a side in a round. */
  const upAt = (s: Side, round: number): Seat & { id?: string } => {
    const id = upFor(sides[s] ?? [], round);
    const i = players.findIndex((p) => p.id === id);
    const team = TEAMS[s];
    return i < 0 ? { name: team.name[lang], color: team.who, paper: team.paper } : { id, name: players[i].name, color: personHue(i), paper: team.paper };
  };
  const round = d?.round ?? 0;
  const seats: [Seat & { id?: string }, Seat & { id?: string }] = [upAt(0, round), upAt(1, round)];
  /** more than one against one: the score is the sides' */
  const teamed = sides.some((t) => t.length > 1);
  const sideName = (s: Side) => (teamed ? TEAMS[s].name[lang] : seats[s].name);

  const two = (): [T, T] => {
    const out: T[] = [];
    while (out.length < 2) {
      if (!pile.current.length) pile.current = pileOf(deck, family).filter((w) => !out.some((x) => x.zh === w.zh));
      const w = pile.current.pop();
      if (!w) break;
      markSeen(w);
      out.push(w);
    }
    return [out[0], out[1] ?? out[0]];
  };
  const deal = (from: So) => {
    pile.current = [];
    fined.current = -1;
    setSeen(false);
    setD(faceUp(two(), from.round, from.wins));
  };
  const start = () => deal(so.current ?? { round: 0, wins: [0, 0] });
  const nextUp = () => d && deal({ round: d.round + 1, wins: d.wins });

  const move = (to: (d: Duel) => Duel) => setD((x) => x && to(x));
  /** A tap that moves the game on. */
  const go = (to: () => void) => {
    tick();
    afterTap(to);
  };

  // whoever didn't get it drinks (both, if neither did): once for each pair, a moment after the words are out
  const fined = useRef(saved?.d.step === "over" ? saved.d.round : -1);
  /** a penalty that is on its way: it comes at once when somebody goes on sooner than that, and then on it goes */
  const due = useRef<((then?: () => void) => void) | null>(null);
  useEffect(() => {
    if (!d || d.step !== "over" || fined.current === d.round) return;
    fined.current = d.round;
    onOut(d.words);
    const who = d.won === null ? [seats[0].name, seats[1].name] : [seats[other(d.won)].name];
    const note = d.won === null ? (zh ? "谁也没猜出来" : "Neither got it") : zh ? "没先猜出来" : "Second to get it";
    onLosing(undefined);
    const id = window.setTimeout(() => due.current?.(), 1900);
    due.current = (then) => {
      window.clearTimeout(id);
      due.current = null;
      penalty.show({ who, kind: "sip", note }, then);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d?.step, d?.round]);
  useEffect(() => () => void (due.current = null), []);
  /** On from the two words. */
  const on = (to: () => void) => () => (due.current ? due.current(to) : to());

  const settle = () => {
    if (!d || d.wins[0] === d.wins[1]) return;
    const s: Side = d.wins[0] < d.wins[1] ? 0 : 1;
    const names = players.filter((p) => sides[s].includes(p.id)).map((p) => p.name);
    onLosing(TEAMS[s].name[lang]);
    window.setTimeout(() => penalty.show({ who: names.length ? names : [TEAMS[s].name[lang]], kind: "sip", note: zh ? "整队输了" : "Your side lost" }), 2400);
  };

  const btn = (key: string, text: string, does: () => void, main = false, off = false) => (
    <button key={key} type="button" className={`btn ${main ? "btn-primary " : ""}btn-lg`} disabled={off} onClick={() => go(does)}>
      {text}
      <Tick />
    </button>
  );
  const another = () => {
    so.current = d && d.step === "over" && !(teamed && last(d, sides)) ? { round: d.round + 1, wins: d.wins } : null;
    setD(null);
    onShelf();
  };

  let actions: ReactNode;
  let body: ReactNode = null;
  const says = (word: T) => <NoteSays note={word} zh={zh} both />;
  const spaced = (name: string) => (zh && /[a-z0-9]$/i.test(name) ? `${name} ` : name);

  if (d?.step === "peek") {
    const by = seats[d.looks];
    const of = seats[other(d.looks)];
    const next = d.again ? (zh ? "看好了，接着来" : "Got it, carry on") : d.looks === 0 ? (zh ? `看好了，给 ${of.name}` : `Got it. Pass to ${of.name}`) : zh ? "看好了，放中间" : "Got it. Put it down between you";
    actions = btn(`peek-${d.looks}-${d.again}`, seen ? next : zh ? "先按住看一眼" : "Hold the note to look", () => (setSeen(false), move(looked)), true, !seen);
    body = (
      <section className="pi-peek" key={`${d.round}-${d.looks}-${d.again}`}>
        <p className="pass-lead">{d.again ? (zh ? "忘了？手机给" : "Forgot? Phone to") : zh ? "手机给" : "Phone to"}</p>
        <p className="pass-name">{by.name}</p>
        <Peek word={d.words[other(d.looks)]} of={spaced(of.name)} paper={of.paper} zh={zh} onSeen={() => setSeen(true)} />
        <p className="pi-peek-away">{zh ? `${spaced(of.name)}别看，其他人都可以看` : `Not you, ${of.name}. Everyone else can look`}</p>
      </section>
    );
  } else if (d?.step === "board" || d?.step === "won") {
    const won = d.step === "won" && d.won !== null ? d.won : null;
    body =
      won === null ? (
        <Board
          d={d}
          seats={seats}
          range={deck.name[lang] || (zh ? "我们的词" : "Our words")}
          offered={offer(d, d.asks, deck.id)}
          zh={zh}
          facing={facing}
          paused={menu}
          onPush={(q) => move((x) => push(x, q))}
          onAside={(q) => move((x) => setAside(x, q))}
          onAnswer={(yes) => move((x) => answered(x, yes))}
          onGot={() => move((x) => gotIt(x))}
          onMend={(s) => move((x) => mended(x, s))}
          onMenu={() => setMenu(true)}
        />
      ) : (
        <Reveal color={seats[won].color} paper={seats[won].paper} note={d.words[won]} title={zh ? `${spaced(seats[won].name)}猜中了！` : `${seats[won].name} got it!`} zh={zh} onDone={() => move((x) => turned(x))} onNotYet={() => move((x) => notYet(x))} />
      );
  } else if (d?.step === "over") {
    const isLast = teamed && last(d, sides);
    const [a, b] = [upAt(0, d.round + 1), upAt(1, d.round + 1)];
    actions = isLast ? (
      btn("which", zh ? "看哪队赢" : "See which side won", on(() => setD({ ...d, step: "final" })), true)
    ) : (
      <>
        {btn("deck", zh ? "换一本词" : "Another deck", on(another))}
        {btn("next", teamed ? (zh ? "下一组" : "Next two") : zh ? "再来一张" : "Go again", on(() => (teamed || track("again", "postit", "one"), nextUp())), true)}
      </>
    );
    body = (
      <section className="pi-outcome">
        <h2 className="pl-board-title">{d.won === null ? (zh ? "谁也没猜出来" : "Neither of you got it") : zh ? `${spaced(seats[d.won].name)}先猜出来` : `${seats[d.won].name} got it first`}</h2>
        <ul className="pi-outcome-two">
          {([0, 1] as const).map((s) => (
            <li key={s} className={d.won === s ? "is-won" : ""}>
              <span className="pi-outcome-who">
                <Who color={seats[s].color} paper={seats[s].paper}>
                  {says(d.words[s])}
                </Who>
                {d.won === s && <img className="pi-outcome-crown" src="/art/v1/rogue/crown.webp" alt="" width={280} height={280} draggable={false} />}
              </span>
              <strong>{seats[s].name}</strong>
              <small>{zh ? `问了 ${d.said[s].length + (d.won === s ? 1 : 0)} 次` : `${d.said[s].length + (d.won === s ? 1 : 0)} asked`}</small>
            </li>
          ))}
        </ul>
        <p className="pi-outcome-score" aria-label={`${sideName(0)} ${d.wins[0]}, ${sideName(1)} ${d.wins[1]}`}>
          <span>{sideName(0)}</span>
          <b className="tabular">{d.wins[0]}</b>
          <i aria-hidden="true">:</i>
          <b className="tabular">{d.wins[1]}</b>
          <span>{sideName(1)}</span>
        </p>
        {teamed && !isLast && <p className="pi-outcome-next">{zh ? `下一组：${a.name} 对 ${b.name}` : `Next: ${a.name} and ${b.name}`}</p>}
      </section>
    );
  } else if (d?.step === "final") {
    actions = (
      <>
        {btn("deck", zh ? "换一本词" : "Another deck", another)}
        {btn("again", zh ? "再来一轮" : "Go again", () => (track("again", "postit", "one"), deal({ round: 0, wins: [0, 0] })), true)}
      </>
    );
    body = (
      <>
        <h2 className="pl-board-title">{d.wins[0] === d.wins[1] ? (zh ? "两队打平" : "It's a draw") : zh ? "看哪队头上最高" : "Tallest pile wins"}</h2>
        <Podium rows={([0, 1] as const).map((s) => ({ id: `side-${s}`, name: TEAMS[s].name[lang], color: seats[s].color, paper: TEAMS[s].paper, score: d.wins[s] }))} paper={TEAMS[0].paper} zh={zh} onDone={settle} />
      </>
    );
  }

  const row = (icon: ReactNode, text: string, does: () => void, off = false) => (
    <button
      type="button"
      className="pi-menu-row"
      disabled={off}
      onClick={() =>
        go(() => {
          setMenu(false);
          does();
        })
      }
    >
      {icon}
      <span>{text}</span>
      <Tick />
    </button>
  );
  const extra = d && (
    <Sheet open={menu && d.step === "board"} onClose={() => setMenu(false)} title={zh ? "停一下" : "Paused"} gel="var(--gel-lemon)">
      <div className="pi-menu">
        {([0, 1] as const).map((s) => (
          <span key={s}>{row(<Eye aria-hidden="true" />, zh ? `${spaced(seats[s].name)}忘了，再看一眼` : `${seats[s].name} forgot: look again`, () => (setSeen(false), move((x) => lookAgain(x, s))))}</span>
        ))}
        {row(<Lightbulb aria-hidden="true" />, d.hints >= HINTS ? (zh ? "提示给完了" : "No more hints") : d.hints ? (zh ? "再给一点：第一个字" : "One more: the first letter") : zh ? "给个提示：几个字" : "A hint: how many letters", () => (sound.stick(), move((x) => hinted(x))), d.hints >= HINTS)}
        <div className="pi-menu-row is-switch">
          <Switch block on={!facing} onChange={(yes) => (tick(), setFacing(!yes))}>
            <strong>{zh ? "两边都朝着我" : "Both halves towards me"}</strong>
            <small>{zh ? "一个人拿着手机当裁判" : "For one person holding the phone as referee"}</small>
          </Switch>
        </div>
        {row(<Flag aria-hidden="true" />, zh ? "都不猜了，揭晓" : "Give up, show the words", () => (sound.flip(), move((x) => giveUp(x))))}
      </div>
      <div className="game-setup-done">
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => go(() => setMenu(false))}>
          {zh ? "继续" : "Carry on"}
          <Tick />
        </button>
      </div>
    </Sheet>
  );

  return {
    /** what is kept for a phone that closes in the middle of it */
    kept: useMemo<FaceKept | undefined>(() => (d ? { d, facing } : undefined), [d, facing]),
    going: !!d && d.step !== "final",
    /** the frame marks the game as under way by it */
    turn: d ? (seats[d.step === "peek" ? d.looks : d.asks].id ?? "side") : undefined,
    actions,
    body: (
      <>
        {body}
        {extra}
      </>
    ),
    start,
    /** the people or the sides are other ones now: nothing goes on from before */
    forget: () => void (so.current = null),
  };
}
