import { Maximize2 } from "lucide-react";
import { useMemo } from "react";
import { ACT, PAPER } from "../../data/dramaPaper";
import type { DramaView, SeatView } from "../../shared/protocol";
import { useStore } from "../../store";
import { nightPapers, printed } from "./nightPapers";
import { usePicture } from "./PictureSheet";
import { Words } from "./Words";
import "./paper.css";

/** 今晚的头版: the night's papers in a pile on the last screen, each with its headline. A tap opens the whole page, to keep. */
export default function Papers({ v, nameOf, seatOf }: { v: DramaView; nameOf: (pid: string) => string; seatOf: (pid: string) => SeatView | undefined }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const papers = useMemo(() => nightPapers(v, nameOf, seatOf), [v.acts]); // eslint-disable-line react-hooks/exhaustive-deps
  const [open, sheet] = usePicture();
  if (!papers.length) return null;
  return (
    <section className="dm-pile" aria-label={zh ? "今晚的头版" : "Tonight's front pages"}>
      <h3>{zh ? "今晚的头版" : "Tonight's front pages"}</h3>
      <ul>
        {papers.map((p) => (
          <li key={p.i}>
            <button
              type="button"
              onClick={() =>
                open(`act${p.i}`, {
                  title: zh ? PAPER.zh : PAPER.en,
                  alt: `${zh ? PAPER.zh : PAPER.en}: ${zh ? p.page.head.zh : p.page.head.en}`,
                  failed: zh ? "报纸没印出来，再试一次。" : "The presses jammed. Try again.",
                  make: () => printed(p, lang),
                })
              }
            >
              <small>{(zh ? ACT.zh : ACT.en).replace("{k}", String(p.told.k))}</small>
              <strong>
                <Words text={zh ? p.page.head.zh : p.page.head.en} />
              </strong>
              <Maximize2 size={16} strokeWidth={2.6} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {sheet}
    </section>
  );
}
