/**
 * 两清时刻's picture, in a sheet (moment.ts says what is on it, paint.ts draws it): made each time it
 * opens, shown whole, and sent the way 结清图 is (share.ts): the phone's share sheet where it takes
 * a file, saved where it doesn't, and in WeChat held down to send or save.
 */
import { Download, Share } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Lang } from "../i18n";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { Skeleton } from "../ui/Skeleton";
import type { Ledger, Settlement } from "./core";
import { momentOf } from "./moment";
import { lookOf, paintMoment, pngOf } from "./paint";
import { byFinger, canShareFile, datedName, inWeChat, saveFile, shareFile } from "./share";
import { say } from "./words";

type Made = { file: File; url: string; width: number; height: number; text: string };

/** The picture as a data: address: what WeChat's long press saves and sends (it doesn't take a blob: one). */
const dataUrlOf = (blob: Blob): Promise<string> =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });

export function MomentSheet({ open, onClose, ledger, plan, lang }: { open: boolean; onClose: () => void; ledger: Ledger; plan: Settlement; lang: Lang }) {
  /** being made (undefined), couldn't be (null), or made */
  const [made, setMade] = useState<Made | null | undefined>(undefined);
  const [unshared, setUnshared] = useState(false);
  const year = new Date().getFullYear();
  // (a new picture only when what is on it changes)
  const content = useMemo(() => JSON.stringify(momentOf(ledger, plan, lang, year)), [ledger, plan, lang, year]);
  const latest = useRef({ ledger, plan, lang, year });
  latest.current = { ledger, plan, lang, year };
  useEffect(() => {
    if (!open) return;
    let gone = false;
    setMade(undefined);
    setUnshared(false);
    void (async () => {
      const { ledger: l, plan: now, lang: words, year: y } = latest.current;
      const m = momentOf(l, now, words, y);
      try {
        const canvas = await paintMoment(m, lookOf());
        const png = await pngOf(canvas);
        const url = await dataUrlOf(png);
        if (!gone) setMade({ file: new File([png], datedName(Date.now(), "png"), { type: "image/png" }), url, width: canvas.width, height: canvas.height, text: m.text });
      } catch {
        if (!gone) setMade(null);
      }
    })();
    return () => {
      gone = true;
    };
  }, [open, content]);

  const shareable = !!made && !unshared && canShareFile(made.file);
  const weChat = inWeChat();
  const share = async () => made && (await shareFile(made.file)) === "refused" && setUnshared(true);
  const hint = !made ? null : shareable ? "pictureHoldToo" : weChat || unshared ? "pictureHold" : byFinger() ? "pictureHoldToo" : null;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      category="tool"
      title={say(lang, "momentTitle")}
      footer={
        <div className="split-picture-actions">
          {made && shareable && (
            <Button size="lg" block icon={Share} onClick={() => void share()}>
              {say(lang, "pictureShare")}
            </Button>
          )}
          {made && !shareable && !weChat && (
            <Button size="lg" block icon={Download} onClick={() => saveFile(made.file)}>
              {say(lang, "pictureSave")}
            </Button>
          )}
          <Button tone="quiet" block onClick={onClose}>
            {say(lang, "ok")}
          </Button>
        </div>
      }
    >
      {made === undefined ? (
        <Skeleton lang={lang} lines={6} slowText={say(lang, "slow")} />
      ) : made === null ? (
        <p className="split-note">{say(lang, "momentFailed")}</p>
      ) : (
        <div className="split-picture">
          {hint && <p className={hint === "pictureHold" ? "split-picture-hint is-loud" : "split-picture-hint"}>{say(lang, hint)}</p>}
          <img src={made.url} alt={made.text} width={made.width} height={made.height} />
        </div>
      )}
    </Sheet>
  );
}
