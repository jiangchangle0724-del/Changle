import { useCallback, useState } from "react";
import type { Lang } from "../i18n";
import { withLink } from "../lib/passOn";
import { track } from "../lib/track";
import { inviteLink } from "./config";

export const canShare = () => typeof navigator !== "undefined" && typeof navigator.share === "function";

/** Copy text, on old browsers and inside chat apps too. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    // (while a sheet of ui/Sheet is up, only what is inside it can be selected)
    (document.querySelector("dialog[open]") ?? document.body).appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      /* the link is on screen to copy by hand */
    }
    ta.remove();
    return ok;
  }
}

/** Calling people to a table: the phone's own share sheet, or the link copied (`copied` for a moment). */
export function useInvite(code: string, lang: Lang) {
  const [copied, setCopied] = useState(false);
  const link = inviteLink(code, "friend");
  const words = lang === "zh" ? `来坐 ${code} 这桌，点开就能玩` : `Sit down at table ${code}. Open the link and play`;
  const copy = useCallback(async () => {
    if (!(await copyText(`${words} ${link}`))) return;
    track("share", "invite", "net");
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }, [link, words]);
  const share = useCallback(async () => {
    if (!canShare()) return copy();
    try {
      await navigator.share(withLink(words, link));
      track("share", "invite", "net");
    } catch {
      /* closed the share sheet */
    }
  }, [copy, link, words]);
  return { link, copied, copy, share };
}
