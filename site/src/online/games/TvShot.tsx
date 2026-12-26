import { useEffect, useState } from "react";
import { holdBackground } from "../../lib/music";
import { sfx } from "../../lib/sfx";
import { useSecondsLeft } from "../../party/common";
import { AwardList, awardLines, Board, Lineup } from "../../party/shot/Parts";
import { nextTurnSay, othersGel, othersSay, othersTag, squadGel, squadName } from "../../party/shot/say";
import { Demo, Jobs, Roles } from "../../party/shot/Who";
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
  const others = othersSay(v.up, v.squads.length, zh);
  const uneven = new Set(v.squads.map((s) => s.length)).size > 1;
  const best = v.table[0];
  const last = v.turns[v.turns.length - 1];
  const head =
    phase === "ready"
      ? zh ? "对手拿着手机走，你们摆着动作追" : "They walk off with the camera. Pose and chase it"
      : phase === "arrange"
        ? zh ? `${others}在给${team}挑动作` : `${others} is picking ${team}'s poses`
        : phase === "learn"
          ? zh ? `${team}，照着摆！${left}` : `${team}, copy this! ${left}`
          : phase === "shoot"
            ? zh ? `${team}，追镜头！` : `${team}, run!`
            : phase === "judge"
              ? zh ? "谁在照片里？" : "Who made it in?"
              : phase === "board"
                ? zh ? `${team}拿了 ${last?.score ?? 0} 分` : `${last?.score ?? 0} for ${team}`
                : losers(v.table).length === 0
                  ? zh ? "打平了" : "Dead level"
                  : zh ? `${squadName(best.squad, true)}赢了` : `${squadName(best.squad, false)} wins`;
  return (
    <div className="sh-tv-floor" style={{ ["--sh" as string]: over ? squadGel(best.squad) : squadGel(v.up) }}>
      <h2 className="tabular">{head}</h2>
      {phase === "ready" && (
        <div className="sh-tv-mid">
          <Demo up={squadGel(0)} by={squadGel(1)} zh={zh} />
          <Roles
            squads={v.squads}
            still={v.still}
            zh={zh}
            who={(s) => (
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
            )}
          />
        </div>
      )}
      {phase === "arrange" && (
        <div className="sh-tv-mid">
          <Demo up={squadGel(v.up)} by={othersGel(v.up, v.squads.length)} zh={zh} />
          <Jobs
            jobs={[
              { who: team, gel: squadGel(v.up), does: zh ? "先等一下。亮出来只给 10 秒记，提前看就太容易了" : "Hang on. You'll get 10 seconds to learn them, and peeking makes it too easy" },
              { who: othersTag(v.up, v.squads.length, zh), gel: othersGel(v.up, v.squads.length), does: zh ? "在自己手机上挑。谁来拿手机拍，谁点「我来拍」" : "Pick them on your phones. Whoever films taps “I'll film”" },
            ]}
          />
        </div>
      )}
      {(phase === "learn" || phase === "shoot") && v.line && <Lineup line={v.line} name={who} zh={zh} gel={squadGel(v.up)} big />}
      {phase === "learn" && <p className="sh-next">{v.still ? (zh ? "数到 0，摆好动作，站着别动" : "At zero, take your pose and stay put") : zh ? "数到 0，摆着动作追镜头，别出画" : "At zero, hold your pose and chase the camera"}</p>}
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
      {phase === "board" && <p className="sh-next">{nextTurnSay(v.turns.length % v.squads.length, v.squads.length, zh)}</p>}
      {over && v.awards && <AwardList lines={awardLines(v.awards, who, zh)} />}
    </div>
  );
}
