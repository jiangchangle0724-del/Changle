import { useEffect, useMemo, type ReactNode } from "react";
import { TopBar } from "../../components/TopBar";
import { setLight } from "../../lib/motion";
import type { SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import { Snowing } from "../../season/Snowing";
import { HallButton } from "../../ui/HallButton";
import { LangSwitch } from "../../ui/LangSwitch";
import { dishes } from "./menu";
import { RoundTable } from "./RoundTable";
import { TableSign } from "./TableSign";
import "./lobby.css";

const NOBODY: SeatView[] = [];

/**
 * The table seen from the door: before sitting down (the place card), while the line is being put
 * through, or when there is nothing to sit down at. The same picture in the same place as the lobby, so
 * going in doesn't change the scene, it fills it.
 */
export function TablePage({ code, onBack, seats = NOBODY, host = "", ghost, you, title, line, quiet, waiting, children }: { code: string; onBack: () => void; seats?: SeatView[]; host?: string; /** the seat that is only a place kept for this phone */ ghost?: string; you?: string; title: ReactNode; line?: ReactNode; /** nobody will come: the lights are down */ quiet?: boolean; /** any moment now: the bulbs round the rim are on the go */ waiting?: boolean; children?: ReactNode }) {
  const { lang, setLang } = useStore();
  const games = useMemo(() => dishes("truth"), []);
  useEffect(() => setLight(games[0].gel, 0.6), [games]);
  return (
    <div className="screen net-screen lobby-screen door" style={{ ["--gel" as string]: games[0].gel }}>
      <TopBar lead={<HallButton lang={lang} onClick={onBack} />} right={<LangSwitch lang={lang} onSwitch={() => setLang(lang === "zh" ? "en" : "zh")} />} />
      <div className="lobby">
        <div className={`lobby-scene ${quiet ? "is-quiet" : ""}`} inert>
          <div className="lobby-light" aria-hidden="true" />
          <Snowing />
          <RoundTable seats={seats} host={host} me={ghost} you={you} ghost={ghost} games={games} first={0} hub={<TableSign code={code} label="" />} className={waiting ? "is-waiting" : ""} />
        </div>
        <div className="pick lobby-pick">
          <h1 className="pick-name">{title}</h1>
          {line && <p className="pick-line">{line}</p>}
        </div>
        <div className="door-body">{children}</div>
      </div>
    </div>
  );
}
