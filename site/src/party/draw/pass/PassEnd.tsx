import { useMemo } from "react";
import { Waiting } from "../../../online/games/common";
import { SeatFace } from "../../../online/People";
import { usePlayers } from "../../../online/players";
import { useRoom } from "../../../online/RoomContext";
import { PASS_MIN, type PassView } from "../../../shared/drawPass";
import { useStore } from "../../../store";
import { LapEnd } from "../LapEnd";
import { useBooks } from "./useBooks";
import { passedWords, passLines, passPieces } from "./words";

/** The end of a round of 传画: one drawing from every book as a sign on the street, whoever made people laugh most on the cinema, and every book as a picture to send. */
export function PassEndScreen({ v, nameOf }: { v: PassView; nameOf: (pid: string) => string }) {
  const { code, room, isHost, g, act } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const players = usePlayers();
  const end = v.end!;
  const books = useBooks(code, v.round);
  // (the round's end doesn't change any more; the lists would be new ones every time somebody at the table coughs)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pieces = useMemo(() => passPieces(end, books, v.round, zh, nameOf), [v.round, books, zh]);
  const top = useMemo(
    () =>
      players
        .map((s) => ({ id: s.id, name: s.name, pts: end.laughs[s.id] ?? 0 }))
        .filter((p) => p.pts > 0)
        .sort((a, b) => b.pts - a.pts),
    [players, end.laughs],
  );
  const few = players.length < PASS_MIN;
  return (
    <LapEnd
      zh={zh}
      lap={v.round}
      passed={passedWords(v.round, end.books.length, zh)}
      top={top.map((p) => ({ ...p, face: <SeatFace seat={room?.seats.find((x) => x.id === p.id)} size={52} /> }))}
      awards={passLines(end.awards, zh, nameOf)}
      pieces={pieces}
      actions={
        isHost ? (
          <>
            <button type="button" className="btn btn-ghost btn-lg st-done" onClick={() => act({ a: "end" })}>
              {zh ? "不玩了" : "Stop"}
            </button>
            <button type="button" className="btn btn-primary btn-lg" onClick={() => (few ? g("way", { w: "guess" }) : g("again"))}>
              {few ? (zh ? "你画我猜" : "Draw & Guess") : zh ? "再传一轮" : "Another round"}
            </button>
          </>
        ) : (
          <Waiting>{zh ? "等房主决定再传一轮还是不玩了" : "Waiting for the host: another round, or stop"}</Waiting>
        )
      }
    />
  );
}
