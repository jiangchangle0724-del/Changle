import { Check, ChevronLeft, ChevronRight, Copy, Crown, Pencil, Plus, Share2, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Sheet } from "../../components/Sheet";
import type { Heat } from "../../data/truthDare";
import { DEFAULT_SLICES, labelRoom, sliceLabel, WIDTHS, widthOf, type Slice } from "../../data/wheel";
import type { T } from "../../i18n";
import { copyText } from "./copyText";
import { track } from "../../lib/track";
import { MembersAi } from "../../member/MembersAi";
import { usePenaltyText, useStore } from "../../store";
import { useGameRun } from "../GameRun";
import { GAME_BY_ID } from "../registry";
import { restingLook, type Painter } from "./engine";
import { createFlat } from "./flat";
import { slicesOf, toyOf, type Toy } from "./looks";
import { hostPic, picture, here, toyPic, type StageSlice } from "./pictures";
import { IDEAS, isSame, loadMine, MAX_SAVED, NAME_MAX, ownSlice, PRESETS, presetOf, seasonWheels, SLICES_MAX, storeMine, wheelLink, wheelName, type SavedWheel } from "./presets";
import { mod, near, ringOf, under } from "../../shared/wheelSpin";
import { faceOf, fontReady } from "./Stage";
import { useWheelAi, type WheelAiOff } from "./wheelAi";
import "./shop.css";
import "./write.css";

/**
 * 命运转盘 · where a table changes its wheel. First a shelf of little wheels: tap one and it's on. The
 * pencil on any of them opens it up: tap a slice on the wheel itself, then tap what it should be, or
 * write it. A wheel changed that way is kept on this phone by itself, and any wheel can be sent to a
 * friend as a link or a code to scan. Over the shelf stand the two ways to a wheel nobody has seen yet:
 * everyone puts a slice in (大家来写, Write.tsx), or an AI makes one from a single line (wheelAi.ts).
 */

/** Little wheels are painted one a frame, so the sheet still comes up smoothly. */
const line: (() => void)[] = [];
let walking = false;
function inLine(f: () => void) {
  line.push(f);
  if (walking) return;
  walking = true;
  const step = () => {
    line.shift()?.();
    if (line.length) requestAnimationFrame(step);
    else walking = false;
  };
  requestAnimationFrame(step);
}

/** How fast it goes round while it's waited for (deg/s), and how fast it gets there (deg/s²). */
const ROUND = 560;
const GATHER = 1400;

/**
 * A wheel drawn small. `front`: the slice under its flapper; it turns there when that changes. `busy`:
 * round and round for as long as there's nothing to stop on yet, and then to a stop on `front`.
 */
export function SmallWheel({ slices, sizes, front = 0, busy = false, onPick, className = "" }: { slices: StageSlice[]; sizes: number[]; front?: number; busy?: boolean; onPick?: (i: number) => void; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const painter = useRef<Painter | null>(null);
  const turned = useRef(0);
  const speed = useRef(0);
  const ring = useMemo(() => ringOf(sizes), [sizes]);
  const key = JSON.stringify([slices, sizes]);
  const draw = () => painter.current?.render({ ...restingLook(turned.current), speed: speed.current }, 0);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    let gone = false;
    const paint = () => {
      if (gone) return;
      const w = cv.clientWidth || 140;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const p = (painter.current ??= createFlat(cv, true));
      p.resize(w, w, dpr);
      p.place(w / 2, w / 2 + w * 0.006, w / 2 - 3);
      const f = faceOf(slices, sizes, Math.min(1024, Math.round(w * dpr)));
      p.setFace(f.canvas, f.ring, f.colors, f.spots);
      p.setHost(here.get(hostPic("idle")) ?? null, null);
      if (!turning.current && !speed.current) turned.current = -near(f.ring.mid[Math.min(front, slices.length - 1)] ?? 0);
      draw();
    };
    inLine(paint);
    void Promise.all([fontReady(), picture(hostPic("idle")), ...slices.map((s) => (s.pic ? picture(s.pic) : null))]).then(() => !gone && inLine(paint));
    const ro = new ResizeObserver(() => inLine(paint));
    ro.observe(cv);
    return () => {
      gone = true;
      ro.disconnect();
    };
    // (compared by what they say)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // another slice comes under the flapper the short way round; a wheel that is going round slows down
  // evenly till it's there
  const turning = useRef(0);
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (busy) {
      if (still) return;
      let was = performance.now();
      const round = () => {
        const now = performance.now();
        const s = Math.min(50, now - was) / 1000;
        was = now;
        speed.current = Math.min(ROUND, speed.current + GATHER * s);
        turned.current += speed.current * s;
        draw();
        turning.current = requestAnimationFrame(round);
      };
      turning.current = requestAnimationFrame(round);
      return () => {
        cancelAnimationFrame(turning.current);
        turning.current = 0;
      };
    }
    const to = -(ring.mid[Math.min(front, ring.mid.length - 1)] ?? 0);
    const from = turned.current;
    const v = speed.current;
    const by = v ? mod(to - from - 100, 360) + 100 : near(to - from);
    if (Math.abs(by) < 0.01) return;
    const ms = v ? (2000 * by) / v : 340;
    const t0 = performance.now();
    const step = () => {
      const k = still ? 1 : Math.min(1, (performance.now() - t0) / ms);
      turned.current = from + by * (1 - (1 - k) ** (v ? 2 : 3));
      speed.current = v * (1 - k);
      draw();
      turning.current = k < 1 ? requestAnimationFrame(step) : 0;
    };
    turning.current = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(turning.current);
      turning.current = 0;
      speed.current = 0;
      turned.current = to;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [front, key, busy]);

  const pick = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!onPick) return;
    const b = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - b.left - b.width / 2;
    const y = e.clientY - b.top - b.height / 2;
    const r = Math.hypot(x, y) / (b.width / 2);
    if (r > 0.14 && r < 0.96) onPick(under(ring, turned.current - (Math.atan2(x, -y) * 180) / Math.PI));
  };
  return <canvas ref={canvas} className={`ws-wheel ${className}`} aria-hidden="true" onPointerUp={pick} />;
}

