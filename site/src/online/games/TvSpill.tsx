import { Crown } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { sfx } from "../../lib/sfx";
import { holdBackground } from "../../lib/music";
import { perfAt } from "../../party/sensors";
import { GearSign, Safety } from "../../party/spill/Parts";
import { seconds } from "../../party/spill/say";
import { sloshSound, splashSound } from "../../party/spill/sound";
import { useGears } from "../../party/spill/useGears";
import { awards, order } from "../../shared/spill/rules";
import type { SpillView } from "../../shared/protocol";
import { joinNames, RoundTag, TvShow, useConfetti, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { SeatFace } from "../People";
import { useRoom } from "../RoomContext";
import { sideName } from "./NetSpill";

/** 端稳了 on the big screen: whose bowls are still full, which fire it is on, and the music. */
export default function TvSpill({ v, sound }: TvViewProps<SpillView>) {
  const { zh } = useLang();
  return (
    <TvShow game="spill" className="sp-tv" phase={v.phase} round={v.round ? <RoundTag>{zh ? `第 ${v.round} 局 / ${v.rounds}` : `Round ${v.round} of ${v.rounds}`}</RoundTag> : null}>
      <Floor v={v} sound={sound} />
    </TvShow>
  );
}

function Floor({ v, sound }: { v: SpillView; sound: boolean }) {
  const { zh } = useLang();
  const { now } = useRoom();
  const { players, name } = useSeats();
  const burst = useConfetti();
  useEffect(() => holdBackground(), []);
  const start = useMemo(() => perfAt(v.musicAt, now()), [v.musicAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const stretches = useMemo(() => v.stretches, [v.round, v.musicAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const beat = useGears({ on: v.phase === "play", start, stretches, music: true, sound });

  const fallen = useRef(v.fell.length);
  useEffect(() => {
    if (v.fell.length > fallen.current && sound) splashSound();
    fallen.current = v.fell.length;
  }, [v.fell.length, sound]);
  const shook = useRef(v.shake?.at);
  useEffect(() => {
    if (v.shake && v.shake.at !== shook.current && sound) sloshSound();
    shook.current = v.shake?.at;
  }, [v.shake, sound]);
  const done = v.phase === "result" || v.phase === "end";
  useEffect(() => {
    if (!done) return;
    if (sound) sfx.win();
    const t = window.setTimeout(() => burst({ x: 0.5, y: 0.55, angle: -90, spread: 100, count: v.phase === "end" ? 200 : 90, power: 34 }), 400);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, v.round]);

  const last = v.log[v.log.length - 1];
  const inPlay = v.phase === "ready" ? players.map((p) => p.id) : v.in;
  const shown = v.phase === "end" ? [...new Set(v.log.flatMap((r) => r.in))].sort((a, b) => (v.points[b] ?? 0) - (v.points[a] ?? 0)) : v.phase === "result" && last ? order(last.in, last.fell) : inPlay;
  const winners = v.phase === "end" ? v.champions : v.phase === "result" ? (last?.winners ?? []) : [];
  const side = v.teams && winners.length ? v.sides[winners[0]] : null;
  const a = v.phase === "end" ? awards(v.log) : null;
  const names = (ids: string[]) => joinNames(ids.map(name).filter(Boolean), zh);

  const head =
    v.phase === "ready"
      ? zh ? "手机放平，端起来" : "Lay your phone flat and pick it up"
      : v.phase === "result"
        ? side ? (zh ? `${sideName(side, true)}没洒光` : `${sideName(side, false)} held on`) : winners.length ? (zh ? `${names(winners)} 没洒` : `${names(winners)} held on`) : zh ? "两边都端住了" : "Both teams held on"
        : v.phase === "end"
          ? side ? (zh ? `${sideName(side, true)}赢走金碗` : `${sideName(side, false)} takes the golden bowl`) : winners.length ? (zh ? `${names(winners)} 赢走金碗` : `${names(winners)} takes the golden bowl`) : zh ? "谁也没端住" : "Nobody held on"
          : null;

  return (
    <div className="sp-tv-floor" data-gear={beat.soon ?? beat.gear ?? undefined} key={v.phase === "play" ? "play" : v.phase}>
      {head ? <h2>{head}</h2> : <GearSign beat={beat} zh={zh} big />}
      <ul className="sp-tv-bowls" data-many={shown.length > 5 || undefined} data-crowd={shown.length > 10 || undefined}>
        {shown.map((p) => {
          const seat = players.find((s) => s.id === p);
          const fell = v.phase === "play" ? v.fell.find((f) => f.pid === p) : v.phase === "result" ? last?.fell.find((f) => f.pid === p) : undefined;
          const gold = winners.includes(p);
          const state = gold ? "gold" : fell || v.phase === "end" ? "empty" : "full";
          if (!seat) return null;
          return (
            <li key={p} data-state={state} data-side={v.teams ? v.sides[p] : undefined} data-asleep={(v.phase === "ready" && !v.sensors.includes(p)) || undefined}>
              <span className="sp-tv-bowl">
                <img src={`/art/v1/spill/${state === "gold" ? "gold" : "bowl"}.webp`} alt="" width={720} height={720} draggable={false} />
                {state === "full" && <i />}
                <SeatFace seat={seat} size={84} />
              </span>
              <b>{seat.name}</b>
              <em>
                {v.phase === "ready"
                  ? v.sensors.includes(p) ? (zh ? "端好了" : "Ready") : zh ? "还没端" : "Not yet"
                  : v.phase === "end"
                    ? zh ? `${v.points[p] ?? 0} 分` : `${v.points[p] ?? 0} pts`
                    : v.away[p] ? (zh ? "掉线了，等 5 秒" : "Away: 5 seconds")
                    : fell ? seconds(fell.at, zh) : v.phase === "result" ? (zh ? "没洒" : "Still full") : ""}
                {Array.from({ length: v.wins[p] ?? 0 }, (_, i) => (
                  <Crown key={i} size={22} aria-hidden="true" />
                ))}
              </em>
            </li>
          );
        })}
      </ul>
      {v.phase === "ready" && <Safety zh={zh} />}
      {v.phase === "play" && v.shake && now() - v.shake.at < 2500 && <p className="sp-shout">{zh ? `${name(v.shake.by)}：上菜啦！` : `${name(v.shake.by)}: Order up!`}</p>}
      {a && (
        <dl className="sp-awards">
          {a.steadiest && name(a.steadiest.pid) && <div><dt>{zh ? "端得最稳" : "Steadiest"}</dt><dd>{name(a.steadiest.pid)} <b>{seconds(a.steadiest.ms, zh)}</b></dd></div>}
          {a.quickest && name(a.quickest.pid) && <div><dt>{zh ? "洒得最快" : "First to go"}</dt><dd>{name(a.quickest.pid)} <b>{seconds(a.quickest.ms, zh)}</b></dd></div>}
          {a.duel && <div><dt>{zh ? "最后两碗僵持" : "Longest stand-off"}</dt><dd>{a.duel.pids.map(name).join(zh ? " 和 " : " & ")} <b>{seconds(a.duel.ms, zh)}</b></dd></div>}
        </dl>
      )}
    </div>
  );
}
