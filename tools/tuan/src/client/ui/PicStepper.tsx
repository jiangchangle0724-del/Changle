// How many of a good are in the cart, on its picture (T240, after Steve's recording of Uber Eats, 2027-01-01). Tapped, the +
// opens into less, how many and more, along the picture's foot, and the + stays where the finger is. Once the page is
// looked on, that folds to the number alone: the pictures are seen whole again, and the numbers say what's in the cart.
// A tap on one opens it again.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { t } from "../i18n";
import { IconBin, IconMinus, IconPlus } from "./common";

/** Scrolled on so far (px), so long after the last tap on it (ms: a tile under the cart's bar is moved clear of it meanwhile, fly.ts). */
const [ON, AFTER] = [24, 700];

/** `last`: one less, and it's out of the cart. `arrives`: put in just now, not there since the page opened. `stays`: open for good, where what's to be put in is all the page is for (Extra.tsx). */
export function PicStepper({ text, name, last, canMore, arrives, stays = false, onLess, onMore }: { text: string; name: string; last: boolean; canMore: boolean; arrives: boolean; stays?: boolean; onLess: () => void; onMore: () => void }) {
  const [open, setOpen] = useState(arrives || stays);
  const [arrived] = useState(arrives);
  const box = useRef<HTMLDivElement>(null);
  const tapped = useRef({ at: 0, y: 0 });
  const touch = () => (tapped.current = { at: performance.now(), y: scrollY });
  /** opened from the keyboard, which goes on from here */
  const keys = useRef(false);
  useEffect(() => {
    if (!open || stays) return;
    touch();
    const fold = ({ target }: Event) => {
      const { at, y } = tapped.current;
      const mine = target === document ? Math.abs(scrollY - y) > ON : target instanceof Element && target.contains(box.current);
      // (a keyboard is on it: it stays)
      if (mine && performance.now() - at > AFTER && !box.current?.querySelector(":focus-visible")) setOpen(false);
    };
    document.addEventListener("scroll", fold, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", fold, { capture: true });
  }, [open]);
  useLayoutEffect(() => {
    if (open && keys.current) box.current?.querySelector<HTMLElement>(".pic-more")?.focus();
    keys.current = false;
  }, [open]);
  const press = (what: () => void) => () => {
    touch();
    what();
  };
  return (
    <div ref={box} class={arrived ? "pic-step pic-step-new" : "pic-step"} data-open={open ? "" : undefined}>
      <button type="button" class="pic-less" aria-label={t("less", { name })} onClick={press(onLess)}>
        {last ? <IconBin size={16} /> : <IconMinus size={16} />}
      </button>
      <output class="pic-n" aria-live="polite">
        {text}
      </output>
      <button type="button" class="pic-more" aria-label={t("more", { name })} onClick={press(onMore)} disabled={!canMore}>
        <IconPlus size={16} />
      </button>
      {!open && (
        <button
          type="button"
          class="pic-open"
          aria-label={`${text} · ${t("picQty", { name })}`}
          onClick={(event) => {
            keys.current = event.detail === 0;
            setOpen(true);
          }}
        />
      )}
    </div>
  );
}