export type ShopProps = {
  open: boolean;
  onClose: () => void;
  slices: Slice[];
  onUse: (list: Slice[]) => void;
  /** 大家来写: everyone puts a slice in. Left out where there is nobody to ask */
  onWrite?: () => void;
  /** each on their own phone, or the one phone goes round */
  phones?: "each" | "one";
  heat: Heat;
  onHeat: (h: Heat) => void;
  /** who does what it says: the one who spun, or someone a second spin picks. Left out where the table can't choose */
  doer?: "self" | "fate";
  onDoer?: (d: "self" | "fate") => void;
};

export function WheelShop({ open, onClose, slices, onUse, onWrite, phones = "each", heat, onHeat, doer, onDoer }: ShopProps) {
  const { tr, ui, lang, family } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const label = (s: Slice) => tr(sliceLabel(s, custom));
  const gel = useGameRun()?.gel ?? GAME_BY_ID.wheel.gel;
  const [page, setPage] = useState<"shelf" | "make" | "send" | "ai">("shelf");
  const ai = useWheelAi(open);
  const [mine, setMine] = useState<SavedWheel[]>([]);
  const [draft, setDraft] = useState<{ id: string | null; name: string; slices: Slice[] }>({ id: null, name: "", slices: [] });
  const [at, setAt] = useState(0);
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!open) return;
    setPage("shelf");
    setMine(loadMine());
    setSure(false);
  }, [open]);

  const use = (list: Slice[]) => {
    onUse(list.map((x) => ({ ...x, label: { ...x.label } })));
    onClose();
  };
  const make = (list: Slice[], from: SavedWheel | null) => {
    setDraft({ id: from?.id || null, name: from?.name ?? "", slices: list.map((x) => ({ ...x, label: { ...x.label } })) });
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
  const now = presetOf(slices)?.id ?? mine.find((w) => isSame(w.slices, slices))?.id ?? null;
  const cards = slices.some((x) => x.kind === "truth" || x.kind === "dare");

  const tile = (id: string, name: string, blurb: string, list: Slice[], from: SavedWheel | null) => (
    <div key={id} className={`ws-tile ${now === id ? "is-on" : ""}`}>
      <button type="button" className="ws-use" aria-pressed={now === id} onClick={() => use(list)}>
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
        {now === null && tile("now", tr(wheelName(slices)), zh ? "正在用的" : "On the table now", slices, null)}
        {mine.map((w) => tile(w.id, w.name, "", w.slices, w))}
        {ready.map((p) => tile(p.id, tr(p.name), tr((custom && p.dry) || p.blurb), p.slices, null))}
        <button type="button" className="ws-new" onClick={() => make([DEFAULT_SLICES[0], ownSlice("sing", IDEAS[0].label), DEFAULT_SLICES[6], ownSlice("star", IDEAS[10].label), DEFAULT_SLICES[5], ownSlice("joke", IDEAS[2].label)].map((x) => ({ ...x })), null)}>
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
          <Share2 size={18} aria-hidden="true" /> {zh ? "把这个转盘发给朋友" : "Send this wheel to a friend"}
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
  const save = () => {
    const list = written.map((x) => ({ ...x, label: { zh: x.label.zh.trim(), en: x.label.en.trim() } }));
    if (list.length < 2) return;
    // one of the ready-made wheels, unchanged: nothing to keep
    if (!presetOf(list)) keep(draft.id, draft.name.trim() || mine.find((w) => w.id === draft.id)?.name || "", list);
    use(list);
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
          onChange={(e) => put({ ...cur, label: { zh: e.target.value, en: e.target.value } })}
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
      <Tray
        title={zh ? "点一下就换上" : "Tap to put it on"}
        items={DEFAULT_SLICES.map((x) => ({ key: x.id, toy: toyOf(x, custom), text: label(x), on: cur.id === x.id, pick: () => put({ ...x, label: { ...x.label }, ...(widthOf(cur) !== 1 ? { w: cur.w } : {}) }) }))}
      />
      <Tray title={zh ? "要做的事" : "Things to do"} items={IDEAS.map((x) => ({ key: x.label.en, toy: x.toy, text: tr(x.label), on: cur.kind === "custom" && cur.label.zh === x.label.zh, pick: () => put(ownSlice(x.toy, x.label as T, cur.w)) }))} />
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
          const x = IDEAS[(n * 7) % IDEAS.length];
          setDraft((d) => ({ ...d, slices: [...d.slices.slice(0, i + 1), ownSlice(x.toy, x.label), ...d.slices.slice(i + 1)] }));
          setAt(i + 1);
        }}
      >
        <Plus size={18} aria-hidden="true" /> {n >= SLICES_MAX ? (zh ? "满了，最多 12 格" : "Full: 12 at most") : zh ? "加一格" : "Add a slice"}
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
          <SendWheel name={tr(wheelName(slices))} slices={slices} label={label} dry={custom} />
        </div>
      ) : (
        shelf
      )}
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

