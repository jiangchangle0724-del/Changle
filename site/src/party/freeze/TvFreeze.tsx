import { Smartphone } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { sfx } from "../../lib/sfx";
import { useCue } from "../../online/RoomContext";
import type { FreezeView } from "../../shared/protocol";
import { joinNames, RoundTag, TvClock, TvShow, useArrivals, useConfetti, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { colorOf } from "../dj/crowd/who";
import { ClubStage, type ClubGuest, type ClubHandle, type Show } from "./club/ClubStage";
import { cutSign, litSign, Splash, titleSign, TRICKS } from "./parts";
import { poseName } from "./poses";
import { holdAwards, bestShots, type Shot } from "./shots";
import { useRound } from "./useRound";
import "../../styles/party.css";
import "./freeze.css";
import "../../styles/tv-freeze.css";

/**
 * 木头人蹦迪 on the big screen: the club, full screen (club/), everyone in it. While the song plays
 * they dance to it and the wall says what to do; the instant it cuts, time stops, the camera swings
 * round them where they hang and the whole room turns to wood. When it cuts is a surprise, so nothing
 * here counts down to it. Who moved goes over as the phones catch them; at the end, the winner in
 * gold and the night's four photos.
 */
export default function TvFreeze({ v, sound }: TvViewProps<FreezeView>) {
  const { zh, tx, lang } = useLang();
  const { players, name } = useSeats();
  const { tempo, cutAt, part, fooled } = useRound(v, lang, sound);
  const view = useRef<HTMLDivElement>(null);
  const club = useRef<ClubHandle | null>(null);
  // (caught, one after another, while the room holds its breath: their own phones say it when there is no big screen)
  useArrivals(v.phase === "freeze" || v.phase === "check" ? v.moved : [], sound, () => sfx.wrong());
  useCue(v.phase === "result" && v.moved.length > 0, () => {
    if (sound) sfx.sadTrombone(0.7);
  });

  // each hold as it ended, for the four photos on the wall at the end
  const [shots, setShots] = useState<Shot[]>([]);
  useEffect(() => {
    if (v.phase === "ready") setShots([]);
    if ((v.phase !== "result" && v.phase !== "end") || !v.round) return;
    const names = v.moved.map((id) => name(id));
    const take = () => {
      const picture = club.current?.photo(720, 720, v.round % 2 ? 1 : -1);
      if (picture) setShots((was) => (was.some((s) => s.round === v.round) ? was : [...was, { round: v.round, picture, moved: names, pose: v.pose }].slice(-12)));
    };
    if (v.phase === "end") return take();
    const id = window.setTimeout(take, 900);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, v.round]);

  const wood = v.phase === "freeze" || v.phase === "check" || v.phase === "result";
  const endedAt = useMemo(() => performance.now(), [v.phase === "end"]); // eslint-disable-line react-hooks/exhaustive-deps
  const show: Show = useMemo(
    () => (v.phase === "ready" ? { kind: "idle" } : v.phase === "dance" ? { kind: "dance", tempo, round: v.round } : wood ? { kind: "freeze", at: cutAt, pose: v.pose, round: v.round } : { kind: "end", at: endedAt, winner: v.winner }),
    [v.phase, v.round, v.pose, v.winner, tempo, cutAt, wood, endedAt],
  );
  const guests: ClubGuest[] = players.map((s) => ({
    id: s.id,
    name: s.name,
    color: colorOf(s),
    hat: s.h,
    out: v.phase !== "ready" && !v.alive.includes(s.id),
    moved: v.phase !== "ready" && v.phase !== "end" && v.moved.includes(s.id),
    asleep: v.phase === "ready" && !v.sensors.includes(s.id),
  }));
  const winner = v.winner ? name(v.winner) : null;
  const lit = v.phase === "ready" ? titleSign(zh) : v.phase === "end" ? { word: winner ?? tx("都是\n木头人", "Well\nfrozen") } : litSign({ zh, round: v.round, pose: v.pose, part, fresh: v.fresh ?? null, fooled, song: v.tune ?? v.song });

  const mode = (
    <RoundTag>
      {v.round
        ? v.mode === "out"
          ? tx(`第 ${v.round} 轮 · 还剩 ${v.alive.length} 人`, `Round ${v.round} · ${v.alive.length} left`)
          : tx(`第 ${v.round} 轮`, `Round ${v.round}`)
        : v.mode === "out"
          ? tx("淘汰赛", "Knockout")
          : tx("受罚版", "Penalty")}
    </RoundTag>
  );
  const awake = players.filter((s) => v.sensors.includes(s.id)).length;
  const allMoved = v.mode === "out" && v.moved.length > 0 && v.moved.every((id) => v.alive.includes(id));
  const fallen = joinNames(
    v.moved.map((id) => name(id)),
    zh,
  );
  const awards = holdAwards(
    players.map((s) => ({ name: s.name, falls: v.falls?.[s.id] ?? 0, outAt: v.outAt?.[s.id] })),
    v.mode,
    winner,
  );

  return (
    <TvShow game="freeze" className={`tvfz is-${v.phase}`} phase={v.phase} round={mode} clock={v.phase === "freeze" ? <TvClock endsAt={v.judgeAt} total={v.judgeAt - v.stopAt} sound={false} /> : undefined}>
      <ClubStage wide guests={guests} show={show} lit={lit} cut={cutSign(zh, wood ? v.pose : -1)} label={tx("舞池里的每个人", "Everyone on the dance floor")} view={view} sound={sound} names={v.phase !== "end"} handle={club} />
      <div className="tvfz-view" ref={view} />
      {v.phase === "freeze" && <Splash k={v.round}>{tx("木头人！", "Freeze!")}</Splash>}
      <div className="tvfz-foot">
        {v.phase === "ready" && (
          <p className="tvfz-line">
            <Smartphone size={44} aria-hidden="true" />
            {awake < players.length ? tx("拿起手机，点一下，把自己叫醒", "Pick up your phone and tap to wake up") : tx("都醒了！主人放音乐就开始", "Everyone's awake. The host starts the music")}
          </p>
        )}
        {v.phase === "dance" &&
          (v.fresh ? (
            <p className="tvfz-line is-fresh">
              <span className="fz-fresh-tag">{tx("新花样", "New trick")}</span>
              <strong>{zh ? TRICKS[v.fresh].name.zh : TRICKS[v.fresh].name.en}</strong>
              <span>{zh ? TRICKS[v.fresh].line.zh : TRICKS[v.fresh].line.en}</span>
            </p>
          ) : v.pose >= 0 && part !== "slow" ? (
            <p className="tvfz-line">
              {tx("音乐一停，摆：", "When it stops, strike: ")}
              <strong>{poseName(v.pose, zh)}</strong>
            </p>
          ) : (
            <p className="tvfz-line">{part === "slow" ? tx("慢慢跳，动快了也算动", "Dance slowly: moving fast counts") : tx("跳！音乐一停就别动", "Dance! When it stops, don't move")}</p>
          ))}
        {v.phase === "check" && <p className="tvfz-line">{v.camSaw > 0 ? tx(`摄像头看到 ${v.camSaw} 人动了，${name(v.cam ?? "")} 在对名字`, `The camera saw ${v.camSaw} move. ${name(v.cam ?? "")} is naming them`) : tx(`等 ${name(v.cam ?? "")} 的摄像头`, `Waiting for ${name(v.cam ?? "")}'s camera`)}</p>}
        {v.phase === "result" && (
          <p className={`tvfz-line is-verdict ${v.moved.length ? "is-caught" : ""}`}>{allMoved ? tx("全都动了，再来一次", "Everyone moved. Go again") : v.moved.length ? (v.mode === "out" ? tx(`${fallen} 动了，出局`, `${fallen} moved: out`) : tx(`${fallen} 动了`, `${fallen} moved`)) : tx("全员定住，好木头！", "Nobody moved. Good wood!")}</p>
        )}
        {v.phase === "end" && (
          <p className="tvfz-line is-verdict">
            {winner ? tx(`最后的木头人：${winner}`, `Last one standing: ${winner}`) : tx(`${v.round} 轮，都是好木头`, `${v.round} rounds, all good wood`)}
            {awards.fidgets.length > 0 && <small>{v.mode === "out" ? tx(`第一个倒：${joinNames(awards.fidgets, zh)}`, `First down: ${joinNames(awards.fidgets, zh)}`) : tx(`最坐不住：${joinNames(awards.fidgets, zh)}`, `Fidget: ${joinNames(awards.fidgets, zh)}`)}</small>}
          </p>
        )}
      </div>
      {v.phase === "end" && <Party on />}
      {v.phase === "end" && shots.length > 0 && (
        <div className="tvfz-photos">
          {bestShots(shots).map((s) => (
            <TvPhoto key={s.round} shot={s} />
          ))}
        </div>
      )}
    </TvShow>
  );
}

/** Confetti for whoever is left standing. */
function Party({ on }: { on: boolean }) {
  const burst = useConfetti();
  useEffect(() => {
    if (!on) return;
    const ids = [700, 1500, 2600].map((ms, i) => window.setTimeout(() => burst({ x: 0.5 + (i - 1) * 0.16, y: 0.55 }), ms));
    return () => ids.forEach((id) => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
  return null;
}

function TvPhoto({ shot }: { shot: Shot }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { zh } = useLang();
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = c.height = 420;
    c.getContext("2d")!.drawImage(shot.picture, 0, 0, 420, 420);
  }, [shot]);
  return (
    <figure className="fz-photo">
      <canvas ref={ref} />
      <figcaption>{shot.moved.length ? (zh ? `${shot.moved.join("、")} 动了` : `${shot.moved.join(", ")} moved`) : zh ? "全员定住" : "Nobody moved"}</figcaption>
    </figure>
  );
}
