import { Copy } from "lucide-react";
import { Clauses } from "../home/wish/Clauses";
import { onHomeScreen } from "../lib/install";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { InstallSteps } from "./InstallSteps";
import { useInstall } from "./useInstall";
import "./install.css";

/** How to put the site on this phone's home screen: at a tap where the browser can, else what to tap there. */
export function InstallSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const { how, steps, done, ask, copied, copy, android } = useInstall(open);
  const computer = !android && how === "ask";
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
          <Button size="lg" block icon={Copy} onClick={() => void copy()}>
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
        {!done && steps.length > 0 && <InstallSteps steps={steps} lang={lang} />}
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
