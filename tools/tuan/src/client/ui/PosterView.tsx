// A poster in a sheet (a group buy's, MyOffer.tsx; a shop's, ShopPoster.tsx): drawn on the phone by `draw`,
// shown, and kept with a long press, saved or sent on. Only the merchant's pages load this.
import { useEffect, useRef, useState } from "preact/hooks";
import { inWeChat, t } from "../i18n";
import { saveFile } from "../save";
import { Sheet, Stepper, useLang } from "./common";

export function PosterView({ name, draw, onClose, title = t("posterTitle") }: { name: string; draw: () => Promise<Blob>; onClose: () => void; title?: string }) {
  useLang();
  return (
    <Sheet title={title} onClose={onClose}>
      <PosterPicture name={name} draw={draw} />
    </Sheet>
  );
}

/** `quiet`: a page to print (PrintPages): the PDF is the way to keep it, but in WeChat. */
export function PosterPicture({ name, draw, size: [width, height] = [1080, 1440], quiet = false }: { name: string; draw: () => Promise<Blob>; size?: readonly [number, number]; quiet?: boolean }) {
  useLang();
  const [made, setMade] = useState<{ url: string; file: File } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    void (async () => {
      try {
        const blob = await draw();
        // (a data: address, which the page's rules let a picture come from, and which WeChat saves on a long press)
        const url = await new Promise<string>((done, fail) => {
          const reader = new FileReader();
          reader.onload = () => done(String(reader.result));
          reader.onerror = () => fail(reader.error);
          reader.readAsDataURL(blob);
        });
        if (!gone) setMade({ url, file: new File([blob], quiet ? `${name}.png` : `${name} ${t("posterFile")}.png`, { type: "image/png" }) });
      } catch (e) {
        console.error("tuan poster", e);
        if (!gone) setFailed(true);
      }
    })();
    return () => {
      gone = true;
    };
  }, []);
  const sendable = made !== null && typeof navigator.canShare === "function" && navigator.canShare({ files: [made.file] });
  if (failed) return <p class="problem">{t("posterFailed")}</p>;
  if (!made) return <p class="loading">{t("posterBusy")}</p>;
  return (
    <>
      <img class="poster-img" src={made.url} alt={name} width={width} height={height} />
      {(!quiet || inWeChat()) && <p class="hint">{t(quiet ? "printWeChat" : "posterHold")}</p>}
      {!inWeChat() && (
        <div class="row">
          <a class={quiet ? "btn btn-quiet btn-sm" : "btn btn-primary btn-sm"} href={made.url} download={made.file.name}>
            {t("posterSave")}
          </a>
          {sendable && (
            <button type="button" class="btn btn-quiet btn-sm" onClick={() => void navigator.share({ files: [made.file], title: name }).catch(() => undefined)}>
              {t("posterShare")}
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** As many pages as have a button each; past that, one after another. */
const TABS_MOST = 5;
/**
 * Pages to print (桌码's codes, 袋子标签): all of them as one PDF, made here, and each as it will look (in WeChat, which
 * can't keep a file, that's how they're kept). `printed`: all that's on them; once it's something else, the file is made
 * again. `size`: a page's dots; `fine`, for the printer, has twice as many.
 */
export function PrintPages({ name, pages, printed, size, paper, draw }: { name: string; pages: number; printed: string; size: readonly [number, number]; /** in inches */ paper: readonly [number, number]; draw: (page: number, fine: boolean) => Promise<Blob> }) {
  const [at, setAt] = useState(0);
  // the page it's drawing, while it makes the PDF; then the file, to send on
  const [drawing, setDrawing] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const now = useRef(printed);
  now.current = printed;
  useEffect(() => {
    setFile(null);
    setAt(0);
  }, [printed]);
  async function print() {
    if (drawing !== null) return;
    if (file) return saveFile(file.name, file);
    setFailed(false);
    setDrawing(0);
    try {
      const { pdfOf } = await import("../pdf");
      const drawn: Uint8Array<ArrayBuffer>[] = [];
      for (let n = 0; n < pages; n++) {
        setDrawing(n);
        drawn.push(new Uint8Array(await (await draw(n, true)).arrayBuffer()));
        // (something else is to be printed by now)
        if (now.current !== printed) return setDrawing(null);
      }
      const made = new File([pdfOf(drawn, size[0] * 2, size[1] * 2, paper)], `${name}.pdf`, { type: "application/pdf" });
      setFile(made);
      saveFile(made.name, made);
    } catch (e) {
      console.error("tuan print", e);
      setFailed(true);
    }
    setDrawing(null);
  }
  const sendable = file !== null && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  const shown = Math.min(at, pages - 1);
  return (
    <>
      {!inWeChat() && (
        <div class="row">
          <button type="button" class="btn btn-primary grow" disabled={drawing !== null} aria-busy={drawing !== null} onClick={() => void print()}>
            {drawing !== null ? t("printBusy", { n: drawing + 1, of: pages }) : t(file ? "printAgain" : "printPdf", { n: pages })}
          </button>
          {sendable && (
            <button type="button" class="btn btn-quiet" onClick={() => void navigator.share({ files: [file], title: file.name }).catch(() => undefined)}>
              {t("posterShare")}
            </button>
          )}
        </div>
      )}
      {failed && (
        <p class="problem" role="alert">
          {t("printFailed")}
        </p>
      )}
      {pages > TABS_MOST ? (
        <div class="row-between">
          <span class="hint">{t("printWhich", { n: shown + 1, of: pages })}</span>
          <Stepper text={String(shown + 1)} lessLabel={t("printPrev")} moreLabel={t("printNext")} canLess={shown > 0} canMore={shown < pages - 1} onLess={() => setAt(shown - 1)} onMore={() => setAt(shown + 1)} />
        </div>
      ) : pages > 1 && (
        <div class="row" role="group" aria-label={name}>
          {Array.from({ length: pages }, (_, n) => (
            <button type="button" key={n} class="tab" aria-pressed={n === shown} onClick={() => setAt(n)}>
              {t("printPage", { n: n + 1 })}
            </button>
          ))}
        </div>
      )}
      <PosterPicture key={`${shown}/${printed}`} name={`${name} ${shown + 1}`} size={size} quiet draw={() => draw(shown, false)} />
    </>
  );
}
