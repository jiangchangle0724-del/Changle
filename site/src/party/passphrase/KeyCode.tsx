import { Sheet } from "../../components/Sheet";
import { sfx } from "../../lib/sfx";
import { useQr } from "../../online/qr";

/**
 * One phone in the middle of the table, and the two captains with the key on theirs: they scan this once a game
 * (keycode.ts, KeyPage.tsx). Nobody looks away while a captain thinks, which takes a minute or two every turn.
 * `onHere`: they have no phone with them, and look at this one (HoldKey.tsx).
 */
export function KeyCode({ open, onClose, onHere, link, who, zh, gel }: { open: boolean; onClose: () => void; onHere: () => void; link: string; /** the captains, by name (none written: none) */ who: string[]; zh: boolean; gel?: string }) {
  const qr = useQr(link);
  const names = who.filter(Boolean);
  return (
    <Sheet open={open} onClose={onClose} gel={gel} title={zh ? "队长扫一下" : "Captains, scan this"}>
      <div className="psp-code">
        <div className="psp-qr" role="img" aria-label={zh ? "这局底牌的二维码" : "The code for this game's key"} dangerouslySetInnerHTML={{ __html: qr }} />
        <p>
          {names.length > 0 && <b>{names.join(zh ? "、" : " and ")}</b>}
          {zh ? "底牌就到你自己手机上，别人不许扫。" : "The key opens on your own phone. Nobody else may scan it."}
        </p>
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => (sfx.tap(), onClose())}>
          {zh ? "扫好了" : "Got it"}
        </button>
        <button type="button" className="btn btn-ghost btn-block" onClick={() => (sfx.tap(), onHere())}>
          {zh ? "不扫，就在这部手机上看" : "Look at it on this phone instead"}
        </button>
      </div>
    </Sheet>
  );
}