function Tray({ title, items }: { title: string; items: { key: string; toy: Toy; text: string; on: boolean; pick: () => void }[] }) {
  return (
    <div className="ws-tray">
      <p>{title}</p>
      <div>
        {items.map((x) => (
          <button key={x.key} type="button" className="chip" aria-pressed={x.on} onClick={x.pick}>
            <img src={toyPic(x.toy)} alt="" width={30} height={30} loading="lazy" />
            {x.text}
          </button>
        ))}
      </div>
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
  const shown = made?.slices ?? DEFAULT_SLICES;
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

/** A wheel to give away: a code to scan across the table, or a link. */
function SendWheel({ name, slices, label, dry }: { name: string; slices: Slice[]; label: (s: Slice) => string; dry: boolean }) {
  const { ui, lang } = useStore();
  const zh = lang === "zh";
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  const link = wheelLink(name, slices, "friend");
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  useEffect(() => {
    let live = true;
    import("qrcode")
      .then((q) => q.default.toString(wheelLink(name, slices, "qr"), { type: "svg", margin: 0, errorCorrectionLevel: "L", color: { dark: "#0e0c22", light: "#00000000" } }))
      .then((svg) => live && setQr(svg))
      .catch(() => live && setQr(""));
    return () => {
      live = false;
    };
  }, [name, slices]);
  return (
    <div className="ws-send">
      <SmallWheel slices={slicesOf(slices, label, dry)} sizes={slices.map(widthOf)} />
      <p className="ws-send-name">{name}</p>
      {qr && <div className="ws-qr" role="img" aria-label={zh ? "扫一下，这个转盘就到那部手机上" : "Scan it and the wheel is on that phone too"} dangerouslySetInnerHTML={{ __html: qr }} />}
      <p className="hint">{zh ? "扫一下，这个转盘就到那部手机上" : "Scan it and the wheel is on that phone too"}</p>
      <div className="ws-send-ways">
        <button
          type="button"
          className="btn btn-ghost btn-lg"
          onClick={async () => {
            if (!(await copyText(link))) return;
            track("share", "wheel", "one");
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
          }}
        >
          {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />} {copied ? ui("copied") : ui("copyLink")}
        </button>
        {canShare && (
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={async () => {
              try {
                await navigator.share({ title: name, text: zh ? `${name}：转到什么做什么` : `${name}: do what it says`, url: link });
                track("share", "wheel", "one");
              } catch {
                /* closed the share sheet */
              }
            }}
          >
            <Share2 size={18} aria-hidden="true" /> {ui("share")}
          </button>
        )}
      </div>
    </div>
  );
}

/** Someone sent this phone a wheel: what it is, and whether to put it on. */
export function GiftSheet({ gift, onUse, onClose }: { gift: { name: string; slices: Slice[] } | null; onUse: (list: Slice[], name: string) => void; onClose: () => void }) {
  const { tr, lang } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const gel = useGameRun()?.gel;
  return (
    <Sheet open={!!gift} onClose={onClose} gel={gel} title={zh ? "朋友给你的转盘" : "A wheel from a friend"}>
      {gift && (
        <div className="ws-send">
          <SmallWheel className="ws-big" slices={slicesOf(gift.slices, (s) => tr(sliceLabel(s, custom)), custom)} sizes={gift.slices.map(widthOf)} />
          <p className="ws-send-name">{gift.name || (zh ? "没起名的转盘" : "A wheel with no name")}</p>
          <div className="ws-send-ways">
            <button type="button" className="btn btn-ghost btn-lg" onClick={onClose}>
              {zh ? "不用了" : "Not now"}
            </button>
            <button type="button" className="btn btn-primary btn-lg" onClick={() => onUse(gift.slices, gift.name)}>
              {zh ? "就玩这个" : "Play with it"}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
