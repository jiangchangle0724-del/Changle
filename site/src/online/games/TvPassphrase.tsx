import { Crown } from "lucide-react";
import { useEffect } from "react";
import { Board, Killer, useArt } from "../../party/passphrase/Board";
import { Clue, Clues, Score } from "../../party/passphrase/Parts";
import { teamName, troubleSays, whySays, wonSays } from "../../party/passphrase/say";
import { useTable } from "../../party/passphrase/useTable";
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
        <div className="psp-teams" data-one={v.coop || undefined}>
          {(v.coop ? (["red"] as Team[]) : TEAMS).map((team) => (
            <section key={team} data-team={team}>
              <h3>{teamName(team, zh)}</h3>
              <ul>
                {players
                  .filter((p) => v.teams[p.id] === team && p.id !== v.shared)
                  .map((p) => (
                    <li key={p.id} data-caller={v.callers[team] === p.id || undefined}>
                      <SeatFace seat={p} size={54} />
                      <span>{p.name}</span>
                      {v.callers[team] === p.id && <Crown size={30} aria-hidden="true" />}
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
        {v.shared && <p>{zh ? `${name(v.shared)} 两边都帮` : `${name(v.shared)} guesses for both`}</p>}
        <p>{zh ? "只有队长的手机看得到底牌。主人在手机上点「发牌」" : "Only the captains' phones show the key. The host deals from their phone"}</p>
      </div>
    );

  const turn = v.turns[v.turns.length - 1];
  const here = players.filter((p) => (v.teams[p.id] === v.team || p.id === v.shared) && p.id !== v.callers[v.team]);
  return (
    <div className="psp-tv-table">
      <Board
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
      <aside className="psp-talk" data-team={over ? (v.winner!) : v.team}>
        <Score zh={zh} waiting={v.waiting} first={v.first} turn={over ? null : v.team} names={over ? undefined : { red: name(v.callers.red), blue: v.coop ? undefined : name(v.callers.blue) }} big />
        {over ? (
          <>
            <h2>{wonSays(v, zh)}</h2>
            <p>{whySays(v, zh, v.waiting.blue)}</p>
            <Clues turns={v.turns.slice(-9)} words={v.words} owners={v.shown} zh={zh} />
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
            <p>{zh ? `${teamName(v.team, true)}商量好，在手机上点同一张` : `${teamName(v.team, false)}: agree, then tap the same card on your phones`}</p>
          </>
        )}
      </aside>
      {killer && <Killer zh={zh} onDone={() => setKiller(false)} />}
    </div>
  );
}
