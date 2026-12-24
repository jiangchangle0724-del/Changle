import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { GAME_BY_ID, isGameId } from "../../games/registry";
import type { Lang } from "../../i18n";
import { useStore } from "../../store";
import { saveLastRoom, type RoomInfo } from "../config";
import { goToTable, loadRoom } from "../door";
import { allOut, goesOn } from "../goesOn";
import { useLastTable } from "../lastTable";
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

/** On the home page, over the bar: the table this phone was at (the page was closed, the phone slept, or 回大厅 was a slip), while people are there, or its big screen is. */
export default function BackToTable() {
  const { lang } = useStore();
  const zh = lang === "zh";
  const last = useLastTable(true, true);
  const [no, setNo] = useState(false);
  const there = !no && !!last && goesOn(last.info);
  useEffect(() => {
    if (there) loadRoom().catch(() => {});
  }, [there]);
  if (!there || !last) return null;
  return (
    <div className="back-pill" role="status">
      <button type="button" className="back-go" onClick={() => void goToTable(last.code)}>
        <Seated info={last.info} />
        <span>
          <strong>{zh ? `回到 ${last.code} 桌` : `Back to table ${last.code}`}</strong>
          <small>{seatedLine(last.info, lang)}</small>
        </span>
      </button>
      <button
        type="button"
        className="back-no"
        aria-label={zh ? "不回去了" : "Not going back"}
        onClick={() => {
          saveLastRoom(null);
          setNo(true);
        }}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
