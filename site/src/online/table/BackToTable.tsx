import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { GAME_BY_ID, isGameId } from "../../games/registry";
import type { Lang } from "../../i18n";
import { useStore } from "../../store";
import { Art } from "../../ui/Art";
import { saveLastRoom, type RoomInfo } from "../config";
import { goToTable, loadRoom } from "../door";
import { allOut, goesOn } from "../goesOn";
import { useLastTable } from "../lastTable";
import { roomLeft, type RoomLeft } from "../roomLeft";
import { Guest } from "./Guest";
import "../sit.css";

/** Who is at a table, from its door: a few of them side by side. */
export function Seated({ info }: { info: RoomInfo }) {
  const here = (info.table ?? []).filter((s) => s.on || allOut(info)).slice(0, 4);
  return (
    <span className="seated" aria-hidden="true">
      {here.map((s, i) => (
        <Guest key={i} c={s.c} hat={s.h} crown={s.host} mood={i % 2 ? "left" : "right"} />
      ))}
    </span>
  );
}

export function seatedLine(info: RoomInfo, lang: Lang) {
  const game = info.game && isGameId(info.game) ? GAME_BY_ID[info.game].name[lang] : "";
  const n = info.online;
  if (game && allOut(info)) return lang === "zh" ? `大家在玩${game}` : `They're playing ${game}`;
  if (lang === "zh") return n ? (game ? `${n} 个人在玩${game}` : `${n} 个人还在`) : "你的座位还留着";
  return n ? (game ? `${n} playing ${game}` : n === 1 ? "1 person is still there" : `${n} people are still there`) : "Your seat is still yours";
}

/** (a slip is noticed at once: later on, the address this page was opened from says nothing any more) */
const SLIP_MS = 10 * 60_000;
let shut = false;
/** The room of a game with a page of its own that this phone has just come out of, once its server says that it's still on. */
function useRoomLeft() {
  const [room, setRoom] = useState<(RoomLeft & { playing: boolean }) | null>(null);
  useEffect(() => {
    const left = !shut && performance.now() < SLIP_MS && roomLeft(document.referrer, location.origin);
    if (!left) return;
    let here = true;
    fetch(left.ask, { cache: "no-store" })
      .then((r) => r.json())
      .then((r: { exists?: boolean; phase?: string }) => here && r.exists && (r.phase === "lobby" || r.phase === "playing") && setRoom({ ...left, playing: r.phase === "playing" }))
      .catch(() => {});
    return () => void (here = false);
  }, []);
  return room;
}

/**
 * On the home page, over the bar: the table this phone was at (the page was closed, the phone slept, or 回大厅 was a
 * slip), while people are there, or its big screen is. Straight out of a game with a page of its own, the game itself:
 * whoever came in by its link has no table, and from a table that is out in that game it saves a step.
 */
export default function BackToTable() {
  const { lang } = useStore();
  const zh = lang === "zh";
  const last = useLastTable(true, true);
  const left = useRoomLeft();
  const [no, setNo] = useState(false);
  const table = !no && last && goesOn(last.info) ? last : null;
  const room = !no && left && (!table || table.info.game === left.game) ? left : null;
  useEffect(() => {
    if (table) loadRoom().catch(() => {});
  }, [!table]);
  if (!table && !room) return null;
  const game = room && GAME_BY_ID[room.game].name[lang];
  return (
    <div className="back-pill" role="status">
      {room ? (
        <a className="back-go" href={room.href}>
          <span className="seated" aria-hidden="true">
            <Art name={room.game} eager />
          </span>
          <span>
            <strong>{zh ? "回到刚才那局" : "Back to the game"}</strong>
            <small>{room.playing ? (zh ? `${game}还在玩` : `${game} is still on`) : game}</small>
          </span>
        </a>
      ) : (
        <button type="button" className="back-go" onClick={() => void goToTable(table!.code)}>
          <Seated info={table!.info} />
          <span>
            <strong>{zh ? `回到 ${table!.code} 桌` : `Back to table ${table!.code}`}</strong>
            <small>{seatedLine(table!.info, lang)}</small>
          </span>
        </button>
      )}
      <button
        type="button"
        className="back-no"
        aria-label={zh ? "不回去了" : "Not going back"}
        onClick={() => {
          saveLastRoom(null);
          shut = true;
          setNo(true);
        }}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
