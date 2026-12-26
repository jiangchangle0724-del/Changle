import { Ellipsis, EllipsisVertical, Share, SquarePlus, TextAlignStart } from "lucide-react";
import type { ReactNode } from "react";
import type { Lang, T } from "../i18n";
import { PageMenuBox } from "../ui/PageMenuBox";
import "./installSteps.css";

const GLYPHS: Record<string, ReactNode> = {
  share: <Share aria-hidden="true" />,
  plus: <SquarePlus aria-hidden="true" />,
  page: <TextAlignStart aria-hidden="true" />,
  box: <PageMenuBox aria-hidden="true" />,
  dots: <Ellipsis aria-hidden="true" />,
  more: <EllipsisVertical aria-hidden="true" />,
};

/** What to tap in a browser's own menus, each button drawn where the words name it ({share}, {page}…: lib/install.ts, lib/toolbar.ts). */
export const withGlyphs = (text: string) =>
  text.split(/\{(\w+)\}|(「[^」]*」)/).map((part, i) =>
    !part ? null : i % 3 === 1 ? (
      <i key={i} className="install-glyph">
        {GLYPHS[part]}
      </i>
    ) : i % 3 === 2 ? (
      // (a button's name in one piece, its bracket with it)
      <span key={i} className="install-name">
        {part}
      </span>
    ) : (
      part
    ),
  );

/** `at`: the one a picture beside them is showing */
export function InstallSteps({ steps, lang, at = -1 }: { steps: T[]; lang: Lang; at?: number }) {
  return (
    <ol className="install-steps">
      {steps.map((s, i) => (
        <li key={s.en} data-on={i === at ? "" : undefined}>
          <span>{withGlyphs(s[lang])}</span>
        </li>
      ))}
    </ol>
  );
}
