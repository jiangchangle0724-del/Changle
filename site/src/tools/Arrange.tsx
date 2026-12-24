import { GripVertical, Plus, Search, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Sheet } from "../components/Sheet";
import type { Lang } from "../i18n";
import { EASE, play } from "../lib/motion";
import { haptic, sfx } from "../lib/sfx";
import { afterTap, Tick } from "../lib/tick";

/** One row of a list someone keeps: a city, a currency. */
export type Kept = { id: string; name: string; hint?: string; mark?: ReactNode };
/** What a finger has hold of: which row, where it was and where it would go, how far the finger and the sheet under it have moved. */
type Hold = { id: number; from: number; to: number; y0: number; y: number; dy: number; high: number; box: HTMLElement | null; scroll0: number; frame: number };
/** this close to the sheet's top or bottom, the list scrolls by itself */
const BRINK = 64;

/** One more they could add. */
export type More = { id: string; name: string; other: string; /** what it's listed under, once there are many */ group?: string };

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
  onFind,
  longest,
  words,
  full,
  foot,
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
  /** what those words find, the best first: of the ones to add and of the ones that are in the list already */
  onFind?: (words: string) => readonly string[];
  /** the longest name a row can be given */
  longest?: number;
  words: { hint: string; add: string; full: string; /** with `onFind`: what can be looked for, nothing found, and only one that's in the list already */ find?: string; none?: string; here?: (name: string) => string };
  /** the list takes no more */
  full: boolean;
  /** under everything */
  foot?: ReactNode;
}) {
  const zh = lang === "zh";
  const [find, setFind] = useState("");
  /** the field has been tapped, or has words in it */
  const [looking, setLooking] = useState(false);
  useEffect(() => {
    if (!open) (setFind(""), setLooking(false));
  }, [open]);
  const found = useMemo(() => (onFind && find.trim() ? onFind(find) : null), [find]);
  const shown = useMemo(() => (found ? found.flatMap((id) => more.filter((m) => m.id === id)) : more), [found, more]);
  const already = kept.find((k) => k.id === found?.[0])?.name;
  // under their headings, by name alone; what a search finds is one short list, in both languages
  const groups = useMemo(() => {
    const by = new Map<string, More[]>();
    for (const m of shown) {
      const g = find.trim() ? "" : (m.group ?? "");
      by.set(g, [...(by.get(g) ?? []), m]);
    }
    return [...by];
  }, [find, shown]);

  // over a phone's keyboard the sheet has only a few rows left: the field goes to the top of it, and what's
  // found stands under it (until 2026-12-24 it stood behind the keys)
  const adding = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLInputElement>(null);
  /** This stands at the top of what can be seen of the sheet. */
  const toTop = (el: Element | null | undefined, over = 0) => {
    const body = el?.closest(".sheet-body");
    if (el && body) body.scrollTop += el.getBoundingClientRect().top - body.getBoundingClientRect().top - over;
  };
  useLayoutEffect(() => {
    if (!looking || !(find || matchMedia("(pointer: coarse)").matches)) return;
    toTop(adding.current);
    // (once the sheet has its new height)
    const later = () => requestAnimationFrame(() => toTop(adding.current));
    window.visualViewport?.addEventListener("resize", later);
    return () => window.visualViewport?.removeEventListener("resize", later);
  }, [looking, find]);
  /** One that was looked for has been added: back to the list, where it stands last now. */
  const added = useRef(false);
  useLayoutEffect(() => {
    if (!added.current) return;
    added.current = false;
    const row = list.current?.lastElementChild;
    toTop(row, 8);
    if (row) play(row as HTMLElement, [{ opacity: 0, transform: "scale(0.96)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: EASE.settle });
  }, [kept.length]);

  // dragging a row: it follows the finger, the others make room, and the new order is kept as it's let go
  const list = useRef<HTMLUListElement>(null);
  const hold = useRef<Hold | null>(null);
  const lay = () => {
    const h = hold.current;
    if (!h || !list.current) return;
    // past either end of the list it gives, but little
    const [top, bottom] = [-h.from * h.high, (kept.length - 1 - h.from) * h.high];
    const want = h.y - h.y0 + (h.box ? h.box.scrollTop - h.scroll0 : 0);
    const end = Math.max(top, Math.min(bottom, want));
    h.dy = end + (want - end) * 0.2;
    const to = h.from + Math.round(end / h.high);
    if (to !== h.to) {
      h.to = to;
      sfx.tick(0.6);
      haptic(5);
    }
    Array.from(list.current.children).forEach((el, i) => {
      const row = el as HTMLElement;
      const shift = i === h.from ? h.dy : i > h.from && i <= h.to ? -h.high : i < h.from && i >= h.to ? h.high : 0;
      row.style.transform = shift ? `translateY(${shift}px)` : "";
    });
  };
  /** near the sheet's own top or bottom, a long list goes on by itself under the finger */
  const glide = () => {
    const h = hold.current;
    if (!h?.box) return;
    const r = h.box.getBoundingClientRect();
    const over = Math.max(0, h.y - (r.bottom - BRINK)) - Math.max(0, r.top + BRINK - h.y);
    if (over) {
      h.box.scrollTop += Math.max(-1, Math.min(1, over / BRINK)) * 9;
      lay();
    }
    h.frame = requestAnimationFrame(glide);
  };
  useEffect(() => () => cancelAnimationFrame(hold.current?.frame ?? 0), []);
  const grab = (i: number) => (e: React.PointerEvent) => {
    const row = list.current?.children[i] as HTMLElement | undefined;
    if (!row || e.button || hold.current) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    // caught while it was still sliding into its place, it goes on from where it is
    const at = new DOMMatrixReadOnly(getComputedStyle(row).transform).m42;
    row.getAnimations?.().forEach((a) => a.cancel());
    const box = row.closest<HTMLElement>(".sheet-body");
    hold.current = { id: e.pointerId, from: i, to: i, y0: e.clientY - at, y: e.clientY, dy: at, high: row.offsetHeight + 8, box, scroll0: box?.scrollTop ?? 0, frame: 0 };
    row.classList.add("is-held");
    lay();
    glide();
    haptic(8);
  };
  const move = (e: React.PointerEvent) => {
    const h = hold.current;
    if (h?.id !== e.pointerId) return;
    h.y = e.clientY;
    lay();
  };
  const letGo = (e: React.PointerEvent) => {
    const h = hold.current;
    if (h?.id !== e.pointerId) return;
    cancelAnimationFrame(h.frame);
    hold.current = null;
    const ul = list.current;
    if (!ul) return;
    const rows = Array.from(ul.children) as HTMLElement[];
    const held = rows[h.from];
    // the others already stand where they belong, so the new order takes over without a move of theirs
    ul.classList.add("is-still");
    for (const el of rows) {
      el.style.transform = "";
      el.classList.remove("is-held");
    }
    if (h.to !== h.from) flushSync(() => swap(h.from, h.to));
    void ul.offsetHeight;
    ul.classList.remove("is-still");
    // and the one let go slides the last bit into its place
    play(held, [{ transform: `translateY(${h.dy - (h.to - h.from) * h.high}px)` }, { transform: "none" }], { duration: 320, easing: EASE.settle });
  };
  const swap = (from: number, to: number) => {
    const ids = kept.map((k) => k.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    onOrder(ids);
  };
  /** where a row moved by the keyboard has got to, for a screen reader */
  const [said, setSaid] = useState("");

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
                setSaid(zh ? `${k.name}，第 ${i + by + 1} 个，共 ${kept.length} 个` : `${k.name}, ${i + by + 1} of ${kept.length}`);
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
                maxLength={longest}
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
      <p className="ui-visually-hidden" role="status">
        {said}
      </p>
      <h3 className="arrange-more" ref={adding}>{full ? words.full : words.add}</h3>
      {!full && onFind && (
        <label className="arrange-find">
          <Search size={18} aria-hidden="true" />
          <input
            ref={field}
            type="search"
            value={find}
            placeholder={words.find}
            aria-label={words.find}
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            onFocus={() => setLooking(true)}
            // (after the tap that took the focus has landed: the list coming back moves what's under it)
            onBlur={(e) => {
              const { currentTarget } = e;
              setTimeout(() => currentTarget.value || document.activeElement === currentTarget || setLooking(false), 200);
            }}
            onChange={(e) => setFind(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && e.currentTarget.blur()}
          />
        </label>
      )}
      <div className="arrange-found" data-looking={looking ? "" : undefined}>
        {!full && !shown.length && <p className="arrange-none">{already ? words.here?.(already) : words.none}</p>}
        {!full && groups.map(([group, some]) => (
          <div className="arrange-adds" key={group} role={group ? "group" : undefined} aria-label={group || undefined}>
            {group && (
              <h4 className="arrange-area" aria-hidden="true">
                {group}
              </h4>
            )}
            {some.map((m) => (
              <button
                key={m.id}
                type="button"
                className="day-chip"
                // (the button goes as its city is added, and an iPhone ticks only while it's there)
                onClick={() =>
                  afterTap(() => {
                    onAdd(m.id);
                    sfx.pop();
                    haptic(8);
                    if (!found) return;
                    added.current = true;
                    field.current?.blur();
                    setFind("");
                    setLooking(false);
                  })
                }
              >
                <Plus size={16} aria-hidden="true" />
                {m.name}
                {!group && <small lang={zh ? "en" : "zh-CN"}>{m.other}</small>}
                <Tick />
              </button>
            ))}
          </div>
        ))}
      </div>
      {foot && !looking && <div className="arrange-foot">{foot}</div>}
    </Sheet>
  );
}
