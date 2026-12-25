// Photos picked together for several goods (T120, T132): a square a good, which takes one, or shows its own; one tapped lifts,
// and the next one tapped changes places with it. For a pasted list (PasteSheet.tsx) and for a shop's goods that have no
// picture yet (PictureSheet.tsx).
import { photoUrl } from "../api";
import { t } from "../i18n";
import "../i18n-paste";
import { IconPhoto } from "./common";

/** What a file field was just given; the same can be picked again. */
export const picked = (event: { currentTarget: HTMLInputElement }): File[] => {
  const files = [...(event.currentTarget.files ?? [])];
  event.currentTarget.value = "";
  return files;
};

/** One good's. `coming`: a glance of the one on its way, or null; `lifted`: it was tapped, another was (`moving`), or none. */
export function PicCell({ name, id, photo, coming, moving, lifted, onPick, onTap }: { name: string; id: string; photo: string | null; coming: string | null; moving: boolean; lifted: boolean; onPick: (files: File[]) => void; onTap: () => void }) {
  if (photo)
    return (
      <button type="button" class="paste-pic" aria-pressed={lifted} aria-label={moving && !lifted ? t("psSwapWith", { name }) : t("psPicOf", { name })} onClick={onTap}>
        <img src={photoUrl(photo, true)} alt="" width={64} height={64} />
      </button>
    );
  if (moving)
    return (
      <button type="button" class="paste-pic paste-pic-none" aria-label={t("psSwapWith", { name })} onClick={onTap}>
        <IconPhoto />
      </button>
    );
  return (
    <label class="paste-pic paste-pic-none photo-pick" aria-busy={coming !== null ? "true" : undefined}>
      <input type="file" accept="image/*" name={`paste-photo-${id}`} aria-label={t("psPicAdd", { name })} disabled={coming !== null} onChange={(event) => onPick(picked(event).slice(0, 1))} />
      {coming ? <img src={coming} alt="" width={64} height={64} /> : <IconPhoto />}
    </label>
  );
}

/** What to do with the one lifted: another in its place, none, or put it down. */
export function PicMove({ name, onPick, onOut, onStay }: { name: string; onPick: (files: File[]) => void; onOut: () => void; onStay: () => void }) {
  return (
    <div class="paste-move" role="group" aria-label={t("psPicOf", { name })}>
      <p class="hint" role="status">
        {t("psSwap")}
      </p>
      <div class="row">
        <label class="btn btn-quiet btn-sm photo-pick">
          <input type="file" accept="image/*" name="paste-photo-new" onChange={(event) => onPick(picked(event).slice(0, 1))} />
          {t("psPicNew")}
        </label>
        <button type="button" class="btn btn-quiet btn-sm" onClick={onOut}>
          {t("psPicOut")}
        </button>
        <button type="button" class="btn btn-quiet btn-sm" onClick={onStay}>
          {t("psStay")}
        </button>
      </div>
    </div>
  );
}
