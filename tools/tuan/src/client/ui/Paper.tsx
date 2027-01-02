// A list on paper (T236): 要备的货 for the kitchen's wall, 分拣单 for the table where the bags are packed. Drawn for that
// alone, black on white with a box to tick, and seen nowhere but on the paper (styles.css, `data-paper`): the page itself
// has buttons, a bar along its foot and rows that are cut in two at the end of a sheet. In the app on an iPhone's home
// screen, which can't print, it's a PDF (paged.ts).
import { Fragment, render } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { fetched } from "../again";
import { downloads, inWeChat, t, whenText } from "../i18n";
import { nowish } from "../now";
import { saveFile } from "../save";
import { useLang } from "./common";
import { IconPrint } from "./icons-my";

export interface PaperRow {
  key: string;
  what: string;
  /** under it, smaller, a line each */
  more?: string | readonly string[];
  /** at the end of its line */
  much?: string;
}
export interface PaperPart {
  /** nothing over the first of them */
  title?: string;
  rows: readonly PaperRow[];
  /** a box before each, to tick with a pen */
  ticks?: boolean;
}

export interface OnPaper {
  title: string;
  /** under it: whose, when, how many */
  line: string;
  parts: readonly PaperPart[];
}

const made = () => t("paperMade", { when: whenText(nowish()) });

function Paper({ title, line, parts }: OnPaper) {
  return (
    <>
      <h1 class="paper-title">{title}</h1>
      <p class="paper-line">
        <span>{line}</span>
        <span>{made()}</span>
      </p>
      {parts.map((part, at) => part.rows.length > 0 && (
        <Fragment key={at}>
          {part.title && <h2 class="paper-part">{part.title}</h2>}
          <ul class="paper-rows" data-ticks={part.ticks || undefined}>
            {part.rows.map((row) => (
              <li key={row.key}>
                <span class="paper-what">
                  <strong>{row.what}</strong>
                  {row.more && <span class="paper-more">{[row.more].flat().join("\n")}</span>}
                </span>
                {row.much && <strong>{row.much}</strong>}
              </li>
            ))}
          </ul>
        </Fragment>
      ))}
    </>
  );
}

/** 打印. `of`: what's printed, asked for as it's pressed. Nothing in WeChat, which doesn't print. */
export function PrintButton({ of, block = false }: { of: () => OnPaper; block?: boolean }) {
  useLang();
  /** how many times it was pressed: 0, and there's no paper */
  const [pressed, press] = useState(0);
  const what = useRef(of);
  what.current = of;
  useLayoutEffect(() => {
    if (!pressed) return;
    const paper = document.body.appendChild(document.createElement("div"));
    paper.className = "paper";
    render(<Paper {...what.current()} />, paper);
    document.documentElement.dataset.paper = "";
    // (a computer waits here till it's over. A phone goes on at once and looks at the page a moment later: there the paper
    // stays, unseen, as long as what it's of does)
    const over = () => matchMedia("(pointer: fine)").matches && press(0);
    addEventListener("afterprint", over);
    window.print();
    return () => {
      removeEventListener("afterprint", over);
      delete document.documentElement.dataset.paper;
      render(null, paper);
      paper.remove();
    };
  }, [pressed]);
  if (inWeChat()) return null;
  const looks = block ? "btn btn-quiet grow" : "btn btn-quiet btn-sm";
  if (!downloads()) return <PdfButton class={looks} of={of} />;
  if (typeof window.print !== "function") return null;
  return (
    <button type="button" class={looks} onClick={() => press(pressed + 1)}>
      <IconPrint size={18} />
      <span>{t("paperPrint")}</span>
    </button>
  );
}

/** …as a PDF. One that took longer to draw than a press lasts waits for another (save.ts), a minute at the most: the list may have changed. */
const WAITS = 60_000;
function PdfButton({ of, class: looks }: { of: () => OnPaper; class: string }) {
  const [state, setState] = useState<"" | "busy" | "ready" | "failed">("");
  const waits = useRef<{ file: File; at: number } | null>(null);
  async function print() {
    setState("busy");
    try {
      const { file } = waits.current && Date.now() - waits.current.at < WAITS ? waits.current : await drawn(of());
      const gone = await saveFile(file.name, file);
      waits.current = gone ? null : { file, at: Date.now() };
      setState(gone ? "" : "ready");
    } catch (e) {
      console.error("tuan paper", e);
      setState("failed");
    }
  }
  return (
    <button type="button" class={looks} disabled={state === "busy"} aria-busy={state === "busy"} onClick={() => void print()}>
      <IconPrint size={18} />
      <span>{t(state === "ready" ? "paperReady" : state === "failed" ? "paperAgain" : "paperPdf")}</span>
    </button>
  );
}
async function drawn(list: OnPaper): Promise<{ file: File }> {
  const { pagedOf } = await fetched(() => import("./paged"));
  return { file: new File([await pagedOf(list, made())], `${list.title}.pdf`, { type: "application/pdf" }) };
}
