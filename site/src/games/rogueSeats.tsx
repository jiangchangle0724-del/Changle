/**
 * 报数 (Jan 1; Steve, after a party: 左边右边都很不明确): a table is seated as the room is by counting off, the way everyone
 * once did at school. The first one is number one; whoever sits on their right is two, and so on round the table: a
 * second each, and the table on the screens is the one in the room. Online everybody presses their own phone, and the
 * host may press for whoever isn't holding theirs; on one phone the people are touched in order, or it goes round and
 * each touches themselves.
 *
 * And the people as a grid to be touched, for a table with too many round it to hit the right one.
 */
import { Hand as HandIcon, Undo2, UsersRound } from "lucide-react";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { AV_COLORS } from "../account/Avatar";
import { haptic, sfx } from "../lib/sfx";
import { useStore } from "../store";
import { seatArt } from "./rogueArt";
import { hostSays, warmCount, type Table } from "./rogueHost";
import "../styles/rogue-seats.css";

export type Sitting = { id: string; name: string; color: number; away?: boolean };

/** More than this many round the table, and whoever is to be picked stands in a grid instead. */
export const RING_MAX = 9;

/** One of them: their 团子 and their name. */
const Face = ({ p, mood = "idle" }: { p: Sitting; mood?: "idle" | "cheer" }) => (
  <>
    <img src={seatArt(p.color, p.away ? "blink" : mood)} alt="" draggable={false} />
    <b>{p.name}</b>
  </>
);

/**
 * Everyone to be picked from, big enough for a thumb. `lit`: the light that picks for you is on them; `can`: only these
 * may be touched just now; `quick`: a race, where a touch counts the moment the finger lands; `marks`: what each has over their head.
 */
