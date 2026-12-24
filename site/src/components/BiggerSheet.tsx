import { Copy, Maximize } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { goFull, hideHere } from "../lib/toolbar";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { saidBigger } from "../ui/ScreenHints";
import { Sheet } from "../ui/Sheet";
import { ToolbarDemo } from "../ui/ToolbarDemo";
import { InstallSteps } from "./InstallSteps";
import { useInstall } from "./useInstall";
import "./bigger.css";

const HELD = "(orientation: portrait)";
const useHeldUpright = () =>
  useSyncExternalStore(
    (tell) => {
      const q = window.matchMedia(HELD);
      q.addEventListener("change", tell);
      return () => q.removeEventListener("change", tell);
    },
    () => window.matchMedia(HELD).matches,
  );

/**
 * 画面更大, in every game's ⋯ and in the table's sheet: the two ways to be rid of the browser's bars (Steve, 2026-12-24:
 * 「有没有一个功能告诉玩家怎么在网页内 hide toolbar，怎么把程序添加到桌面」). Now, from the browser's own menu or at a tap; and
 * for good, on the home screen. Inside another app (WeChat) neither works, so there it says how to get out to a browser.
 */
export default function BiggerSheet({ open, onClose, seated = false }: { open: boolean; onClose: () => void; /** at an online table: another browser, or the icon, is another seat */ seated?: boolean }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [hide] = useState(hideHere);
  const { how, steps, done, ask, copied, copy, android } = useInstall(open);
  const [step, setStep] = useState(-1);
  const upright = useHeldUpright();
  // (whoever has seen this needn't be told that it is there: ui/ScreenHints)
  useEffect(() => {
    if (open) saidBigger();
  }, [open]);
  const full = hide?.how === "full";
  const out = hide?.how === "out";
  const inApp = how === "wechat" || how === "app";
  const browser = android ? (zh ? "手机浏览器" : "the phone's own browser") : "Safari";
  return (
    <Sheet open={open} onClose={onClose} lang={lang} title={zh ? "画面更大" : "A bigger picture"}>
      <div className="bigger">
        {hide && (
          <section className="bigger-way">
            <h3>{full ? (zh ? "全屏" : "Full screen") : out ? (zh ? `先换到${android ? "" : " "}${browser}` : `Open it in ${browser}`) : zh ? "藏起工具栏" : "Hide the toolbar"}</h3>
            <p>
              {full
                ? zh ? "点一下，地址栏就不见了" : "One tap, and the address bar is gone"
                : out
                  ? zh ? "这里藏不了工具栏" : "The bars can't be hidden in here"
                  : zh ? "现在就能藏，不用退出游戏" : "Right now, without leaving the game"}
            </p>
            <div className="bigger-show" data-plain={hide.kind ? undefined : ""}>
              {hide.kind && <ToolbarDemo lang={lang} kind={hide.kind} upright={upright} play={open} onStep={setStep} />}
              <InstallSteps steps={hide.steps} lang={lang} at={step} />
            </div>
            {full && (
              <Button
                size="lg"
                block
                icon={Maximize}
                onClick={() => {
                  goFull();
                  onClose();
                }}
              >
                {zh ? "全屏" : "Full screen"}
              </Button>
            )}
            {out && (
              <Button size="lg" block icon={Copy} onClick={() => void copy(location.href)}>
                {copied ? (zh ? "复制好了" : "Copied") : zh ? "复制网址" : "Copy the address"}
              </Button>
            )}
            {out && seated && <p>{zh ? "换过去要重新入座，这局先玩完也行" : "You'll sit down again over there, so finish this game first if you like"}</p>}
          </section>
        )}
        {!inApp && how && (
          <section className="bigger-way">
            <h3>{zh ? "放到桌面" : "Put it on your Home Screen"}</h3>
            <p role={done ? "status" : undefined}>
              {done ? (zh ? "放好了，去桌面看看" : "Done. It's there, have a look") : zh ? "以后从图标打开，没有工具栏，没信号也能玩" : "Open it from the icon: no bars, and it works without a signal"}
            </p>
            {!done && how === "ask" && (
              <Button tone="quiet" size="lg" block onClick={() => void ask()}>
                {zh ? "放上去" : "Put it there"}
              </Button>
            )}
            {!done && steps.length > 0 && <InstallSteps steps={steps} lang={lang} />}
            {!done && seated && <p>{zh ? "从图标打开要重新入座，留着下次用正好" : "From the icon you'd sit down again, so keep it for next time"}</p>}
          </section>
        )}
      </div>
    </Sheet>
  );
}
