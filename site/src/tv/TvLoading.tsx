import { useStore } from "../store";
import { Skeleton } from "../ui/Skeleton";
import { Wordmark } from "./parts";
import "./states.css";

/** The site's name in lights while the table's first answer arrives; a word about it only when that takes long. */
export function TvLoadingStage() {
  const { lang } = useStore();
  const zh = lang === "zh";
  return (
    <div className="tv-loading-stage" aria-busy="true">
      <Wordmark />
      <Skeleton lang={lang} shape="block" height="var(--space-2)" slowText={zh ? "网有点慢，马上就好" : "Slow connection, nearly there"} />
      <a className="tv-btn" href="/">
        {zh ? "返回" : "Back"}
      </a>
    </div>
  );
}
