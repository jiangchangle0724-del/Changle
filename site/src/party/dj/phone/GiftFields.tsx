/**
 * 点给谁 (Steve on Dec 2: "点歌时写一句话、点给谁…再加一个生日模式"): under the song being asked for, who
 * it's for and a line to them, both left out if they like; a few ready lines, and the 🎂 that makes it
 * a birthday song (cake and confetti on the TV, every phone lit when it plays). Sent with the song,
 * then cleared.
 */
import { Gift as GiftIcon, X } from "lucide-react";
import { useState } from "react";
import { GIFT } from "../../../shared/dj/types";

export type Gift = { to: string; note: string; bday: boolean };
export const NO_GIFT: Gift = { to: "", note: "", bday: false };

/** what goes with a song asked for: only what they filled in */
export const giftOf = (g: Gift) => ({ ...(g.to.trim() ? { to: g.to.trim() } : {}), ...(g.note.trim() ? { note: g.note.trim() } : {}), ...(g.bday ? { bday: true } : {}) });

const READY: { k: string; zh: string; en: string; bday?: true }[] = [
  { k: "🎂", zh: "生日快乐！", en: "Happy birthday!", bday: true },
  { k: "❤️", zh: "这首送给你", en: "This one's for you" },
  { k: "🍻", zh: "干杯！", en: "Cheers!" },
  { k: "🎉", zh: "一起嗨起来！", en: "Let's go!" },
];

export function GiftFields({ gift, set, zh, disabled }: { gift: Gift; set: (g: Gift) => void; zh: boolean; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const has = !!(gift.to.trim() || gift.note.trim() || gift.bday);
  if (!open)
    return has ? (
      <span className="djk-gift-set">
        <button type="button" className="djk-gift-sum" onClick={() => setOpen(true)} disabled={disabled}>
          <span aria-hidden="true">{gift.bday ? "🎂" : "🎁"}</span>
          <span className="djk-gift-sum-t">
            {gift.to.trim() ? (zh ? `点给 ${gift.to.trim()}` : `For ${gift.to.trim()}`) : zh ? "点给大家" : "For everyone"}
            {gift.note.trim() && <small>{gift.note.trim()}</small>}
          </span>
        </button>
        <button type="button" className="djk-gift-x" aria-label={zh ? "不点给谁了" : "No dedication"} onClick={() => set(NO_GIFT)}>
          <X size={18} aria-hidden="true" />
        </button>
      </span>
    ) : (
      <button type="button" className="djk-gift-open" onClick={() => setOpen(true)} disabled={disabled}>
        <GiftIcon size={18} aria-hidden="true" />
        {zh ? "点给谁、说一句（可不填）" : "Dedicate it, add a line (optional)"}
      </button>
    );
  return (
    <fieldset className="djk-gift">
      <legend className="djk-gift-head">
        <GiftIcon size={18} aria-hidden="true" />
        {zh ? "点给谁" : "Dedicate it"}
        <button type="button" className="djk-gift-done" onClick={() => setOpen(false)}>
          {zh ? "好了" : "Done"}
        </button>
      </legend>
      <input
        className="djk-req-input"
        type="text"
        value={gift.to}
        maxLength={GIFT.to}
        placeholder={zh ? "点给谁（名字）" : "Who it's for (a name)"}
        aria-label={zh ? "点给谁" : "Who it's for"}
        autoComplete="off"
        enterKeyHint="next"
        onChange={(e) => set({ ...gift, to: e.target.value })}
        disabled={disabled}
      />
      <input
        className="djk-req-input"
        type="text"
        value={gift.note}
        maxLength={GIFT.note}
        placeholder={zh ? "说一句，电视上大字显示" : "A line, big on the TV"}
        aria-label={zh ? "说一句" : "A line to them"}
        autoComplete="off"
        enterKeyHint="done"
        onChange={(e) => set({ ...gift, note: e.target.value })}
        disabled={disabled}
      />
      <span className="djk-gift-ready" role="group" aria-label={zh ? "现成的话" : "Ready lines"}>
        {READY.map((r) => {
          const on = r.bday ? gift.bday : gift.note === (zh ? r.zh : r.en);
          return (
            <button
              key={r.k}
              type="button"
              className="djk-gift-chip"
              aria-pressed={on}
              disabled={disabled}
              onClick={() => {
                const line = zh ? r.zh : r.en;
                if (r.bday) set({ ...gift, bday: !gift.bday, note: !gift.bday && !gift.note.trim() ? line : gift.note });
                else set({ ...gift, note: on ? "" : line });
              }}
            >
              <span aria-hidden="true">{r.k}</span>
              {r.bday ? (zh ? "生日歌" : "Birthday") : zh ? r.zh : r.en}
            </button>
          );
        })}
      </span>
    </fieldset>
  );
}
