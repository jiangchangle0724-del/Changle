import { ChevronRight, Plus, ScanLine, Tv } from "lucide-react";
import { useEffect, useState } from "react";
import { useAccount } from "../account/AccountContext";
import { Sheet } from "../components/Sheet";
import { GAME_BY_ID, type GameId } from "../games/registry";
import { unlockAudio } from "../lib/homeAudio";
import { afterTap, Tick } from "../lib/tick";
import { setJoinVia } from "../lib/track";
import { navigate } from "../router";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import { fillScreen } from "./beTv";
import { CodeBoxes } from "./CodeBoxes";
import { newCode, queueGame, savedName, saveName, setIntent } from "./config";
import { loadRoom, tableReady } from "./door";
import { useLastTable } from "./lastTable";
import { apple } from "./mirror";
import { Seated, seatedLine } from "./table/BackToTable";
import { nameIdea } from "./table/look";
import "./sit.css";

/**
 * Sit down at a table. From the bar's 入座 (`join`): a friend's code or QR first, since that is what most
 * people came for, and a table of your own under it; or this device is the table's big screen, a TV, a computer or a
 * phone put on the TV (Steve, 2026-12-25: 「这台设备（电视手机电脑）当投屏Airplay当大屏幕」). From a game's card: open a table for that game.
 * Nobody is asked for a name here: a phone that has one uses it, the others get to choose at the table.
 */
export function OnlineSheet({ open, onClose, game, join, onScan }: { open: boolean; onClose: () => void; game?: GameId; join?: boolean; onScan?: () => void }) {
  const { ui, lang } = useStore();
  const zh = lang === "zh";
  const { me } = useAccount();
  const last = useLastTable(open, true);
  const g = game ? GAME_BY_ID[game] : null;
  const known = savedName() || me?.name.slice(0, 14) || "";
  // the table's file comes while the code is being typed; on a slow line, what was pressed says it's on its way
  const [going, setGoing] = useState<"code" | "back" | "new" | "tv">();
  useEffect(() => {
    if (open) loadRoom().catch(() => {});
    else setGoing(undefined);
  }, [open]);
  const go = async (code: string, how: "code" | "back" | "new") => {
    setGoing(how);
    await tableReady();
    afterTap(() => {
      onClose();
      navigate(`/t/${code}`);
    });
  };

  const sit = (code: string, how: "code" | "back" = "code") => {
    setJoinVia("code");
    // (without a name yet, the table's own door asks: everyone there is on it already)
    if (known) setIntent({ code, create: false, name: known });
    void go(code, how);
  };
  const start = () => {
    const code = newCode();
    const name = known || nameIdea(lang);
    saveName(name);
    setIntent({ code, create: true, name });
    if (game) queueGame(code, game);
    void go(code, "new");
  };

  /** changle.ca/tv opens a table of its own and holds its code up. Its sound and the whole screen are had inside this tap. */
  const beScreen = () => {
    unlockAudio();
    fillScreen();
    setGoing("tv");
    afterTap(() => {
      onClose();
      navigate("/tv");
    });
  };

  const enter = (
    <div className="sit-code">
      <h3 className="field-label">{join ? (zh ? "朋友的桌号" : "Your friend's table code") : ui("haveCode")}</h3>
      <div className="sit-row">
        <CodeBoxes id="online-code" label={zh ? "四位桌号" : "Four-letter table code"} onCode={sit} />
        {onScan && (
          <button type="button" className="join-scan" onClick={onScan}>
            <ScanLine size={24} aria-hidden="true" />
            {zh ? "扫码" : "Scan"}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={join ? (zh ? "入座" : "Take a seat") : g ? (zh ? `开一桌${g.name.zh}` : `Open a ${g.name.en} table`) : ui("onlineTitle")}
      gel={g?.gel}
      art={<div className="join-art" aria-hidden="true"><Art name={g?.id ?? "join"} eager /></div>}
    >
      <div className="join" data-going={going} inert={!!going} aria-busy={!!going}>
        {last && (
          <button type="button" className="sit-back" onClick={() => sit(last.code, "back")}>
            <Seated info={last.info} />
            <span>
              <strong>{zh ? `回到 ${last.code} 桌` : `Back to table ${last.code}`}</strong>
              <small>{seatedLine(last.info, lang)}</small>
            </span>
            <ChevronRight size={20} aria-hidden="true" />
            <Tick />
          </button>
        )}
        {join && enter}
        {join ? (
          <>
            <button type="button" className="mode-btn join-open" onClick={start}>
              <Plus size={22} aria-hidden="true" />
              <span>
                <strong>{ui("openTable")}</strong>
                <small>{zh ? "朋友扫码就能坐下，各用各的手机" : "Friends scan the code and sit down, each on their own phone"}</small>
              </span>
              <Tick />
            </button>
            <button type="button" className="mode-btn join-tv" onClick={beScreen}>
              <Tv size={22} aria-hidden="true" />
              <span>
                <strong>{zh ? "这台当大屏幕" : "Use this as the big screen"}</strong>
                <small>{apple() ? (zh ? "电视、电脑、手机都行，手机用 AirPlay" : "A TV, a computer, or a phone with AirPlay") : zh ? "电视、电脑、手机都行，手机先投屏" : "A TV, a computer, or a phone you cast"}</small>
              </span>
              <Tick />
            </button>
          </>
        ) : (
          <>
            <p className="hint">{zh ? "朋友扫码就能坐下，各用各的手机。不在一起，开着微信语音也能玩。" : "Friends scan the code and sit down, each on their own phone. Playing apart? Keep a call open."}</p>
            <button type="button" className="btn btn-primary btn-lg btn-block join-open" onClick={start}>
              {ui("openTable")}
              <Tick />
            </button>
          </>
        )}
        {!join && enter}
      </div>
    </Sheet>
  );
}
