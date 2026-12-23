import { useEffect, useMemo, useState } from "react";
import { useRoom } from "../online/RoomContext";
import { dishes } from "../online/table/menu";
import { RoundTable } from "../online/table/RoundTable";
import { TableSign } from "../online/table/TableSign";
import { useStore } from "../store";
import { NeonSign } from "./NeonSign";
import { Wordmark } from "./parts";
import "./tv-lobby.css";

/** The big screen until the table answers: its lobby (TvLobby.tsx) with the dishes still covered, and a place kept for the QR code. */
export function TvLoadingStage() {
  const { code } = useRoom();
  const { lang } = useStore();
  const zh = lang === "zh";
  const games = useMemo(() => dishes("truth"), []);
  // (the page's own first picture may have said so already: scripts/openings.ts)
  const [slow, setSlow] = useState(() => !!document.querySelector("#shell .tv-or")?.textContent);
  useEffect(() => {
    const id = window.setTimeout(() => setSlow(true), 3000);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <div className="tv-lobby" style={{ ["--gel" as string]: games[0].gel }} aria-busy="true">
      <NeonSign name={zh ? "正在摆桌子" : "Laying the table"} sub={zh ? "Laying the table" : "正在摆桌子"} lit={false} />
      <div className="tv-table" inert>
        <RoundTable seats={[]} host="" games={games} first={0} hub={<TableSign code={code} label="" />} className="is-waiting" />
      </div>
      <aside className="tv-side">
        <Wordmark />
        <div className="tv-qr is-coming" aria-hidden="true" />
        <p className="tv-or" role="status">
          {slow && (zh ? "网有点慢，马上就好" : "Slow connection, nearly there")}
        </p>
        {slow && (
          <a className="tv-link" href="/">
            {zh ? "回大厅" : "Home"}
          </a>
        )}
      </aside>
    </div>
  );
}
