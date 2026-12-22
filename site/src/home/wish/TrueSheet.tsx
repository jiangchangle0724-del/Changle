import { Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { Confetti } from "../../components/Figure";
import { Sheet } from "../../components/Sheet";
import type { Lang } from "../../i18n";
import type { Wish } from "../../shared/wish";
import { Art } from "../../ui/Art";
import { gameAt } from "./have";
import { fill, said, W } from "./words";
import "./true.css";

/** The news that a wish came true: the toy it became, and the way to it. */
export function TrueSheet({ wish, lang, onClose, children }: { wish: Pick<Wish, "text" | "zh" | "en" | "made"> | null; lang: Lang; onClose: () => void; /** what comes with it: the reward, or how to get it */ children?: ReactNode }) {
  const toy = gameAt(wish?.made);
  return (
    <Sheet open={!!wish} onClose={onClose} title={W.true[lang]} gel="#ffcf5a">
      {wish && (
        <div className="true">
          <span className="true-toy">
            <Art name={toy ?? "wish"} set="hero" eager />
            <Confetti className="true-confetti" n={22} />
          </span>
          <p className="true-lead">
            <span>{fill(W.trueName[lang], { w: said(wish, lang) })}</span>
            {W.trueBody[lang]}
          </p>
          {wish.made && (
            <a className="btn btn-primary btn-lg btn-block" href={wish.made} onClick={onClose}>
              <Sparkles size={18} aria-hidden="true" />
              {W[toy ? "play" : "open"][lang]}
            </a>
          )}
          {children}
        </div>
      )}
    </Sheet>
  );
}
