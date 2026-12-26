// 订单留言 (T144): the last of what's written on an order, on its own page and on the shop's cards of it: a tap opens the rest
// (OrderTalk.tsx). Lit while the other's word hasn't been read.
import { readyWords, type Said } from "../../engine/talk";
import { getLang, saidAt, t } from "../i18n";
import { IconNext, IconTalk } from "./common";

/** What was written, in a line: pictures are said to be there, before any words. */
export const inLine = (last: Said): string => (last.ready ? readyWords(last.ready, getLang()) : [last.pics ? t("talkPic") : "", last.words].filter(Boolean).join(" "));

/** `who`: over it, whose word it is; `none`: said in place of words nobody else may read. */
export function TalkStrip({ who, last, fresh, busy = false, none = "", onOpen }: { who: string; last: Said; fresh: boolean; busy?: boolean; none?: string; onOpen: () => void }) {
  return (
    <button type="button" class="talk-strip" data-fresh={fresh ? "" : undefined} aria-busy={busy ? "true" : undefined} onClick={onOpen}>
      <span class="talk-strip-face" aria-hidden="true">
        <IconTalk />
      </span>
      <span class="talk-strip-words">
        <span class="talk-strip-who">
          <strong>{who}</strong>
          <span class="hint">{saidAt(last.at)}</span>
        </span>
        <span class="talk-strip-last" translate={false}>
          {inLine(last) || none}
        </span>
      </span>
      <IconNext size={16} />
    </button>
  );
}
