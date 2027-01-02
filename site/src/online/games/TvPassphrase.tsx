import { Hourglass } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo } from "react";
import { holdBackground } from "../../lib/music";
import { Agents } from "../../party/passphrase/Agents";
import { Board, Killer, useArt } from "../../party/passphrase/Board";
import { isEve, newYear, useDue, useGlass, useSlow } from "../../party/passphrase/eve";
import { Clue, Clues, Medals, Op, Score } from "../../party/passphrase/Parts";
import { Night } from "../../party/passphrase/Scene";
import { glassOn, radioSays, teamName, troubleSays, whySays, wonSays } from "../../party/passphrase/say";
import { sceneOf, useSeen, useShow } from "../../party/passphrase/useShow";
import { art } from "../../party/passphrase/who";
import { seated } from "../../party/stand/LobbyFoot";
import { Someone } from "../../party/stand/Stand";
import { CALL_MS, GLASS_MS, other, PICK_MS, TEAMS, type Team } from "../../shared/passphrase/rules";
import type { PassphraseView } from "../../shared/protocol";
import { RoundTag, TvClock, TvShow, useConfetti, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { SeatFace } from "../People";
import { useRoom } from "../RoomContext";

// the night the year turns only
const Fireworks = lazy(() => import("../../party/passphrase/Fireworks").catch(() => ({ default: () => null })));

/**
 * 接头暗号 on the big screen: the building with its twenty-five windows on the left, and on the right the night, the clue and,
 * down in the street, the two teams' vans. Who is behind a window isn't on here before it is opened, and couldn't be: the
 * rooms server doesn't send it (engine/games/passphrase.ts, `key`).
 */
export default function TvPassphrase({ v: now, sound }: TvViewProps<PassphraseView>) {
  const { zh } = useLang();
  // (a window is seen before anything says whose it was)
  const { v, looking } = useSeen(now);
  const live = v.phase !== "setup" && v.phase !== "end";
  const n = v.turns.length + (v.phase === "call" ? 1 : 0);
  return (
    <TvShow
      game="passphrase"
      className="psp-tv"
      phase={v.phase}
      set={
        <>
          <Night night={v.night} house={v.phase !== "setup"} />
          {v.phase !== "setup" && <img key={v.night ? "motel" : "town"} className="psp-wall" src={art(v.night ? "wall-motel" : "wall")} alt="" width={1060} height={900} />}
          {v.phase !== "setup" && isEve() && <span className="psp-year" aria-hidden="true">{newYear()}</span>}
        </>
      }
      round={live ? <RoundTag>{zh ? `第 ${n} 轮` : `Round ${n}`}</RoundTag> : null}
      clock={live && v.endsAt ? <TvClock key={v.endsAt} endsAt={v.endsAt} total={v.turned ? GLASS_MS : v.phase === "call" ? CALL_MS : PICK_MS} sound={sound} /> : null}
    >
      <Desk v={v} looking={looking} sound={sound} />
    </TvShow>
  );
}

function Desk({ v, looking, sound }: { v: PassphraseView; looking: boolean; sound: boolean }) {
  const { zh } = useLang();
  const { seats, players, name } = useSeats();
  const burst = useConfetti();
  useArt(v.night);
  // (the building has a band of its own)
  useEffect(() => (sound ? holdBackground() : undefined), [sound]);
  // (somebody takes their time: headquarters has something to say about it)
  const slow = useSlow(v.phase === "pick" ? "pick" : "call", !looking && (v.phase === "call" || v.phase === "pick") ? `${v.words[0]}${v.phase}${v.turns.length}.${v.last?.at ?? 0}` : null);
  // (or about the sand-glass: that somebody has turned it over, and that it has nearly run out)
  const { now: clock } = useRoom();
  const glass = useGlass(v.endsAt, !!v.turned, clock);
  const hq = glass ?? (v.turned ? null : slow);
  const show = useShow(useMemo(() => sceneOf(v), [v]), { sounds: sound, lead: sound, zh, slow: hq });
  // (whoever has to wait may turn it over by now: nobody looks at their phone while they wait, so it says so here)
  const due = useDue(v.glassAt, clock) && !looking;
  const over = v.phase === "end";
  useEffect(() => {
    if (!over || (v.coop && v.winner !== "red")) return;
    const t = window.setTimeout(() => {
      burst({ x: 0.12, y: 0.7, angle: -62, spread: 50, count: 140, power: 30 });
      burst({ x: 0.88, y: 0.7, angle: -118, spread: 50, count: 140, power: 30 });
    }, 300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  /* three in a row and more: paper in the team's colour too */
  const streak = show.streak;
  useEffect(() => {
    if (!streak || streak.n < 3) return;
    // (from either end of the words, not over them)
    for (const side of [-1, 1]) burst({ x: 0.33 + side * 0.17, y: streak.i < 10 ? 0.9 : 0.16, angle: -90 + side * 42, spread: 70, count: 20 + 12 * Math.min(streak.n, 5), power: 24 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streak?.key]);
  const eve = isEve() && (
    <Suspense fallback={null}>
      <Fireworks key={v.phase === "setup" ? "lobby" : "street"} busy={v.phase === "pick"} home={show.home} won={over && !(v.coop && v.winner !== "red") ? v.winner : null} sound={sound} />
    </Suspense>
  );

  if (v.phase === "setup")
    return (
      <>
        {eve}
        <div className="psp-tv-lobby">
          <h2>{v.coop ? (zh ? "人少就合作" : "All on one team") : zh ? "分红蓝两队，每队一个队长" : "Red and blue, a captain each"}</h2>
          <div className="psp-tv-stands" data-three={!!v.shared || undefined}>
            {([...(v.coop ? (["red"] as const) : TEAMS), ...(v.shared ? [null] : [])] as (Team | null)[]).map((team) => (
              <Agents key={team ?? "both"} team={team} people={seated(players, players.filter((p) => (team ? v.teams[p.id] === team && p.id !== v.shared : p.id === v.shared)).map((p) => p.id))} captain={team && v.callers[team]} zh={zh} />
            ))}
          </div>
          <p>{zh ? "只有队长的手机看得到底牌。主人在手机上点「开始行动」" : "Only the captains' phones show the key. The host starts it from their phone"}</p>
        </div>
      </>
    );

  /** the team's captain in the box of its score: their name, and themselves behind dark glasses */
  const cap = (team: Team) =>
    seated(players, v.callers[team] ? [v.callers[team]] : []).map((p) => (
      <span key={p.id} className="psp-cap">
        {p.name}
        <span>
          <Someone who={p} wear={`cap-${team}`} mood={over ? (v.winner === team ? "cheer" : "dizzy") : "idle"} />
        </span>
      </span>
    ));
  /** what headquarters says, under what is going on */
  const radio =
    v.turned && hq !== "glass-ten" ? (
      <p key="glass" className="psp-hq">
        <Hourglass aria-hidden="true" /> {glassOn(name(v.turned), zh, !!hq)}
      </p>
    ) : hq ? (
      <p key={hq} className="psp-hq">
        {radioSays(hq, zh)}
      </p>
    ) : null;
  const hurry = due && (
    <p className="psp-hurry">
      <Hourglass aria-hidden="true" /> {zh ? "等急了？在手机上翻沙漏" : "Taking too long? Turn the sand\u2060-\u2060glass on your phone"}
    </p>
  );
  const turn = v.turns[v.turns.length - 1];
  const here = players.filter((p) => (v.teams[p.id] === v.team || p.id === v.shared) && p.id !== v.callers[v.team]);
  return (
    <>
      {eve}
      <div className="psp-tv-table">
        <Board
          own
          words={v.words}
          shown={v.shown}
          up={v.up}
          zh={zh}
          night={v.night}
          turns={v.turns}
          show={show}
          first={v.first}
          flipping={v.flipping?.i}
          over={over}
          on={(i) => {
            const who = v.phase === "pick" ? here.filter((p) => v.votes[p.id] === i) : [];
            return who.length ? (
              <span className="psp-who-on">
                {who.slice(0, 4).map((p) => (
                  <SeatFace key={p.id} seat={p} size={44} />
                ))}
                {who.length > 4 && <b className="tabular">+{who.length - 4}</b>}
              </span>
            ) : null;
          }}
        />
        <aside className="psp-talk" data-over={over || undefined} data-team={over ? (v.winner!) : v.team}>
          {over ? (
            <>
              <Op words={v.words} night={v.night} zh={zh} />
              <h2>{wonSays(v, zh)}</h2>
              <p>{whySays(v, zh, v.waiting.blue)}</p>
              <Medals
                medals={v.medals}
                zh={zh}
                face={(id) => {
                  const p = seats.find((s) => s.id === id);
                  return p ? (
                    <>
                      <SeatFace seat={p} size={40} />
                      {p.name}
                    </>
                  ) : null;
                }}
              />
              <Clues turns={v.turns} words={v.words} owners={v.shown} zh={zh} />
            </>
          ) : v.phase === "call" ? (
            <>
              <h2>{zh ? `${name(v.callers[v.team])} 在想暗号` : `${name(v.callers[v.team])} is thinking of a clue`}</h2>
              {radio}
              {hurry}
            </>
          ) : v.phase === "cover" ? (
            <>
              <h2>{zh ? `${name(v.callers[v.team])} 在替对方\u200b放走一个特工` : `${name(v.callers[v.team])} is letting an enemy agent go`}</h2>
              {radio}
              {hurry}
            </>
          ) : v.phase === "rule" ? (
            <>
              <Clue turn={turn} zh={zh} />
              <p>{zh ? `这个暗号行不行？${name(v.callers[other(v.team)])} 说了算${turn.doubt ? `。${troubleSays(turn.doubt, true)}` : ""}` : `Is that allowed? ${name(v.callers[other(v.team)])} decides${turn.doubt ? `. ${troubleSays(turn.doubt, false)}` : ""}`}</p>
              {radio}
              {hurry}
            </>
          ) : (
            <>
              <Clue turn={turn} left={looking ? undefined : v.left} zh={zh} />
              {/* (each team is told once; then the room is for what was said before) */}
              {radio ?? (v.turns.length <= 2 && !looking && !due && <p>{zh ? `${teamName(v.team, true)}商量好，在手机上点同一扇窗` : `${teamName(v.team, false)}: agree, then tap the same window on your phones`}</p>)}
              {hurry}
            </>
          )}
          {/* (somebody always asks what the one before was) */}
          {!over && <Clues brief turns={v.phase === "pick" || v.phase === "rule" ? v.turns.slice(0, -1) : v.turns} words={v.words} owners={v.shown} zh={zh} />}
        </aside>
        <Score zh={zh} waiting={v.waiting} onTheWay={show.onTheWay} first={v.first} turn={over ? null : v.team} won={over ? v.winner : null} names={{ red: cap("red"), blue: v.coop ? undefined : cap("blue") }} big />
      </div>
      {show.killer && <Killer zh={zh} onDone={() => show.setKiller(false)} />}
    </>
  );
}
