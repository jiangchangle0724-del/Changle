// The flower to take along: a picture of the year's (Year.tsx), of a month's (Review.tsx) or of a trip's (TripKeep.tsx),
// as it will be, and what to do with it. Drawn on this device; without amounts unless the box is ticked, each time, and never with a merchant's
// name on it (assessment 1.37). What it means is told as the year's story tells it.
import type { ComponentChildren } from "preact";
import { useEffect, useId, useRef, useState } from "preact/hooks";
import { meaningOf } from "../../../src/app/yearstory";
import type { MonthSum } from "../../../src/app/month";
import { getLang, t, type Key } from "../i18n";
import type { Stage } from "./bloomstage";
import { categoryClass } from "./category";
import { monthName } from "./charts";
import { amountText, Note, useLang } from "./common";
import { installed } from "./install";
import { drawPoster, type Poster } from "./poster";
import { useSheet } from "./sheet";

const MEANINGS: Record<string, Key> = {
  groceries: "meansGroceries", dining: "meansDining", travel: "meansTravel", shopping: "meansShopping", transport: "meansTransport", gifts: "meansGifts", entertainment: "meansEntertainment",
  health: "meansHealth", education: "meansEducation", family: "meansFamily", kept: "meansKept",
};
/** The words for what a flower means (yearstory.ts, `meaningOf`). */
export const meaningText = (meaning: string): string => t(MEANINGS[meaning] ?? "meansMixed");

export type Kept = Pick<Poster, "whose" | "large" | "beside" | "meaning"> & {
  /** Of a trip: its map, and what the flower on it is made of. */
  trip?: Omit<NonNullable<Poster["trip"]>, "petals"> & { petals: readonly (string | null)[] };
  /** Whose flower: anything that can give a picture of it. */
  stage: Pick<Stage, "picture"> | null;
  spending: number; currency: string;
  /** What was kept: said only when there was something, and it is known. */
  net: number;
  /** The file's name, without its end. */
  file: string;
  /** What is read out in the picture's place. */
  said: string;
};

