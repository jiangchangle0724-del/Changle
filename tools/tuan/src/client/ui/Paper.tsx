// A list on paper (T236): 要备的货 for the kitchen's wall, 分拣单 for the table where the bags are packed. Drawn for that
// alone, black on white with a box to tick, and seen nowhere but on the paper (styles.css, `data-paper`): the page itself
// has buttons, a bar along its foot and rows that are cut in two at the end of a sheet.
import { Fragment, render, type ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { inWeChat, t, whenText } from "../i18n";
import { nowish } from "../now";
import { useLang } from "./common";
import { IconPrint } from "./icons-my";

export interface PaperRow {
  key: string;
  what: ComponentChildren;
  /** under it, smaller */
  more?: ComponentChildren;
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

/** `title`, and `line` under it: whose, when, how many. */
function Paper({ title, line, parts }: { title: string; line: string; parts: readonly PaperPart[] }) {
  return (
    <>
      <h1 class="paper-title">{title}</h1>
      <p class="paper-line">
        <span>{line}</span>
        <span>{t("paperMade", { when: whenText(nowish()) })}</span>
      </p>
      {parts.map((part, at) => part.rows.length > 0 && (
        <Fragment key={at}>
          {part.title && <h2 class="paper-part">{part.title}</h2>}
          <ul class="paper-rows" data-ticks={part.ticks || undefined}>
            {part.rows.map((row) => (
              <li key={row.key}>
                <span class="paper-what">
                  <strong>{row.what}</strong>
                  {row.more && <span class="paper-more">{row.more}</span>}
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
export function PrintButton({ of, block = false }: { of: () => Parameters<typeof Paper>[0]; block?: boolean }) {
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
  if (inWeChat() || typeof window.print !== "function") return null;
  return (
    <button type="button" class={block ? "btn btn-quiet grow" : "btn btn-quiet btn-sm"} onClick={() => press(pressed + 1)}>
      <IconPrint size={18} />
      <span>{t("paperPrint")}</span>
    </button>
  );
}
