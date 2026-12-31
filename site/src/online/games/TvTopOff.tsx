import { useEffect, useRef, useState } from "react";
import { holdBackground } from "../../lib/music";
import { sfx } from "../../lib/sfx";
import { useSecondsLeft } from "../../party/common";
import { AwardList, awardLines, Safety } from "../../party/topoff/Parts";
import { seated } from "../../party/stand/LobbyFoot";
import { Stand } from "../../party/stand/Stand";
import { Runner } from "../../party/topoff/Runner";
import { END, mlSay, SIDE_COLOR, sideName } from "../../party/topoff/say";
import { countSound, endSound, goSound, lateTick } from "../../party/topoff/sound";
import { Tubs, useTubs } from "../../party/topoff/Tubs";
import type { TopoffView } from "../../shared/protocol";
import { GLASSES, SIDES, type Side } from "../../shared/topoff/rules";
import { RoundTag, TvShow, useConfetti, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { useCue, useRoom } from "../RoomContext";

/** 顶住了 on the big screen: two tubs, what is left in the glasses on their way to them, and the count, the call and the clock for everybody. */
export default function TvTopOff({ v, sound }: TvViewProps<TopoffView>) {
  const { zh } = useLang();
  return (
    <TvShow game="topoff" className="tio-tv" phase={v.phase} round={v.phase !== "ready" && v.phase !== "end" ? <RoundTag>{zh ? `第 ${v.heat + 1} 趟 / ${v.heats}` : `Trip ${v.heat + 1} of ${v.heats}`}</RoundTag> : null}>
      <Floor v={v} sound={sound} />
    </TvShow>
  );
}

function Floor({ v, sound }: { v: TopoffView; sound: boolean }) {
  const { zh } = useLang();
  const { now } = useRoom();
  const { players, name } = useSeats();
  const burst = useConfetti();
  useEffect(() => holdBackground(), []);
  const full = GLASSES[v.glass].ml;
  const most = Math.max(1, v.trips) * full;
  const { ml, pouring } = useTubs(v.tubs, sound, most);
  const left = useSecondsLeft(v.phase === "run" ? v.goAt + v.limit * 1000 : null, now);
  const count = useSecondsLeft(v.phase === "place" && v.goAt ? v.goAt : null, now);
  // 3, 2, 1, 起！, the last ten seconds, and how each trip ends (whoever carries hears only their own glass: Carry.tsx)
  const counted = useRef(0);
  useEffect(() => {
    if (sound && v.phase === "place" && v.goAt && count > 0 && count <= 3 && count !== counted.current) countSound(count);
    counted.current = count;
  }, [sound, v.phase, v.goAt, count]);
  useCue(v.phase === "run", () => sound && goSound(zh));
  useEffect(() => {
    if (sound && v.phase === "run" && left > 0 && left <= 10) lateTick(left);
  }, [sound, v.phase, left]);
  const trips = useRef(v.log.length);
  useEffect(() => {
    for (const t of v.log.slice(trips.current)) if (sound) endSound(t.end);
    trips.current = v.log.length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.log.length]);
  const over = v.phase === "end";
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!over) return setShown(false);
    const id = window.setTimeout(() => {
      setShown(true);
      if (!v.winner) return;
      if (sound) sfx.win();
      burst({ x: v.winner === "pink" ? 0.33 : 0.67, y: 0.5, angle: -90, spread: 100, count: 200, power: 34 });
    }, 2600);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  const lane = (side: Side) => {
    const r = v.up.find((x) => x.side === side);
    const trip = v.log.find((t) => t.heat === v.heat && t.side === side);
    const pid = trip?.pid ?? r?.pid;
    if (v.phase === "ready" || over || !pid) return null;
    const seat = players.find((s) => s.id === pid);
    return (
      <div className="tio-lane">
        <Runner seat={seat} end={trip?.end} going={v.phase === "run"} />
        <strong>{name(pid)}</strong>
        {trip ? (
          <em>{trip.end === "home" ? `+${mlSay(trip.ml)}` : END[trip.end].title[zh ? "zh" : "en"]}</em>
        ) : v.phase === "place" ? (
          <em>{r!.st === "set" ? (zh ? "放稳了" : "Steady") : zh ? "正在躺下" : "Getting down"}</em>
        ) : (
          <>
            <i className="tio-cup" style={{ "--left": r!.left } as React.CSSProperties} />
            <em className="tabular">{mlSay(Math.round(r!.left * full))}</em>
          </>
        )}
      </div>
    );
  };
  const nexts = v.next.map((r) => name(r.pid)).join(zh ? "、" : " & ");
  const head =
    v.phase === "ready"
      ? zh ? "顶着手机走到终点，不许扶" : "Phone on your head, all the way. No hands"
      : v.phase === "place"
        ? v.goAt ? (count > 0 && count <= 3 ? String(count) : zh ? "准备" : "Ready") : zh ? "躺下，手机平放在额头" : "Lie down, phone flat on your forehead"
        : v.phase === "run"
          ? zh ? `起！还有 ${left} 秒` : `Up! ${left} seconds`
          : v.phase === "result"
            ? zh ? `下一趟：${nexts}` : `Next: ${nexts}`
            : !shown
              ? zh ? "谁的桶更满？" : "Whose tub is fuller?"
              : v.winner ? (zh ? `${sideName(v.winner, true)}赢了` : `${sideName(v.winner, false)} wins`) : zh ? "一样多，平手" : "Dead level";
  return (
    <div className="tio-tv-floor">
      <h2 className="tabular" data-late={(v.phase === "run" && left <= 10) || undefined}>{head}</h2>
      {v.phase === "ready" ? (
        <>
          <div className="tio-tv-stands">
            {SIDES.map((side) => (
              <Stand key={side} color={SIDE_COLOR[side]} name={sideName(side, zh)} people={seated(players, v.teams[side])} wear={() => "glass"} />
            ))}
          </div>
          <Safety zh={zh} pose={v.pose} />
        </>
      ) : (
        <Tubs big zh={zh} ml={ml} most={most} pouring={pouring} win={shown ? v.winner : null} under={{ pink: lane("pink"), mint: lane("mint") }} />
      )}
      {over && shown && v.awards && <AwardList lines={awardLines(v.awards, (p) => name(p ?? "") || (zh ? "走了的人" : "someone"), zh)} />}
    </div>
  );
}
