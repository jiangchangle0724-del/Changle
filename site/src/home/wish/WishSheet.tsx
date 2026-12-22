import { BellRing, Check, Share2 } from "lucide-react";
import { lazy, Suspense, useState, type CSSProperties } from "react";
import { Sheet } from "../../components/Sheet";
import type { Lang } from "../../i18n";
import { ago } from "../../lib/time";
import type { Wish } from "../../shared/wish";
import { Button } from "../../ui/Button";
import { PAPERS } from "./jar/papers";
import { WantButton } from "./Slip";
import { goTo, paper, said, W, whose } from "./words";

// only the owner's phone ever loads these
const Owner = lazy(() => import("./Owner").then((m) => ({ default: m.Owner })));

const STEPS = ["new", "planned", "done"] as const;

/** One wish, all of it: what it says, how far it has come, and what you can do about it. */
export function WishSheet({
  wish,
  lang,
  admin,
  locked,
  signedIn,
  onClose,
  onWant,
  onShare,
  onTell,
  onTakeOut,
  onChanged,
}: {
  wish: Wish | null;
  lang: Lang;
  admin: boolean;
  /** the owner's rights aren't open on this phone */
  locked: boolean;
  signedIn: boolean;
  onClose: () => void;
  onWant: (w: Wish) => void;
  onShare: (w: Wish) => void;
  onTell: (w: Wish, on: boolean) => void;
  onTakeOut: (w: Wish) => void;
  /** the owner changed something: the list is fetched again */
  onChanged: () => void;
}) {
  // (it stays on the sheet while the sheet goes down)
  const [kept, setKept] = useState(wish);
  if (wish && wish !== kept) setKept(wish);
  const w = wish ?? kept;
  const [sure, setSure] = useState<number | null>(null);
  if (!w) return null;
  const words = said(w, lang);
  const at = STEPS.indexOf(w.status);
  return (
    <Sheet
      open={!!wish}
      onClose={onClose}
      title={<span data-copy-off>{words}</span>}
      gel={PAPERS[paper(w)]}
      art={<span className="star-pic wish-sheet-star" style={{ ["--n" as string]: paper(w) } as CSSProperties} aria-hidden="true" />}
    >
      <div className="wish-sheet">
        <p className="wish-sheet-by">
          <span>{whose(w, lang)}</span>
          {!w.house && <span>{ago(w.at, lang)}</span>}
        </p>
        {w.held && <p className="wish-sheet-note">{(w.mine ? W.held : W.heldOwner)[lang]}</p>}
        {(w.desc || w.rules) && (
          <div className="wish-sheet-more" data-copy-off>
            {w.desc && <p>{w.desc}</p>}
            {w.rules && <p>{w.rules}</p>}
          </div>
        )}
        {words !== w.text && (
          <p className="wish-sheet-orig" data-copy-off lang={lang === "zh" ? "en" : "zh-CN"}>
            {w.text}
          </p>
        )}
        <ol className="wish-steps" style={{ ["--at" as string]: at } as CSSProperties}>
          {STEPS.map((s, i) => (
            <li key={s} data-on={i <= at || undefined} aria-current={i === at ? "step" : undefined}>
              <i aria-hidden="true">{i < at || w.status === "done" ? <Check /> : null}</i>
              {W[s === "new" ? "inJar" : s][lang]}
            </li>
          ))}
        </ol>
        <div className="wish-sheet-do">
          {w.status === "done" && w.made ? (
            <a className="btn btn-primary btn-lg" href={w.made}>
              {goTo(w.made, lang)}
            </a>
          ) : (
            <WantButton wish={w} lang={lang} onWant={onWant} />
          )}
          <Button tone="quiet" size="lg" icon={Share2} onClick={() => onShare(w)}>
            {W.share[lang]}
          </Button>
        </div>
        {w.mine && w.status !== "done" && (
          <div className="wish-sheet-mine">
            <button type="button" aria-pressed={!!w.mail} onClick={() => onTell(w, !w.mail)}>
              <BellRing aria-hidden="true" />
              <span>
                <strong>{W[w.mail ? "untell" : "tell"][lang]}</strong>
                <small>{W[w.mail ? "telling" : signedIn ? "telling" : "signIn"][lang]}</small>
              </span>
            </button>
            {w.status === "new" && (
              <button type="button" className="is-out" onClick={() => (sure === w.id ? onTakeOut(w) : setSure(w.id))}>
                {W[sure === w.id ? "takeOutSure" : "takeOut"][lang]}
              </button>
            )}
          </div>
        )}
        {admin && (
          <Suspense fallback={null}>
            <Owner wish={w} lang={lang} locked={locked} onChanged={onChanged} onClose={onClose} />
          </Suspense>
        )}
      </div>
    </Sheet>
  );
}
