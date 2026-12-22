import { useEffect, useState } from "react";
import { GAME_BY_ID, type GameId } from "../games/registry";
import { sfx } from "../lib/sfx";
import { inviteLink } from "../online/config";
import { playersOf } from "../online/players";
import { useRoom, useRoomEvent } from "../online/RoomContext";
import { useCrowd } from "../online/table/useCrowd";
import { useTurning } from "../online/table/useTurning";
import { RoundTable } from "../online/table/RoundTable";
import { useLastLook } from "../online/table/Serve";
import { runOf, TableSign } from "../online/table/TableSign";
import { ONLINE_MIN, type RoomView } from "../shared/protocol";
import { useStore } from "../store";
import { JoinForm } from "./JoinForm";
import { siteHost, useQr, Wordmark } from "./parts";
import { hasTvView, loadTvView } from "./views";
import "./tv-lobby.css";

/** What the big screen will do once this game starts, when that isn't simply "show it". */
function noteOf(id: GameId, zh: boolean) {
  if (id === "punchline") return "";
  if (id === "dj") return zh ? "歌从这块屏幕放，大家用手机点歌" : "The songs play here; everyone picks them on their phone";
  if (id === "trip" || id === "hide" || id === "dance" || id === "hangon") return zh ? "开始以后，这块屏幕自己换过去" : "This screen changes over by itself when it starts";
  return hasTvView(id) ? "" : zh ? "这个游戏在手机上玩" : "This one plays on the phones";
}

/**
 * The lobby on the TV: the same table the phones have, turning as the host turns it, with everyone round
 * it; beside it the code to sit down with, big enough to scan from the sofa.
 */
export function TvLobby({ room, audio, onJoin }: { room: RoomView; audio: boolean; onJoin: (code: string) => void }) {
  const { code } = useRoom();
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  useLastLook(".tv-lobby");
  const qr = useQr(inviteLink(code, "qr"));
  const nobody = !room.seats.length;
  const { crowd, wave } = useCrowd(room.seats, room.host, nobody);
  const { table, games, at, game, still, onFront } = useTurning(wave, loadTvView);
  // (a seat that just watches isn't one of the players the game needs)
  const need = Math.max(0, ONLINE_MIN[game.id] - playersOf(room.seats).length);
  const [joining, setJoining] = useState(false);
  const loud = audio && sound;
  useRoomEvent((e) => {
    if (!loud) return;
    if (e.k === "join") sfx.sit(room.seats.length);
    else if (e.k === "left") sfx.leave();
    else if (e.k === "poke") sfx.boop(0.7);
    else if (e.k === "react") sfx.reaction(e.r, 0.9);
  });
  // the empty table says who runs it, then who it is waiting for
  const [call, setCall] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setCall((n) => n + 1), 7000);
    return () => window.clearInterval(id);
  }, []);
  const wishes = room.seats.filter((s) => s.want === game.id).map((s) => s.name);
  const note = noteOf(game.id, zh);
  const lines = nobody
    ? [zh ? "第一个坐下的人当主人" : "The first to sit down hosts"]
    : [zh ? "主人在手机上转桌子，大家一起看" : "The host turns the table on their phone", zh ? "想玩哪个，在手机上点一下" : "Tap the one you'd like on your phone", ...(note ? [note] : [])];
  return (
    <div className="tv-lobby" style={{ ["--gel" as string]: game.gel }}>
      <div className="tv-lobby-light" aria-hidden="true" />
      <header className="tv-head">
        <Wordmark />
      </header>
      <div className="tv-table">
        <RoundTable ref={table} seats={room.seats} host={room.host} crowd={crowd} watching={!still} games={games} first={at} onFront={onFront} hub={<TableSign code={code} label="" />} stool={nobody ? { label: zh ? "主人坐这里" : "The host's seat" } : undefined} />
      </div>
      <aside className="tv-side">
        <h1 className="tv-call">{zh ? "拿出手机，扫码入座" : "Scan to sit down"}</h1>
        <div className="tv-qr">{qr ? <div dangerouslySetInnerHTML={{ __html: qr }} /> : <p className="tv-qr-fallback">{zh ? `扫不了就输入桌号 ${code}` : `Can't scan? Enter table ${code}`}</p>}</div>
        <p className="tv-or">
          {zh ? `或者打开 ${siteHost()}，输入桌号` : `Or open ${siteHost()} and enter`}
          <strong className="tv-code" style={{ ["--run" as string]: runOf(code).toFixed(2) }} aria-label={code.split("").join(" ")}>{code}</strong>
        </p>
        {nobody &&
          (joining ? (
            <JoinForm onJoin={onJoin} />
          ) : (
            <button type="button" className="tv-link" onClick={() => setJoining(true)}>
              {zh ? "已经开了桌？" : "Table already open?"}
            </button>
          ))}
      </aside>
      <footer className={`tv-up ${still ? "" : "is-turning"}`}>
        <h2 key={game.id}>{zh ? game.name.zh : game.name.en}</h2>
        <p>
          <span>{zh ? GAME_BY_ID[game.id].blurb.zh : GAME_BY_ID[game.id].blurb.en}</span>
          {!nobody && <b className={need ? "" : "is-ready"}>{need ? (zh ? `还差 ${need} 人` : `${need} more to start`) : zh ? "人够了" : "Ready to start"}</b>}
        </p>
        <p className="tv-up-line" key={`${wishes.length}-${call % lines.length}`}>
          {wishes.length ? (zh ? `${wishes.slice(0, 4).join("、")}${wishes.length > 4 ? ` 等 ${wishes.length} 人` : ""}想玩这个` : `${wishes.slice(0, 4).join(", ")} ${wishes.length === 1 ? "wants" : "want"} this one`) : lines[call % lines.length]}
        </p>
      </footer>
    </div>
  );
}
