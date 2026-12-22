/**
 * 两清时刻's picture, in a sheet (moment.ts says what is on it, paint.ts draws it; PosterSheet.tsx
 * shows and sends it): made each time it opens.
 */
import { useMemo } from "react";
import type { Lang } from "../i18n";
import type { Ledger, Settlement } from "./core";
import { momentOf } from "./moment";
import { lookOf, paintMoment } from "./paint";
import { PosterSheet } from "./PosterSheet";
import { say } from "./words";

export function MomentSheet({ open, onClose, ledger, plan, lang }: { open: boolean; onClose: () => void; ledger: Ledger; plan: Settlement; lang: Lang }) {
  const year = new Date().getFullYear();
  // (a new picture only when what is on it changes)
  const content = useMemo(() => JSON.stringify(momentOf(ledger, plan, lang, year)), [ledger, plan, lang, year]);
  return (
    <PosterSheet
      open={open}
      onClose={onClose}
      lang={lang}
      title={say(lang, "momentTitle")}
      failed="momentFailed"
      content={content}
      make={async () => {
        const m = momentOf(ledger, plan, lang, year);
        return { canvas: await paintMoment(m, lookOf(m.world)), text: m.text };
      }}
    />
  );
}
