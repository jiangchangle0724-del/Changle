import { QrCode } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { seatColor } from "../account/Avatar";
import { sfx } from "../lib/sfx";
import { inviteLink } from "../online/config";
import { useRoom, useRoomEvent } from "../online/RoomContext";
import { Guest } from "../online/table/Guest";
import { runOf } from "../online/table/TableSign";
import type { GameId, RoomView } from "../shared/protocol";
import { useStore } from "../store";
import { heard, lookAgain, NOBODY, shown } from "./coming";
import { ems } from "./NeonSign";
import { siteHost, useQr } from "./parts";
import "./corner.css";

/** How long the big code stays up once someone has asked this screen itself for it. */
const CODE_MS = 20000;
/** ...and how long it takes to go. */
const GOING_MS = 240;

/** What the table says about somebody on their way in (coming.ts). */
function useComing() {
  const [s, set] = useState(NOBODY);
  const [, tick] = useState(0);
  useRoomEvent((e) => set((was) => heard(was, e, Date.now())));
  useEffect(() => {
    const ms = lookAgain(s, Date.now());
    if (ms === null) return;
    const id = window.setTimeout(() => tick((n) => n + 1), ms + 20);
    return () => window.clearTimeout(id);
  });
  return shown(s, Date.now());
}

/**
 * Where to sit down. During a game (`game`), in a corner, for anyone arriving late: in words that can be read from
 * the sofa, since a QR code that small could only be scanned with a phone held up to the screen. Whenever somebody at
 * the table opens 叫人 on their phone, the code comes up by itself, big enough to scan from where people stand: beside
 * the game, or across the whole screen in the lobby; with who is asking, and then who has come. A click on the corner
 * (whoever is at the computer, or a remote's OK) brings it up as well.
 * `on`: what is being played; null, the lobby. `chip`: false where the corner is taken (the DJ booth, and the pages
 * that stand in for a game with a big screen of its own). `gel`: the colour the room is lit in. `sound`: this screen
 * sounds it.
 */
export function TvCorner({ room, on, chip = true, gel, sound }: { room: RoomView; on: GameId | null; chip?: boolean; gel: string; sound: boolean }) {
  const { code } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const game = on !== null;
  const corner = game && chip;
  const coming = useComing();
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    if (!asked) return;
    const id = window.setTimeout(() => setAsked(false), CODE_MS);
    return () => window.clearTimeout(id);
  }, [asked]);
  // (in the lobby whoever has come lands at the table itself: the code makes room for it)
  const came = coming && "came" in coming ? coming.came : null;
  const by = coming && "by" in coming ? coming.by : null;
  const up = came !== null ? game : by !== null || (asked && corner);

  // it goes the way it came
  const [there, setThere] = useState(false);
  useEffect(() => {
    if (up) return setThere(true);
    const id = window.setTimeout(() => setThere(false), GOING_MS);
    return () => window.clearTimeout(id);
  }, [up]);
  // (what it said last, while it goes)
  const said = useRef({ came, by });
  if (up) said.current = { came, by };
  const loud = useRef(sound);
  loud.current = sound;
  useEffect(() => {
    if (up && loud.current) sfx.whoosh(0.4);
  }, [up]);

  const close = useCallback(() => setAsked(false), []);
  return (
    <>
      {corner && !up && !there && (
        <button type="button" className="tv-corner" aria-label={zh ? `${siteHost()} ${code}，这桌的桌号，点开二维码` : `${siteHost()} ${code}, this table: show the QR code`} onClick={() => setAsked(true)}>
          <span className="tv-corner-more" aria-hidden="true">
            <QrCode size={26} strokeWidth={2.4} />
          </span>
          <span className="tv-corner-label">{siteHost()}</span>
          <span className="tv-corner-code tabular">{code}</span>
        </button>
      )}
      {(up || there) && <Come room={room} on={on} gel={gel} code={code} {...said.current} going={!up} onClose={close} />}
    </>
  );
}

function Come({ room, on, gel, code, came, by, going, onClose }: { room: RoomView; on: GameId | null; gel: string; code: string; came: string | null; by: string | null; going: boolean; onClose: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const qr = useQr(inviteLink(code, "qr"));
  const who = room.seats.find((s) => s.id === (came ?? by));
  const name = who?.name ?? "";
  const say = name ? (came !== null ? (zh ? "坐下了！" : "is in!") : zh ? "给你留了位子" : "saved you a seat") : came !== null ? (zh ? "又来一位！" : "One more!") : zh ? "还有位子" : "There's a seat for you";
  const then =
    on === null
      ? zh
        ? "拿出手机，扫一下就坐下"
        : "Point your phone here and sit down"
      : on === "dj"
        ? came !== null
          ? zh
            ? "来点一首歌"
            : "Go on, pick a song"
          : zh
            ? "扫码入座，一起点歌"
            : "Scan to sit down and pick songs"
        : came !== null
          ? zh
            ? "下一局一起玩"
            : "In from the next game"
          : zh
            ? "扫码入座，下一局一起玩"
            : "Scan to sit down for the next game";
  return (
    <div className={`tv-come ${on ? "is-beside" : "is-lobby"}`} data-came={came !== null || undefined} data-going={going || undefined} style={{ ["--gel" as string]: gel, ["--run" as string]: runOf(code).toFixed(2) } as CSSProperties} role="status" onClick={onClose}>
      <i className="tv-come-dim" />
      <div className="tv-come-card">
        <div className="tv-come-qr" aria-hidden="true">
          {came === null ? <span dangerouslySetInnerHTML={{ __html: qr }} /> : who && <Guest c={seatColor(who)} hat={who.h} hush={who.quiet} mood="cheer" />}
        </div>
        <div className="tv-come-words">
          <h2 style={{ ["--name" as string]: ems(name).toFixed(2) } as CSSProperties}>
            {name && <b>{name}</b>}
            {/* (no space after a Chinese name) */}
            {/[!-~]$/.test(name) && " "}
            <span>{say}</span>
          </h2>
          <p>{then}</p>
          <strong className="tabular">{code}</strong>
        </div>
      </div>
      {came === null && who && (
        <div className="tv-come-who" aria-hidden="true">
          <Guest c={seatColor(who)} hat={who.h} hush={who.quiet} crown={who.id === room.host} mood={who.on ? "wave" : "sleep"} />
        </div>
      )}
    </div>
  );
}
