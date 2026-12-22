import { useEffect, useState } from "react";
import { fetchInfo, isCode, lastRoom, type RoomInfo } from "./config";

export type LastTable = { code: string; info: RoomInfo };

/** The table this phone was at a while ago and never said goodbye to, if it is still going. */
export function useLastTable(on = true) {
  const [table, setTable] = useState<LastTable | null>(null);
  useEffect(() => {
    if (!on) return;
    const code = lastRoom();
    if (!isCode(code)) return setTable(null);
    const ctl = new AbortController();
    fetchInfo(code, ctl.signal).then(
      (info) => setTable(info.exists && info.seated > 0 ? { code, info } : null),
      () => {},
    );
    return () => ctl.abort();
  }, [on]);
  return table;
}
