import { BellRing, Crown, Droplets, Shuffle, Volume2, VolumeX } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { Toggle } from "../../games/Setup";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { holdBackground } from "../../lib/music";
import { haptic, sfx } from "../../lib/sfx";
import { Bowl } from "../../party/spill/bowl";
import { barAt } from "../../party/spill/judge";
import { GearSign, PickUp, Safety, SharePoster } from "../../party/spill/Parts";
import type { Poster } from "../../party/spill/poster";
import { rulesText, seconds } from "../../party/spill/say";
import { Soup } from "../../party/spill/Soup";
import { sloshSound, splashSound } from "../../party/spill/sound";
import { useGears } from "../../party/spill/useGears";
import { enableSensors, perfAt, useSensorStatus, useWakeLock } from "../../party/sensors";
import { useSecondsLeft } from "../../party/common";
import { awards, fullness, gearAt, order } from "../../shared/spill/rules";
import type { SpillView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { NetFrame } from "../NetFrame";
import { SeatFace } from "../People";
import { usePlayers, useWatching } from "../players";
import { useRoom } from "../RoomContext";
import { HostButton, HostRow, joinNames, Waiting } from "./common";

const TEAMS_FROM = 6;
export const sideName = (side: "red" | "clear", zh: boolean) => (side === "red" ? (zh ? "红汤队" : "Red Broth") : zh ? "清汤队" : "Clear Broth");

/** 端稳了 with a phone each (rules: shared/engine/games/spill.ts). The phone judges itself and only says that it spilled, and when. */
export function NetSpill({ v, onLeave }: { v: SpillView; onLeave: () => void }) {
  const { room, me, isHost, g, nameOf, now } = useRoom();
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const players = usePlayers();
  const watching = useWatching();
  const sensors = useSensorStatus();
  const bowl = useRef<Bowl>(null as unknown as Bowl);
  bowl.current ??= new Bowl();
  useEffect(() => holdBackground(), []);
  useWakeLock(v.phase !== "end");

  const playing = v.phase === "play" && v.in.includes(me);
  const fell = v.fell.find((f) => f.pid === me);
  /** (known here at once; the table hears of it a moment later) */
  const [gone, setGone] = useState(0);
  const out = v.phase === "play" && playing && (!!fell || gone === v.round);
  const holding = playing && !out;
  // every new picture starts at its top: the fire and the bowl, not wherever the last one was scrolled to
  useLayoutEffect(() => {
    // (braces: a newer Chrome's scrollTo gives something back, and React would take it for the clean-up)
    window.scrollTo(0, 0);
  }, [v.phase, holding]);

  // this phone can feel itself move, and says so (an Android that needn't ask, from the start)
  useEffect(() => {
    const asks = typeof (window.DeviceMotionEvent as unknown as { requestPermission?: unknown } | undefined)?.requestPermission === "function";
    if (sensors === "off" && !asks && !watching && "ontouchstart" in window) void enableSensors().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (watching) return;
    if (sensors === "on" && !v.sensors.includes(me)) g("sensor", { on: true });
    if ((sensors === "none" || sensors === "denied") && v.sensors.includes(me)) g("sensor", { on: false });
  }, [sensors, v.sensors, me, g, watching]);
  useEffect(() => {
    if (sensors !== "on") return;
    const b = bowl.current;
    b.listen();
    return () => b.close();
  }, [sensors]);

  /* ---- the round, on this phone's clock ---- */
  const start = useMemo(() => perfAt(v.musicAt, now()), [v.musicAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const stretches = useMemo(() => v.stretches, [v.round, v.musicAt]); // eslint-disable-line react-hooks/exhaustive-deps
  // the big screen plays the tune when there is one; without one, the host's phone. Anyone may
  const [speaker, setSpeaker] = useState<boolean | null>(null);
  const loud = speaker ?? (isHost && !room?.screens);
  const beat = useGears({ on: v.phase === "play", start, stretches, music: loud, sound, onChange: (to) => to === "slow" && bowl.current.swirl() });

  useEffect(() => {
    if (!holding) return;
    const b = bowl.current;
    const round = v.round;
    const from = window.setTimeout(() => b.learn(), Math.max(0, start - 3000 - performance.now()));
    const arm = window.setTimeout(
      () =>
        b.arm(
          () => {
            const ms = performance.now() - start;
            const { gear, since } = gearAt(stretches, ms);
            return barAt(gear, since, ms);
          },
          () => {
            g("spill", { at: Math.round(now()), round });
            setGone(round);
            splashSound();
            haptic([220, 60, 120]);
          },
        ),
      Math.max(0, start - performance.now()),
    );
    return () => {
      window.clearTimeout(from);
      window.clearTimeout(arm);
      b.disarm();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holding, v.round, start]);
  // the table emptied it (five seconds away)
  useEffect(() => {
    if (!fell || gone === v.round) return;
    bowl.current.empty();
    setGone(v.round);
    splashSound();
    haptic([220, 60, 120]);
  }, [fell, gone, v.round]);
  // locked, off in another app, or back from a reload with the sensor not asked for yet (an iPhone wants a tap): the
  // table starts counting, and stops when this phone can feel itself again
  const feels = sensors === "on";
  const counted = !!v.away[me];
  useEffect(() => {
    if (!holding) return;
    const see = () => {
      const away = document.visibilityState === "hidden" || !feels;
      if (!away) bowl.current.again();
      g("away", { on: away });
    };
    if (document.visibilityState === "hidden" || !feels || counted) see();
    // (first in line: once the socket has heard it too, whatever is sent waits until the page is back)
    document.addEventListener("visibilitychange", see, true);
    return () => document.removeEventListener("visibilitychange", see, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holding, v.round, feels, counted]);

  // 上菜啦, from somebody who is out: the picture lurches, the judging doesn't know
  const shook = useRef(v.shake?.at ?? 0);
  const [shout, setShout] = useState<string | null>(null);
  useEffect(() => {
    if (!v.shake || v.shake.at === shook.current) return;
    shook.current = v.shake.at;
    bowl.current.jog();
    if (sound) sloshSound(v.shake.by === me ? 0.7 : 1);
    setShout(nameOf(v.shake.by));
    const t = window.setTimeout(() => setShout(null), 1400);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.shake?.at]);

  // a friend's bowl going over is heard on the phones still in it
  const heard = useRef(v.fell.length);
  useEffect(() => {
    if (v.fell.length > heard.current && v.fell[v.fell.length - 1].pid !== me && sound) splashSound(0.35);
    heard.current = v.fell.length;
  }, [v.fell, me, sound]);

  /* ---- how it went ---- */
  const last = v.log[v.log.length - 1];
  const over = v.phase === "end";
  const wonRound = (v.phase === "result" || over) && !!last?.winners.includes(me);
  const won = over && v.champions.includes(me);
  const paper = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!wonRound) return;
    if (sound) window.setTimeout(() => sfx.win(), 300);
    haptic([20, 40, 60]);
    if (reduced()) return;
    const t = window.setTimeout(() => confetti(paper.current, { x: 0.5, y: 0.5, angle: -90, spread: 90, count: over ? 140 : 70 }), 400);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wonRound, over]);
  const nextIn = useSecondsLeft(v.phase === "result" && v.nextAt ? v.nextAt : null, now);
  const awayIn = useSecondsLeft(Object.keys(v.away).length ? Math.min(...Object.values(v.away)) : null, now);

  const names = (ids: string[]) => joinNames(ids.map((p) => (p === me ? (zh ? "你" : "you") : nameOf(p))).filter(Boolean), lang);
  const hostName = nameOf(room?.host);
  const able = players.filter((p) => v.sensors.includes(p.id));
  const frame = { title: GAME_BY_ID.spill.name, rules: rulesText(lang, custom).map((r) => <p key={r}>{r}</p>), onLeave };
  const left = v.in.filter((p) => !v.fell.some((f) => f.pid === p));
  const mySide = v.sides[me];

  const speakerRow = (
    <button type="button" className="sp-quiet" aria-pressed={loud} onClick={() => (sfx.tap(), setSpeaker(!loud))}>
      {loud ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
      {loud ? (zh ? "音乐从这部手机放" : "Music plays from this phone") : room?.screens ? (zh ? "音乐从大屏放" : "Music plays from the big screen") : zh ? "这部手机不放音乐" : "No music from this phone"}
    </button>
  );

  /* ================================================================ before a round */
  if (v.phase === "ready")
    return (
      <NetFrame {...frame}>
        <div className="sp-lobby">
          <div className="sp-stage" data-small>
            <Soup bowl={bowl} look={{ state: "full", gear: null, full: 0 }} label={zh ? "你的碗，快满出来了" : "Your bowl, full to the brim"} />
          </div>
          <h2>{sensors === "on" ? (zh ? "平放在掌心，晃晃看" : "Flat on your palm. Try a wobble") : watching ? (zh ? "你在看" : "You're watching") : zh ? "你的手机就是一碗汤" : "Your phone is a bowl of soup"}</h2>
          <Safety zh={zh} />
          {!watching && <PickUp zh={zh} />}
          {!v.teams ? (
            <ul className="sp-crowd" aria-label={zh ? "谁端好了" : "Who's ready"}>
              {players.map((p) => (
                <li key={p.id} data-on={v.sensors.includes(p.id) || undefined}>
                  <SeatFace seat={p} size={38} />
                  <span>{p.name}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="sp-teams">
              {(["red", "clear"] as const).map((side) => (
                <section key={side} data-side={side}>
                  <h3>{sideName(side, zh)}</h3>
                  <ul>
                    {players
                      .filter((p) => v.sides[p.id] === side)
                      .map((p) => (
                        <li key={p.id} data-on={v.sensors.includes(p.id) || undefined}>
                          <SeatFace seat={p} size={28} />
                          <span>{p.name}</span>
                        </li>
                      ))}
                  </ul>
                  {!watching && mySide !== side && (
                    <button type="button" className="sp-quiet" onClick={() => (sfx.tap(), g("side", { side }))}>
                      {zh ? "我去这队" : "Join this team"}
                    </button>
                  )}
                </section>
              ))}
            </div>
          )}
          {isHost ? (
            <>
              {players.length >= TEAMS_FROM && <Toggle label={zh ? "分两队" : "Two teams"} note={zh ? "一队的碗全空了就输" : "A team loses when all its bowls are empty"} on={v.teams} onChange={(on) => g("teams", { on })} />}
              {v.teams && (
                <button type="button" className="sp-quiet" onClick={() => (sfx.shuffle(), g("mix"))}>
                  <Shuffle size={16} aria-hidden="true" /> {zh ? "重新分队" : "Shuffle the teams"}
                </button>
              )}
              {speakerRow}
              <button type="button" className={`btn btn-lg btn-block ${sensors === "on" || able.length >= 2 ? "btn-primary" : "btn-ghost"}`} disabled={able.length < 2} onClick={() => g("go")}>
                {able.length < 2 ? (zh ? `还差 ${2 - able.length} 个人端起来` : `${2 - able.length} more to pick up`) : able.length < players.length ? (zh ? `${able.length} 碗，开始` : `Start with ${able.length} bowls`) : zh ? "开始" : "Start"}
              </button>
            </>
          ) : (
            <>
              {speakerRow}
              <Waiting>{zh ? `等主人 ${hostName} 开始` : `Waiting for ${hostName} to start`}</Waiting>
            </>
          )}
        </div>
      </NetFrame>
    );

  /* ================================================================ how it ended */
  if (over) {
    const a = awards(v.log);
    const say = (p: string) => (p === me ? (zh ? "你" : "You") : nameOf(p)) || (zh ? "走了的人" : "someone who left");
    const lines = [
      a.steadiest && { label: zh ? "端得最稳" : "Steadiest", who: say(a.steadiest.pid), say: seconds(a.steadiest.ms, zh) },
      a.quickest && { label: zh ? "洒得最快" : "First to go", who: say(a.quickest.pid), say: seconds(a.quickest.ms, zh) },
      a.duel && { label: zh ? "最后两碗僵持" : "Longest stand-off", who: a.duel.pids.map(say).join(zh ? " 和 " : " & "), say: seconds(a.duel.ms, zh) },
    ].filter((x) => !!x);
    const side = v.teams && v.champions.length ? v.sides[v.champions[0]] : null;
    const title = side ? (zh ? `${sideName(side, true)}赢了` : `${sideName(side, false)} wins`) : v.champions.length ? (won && v.champions.length === 1 ? (zh ? "金碗是你的" : "The golden bowl is yours") : zh ? `金碗：${names(v.champions)}` : `Golden bowl: ${names(v.champions)}`) : zh ? "谁也没端住" : "Nobody held on";
    const poster = (): Poster => ({
      lang,
      gold: v.champions.length > 0,
      title: side ? sideName(side, zh) : joinNames(v.champions.map(nameOf).filter(Boolean), lang) || (zh ? "全洒了" : "All over the floor"),
      sub: v.champions.length ? (zh ? "赢走金碗" : "takes the golden bowl") : zh ? "再端一次" : "Pour another",
      lines: lines.map((l) => ({ label: l.label, say: `${l.who} ${l.say}` })),
    });
    const table = [...new Set(v.log.flatMap((r) => r.in))].filter((p) => nameOf(p)).sort((x, y) => (v.points[y] ?? 0) - (v.points[x] ?? 0));
    return (
      <NetFrame {...frame}>
        <canvas ref={paper} className="sp-confetti" aria-hidden="true" />
        <div className="sp-end">
          <div className="sp-stage" data-small>
            <Soup bowl={bowl} look={{ state: "gold", gear: null, full: 0 }} label={zh ? "金碗" : "The golden bowl"} />
            <div className="sp-in-bowl" aria-hidden="true">
              {v.champions.slice(0, 3).map((p) => {
                const seat = room?.seats.find((s) => s.id === p);
                return seat && <SeatFace key={p} seat={seat} size={v.champions.length > 1 ? 56 : 84} />;
              })}
            </div>
          </div>
          <h2>{title}</h2>
          <dl className="sp-awards">
            {lines.map((l) => (
              <div key={l.label}>
                <dt>{l.label}</dt>
                <dd>
                  {l.who} <b className="tabular">{l.say}</b>
                </dd>
              </div>
            ))}
          </dl>
          {isHost ? (
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("again")}>
              {zh ? "再来一局" : "Play again"}
            </button>
          ) : (
            <Waiting>{zh ? `等主人 ${hostName} 再盛一碗` : `Waiting for ${hostName} to refill`}</Waiting>
          )}
          <Scores ids={table} v={v} zh={zh} me={me} name={nameOf} />
          <SharePoster make={poster} />
        </div>
      </NetFrame>
    );
  }

  /* ================================================================ between rounds */
  if (v.phase === "result") {
    const line = last ? order(last.in, last.fell) : [];
    return (
      <NetFrame {...frame}>
        <canvas ref={paper} className="sp-confetti" aria-hidden="true" />
        <div className="sp-end">
          <div className="sp-stage" data-small>
            <Soup bowl={bowl} look={{ state: wonRound ? "gold" : "empty", gear: null, full: 0 }} label={wonRound ? (zh ? "金碗" : "The golden bowl") : zh ? "空碗" : "An empty bowl"} />
          </div>
          <h2>
            {v.teams && last?.winners.length
              ? zh
                ? `${sideName(v.sides[last.winners[0]], true)}拿下第 ${v.round} 局`
                : `${sideName(v.sides[last.winners[0]], false)} takes round ${v.round}`
              : wonRound && last!.winners.length === 1
                ? zh
                  ? "就你没洒！"
                  : "You never spilled!"
                : last?.winners.length
                  ? zh
                    ? `${names(last.winners)} 没洒`
                    : `${names(last.winners)} held on`
                  : zh
                    ? "两边都端住了"
                    : "Both teams held on"}
          </h2>
          <Scores ids={line} v={v} zh={zh} me={me} name={nameOf} log={last} />
          {isHost ? (
            <button type="button" className="btn btn-primary btn-lg btn-block" disabled={able.length < 2} onClick={() => g("go")}>
              {zh ? `第 ${v.round + 1} 局` : `Round ${v.round + 1}`}
              {nextIn > 0 && <span className="tabular"> {nextIn}</span>}
            </button>
          ) : (
            <Waiting>{nextIn > 0 ? (zh ? `${nextIn} 秒后下一局，把手机放平` : `Next round in ${nextIn}. Phones flat`) : zh ? `等主人 ${hostName}` : `Waiting for ${hostName}`}</Waiting>
          )}
          {!watching && sensors !== "on" && <PickUp zh={zh} />}
        </div>
      </NetFrame>
    );
  }

  /* ================================================================ the round */
  const full = fullness(performance.now() - start);
  const canShake = !holding && !watching && !v.shook.includes(me) && !!beat.gear;
  return (
    <NetFrame {...frame} dock={!holding}>
      <div className="sp-play" data-gear={beat.soon ?? beat.gear ?? undefined} data-out={!holding || undefined}>
        <GearSign beat={beat} zh={zh} />
        <div className="sp-stage">
          <Soup bowl={bowl} look={{ state: playing && !out ? "full" : "empty", gear: beat.gear, full }} label={holding ? (zh ? "你的碗" : "Your bowl") : zh ? "你的碗空了" : "Your bowl is empty"} />
          {shout && (
            <p className="sp-shout" role="status">
              {zh ? `${shout}：上菜啦！` : `${shout}: Order up!`}
            </p>
          )}
        </div>
        <p className="sp-left" role="status">
          <Droplets size={18} aria-hidden="true" />
          {holding
            ? left.length === 2 && v.in.length > 2
              ? zh ? "就剩你们两碗" : "Just the two of you"
              : zh ? `还有 ${left.length} 碗` : `${left.length} bowls left`
            : out
              ? zh ? `洒了，撑了 ${seconds(fell?.at ?? 0, true)}。还有 ${left.length} 碗` : `Spilled after ${seconds(fell?.at ?? 0, false)}. ${left.length} left`
              : zh ? `这局你在看。还有 ${left.length} 碗` : `You're watching this one. ${left.length} left`}
          {awayIn > 0 && <span>{zh ? `，${names(Object.keys(v.away))}掉线 ${awayIn}` : `, ${names(Object.keys(v.away))} back in ${awayIn}?`}</span>}
        </p>
        {holding && !feels && <PickUp zh={zh} />}
        {!holding && (
          <>
            {!watching && (
              <button type="button" className="btn btn-primary btn-lg sp-shake" disabled={!canShake} onClick={() => (haptic(20), g("shake"))}>
                <BellRing size={22} aria-hidden="true" />
                {v.shook.includes(me) ? (zh ? "喊过了" : "Already shouted") : zh ? "上菜啦！" : "Order up!"}
              </button>
            )}
            <ul className="sp-crowd">
              {v.in.map((p) => {
                const seat = room?.seats.find((s) => s.id === p);
                return (
                  seat && (
                    <li key={p} data-on={left.includes(p) || undefined} data-side={v.teams ? v.sides[p] : undefined}>
                      <SeatFace seat={seat} size={38} />
                      <span>{seat.name}</span>
                    </li>
                  )
                );
              })}
            </ul>
            {!watching && !playing && sensors !== "on" && <PickUp zh={zh} />}
            <HostRow>
              <HostButton onClick={() => g("stop")}>{zh ? "不玩这局了" : "End this game"}</HostButton>
            </HostRow>
          </>
        )}
      </div>
    </NetFrame>
  );
}

function Scores({ ids, v, zh, me, name, log }: { ids: string[]; v: SpillView; zh: boolean; me: string; name: (p: string) => string; log?: SpillView["log"][number] }) {
  return (
    <ol className="sp-scores">
      {ids.map((p) => {
        const at = log?.fell.find((f) => f.pid === p)?.at;
        return (
          <li key={p} data-me={p === me || undefined} data-side={v.teams ? v.sides[p] : undefined}>
            <span>{p === me ? (zh ? "你" : "You") : name(p) || (zh ? "走了的人" : "Someone who left")}</span>
            {log && <em>{at === undefined ? (zh ? "没洒" : "never spilled") : seconds(at, zh)}</em>}
            <span className="sp-wins" aria-label={zh ? `赢了 ${v.wins[p] ?? 0} 局` : `${v.wins[p] ?? 0} rounds won`}>
              {Array.from({ length: v.wins[p] ?? 0 }, (_, i) => (
                <Crown key={i} size={15} aria-hidden="true" />
              ))}
            </span>
            <b className="tabular">{zh ? `${v.points[p] ?? 0} 分` : v.points[p] ?? 0}</b>
          </li>
        );
      })}
    </ol>
  );
}
