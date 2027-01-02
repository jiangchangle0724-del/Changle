import { Crown, Plus, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { Lang } from "../i18n";
import { cardRoom, type Tongue } from "../shared/tongue";
import { Button, Pill, Sheet, Tabs } from "../ui";
import { TruthAiForm, type AiDeal } from "./TruthAiSheet";
import { OWN_MAX, type OwnCard } from "./truthRules";
import "./TruthDare.css";

type Kind = "truth" | "dare";

/**
 * 加题: more cards for this table, dealt before the built-in ones. 自己写: on one phone they are listed
 * and kept on the phone; online each phone drops its own into the pile, unseen and unsigned, like
 * slips of paper in a hat, and nobody is dealt one they wrote. Either way a card is put into the other
 * language too (lib/tongues.ts), and whoever wrote it sees how it reads there. AI 出题 (one phone, while
 * it's on): ten at a time, for this game only.
 */
export function TruthOwn({
  open,
  onClose,
  lang,
  onAdd,
  list,
  onRemove,
  heart = false,
  counts,
  last,
  onClear,
  ai,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  onAdd: (kind: Kind, text: string) => void;
  /** one phone: the cards themselves */
  list?: OwnCard[];
  onRemove?: (id: string) => void;
  /** only 走心 is being dealt: what they write now comes up, what they wrote before waits */
  heart?: boolean;
  /** online: how many are waiting, and how many of them this phone wrote */
  counts?: { truth: number; dare: number; mine: number };
  /** online: the last card this phone wrote, in the other language, once that has come */
  last?: { too: string; lang: Tongue } | null;
  /** online, the host: empty the pile */
  onClear?: () => void;
  /** one phone: AI cards, while they're on */
  ai?: AiDeal;
}) {
  const zh = lang === "zh";
  const [kind, setKind] = useState<Kind>("truth");
  const [text, setText] = useState("");
  const [added, setAdded] = useState(0);
  const [by, setBy] = useState<"own" | "ai">("own");
  /** what an AI does is the members' (docs/membership.md): for anyone else their own cards come first */
  const members = ai?.off === "limit" || ai?.left === 0;
  // the quicker way first: ten from the AI with one tap, or the list once they've written some
  const aiFirst = !!ai && !members && !list?.length;
  useEffect(() => {
    if (open) setBy(aiFirst ? "ai" : "own");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (!added) return;
    const id = window.setTimeout(() => setAdded(0), 1800);
    return () => window.clearTimeout(id);
  }, [added]);

  const total = list ? list.length : counts ? counts.truth + counts.dare : 0;
  const full = total >= OWN_MAX;
  const words = text.replace(/\s+/g, " ").trim();
  /** (half as many in Chinese: an English card with a Chinese word put in at the end can be over) */
  const long = words.length > cardRoom(words);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!words || full || long) return;
    onAdd(kind, words);
    setText("");
    setAdded(Date.now());
  };
  const label = (k: Kind) => (k === "truth" ? (zh ? "真心话" : "Truth") : zh ? "大冒险" : "Dare");

  const form = (
      <form className="own-form" onSubmit={submit}>
        <p className="own-lead">
          {heart
            ? zh
              ? "现在只玩走心：新写的先抽，之前写的先留着，关了走心再抽。"
              : "Right now it's only from the heart. New cards come up first. The ones from before wait until you turn it off."
            : list
            ? zh
              ? "你们自己出的题先抽，抽完再抽题库里的。题存在这台手机上，下次打开还在。"
              : "Your own cards come up first. This phone keeps them for next time."
            : zh
              ? "每个人都能往牌堆里放题，谁也看不到是谁出的。大家出的先抽，不会抽到自己出的那张。"
              : "Anyone can add cards. Nobody knows who wrote them. They come up first, but never for the person who wrote them."}
        </p>
        <Tabs
          variant="segmented"
          label={zh ? "出哪种题" : "Kind of card"}
          value={kind}
          onChange={setKind}
          items={[
            { key: "truth", label: label("truth") },
            { key: "dare", label: label("dare") },
          ]}
        />
        <label className="field">
          <input
            value={text}
            maxLength={cardRoom(text)}
            enterKeyHint="done"
            autoComplete="off"
            aria-label={label(kind)}
            placeholder={
              kind === "truth"
                ? zh
                  ? "一个你一直想问大家的问题"
                  : "A question you really want to ask"
                : zh
                  ? "一件你想看别人做的事"
                  : "Something you want to see someone do"
            }
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <Button type="submit" tone="primary" block icon={Plus} disabled={!words || full || long}>
          {added ? (zh ? "放进去了，再来一张" : "Added. One more?") : zh ? "放进牌堆" : "Add this card"}
        </Button>
        {long && <p className="own-lead">{zh ? `太长了，有中文的最多 ${cardRoom(words)} 个字。` : `Too long. A card with Chinese in it takes ${cardRoom(words)} characters at most.`}</p>}
        {full && <p className="own-lead">{zh ? `最多 ${OWN_MAX} 张，先抽掉一些再加。` : `You can add ${OWN_MAX} cards at most. Play some of them first.`}</p>}
        {last && (
          <p className="own-also" aria-live="polite">
            {last.lang === "en" ? (zh ? "看英文的朋友会看到：" : "In English it says: ") : zh ? "看中文的朋友会看到：" : "In Chinese it says: "}
            <b lang={last.lang}>{last.too}</b>
          </p>
        )}

        {counts && (
          <p className="own-count" aria-live="polite">
            {zh
              ? `牌堆里有大家出的 ${counts.truth} 张真心话、${counts.dare} 张大冒险${counts.mine ? `，其中 ${counts.mine} 张是你出的` : ""}。`
              : `Added so far: ${counts.truth} ${counts.truth === 1 ? "truth" : "truths"} and ${counts.dare} ${counts.dare === 1 ? "dare" : "dares"}${counts.mine ? `. You wrote ${counts.mine} of them` : ""}.`}
          </p>
        )}
        {onClear && total > 0 && (
          <Button tone="quiet" block onClick={onClear}>
            {zh ? "清空大家出的题" : "Delete all added cards"}
          </Button>
        )}

        {list && (
          <ul className="own-list">
            {list.length === 0 && <li className="own-empty">{zh ? "还没有自己出的题。" : "No cards of your own yet."}</li>}
            {list.map((c) => (
              <li key={c.id} className="own-row" data-kind={c.k}>
                <Pill>{label(c.k)}</Pill>
                <span className="own-text">
                  {c.text}
                  {c.too && <small lang={c.lang === "zh" ? "en" : "zh"}>{c.too}</small>}
                </span>
                <Button tone="icon" icon={X} label={zh ? `删掉：${c.text}` : `Remove: ${c.text}`} onClick={() => onRemove?.(c.id)} />
              </li>
            ))}
          </ul>
        )}
      </form>
  );

  return (
    <Sheet open={open} onClose={onClose} lang={lang} title={zh ? "加题" : "Add cards"}>
      {ai ? (
        <div className="own-ways">
          <Tabs
            label={zh ? "谁来出题" : "Who writes them"}
            value={by}
            onChange={setBy}
            items={
              members
                ? [
                    { key: "own", label: zh ? "自己写" : "Write your own" },
                    { key: "ai", label: <span className="own-members">{zh ? "AI 出题" : "AI cards"}<Crown aria-label={zh ? "会员专用" : "for members"} /></span> },
                  ]
                : [
                    { key: "ai", label: zh ? "AI 出题" : "AI cards" },
                    { key: "own", label: zh ? "自己写" : "Write your own" },
                  ]
            }
          />
          {by === "ai" ? <TruthAiForm lang={lang} {...ai} /> : form}
        </div>
      ) : (
        form
      )}
    </Sheet>
  );
}
