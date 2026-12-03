import { Crown, Snowflake } from "lucide-react";
import { useEffect, useMemo } from "react";
import { Lineup } from "../../components/Figure";
import type { GrooveId } from "../../lib/music";
import { sfx } from "../../lib/sfx";
import { useCue, useReached, useRoom } from "../../online/RoomContext";
import type { FreezeView } from "../../shared/protocol";
import { Bi, joinNames, RoundTag, TvClock, TvLineup, TvShow, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { perfAt } from "../sensors";
import { startFreezeGroove } from "./groove";
import { beatSeg, StageLights, useBeat, useSlowPart } from "./parts";
import { POSES, PosePic } from "./poses";
import "../../styles/party.css";
import "../../styles/tv-freeze.css";

/** how long everyone holds still before the phones judge (the server's FREEZE_MS) */
const FREEZE_MS = 3800;

/** the snowflakes that spin in when the music cuts (parts.tsx FreezeFlash, on the phones) */
const FLAKES = [0, 1, 2, 3, 4, 5, 6, 7];

/**
 * 木头人蹦迪 on the big screen: the dance floor and everyone dancing while the track plays, then
 * "定住！" the instant it cuts, as on every phone: a white flash that settles into ice, snowflakes
 * spinning in. When it cuts is a surprise, so nothing here counts down to it. Who moved shows as
 * the phones catch them, then who's out, and the last one standing.
 */
export default function TvFreeze({ v, sound }: TvViewProps<FreezeView>) {
  const { zh, tx } = useLang();
  const { seat, name, players } = useSeats();
  const { now } = useRoom();
  const cut = useReached(v.phase === "dance" ? v.stopAt : null);
  const frozen = v.phase === "freeze" || v.phase === "check" || (v.phase === "dance" && cut);
  // the music's first beat on this screen's clock: the floor and the dancers move with it
  const startPerf = useMemo(() => perfAt(v.musicAt, now()), [v.musicAt]); // eslint-disable-line react-hooks/exhaustive-deps
  // the slow stretch (慢动作), if this round has one
  const slowAtPerf = useMemo(() => (v.slowAt ? perfAt(v.slowAt, now()) : undefined), [v.slowAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const slowEndPerf = useMemo(() => (v.slowEnd ? perfAt(v.slowEnd, now()) : undefined), [v.slowEnd]); // eslint-disable-line react-hooks/exhaustive-deps
  const part = useSlowPart(slowAtPerf, slowEndPerf, v.phase === "dance" && !cut);
  const seg = beatSeg(v.groove, startPerf, slowAtPerf, slowEndPerf, part);
  const slow = v.phase === "dance" && !cut && part === "slow";
  const beat = useBeat(v.groove, startPerf, seg);
  const pose = v.pose >= 0 ? POSES[v.pose] : null;

  // the same track as every phone, cut at the same instant (on the screen that plays the show)
  useEffect(() => {
    if (!sound || v.phase !== "dance") return;
    const h = startFreezeGroove(v.groove as GrooveId, {
      startPerf: perfAt(v.musicAt, now()),
      slowAtPerf: v.slowAt ? perfAt(v.slowAt, now()) : undefined,
      slowEndPerf: v.slowEnd ? perfAt(v.slowEnd, now()) : undefined,
    });
    h?.stopAt(perfAt(v.stopAt, now()));
    const scratch = window.setTimeout(() => sfx.scratch(), Math.max(0, v.stopAt - now()));
    return () => {
      window.clearTimeout(scratch);
      h?.stop(0.05);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sound, v.phase, v.round, v.musicAt, v.stopAt, v.slowAt]);
  useCue(v.phase === "result" && v.moved.length > 0, () => {
    if (sound) sfx.sadTrombone(0.7);
  });

  const mode = (
    <RoundTag>
      {v.round
        ? tx(`第 ${v.round} 轮 · ${v.mode === "out" ? "淘汰" : "受罚"}`, `Round ${v.round} · ${v.mode === "out" ? "knockout" : "penalty"}`)
        : v.mode === "out"
          ? tx("淘汰赛", "Knockout")
          : tx("受罚版", "Penalty")}
    </RoundTag>
  );

  if (v.phase === "ready" || v.phase === "end") {
    const winner = seat(v.winner);
    return (
      <TvShow game="freeze" className={`tvfz is-${v.phase}`} phase={v.phase} round={mode}>
        <div className="tvfz-top">
          {v.phase === "end" && winner ? (
            <>
              <Crown className="tvfz-crown" size={110} strokeWidth={1.8} aria-hidden="true" />
              <h1 className="tvfz-big">{tx(`${winner.name} 是最后的木头人！`, `${winner.name} is the last one standing!`)}</h1>
            </>
          ) : (
            <>
              <h1 className="tvfz-head">
                <Bi t={v.phase === "end" ? { zh: "这局结束了", en: "That's the game" } : { zh: "准备跳舞", en: "Get ready to dance" }} />
              </h1>
              <p className="tvfz-line">{tx("主人放音乐，大家拿着手机跳；音乐一停，马上不许动", "The host starts the music and everyone dances, phone in hand; when it stops, freeze")}</p>
            </>
          )}
        </div>
        <TvLineup people={(winner ? [winner] : players).map((s) => ({ seat: s, state: winner ? ("win" as const) : ("idle" as const) }))} big={winner ? 240 : 250} className="tvfz-row" />
      </TvShow>
    );
  }

  const shown = [...v.alive, ...(v.phase === "result" ? v.moved.filter((id) => !v.alive.includes(id)) : [])].map((id) => seat(id)).filter((s): s is NonNullable<typeof s> => !!s);
  // stopped mid-move when the music cuts (paused, like the phones), toppled if caught
  // (someone caught moving fast in the slow stretch topples at once)
  const items = shown.map((s) => ({ seat: s, pose: v.moved.includes(s.id) ? ("caught" as const) : ("dance" as const) }));
  const caught = v.moved.filter((id) => seat(id));
  const allMoved = v.mode === "out" && caught.length > 0 && caught.every((id) => v.alive.includes(id));

  return (
    <TvShow
      game="freeze"
      className={`tvfz is-${frozen ? "freeze" : v.phase}`}
      phase={v.phase}
      round={mode}
      clock={v.phase === "freeze" ? <TvClock endsAt={v.judgeAt} total={FREEZE_MS} sound={false} /> : undefined}
    >
      <StageLights key={`${v.round}-${part}`} groove={v.groove} startPerf={startPerf} seg={seg} frozen={frozen || v.phase === "result"} />
      {frozen && (
        <>
          <i className="tvfz-flash" aria-hidden="true" />
          <span className="tvfz-flakes" aria-hidden="true">
            {FLAKES.map((i) => (
              <Snowflake key={i} className="tvfz-flake" size={44 + (i % 3) * 22} />
            ))}
          </span>
        </>
      )}
      <div className="tvfz-top">
        {v.phase === "result" ? (
          <h1 className={`tvfz-big ${caught.length ? "is-caught" : "is-still"}`}>
            {allMoved
              ? tx("全都动了，再来一次", "Everyone moved. Go again")
              : caught.length
                ? v.mode === "out"
                  ? tx(
                      `${joinNames(
                        caught.map((id) => name(id)),
                        zh,
                      )} 动了，出局`,
                      `${joinNames(
                        caught.map((id) => name(id)),
                        zh,
                      )} moved: out`,
                    )
                  : tx(
                      `${joinNames(
                        caught.map((id) => name(id)),
                        zh,
                      )} 动了`,
                      `${joinNames(
                        caught.map((id) => name(id)),
                        zh,
                      )} moved`,
                    )
                : tx("全都定住了！", "Nobody moved!")}
          </h1>
        ) : v.phase === "check" ? (
          <>
            <h1 className="tvfz-stop">
              <Bi t={{ zh: "定住！", en: "Freeze!" }} />
            </h1>
            <p className="tvfz-line">
              {v.camSaw > 0
                ? tx(`摄像头看到 ${v.camSaw} 人动了，${name(v.cam ?? "")} 在对名字`, `The camera saw ${v.camSaw} move. ${name(v.cam ?? "")} is naming them`)
                : tx(`等 ${name(v.cam ?? "")} 的摄像头`, `Waiting for ${name(v.cam ?? "")}'s camera`)}
            </p>
          </>
        ) : frozen ? (
          <h1 className="tvfz-stop">
            <Bi t={{ zh: "定住！", en: "Freeze!" }} />
          </h1>
        ) : slow ? (
          <p className="tvfz-dance is-slow">{tx("慢动作！慢慢跳，动快了也算动", "Slow motion! Dance slowly: moving fast counts")}</p>
        ) : (
          <p className="tvfz-dance">{tx("跳起来！音乐一停就别动", "Dance! When the music stops, don't move")}</p>
        )}
        {pose && v.phase !== "result" && (
          <div className={`tvfz-pose ${frozen ? "is-now" : ""}`}>
            <PosePic pose={v.pose} />
            <span>
              <small>{frozen ? tx("摆好造型，别动", "Hold this pose") : tx("音乐一停，摆这个", "When it stops, strike this")}</small>
              <Bi t={{ zh: pose.zh, en: pose.en }} />
            </span>
          </div>
        )}
        {v.phase === "result" && v.mode === "out" && <p className="tvfz-line tabular">{tx(`还剩 ${v.alive.length} 人`, `${v.alive.length} still dancing`)}</p>}
      </div>
      <div className={`tvfz-dancers ${frozen || v.phase === "result" ? "is-frozen" : ""} ${slow ? "is-slow" : ""}`} style={beat}>
        <Lineup key={v.round} items={items} />
      </div>
    </TvShow>
  );
}
