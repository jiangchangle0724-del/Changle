import { Crown, Play, Smartphone } from "lucide-react";
import { useEffect, useRef } from "react";
import { GAME_BY_ID } from "../../games/registry";
import { holdBackground } from "../../lib/music";
import { haptic, sfx } from "../../lib/sfx";
import { NetFrame } from "../../online/NetFrame";
import { SeatFace } from "../../online/People";
import { useCue, useReached, useRoom } from "../../online/RoomContext";
import { HostButton, HostRow, Waiting } from "../../online/games/common";
import { useWatching } from "../../online/players";
import type { LimboKind, LimboView } from "../../shared/protocol";
import { usePenaltyText, useStore } from "../../store";
import { useSecondsLeft } from "../common";
import { enableSensors, perfAt, useSensorStatus, useWakeLock } from "../sensors";
import { LIMBO_MODES, atFloor, blindError, classicBar } from "../../shared/engine/games/limbo";
import { QUIET, coaching, useCoach } from "./coach";
import { cheerFor, groanFor, groanForFall, preloadHype } from "./hype";
import { barDrops, crowdFor, riser, useLimboMusic } from "./music";
import { usePortrait } from "./portrait";
import {
  BlindMeter,
  FollowMeter,
  HOLD_MS,
  LeanGauge,
  ModePicker,
  StandingNote,
  SteadyMeter,
  TiltMeter,
  barHow,
  barTag,
  blindLine,
  bodyRules,
  fallStep,
  heardShort,
  modeName,
  useBlindLock,
  useFollow,
  useLean,
  useLinger,
  usePose,
  useStanding,
  variantSteps,
} from "./parts";
import { LimboStage, seatColor, type StageFigure } from "./Stage";
import "../../styles/party.css";
import { Lineup } from "../../components/Figure";

