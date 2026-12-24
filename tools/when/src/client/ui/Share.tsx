// Passing a gathering on: the invitation, how far it has got, a nudge for whoever is still to
// answer, and the result once the time is set. One sheet for them all, with one main button: the phone's own share sheet
// where it has one, copying the words where it doesn't (WeChat, a computer). The link, a picture
// and a code to scan stand under it.
import type { Lang, Tone } from "../../engine";
import { copyText } from "../api";
import { t } from "../i18n";
import { passed, track } from "../track";
import type { Activity } from "../../engine";
import { CopyButton, IconCheck, IconCopy, IconPicture, IconQr, inWeChat, Qr, Sheet, useLang } from "./common";
import { useWords, WordsBubble } from "./Words";
import { Ellipsis, Link, Send } from "lucide-preact";
import { useEffect, useState } from "preact/hooks";

const canShare = (): boolean => typeof navigator.share === "function" && !inWeChat();

/**
 * `write`: the words, with the link as it is to be passed on. `whole`: the words are what's to be
 * passed on, so the phone's share sheet gets them, not the link alone. `lead`: a line under the
 * title; `which`: there are two things to say, and this is the one or the other. `onPicture` (where there's a
 * picture of it) and `onQr` open those sheets instead.
 */
export function ShareSheet({ title, lead, which, name, link, write, whole = false, onPicture, onQr, onClose }: { title: string; lead?: string; which?: { label: string; on: boolean; go: () => void }[]; name: string; link: string; write: (tone: Tone, lang: Lang, pick: number) => string; whole?: boolean; onPicture?: () => void; onQr: () => void; onClose: () => void }) {
  useLang();
  const words = useWords(write);
  const [copied, setCopied] = useState<"words" | "link" | "failed" | null>(null);
  useEffect(() => {
    if (copied === null || copied === "failed") return;
    const timer = setTimeout(() => setCopied(null), 2200);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async (what: "words" | "link") => {
    const done = await copyText(what === "words" ? words.text : passed(link, "friend"));
    setCopied(done ? what : "failed");
    if (done) track("share");
  };
  const send = async () => {
    try {
      // the link alone, or the words with the link in them: WeChat's place in an iPhone's share sheet takes a link, or words, not both
      await navigator.share(whole ? { text: words.text } : { title: name, url: passed(link, "friend") });
      track("share");
    } catch (error) {
      // they closed the phone's share sheet; anything else, and the words can still be copied
      if ((error as Error)?.name !== "AbortError") void copy("words");
    }
  };
  const byPhone = canShare();
  return (
    <Sheet
      title={title}
      onClose={onClose}
      class="sheet-share"
      footer={
        // under the thumb however long the words are
        <>
          {byPhone ? (
            <button type="button" class="btn btn-ink btn-block btn-lg" onClick={() => void send()}>
              <Send size={20} strokeWidth={2.4} aria-hidden="true" focusable="false" />
              {t("shareSend")}
            </button>
          ) : (
            <button type="button" class="btn btn-ink btn-block btn-lg" onClick={() => void copy("words")}>
              {copied === "words" ? <IconCheck /> : <IconCopy size={20} />}
              <span aria-live="polite">{t(copied === "words" ? "sharePaste" : "shareCopy")}</span>
            </button>
          )}
          {inWeChat() && (
            <p class="hint share-dots">
              {t("shareDotsA")}
              <i>
                <Ellipsis size={16} strokeWidth={3} aria-hidden="true" focusable="false" />
              </i>
              {t("shareDotsB")}
            </p>
          )}
        </>
      }
    >
      {lead && <p class="lead">{lead}</p>}
      {which && (
        <div class="seg" role="group" aria-label={title}>
          {which.map(({ label, on, go }) => (
            <button key={label} type="button" aria-pressed={on} onClick={go}>
              {label}
            </button>
          ))}
        </div>
      )}
      <WordsBubble words={words} />
      {copied === "failed" && (
        <div ref={(el) => el?.scrollIntoView({ block: "nearest" })}>
          <CopyButton text={words.text} label={t("copyWords")} manual />
        </div>
      )}
      <div class="tiles">
        <button type="button" class="tile" onClick={() => void copy(byPhone ? "words" : "link")}>
          {copied === (byPhone ? "words" : "link") ? <IconCheck size={24} /> : byPhone ? <IconCopy size={24} /> : <Link size={24} strokeWidth={2} aria-hidden="true" focusable="false" />}
          <span aria-live="polite">{copied === (byPhone ? "words" : "link") ? t("copied") : t(byPhone ? "copyWords" : "copyLink")}</span>
        </button>
        {onPicture && (
          <button type="button" class="tile" onClick={onPicture}>
            <IconPicture size={24} />
            {t("shareAsPicture")}
          </button>
        )}
        <button type="button" class="tile" onClick={onQr}>
          <IconQr size={24} />
          {t("shareAsQr")}
        </button>
      </div>
    </Sheet>
  );
}

/** A code for whoever is in the same room, with the gathering's own dish in its middle. */
export function QrSheet({ link, activity, onClose }: { link: string; activity: Activity; onClose: () => void }) {
  useLang();
  return (
    <Sheet title={t("qrTitle")} onClose={onClose}>
      <Qr text={passed(link, "qr")} label={t("qr")} activity={activity} />
      <p class="lead center">{t("qrNote")}</p>
    </Sheet>
  );
}
