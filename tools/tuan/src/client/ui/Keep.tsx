// 保存图片 under a picture drawn here (a poster's, a receipt's, what's sent to a friend): a download, or, in the app on an
// iPhone's home screen, which has none, the phone's own sheet (save.ts). Fetched with whatever draws one.
import type { ComponentChildren } from "preact";
import { downloads } from "../i18n";
import { saveFile } from "../save";
import type { Drawn } from "./drawing";

/** `made`: null while it's drawn. */
export const KeepPicture = ({ made, class: looks, onKept, children }: { made: Pick<Drawn, "url" | "name" | "file"> | null; class: string; onKept?: () => void; children: ComponentChildren }) => (
  <a
    class={looks}
    href={made?.url}
    download={made?.name}
    aria-disabled={!made}
    onClick={(event) => {
      if (!made) return;
      onKept?.();
      if (downloads()) return;
      event.preventDefault();
      void saveFile(made.name, made.file);
    }}
  >
    {children}
  </a>
);
