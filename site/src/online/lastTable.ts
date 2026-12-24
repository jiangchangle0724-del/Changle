import { useEffect, useState } from "react";
import { fetchInfo, isCode, lastRoom, type RoomInfo } from "./config";

export type LastTable = { code: string; info: RoomInfo };

/** The table this phone was at a while ago, if it is still going: one it never said goodbye to, or with `left` one it did too. */
export function useLastTable(on = true, left = false) {
  const [table, setTable] = useState<LastTable | null>(null);
  useEffect(() => {
    if (!on) return;
    const code = lastRoom(undefined, left);
    if (!isCode(code)) return setTable(null);
    const ctl = new AbortController();
    fetchInfo(code, ctl.signal).then(
      (info) => setTable(info.exists && info.seated + (info.screens ?? 0) > 0 ? { code, info } : null),
      () => {},
    );
    return () => ctl.abort();
  }, [on, left]);
  return table;
}
