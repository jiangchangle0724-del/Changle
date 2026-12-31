import { useEffect, useMemo, useRef } from "react";
import { sfx } from "../../lib/sfx";
import { useCue, useReached, useRoom } from "../../online/RoomContext";
import { SeatFace } from "../../online/People";
import { angleFor, atFloor, blindError, classicBar } from "../../shared/engine/games/limbo";
import type { LimboKind, LimboView } from "../../shared/protocol";
import { RoundTag, TvClock, TvShow, joinNames, useArrivals, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { useSecondsLeft } from "../common";
import { perfAt } from "../sensors";
import type { Word } from "./Backdrop";
import { EASE_MARK, onSharedBar } from "./ease";
import { barAsk, barTag, holdLine, modeName, spotLine, stepsOf, variantLine } from "./guide";
import { WALK_CHEER, cheerFor, groanFor, groanForFall, preloadHype } from "./hype";
import { barDrops, clank, crowdFor, footstep, riser, useLimboMusic, whoops } from "./music";
import { reduced } from "../../lib/motion";
import { blindLine, useLinger, useMoment } from "./parts";
import { highlights, takeLight, takeWord, useNetTape, useReplay } from "./replay";
import { lookAt, tableColors } from "./scene3d/looks";
import type { ShotName } from "./scene3d/shots";
import { LimboStage, seatHue, type StagePerson } from "./Stage";
import "../../styles/party.css";
import "../../styles/tv-limbo.css";

/** How long how a bar went has the screen, before the next one comes down (as on the phones). */
const HOW_MS = 3000;

/**
 * 林波舞 on the big screen: the phones' own stage (Stage.tsx) from edge to edge. Everyone side by side
 * under the bar with their names over their heads, leaning as their phones say; in the sky one giant
 * word for the room (the count, the bar's angle, who's out, the champion), and along the foot of the
 * screen the one line that says what this bar asks. In a blind round nobody's angle shows until it is
 * over. It is the one that sounds the game (the phones only coach whoever they are on: NetLimbo.tsx): the count
 * in, the calypso, the bar coming down, a chime for each one under with the crowd and the announcer after it, a
 * groan for each one who isn't.
 */
export default function TvLimbo({ v, sound }: TvViewProps<LimboView>) {
  const { zh, tx } = useLang();
  const { players, seat, name } = useSeats();
  const { now } = useRoom();
  const blind = v.mode === "blind";
  // the bar being played (a table saved before there were variants has none: a classic one)
  const bar = v.bar ?? classicBar();
  const kind: LimboKind = blind ? "classic" : bar.kind;
  const moving = kind === "moving";
  const walking = kind === "walk";
  const live = v.phase === "go";
  const open = useReached(live ? v.startAt : null);
  // a moving bar stops before the round ends: then the phones say who kept up
  const stopped = useReached(live && moving ? v.startAt + bar.moveMs : null);
  const count = useSecondsLeft(live && !open ? v.startAt : null, now);
  // who went under the bar this round, so a blind round can name who's out even if they never locked
  const inRound = useRef<string[]>([]);
  useEffect(() => {
    if (v.phase === "go") inRound.current = v.alive;
  }, [v.phase, v.alive]);
  // the game's last bar ends it at once: the stage stays up a moment (LINGER_MS, as on the phones)
  // so the room sees the last one go down, then the champion
  const lingering = useLinger(v.phase);
  const afterBar = v.phase === "result" || lingering;
  const ended = v.phase === "end" && !lingering;
  const lobby = v.phase === "ready";

  // the calypso, level after level and a gear up each bar, on the same grid as the phones (on the screen that plays the show)
  const playing = sound && v.musicAt > 0 && (live || v.phase === "result");
  useLimboMusic(playing, v.level, () => perfAt(v.musicAt, now()));
  const lastCount = useRef(0);
  useEffect(() => {
    if (sound && live && !open && count > 0 && count <= 3 && count !== lastCount.current) sfx.countdown(count);
    lastCount.current = count;
  }, [sound, count, open, live]);
  useCue(sound && live && !open && count > 0 && count <= 3, () => riser(2.6, v.level));
  useCue(live && open, () => {
    if (sound) sfx.gong("small", 0.7);
  });
  // the announcer, after the chime or the groan. (Several go under at the same moment: he says it once, and the crowd is one crowd)
  const lang = zh ? "zh" : "en";
  useEffect(() => {
    if (playing) preloadHype(lang);
  }, [playing, lang]);
  const called = useRef(-Infinity);
  const call = (after: number, line: () => void) => {
    const at = performance.now();
    if (at - called.current < 1800) return false;
    called.current = at;
    window.setTimeout(line, after);
    return true;
  };
  useArrivals(v.passed, sound, () => {
    sfx.correct();
    const { angle, level } = played.current;
    if (call(320, () => cheerFor(angle + (walking ? WALK_CHEER : 0), lang))) crowdFor(level);
  });
  // (over backwards: down, the splash as the stage lands them; walking under, who came up half way hit the bar)
  // (of several at once, the time being up, the one with the most to hear)
  useArrivals(v.failed, sound, (fresh) => {
    const over = fresh.some((id) => v.fell?.includes(id));
    const down = over || (walking && fresh.some((id) => v.steps?.[id]));
    if (over) whoops();
    else if (down) clank();
    else sfx.sadTrombone(0.7);
    call(down ? 1150 : 700, () => (down ? groanForFall(lang) : groanFor(lang)));
  });
  // ...and everybody's steps, as their phones count them
  const steps = useRef<Record<string, number>>({});
  useEffect(() => {
    const now = v.steps ?? {};
    if (sound && live) for (const [id, n] of Object.entries(now)) if (n > (steps.current[id] ?? 0)) footstep(n);
    steps.current = now;
  }, [v.steps, sound, live]);
  useArrivals(v.locked, sound);
  useArrivals(blind ? v.out : [], sound, () => sfx.sadTrombone(0.7));

  // the bar that was just played stays up while the room sees how it went; then the next one comes down
  const played = useRef({ angle: v.angle, level: v.level });
  if (live) played.current = { angle: v.angle, level: v.level };
  const how = useMoment(afterBar, HOW_MS) || lingering;
  const shown = how ? played.current : { angle: v.angle, level: v.level };
  const lastLevel = useRef(shown.level);
  useEffect(() => {
    if (sound && shown.level > lastLevel.current && !lobby) barDrops();
    lastLevel.current = shown.level;
  }, [shown.level, lobby, sound]);

  const fell = blind ? [] : (v.fell ?? []);
  /** under the bar and out all the same: at the floor, the slowest of a bar everyone got under */
  const slowest = (id: string) => !blind && v.passed.includes(id) && v.out.includes(id);
  const onStage = (afterBar && inRound.current.length ? inRound.current : v.alive).filter((id) => seat(id));
  const lost = !afterBar ? [] : blind ? onStage.filter((id) => !v.alive.includes(id)) : [...v.failed, ...onStage.filter(slowest)];
  /** nobody got under it and nobody leaned at all: the same bar again */
  const again = v.phase === "result" && !blind && v.alive.length > 0 && v.alive.every((id) => v.failed.includes(id));
  const winner = ended ? seat(v.winner) : undefined;
  // the champion, and then the best of the game played again, for the room
  // (somebody's own bar may be two notches higher: ease.ts; their replay has theirs)
  const eased = (id: string) => !blind && !!v.ease?.includes(id);
  const tape = useNetTape(v, live && open, bar, (id) => angleFor(played.current.level, v.mode, eased(id)));
  const replay = useReplay(!!winner && !reduced(), () => highlights(tape.current.clips()).filter((h) => seat(h.who)));
  const take = replay.take;

  // ---- who stands where, doing what: everyone leaning as their phone last said
  const colors = useMemo(() => tableColors(players.map((s) => ({ id: s.id, color: seatHue(s) }))), [players]);
  const crew: StagePerson[] = players.map((s, i) => {
    const on = v.sensors.includes(s.id);
    // (in the photo a tick by a name: their phone is ready to judge)
    const p = { id: s.id, name: (lobby && on ? "✓ " : "") + name(s.id), mark: eased(s.id) ? EASE_MARK : undefined, color: colors[s.id], seat: i, hair: lookAt(v.looks, s.id, i) };
    if (take) return s.id !== take.clip.who ? { ...p, at: "crowd", pose: "idle" } : { ...p, at: "bar", phone: true, full: true, pose: take.stage === "lean" ? "lean" : take.clip.how, lean: take.lean, side: take.side };
    if (lobby || (ended && !winner)) return { ...p, at: "photo", phone: on, pose: on ? "wave" : "idle" };
    if (ended) return s.id === v.winner ? { ...p, at: "top", pose: "champ", phone: true } : { ...p, at: "round", pose: "clap" };
    if (!onStage.includes(s.id)) return { ...p, at: "crowd", pose: "sit", sit: true };
    const missed = blind ? afterBar && lost.includes(s.id) : v.failed.includes(s.id);
    const made = blind ? afterBar && !lost.includes(s.id) : v.passed.includes(s.id);
    return { ...p, at: "bar", phone: live, pose: made ? "pass" : missed ? (how || live ? (fell.includes(s.id) ? "fall" : "fail") : "idle") : live && open && !blind ? "lean" : "idle", lean: live && open && !blind && v.leans?.[s.id] !== undefined ? onSharedBar(v.leans[s.id], angleFor(v.level, v.mode, eased(s.id)), v.angle) : undefined, go: live && open && walking ? (v.steps?.[s.id] ?? 0) / stepsOf(bar) : undefined };
  });
  const shot: ShotName = take ? (take.stage === "lean" ? "lean" : take.clip.how) : lobby || (ended && !winner) ? "photo" : ended ? "top" : "table";

  // ---- the one giant word, and the line under it all
  const barNo = blind ? tx(`盲仰第 ${v.level + 1} 轮`, `Blind round ${v.level + 1}`) : tx(`第 ${v.level + 1} 杆`, `Bar ${v.level + 1}`);
  const tag = blind ? "" : barTag(bar, zh, v.mode === "party");
  const names = (ids: string[]) => joinNames(ids.map((id) => name(id)), zh);
  const word: Word = (() => {
    if (lobby) return { text: "LIMBO", id: "limbo", over: modeName(v.mode, zh) };
    if (ended) return winner ? { text: name(winner.id), id: "champ", className: "tvlb-champ", enter: "slam", over: blind ? tx("手感之王", "Perfect feel") : tx("林波之王", "Limbo champion") } : { text: "LIMBO", id: "over", over: tx("这局结束了", "That's the game") };
    if (live && !open && count <= 3) return { text: String(count || 1), id: `count${count || 1}`, enter: "slam", className: "tvlb-count tabular", over: `${barNo} · ${v.angle}°` };
    // (in the game's colour while it's news; the evening comes up again for the leaning)
    if (live) return { text: `${v.angle}°`, id: `bar${v.level}`, fit: "88°", tone: open ? "moon" : "gel", enter: "slam", className: "tvlb-angle tabular", over: barNo + (tag ? ` · ${tag}` : "") };
    if (how)
      return {
        text: again ? tx("再来", "Again") : lost.length ? tx("出局", "Out") : moving ? tx("都跟住了", "All kept up") : blind ? tx("平手", "All level") : tx("全过了", "All under!"),
        id: `how${played.current.level}`,
        tone: again || lost.length ? "stop" : "gel",
        className: `tvlb-how ${again || lost.length ? "is-out" : "is-in"}`,
        enter: "slam",
        over: again
          ? tx("谁都没过，这一杆再来", "Nobody made it: same bar again")
          : lost.length
            ? names(lost) + (lost.every((id) => fell.includes(id)) ? tx(" 仰过头，摔了", " fell over backwards") : lost.every(slowest) ? (moving ? tx(" 跟得最松", ", the loosest") : tx(" 最慢", ", the slowest")) : blind ? tx(" 离目标最远", ", furthest off") : moving ? tx(" 跟丢了", " lost it") : tx(" 没过", " didn't make it"))
            : tx("一个都没少", "Everyone's still in"),
      };
    return { text: blind ? tx("下一轮", "Next") : `${v.angle}°`, id: `next${v.level}`, tone: "gel", enter: "slam", className: "tvlb-angle", over: blind ? tx("换个角度", "A new angle") : tx("下一杆", "Next bar") };
  })();
  const how1 = !winner ? "" : blind ? (v.locks[winner.id] !== undefined ? tx(`最后一轮目标 ${v.angle}°，仰了 ${blindLine(true, v.locks[winner.id], v.angle)}`, `Last target ${v.angle}°: ${blindLine(false, v.locks[winner.id], v.angle)}`) : "") : v.best[winner.id] ? tx(`最深仰到 ${v.best[winner.id]}°`, `Leaned back ${v.best[winner.id]}°`) : "";
  const line = lobby
    ? holdLine(zh).trim() + (zh ? "" : " ") + (blind ? tx("凭感觉仰到目标角度，离得最远的出局。", "Lean to the target by feel; furthest off is out.") : variantLine(v.mode as LimboKind | "party", zh))
    : ended
      ? take
        ? tx(`这一杆 ${take.clip.angle}°`, `The bar: ${take.clip.angle}°`)
        : how1
      : live
        ? blind
          ? tx(`凭感觉往后仰 ${v.angle}°，停住就锁定`, `Lean back ${v.angle}° by feel, and hold still`)
          : moving && stopped
            ? tx("横杆停了，谁跟住了？", "The bar has stopped. Who kept up?")
            : ((open ? null : spotLine(v.angle, false, zh, kind)) ?? barAsk(bar, v.angle, zh))
        : !how
          ? blind ? "" : atFloor(v.level, v.mode) ? tx("杆子到底了：都过的话，最慢的出局", "The bar's on the floor: if everyone gets under, the slowest is out") : ""
          : "";
  const free = useRef<HTMLDivElement>(null);

  return (
    <TvShow
      game="limbo"
      className={`tvlb is-${afterBar ? "result" : v.phase}`}
      phase={afterBar ? "result" : v.phase}
      round={lobby || ended ? <RoundTag>{modeName(v.mode, zh)}</RoundTag> : undefined}
      clock={live && open ? <TvClock endsAt={v.endsAt} total={Math.max(1, v.endsAt - v.startAt)} sound={sound} /> : undefined}
    >
      {/* the slant and the sway are the bar being played; between bars the scene already shows the next one's angle */}
      <LimboStage
        angle={take ? take.clip.angle : shown.angle}
        level={shown.level}
        side={take ? take.clip.side : live && kind === "tilt" ? bar.side : 0}
        sway={live && moving ? { bar, startAt: v.startAt, clock: now } : undefined}
        people={crew}
        shot={shot}
        word={take ? takeWord(take, name(take.clip.who), zh) : word}
        near={take ? takeLight(take).near : 0}
        flood={take ? takeLight(take).flood : 0}
        floodTone={take ? takeLight(take).tone : "gel"}
        names={!ended}
        celebrate={!!winner && !take}
        fire
        loud={sound ? 1 : 0}
        cut={replay.cut}
        wipe={replay.wipe}
        free={free}
      />
      <div className="tvlb-free" ref={free} />
      <div className="tvlb-foot">
        {blind && live && open && (
          <p className="tvlb-locked">
            {v.locked.map((id) => (
              <SeatFace key={id} seat={seat(id)} size={48} />
            ))}
            <span className="tabular">{tx(`${v.locked.length}/${v.alive.length} 锁定了`, `${v.locked.length} of ${v.alive.length} locked`)}</span>
          </p>
        )}
        {blind && afterBar && (
          <ol className="tvlb-locks">
            <li className="is-target">
              {tx("目标", "Target")} <b className="tabular">{v.angle}°</b>
            </li>
            {[...onStage]
              .sort((a, b) => blindError(v.locks[a], v.angle) - blindError(v.locks[b], v.angle))
              .map((id) => (
                <li key={id} className={lost.includes(id) ? "is-out" : ""}>
                  <SeatFace seat={seat(id)} size={44} />
                  <b className="tabular">{v.locks[id] !== undefined ? `${v.locks[id]}°` : tx("没锁定", "No lock")}</b>
                </li>
              ))}
          </ol>
        )}
        {line && (
          <p className="tvlb-line" key={line}>
            {line}
          </p>
        )}
      </div>
    </TvShow>
  );
}