export function NetLimbo({ v, onLeave }: { v: LimboView; onLeave: () => void }) {
  // the dance floor has its own music: the lounge music waits
  useEffect(() => holdBackground(), []);
  const { room, me, isHost, g, nameOf, now } = useRoom();
  const { lang } = useStore();
  const custom = usePenaltyText().isCustom;
  const zh = lang === "zh";
  const seats = room?.seats ?? [];
  const seat = (id: string) => seats.find((s) => s.id === id);
  const sensors = useSensorStatus();
  // a seat that just watches (a host who watches keeps this screen for the host's buttons) has nothing to lean with
  const watching = useWatching();
  const blind = v.mode === "blind";
  // (a rooms server from before the variants sends no bar: a classic one)
  const bar = v.bar ?? classicBar();
  const kind: LimboKind = blind ? "classic" : bar.kind;
  const moving = kind === "moving";
  const alive = v.alive.includes(me);
  const passed = v.passed.includes(me);
  const failed = v.failed.includes(me);
  // who leaned much too far and went over backwards (a rooms server from before that sends none)
  const fell = v.fell ?? [];
  const iFell = fell.includes(me);
  const locked = v.locked.includes(me);
  const open = useReached(v.phase === "go" ? v.startAt : null);
  // the game's last bar ends it at once: the stage stays up a moment first (LINGER_MS), and after a
  // bar it still shows everyone who played it, the ones out on the floor where they went down, not
  // shrinking away (they leave when the next bar starts)
  const lingering = useLinger(v.phase);
  const afterBar = v.phase === "result" || lingering;
  const inRound = useRef<string[]>([]);
  useEffect(() => {
    if (v.phase === "go") inRound.current = v.alive;
  }, [v.phase, v.alive]);
  // a moving bar stops before the round ends: then whoever kept up says so
  const moveEnd = v.startAt + bar.moveMs;
  const stopped = useReached(v.phase === "go" && moving ? moveEnd : null);
  const countdown = useSecondsLeft(v.phase === "go" && !open ? v.startAt : null, now);
  const timeLeft = useSecondsLeft(v.phase === "go" && open ? (moving && !stopped ? moveEnd : v.endsAt) : null, now);
  useWakeLock(v.phase === "go");
  usePortrait();

  useEffect(() => {
    if (!watching && sensors === "on" && !v.sensors.includes(me)) g("sensor", { on: true });
  }, [watching, sensors, v.sensors, me, g]);

  // the calypso keeps playing level after level, a gear up each bar, on the same grid on every phone
  const playing = v.musicAt > 0 && (v.phase === "go" || v.phase === "result");
  const grid = useLimboMusic(playing, v.level, () => perfAt(v.musicAt, now()));
  // the bar coming down a notch (the level moves on as the result settles)
  const lastLevel = useRef(v.level);
  useEffect(() => {
    if (v.level > lastLevel.current && (v.phase === "result" || v.phase === "go")) barDrops();
    lastLevel.current = v.level;
  }, [v.level, v.phase]);

  // count in
  const lastCount = useRef(0);
  useEffect(() => {
    if (v.phase === "go" && !open && countdown > 0 && countdown !== lastCount.current) {
      lastCount.current = countdown;
      sfx.countdown(countdown);
    }
  }, [countdown, open, v.phase]);
  useCue(v.phase === "go" && !open, () => riser(3.2, v.level));
  useCue(v.phase === "go" && open, () => {
    sfx.gong("small", 0.7);
    haptic(20);
  });
  // the bar being played: once everyone is through, the view is already at the next bar's angle
  const played = useRef(v.angle);
  if (v.phase === "go") played.current = v.angle;
  useCue(passed, () => {
    sfx.correct();
    crowdFor(v.level);
    haptic([12, 30, 12]);
    // the announcer, after the chime
    const angle = played.current;
    window.setTimeout(() => cheerFor(angle), 320);
  });
  useCue(failed, () => {
    sfx.sadTrombone(0.7);
    haptic(iFell ? [90, 50, 60, 40, 60] : [60, 40, 60]);
    window.setTimeout(() => (iFell ? groanForFall() : groanFor()), 700);
  });
  // the announcer's lines load once the music is on (the first shout shouldn't be late)
  useEffect(() => {
    if (playing) preloadHype();
  }, [playing]);

  // this phone measures its own player, whichever kind of bar it is
  const trying = !blind && v.phase === "go" && open && alive && !passed && !failed && sensors === "on";
  const pass = (deg: number) => g("pass", { deg });
  // the count-in is when they stand straight with the phone in place: what it reads then is where their lean starts from
  const stood = useStanding(v.phase === "go" && !open && alive && !watching && sensors === "on", me);
  const forget = stood.forget;
  useEffect(() => {
    if (v.phase === "ready") forget();
  }, [v.phase, forget]);
  // much too far past the bar: over backwards, and out (this phone says so, as it says a pass)
  const body = { standing: stood.standing, onFall: (deg: number) => g("fail", { deg, fell: true }) };
  const classic = useLean(trying && kind === "classic", v.angle, pass, body);
  const pose = usePose(trying && (kind === "steady" || kind === "tilt"), { target: v.angle, side: kind === "tilt" ? bar.side : 0, holdMs: kind === "steady" ? bar.hold : HOLD_MS, still: kind === "steady" }, pass, body);
  const follow = useFollow(trying && moving, v.angle, bar, v.startAt, now, (kept, deg, gap) => g(kept ? "pass" : "fail", kept ? { deg, gap } : { deg }), stood.standing);
  const best = kind === "classic" ? classic.best : moving ? follow.best : pose.best;
  // the phone is on their chest: it says what the gauge shows
  useCoach(
    trying,
    !trying
      ? QUIET
      : kind === "classic"
        ? coaching("classic", { lean: classic.lean, target: v.angle, hold: classic.hold, over: classic.over, danger: classic.danger })
        : moving
          ? coaching("moving", { lean: follow.lean, target: follow.at, lost: follow.lost })
          : coaching(kind, { lean: pose.lean, target: v.angle, hold: pose.hold, side: pose.side, want: kind === "tilt" ? bar.side : 0, wobbleAt: pose.wobbleAt, over: pose.over, sideOver: pose.sideOver, danger: pose.danger }),
    grid,
    zh ? "zh" : "en",
  );
  const lastSent = useRef(0);

  // blind lean: the phone locks the angle once you hold still, and never shows it before the round ends
  const leaningBlind = blind && v.phase === "go" && open && alive && !locked && sensors === "on";
  const blindLock = useBlindLock(
    leaningBlind,
    (deg) => {
      g("lock", { deg });
      haptic([12, 30, 12]);
      sfx.correct();
    },
    stood.standing,
  );
  // time nearly up and still not steady: lock where you are rather than not at all
  useEffect(() => {
    if (leaningBlind && timeLeft <= 1) blindLock.lockNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaningBlind, timeLeft]);
  const players = v.alive.filter((id) => v.sensors.includes(id)).length;
  // the phone is the judge: whoever hasn't turned motion sensing on when the host starts watches this game
  const missing = v.alive.filter((id) => !v.sensors.includes(id));
  const who = (id: string) => (id === me ? (zh ? "你" : "you") : nameOf(id));
  // share how far you're getting, now and then
  useEffect(() => {
    if (!trying) return;
    const t = performance.now();
    if (best >= (v.best[me] ?? 0) + 4 && t - lastSent.current > 700) {
      lastSent.current = t;
      g("best", { deg: Math.round(best) });
    }
  }, [best, trying, v.best, me, g]);
  // and where you are right now, for the TV and the others' stages (blind lean keeps it to itself)
  const liveLean = kind === "classic" ? classic.lean : moving ? follow.lean : pose.lean;
  const leanSent = useRef({ at: 0, deg: -1 });
  useEffect(() => {
    if (!trying || blind) return;
    const t = performance.now();
    const deg = Math.round(liveLean);
    const l = leanSent.current;
    if (Math.abs(deg - l.deg) >= 2 && t - l.at > 350) {
      leanSent.current = { at: t, deg };
      g("lean", { deg });
    }
  }, [liveLean, trying, blind, g]);

  const drink = custom ? (zh ? "受罚" : "penalty") : zh ? "喝一口" : "drink";
  const rules = (
    <>
      <p>
        {zh
          ? `林波舞，手机当裁判。把手机竖着贴在胸前，屏幕朝外，背面贴着胸口，音乐响起后往后仰，仰到横杆的角度并坚持一秒多就算过。每一杆都更低（要仰得更多），没过的出局${drink}，最后剩下的人赢。横杆最低到 90°（手机平躺；稳住和歪着过到 82°），到了底谁都过的话，最慢到位的出局；跟着动的杆则是跟得最松的出局。手机就是裁判：开始前每部手机都要允许动作感应，测不了角度的手机这局当观众。`
          : `Limbo, with the phone as judge. Hold it upright against your chest, screen facing out and its back against you. When the music plays, lean back to the bar's angle and hold it for a second or so. Every bar is lower (lean further). Miss and you're out (${drink}). The bar stops at 90° (the phone flat; 82° in hold steady and tilt through); once it's there and everyone gets under, the slowest is out; on a moving bar, whoever followed it loosest is out. Last one standing wins. The phone is the judge: every phone has to allow motion sensing before the game starts, and a phone that can't measure watches that game.`}
      </p>
      <p>
        {zh
          ? "手机在胸前看不见屏幕，靠听：两个音往下掉是再往后仰，往上走是回来一点，嗒嗒声是到位了（跟着动的杆：跟住了），连着三下短响是再往旁边歪，撑住的时候嗡声往上升，升到头就过，低低一响是晃了。你离横杆远的时候音乐也会变小。盲仰什么都不提示。"
          : "The phone is on your chest, so you play by ear: two notes falling mean lean back more, rising means come up a bit, a tick means you're there (with a moving bar: with it), three quick clicks mean tilt further, and while you hold, a hum climbs until you're through; a low buzz means you moved. The music drops while you're off the bar. Blind lean says nothing."}
      </p>
      <p>{bodyRules(zh)}</p>
      <p>
        {zh
          ? "主人开始前还可以选别的玩法。稳住：仰到位以后要一动不动撑住，一晃就重来，每杆要撑的时间更长。跟着动的杆：横杆上下浮动，要跟着它仰下去又回来，跟丢超过 3 秒就出局，每部手机上的横杆都在同一个位置。歪着过：除了往后仰，还要往左或往右歪到指定角度，每杆方向随机。派对：每杆随机一种。"
          : "The host can pick another way to play before the game. Hold steady: reach the bar, then hold dead still. Any wobble starts the hold again, and each bar is a longer hold. Moving bar: the bar floats up and down, in the same place on every phone; follow it down and back up, and lose it for over three seconds and you're out. Tilt through: lean back and also tilt left or right to the angle shown; the side is random each bar. Party: each bar is one of these or classic, at random."}
      </p>
      <p>
        {zh
          ? `盲仰：每轮给一个目标角度，但看不到自己仰了多少。凭感觉仰到那个角度，停住不动一秒半，手机就锁定。离目标最远的出局${drink}，最后剩下的人赢。要用动作感应，测不了的手机这局当观众。`
          : `Blind lean: each round gives a target angle, but you can't see your own. Lean back to what feels like it and hold still for a second and a half; the phone locks it. Furthest from the target is out (${drink}). Last one standing wins. It needs motion sensing: phones that can't measure watch that game.`}
      </p>
    </>
  );

  // under the bar and out all the same: at the floor, the slowest of a bar everyone got under
  const slowest = (id: string) => !blind && v.passed.includes(id) && v.out.includes(id);
  const status = (id: string) =>
    blind
      ? v.phase === "result" || v.phase === "end"
        ? v.out.includes(id) ? "out" : "pass"
        : v.alive.includes(id) ? (v.locked.includes(id) ? "locked" : "try") : "out"
      : v.passed.includes(id) ? (slowest(id) ? "out" : "pass") : v.failed.includes(id) ? "fail" : v.alive.includes(id) ? "try" : "out";
  // blind result: closest first
  const order = (ids: string[]) => (blind && v.phase !== "go" ? [...ids].sort((a, b) => blindError(v.locks[a], v.angle) - blindError(v.locks[b], v.angle)) : ids);
  const tag = blind ? "" : barTag(bar, zh, v.mode === "party");
  const passWord = moving ? (zh ? "跟住了" : "Kept up") : zh ? "过了" : "Under";
  const failWord = moving ? (zh ? "跟丢了" : "Lost it") : zh ? "没过" : "Missed";
  const fellWord = zh ? "摔了" : "Fell";
  const showBar = v.phase === "go" || afterBar;
  const onStage = (afterBar && inRound.current.length ? inRound.current : v.alive).filter((id) => seat(id));
  // between bars the scene already shows the next bar's angle, and its variant isn't drawn yet:
  // the slant, the sway and the variant's name are for the bar being played
  const live = v.phase === "go";
  // the players on the stage: everyone still in (after a bar, everyone who played it, where they
  // stood), this phone's own player leaning as it reads them, the others as their phones last said
  // (blind lean shows the target, never anyone's own angle)
  const figures: StageFigure[] = onStage.map((id) => {
    const st = status(id);
    const mine = id === me && trying;
    return {
      id,
      color: seatColor(seat(id)!),
      name: id === me ? (zh ? "你" : "You") : nameOf(id),
      pose: st === "pass" ? "pass" : st === "fail" || st === "out" ? (fell.includes(id) ? "fall" : "fail") : v.phase === "go" && open ? "lean" : "idle",
      lean: mine ? liveLean : !blind && v.phase === "go" && open ? v.leans?.[id] : undefined,
      side: mine && kind === "tilt" ? pose.side : undefined,
    };
  });

  return (
    <NetFrame title={GAME_BY_ID.limbo.name} rules={rules} onLeave={onLeave}>
      <div className="lb">
        {(v.phase !== "end" || lingering) && (
          <LimboStage
            angle={v.angle}
            level={v.level}
            side={live && kind === "tilt" ? bar.side : 0}
            sway={live && moving ? { bar, startAt: v.startAt, clock: now } : undefined}
            figures={figures}
            drawn={
              showBar && (
                <Lineup
                  lean={v.angle}
                  items={onStage.map((id) => {
                    const st = status(id);
                    return { seat: seat(id)!, pose: st === "pass" ? "pass" : st === "fail" || st === "out" ? "fail" : v.phase === "go" && open ? "lean" : "idle" };
                  })}
                />
              )
            }
          />
        )}
        {(v.phase !== "end" || lingering) && (v.phase !== "ready" || !blind) && (
          <p className="lb-level">
            {(!blind || afterBar) && <strong className="tabular">{v.angle}°</strong>}
            {blind ? (zh ? ` 盲仰第 ${v.level + 1} 轮` : ` Blind round ${v.level + 1}`) : zh ? ` 第 ${v.level + 1} 杆` : ` Bar ${v.level + 1}`}
            {tag && live && <span className="lb-tag">{tag}</span>}
          </p>
        )}

        {v.phase === "ready" && (
          <>
            {isHost ? (
              <ModePicker modes={LIMBO_MODES} value={v.mode} onPick={(m) => g("mode", { mode: m })} />
            ) : (
              <p className="hint" style={{ textAlign: "center" }}>{zh ? `这局玩：${modeName(v.mode, zh)}` : `This game: ${modeName(v.mode, zh)}`}</p>
            )}
            {v.mode === "blind" ? (
              <ol className="lb-steps">
                <li>{zh ? "手机竖着贴在胸前，屏幕朝外，背面贴着胸口" : "Phone upright against your chest, screen facing out, its back against you"}</li>
                <li>{zh ? "每轮给一个目标角度，看不到自己仰了多少" : "Each round gives a target angle; you can't see your own"}</li>
                <li>{zh ? "凭感觉仰到位，停住不动一秒半就锁定" : "Lean to what feels right and hold still for a second and a half"}</li>
                <li>{zh ? `离目标最远的出局${custom ? "受罚" : "喝一口"}` : `Furthest from the target is out and ${custom ? "takes the penalty" : "drinks"}`}</li>
              </ol>
            ) : v.mode === "classic" ? (
              <ol className="lb-steps">
                <li>{zh ? "手机竖着贴在胸前，屏幕朝外，背面贴着胸口" : "Phone upright against your chest, screen facing out, its back against you"}</li>
                <li>{zh ? "音乐一响，往后仰到要求的角度" : "When the music starts, lean back to the angle"}</li>
                <li>{zh ? "坚持一秒多就算过，杆子会越来越低" : "Hold it for a second to pass. The bar keeps dropping."}</li>
                <li>{fallStep(zh)}</li>
                <li>{heardShort(zh)}</li>
              </ol>
            ) : (
              <ol className="lb-steps">
                <li>{zh ? "手机竖着贴在胸前，屏幕朝外，背面贴着胸口" : "Phone upright against your chest, screen facing out, its back against you"}</li>
                {variantSteps(v.mode, zh).map((s) => (
                  <li key={s}>{s}</li>
                ))}
                {/* (a moving bar has no fall line: straying from it either way already loses it) */}
                {v.mode !== "moving" && <li>{fallStep(zh)}</li>}
                <li>{heardShort(zh)}</li>
              </ol>
            )}
            {watching ? null : sensors === "on" ? (
              <p className="fz-sensor-on">
                <Smartphone size={15} />
                {zh ? "动作感应开着" : "Motion sensing on"}
              </p>
            ) : sensors === "none" || sensors === "denied" ? (
              <p className="hint" role="alert" style={{ textAlign: "center" }}>
                {sensors === "denied"
                  ? zh ? "要先允许动作感应才能玩。刷新页面再允许一次，不然这局你当观众。" : "Motion sensing has to be allowed to play. Reload and allow it, or you watch this game."
                  : zh ? "这部手机测不了角度，这局你当观众。" : "This phone can't measure angles, so you watch this game."}
              </p>
            ) : (
              <button type="button" className="btn btn-primary btn-block" disabled={sensors === "asking"} onClick={() => void enableSensors()}>
                <Smartphone size={17} />
                {zh ? "开启动作感应（必须）" : "Turn on motion sensing (required)"}
              </button>
            )}
            {isHost && (missing.length > 0 || players < 2) && (
              <p className="hint" style={{ textAlign: "center" }}>
                {players < 2
                  ? zh ? "手机是裁判：要至少两部开了动作感应的手机才能开始" : "The phone is the judge: it takes at least two phones with motion sensing on to start"
                  : zh
                    ? `${missing.map(who).join("、")}还没开动作感应，现在开始的话这局当观众`
                    : `${missing.map(who).join(", ")} ${missing.length > 1 ? "haven't" : "hasn't"} turned on motion sensing yet: start now and they watch this game`}
              </p>
            )}
            {isHost ? (
              <button type="button" className="btn btn-primary btn-lg btn-block" disabled={players < 2} onClick={() => g("go")}>
                <Play size={18} />
                {zh ? "开始" : "Start"}
              </button>
            ) : (
              <Waiting>{zh ? "等主人开始" : "Waiting for the host"}</Waiting>
            )}
          </>
        )}

        {v.phase === "go" && !open && (
          <>
            <p className="lb-count tabular">{countdown}</p>
            {/* (the phone reads them standing now: measure.ts `standingWatch`) */}
            {alive && !watching && sensors === "on" && <p className="hint" style={{ textAlign: "center" }}>{zh ? "手机贴好胸口，站直" : "Phone on your chest, stand straight"}</p>}
            {/* what this bar asks, while there's a moment to read it */}
            {!blind && alive && kind !== "classic" && <p className="hint" style={{ textAlign: "center" }}>{barHow(bar, v.angle, zh, sensors === "on")}</p>}
          </>
        )}

        {v.phase === "go" && open && alive && (
          <>
            {blind ? (
              <BlindMeter target={v.angle} steady={blindLock.steady} locked={locked} />
            ) : passed ? (
              <p className="lb-verdict is-pass">{passWord}</p>
            ) : failed ? (
              <p className="lb-verdict is-fail">{iFell ? (zh ? "仰过头，摔了" : "Fell over backwards") : failWord}</p>
            ) : sensors === "on" ? (
              kind === "steady" ? (
                <SteadyMeter target={v.angle} holdMs={bar.hold} pose={pose} />
              ) : kind === "tilt" ? (
                <TiltMeter target={v.angle} side={bar.side} pose={pose} />
              ) : moving ? (
                <FollowMeter follow={follow} />
              ) : (
                <LeanGauge lean={classic.lean} target={v.angle} hold={classic.hold} over={classic.over} fall={classic.fall} danger={classic.danger} />
              )
            ) : (
              // the phone is the judge; after a reload its sensor needs turning on again, from a tap
              <>
                <p className="hint" role="alert" style={{ textAlign: "center" }}>
                  {sensors === "none" || sensors === "denied" ? (zh ? "这部手机测不了角度，这一杆算没过。" : "This phone can't measure angles, so this bar counts as missed.") : zh ? "动作感应没开，手机测不到你仰了多少。" : "Motion sensing is off, so the phone can't see your lean."}
                </p>
                {sensors !== "none" && sensors !== "denied" && (
                  <button type="button" className="btn btn-primary btn-lg btn-block" disabled={sensors === "asking"} onClick={() => void enableSensors()}>
                    <Smartphone size={18} />
                    {zh ? "开启动作感应" : "Turn on motion sensing"}
                  </button>
                )}
              </>
            )}
            <p className="hint lb-time tabular">{moving && stopped ? (zh ? "横杆停了" : "The bar stopped") : zh ? `还剩 ${timeLeft} 秒` : `${timeLeft}s left`}</p>
            {!passed && !failed && <StandingNote standing={stood.standing} />}
          </>
        )}
        {v.phase === "go" && open && !alive && (
          <Waiting>{v.out.includes(me) ? (zh ? "你出局了，看大家仰" : "You're out. Watch the others lean.") : zh ? "这局你当观众，看大家仰" : "You're watching this game. See how they lean."}</Waiting>
        )}

        {(v.phase === "go" || afterBar) && (
          <ul className="lb-people">
            {order([...v.alive, ...v.out.filter((id) => !v.alive.includes(id))]).map((id) => {
              const st = status(id);
              const shown = blind && afterBar && (v.alive.includes(id) || v.locks[id] !== undefined);
              return (
                <li key={id} className={`lb-person is-${st}`}>
                  <SeatFace seat={seat(id)} size={36} />
                  <span className="lb-person-name">{id === me ? (zh ? "你" : "You") : nameOf(id)}</span>
                  <span className="lb-person-best tabular">{blind ? (shown ? blindLine(zh, v.locks[id], v.angle) : "") : v.best[id] ? `${v.best[id]}°` : ""}</span>
                  <span className="lb-person-state">
                    {blind
                      ? st === "locked" ? (zh ? "锁定了" : "Locked") : st === "out" ? (zh ? "出局" : "Out") : st === "pass" ? (zh ? "留下" : "Stays") : zh ? "在仰" : "Leaning"
                      : st === "pass" ? passWord : st === "fail" ? (fell.includes(id) ? fellWord : failWord) : st === "out" ? (slowest(id) ? (moving ? (zh ? "跟得最松，出局" : "Loosest, out") : zh ? "最慢，出局" : "Slowest, out") : zh ? "出局" : "Out") : moving ? (zh ? "在跟" : "Following") : zh ? "在仰" : "Leaning"}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        {v.phase === "result" && (
          <p className="hint" style={{ textAlign: "center" }}>
            {blind
              ? zh ? "下一轮换个角度……" : "A new angle next round…"
              : // everyone still in missed it and nobody leaned at all: the same bar again
                v.alive.length > 0 && v.alive.every((id) => v.failed.includes(id))
                ? zh ? "谁都没过，这一杆再来……" : "Nobody made it. Same bar again…"
                : atFloor(v.level, v.mode)
                  ? // (the note is about the next bar: in party mode that may be either kind)
                    v.mode === "party"
                    ? zh ? "杆子到底了：都过的话，最慢的或跟得最松的出局……" : "The bar's on the floor: if everyone gets under, the slowest (or loosest) is out…"
                    : moving
                    ? zh ? "杆子到底了：都跟住的话，跟得最松的出局……" : "The bar's on the floor: if everyone keeps up, the loosest follower is out…"
                    : zh ? "杆子到底了：都过的话，最慢到位的出局……" : "The bar's on the floor: if everyone gets under, the slowest is out…"
                  : zh ? "杆子要降了……" : "Lowering the bar…"}
          </p>
        )}

        {v.phase === "end" && !lingering && (
          <div className="fz-result">
            <p className="fz-result-title">{blind ? (zh ? "最有手感的人" : "The best feel for angles") : zh ? "林波之王" : "Limbo champion"}</p>
            {v.winner && (
              <span className="fz-face is-winner">
                <SeatFace seat={seat(v.winner)} size={96} />
                <Crown size={22} className="fz-crown" />
                <strong>{v.winner === me ? (zh ? "你" : "You") : nameOf(v.winner)}</strong>
              </span>
            )}
            {!blind && v.winner && v.best[v.winner] ? <p className="hint">{zh ? `最深仰到 ${v.best[v.winner]}°` : `Leaned back ${v.best[v.winner]}°`}</p> : null}
            {blind && v.winner && v.locks[v.winner] !== undefined ? <p className="hint">{zh ? `最后一轮目标 ${v.angle}°，仰了 ${blindLine(zh, v.locks[v.winner], v.angle)}` : `Last target ${v.angle}°: ${blindLine(zh, v.locks[v.winner], v.angle)}`}</p> : null}
            {isHost && (
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => g("again")}>
                {zh ? "再来一局" : "Play again"}
              </button>
            )}
          </div>
        )}

        {v.phase === "result" && isHost && (
          <HostRow>
            <HostButton onClick={() => g("go")}>{blind ? (zh ? "马上下一轮" : "Next round now") : zh ? "马上下一杆" : "Next bar now"}</HostButton>
          </HostRow>
        )}
      </div>
    </NetFrame>
  );
}
