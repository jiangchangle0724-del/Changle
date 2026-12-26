import { Crown } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { JOKES } from "../../data/crack";
import { holdBackground } from "../../lib/music";
import { sfx } from "../../lib/sfx";
import type { Head } from "../../party/crack/Parts";
import { PRIVATE, seconds } from "../../party/crack/say";
import { pfft } from "../../party/crack/sound";
import { useTension } from "../../party/crack/useTension";
import { perfAt } from "../../party/sensors";
import { awards, LINE_MS, LINES, order } from "../../shared/crack/rules";
import type { CrackView } from "../../shared/protocol";
import { joinNames, RoundTag, TvShow, useConfetti, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { SeatFace } from "../People";
import { useRoom } from "../RoomContext";
import "../../party/crack/crack.css";

/** 憋住别笑 on the big screen: the line everybody is trying not to laugh at, and who still isn't. Nobody's camera is ever here. */
export default function TvCrack({ v, sound }: TvViewProps<CrackView>) {
  const { zh } = useLang();
  return (
    <TvShow game="crack" className="ck-tv" phase={v.phase} round={v.round ? <RoundTag>{zh ? `第 ${v.round} 局 / ${v.rounds}` : `Round ${v.round} of ${v.rounds}`}</RoundTag> : null}>
      <Floor v={v} sound={sound} />
    </TvShow>
  );
}

function Floor({ v, sound }: { v: CrackView; sound: boolean }) {
  const { zh } = useLang();
  const { now } = useRoom();
  const { players, name } = useSeats();
  const burst = useConfetti();
  useEffect(() => holdBackground(), []);
  const start = useMemo(() => perfAt(v.startAt, now()), [v.startAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const paused = v.pausedAt !== null;
  const [ms, setMs] = useState(-1);
  useEffect(() => {
    if (v.phase !== "play") return setMs(-1);
    const tick = () => setMs((paused ? perfAt(v.pausedAt!, now()) : performance.now()) - start);
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.phase, start, paused]);
  const none = useRef<Head[]>([]);
  useTension(v.phase === "play" && ms >= 0 && !paused, sound, none);

  const fallen = useRef(v.fell.length);
  useEffect(() => {
    if (v.fell.length > fallen.current && sound) pfft();
    fallen.current = v.fell.length;
  }, [v.fell.length, sound]);
  const done = v.phase === "result" || v.phase === "end";
  useEffect(() => {
    if (!done) return;
    if (sound) sfx.win();
    const t = window.setTimeout(() => burst({ x: 0.5, y: 0.55, angle: -90, spread: 100, count: v.phase === "end" ? 200 : 90, power: 34 }), 400);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, v.round]);

  const last = v.log[v.log.length - 1];
  const shown = v.phase === "ready" ? players.map((p) => p.id) : v.phase === "end" ? [...new Set(v.log.flatMap((r) => r.in))].sort((a, b) => (v.points[b] ?? 0) - (v.points[a] ?? 0)) : v.phase === "result" && last ? order(last.in, last.fell) : v.in;
  const winners = v.phase === "end" ? v.champions : v.phase === "result" ? (last?.winners ?? []) : [];
  const names = (ids: string[]) => joinNames(ids.map(name).filter(Boolean), zh);
  const at = Math.min(LINES - 1, Math.max(0, Math.floor(ms / LINE_MS)));
  const a = v.phase === "end" ? awards(v.log) : null;
  const head =
    v.phase === "ready"
      ? zh ? "手机看着自己的脸，最后一个笑的赢" : "Your phone watches your face. Last to laugh wins"
      : v.phase === "result"
        ? zh ? `${names(winners)} 没笑` : `${names(winners)} never cracked`
        : v.phase === "end"
          ? winners.length ? (zh ? `石头脸：${names(winners)}` : `Stone Face: ${names(winners)}`) : zh ? "谁也不服谁" : "Too close to call"
          : v.review
            ? zh ? `${name(v.review.pid)} 刚才笑了吗？看手机投票` : `Did ${name(v.review.pid)} just laugh? Vote on your phone`
            : ms < 0
              ? zh ? "别笑，记一下你们平时的脸" : "Straight faces. Learning yours"
              : null;
  return (
    <div className="ck-tv-floor">
      {head ? <h2>{head}</h2> : <p className="ck-tv-line" key={at}>{JOKES[zh ? "zh" : "en"][v.lines[at] ?? 0]}</p>}
      <ul className="ck-tv-row" data-many={shown.length > 6 || undefined}>
        {shown.map((p) => {
          const seat = players.find((s) => s.id === p);
          if (!seat) return null;
          const fell = v.phase === "play" ? v.fell.find((f) => f.pid === p) : v.phase === "result" ? last?.fell.find((f) => f.pid === p) : undefined;
          const gold = v.phase === "end" && winners.includes(p);
          return (
            <li key={p} data-state={fell ? "out" : "in"}>
              <img src={`/art/v1/crack/${gold ? "stone" : fell || (v.phase === "end" && !gold) ? "burst" : v.review?.pid === p ? "strain" : "calm"}.webp`} alt="" width={330} height={330} draggable={false} />
              <span className="ck-face"><SeatFace seat={seat} size={64} /></span>
              <b>{seat.name}</b>
              <em>
                {v.phase === "ready"
                  ? v.how[p] ? (zh ? "准备好了" : "Ready") : zh ? "还没准备" : "Not yet"
                  : v.phase === "end"
                    ? zh ? `${v.points[p] ?? 0} 分` : `${v.points[p] ?? 0} pts`
                    : v.away[p] ? (zh ? "不见了，等 5 秒" : "Away: 5 seconds")
                    : fell ? seconds(fell.at, zh) : v.phase === "result" ? (zh ? "没笑" : "Never laughed") : ""}
                {Array.from({ length: v.wins[p] ?? 0 }, (_, i) => (
                  <Crown key={i} size={22} aria-hidden="true" />
                ))}
              </em>
            </li>
          );
        })}
      </ul>
      {v.phase === "ready" && <p className="ck-private"><span>{PRIVATE[zh ? "zh" : "en"]}</span></p>}
      {a && (
        <dl className="ck-awards">
          {a.coolest && name(a.coolest.pid) && <div><dt>{zh ? "最憋得住" : "Straightest face"}</dt><dd>{name(a.coolest.pid)} {seconds(a.coolest.ms, zh)}</dd></div>}
          {a.quickest && name(a.quickest.pid) && <div><dt>{zh ? "最快笑场" : "Quickest to go"}</dt><dd>{name(a.quickest.pid)} {seconds(a.quickest.ms, zh)}</dd></div>}
        </dl>
      )}
    </div>
  );
}
