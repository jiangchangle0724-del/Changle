/**
 * 收款码 on the screens (2026-12-02, Steve's seventh of eight; the ledger keeps the text inside it:
 * paycode.ts, changes.ts). On a transfer to someone who has one, their code drawn again, big, to
 * scan with another phone, long-press in WeChat or save, and to open in its app when it is a link;
 * in 每个人, a person's code put on from a picture of it (read on the phone: qrread.ts), changed or
 * taken off. A 查看链接 never has it.
 */
import QRCode from "qrcode";
import { Download, ExternalLink, ImagePlus, QrCode, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { Button } from "../ui/Button";
import type { Ledger, Member } from "./core";
import { codeKind, type CodeKind } from "./paycode";
import { readQr } from "./qrread";
import { inWeChat } from "./share";
import { record } from "./syncing";
import { say, type Word } from "./words";

/** Each kind's words: its name, how to pay with it from this phone, and its app's button (WeChat's code is only scanned). */
const KINDS: Record<CodeKind, { name: Word; how: Word; open: Word | null }> = {
  wechat: { name: "codeWechat", how: "codeHowWechat", open: null },
  alipay: { name: "codeAlipay", how: "codeHowAlipay", open: "codeOpenAlipay" },
  unionpay: { name: "codeUnionpay", how: "codeHowUnionpay", open: "codeOpenUnionpay" },
  paypal: { name: "codePaypal", how: "codeHowPaypal", open: "codeOpenPaypal" },
};

/** The code as a picture: night on paper with paper all round it (a scanner needs the quiet edge), as a PNG so WeChat can read it on a long press and it can be saved. */
function usePicture(code: string, width: number): string | null {
  const [picture, setPicture] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    if (!code) {
      setPicture(null);
      return;
    }
    const style = getComputedStyle(document.documentElement);
    QRCode.toDataURL(code, { errorCorrectionLevel: "M", margin: 4, width, color: { dark: style.getPropertyValue("--color-bg").trim(), light: style.getPropertyValue("--color-paper").trim() } })
      .then((made) => live && setPicture(made))
      .catch(() => live && setPicture(null));
    return () => {
      live = false;
    };
  }, [code, width]);
  return picture;
}

/** Whose code it is, as a caption and as the picture's name. */
const codeOf = (member: Member, kind: CodeKind, me: string | undefined, lang: Lang) =>
  member.id === me ? say(lang, "codeOfYou", { kind: say(lang, KINDS[kind].name) }) : say(lang, "codeOf", { who: member.name, kind: say(lang, KINDS[kind].name) });

/**
 * Someone's 收款码 on a transfer to them: big enough to scan from another phone, how to pay with it
 * from this one, and its app's own link to open when it is one (WeChat's isn't: it is scanned).
 */
export function PayCodeShow({ member, me, lang }: { member: Member; me: string | undefined; lang: Lang }) {
  const code = member.code ?? "";
  const kind = codeKind(code);
  const picture = usePicture(code, 720);
  if (!kind) return null;
  const { how, open } = KINDS[kind];
  const named = codeOf(member, kind, me, lang);
  return (
    <figure className="split-code">
      <figcaption className="split-pay-label">{named}</figcaption>
      <div className="split-qr split-code-picture">{picture && <img src={picture} alt={named} />}</div>
      <p className="split-note">{say(lang, how)}</p>
      <div className="split-code-acts">
        {open && (
          <a className="ui-button ui-button-quiet ui-button-sm" href={code} target="_blank" rel="noopener noreferrer">
            <span className="ui-button-content">
              <ExternalLink aria-hidden="true" />
              {say(lang, open)}
            </span>
          </a>
        )}
        {/* (WeChat saves nothing by a tap; there the code is pressed, as `how` says) */}
        {picture && !inWeChat() && (
          <a className="ui-button ui-button-quiet ui-button-sm" href={picture} download={say(lang, "codeFile", { who: member.name })}>
            <span className="ui-button-content">
              <Download aria-hidden="true" />
              {say(lang, "codeSave")}
            </span>
          </a>
        )}
      </div>
    </figure>
  );
}

/**
 * A person's 收款码 in 每个人 (and their own, on a transfer to them that has none): put on from a
 * picture of it, changed, or taken off. A picture with no code in it, or a code of another kind,
 * says so and changes nothing.
 */
export function PayCodeSet({ ledger, member, me, lang, invite = false }: { ledger: Ledger; member: Member; me: string | undefined; lang: Lang; invite?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"reading" | "none" | "wrong" | "failed" | null>(null);
  const code = member.code ?? "";
  const kind = codeKind(code);
  const picture = usePicture(code, 240);
  const pick = async (file: File) => {
    setState("reading");
    const read = ((await readQr(file).catch(() => null)) ?? "").trim();
    if (!read) return setState("none");
    if (!codeKind(read)) return setState("wrong");
    setState(read === code || record(ledger.id, { do: "code", member: member.id, code: read }) ? null : "failed");
  };
  const status = state === "reading" ? say(lang, "codeReading") : state === "none" ? say(lang, "codeNone") : state === "wrong" ? say(lang, "codeWrong") : state === "failed" ? say(lang, "notSaved") : "";
  return (
    <div className="split-code-set">
      <input
        ref={input}
        className="ui-visually-hidden"
        type="file"
        accept="image/*"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0];
          // (so the same picture can be chosen again)
          e.target.value = "";
          if (file) void pick(file);
        }}
      />
      {kind ? (
        <div className="split-code-have">
          <span className="split-code-thumb">{picture && <img src={picture} alt="" />}</span>
          <span className="split-code-text">
            <strong>{codeOf(member, kind, me, lang)}</strong>
            <small>{say(lang, "codeNote")}</small>
          </span>
          <span className="split-code-acts">
            <Button tone="quiet" size="sm" icon={ImagePlus} onClick={() => input.current?.click()} disabled={state === "reading"}>
              {say(lang, "codeChange")}
            </Button>
            <Button tone="quiet" size="sm" icon={X} onClick={() => setState(record(ledger.id, { do: "code", member: member.id, code: "" }) ? null : "failed")}>
              {say(lang, "codeRemove")}
            </Button>
          </span>
        </div>
      ) : (
        <>
          <Button tone="quiet" size="sm" icon={QrCode} onClick={() => input.current?.click()} disabled={state === "reading"} aria-busy={state === "reading" || undefined}>
            {say(lang, "codeAdd")}
          </Button>
          {invite && <p className="split-note">{say(lang, "codeAddMine")}</p>}
        </>
      )}
      <p className={`split-note${state && state !== "reading" ? " is-off" : ""}`} role="status">
        {status}
      </p>
    </div>
  );
}
