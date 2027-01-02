// 一次加好照片 (T132, src/engine/pictures.ts): the shop's goods that have no picture, each a square. The photos picked all at
// once go to them in order, one each; two change places with a tap on each. Saved, they're on the goods wherever the shop
// sells them, its own list and its group buys, without the editor. From 商品 (MyGoods.tsx).
import { useEffect, useRef, useState } from "preact/hooks";
import type { PicturesPage } from "../../api";
import type { BareGood } from "../../engine/pictures";
import { ask } from "../api";
import { t } from "../i18n";
import "../i18n-paste";
import { money, Sheet, Skeleton } from "./common";
import { tick as felt } from "./haptic";
import { TroublePanel, troubleOf, type Trouble } from "./My";
import { PicCell, picked, PicMove } from "./PhotoCells";
import { LitLine } from "./PhotoLight";
import { glance, photoProblem, sendGood } from "./photos-my";
import { Grows } from "./Grows";

interface Cell {
  good: BareGood;
  photo: string | null;
  /** a glance of the one on its way, or null */
  coming: string | null;
}
const at = (slug: string): string => `/my/shops/${slug}/pictures`;
/** What was picked and not saved yet, for the sheet closed by mistake: its shop, and each good's. */
let kept: { slug: string; photos: ReadonlyMap<string, string> } | null = null;

export function PictureSheet({ slug, onClose, onSaved }: { slug: string; onClose: () => void; onSaved: (n: number) => void }) {
  const [cells, setCells] = useState<Cell[] | null>(null);
  // (as they stand this moment, for what's sent one after another)
  const now = useRef<Cell[]>([]);
  now.current = cells ?? [];
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [moving, setMoving] = useState<number | null>(null);
  const [sending, setSending] = useState<{ n: number; of: number } | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = () => {
    setTrouble(null);
    ask<PicturesPage>(at(slug), { signedIn: true }).then(
      ({ goods }) => {
        const had = kept?.slug === slug ? kept.photos : null;
        setCells(goods.map((good) => ({ good, photo: had?.get(good.name) ?? null, coming: null })));
      },
      (e) => setTrouble(troubleOf(e)),
    );
  };
  useEffect(load, []);
  const change = (next: Cell[]) => {
    now.current = next;
    setCells(next);
    kept = { slug, photos: new Map(next.flatMap(({ good, photo }) => (photo ? [[good.name, photo] as const] : []))) };
  };
  const set = (n: number, more: Partial<Cell>) => change(now.current.map((cell, one) => (one === n ? { ...cell, ...more } : cell)));

  /** Photos picked together go to the goods that have none, from the top; one picked for a good goes there. */
  async function pick(files: File[], only?: number) {
    if (!files.length || sending) return;
    setSaid(null);
    setMoving(null);
    const free = only === undefined ? now.current.flatMap((cell, n) => (cell.photo || cell.coming ? [] : [n])) : [only];
    const taken = files.slice(0, free.length);
    setSending({ n: 1, of: taken.length });
    // (what's picked shows at once, small)
    await Promise.all(taken.map(async (file, n) => set(free[n], { photo: null, coming: (await glance(file)) ?? "" })));
    for (const [n, file] of taken.entries()) {
      setSending({ n: n + 1, of: taken.length });
      try {
        set(free[n], { photo: await sendGood(slug, file), coming: null });
      } catch (e) {
        for (const one of free.slice(n, taken.length)) set(one, { coming: null });
        setSaid(photoProblem(e));
        break;
      }
    }
    setSending(null);
    if (files.length > taken.length) setSaid((one) => one ?? t("psTooMany", { n: files.length - taken.length }));
  }
  function tap(n: number) {
    if (moving === null || moving === n) return setMoving(moving === n ? null : n);
    const [one, other] = [now.current[moving].photo, now.current[n].photo];
    change(now.current.map((cell, m) => (m === moving ? { ...cell, photo: other } : m === n ? { ...cell, photo: one } : cell)));
    setMoving(null);
    felt();
  }
  const ready = (cells ?? []).filter((cell) => cell.photo);
  async function save() {
    setBusy(true);
    setSaid(null);
    try {
      await ask<PicturesPage>(at(slug), { method: "POST", body: { pictures: ready.map(({ good, photo }) => ({ name: good.name, photo })) }, signedIn: true });
      kept = null;
      onSaved(ready.length);
    } catch (e) {
      setSaid(photoProblem(e));
      setBusy(false);
    }
  }
  return (
    <Sheet
      title={t("picTitle")}
      onClose={onClose}
      footer={
        cells && cells.length > 0 && (
          moving !== null && cells[moving]?.photo ? (
            <PicMove name={cells[moving].good.name} onPick={(files) => void pick(files, moving)} onOut={() => { set(moving, { photo: null }); setMoving(null); }} onStay={() => setMoving(null)} />
          ) : (
            <div class="row pic-acts">
              {ready.length < cells.length && !sending && (
                <label class={ready.length ? "btn btn-quiet photo-pick" : "btn btn-primary grow photo-pick"}>
                  <input type="file" accept="image/*" multiple name="pictures" disabled={busy} onChange={(event) => void pick(picked(event))} />
                  {t(ready.length ? "picMore" : "psPics")}
                </label>
              )}
              {(ready.length > 0 || sending) && (
                <button type="button" class="btn btn-primary grow" disabled={sending !== null || busy} aria-busy={sending || busy ? "true" : undefined} onClick={() => void save()}>
                  {sending ? t("psSending", { n: sending.n, of: sending.of }) : t("picSave", { n: ready.length })}
                </button>
              )}
            </div>
          )
        )
      }
    >
      <Grows />
      {trouble ? (
        <TroublePanel trouble={trouble} onRetry={load} />
      ) : !cells ? (
        <Skeleton />
      ) : !cells.length ? (
        <p class="hint">{t("picDone")}</p>
      ) : (
        <div class="stack">
          <p class="hint">{t("picLead")}</p>
          {!sending && <LitLine slug={slug} photos={ready.flatMap(({ photo }) => photo ?? [])} onSwap={(to) => change(now.current.map((cell) => ({ ...cell, photo: to.get(cell.photo ?? "") ?? cell.photo })))} />}
          {said && (
            <p class="problem" role="alert">
              {said}
            </p>
          )}
          <ul class="pic-grid">
            {cells.map(({ good, photo, coming }, n) => (
              <li key={good.name}>
                <PicCell name={good.name} id={String(n)} photo={photo} coming={coming} moving={moving !== null} lifted={moving === n} onPick={(files) => void pick(files, n)} onTap={() => tap(n)} />
                <span class="pic-name">{good.name}</span>
                <span class="hint">{money(good.price)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
}
