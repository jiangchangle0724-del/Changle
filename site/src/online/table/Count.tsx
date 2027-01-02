/**
 * 报数 at a table online (Jan 1; Steve: 人多之后玩起来就很混乱，左边右边都很不明确): over whatever is on, the lobby or a game between
 * two turns, everybody says "here" on their own phone, each on the right of the one before, and from then on the table sits
 * as the room does: in the lobby, round 真心话大冒险's bottle, and in every game that goes round. The room keeps it (room.ts:
 * `line`, `placed`), so it is done once an evening. Whoever comes after that is asked one thing, whom they sit beside.
 * The server goes back to what was on when nobody has pressed for a good while.
 */
import { useEffect, useMemo, useState } from "react";
import { seatColor } from "../../account/Avatar";
import { CountOff, LateSeat, type FaceOf, type Sitting } from "../../games/countOff";
import { saySeated, useCountSound } from "../../games/countVoice";
import { useBackCloses } from "../../router";
import type { SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import { usePlayers, useWatching } from "../players";
import { useRoom, useRoomEvent } from "../RoomContext";
import { Sitter } from "./Sitter";
import "./count.css";

/** The players, to be drawn as they are in the lobby: in what they have on. */
function usePeople() {
  const players = usePlayers();
  return useMemo(() => {
    const at = new Map<string, SeatView>(players.map((s) => [s.id, s]));
    const people: Sitting[] = players.map((s) => ({ id: s.id, name: s.name, color: seatColor(s), away: !s.on }));
    const face: FaceOf = (p, mood) => {
      const s = at.get(p.id);
      return s && <Sitter seat={s} mood={p.away ? "sleep" : mood} later />;
    };
    return { people, face };
  }, [players]);
}

/** Somebody has just sat down, and sees the table before it asks them anything. */
const LOOK_MS = 1100;

/** A phone's. */
export default function Count() {
  const { room, me, isHost, act } = useRoom();
  const { lang, sound } = useStore();
  const watching = useWatching();
  const { people, face } = usePeople();
  const line = room?.line;
  const stop = () => act({ a: "line", on: false });
  useCountSound(line, sound && isHost, lang);
  useRoomEvent((e) => e.k === "seated" && sound && isHost && saySeated(lang));
  // (the phone's own back calls it off, for whoever may)
  useBackCloses(!!line && isHost, stop);

  const late = !line && !watching && !!room?.late?.includes(me);
  const [asks, setAsks] = useState(false);
  useEffect(() => {
    if (!late) return setAsks(false);
    const id = window.setTimeout(() => setAsks(true), LOOK_MS);
    return () => window.clearTimeout(id);
  }, [late]);

  if (line)
    return (
      <div className="count-layer" role="dialog" aria-modal="true" aria-label={lang === "zh" ? "报数排座位" : "Counting off"}>
        <CountOff
          people={people}
          face={face}
          line={line}
          way={isHost ? "host" : watching ? "look" : "phone"}
          me={me}
          onHere={(id) => act({ a: "here", after: line[line.length - 1] ?? "", ...(id === me ? {} : { who: id }) })}
          onOops={() => act({ a: "oops" })}
          onStop={stop}
          onEnough={() => act({ a: "seated" })}
        />
      </div>
    );
  if (late && asks)
    return (
      <div className="count-layer" role="dialog" aria-modal="true" aria-label={lang === "zh" ? "你坐在哪" : "Your seat"}>
        <LateSeat people={people.filter((p) => p.id !== me && !room!.late!.includes(p.id))} face={face} onPick={(of) => act({ a: "beside", of })} onSkip={() => act({ a: "beside" })} />
      </div>
    );
  return null;
}

/** The big screen's: everybody sees who has, and whose turn it is to say so. `sound`: this screen is the table's loudspeaker. */
export function TvCount({ sound }: { sound: boolean }) {
  const { room } = useRoom();
  const { lang } = useStore();
  const { people, face } = usePeople();
  useCountSound(room?.line, sound, lang);
  useRoomEvent((e) => e.k === "seated" && sound && saySeated(lang));
  if (!room?.line) return null;
  return (
    <div className="count-layer is-tv">
      <CountOff people={people} face={face} line={room.line} way="tv" />
    </div>
  );
}
