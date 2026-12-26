// 帮你提亮 (T178): under a merchant's pictures of the goods, that some were taken in the dark and are lighter now, and the way
// back to how they were taken (and lighter again). What makes them so: src/engine/tone.ts, and photos-my.ts, which knows
// what each picture sent since the page was opened came from.
import { useState } from "preact/hooks";
import { t } from "../i18n";
import { IconSun } from "./icons-my";
import { otherOf, photoProblem, sentAs } from "./photos-my";

/** `onSwap`: these pictures (by name) are to be those instead. */
export function LitLine({ slug, photos, onSwap }: { slug: string; photos: readonly string[]; onSwap: (now: ReadonlyMap<string, string>) => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const lit = photos.filter((id) => sentAs(id)?.lit);
  const some = lit.length ? lit : photos.filter((id) => sentAs(id)?.other);
  if (!some.length) return null;
  async function swap() {
    setBusy(true);
    setProblem(null);
    const now = new Map<string, string>();
    try {
      for (const id of some) now.set(id, await otherOf(slug, id));
    } catch (e) {
      setProblem(photoProblem(e));
    }
    setBusy(false);
    if (now.size) onSwap(now);
  }
  return (
    <>
      <p class="photo-lit">
        <IconSun size={18} />
        <span role="status">{t(!lit.length ? "litPlain" : photos.length > 1 ? "litMany" : "litOne", { n: some.length })}</span>
        <button type="button" class="link-btn" disabled={busy} aria-busy={busy ? "true" : undefined} onClick={() => void swap()}>
          {t(lit.length ? "litUndo" : "litAgain")}
        </button>
      </p>
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}
