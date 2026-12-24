import { Copy, Ellipsis, EllipsisVertical, Share, SquarePlus, TextAlignStart } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Clauses } from "../home/wish/Clauses";
import { copyText } from "../lib/clipboard";
import { onHomeScreen, stepsFor, stopAsking, way, type Way } from "../lib/install";
import { homeSfx as sfx } from "../lib/homeAudio";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import "./install.css";

const GLYPHS: Record<string, ReactNode> = {
  share: <Share aria-hidden="true" />,
  plus: <SquarePlus aria-hidden="true" />,
  page: <TextAlignStart aria-hidden="true" />,
  dots: <Ellipsis aria-hidden="true" />,
  more: <EllipsisVertical aria-hidden="true" />,
};

/** The words, with each button drawn where they name it. */
const withGlyphs = (text: string) =>
  text.split(/\{(\w+)\}/).map((part, i) =>
    i % 2 ? (
      <i key={i} className="install-glyph">
        {GLYPHS[part]}
      </i>
    ) : (
      part
    ),
  );

/** How to put the site on this phone's home screen: at a tap where the browser can, else what to tap there. */
export function InstallSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  // (what it was when the sheet opened: Chrome's offer is gone once it has been taken)
  const [how, setHow] = useState<Way | null>(way);
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (open) {
      setHow(way());
      setDone(false);
      setCopied(false);
    }
  }, [open]);
  useEffect(() => {
    const landed = () => {
      stopAsking();
      setDone(true);
    };
    window.addEventListener("appinstalled", landed);
    return () => window.removeEventListener("appinstalled", landed);
  }, []);
  const android = /Android/.test(navigator.userAgent);
  const computer = !android && how === "ask";
  const ask = async () => {
    const offer = window.installOffer;
    if (!offer) return setHow("menu");
    const { outcome } = await offer.prompt();
    // (an offer is good for one answer)
    window.installOffer = null;
    if (outcome === "accepted") {
      stopAsking();
      sfx.clink();
      setDone(true);
    } else setHow("menu");
  };
  const steps = how && how !== "ask" ? stepsFor(how, android) : [];
  const out = how === "wechat" || how === "app";
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      title={zh ? "放到桌面" : computer ? "On your desktop" : "On your Home Screen"}
      footer={
        done || onHomeScreen() ? undefined : how === "ask" ? (
          <Button size="lg" block onClick={() => void ask()}>
            {zh ? "放上去" : "Put it there"}
          </Button>
        ) : out ? (
          <Button size="lg" block icon={Copy} onClick={() => void copyText("https://changle.ca").then(setCopied)}>
            {copied ? (zh ? "复制好了" : "Copied") : zh ? "复制网址" : "Copy the address"}
          </Button>
        ) : undefined
      }
    >
      <div className="install">
        <HomeScreen key={`${open}${done}`} name={zh ? "开席" : "Lazy Susan"} />
        <p className="install-why" role={done ? "status" : undefined}>
          {done ? (
            zh ? "放好了，去桌面看看。" : "Done. It's there, have a look."
          ) : (
            <Clauses>{zh ? "一点就开，没有地址栏。玩过的游戏，没信号也能玩。" : "One tap to open, no address bar. Games you've played work without a signal."}</Clauses>
          )}
        </p>
        {!done && steps.length > 0 && (
          <ol className="install-steps">
            {steps.map((s) => (
              <li key={s.en}>
                <span>{withGlyphs(s[lang])}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Sheet>
  );
}

/** A phone's home screen at night, and the icon coming down onto it. Only a picture. */
function HomeScreen({ name }: { name: string }) {
  return (
    <div className="install-screen" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) =>
        i === 5 ? (
          <span key={i} className="install-app">
            <i />
            <img src="/icons/icon-192-v2.png" alt="" width={192} height={192} draggable={false} />
            <b>{name}</b>
          </span>
        ) : (
          <span key={i} className="install-ghost" />
        ),
      )}
    </div>
  );
}
