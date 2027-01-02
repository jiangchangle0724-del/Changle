import { Check, ChevronLeft, ChevronRight, Crown, Image as Picture, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Sheet } from "../../components/Sheet";
import type { Heat } from "../../data/truthDare";
import { BUILT_IN, labelRoom, ours, playSlice, sliceLabel, WIDTHS, widthOf, type Slice } from "../../data/wheel";
import { GROWN, PLAYS } from "../../data/wheelPlays";
import { copyOf, deal, type ReadyId } from "../../data/wheelReady";
import type { T } from "../../i18n";
import { MembersAi } from "../../member/MembersAi";
import { usePenaltyText, useStore } from "../../store";
import { useGameRun } from "../GameRun";
import { GAME_BY_ID } from "../registry";
import { slicesOf, toyFor, toyOf, type Toy } from "./looks";
import { toyPic } from "./pictures";
import { IDEAS, isSame, loadMine, MAX_SAVED, NAME_MAX, ownSlice, PRESETS, presetOf, seasonWheels, SLICES_MAX, storeMine, wheelName, type SavedWheel } from "./presets";
import { mod } from "../../shared/wheelSpin";
import { SendWheel, type Tonight } from "./Send";
import type { Sent } from "./code";
import { SmallWheel } from "./SmallWheel";
import { useWheelAi, type WheelAiOff } from "./wheelAi";
import "./shop.css";
import "./write.css";

/**
 * 命运转盘 · where a table changes its wheel. First a shelf of little wheels: tap one and it's on. The
 * pencil on any of them opens it up: tap a slice on the wheel itself, then tap what it should be, or
 * write it. A wheel changed that way is kept on this phone by itself, and any wheel can be sent to a
 * friend as a picture, a link or a code to scan (Send.tsx). Over the shelf stand the two ways to a wheel nobody has seen yet:
 * everyone puts a slice in (大家来写, Write.tsx), or an AI makes one from a single line (wheelAi.ts).
 */

export type ShopProps = {
  open: boolean;
  onClose: () => void;
  slices: Slice[];
  /** the wheel that's on is this ready-made one */
  ready?: ReadyId | null;
  /** `ready`: which ready-made one it is, if it is one */
  onUse: (list: Slice[], ready?: ReadyId | null) => void;
  /** 大家来写: everyone puts a slice in. Left out where there is nobody to ask */
  onWrite?: () => void;
  /** each on their own phone, or the one phone goes round */
  phones?: "each" | "one";
  heat: Heat;
  onHeat: (h: Heat) => void;
  /** who does what it says: the one who spun, or someone a second spin picks. Left out where the table can't choose */
  doer?: "self" | "fate";
  onDoer?: (d: "self" | "fate") => void;
  /** for the picture of the wheel that's on: who is here, whether they wrote it, how it has gone */
  tonight: Tonight;
};

