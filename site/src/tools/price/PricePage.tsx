import { useCallback, useEffect, useState } from "react";
import { art } from "../../lib/art";
import { track } from "../../lib/track";
import { MembersAiLine } from "../../member/MembersAi";
import { useStore } from "../../store";
import { useRates } from "../fx";
import type { ShareProps } from "../PackCompare";
import { UnitPrice } from "../UnitPrice";
import { BookPage } from "./BookPage";
import type { Face } from "./jars";
import { NameSheet } from "./NameSheet";
import { PastSheet } from "./PastSheet";
import { photosLeft, readPhoto } from "./scan";
import { ShareSheet } from "./ShareSheet";
import { useBook } from "./useBook";

const FACES = Object.fromEntries((["idle", "blink", "left", "right", "wave", "cheer", "dizzy", "wow"] as const).map((f) => [f, art("mascot", f)])) as Partial<Record<Face, string>>;
const Share = (p: ShareProps) => <ShareSheet {...p} faces={FACES} />;

/** The price tool on the site: the page's language, today's rates, photos read by the server, pictures to send, the price book. */
export default function PricePage({ onBack }: { onBack: () => void }) {
  const { lang, setLang } = useStore();
  // photos left today; undefined until it is known, null when there is no limit, false when none can be read now
  const [photos, setPhotos] = useState<number | null | undefined | false>();
  useEffect(() => {
    const stop = new AbortController();
    // (nothing waits for it, so it lets the page draw first)
    const timer = window.setTimeout(() => void photosLeft(stop.signal).then((s) => s && !stop.signal.aborted && setPhotos(s.on ? s.left : false)), 600);
    return () => {
      window.clearTimeout(timer);
      stop.abort();
    };
  }, []);
  const read = useCallback(async (photo: File) => {
    const r = await readPhoto(photo);
    if (r.left !== undefined) setPhotos(r.left);
    if ("packs" in r) track("start", "price-photo");
    return r;
  }, []);
  const done = useCallback(() => track("start", "price"), []);
  const priced = useCallback(() => track("start", "price-book"), []);
  const book = useBook(lang);
  return (
    <UnitPrice
      lang={lang}
      onLang={() => setLang(lang === "zh" ? "en" : "zh")}
      onBack={onBack}
      fx={useRates()}
      faces={FACES}
      scan={photos === false ? undefined : { read, left: photos, members: <MembersAiLine>{lang === "zh" ? "看看会员" : "See membership"}</MembersAiLine> }}
      Past={PastSheet}
      Share={Share}
      onDone={done}
      book={book}
      Book={BookPage}
      Namer={NameSheet}
      onPriced={priced}
    />
  );
}
