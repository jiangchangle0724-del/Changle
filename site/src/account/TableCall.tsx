import { useEffect, useState } from "react";
import type { Lang } from "../i18n";
import { fetchInfo, type RoomInfo } from "../online/config";
import { Seated } from "../online/table/BackToTable";
import { CALL_LASTS } from "../shared/calls";
import { sitAt, tableNow } from "./Called";

/** A call over to a table, in a chat: who's there right now and a way in, or that the evening is over. */
export function TableCall({ code, at, mine, name, lang }: { code: string; at: number; mine: boolean; /** the reader's own */ name: string; lang: Lang }) {
  const zh = lang === "zh";
  const recent = Date.now() - at < CALL_LASTS;
  const [info, setInfo] = useState<RoomInfo | null>(null);
  const [asked, setAsked] = useState(!recent);
  useEffect(() => {
    if (!recent) return;
    const ctl = new AbortController();
    fetchInfo(code, ctl.signal).then(
      (i) => (setInfo(i), setAsked(true)),
      () => {},
    );
    return () => ctl.abort();
  }, [code, recent]);
  const now = tableNow(info, lang);
  // (nobody has a seat there any more. While it's being asked, or offline, the way in stays; so it does while
  // whoever called has only stepped out to write to you)
  const over = asked && !(info?.exists && info.seated > 0);
  return (
    <span className={`table-call${over ? " is-over" : ""}`}>
      <span className="table-call-top">
        <span>
          <small>{mine ? (zh ? "叫他来坐" : "You called them over") : zh ? "来我这桌坐" : "Come and sit with us"}</small>
          <strong>{code}</strong>
        </span>
        {!!info?.online && <Seated info={info} />}
      </span>
      {over ? (
        <em>{zh ? "这桌散了" : "This table has broken up"}</em>
      ) : (
        <>
          {now && <em>{now}</em>}
          <button type="button" onClick={() => sitAt(code, name)}>
            {mine ? (zh ? "回到这桌" : "Back to the table") : zh ? "去坐" : "Sit down"}
          </button>
        </>
      )}
    </span>
  );
}