export function WheelShop({ open, onClose, slices, ready: on = null, onUse, onWrite, phones = "each", heat, onHeat, doer, onDoer, tonight }: ShopProps) {
  const { tr, ui, lang, family } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const label = (s: Slice) => tr(sliceLabel(s, custom));
  const gel = useGameRun()?.gel ?? GAME_BY_ID.wheel.gel;
  const [page, setPageNow] = useState<"shelf" | "make" | "send" | "ai">("shelf");
  // each page starts at its top, and the shelf is where it was left
  const inside = useRef<HTMLDivElement>(null);
  const left = useRef(0);
  const box = () => inside.current?.closest(".sheet-body");
  const setPage = (to: typeof page) => {
    if (page === "shelf") left.current = box()?.scrollTop ?? 0;
    setPageNow(to);
  };
  useLayoutEffect(() => {
    const b = box();
    if (b) b.scrollTop = page === "shelf" ? left.current : 0;
  }, [page]);
  const ai = useWheelAi(open);
  const [mine, setMine] = useState<SavedWheel[]>([]);
  const [draft, setDraft] = useState<{ id: string | null; name: string; slices: Slice[] }>({ id: null, name: "", slices: [] });
  const [at, setAt] = useState(0);
  const [tray, setTray] = useState<TrayKey | null>(null);
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!open) return;
    setPageNow("shelf");
    left.current = 0;
    setMine(loadMine());
    setSure(false);
  }, [open]);

  const use = (list: readonly Slice[], ready: ReadyId | null = null) => {
    onUse(copyOf(list), ready);
    onClose();
  };
  const make = (list: readonly Slice[], from: SavedWheel | null) => {
    setDraft({ id: from?.id || null, name: from?.name ?? "", slices: copyOf(list) });
    setTray(null);
    setAt(0);
    setSure(false);
    setPage("make");
  };

  /** On the shelf, under a name no other wheel there has. */
  const keep = (id: string | null, called: string, list: Slice[]) => {
    const base = called || (zh ? "我们的转盘" : "Our wheel");
    let name = base;
    for (let k = 2; mine.some((w) => w.name === name && w.id !== id); k++) name = `${base.slice(0, NAME_MAX - 2)} ${k}`;
    const w: SavedWheel = { id: id ?? `w${Date.now()}`, name, slices: list, heat };
    storeMine([w, ...mine.filter((m) => m.id !== w.id)].slice(0, MAX_SAVED));
  };

  const ready = [...seasonWheels(new Date()), ...PRESETS.filter((p) => !(family && p.id === "heavy"))];
  const now = on ?? mine.find((w) => isSame(w.slices, slices))?.id ?? null;
  const cards = slices.some((x) => x.kind === "truth" || x.kind === "dare");

  /** `go`: what a tap puts on */
  const tile = (id: string, name: string, blurb: string, list: readonly Slice[], from: SavedWheel | null, go = () => use(list)) => (
    <div key={id} className={`ws-tile ${now === id ? "is-on" : ""}`}>
      <button type="button" className="ws-use" aria-pressed={now === id} onClick={go}>
        <SmallWheel slices={slicesOf(list, label, custom)} sizes={list.map(widthOf)} />
        <b>{name}</b>
        {blurb && <small>{blurb}</small>}
      </button>
      <button type="button" className="ws-edit" aria-label={zh ? `改「${name}」` : `Change ${name}`} title={zh ? "改一改" : "Change it"} onClick={() => make(list, from)}>
        <Pencil size={17} aria-hidden="true" />
      </button>
      {now === id && (
        <span className="ws-on" aria-hidden="true">
          <Check size={16} />
        </span>
      )}
    </div>
  );

  const way = (toy: string, title: string, line: string, go: () => void, crown = false) => (
    <button type="button" className="ws-way" onClick={go}>
      <img src={toy} alt="" width={52} height={52} />
      <span>
        <b>
          {title}
          {crown && <Crown aria-label={zh ? "会员专用" : "for members"} />}
        </b>
        <small>{line}</small>
      </span>
      <ChevronRight size={20} aria-hidden="true" />
    </button>
  );
  const shelf = (
    <div className="ws-shelf">
      {(onWrite || ai.on) && (
        <div className="ws-ways">
          {onWrite &&
            way(toyPic("crowd"), zh ? "大家来写" : "Fill it together", phones === "each" ? (zh ? "每人用自己的手机，往转盘里塞一格" : "A slice each, from your own phones") : zh ? "手机传一圈，每人偷偷塞一格" : "Pass the phone: a secret slice each", () => {
              onWrite();
              onClose();
            })}
          {ai.on && way("/art/v1/thumb/rocket.webp", zh ? "说一句，AI 来做" : "Say it, AI makes it", zh ? "比如「生日局，寿星多喝」" : "“A birthday: the star drinks more”", () => setPage("ai"), ai.members)}
        </div>
      )}
      <div className="ws-grid">
        {now === null && tile("now", tr(wheelName(slices, tonight.wrote, on)), zh ? "正在用的" : "On the table now", slices, null)}
        {mine.map((w) => tile(w.id, w.name, "", w.slices, w))}
        {/* (one that is on already stays as it is, with what has been swapped on it) */}
        {ready.map((p) => tile(p.id, tr(p.name), tr((custom && p.dry) || p.blurb), p.slices, null, () => (now === p.id ? onClose() : use(deal(p.id, Math.random), p.id))))}
        <button type="button" className="ws-new" onClick={() => make([ours("sip"), ownSlice("sing", IDEAS[0].label), playSlice(PLAYS[1]), ours("truth"), ownSlice("joke", IDEAS[2].label), ours("safe"), playSlice(PLAYS[13]), ours("again")], null)}>
          <Plus size={34} aria-hidden="true" />
          <b>{zh ? "自己做一个" : "Make your own"}</b>
        </button>
      </div>
      <div className="ws-rows">
        {onDoer && doer && (
          <Choice
            title={zh ? "谁来做" : "Who does it"}
            value={doer}
            onChange={onDoer}
            options={[
              { key: "self", label: zh ? "转的人" : "The spinner" },
              { key: "fate", label: zh ? "再转一次，点名" : "A second spin picks" },
            ]}
          />
        )}
        {cards && !family && (
          <Choice
            title={zh ? "真心话大冒险" : "Truths and dares"}
            value={String(heat) as "1" | "2"}
            onChange={(k) => onHeat(k === "2" ? 2 : 1)}
            options={[
              { key: "1", label: ui("mild") },
              { key: "2", label: ui("spicy") },
            ]}
          />
        )}
        <button type="button" className="btn btn-ghost btn-lg" onClick={() => setPage("send")}>
          <Picture size={18} aria-hidden="true" /> {zh ? "把这个转盘发给朋友" : "Send this wheel to a friend"}
        </button>
      </div>
    </div>
  );

  const back = (
    <button type="button" className="ws-back" onClick={() => setPage("shelf")}>
      <ChevronLeft size={20} aria-hidden="true" /> {zh ? "所有转盘" : "All wheels"}
    </button>
  );

  /* ---------- making one ---------- */
  const n = draft.slices.length;
  const i = Math.min(at, Math.max(0, n - 1));
  const cur = draft.slices[i];
  const put = (x: Slice) => setDraft((d) => ({ ...d, slices: d.slices.map((y, k) => (k === i ? x : y)) }));
  const written = draft.slices.filter((x) => tr(x.label).trim());
  /** the tray that is open: till somebody opens another one, the one this slice is from */
  const shown = tray ?? (!cur ? "ours" : cur.kind === "game" || cur.kind === "rule" ? cur.kind : cur.kind === "custom" ? "do" : "ours");
  const items = (): TrayItem[] => {
    const w = cur && widthOf(cur) !== 1 ? { w: cur.w } : {};
    if (shown === "ours") return BUILT_IN.map((x) => ({ key: x.id, toy: toyOf(x, custom), text: label(x), on: cur.id === x.id, pick: () => put({ ...ours(x.id), ...w }) }));
    if (shown === "do") return IDEAS.map((x) => ({ key: x.label.en, toy: x.toy, text: tr(x.label), on: cur.kind === "custom" && cur.label.zh === x.label.zh, pick: () => put(ownSlice(x.toy, x.label as T, cur.w)) }));
    return PLAYS.filter((x) => x.kind === shown && !(family && GROWN.includes(x.id) && cur.id !== x.id)).map((x) => ({ key: x.id, toy: x.toy as Toy, text: tr(x.label), on: cur.id === x.id, pick: () => put({ ...playSlice(x), ...w }) }));
  };
  const save = () => {
    const list = written.map((x) => ({ ...x, label: { zh: x.label.zh.trim(), en: x.label.en.trim() } }));
    if (list.length < 2) return;
    // one of the ready-made wheels, unchanged: nothing to keep
    const p = presetOf(list);
    if (!p) keep(draft.id, draft.name.trim() || mine.find((w) => w.id === draft.id)?.name || "", list);
    use(list, p?.id);
  };
  const maker = cur && (
    <div className="ws-make">
      {back}
      <div className="ws-step">
        <button type="button" aria-label={zh ? "上一格" : "Previous slice"} onClick={() => setAt(mod(i - 1, n))}>
          <ChevronLeft size={26} aria-hidden="true" />
        </button>
        <SmallWheel className="ws-big" slices={slicesOf(draft.slices, label, custom)} sizes={draft.slices.map(widthOf)} front={i} onPick={setAt} />
        <button type="button" aria-label={zh ? "下一格" : "Next slice"} onClick={() => setAt(mod(i + 1, n))}>
          <ChevronRight size={26} aria-hidden="true" />
        </button>
      </div>
      <div className="field ws-words">
        <img src={toyPic(toyOf(cur, custom))} alt="" width={40} height={40} />
        <input
          value={label(cur)}
          maxLength={labelRoom(label(cur))}
          placeholder={zh ? "写点什么" : "Write something"}
          aria-label={zh ? `第 ${i + 1} 格写什么` : `What slice ${i + 1} says`}
          onChange={(e) => {
            const label = { zh: e.target.value, en: e.target.value };
            // (a game's or a rule's card is its own: in other words it's a thing to do)
            put(cur.kind === "game" || cur.kind === "rule" ? ownSlice(toyFor(label.zh), label, cur.w) : { ...cur, label });
          }}
        />
        <button
          type="button"
          className="icon-btn"
          disabled={n <= 2}
          aria-label={zh ? "删掉这格" : "Remove this slice"}
          title={zh ? "删掉这格" : "Remove this slice"}
          onClick={() => {
            setDraft((d) => ({ ...d, slices: d.slices.filter((_, k) => k !== i) }));
            setAt(Math.max(0, i - 1));
          }}
        >
          <Trash2 size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="ws-tray">
        <div className="ws-tabs" role="group" aria-label={zh ? "点一下就换上" : "Tap to put it on"}>
          {TRAYS.map((x) => (
            <button key={x.key} type="button" aria-pressed={x.key === shown} onClick={() => setTray(x.key)}>
              {tr(x.name)}
            </button>
          ))}
        </div>
        <Tray key={shown} title={tr(TRAYS.find((x) => x.key === shown)!.name)} items={items()} />
      </div>
      <Choice
        title={zh ? "这格多大" : "How wide"}
        value={widthOf(cur) === WIDTHS.small ? "small" : widthOf(cur) === WIDTHS.big ? "big" : "normal"}
        onChange={(k) => {
          const { w: _w, ...x } = cur;
          put(k === "normal" ? x : { ...x, w: WIDTHS[k] });
        }}
        options={[
          { key: "small", label: zh ? "小" : "Small" },
          { key: "normal", label: zh ? "中" : "Medium" },
          { key: "big", label: zh ? "大" : "Large" },
        ]}
      />
      <button
        type="button"
        className="btn btn-ghost btn-lg"
        disabled={n >= SLICES_MAX}
        onClick={() => {
          // (something that isn't on it yet, by turns to play and to do)
          const fresh = [PLAYS.map(playSlice), IDEAS.map((x) => ownSlice(x.toy, x.label))][n % 2].filter((x) => !draft.slices.some((y) => y.label.zh === x.label.zh));
          const x = fresh[(n * 7) % fresh.length];
          setDraft((d) => ({ ...d, slices: [...d.slices.slice(0, i + 1), x, ...d.slices.slice(i + 1)] }));
          setTray(null);
          setAt(i + 1);
        }}
      >
        <Plus size={18} aria-hidden="true" /> {n >= SLICES_MAX ? (zh ? `满了，最多 ${SLICES_MAX} 格` : `Full: ${SLICES_MAX} at most`) : zh ? "加一格" : "Add a slice"}
      </button>
      <div className="field ws-name">
        <input value={draft.name} maxLength={NAME_MAX} placeholder={zh ? "给它起个名（不起也行）" : "Name it (or don't)"} aria-label={zh ? "转盘的名字" : "The wheel's name"} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
      </div>
      {draft.id && (
        <button
          type="button"
          className="btn btn-ghost ws-drop"
          onClick={() => {
            if (!sure) return setSure(true);
            const list = mine.filter((w) => w.id !== draft.id);
            setMine(list);
            storeMine(list);
            setPage("shelf");
          }}
        >
          <Trash2 size={16} aria-hidden="true" /> {sure ? (zh ? "再点一下，真的删掉" : "Tap again to remove it") : zh ? "删掉这个转盘" : "Remove this wheel"}
        </button>
      )}
      <div className="ws-dock">
        <button type="button" className="btn btn-primary btn-lg btn-block" disabled={written.length < 2} onClick={save}>
          {written.length < 2 ? (zh ? "至少写两格" : "Write at least two") : zh ? "就用它" : "Use it"}
        </button>
      </div>
    </div>
  );

  return (
    <Sheet open={open} onClose={onClose} gel={gel} title={page === "make" ? (zh ? "改转盘" : "Change the wheel") : page === "send" ? (zh ? "发给朋友" : "Send it") : page === "ai" ? (zh ? "说一句，AI 来做" : "Say it, AI makes it") : zh ? "换个转盘" : "Pick a wheel"}>
      <div ref={inside} className="ws-page">
      {page === "make" ? (
        maker
      ) : page === "ai" ? (
        <div className="ws-make">
          {back}
          {ai.members ? (
            <MembersAi
              lang={lang}
              title={{ zh: "AI 做转盘，会员专用", en: "AI wheels are for members" }}
              line={{ zh: "说一句今晚是什么局，AI 当场做好一整个转盘", en: "Say what tonight is, and an AI makes a whole wheel for it on the spot" }}
            />
          ) : (
            <AskAi
              ai={ai}
              label={label}
              dry={custom}
              family={family}
              onUse={(name, list) => {
                keep(null, name, list);
                use(list);
              }}
              onChange={(name, list) => make(list, { id: "", name, slices: list, heat })}
            />
          )}
        </div>
      ) : page === "send" ? (
        <div className="ws-make">
          {back}
          <SendWheel slices={slices} tonight={tonight} />
        </div>
      ) : (
        shelf
      )}
      </div>
    </Sheet>
  );
}

