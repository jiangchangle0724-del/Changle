import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { GameId } from "../games/registry";
import { FRAMES } from "../games/rules/frames";
import { reduced } from "../lib/motion";
import { sfx } from "../lib/sfx";
import { inviteLink } from "../online/config";
import { useEvening } from "../online/fire/eve";
import { playersOf } from "../online/players";
import { useRoom, useRoomEvent } from "../online/RoomContext";
import { nightAwards } from "../online/table/nightAwards";
import { useCrowd } from "../online/table/useCrowd";
import { useTurning } from "../online/table/useTurning";
import { knownSeats } from "../online/table/layout";
import { RoundTable } from "../online/table/RoundTable";
import { useLastLook } from "../online/table/Serve";
import { runOf, TableSign } from "../online/table/TableSign";
import { ONLINE_MIN, type RoomView } from "../shared/protocol";
import { usePenaltyText, useStore } from "../store";
import { JoinForm } from "./JoinForm";
import { NeonSign } from "./NeonSign";
import { siteHost, useQr, Wordmark } from "./parts";
import { hasTvView, loadTvView } from "./views";
import { useOutside, windowLine } from "./weather";
import "./tv-lobby.css";

type Line = { text: string; step?: number; source?: string; /** what makes it another line, when the words change under it */ key?: string };
/** How long a line stays under the table. */
const LINE_MS = 3600;

/** What the big screen will do once this game starts, when that isn't simply "show it". */
function noteOf(id: GameId, zh: boolean) {
  if (id === "punchline") return "";
  if (id === "dj") return zh ? "歌从这块屏幕放，大家用手机点歌" : "The songs play here; everyone picks them on their phone";
  if (id === "trip" || id === "hide" || id === "dance" || id === "hangon") return zh ? "开始以后，这块屏幕自己换过去" : "This screen changes over by itself when it starts";
  return hasTvView(id) ? "" : zh ? "这个游戏在手机上玩" : "This one plays on the phones";
}

/** Counts up every `ms`, from nought again whenever `key` changes. */
function useTicks(ms: number, key: unknown = 0) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const id = window.setInterval(() => setN((x) => x + 1), ms);
    return () => window.clearInterval(id);
  }, [ms, key]);
  return n;
}

/**
 * The lobby on the big screen: the phones' own table (online/table) standing in the private room
 * (Room.tsx), turning as the host turns it, with everyone round it. The game it stops at lights up in
 * neon in the window and gives the room its colour; the code to sit down with is always there, big
 * enough to scan from the sofa. `onGel`: the colour of the dish at the front. `ask`: the screen itself wants
 * its first click, and says so where the line under the table is (all the time while nobody has sat down,
 * then taking turns with it). `mirrored`: on a phone that is mirrored to a TV (Watch.tsx), whose own page has
 * the serving of the dish.
 */
