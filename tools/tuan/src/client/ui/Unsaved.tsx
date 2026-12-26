// 改了还没保存 (T98): what the settings pages of 商家后台 do with a change until it's saved. It's kept on this phone as it's
// made, so a call or a closed tab loses nothing: the page opened again has it, while what the shop has is still what it was
// made over. The bar at the foot (不要了, 保存) is there only while there's something to save, and a tap on the way to
// another page is asked about first.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { dropDraft, savedDraft, saveDraft } from "../api";
import { t } from "../i18n";
import { Sheet } from "./common";

interface Left<T> {
  /** what the shop had as these were made, word for word */
  over: string;
  now: T;
}

/**
 * What a page holds over what its shop has (`saved`: undefined until it's read, null while the shop has none), kept
 * under `key`. `now` is the page's own until something's changed; `again`: what was left unsaved last time is back.
 */
export function useEdits<T extends object>(key: string, saved: T | null | undefined) {
  const over = useMemo(() => (saved === undefined ? undefined : JSON.stringify(saved)), [saved]);
  const [edits, setEdits] = useState<T | null>(null);
  const [again, setAgain] = useState(false);
  // what it was read as last, and whether anything's been typed over it here
  const read = useRef<string>();
  const typed = useRef(false);
  const changed = edits !== null && JSON.stringify(edits) !== over;
  const drop = () => {
    typed.current = false;
    setEdits(null);
    setAgain(false);
  };
  // by the time a change shows it is kept (a layout effect), so closing the page the moment after loses nothing
  useLayoutEffect(() => {
    if (over === undefined) return;
    const before = read.current;
    read.current = over;
    if (before === undefined && !edits) {
      const left = savedDraft<Left<T>>(key);
      if (left?.over === over && left.now) {
        setEdits(left.now);
        setAgain(true);
        return;
      }
    }
    // (a page kept on this phone was drawn first, and the shop has changed since: what was left over was made over the old one)
    if (before !== undefined && before !== over && edits && !typed.current) return drop();
    if (changed) saveDraft(key, { over, now: edits } satisfies Left<T>);
    else dropDraft(key);
  }, [edits, over]);
  return {
    now: edits ?? saved ?? null,
    changed,
    again: again && changed,
    set: (next: T) => {
      typed.current = true;
      setEdits(next);
    },
    /** 不要了, or saved: as the shop has it. */
    drop,
  };
}

/** The bar at the foot, while there's something to save: its form sends itself. */
export function SaveBar({ busy, onDrop }: { busy: boolean; onDrop: () => void }) {
  return (
    <div class="dock">
      <button type="button" class="btn btn-quiet" disabled={busy} onClick={onDrop}>
        {t("editDiscard")}
      </button>
      <button type="submit" class="btn btn-primary grow" aria-busy={busy} disabled={busy}>
        {t("editSave")}
      </button>
    </div>
  );
}

/** What was half written as its sheet was shut (halfway.ts) is back in it: said, with a way to begin again. */
export const LeftHere = ({ onFresh }: { onFresh: () => void }) => (
  <p class="hint row-between">
    <span>{t("halfHere")}</span>
    <button type="button" class="link-btn" onClick={onFresh}>
      {t("halfFresh")}
    </button>
  </p>
);

/**
 * A tap on the way to another page with a change unsaved: held, and asked about, in the sheet this gives back.
 * `onSave` is told where they were going: true, and the page goes on there; false (it says why not), and it stays; or
 * it goes there itself. The sheet stays until then: taken away first, the step back out of it could undo the way on.
 */
export function useLeaving(unsaved: boolean, onSave: (to: string) => Promise<boolean | void>, onDrop: () => void) {
  const [to, setTo] = useState<HTMLAnchorElement | null>(null);
  const [saving, setSaving] = useState(false);
  const going = useRef(false);
  useEffect(() => {
    if (!unsaved) return;
    going.current = false;
    const hold = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || going.current || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target || link.hasAttribute("download") || link.origin !== location.origin || link.pathname + link.search === location.pathname + location.search || link.closest("[role='dialog']")) return;
      event.preventDefault();
      event.stopPropagation();
      setTo(link);
    };
    document.addEventListener("click", hold, true);
    return () => document.removeEventListener("click", hold, true);
  }, [unsaved]);
  const go = (link: HTMLAnchorElement) => {
    going.current = true;
    if (link.isConnected) link.click();
    else location.assign(link.href);
  };
  return (
    to && (
      <Sheet
        title={t("editLeave")}
        onClose={() => !saving && setTo(null)}
        footer={
          <div class="row">
            <button
              type="button"
              class="btn btn-quiet"
              disabled={saving}
              onClick={() => {
                onDrop();
                go(to);
              }}
            >
              {t("editLeaveDrop")}
            </button>
            <button
              type="button"
              class="btn btn-primary grow"
              aria-busy={saving}
              disabled={saving}
              onClick={() => {
                setSaving(true);
                void onSave(to.href).then((saved) => {
                  setSaving(false);
                  if (saved) go(to);
                  else if (saved === false) setTo(null);
                });
              }}
            >
              {t("editSave")}
            </button>
          </div>
        }
      >
        <p>{t("editLeaveLine")}</p>
      </Sheet>
    )
  );
}
