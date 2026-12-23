import { useEffect, useRef, useState } from "react";
import { DiceStage } from "../../games/dice/Stage";
import { useTable, type Sip } from "../../games/dice/useTable";
import { LEGEND, saysOf, tagOf, TONE } from "../../games/dice/words";
import type { DiceView } from "../../shared/protocol";
import { usePenaltyText } from "../../store";
import { Bi, TvLineup, TvShow, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { useOwnStamp } from "../ownStamp";
import { useRoom, useRoomEvent } from "../RoomContext";
import "../../styles/tv-dice.css";

/** A glass that goes down by itself is down by then (their phone doesn't say how far they have got); and one they are done with is looked at this long. */
const STAMP_MS = 4300;
const DONE_MS = 1300;
/** Nobody drinks for longer than this. */
const LONG_MS = 40_000;

/**
 * 七八九 on the big screen: the table itself fills it, the very throw the phones show, the bottle running
 * while somebody holds their thumb down. Whose throw it is and what it said stand beside it, and the
 * strip along the bottom tells anyone glancing up what each throw does.
 */
export default function TvDice({ v, sound }: TvViewProps<DiceView>) {
  const { tx, tr } = useLang();
  const { seat, name, players } = useSeats();
  const { now } = useRoom();
  const custom = usePenaltyText().isCustom;

  /* somebody drinks: the screen is the glass, behind the stamp's words, and goes down as theirs does */
  const [sip, setSip] = useState<(Sip & { who: string }) | null>(null);
  const t = useTable({ v, at: (x) => performance.now() + (x - now()), custom, sound, vol: 1, sip });
  useRoomEvent((e) => {
    if (e.k === "penalty" && (e.glass || e.times)) setSip({ id: e.id, who: e.who[0], from: e.glass?.[0] ?? 1, to: e.glass?.[1] ?? 0, take: e.times, mine: false });
    if (e.k === "fx" && e.fx === "sip" && e.data) t.table.follow(e.data[0], e.data[1] ?? 0, performance.now());
  });
  const sipId = sip?.id;
  useOwnStamp(sipId ? { pen: sipId } : null);
  useEffect(() => {
    if (!sipId) return;
    const gone = () => setSip(null);
    const ids = [window.setTimeout(() => !t.table.followed && gone(), STAMP_MS), window.setTimeout(gone, LONG_MS)];
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [sipId, t.table]);
  const over = v.phase === "roll" || t.drunk;
  useEffect(() => {
    if (!sipId || !over) return;
    const id = window.setTimeout(() => setSip(null), t.drunk ? DONE_MS : 0);
    return () => window.clearTimeout(id);
  }, [sipId, over, t.drunk]);
  const tag = useRef<HTMLDivElement>(null);

  /* counting up while it runs */
  const [level, setLevel] = useState(v.level);
  useEffect(() => {
    if (!t.pouring) return;
    const id = window.setInterval(() => setLevel(Math.min(1, t.table.poured(performance.now()))), 100);
    return () => window.clearInterval(id);
  }, [t.pouring, t.table]);
  const settled = v.phase === "roll" || (t.landed && v.outcome === "seven" && v.phase === "result" && !v.over);
  useEffect(() => {
    if (settled) setLevel(v.level);
  }, [settled, v.level]);

  const out = v.roll > 0 && t.landed && v.phase !== "roll" ? v.outcome : null;
  const says = out ? saysOf(v, { custom, name, two: players.length < 3, theirs: true }) : null;
  const hot = out === "eight" || out === "nine" || out === "ones" || !!v.over;
  const who = seat(v.turn);
  const next = v.next && v.next !== v.turn ? name(v.next) : "";

  return (
    <TvShow game="dice" className={`tvdc is-${v.phase} ${hot ? "is-hot" : ""} ${sip ? "is-sip" : ""} ${custom ? "is-own" : ""}`} phase={v.phase}>
      <DiceStage table={t.table} hand={null} onThrow={() => {}} onNews={t.hear} label={tx("碗里两颗骰子", "Two dice in the bowl")} dice={v.dice} sweets={t.sweets} tag={tag} drinker={sip ? name(sip.who) : undefined} tv className="tvdc-box">
        <div ref={tag} className="tvdc-tag" data-on={(!out || out === "seven") && !sip ? "" : undefined}>
          <b className="tabular">{tr(tagOf(level, t.sweets))}</b>
        </div>
      </DiceStage>

      <div className="tvdc-side" key={`${v.phase}-${v.roll}-${out ?? ""}-${v.turn}`} data-tone={out ? TONE[out] : undefined}>
        {says ? (
          <>
            <p className="tvdc-name">{name(v.turn)}</p>
            <p className={`tvdc-sum tabular ${says.big.length > 2 ? "is-long" : ""}`}>{says.big}</p>
            <h1 className="tvdc-head">
              <Bi t={says.line} />
            </h1>
            {says.sub && <p className="tvdc-line">{tr(says.sub)}</p>}
          </>
        ) : (
          <>
            {who && <TvLineup people={[{ seat: who, state: "speaking" }]} big={260} className="tvdc-who" />}
            <h1 className="tvdc-head">
              {(v.again ?? 0) > 0 && v.phase === "roll" ? (
                <Bi t={custom ? { zh: "受罚的，接着掷", en: "Took it, so throws again" } : { zh: "喝了的，接着掷", en: "Drank, so throws again" }} />
              ) : (
                <Bi t={{ zh: "掷骰子", en: "Throw the dice" }} />
              )}
            </h1>
            {next && <p className="tvdc-line">{tx(`下一个 ${next}`, `Next: ${next}`)}</p>}
          </>
        )}
        {v.phase === "assign" && out && <p className="tvdc-line">{custom ? tx(`${name(v.turn)} 在挑谁受罚`, `${name(v.turn)} is choosing who takes it`) : tx(`${name(v.turn)} 在挑谁喝`, `${name(v.turn)} is choosing who drinks`)}</p>}
      </div>

      <ol className="tvdc-rules">
        {LEGEND.filter((c) => c.o !== "double" || v.full !== false).map((c) => (
          <li key={c.o} className={out === c.o ? "is-now" : ""} data-tone={TONE[c.o]}>
            <b className="tabular">{tr(c.n)}</b>
            <span>{tr(custom ? c.own : c.say)}</span>
          </li>
        ))}
      </ol>
    </TvShow>
  );
}
