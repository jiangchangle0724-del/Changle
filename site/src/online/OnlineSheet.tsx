import { Plus, ScanLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Sheet } from "../components/Sheet";
import { GAME_BY_ID, type GameId } from "../games/registry";
import { useStore } from "../store";
import { useAccount } from "../account/AccountContext";
import { Avatar } from "../account/Avatar";
import { Art } from "../ui/Art";
import { useCodeField } from "./codeField";
import { isCode, newCode, queueGame, saveName, savedName, setIntent } from "./config";
import { navigate } from "../router";
import { setJoinVia } from "../lib/track";

/**
 * Sit down at a table. From a game's card: open a table for that game. From the bar's 入座 (`join`): a
 * friend's code or QR first, since that is what most people came for, and a table of your own under it.
 */
export function OnlineSheet({ open, onClose, game, join, onScan }: { open: boolean; onClose: () => void; game?: GameId; join?: boolean; onScan?: () => void }) {
  const { ui, lang } = useStore();
  const zh = lang === "zh";
  const { me, status, openSignIn } = useAccount();
  const [name, setName] = useState(() => savedName() || me?.name.slice(0, 14) || "");
  const { code, ime, field: codeField } = useCodeField();
  const nameRef = useRef<HTMLInputElement>(null);
  const g = game ? GAME_BY_ID[game] : null;

  useEffect(() => {
    if (!open) return;
    setName((n) => n || savedName() || me?.name.slice(0, 14) || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const go = (target: string, create: boolean) => {
    const n = name.trim();
    // the one thing missing: the cursor goes there instead of a button that does nothing
    if (!n) return nameRef.current?.focus();
    saveName(n);
    setIntent({ code: target, create, name: n });
    if (!create) setJoinVia("code");
    if (create && game) queueGame(target, game);
    onClose();
    navigate(`/t/${target}`);
  };

  const who = (
    <div>
      <label className="field-label" htmlFor="online-name">
        {ui("yourName")}
      </label>
      <div className="field">
        {me && <Avatar uid={me.id} name={name || me.name} av={me.av} ac={me.ac} size={30} />}
        <input id="online-name" ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} placeholder={zh ? "桌上怎么叫你" : "What the table calls you"} maxLength={14} autoComplete="nickname" enterKeyHint="done" />
      </div>
      {status === "out" && (
        <button type="button" className="link-btn face-signin" onClick={() => openSignIn()}>
          {zh ? "登录以后，大家在桌上能看到你的头像" : "Sign in so the table sees your photo"}
        </button>
      )}
    </div>
  );
  const enter = (
    <form
      className="join-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (isCode(code)) go(code, false);
      }}
    >
      <label className="field-label" htmlFor="online-code">
        {join ? (zh ? "朋友的桌号" : "Your friend's table code") : ui("haveCode")}
      </label>
      <div className="join-row">
        <div className="field code-field">
          <input
            id="online-code"
            {...codeField}
            placeholder={ui("codePlaceholder")}
            maxLength={4}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            className="code-input"
          />
          <button type="submit" className="btn btn-moon btn-sm" disabled={!isCode(code)}>
            {ui("takeSeat")}
          </button>
        </div>
        {onScan && (
          <button type="button" className="join-scan" onClick={onScan}>
            <ScanLine size={24} aria-hidden="true" />
            {zh ? "扫码" : "Scan"}
          </button>
        )}
      </div>
      {ime && !isCode(code) && (
        <p className="hint code-ime" role="status">
          {zh ? "中文输入法会把字母拼成汉字：切到英文（Mac 按 Shift）再输桌号" : "A Chinese keyboard turns letters into characters: switch to English (Shift on a Mac), then type the code"}
        </p>
      )}
    </form>
  );

  return (
    <Sheet open={open} onClose={onClose} title={join ? (zh ? "入座" : "Take a seat") : ui("onlineTitle")} gel={g?.gel} art={join ? <div className="join-art" aria-hidden="true"><Art name="join" eager /></div> : undefined}>
      <div className="join">
        {!join && <p className="hint">{g ? (zh ? `开一桌${g.name.zh}，每人用自己的手机入座。` : `Open a ${g.name.en} table. Everyone sits down on their own phone.`) : ui("onlineBlurb")}</p>}
        {join ? enter : who}
        {join ? (
          who
        ) : (
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => go(newCode(), true)}>
            {ui("openTable")}
          </button>
        )}
        {join ? (
          <button type="button" className="mode-btn join-open" onClick={() => go(newCode(), true)}>
            <Plus size={22} aria-hidden="true" />
            <span>
              <strong>{ui("openTable")}</strong>
              <small>{zh ? "你来开，发二维码请大家进来，每人用自己的手机" : "Start one, show the QR code, and everyone plays on their own phone"}</small>
            </span>
          </button>
        ) : (
          enter
        )}
        <p className="hint">{ui("onlineVoice")}</p>
      </div>
    </Sheet>
  );
}
