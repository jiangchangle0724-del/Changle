import { GripVertical, Plus, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Sheet } from "../components/Sheet";
import type { Lang } from "../i18n";
import { haptic, sfx } from "../lib/sfx";

/** One row of a list someone keeps: a city, a currency. */
export type Kept = { id: string; name: string; hint?: string; mark?: ReactNode };
/** One more they could add. */
export type More = { id: string; name: string; other: string; find: string };

/**
 * The sheet behind 城市 and 货币: the list in its own order, dragged by the grip on its left, taken
 * off by the ×, renamed in place where that makes sense (中国 → 爸妈家); then everything that could be
 * added, with a search once there are many.
 */
export function Arrange({
  open,
  onClose,
  lang,
  title,
  kept,
  more,
  onOrder,
  onRemove,
  onAdd,
  onRename,
  words,
  full,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  title: string;
  kept: Kept[];
  more: More[];
  onOrder: (ids: string[]) => void;
  onRemove: (id: string) => void;
  onAdd: (id: string) => void;
  /** a new name, or "" for the usual one */
  onRename?: (id: string, name: string) => void;
  words: { hint: string; add: string; find: string; none: string; full: string };
  /** the list takes no more */
  full: boolean;
}) {
  const zh = lang === "zh";
  const [find, setFind] = useState("");
  useEffect(() => {
    if (!open) setFind("");
  }, [open]);
  const shown = useMemo(() => {
    const q = find.trim().toLowerCase();
    return q ? more.filter((m) => m.find.toLowerCase().includes(q)) : more;
  }, [find, more]);

  // dragging a row: it follows the finger, the others make room, and the new order is kept as it's let go
  const list = useRef<HTMLUListElement>(null);
  const hold = useRef<{ from: number; to: number; y: number; high: number } | null>(null);
  const lay = (dy: number) => {
    const h = hold.current;
    if (!h || !list.current) return;
    Array.from(list.current.children).forEach((el, i) => {
      const row = el as HTMLElement;
      const shift = i === h.from ? dy : i > h.from && i <= h.to ? -h.high : i < h.from && i >= h.to ? h.high : 0;
      row.style.transform = shift ? `translateY(${shift}px)` : "";
    });
  };
  const grab = (i: number) => (e: React.PointerEvent) => {
    const row = list.current?.children[i] as HTMLElement | undefined;
    if (!row || e.button) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    hold.current = { from: i, to: i, y: e.clientY, high: row.offsetHeight + 8 };
    row.classList.add("is-held");
    haptic(8);
  };
  const move = (e: React.PointerEvent) => {
    const h = hold.current;
    if (!h) return;
    const dy = e.clientY - h.y;
    const to = Math.max(0, Math.min(kept.length - 1, h.from + Math.round(dy / h.high)));
    if (to !== h.to) {
      h.to = to;
      sfx.tick(0.6);
      haptic(5);
    }
    lay(dy);
  };
  const letGo = () => {
    const h = hold.current;
    hold.current = null;
    if (!list.current) return;
    for (const el of list.current.children) {
      (el as HTMLElement).style.transform = "";
      el.classList.remove("is-held");
    }
    if (h && h.to !== h.from) swap(h.from, h.to);
  };
  const swap = (from: number, to: number) => {
    const ids = kept.map((k) => k.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    onOrder(ids);
  };

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="arrange-hint">{words.hint}</p>
      <ul className="arrange" ref={list} data-copy-off="">
        {kept.map((k, i) => (
          <li key={k.id}>
            <button
              type="button"
              className="arrange-grip"
              aria-label={zh ? `移动${k.name}，按上下键` : `Move ${k.name}: up and down keys`}
              onPointerDown={grab(i)}
              onPointerMove={move}
              onPointerUp={letGo}
              onPointerCancel={letGo}
              onKeyDown={(e) => {
                const by = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
                if (!by || i + by < 0 || i + by >= kept.length) return;
                e.preventDefault();
                swap(i, i + by);
              }}
            >
              <GripVertical size={20} aria-hidden="true" />
            </button>
            {k.mark}
            {onRename ? (
              <input
                className="arrange-name"
                defaultValue={k.name}
                key={k.name}
                maxLength={12}
                enterKeyHint="done"
                aria-label={zh ? `${k.name}的名字` : `Name of ${k.name}`}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur();
                }}
                onBlur={(e) => {
                  const name = e.currentTarget.value.trim();
                  if (name !== k.name) onRename(k.id, name);
                  if (!name) e.currentTarget.value = k.name;
                }}
              />
            ) : (
              <span className="arrange-name">{k.name}</span>
            )}
            {k.hint && <span className="arrange-of">{k.hint}</span>}
            <button type="button" className="arrange-off" disabled={kept.length <= 1} aria-label={zh ? `去掉${k.name}` : `Remove ${k.name}`} onClick={() => onRemove(k.id)}>
              <X size={18} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <h3 className="arrange-more">{full ? words.full : words.add}</h3>
      {!full && more.length > 14 && (
        <label className="arrange-find">
          <Search size={18} aria-hidden="true" />
          <input type="search" value={find} placeholder={words.find} aria-label={words.find} enterKeyHint="search" onChange={(e) => setFind(e.target.value)} />
        </label>
      )}
      {!full && (
        <div className="arrange-adds">
          {shown.map((m) => (
            <button
              key={m.id}
              type="button"
              className="day-chip"
              onClick={() => {
                onAdd(m.id);
                sfx.pop();
                haptic(8);
              }}
            >
              <Plus size={16} aria-hidden="true" />
              {m.name}
              <small lang={zh ? "en" : "zh-CN"}>{m.other}</small>
            </button>
          ))}
          {!shown.length && <p className="arrange-none">{words.none}</p>}
        </div>
      )}
    </Sheet>
  );
}
