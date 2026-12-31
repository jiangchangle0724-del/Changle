import { useEffect, useRef } from "react";
import { sfx } from "../../lib/sfx";
import { Agents } from "../../party/passphrase/Agents";
import { Board, Killer, useArt } from "../../party/passphrase/Board";
import { Clue, Clues, Score } from "../../party/passphrase/Parts";
import { teamName, troubleSays, whySays, wonSays } from "../../party/passphrase/say";
import { useTable } from "../../party/passphrase/useTable";
import { seated } from "../../party/stand/LobbyFoot";
import { Someone } from "../../party/stand/Stand";
import { CALL_MS, other, PICK_MS, TEAMS, type Team } from "../../shared/passphrase/rules";
import type { PassphraseView } from "../../shared/protocol";
import { RoundTag, TvClock, TvShow, useConfetti, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { SeatFace } from "../People";

/**
 * 接头暗号 on the big screen: the cards, the clue, the score. Who is behind a word isn't on here before it is
 * turned over, and couldn't be: the rooms server doesn't send it (engine/games/passphrase.ts, `key`).
 */
export default function TvPassphrase({ v, sound }: TvViewProps<PassphraseView>) {
  const { zh } = useLang();
  const live = v.phase !== "setup" && v.phase !== "end";
  const n = v.turns.length + (v.phase === "call" ? 1 : 0);
  return (
    <TvShow
      game="passphrase"
      className="psp-tv"
      phase={v.phase}
      round={live ? <RoundTag>{zh ? `第 ${n} 轮` : `Round ${n}`}</RoundTag> : null}
      clock={live && v.endsAt ? <TvClock key={v.endsAt} endsAt={v.endsAt} total={v.phase === "call" ? CALL_MS : PICK_MS} sound={sound} /> : null}
    >
      <Desk v={v} sound={sound} />
    </TvShow>
  );
}

function Desk({ v, sound }: { v: PassphraseView; sound: boolean }) {
  const { zh } = useLang();
  const { players, name } = useSeats();
  const burst = useConfetti();
  useArt();
  const { fresh, killer, setKiller } = useTable(v, sound);
  const fouls = v.turns.filter((t) => t.foul).length;
  const were = useRef(fouls);
  useEffect(() => {
    if (sound && fouls > were.current) sfx.buzz();
    were.current = fouls;
  }, [fouls, sound]);
  const over = v.phase === "end";
  useEffect(() => {
    if (!over || (v.coop && v.winner !== "red")) return;
    const t = window.setTimeout(() => {
      burst({ x: 0.12, y: 0.7, angle: -62, spread: 50, count: 140, power: 30 });
      burst({ x: 0.88, y: 0.7, angle: -118, spread: 50, count: 140, power: 30 });
    }, v.why === "killer" ? 3800 : 1000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  if (v.phase === "setup")
    return (
      <div className="psp-tv-lobby">
        <h2>{v.coop ? (zh ? "人少就合作" : "All on one team") : zh ? "分红蓝两队，每队一个队长" : "Red and blue, a captain each"}</h2>
        <div className="psp-tv-stands" data-three={!!v.shared || undefined}>
          {([...(v.coop ? (["red"] as const) : TEAMS), ...(v.shared ? [null] : [])] as (Team | null)[]).map((team) => (
            <Agents key={team ?? "both"} team={team} people={seated(players, players.filter((p) => (team ? v.teams[p.id] === team && p.id !== v.shared : p.id === v.shared)).map((p) => p.id))} captain={team && v.callers[team]} zh={zh} />
          ))}
        </div>
        <p>{zh ? "只有队长的手机看得到底牌。主人在手机上点「发牌」" : "Only the captains' phones show the key. The host deals from their phone"}</p>
      </div>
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
  const turn = v.turns[v.turns.length - 1];
  const here = players.filter((p) => (v.teams[p.id] === v.team || p.id === v.shared) && p.id !== v.callers[v.team]);
  return (
    <div className="psp-tv-table">
      <Board
        own
        words={v.words}
        shown={v.shown}
        up={v.up}
        zh={zh}
        flipping={v.flipping?.i}
        fresh={fresh}
        over={over}
        on={(i) => {
          const who = v.phase === "pick" ? here.filter((p) => v.votes[p.id] === i) : [];
          return who.length ? (
            <span className="psp-who-on">
              {who.slice(0, 4).map((p) => (
                <SeatFace key={p.id} seat={p} size={44} />
              ))}
            </span>
          ) : null;
        }}
      />
      <aside className="psp-talk" data-over={over || undefined} data-team={over ? (v.winner!) : v.team}>
        <Score zh={zh} waiting={v.waiting} first={v.first} turn={over ? null : v.team} names={{ red: cap("red"), blue: v.coop ? undefined : cap("blue") }} big />
        {over ? (
          <>
            <h2>{wonSays(v, zh)}</h2>
            <p>{whySays(v, zh, v.waiting.blue)}</p>
            <Clues turns={v.turns} words={v.words} owners={v.shown} zh={zh} />
          </>
        ) : v.phase === "call" ? (
          <h2>{zh ? `${name(v.callers[v.team])} 在想暗号` : `${name(v.callers[v.team])} is thinking of a clue`}</h2>
        ) : v.phase === "cover" ? (
          <h2>{zh ? `${name(v.callers[v.team])} 在替对方盖一个特工` : `${name(v.callers[v.team])} is covering an enemy agent`}</h2>
        ) : v.phase === "rule" ? (
          <>
            <Clue turn={turn} zh={zh} />
            <p>{zh ? `这个暗号行不行？${name(v.callers[other(v.team)])} 说了算${turn.doubt ? `。${troubleSays(turn.doubt, true)}` : ""}` : `Is that allowed? ${name(v.callers[other(v.team)])} decides${turn.doubt ? `. ${troubleSays(turn.doubt, false)}` : ""}`}</p>
          </>
        ) : (
          <>
            <Clue turn={turn} left={v.left} zh={zh} />
            {/* (each team is told once; then the room is for what was said before) */}
            {v.turns.length <= 2 && <p>{zh ? `${teamName(v.team, true)}商量好，在手机上点同一张` : `${teamName(v.team, false)}: agree, then tap the same card on your phones`}</p>}
          </>
        )}
        {/* (somebody always asks what the one before was) */}
        {!over && <Clues brief turns={v.phase === "pick" || v.phase === "rule" ? v.turns.slice(0, -1) : v.turns} words={v.words} owners={v.shown} zh={zh} />}
      </aside>
      {killer && <Killer zh={zh} onDone={() => setKiller(false)} />}
    </div>
  );
}
