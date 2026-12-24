import { X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Mode } from "../data/prompts";
import type { Lang } from "../i18n";
import { haptic, sfx } from "../lib/sfx";
import { Button, Sheet, Tabs } from "../ui";
import { leadOf, sizeOf, Stock } from "./PromptCard";
import { CARD_ROOM, roomTaken } from "../shared/prompts";
import { OWN_MAX, tidyOwn, type OwnPrompt } from "./promptsRules";
import "./PromptOwn.css";

/**
 * 自己出题: the table writes its own cards, straight onto one. It drops into the deck and comes up
 * before long. On one phone they're listed, and stay on it for the next night; online each phone drops
 * its own in, unseen and unsigned. In 谁干的 (`deed`) it's something they've done, in their own words: one,
 * and the sheet closes.
 */
export function PromptOwn({
  open,
  onClose,
  lang,
  sound,
  mode,
  deed = false,
  list = [],
  pile,
  onAdd,
  onRemove,
  onClear,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  sound: boolean;
  /** the game that's on */
  mode: Mode;
  deed?: boolean;
  onAdd: (mode: Mode, text: string) => void;
  /** one phone: the cards so far */
  list?: OwnPrompt[];
  onRemove?: (id: string) => void;
  /** online: how many are waiting, and how many of those this phone wrote */
  pile?: { waiting: number; mine: number };
  /** online, the host: empty the pile */
  onClear?: () => void;
}) {
  const zh = lang === "zh";
  const still = useReducedMotion() ?? false;
  const [kind, setKind] = useState<Mode>(mode);
  const [text, setText] = useState("");
  // a new blank card for each one written
  const [n, setN] = useState(0);
  const pen = useRef<HTMLTextAreaElement>(null);
  // (nothing in it, its card and the picture on it, until it's first opened)
  const [used, setUsed] = useState(open);
  useEffect(() => {
    if (!open) return;
    setUsed(true);
    setKind(mode);
  }, [open, mode]);

  const said = tidyOwn(text, deed);
  const full = (pile ? pile.waiting : list.length) >= OWN_MAX;
  const add = () => {
    if (!said || full) return;
    onAdd(kind, said);
    if (sound) sfx.cardSlide();
    haptic(12);
    setText("");
    setN((k) => k + 1);
    if (deed) return onClose();
    // the next one can be typed straight away: the keyboard stays up
    window.setTimeout(() => pen.current?.focus({ preventScroll: true }), 0);
  };
  const like = {
    never: zh ? "把手机掉进马桶" : "dropped my phone in the toilet",
    likely: zh ? "忘记自己的生日" : "forget their own birthday",
  };
  const lead = leadOf(deed ? "who" : kind, lang);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      gel={deed ? "var(--gel-blue)" : "var(--gel-aqua)"}
      title={deed ? (zh ? "自己写一件" : "In your own words") : zh ? "自己出题" : "Write your own"}
      // (at the sheet's foot, over the keyboard: under the card it was behind it, on an iPhone 18 Pro)
      footer={
        <Button tone="primary" size="lg" block disabled={!said || full} onClick={add}>
          {deed ? (zh ? "就交这件" : "Hand it in") : zh ? "放进牌堆" : "Into the deck"}
        </Button>
      }
    >
      {(used || open) && <div className="po">
        {!deed && <Tabs
          variant="segmented"
          label={zh ? "写给哪种玩法" : "For which game"}
          value={kind}
          onChange={setKind}
          items={[
            { key: "never", label: zh ? "我从来没有" : "Never have I ever" },
            { key: "likely", label: zh ? "谁最有可能" : "Most likely to" },
          ]}
        />}
        <div className="pd-deck po-deck">
          <AnimatePresence initial={false}>
            <motion.div
              key={n}
              className="pd-layer"
              initial={still ? { opacity: 0 } : { opacity: 0, y: -24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
              exit={still ? { opacity: 0 } : { opacity: 0, y: 150, scale: 0.7, rotate: -7, transition: { duration: 0.32, ease: [0.5, 0, 0.8, 0.4] } }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
            >
              <Stock look="own">
                <div className="pd-face" onClick={() => pen.current?.focus()}>
                  <p className="pd-lead">{lead}</p>
                  <textarea
                    ref={pen}
                    className="pd-text po-pen"
                    data-size={Math.max(3, sizeOf(text || like[kind]))}
                    value={text}
                    rows={2}
                    maxLength={2 * CARD_ROOM}
                    enterKeyHint="done"
                    autoComplete="off"
                    aria-label={lead}
                    placeholder={like[kind]}
                    onChange={(e) => setText(e.target.value.replace(/\n/g, ""))}
                    onKeyDown={(e) => {
                      // (Enter picks a word while typing Chinese)
                      if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                      e.preventDefault();
                      add();
                    }}
                  />
                  <span className={`po-room tabular${roomTaken(text) > CARD_ROOM ? " is-over" : ""}`} aria-hidden="true">
                    {roomTaken(text)} / {CARD_ROOM}
                  </span>
                </div>
              </Stock>
            </motion.div>
          </AnimatePresence>
        </div>
        <p className="po-note" role="status">
          {deed
            ? zh
              ? "你真干过的事。谁也看不到是你写的"
              : "Something you've really done. Nobody sees who wrote it"
            : full
            ? zh
              ? `最多 ${OWN_MAX} 张，删掉几张再写`
              : `${OWN_MAX} is the most. Take a few out first.`
            : n > 0
              ? zh
                ? "放进去了，很快就会抽到"
                : "It's in. It'll come up before long"
              : pile
                ? zh
                  ? "谁也看不到是谁写的"
                  : "Nobody sees who wrote it"
              : zh
                ? "写完就能抽到，存在这台手机上，下次还在"
                : "They come up tonight, and stay on this phone for next time"}
        </p>
        {pile && pile.waiting > 0 && (
          <p className="po-note tabular">{zh ? `牌堆里有大家写的 ${pile.waiting} 张${pile.mine ? `，${pile.mine} 张是你的` : ""}` : `${pile.waiting} from the table in the deck${pile.mine ? `, ${pile.mine} of them yours` : ""}`}</p>
        )}
        {onClear && !!pile?.waiting && (
          <Button tone="quiet" block onClick={onClear}>
            {zh ? "清空大家写的" : "Clear the table's cards"}
          </Button>
        )}
        {list.length > 0 && (
          <ul className="po-list" aria-label={zh ? "你们写过的" : "Yours so far"}>
            {[...list].reverse().map((c) => (
              <li key={c.id}>
                <span>
                  <small>{c.mode === "never" ? (zh ? "我曾经" : "Never have I ever") : zh ? "谁最有可能" : "Most likely to"}</small>
                  {c.text}
                </span>
                <Button tone="icon" icon={X} label={zh ? `删掉：${c.text}` : `Remove: ${c.text}`} onClick={() => onRemove?.(c.id)} />
              </li>
            ))}
          </ul>
        )}
      </div>}
    </Sheet>
  );
}
