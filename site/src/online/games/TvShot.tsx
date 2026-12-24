import { useEffect, useState } from "react";
import { holdBackground } from "../../lib/music";
import { sfx } from "../../lib/sfx";
import { useSecondsLeft } from "../../party/common";
import { AwardList, awardLines, Board, Lineup } from "../../party/shot/Parts";
import { squadGel, squadName } from "../../party/shot/say";
import type { ShotView } from "../../shared/protocol";
import { losers, PICS, pointsOf } from "../../shared/shot/rules";
import { RoundTag, TvShow, useConfetti, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { SeatFace } from "../People";
import { useRoom } from "../RoomContext";

/** 追着镜头跑 on the big screen: the line, the clock and the points. The pictures stay on the phones. */
export default function TvShot({ v, sound }: TvViewProps<ShotView>) {
  const { zh } = useLang();
  const total = v.squads.length * v.rounds;
  const n = Math.min(total, v.turns.length + (v.phase === "board" ? 0 : 1));
  return (
    <TvShow game="shot" className="sh-tv" phase={v.phase} round={v.phase !== "ready" && v.phase !== "end" ? <RoundTag>{zh ? `第 ${n} 轮 / ${total}` : `${n} of ${total}`}</RoundTag> : null}>
      <Floor v={v} sound={sound} />
    </TvShow>
  );
}

function Floor({ v, sound }: { v: ShotView; sound: boolean }) {
  const { zh } = useLang();
  const { now } = useRoom();
  const { players, name } = useSeats();
  const burst = useConfetti();
  useEffect(() => holdBackground(), []);
  const left = useSecondsLeft(v.until || null, now);
  const { phase } = v;
  const over = phase === "end";
  const [flash, setFlash] = useState(0);
  useEffect(() => {
    if (phase !== "shoot" || !v.snaps) return;
    if (sound) sfx.shutter();
    setFlash((n) => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.snaps, phase]);
  useEffect(() => {
    if (!over) return;
    const id = window.setTimeout(() => {
      if (sound) sfx.win();
      burst({ x: 0.5, y: 0.5, angle: -90, spread: 110, count: 200, power: 34 });
    }, 900);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  const who = (p: string | null) => name(p ?? "") || (zh ? "走了的人" : "someone");
  const team = squadName(v.up, zh);
  const uneven = new Set(v.squads.map((s) => s.length)).size > 1;
  const best = v.table[0];
  const last = v.turns[v.turns.length - 1];
  const head =
    phase === "ready"
      ? zh ? "对手拿着手机到处走，全队追着跑" : "They carry the camera. You stay in the picture"
      : phase === "arrange"
        ? zh ? `别的队在给${team}挑动作` : `${team} is being lined up`
        : phase === "learn"
          ? zh ? `${team}，记住自己的位置 ${left}` : `${team}: learn your spot ${left}`
          : phase === "shoot"
            ? zh ? `${team}，追镜头！` : `${team}, run!`
            : phase === "judge"
              ? zh ? "谁在照片里？" : "Who made it in?"
              : phase === "board"
                ? zh ? `${team}拿了 ${last?.score ?? 0} 分` : `${last?.score ?? 0} for ${team}`
                : losers(v.table).length === 0
                  ? zh ? "打平了" : "Dead level"
                  : zh ? `${squadName(best.squad, true)}赢了` : `${squadName(best.squad, false)} wins`;
  const lights = phase === "ready" || phase === "arrange";
  return (
    <div className="sh-tv-floor" style={{ ["--sh" as string]: over ? squadGel(best.squad) : squadGel(v.up) }}>
      <h2 className="tabular">{head}</h2>
      {lights && (
        <div className="sh-tv-mid">
          <img src={`/art/v1/shot/${phase === "ready" ? "squad" : "gone"}.webp`} alt="" width={560} height={560} draggable={false} />
          <div className="sh-squads">
            {v.squads.map((s, i) => (
              <section key={i} data-now={(phase === "arrange" && i === v.up) || undefined} style={{ ["--sh" as string]: squadGel(i) }}>
                <h3>{squadName(i, zh)}</h3>
                <ul>
                  {s.map((p) => {
                    const seat = players.find((x) => x.id === p);
                    return (
                      seat && (
                        <li key={p}>
                          <SeatFace seat={seat} size={44} />
                          <span>{seat.name}</span>
                        </li>
                      )
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </div>
      )}
      {(phase === "learn" || phase === "shoot") && v.line && <Lineup line={v.line} name={who} zh={zh} gel={squadGel(v.up)} big />}
      {phase === "shoot" && (
        <div className="sh-tv-run">
          <b className="tabular">{Math.max(0, left)}</b>
          <ol className="sh-count" aria-label={zh ? `拍了 ${v.snaps} 张` : `${v.snaps} taken`}>
            {Array.from({ length: PICS }, (_, i) => (
              <li key={i} data-on={i < v.snaps || undefined} />
            ))}
          </ol>
          {flash > 0 && <i key={flash} className="sh-tv-flash" />}
        </div>
      )}
      {phase === "judge" && v.line && (
        <div className="sh-tv-judge">
          {(v.marks ?? []).map((m, i) => (
            <section key={i}>
              <Lineup line={v.line!} name={who} zh={zh} gel={squadGel(v.up)} marks={m} />
              <b className="tabular">+{pointsOf(m)}</b>
            </section>
          ))}
        </div>
      )}
      {(phase === "board" || over) && <Board rows={v.table} zh={zh} uneven={uneven} />}
      {over && v.awards && <AwardList lines={awardLines(v.awards, who, zh)} />}
    </div>
  );
}