export function Keep({ stage, whose, large, beside, trip, meaning, spending, net, currency, file: name, said }: Kept) {
  const picture = useRef<HTMLCanvasElement>(null);
  /** The picture as a file: made as soon as it is drawn (a phone only shares what is ready when the finger lifts). */
  const file = useRef<Promise<File | null>>(Promise.resolve(null));
  const [flower, setFlower] = useState<ImageData | null>(null), [figures, setFigures] = useState(false);
  useEffect(() => {
    let live = true;
    stage?.picture(1120, 1120, { far: 5.9 }, (made) => { if (live) setFlower(made); });
    return () => { live = false; };
  }, [stage]);
  const shares = typeof navigator.canShare === "function" && navigator.canShare({ files: [new File([], "a.png", { type: "image/png" })] });
  useEffect(() => {
    const it = picture.current!, style = getComputedStyle(it);
    if (!flower) return;
    const probe = document.createElement("span");
    probe.className = "sr-only";
    it.parentElement!.append(probe);
    const ink = (token: string): string => { probe.style.color = `var(${token})`; return getComputedStyle(probe).color; };
    const petal = (category: string | null): string => { probe.className = `petal ${categoryClass(category)}`; probe.style.color = ""; const colour = getComputedStyle(probe).color; probe.className = "sr-only"; return colour; };
    const poster: Poster = {
      whose, large, ...(beside ? { beside } : {}), ...(trip ? { trip: { ...trip, petals: trip.petals.map(petal) } } : {}), saying: t("yearMeaning"), meaning, brand: getLang() === "zh" ? "心里有数 MoneyLens" : "MoneyLens 心里有数", place: "money.changle.ca",
      figures: figures ? t(net > 0 ? "yearFigures" : "yearFigureSpent", { spent: amountText(spending, currency), kept: amountText(net, currency) }) : null,
    };
    const draw = (): void => {
      drawPoster(it, flower, poster, ink, style.fontFamily);
      file.current = new Promise((done) => it.toBlob((blob) => done(blob && new File([blob], `${name}.png`, { type: "image/png" })), "image/png"));
    };
    draw();
    // (the page's own letters may still be on their way)
    let live = true;
    void Promise.all(["700 54px", "800 86px", "600 34px", "500 28px"].map((f) => document.fonts.load(`${f} ${style.fontFamily}`, "2026 MoneyLens"))).then(() => { if (live) draw(); }, () => {});
    return () => { live = false; probe.remove(); };
  }, [figures, flower]);
  const save = async (): Promise<void> => {
    const made = await file.current;
    if (!made) return;
    const url = URL.createObjectURL(made), link = document.createElement("a");
    link.href = url;
    link.download = made.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
  const send = async (): Promise<void> => {
    const made = await file.current;
    if (made) await navigator.share({ files: [made] }).catch(() => { /* (put away without sending) */ });
  };
  return <>
    <canvas class="keep-picture" ref={picture} role="img" aria-label={said} />
    <label class="check keep-figures"><input type="checkbox" checked={figures} onChange={(e) => setFigures(e.currentTarget.checked)} /><span>{t("yearAmounts")}</span></label>
    <div class="keep-acts">
      {shares && <button type="button" class="btn btn-primary btn-lg" disabled={!flower} onClick={() => void send()}>{t("yearShare")}</button>}
      {/* (an iPhone's app on the home screen has no downloads, see `giveFile`: there the sheet has 存储图像 itself) */}
      {!(shares && installed()) && <button type="button" class={shares ? "btn btn-quiet btn-lg" : "btn btn-primary btn-lg"} disabled={!flower} onClick={() => void save()}>{t("yearSave")}</button>}
    </div>
  </>;
}

/** The sheet that a month's or a trip's is on, over the screen it is of. */
export function KeepSheet({ heading, back, children }: { heading: string; back: () => void; children: ComponentChildren }) {
  useLang();
  const dialog = useRef<HTMLDialogElement>(null), title = useId();
  const close = useSheet(dialog, back, (sheet) => sheet.querySelector<HTMLElement>("h2")!.focus({ preventScroll: true }));
  return <dialog class="ask-sheet" aria-labelledby={title} ref={dialog} onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
    <div class="ask-content">
      <div class="sheet-handle" aria-hidden="true" />
      <div class="hero-head">
        <h2 id={title} tabIndex={-1}>{heading}</h2>
        <button type="button" class="btn btn-quiet" aria-label={t("yearClose")} onClick={() => close()}>
          <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <div class="keep">{children}</div>
    </div>
  </dialog>;
}

/** The licences, which are a page of nothing but words, under the words that led to them (`LicenceLink`, MonthCard.tsx). */
export function Licences({ heading, back }: { heading: string; back: () => void }) {
  const [said, say] = useState<string | null>("");
  useEffect(() => void fetch("/licences.txt").then((answer) => (answer.ok ? answer.text() : null)).catch(() => null).then(say), []);
  return <KeepSheet heading={heading} back={back}>{said === null ? <Note tone="error">{t("endOffline")}</Note> : <pre class="words">{said}</pre>}</KeepSheet>;
}

/** A month's. */
export function MonthKeep({ stage, month, of, currency, back }: { stage: Kept["stage"]; month: string; of: Pick<MonthSum, "shares" | "income" | "net" | "spending" | "known">; currency: string; back: () => void }) {
  const name = monthName(month), meaning = meaningText(meaningOf(of));
  return <KeepSheet heading={t("keepMonth", { month: name })} back={back}>
    <Keep stage={stage} whose={t("yearMine") + " " + month.slice(0, 4)} large={name} meaning={meaning} spending={of.spending} net={of.known === false ? 0 : of.net} currency={currency} file={`moneylens-${month}`} said={t("keepSaid", { month: name, meaning })} />
  </KeepSheet>;
}