export function PeopleGrid({ people, onPick, pickWord, lit = null, can, quick = false, marks, label }: { people: Sitting[]; onPick?: (id: string) => void; pickWord?: string; lit?: string | null; can?: string[]; quick?: boolean; marks?: Record<string, ReactNode | undefined>; label: string }) {
  const { lang } = useStore();
  return (
    <div className="rgq-people" data-many={people.length > 12 ? "" : undefined} role="group" aria-label={label}>
      <div className="rgq-grid" style={{ "--n": people.length } as CSSProperties}>
        {people.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`rgq-one ${lit === p.id ? "is-lit" : ""} ${lit && lit !== p.id ? "is-off" : ""} ${p.away ? "is-away" : ""}`}
            style={{ "--tc": AV_COLORS[p.color] } as CSSProperties}
            aria-label={pickWord ? (lang === "zh" ? `${p.name}，${pickWord}` : `${p.name}: ${pickWord}`) : p.name}
            disabled={!onPick || (!!can && !can.includes(p.id))}
            onPointerDown={quick ? () => onPick?.(p.id) : undefined}
            onClick={(e) => {
              // (a race has already counted the finger; a click with no pointer behind it is a keyboard's)
              if (quick && e.detail !== 0) return;
              if (!quick) haptic(14);
              onPick?.(p.id);
            }}
          >
            <Face p={p} />
            {marks?.[p.id] !== undefined && <i className="rgq-mark">{marks[p.id]}</i>}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Before the first card: the way to count off. Loud at a big table, a line at a small one; `again`: they are seated already. */
export function SeatOffer({ big, again, onStart, loud }: { big: boolean; again: boolean; onStart: () => void; /** this screen will say the numbers */ loud: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  useEffect(() => {
    if (loud && big && !again) warmCount(lang);
  }, [loud, big, again, lang]);
  const start = () => {
    haptic(12);
    onStart();
  };
  if (!big || again)
    return (
      <button type="button" className="rgq-again" onClick={start}>
        {again ? (zh ? "有人换了座位？再报一次数" : "Somebody moved? Count off again") : zh ? "坐的顺序不对？报个数" : "Sitting in another order? Count off"}
      </button>
    );
  return (
    <button type="button" className="rgq-offer" onClick={start}>
      <UsersRound aria-hidden="true" />
      <span>
        <b>{zh ? "人多，先报数排座位" : "Count off for seats"}</b>
        <small>{zh ? "往右一个一个来，十几秒" : "To the right, one by one"}</small>
      </span>
      <em>{zh ? "报数" : "Start"}</em>
    </button>
  );
}

export type CountWay = "one" | "host" | "phone" | "look" | "tv";

/**
 * Counting off. `line`: who has, in order. `way`: on one phone, or the host's, everybody left can be touched; any other
 * phone has one thing to say, and says whom it sits beside, so that nobody presses who doesn't; the big screen (and a
 * phone that only looks on) shows it all.
 */
export function CountOff({ people, line, way, me, onHere, onOops, onStop, onEnough }: { people: Sitting[]; line: string[]; way: CountWay; me?: string; onHere?: (id: string) => void; onOops?: () => void; onStop?: () => void; onEnough?: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const of = (id: string) => people.find((p) => p.id === id);
  const sat = line.map(of).filter((p): p is Sitting => !!p);
  const last = sat[sat.length - 1] ?? null;
  const left = people.filter((p) => !line.includes(p.id));
  const mine = me ? line.indexOf(me) : -1;
  const runs = way === "one" || way === "host";
  const named = (p: Sitting) => <b style={{ color: AV_COLORS[p.color] }}>{p.id === me ? (zh ? "你" : "you") : p.name}</b>;
  const row = useRef<HTMLOListElement>(null);
  // (the one who has just pressed stays in sight)
  useEffect(() => {
    const el = row.current;
    el?.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [line.length]);

  let ask: ReactNode;
  let under: ReactNode = null;
  if (way === "phone" && mine >= 0) {
    ask = zh ? <>你是 {mine + 1} 号</> : <>You are number {mine + 1}</>;
    under = mine === line.length - 1 ? (zh ? "让你右手边的人按一下手机" : "Now whoever is on your right") : last && (zh ? <>到 {named(last)} 右手边的人了</> : <>Now whoever is on {named(last)}&rsquo;s right</>);
  } else if (!last) ask = zh ? "谁先抽第一张？" : "Who draws first?";
  else {
    ask = last.id === me ? (zh ? "谁坐在你右手边？" : "Who is on your right?") : zh ? <>谁坐在 {named(last)} 右手边？</> : <>Who is on {named(last)}&rsquo;s right?</>;
    if (way === "host") under = zh ? "让 TA 按自己的手机，或者你替 TA 点" : "They press their own phone, or you tap them";
    else if (way === "one") under = zh ? "一个一个点，或者手机往右传，自己点自己" : "Tap them one by one, or pass the phone to the right";
    else if (way !== "phone") under = zh ? "看手机，是你就按" : "Look at your phone. If it's you, press";
  }

  return (
    <section className={`rgq is-${way}`} aria-label={zh ? "报数排座位" : "Counting off"} lang={lang}>
      <h2>{zh ? "报数" : "Count off"}</h2>
      <ol ref={row} className="rgq-line">
        {sat.map((p, i) => (
          <li key={p.id} className={i === sat.length - 1 ? "is-last" : ""} style={{ "--tc": AV_COLORS[p.color] } as CSSProperties}>
            <i className="tabular">{i + 1}</i>
            <Face p={p} mood={i === sat.length - 1 ? "cheer" : "idle"} />
          </li>
        ))}
        {left.length > 0 && (
          <li className="is-next" aria-hidden="true">
            <i className="tabular">{sat.length + 1}</i>
            <span>?</span>
          </li>
        )}
      </ol>
      <div className="rgq-ask">
        <p role="status">{ask}</p>
        {under && <small>{under}</small>}
      </div>
      {way === "phone" && mine < 0 && (
        <button
          type="button"
          className="rgq-me"
          onClick={() => {
            haptic([14, 30, 14]);
            onHere?.(me ?? "");
          }}
        >
          <HandIcon aria-hidden="true" />
          <b>{zh ? "是我" : "That's me"}</b>
        </button>
      )}
      {way === "phone" && mine >= 0 && of(me!) && <img className="rgq-mine" src={seatArt(of(me!)!.color, "cheer")} alt="" draggable={false} />}
      {way === "phone" && mine >= 0 && mine === line.length - 1 && line.length > 1 && (
        <button type="button" className="btn btn-lg btn-ghost" onClick={onOops}>
          <Undo2 size={18} strokeWidth={2.6} aria-hidden="true" />
          {zh ? "按错了" : "Not me"}
        </button>
      )}
      {runs && <PeopleGrid people={left} onPick={onHere} label={zh ? "还没报数的人" : "Still to count off"} />}
      {runs && (
        <div className="rgq-foot">
          <button type="button" className="btn btn-lg btn-ghost" onClick={onStop}>
            {zh ? "不排了" : "Cancel"}
          </button>
          {line.length > 1 && (
            <button type="button" className="btn btn-lg btn-ghost is-back" onClick={onOops} aria-label={zh ? "退一步" : "Undo"}>
              <Undo2 size={20} strokeWidth={2.6} aria-hidden="true" />
            </button>
          )}
          {line.length > 1 && (
            <button type="button" className="btn btn-lg btn-porcelain" onClick={onEnough}>
              {zh ? "就这样坐" : "Good enough"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** Somebody who came late to a table that is seated: one tap on their own phone, and their turn comes where they sit. */
export function LateSeat({ people, onPick, onSkip }: { people: Sitting[]; onPick: (id: string) => void; onSkip: () => void }) {
  const zh = useStore().lang === "zh";
  return (
    <section className="rgq is-late" aria-label={zh ? "你坐在哪" : "Your seat"}>
      <h2>{zh ? "你来得正好" : "Just in time"}</h2>
      <div className="rgq-ask">
        <p>{zh ? "谁坐在你左手边？" : "Who is on your left?"}</p>
        <small>{zh ? "点一下，TA 抽完就轮到你" : "Tap them. You draw right after they do"}</small>
      </div>
      <PeopleGrid people={people} onPick={onPick} label={zh ? "谁坐在你左手边" : "Who is on your left"} />
      <div className="rgq-foot">
        <button type="button" className="btn btn-lg btn-ghost" onClick={onSkip}>
          {zh ? "不在这儿，先排最后" : "Not here. Put me last"}
        </button>
      </div>
    </section>
  );
}

/** Each of them is heard: a note higher every time, and the host's voice says the number. One screen sounds it (`on`). */
export function useCountSound(line: string[] | null | undefined, on: boolean, table: Table) {
  const was = useRef<number | null>(null);
  const n = line ? line.length : null;
  useEffect(() => {
    const before = was.current;
    was.current = n;
    if (!on) return;
    if (n === null) {
      // (everyone is seated, or it was called off)
      if (before !== null && before > 1) {
        sfx.sit();
        hostSays("seated", table, 0.5);
      }
      return;
    }
    if (before === null) {
      warmCount(table.lang);
      return hostSays("line", table, 0.1);
    }
    if (n > before) {
      sfx.pluck(n - 1);
      if (n <= 20) hostSays(`n${n}` as "n1", table, 0.06);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, on]);
}
