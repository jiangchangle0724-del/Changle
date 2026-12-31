import { KeyRound } from "lucide-react";
import { useEffect, useState } from "react";
import type { Lang } from "../i18n";
import { setJoinVia } from "../lib/track";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import type { GameId } from "../games/registry";
import { queueGame } from "./config";
import { goToTable, loadRoom } from "./door";
import { readScan } from "./scan";
import { Viewfinder } from "./Viewfinder";

const LOOKING = { zh: "把桌上的二维码放进框里", en: "Fit the table's QR code in the frame" };
const FOREIGN = { zh: "这不是 changle.ca 的二维码", en: "That QR code isn't from changle.ca" };

/**
 * Scan to join (Steve 2026-11-25: beside the key on the home page). The first table the camera reads is
 * joined, as if its link had been tapped. The camera stops when the sheet closes.
 */
export function ScanSheet({ open, onClose, onTypeCode, lang, carry }: { open: boolean; onClose: () => void; onTypeCode: () => void; lang: Lang; /** the game to put up there, for whoever turns out to be its host (a TV's own table) */ carry?: GameId }) {
  const zh = lang === "zh";
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (open) loadRoom().catch(() => {});
  }, [open]);
  const read = (text: string) => {
    const what = readScan(text, window.location.origin);
    if (!what) return FOREIGN;
    if (what.kind === "table") {
      setJoinVia("scan");
      if (carry) queueGame(what.code, carry);
      void goToTable(what.code);
    } else window.location.assign(what.href);
    return true as const;
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      title={zh ? "扫码入座" : "Scan to join"}
      category="online"
      footer={
        <Button tone={blocked ? "primary" : "quiet"} block icon={KeyRound} onClick={onTypeCode}>
          {zh ? "输入桌号" : "Type the code"}
        </Button>
      }
    >
      <Viewfinder on={open} looking={LOOKING} onText={read} onBlocked={setBlocked} />
    </Sheet>
  );
}
