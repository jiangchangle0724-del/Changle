/**
 * 报数 (Jan 1; Steve, after a party: 左边右边都很不明确): a table is seated as the room is by counting off, the way everyone
 * once did at school. The first one is number one; whoever sits on their right is two, and so on round the table: a
 * second each, and the table on the screens is the one in the room. Online everybody presses their own phone, and the
 * host may press for whoever isn't holding theirs (online/table/Count.tsx, for every game); on one phone the people are
 * touched in order, or it goes round and each touches themselves (流氓十三张: rogueSeats.tsx).
 *
 * And the people as a grid to be touched, for a table with too many round it to hit the right one. What somebody looks
 * like is each screen's own business (`face`), so that this knows no game.
 */
import { Hand as HandIcon, Undo2 } from "lucide-react";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { AV_COLORS } from "../account/Avatar";
import { haptic } from "../lib/sfx";
import { useStore } from "../store";
import "../styles/count-off.css";

export type Sitting = { id: string; name: string; color: number; away?: boolean };
/** How this screen draws somebody: as big as the box it is put in. */
export type FaceOf = (p: Sitting, mood: "idle" | "cheer") => ReactNode;

/** One of them: what they look like, and their name. */
const One = ({ p, face, mood = "idle" }: { p: Sitting; face: FaceOf; mood?: "idle" | "cheer" }) => (
  <>
    <span className="rgq-face" aria-hidden="true">
      {face(p, mood)}
    </span>
    <b>{p.name}</b>
  </>
);

export type GridProps = { people: Sitting[]; face: FaceOf; onPick?: (id: string) => void; pickWord?: string; lit?: string | null; can?: string[]; quick?: boolean; marks?: Record<string, ReactNode | undefined>; label: string };
/**
 * Everyone to be picked from, big enough for a thumb. `lit`: the light that picks for you is on them; `can`: only these
 * may be touched just now; `quick`: a race, where a touch counts the moment the finger lands; `marks`: what each has over their head.
 */
export function PeopleGrid({ people, face, onPick, pickWord, lit = null, can, quick = false, marks, label }: GridProps) {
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
            <One p={p} face={face} />
            {marks?.[p.id] !== undefined && <i className="rgq-mark">{marks[p.id]}</i>}
          </button>
        ))}
      </div>
    </div>
  );
}

export type CountWay = "one" | "host" | "phone" | "look" | "tv";
export type CountProps = { people: Sitting[]; face: FaceOf; line: string[]; way: CountWay; me?: string; /** whoever is first draws the first card (流氓十三张) */ draws?: boolean; onHere?: (id: string) => void; onOops?: () => void; onStop?: () => void; onEnough?: () => void };

/**
 * Counting off. `line`: who has, in order. `way`: on one phone, or the host's, everybody left can be touched; any other
 * phone has one thing to say, and says whom it sits beside, so that nobody presses who doesn't; the big screen (and a
 * phone that only looks on) shows it all.
 */
export function CountOff({ people, face, line, way, me, draws, onHere, onOops, onStop, onEnough }: CountProps) {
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
    under = mine === line.length - 1 ? (zh ? "让你右手边的人按一下手机" : "Now whoever is on your right") : last && (zh ? <>到 {named(last)} 右手边的人了</> : <>Now whoever is on <span>{named(last)}&rsquo;s</span> right</>);
  } else if (!last) {
    ask = draws ? (zh ? "谁先抽第一张？" : "Who draws first?") : zh ? "谁先来？" : "Who goes first?";
    if (way === "one") under = zh ? "点一下 TA，然后往右一个一个来" : "Tap them, then go to the right, one by one";
    else if (way === "host") under = zh ? "谁先按都行，或者你点一个人" : "Anyone can press first, or you tap somebody";
    else under = zh ? "谁先按都行，然后往右一个一个来" : "Anyone can start. Then to the right, one by one";
  } else {
    ask = last.id === me ? (zh ? "谁坐在你右手边？" : "Who is on your right?") : zh ? <>谁坐在 {named(last)} 右手边？</> : <>Who is on <span>{named(last)}&rsquo;s</span> right?</>;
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
            <One p={p} face={face} mood={i === sat.length - 1 ? "cheer" : "idle"} />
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
      {way === "phone" && mine >= 0 && of(me!) && (
        <span className="rgq-mine rgq-face" aria-hidden="true">
          {face(of(me!)!, "cheer")}
        </span>
      )}
      {way === "phone" && mine >= 0 && mine === line.length - 1 && line.length > 1 && (
        <button type="button" className="btn btn-lg btn-ghost" onClick={onOops}>
          <Undo2 size={18} strokeWidth={2.6} aria-hidden="true" />
          {zh ? "按错了" : "Not me"}
        </button>
      )}
      {runs && <PeopleGrid people={left} face={face} onPick={onHere} label={zh ? "还没报数的人" : "Still to count off"} />}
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

/** Somebody who came late to a table that is seated: one tap on their own phone, and every game goes round them where they sit. */
export function LateSeat({ people, face, onPick, onSkip }: { people: Sitting[]; face: FaceOf; onPick: (id: string) => void; onSkip: () => void }) {
  const zh = useStore().lang === "zh";
  return (
    <section className="rgq is-late" aria-label={zh ? "你坐在哪" : "Your seat"}>
      <h2>{zh ? "你来得正好" : "Just in time"}</h2>
      <div className="rgq-ask">
        <p>{zh ? "谁坐在你左手边？" : "Who is on your left?"}</p>
        <small>{zh ? "点一下，屏幕上你也坐在 TA 旁边" : "Tap them, and you sit beside them here too"}</small>
      </div>
      <PeopleGrid people={people} face={face} onPick={onPick} label={zh ? "谁坐在你左手边" : "Who is on your left"} />
      <div className="rgq-foot">
        <button type="button" className="btn btn-lg btn-ghost" onClick={onSkip}>
          {zh ? "不在这儿，随便坐" : "Not here. Sit me anywhere"}
        </button>
      </div>
    </section>
  );
}
