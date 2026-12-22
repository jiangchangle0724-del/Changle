import { Check, ChevronLeft, ChevronRight, Copy, Pencil, Plus, Share2, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Sheet } from "../../components/Sheet";
import type { Heat } from "../../data/truthDare";
import { DEFAULT_SLICES, sliceLabel, WIDTHS, widthOf, type Slice } from "../../data/wheel";
import type { T } from "../../i18n";
import { copyText } from "./copyText";
import { track } from "../../lib/track";
import { usePenaltyText, useStore } from "../../store";
import { useGameRun } from "../GameRun";
import { restingLook, type Painter } from "./engine";
import { createFlat } from "./flat";
import { slicesOf, toyOf, type Toy } from "./looks";
import { hostPic, picture, here, toyPic, type StageSlice } from "./pictures";
import { IDEAS, isSame, LABEL_MAX, loadMine, MAX_SAVED, NAME_MAX, ownSlice, PRESETS, presetOf, seasonWheels, SLICES_MAX, storeMine, wheelLink, wheelName, type SavedWheel } from "./presets";
import { mod, near, ringOf, under } from "../../shared/wheelSpin";
import { faceOf, fontReady } from "./Stage";
import "./shop.css";

/**
 * 命运转盘 · where a table changes its wheel. First a shelf of little wheels: tap one and it's on. The
 * pencil on any of them opens it up: tap a slice on the wheel itself, then tap what it should be, or
 * write it. A wheel changed that way is kept on this phone by itself, and any wheel can be sent to a
 * friend as a link or a code to scan.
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

/** A wheel drawn small. `front`: the slice under its flapper; it turns there when that changes. */
export function SmallWheel({ slices, sizes, front = 0, onPick, className = "" }: { slices: StageSlice[]; sizes: number[]; front?: number; onPick?: (i: number) => void; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const painter = useRef<Painter | null>(null);
  const turned = useRef(0);
  const ring = useMemo(() => ringOf(sizes), [sizes]);
  const key = JSON.stringify([slices, sizes]);
  const draw = () => painter.current?.render(restingLook(turned.current), 0);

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
      if (!turning.current) turned.current = -near(f.ring.mid[Math.min(front, slices.length - 1)] ?? 0);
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

  // another slice comes under the flapper the short way round
  const turning = useRef(0);
  useEffect(() => {
    const to = -(ring.mid[Math.min(front, ring.mid.length - 1)] ?? 0);
    const from = turned.current;
    const by = near(to - from);
    if (Math.abs(by) < 0.01) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    const step = () => {
      const k = still ? 1 : Math.min(1, (performance.now() - t0) / 340);
      turned.current = from + by * (1 - (1 - k) ** 3);
      draw();
      turning.current = k < 1 ? requestAnimationFrame(step) : 0;
    };
    turning.current = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(turning.current);
      turning.current = 0;
      turned.current = to;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [front, key]);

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
  heat: Heat;
  onHeat: (h: Heat) => void;
  /** who does what it says: the one who spun, or someone a second spin picks. Left out where the table can't choose */
  doer?: "self" | "fate";
  onDoer?: (d: "self" | "fate") => void;
};

export function WheelShop({ open, onClose, slices, onUse, heat, onHeat, doer, onDoer }: ShopProps) {
  const { tr, ui, lang, family } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const label = (s: Slice) => tr(sliceLabel(s, custom));
  const gel = useGameRun()?.gel;
  const [page, setPage] = useState<"shelf" | "make" | "send">("shelf");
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
    setDraft({ id: from?.id ?? null, name: from?.name ?? "", slices: list.map((x) => ({ ...x, label: { ...x.label } })) });
    setAt(0);
    setSure(false);
    setPage("make");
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

  const shelf = (
    <div className="ws-shelf">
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
    if (!presetOf(list)) {
      const base = zh ? "我们的转盘" : "Our wheel";
      let name = draft.name.trim() || mine.find((w) => w.id === draft.id)?.name || base;
      for (let k = 2; mine.some((w) => w.name === name && w.id !== draft.id); k++) name = `${(draft.name.trim() || base).slice(0, NAME_MAX - 2)} ${k}`;
      const w: SavedWheel = { id: draft.id ?? `w${Date.now()}`, name, slices: list, heat };
      const rest = mine.filter((m) => m.id !== w.id);
      storeMine([w, ...rest].slice(0, MAX_SAVED));
    }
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
          maxLength={LABEL_MAX}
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
    <Sheet open={open} onClose={onClose} gel={gel} title={page === "make" ? (zh ? "改转盘" : "Change the wheel") : page === "send" ? (zh ? "发给朋友" : "Send it") : zh ? "换个转盘" : "Pick a wheel"}>
      {page === "make" ? (
        maker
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
