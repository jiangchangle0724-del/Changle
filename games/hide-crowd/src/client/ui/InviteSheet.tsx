// 叫人来: from an empty seat in the lobby, the way in for whoever isn't here yet: a code their camera
// scans across the table, or the link, sent or copied.
import { useState } from "preact/hooks";
import { joinUrl } from "../base";
import { inWeChat } from "../device";
import { t } from "../i18n";
import { track } from "../track";
import { Icon, Sheet } from "./chrome";
import { Qr } from "./Qr";

export function InviteSheet(props: { open: boolean; onClose: () => void; code: string; table: string | null }) {
  const link = joinUrl(props.code, props.table);
  const sent = `${link}?from=friend`;
  const code = props.table ?? props.code;
  const [copied, setCopied] = useState(false);
  // (WeChat's pages have no share sheet, whatever they say: its own ··· menu sends this page)
  const weChat = inWeChat();
  const canSend = !weChat && typeof navigator.share === "function";
  const share = async () => {
    try {
      await navigator.share({ title: t("title"), text: t("inviteText", { code }), url: sent });
      track("share", "net");
    } catch {
      // (closed the share sheet)
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sent);
    } catch {
      // (an older browser: a hidden field, selected and copied)
      const field = document.createElement("textarea");
      field.value = sent;
      field.readOnly = true;
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      document.execCommand("copy");
      field.remove();
    }
    track("share", "net");
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1_800);
  };
  return (
    <Sheet open={props.open} title={t("invite")} onClose={props.onClose}>
      <div class="invite">
        <Qr text={link} />
        <div class="invite-side">
          <p class="invite-code">
            <span>{t(props.table ? "table" : "room")}</span>
            <b class="code">{code}</b>
          </p>
          <p class="sheet-text">{t(weChat ? "inviteWeChat" : "inviteHint")}</p>
          <div class="invite-actions">
            {canSend && (
              <button type="button" class="btn btn-primary" onClick={share}>
                <Icon name="share" size={18} />
                {t("inviteSend")}
              </button>
            )}
            <button type="button" class={`btn ${canSend ? "btn-quiet" : "btn-primary"}`} onClick={copy}>
              {copied && <Icon name="check" size={18} />}
              {t(copied ? "copied" : "copyLink")}
            </button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
