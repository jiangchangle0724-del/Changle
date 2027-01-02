// A poster in a sheet (a group buy's, MyOffer.tsx; a shop's, ShopPoster.tsx): drawn on the phone (flyer.ts), shown,
// and kept with a long press, saved or sent on; of all there is, or of one good alone (T166). And other pictures drawn
// to be printed or posted. Only the merchant's pages load this.
import { useEffect, useRef, useState } from "preact/hooks";
import type { Color } from "../../engine/look";
import { fetched } from "../again";
import { photoUrl } from "../api";
import { inWeChat, t } from "../i18n";
import { saveFile } from "../save";
import { type Drawing, useDrawing } from "./drawing";
import { brandStyle, Sheet, Stepper, useLang } from "./common";
import type { FlyerParts } from "./flyer";
import { KeepPicture } from "./Keep";
import { signOf } from "./standin";

/** One good alone, as a picture of its own. */
export interface PosterGood {
  id: string;
  name: string;
  photo: string | null;
  parts: () => FlyerParts;
}
/** What's on it, drawn (flyer.ts comes with the first one). */
export const flyerOf = async (parts: FlyerParts): Promise<Blob> => (await fetched(() => import("./flyer"))).drawFlyer(parts);

export function PosterView({ name, draw, onClose, title = t("posterTitle"), color = "amber", goods = [] }: { name: string; draw: () => Promise<Blob>; onClose: () => void; title?: string; /** its shop's */ color?: Color; /** what else it can be of */ goods?: PosterGood[] }) {
  useLang();
  const [of, setOf] = useState("");
  const one = goods.find((good) => good.id === of);
  const called = one?.name ?? name;
  const drawing = useDrawing(`${called} ${t("posterFile")}`, one ? () => flyerOf(one.parts()) : draw, of);
  return (
    <Sheet title={title} onClose={onClose} footer={drawing.made && !inWeChat() ? <PosterWays drawing={drawing} /> : undefined}>
      {goods.length > 0 && (
        <div class="pick-goods" role="group" aria-label={t("posterWhich")}>
          <button type="button" class="pick-good" aria-pressed={!one} onClick={() => setOf("")}>
            <span class="pick-pic pick-all" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <span class="pick-name">{t("posterAll")}</span>
          </button>
          {goods.map((good) => (
            <button type="button" key={good.id} class="pick-good" aria-pressed={good === one} onClick={() => setOf(good.id)}>
              <span class="pick-pic" aria-hidden="true">
                {good.photo ? <img src={photoUrl(good.photo, true)} alt="" loading="lazy" decoding="async" /> : signOf(good.name)}
              </span>
              <span class="pick-name">{good.name}</span>
            </button>
          ))}
        </div>
      )}
      <PosterPlace drawing={drawing} name={called} color={color} size={POSTER} />
      {!drawing.failed && <p class="hint">{t("posterHold")}</p>}
    </Sheet>
  );
}

const POSTER = [1080, 1440] as const;
/** Where the picture comes: its place is there before it. */
function PosterPlace({ drawing: { made, failed }, name, color, size: [width, height] }: { drawing: Drawing; name: string; color: Color; size: readonly [number, number] }) {
  if (failed) return <p class="problem">{t("posterFailed")}</p>;
  return (
    <div class="drawn" style={{ ...brandStyle(color), aspectRatio: `${width} / ${height}` }}>
      {made ? <img key={made.url} class="poster-img" tabIndex={0} src={made.url} alt={name} width={width} height={height} /> : <p role="status">{t("posterBusy")}</p>}
    </div>
  );
}
/** Sent on, where the phone does that (its share sheet saves a picture too), and saved. */
function PosterWays({ drawing: { made, share }, quiet = false }: { drawing: Drawing; quiet?: boolean }) {
  return (
    <div class="row">
      {share && (
        <button type="button" class={quiet ? "btn btn-quiet btn-sm" : "btn btn-primary grow"} onClick={() => void share()}>
          {t("posterShare")}
        </button>
      )}
      <KeepPicture made={made} class={quiet ? "btn btn-quiet btn-sm" : share ? "btn btn-quiet grow" : "btn btn-primary grow"}>
        {t("posterSave")}
      </KeepPicture>
    </div>
  );
}

/** A picture among other things (发小红书's, XhsSheet.tsx). `quiet`: a page to print (PrintPages): the PDF is the way to keep it, but in WeChat. */
export function PosterPicture({ name, draw, size = POSTER, quiet = false }: { name: string; draw: () => Promise<Blob>; size?: readonly [number, number]; quiet?: boolean }) {
  useLang();
  const drawing = useDrawing(quiet ? name : `${name} ${t("posterFile")}`, draw);
  return (
    <>
      <PosterPlace drawing={drawing} name={name} color="amber" size={size} />
      {!drawing.failed && (!quiet || inWeChat()) && <p class="hint">{t(quiet ? "printWeChat" : "posterHold")}</p>}
      {drawing.made && !inWeChat() && <PosterWays drawing={drawing} quiet={quiet} />}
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
  // (made, and not saved yet: save.ts)
  const [waits, setWaits] = useState(false);
  const [failed, setFailed] = useState(false);
  const now = useRef(printed);
  now.current = printed;
  useEffect(() => {
    setFile(null);
    setAt(0);
  }, [printed]);
  async function print() {
    if (drawing !== null) return;
    if (file) return setWaits(!(await saveFile(file.name, file)));
    setFailed(false);
    setDrawing(0);
    try {
      const { pdfOf } = await fetched(() => import("../pdf"));
      const drawn: Uint8Array<ArrayBuffer>[] = [];
      for (let n = 0; n < pages; n++) {
        setDrawing(n);
        drawn.push(new Uint8Array(await (await draw(n, true)).arrayBuffer()));
        // (something else is to be printed by now)
        if (now.current !== printed) return setDrawing(null);
      }
      const made = new File([pdfOf(drawn, size[0] * 2, size[1] * 2, paper)], `${name}.pdf`, { type: "application/pdf" });
      setFile(made);
      setWaits(!(await saveFile(made.name, made)));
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
            {drawing !== null ? t("printBusy", { n: drawing + 1, of: pages }) : t(!file ? "printPdf" : waits ? "printReady" : "printAgain", { n: pages })}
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
