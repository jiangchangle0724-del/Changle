import { Crown } from "lucide-react";
import { useEffect } from "react";
import { Board, Devil, useArt } from "../../party/orderup/Board";
import { Clue, Clues, Score } from "../../party/orderup/Parts";
import { teamName, whySays } from "../../party/orderup/say";
import { useTable } from "../../party/orderup/useTable";
import { CALL_MS, COOP_ROUNDS, PICK_MS, TEAMS, type Team } from "../../shared/orderup/rules";
import type { OrderUpView } from "../../shared/protocol";
import { RoundTag, TvClock, TvShow, useConfetti, useLang, useSeats } from "../../tv/show";
import type { TvViewProps } from "../../tv/views";
import { SeatFace } from "../People";

/**
 * 暗号上菜 on the big screen: the dishes, the clue, the score. What is under a lid isn't on here before it is
 * lifted, and couldn't be: the rooms server doesn't send it (engine/games/orderup.ts, `key`).
 */
export default function TvOrderUp({ v, sound }: TvViewProps<OrderUpView>) {
  const { zh } = useLang();
  const live = v.phase === "call" || v.phase === "pick";
  const n = v.turns.length + (v.phase === "call" ? 1 : 0);
  return (
    <TvShow
      game="orderup"
      className="ou-tv"
      phase={v.phase}
      round={live ? <RoundTag>{zh ? `第 ${n} 轮${v.coop ? ` / ${COOP_ROUNDS}` : ""}` : `Round ${n}${v.coop ? ` of ${COOP_ROUNDS}` : ""}`}</RoundTag> : null}
      clock={live && v.endsAt ? <TvClock key={v.endsAt} endsAt={v.endsAt} total={v.phase === "call" ? CALL_MS : PICK_MS} sound={sound} /> : null}
    >
      <Kitchen v={v} sound={sound} />
    </TvShow>
  );
}

function Kitchen({ v, sound }: { v: OrderUpView; sound: boolean }) {
  const { zh } = useLang();
  const { players, name } = useSeats();
  const burst = useConfetti();
  useArt();
  const { fresh, devil, setDevil } = useTable(v, sound);
  const over = v.phase === "end";
  useEffect(() => {
    if (!over || !v.winner) return;
    const t = window.setTimeout(() => {
      burst({ x: 0.12, y: 0.7, angle: -62, spread: 50, count: 140, power: 30 });
      burst({ x: 0.88, y: 0.7, angle: -118, spread: 50, count: 140, power: 30 });
    }, v.why === "chili" ? 3400 : 1000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  if (v.phase === "setup")
    return (
      <div className="ou-tv-lobby">
        <h2>{v.coop ? (zh ? "人少就一起上菜" : "All on one team") : zh ? "分两队，每队一个传菜员" : "Two teams, a caller each"}</h2>
        <div className="ou-teams" data-one={v.coop || undefined}>
          {(v.coop ? (["red"] as Team[]) : TEAMS).map((team) => (
            <section key={team} data-team={team}>
              <h3>{teamName(team, zh)}</h3>
              <ul>
                {players
                  .filter((p) => v.teams[p.id] === team)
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
        <p>{zh ? "只有传菜员的手机看得到底牌。主人在手机上点「上菜」" : "Only the callers' phones show the key. The host serves from their phone"}</p>
      </div>
    );

  const turn = v.turns[v.turns.length - 1];
  const here = players.filter((p) => v.teams[p.id] === v.team && p.id !== v.callers[v.team]);
  return (
    <div className="ou-tv-table">
      <Board
        words={v.words}
        shown={v.shown}
        up={v.up}
        lang={v.lang}
        zh={zh}
        lifting={v.lifting?.i}
        fresh={fresh}
        over={over}
        on={(i) => {
          const who = v.phase === "pick" ? here.filter((p) => v.votes[p.id] === i) : [];
          return who.length ? (
            <span className="ou-who">
              {who.slice(0, 4).map((p) => (
                <SeatFace key={p.id} seat={p} size={44} />
              ))}
            </span>
          ) : null;
        }}
      />
      <aside className="ou-talk" data-team={over ? (v.winner ?? "chili") : v.team}>
        <Score zh={zh} waiting={v.waiting} first={v.first} turn={over ? null : v.team} coop={v.coop} rounds={COOP_ROUNDS - v.turns.length + (v.phase === "pick" ? 1 : 0)} names={over ? undefined : { red: name(v.callers.red), clear: name(v.callers.clear) }} big />
        {over ? (
          <>
            <h2>{v.coop ? (v.winner ? (zh ? "上齐了！" : "All served!") : zh ? "没上齐" : "So close") : zh ? `${teamName(v.winner!, true)}赢了` : `${teamName(v.winner!, false)} wins`}</h2>
            <p>{whySays(v, zh)}</p>
            <Clues turns={v.turns.slice(-9)} words={v.words} owners={v.shown} zh={zh} />
          </>
        ) : v.phase === "call" ? (
          <h2>{zh ? `${name(v.callers[v.team])} 在想暗号` : `${name(v.callers[v.team])} is thinking of a clue`}</h2>
        ) : (
          <>
            <Clue turn={turn} left={v.left} zh={zh} />
            <p>{zh ? `${teamName(v.team, true)}商量好，在手机上点同一道` : `${teamName(v.team, false)}: agree, then tap the same dish on your phones`}</p>
          </>
        )}
      </aside>
      {devil && <Devil zh={zh} onDone={() => setDevil(false)} />}
    </div>
  );
}