export function TvLobby({ room, audio, ask, mirrored, onJoin, onGel }: { room: RoomView; audio: boolean; ask?: ReactNode; mirrored?: boolean; onJoin?: (code: string) => void; onGel: (gel: string) => void }) {
  const { code } = useRoom();
  const { lang, sound } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  useLastLook(mirrored ? "" : ".tv-lobby");
  const qr = useQr(inviteLink(code, "qr"));
  const nobody = !room.seats.length;
  const known = knownSeats(room);
  const { crowd, feel, say, wave } = useCrowd(room.seats, room.host, nobody, known);
  const { table, games, at, game, front, place, still, onFront } = useTurning(wave, loadTvView);
  // (a seat that just watches isn't one of the players the game needs)
  const need = Math.max(0, ONLINE_MIN[game.id] - playersOf(room.seats).length);
  const [joining, setJoining] = useState(false);
  // the phones turn the table, not whoever is at the screen, who hears so for a while (a turn of its own would leave
  // this screen showing another game than the phones do)
  const [told, setTold] = useState(false);
  useEffect(() => {
    if (!told) return;
    const id = window.setTimeout(() => setTold(false), 1.5 * LINE_MS);
    return () => window.clearTimeout(id);
  }, [told]);
  const loud = audio && sound;
  useRoomEvent((e) => {
    if (!loud) return;
    if (e.k === "join") sfx.sit(room.seats.length);
    else if (e.k === "left") sfx.leave();
    else if (e.k === "poke") sfx.boop(0.7);
    else if (e.k === "react") sfx.reaction(e.r, 0.9);
  });
  // (a dish going by in a long spin doesn't turn the whole room its colour: a TV would redraw it at every one)
  useEffect(() => {
    const id = window.setTimeout(() => onGel(game.gel), still ? 0 : 240);
    return () => window.clearTimeout(id);
  }, [game.gel, still, onGel]);

  // nobody here yet: the table goes round by itself, showing what there is; the first to sit down finds it where the host has it
  const here = useRef(at);
  here.current = at;
  useEffect(() => {
    if (reduced()) return;
    if (!nobody) return table.current?.go(place(front));
    const id = window.setInterval(() => !document.hidden && table.current?.go((here.current + 1) % games.length), 4600);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nobody, games.length]);

  // back from a game: whoever won it, and whoever had it worst, says so at the table
  const [last] = useState(() => room.night?.last ?? null);
  useEffect(() => {
    if (!last) return;
    const id = window.setTimeout(() => {
      for (const p of last.won.slice(0, 4)) {
        feel(p, "cheer", 4600);
        say(p, zh ? "我赢了" : "I won!", "nice", 4600);
      }
      const most = Math.max(0, ...Object.values(last.pens));
      const worst = Object.keys(last.pens).filter((p) => last.pens[p] === most && !last.won.includes(p));
      if (most > 0 && worst.length < 3)
        for (const p of worst) {
          feel(p, "dizzy", 4600);
          say(p, custom ? (zh ? `被罚了 ${most} 次` : `${most} penalties`) : zh ? `喝了 ${most} 回` : `Drank ${most}×`, "drink", 4600);
        }
    }, 1100);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const awards = useMemo(() => (room.night ? nightAwards(room.night, custom).slice(0, 2) : []), [room.night, custom]);
  const wishes = room.seats.filter((s) => s.want === game.id).map((s) => s.name);
  const some = wishes.slice(0, 4);
  // 跨年, 除夕: from eight in the evening, how long is left, between the others
  const eve = useEvening();
  const until = eve ? [{ text: eve.line, key: "eve" }] : [];
  const note = noteOf(game.id, zh);
  const view = windowLine(useOutside(), zh);
  // under the table, one line at a time, as subtitles: who wants it, how it is played, whose turn it is to do what
  const lines: Line[] = nobody
    ? [{ text: zh ? "第一个坐下的人当主人" : "The first to sit down hosts" }, { text: zh ? `桌上有 ${games.length} 个游戏，扫码就能玩` : `${games.length} games on the table. Scan and play` }, ...until, ...(view ? [view] : [])]
    : [
        ...(wishes.length ? [{ text: zh ? `${some.join("、")}${wishes.length > 4 ? ` 等 ${wishes.length} 人` : ""}想玩这个` : `${some.join(", ")} ${wishes.length === 1 ? "wants" : "want"} this one` }] : []),
        ...until,
        { text: zh ? game.blurb.zh : game.blurb.en },
        ...(FRAMES[game.id] ?? []).map((f, i) => ({ step: i + 1, text: ((custom && f.custom) || f).say[lang] })),
        ...(note ? [{ text: note }] : []),
        // how the evening is going, once there is something to say about it
        ...awards.map((a) => ({ text: `${a.title[lang]}${zh ? "：" : ": "}${a.who.slice(0, 3).map((p) => p.name).join(zh ? "、" : ", ")}${zh ? "，" : ", "}${zh ? a.line.zh : a.line.en.toLowerCase()}` })),
        { text: zh ? "主人在手机上转桌子，大家一起看" : "The host turns the table on their phone" },
        { text: zh ? "想玩哪个，在手机上点一下" : "Tap the one you'd like on your phone" },
        ...(view ? [view] : []),
      ];
  // two lines, then the screen's own ask for as long, then the next two (on clocks of their own, the ask always hid the
  // same ones); a screen that has just been opened asks first. A new game on the table starts over with what it is;
  // while the table goes round by itself they just go on
  const key = nobody ? "nobody" : `${game.id}${still}`;
  const opened = useRef(key);
  if (key !== opened.current) opened.current = "";
  const ticks = useTicks(LINE_MS, key);
  const beat = ticks + (opened.current ? 2 : 0);
  const asks = beat % 4 > 1;
  const next = lines[(ask && !nobody ? Math.max(0, Math.floor(beat / 4) * 2 + Math.min(beat % 4, 1) - (opened.current ? 2 : 0)) : ticks) % lines.length];
  const line: Line = told ? { text: nobody ? (zh ? "先用手机扫码坐下，桌子在手机上转" : "Scan to sit down first. The phones turn the table") : zh ? "主人在手机上转桌子，大家一起看" : "The host turns the table on their phone" } : next;
  // (the same code brings over a table that is already going: ScreenDoor.tsx)
  // (and before anyone has sat down, whose table it will be: whoever is first)
  const says = ["open", "first", ...(onJoin ? ["bring"] : [])] as const;
  const turn = useTicks(1.5 * LINE_MS, nobody);
  const saying = nobody ? says[turn % says.length] : "open";

  return (
    <div className="tv-lobby" style={{ ["--gel" as string]: game.gel }}>
      <NeonSign name={game.name[lang]} sub={game.name[zh ? "en" : "zh"]} lit={still} />
      <div className="tv-table" onPointerDown={() => !ask && !mirrored && setTold(true)}>
        <div inert>
          <RoundTable ref={table} seats={room.seats} host={room.host} known={known} crowd={crowd} watching={!still} games={games} first={at} onFront={onFront} hub={<TableSign code={code} label="" />} stool={nobody ? { label: zh ? "主人坐这里" : "The host's seat" } : undefined} />
        </div>
      </div>
      {nobody && onJoin && (
        <div className="tv-other">
          {joining ? (
            <JoinForm onJoin={onJoin} />
          ) : (
            <button type="button" className="tv-link" onClick={() => setJoining(true)}>
              {zh ? "已经开了桌？" : "Table already open?"}
            </button>
          )}
        </div>
      )}
      <aside className="tv-side">
        <Wordmark />
        <div className="tv-qr">{qr ? <div dangerouslySetInnerHTML={{ __html: qr }} /> : <p className="tv-qr-fallback">{zh ? `扫不了就输入桌号 ${code}` : `Can't scan? Enter table ${code}`}</p>}</div>
        <h1 className="tv-call">{zh ? "拿出手机，扫码入座" : "Scan to sit down"}</h1>
        <p className="tv-or">
          <span key={saying}>
            {saying === "bring"
              ? zh
                ? "已经开了桌？也扫它，整桌搬过来"
                : "At a table already? Scan it too"
              : saying === "first"
                ? zh
                  ? "第一个坐下的就是主人"
                  : "The first to sit down is the host"
                : zh
                  ? `或者打开 ${siteHost()}，输入桌号`
                  : `Or open ${siteHost()} and enter`}
          </span>
          <strong className="tv-code" style={{ ["--run" as string]: runOf(code).toFixed(2) }} aria-label={code.split("").join(" ")}>{code}</strong>
        </p>
      </aside>
      {ask && (nobody || asks) ? (
        ask
      ) : (
        <footer className="tv-cue">
          {!nobody && !line.source && <Status need={need} zh={zh} />}
          {line.step ? <i className="tabular">{line.step}</i> : null}
          <span key={line.key ?? line.text} className="tabular">
            {line.text}
            {line.source && <small>{line.source}</small>}
          </span>
        </footer>
      )}
    </div>
  );
}

function Status({ need, zh }: { need: number; zh: boolean }) {
  return <b className={need ? "" : "is-ready"}>{need ? (zh ? `还差 ${need} 人` : `${need} more to start`) : zh ? "人够了" : "Ready to start"}</b>;
}