function Choice<K extends string>({ title, value, options, onChange }: { title: string; value: K; options: { key: K; label: string }[]; onChange: (k: K) => void }) {
  return (
    <div className="ws-choice" role="group" aria-label={title}>
      <span>{title}</span>
      <div>
        {options.map((o) => (
          <button key={o.key} type="button" aria-pressed={o.key === value} onClick={() => onChange(o.key)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** What a slice can be, a tray each. */
type TrayKey = "ours" | "game" | "rule" | "do";
const TRAYS: { key: TrayKey; name: T }[] = [
  { key: "ours", name: { zh: "转盘的", en: "Basics" } },
  { key: "game", name: { zh: "小游戏", en: "Games" } },
  { key: "rule", name: { zh: "立规矩", en: "Rules" } },
  { key: "do", name: { zh: "要做的事", en: "To do" } },
];
type TrayItem = { key: string; toy: Toy; text: string; on: boolean; pick: () => void };
function Tray({ title, items }: { title: string; items: TrayItem[] }) {
  return (
    <div className="ws-chips" role="group" aria-label={title}>
      {items.map((x) => (
        <button key={x.key} type="button" className="chip" aria-pressed={x.on} onClick={x.pick}>
          <img src={toyPic(x.toy)} alt="" width={30} height={30} loading="lazy" />
          {x.text}
        </button>
      ))}
    </div>
  );
}

/** Why there's no wheel, and what to do about it. */
const NO_WHEEL: Record<Exclude<WheelAiOff, "limit">, T> = {
  key: { zh: "AI 暂时没开，先用现成的转盘", en: "The AI is off for now. Take one off the shelf" },
  cap: { zh: "这个月的 AI 额度用完了，先用现成的转盘", en: "No AI left this month. Take one off the shelf" },
  timeout: { zh: "这次等得有点久，再试一次？", en: "That took too long. Try again?" },
  error: { zh: "没做成，换个说法再试一次？", en: "That didn't work out. Say it another way?" },
};
/** Something to say, for whoever can't think of anything. */
const TONIGHT: T[] = [
  { zh: "生日局，寿星多喝", en: "A birthday: the star drinks more" },
  { zh: "公司年会，老板也在", en: "Office party, the boss is here" },
  { zh: "一桌人吃火锅", en: "Hot pot with friends" },
  { zh: "输的人去洗碗", en: "The loser does the dishes" },
  { zh: "闺蜜夜，聊八卦", en: "Girls' night, all the gossip" },
  { zh: "爸妈和小孩都在", en: "Kids and grandparents too" },
  { zh: "刚认识，别太冷场", en: "We just met. Break the ice" },
  { zh: "搬新家", en: "A housewarming" },
];

/** 说一句，AI 来做: a line, a wheel; as it is, another one, or into the maker to change it. */
function AskAi({ ai, label, dry, family, onUse, onChange }: { ai: ReturnType<typeof useWheelAi>; label: (s: Slice) => string; dry: boolean; family: boolean; onUse: (name: string, list: Slice[]) => void; onChange: (name: string, list: Slice[]) => void }) {
  const { lang, tr } = useStore();
  const zh = lang === "zh";
  const { words, setWords } = ai;
  const go = (line: string) => void ai.make(line, { drinks: !dry, family });
  const made = ai.made;
  const shown = made?.slices ?? PRESETS[0].slices;
  const name = made ? (made.name ? tr(made.name) : zh ? "AI 做的转盘" : "The AI's wheel") : "";
  const why = ai.off && ai.off !== "limit" ? NO_WHEEL[ai.off] : null;
  // on a short phone the wheel and its buttons come up into view by themselves
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ai.busy) box.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [ai.busy]);
  return (
    <>
      <form
        className="wheel-put-form"
        onSubmit={(e) => {
          e.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur();
          go(words);
        }}
      >
        <input value={words} maxLength={60} enterKeyHint="go" autoComplete="off" disabled={ai.busy} aria-label={zh ? "今晚是什么局？" : "What's tonight?"} placeholder={zh ? "今晚是什么局？" : "What's tonight?"} onChange={(e) => setWords(e.target.value)} />
        <button type="submit" disabled={ai.busy || words.trim().length < 2} aria-label={zh ? "做转盘" : "Make the wheel"}>
          <Sparkles size={24} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </form>
      <p className={`hint ws-say-note ${why ? "is-why" : ""}`} role="status">
        {why ? tr(why) : zh ? "这句话会发给 AI，别写真名" : "This goes to an AI: leave real names out"}
      </p>
      {ai.busy || made ? (
        // (the room for the buttons is there from the start: nothing moves when the wheel comes)
        <div ref={box} className={`ws-made ${ai.busy ? "is-busy" : ""}`}>
          <SmallWheel className="ws-big" slices={slicesOf(shown, label, dry)} sizes={shown.map(widthOf)} busy={ai.busy} />
          <p className="ws-send-name" role="status">
            {ai.busy ? (zh ? "AI 正在做…" : "Making it…") : name}
          </p>
          <button type="button" className="btn btn-primary btn-lg btn-block" disabled={ai.busy} onClick={() => made && onUse(name, made.slices)}>
            {zh ? "就用它" : "Use it"}
          </button>
          <div className="ws-send-ways">
            <button type="button" className="btn btn-ghost btn-lg" disabled={ai.busy || words.trim().length < 2} onClick={() => go(words)}>
              <Sparkles size={18} aria-hidden="true" /> {zh ? "再做一个" : "Another"}
            </button>
            <button type="button" className="btn btn-ghost btn-lg" disabled={ai.busy} onClick={() => made && onChange(name, made.slices)}>
              <Pencil size={18} aria-hidden="true" /> {zh ? "改一改" : "Change it"}
            </button>
          </div>
        </div>
      ) : (
        <div className="wheel-put-ideas ws-say" role="group" aria-label={zh ? "不知道说什么？点一个" : "Can't think of one? Tap"}>
          {TONIGHT.map((x) => (
            <button key={x.en} type="button" onClick={() => go(tr(x))}>
              {tr(x)}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/** Someone sent this phone a wheel: what it is, and whether to put it on. */
export function GiftSheet({ gift, onUse, onClose }: { gift: Sent | null; onUse: (gift: Sent) => void; onClose: () => void }) {
  const { tr, lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const gel = useGameRun()?.gel;
  return (
    <Sheet open={!!gift} onClose={onClose} gel={gel} title={zh ? "朋友给你的转盘" : "A wheel from a friend"}>
      {gift && (
        <div className="ws-send">
          <SmallWheel className="ws-big" slices={slicesOf(gift.slices, (s) => tr(sliceLabel(s, custom)), custom)} sizes={gift.slices.map(widthOf)} />
          <p className="ws-send-name">{gift.name || (gift.ready ? tr(wheelName(gift.slices, false, gift.ready)) : zh ? "没起名的转盘" : "A wheel with no name")}</p>
          <div className="ws-send-ways">
            <button type="button" className="btn btn-ghost btn-lg" onClick={onClose}>
              {zh ? "不用了" : "Not now"}
            </button>
            <button type="button" className="btn btn-primary btn-lg" onClick={() => onUse(gift)}>
              {zh ? "就玩这个" : "Play with it"}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
