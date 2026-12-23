import { X } from "lucide-react";
import { lazy, useState } from "react";
import { LateSheet } from "../components/ScreenGuard";
import { asks, stopAsking } from "../lib/install";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import "../components/install.css";

const InstallSheet = lazy(() => import("../components/InstallSheet").then((m) => ({ default: m.InstallSheet })));

/** For someone who has played here and came back another day (home/back.ts): the site can live on their home screen. Asked once. */
export default function InstallCard() {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [open, setOpen] = useState<boolean>();
  const [gone, setGone] = useState(false);
  const close = () => {
    setOpen(false);
    // (it is on the home screen now)
    if (!asks()) setGone(true);
  };
  return (
    <>
      {!gone && (
        <aside className="home-offer">
          <img src="/icons/icon-192-v2.png" alt="" width={192} height={192} draggable={false} />
          <span>
            <strong>{zh ? "放到桌面，下次一点就开" : "Keep it handy"}</strong>
            <small>{zh ? "没信号也能玩" : "On your Home Screen, signal or not"}</small>
          </span>
          <Button size="sm" onClick={() => setOpen(true)}>
            {zh ? "放上去" : "Add"}
          </Button>
          <Button
            tone="icon"
            icon={X}
            label={zh ? "不用了" : "No, thanks"}
            onClick={() => {
              stopAsking();
              setGone(true);
            }}
          />
        </aside>
      )}
      {open !== undefined && (
        <LateSheet open={open} onClose={close}>
          <InstallSheet open={open} onClose={close} />
        </LateSheet>
      )}
    </>
  );
}
