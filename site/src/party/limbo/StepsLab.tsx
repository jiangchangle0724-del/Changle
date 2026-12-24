import { Copy, Minus, Play, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GameShell } from "../../games/GameShell";
import { GAME_BY_ID } from "../../games/registry";
import { copyText } from "../../lib/clipboard";
import { sfx } from "../../lib/sfx";
import { useStore } from "../../store";
import { enableSensors, useWakeLock } from "../sensors";
import { footstep } from "./music";
import { STEP_RISE, pushOf, stepCounter, type Push } from "./steps";
import { pack } from "./stepsRecord";
import "../../styles/party.css";
import "../../styles/limbo.css";

/**
 * 数步子试试 (changle.ca/g/limbo/play?c=steps, linked from nowhere): when steps.ts was written nobody had a
 * recording of people walking bent over backwards. This makes one: a quarter of a minute of what the phone on
 * a chest feels, how many steps it counted, and how many they say they took, to copy and give to whoever tunes
 * it. Nothing leaves the phone by itself.
 */
const RECORD_MS = 15_000;
type Stage = { k: "idle"; note?: string } | { k: "count"; n: number } | { k: "on"; till: number } | { k: "done" };

export default function StepsLab({ onBack }: { onBack: () => void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [st, setSt] = useState<Stage>({ k: "idle" });
  const [n, setN] = useState(0);
  const [real, setReal] = useState(0);
  const [left, setLeft] = useState(0);
  const [copied, setCopied] = useState(false);
  const pushes = useRef<Push[]>([]);
  useWakeLock(st.k === "count" || st.k === "on");

  useEffect(() => {
    if (st.k !== "count") return;
    sfx.countdown(st.n);
    const id = window.setTimeout(() => setSt(st.n > 1 ? { k: "count", n: st.n - 1 } : { k: "on", till: performance.now() + RECORD_MS }), 1000);
    return () => window.clearTimeout(id);
  }, [st]);

  useEffect(() => {
    if (st.k !== "on") return;
    sfx.gong("small", 0.7);
    pushes.current = [];
    setN(0);
    const count = stepCounter();
    let steps = 0;
    const read = (e: DeviceMotionEvent) => {
      const p = pushOf(e, performance.now());
      if (!p) return;
      pushes.current.push(p);
      if (!count.add(p, STEP_RISE)) return;
      setN(++steps);
      footstep(((steps - 1) % 4) + 1);
    };
    window.addEventListener("devicemotion", read);
    const id = window.setInterval(() => {
      const more = Math.ceil((st.till - performance.now()) / 1000);
      setLeft(Math.max(0, more));
      if (more > 0) return;
      sfx.gong("small", 0.7);
      setReal(steps);
      setSt(pushes.current.length ? { k: "done" } : { k: "idle", note: zh ? "这部手机没有动作传感器的读数，录不了。" : "This phone gives no motion readings, so there's nothing to record." });
    }, 200);
    return () => {
      window.removeEventListener("devicemotion", read);
      window.clearInterval(id);
    };
  }, [st, zh]);

  const start = async () => {
    setCopied(false);
    if (await enableSensors()) setSt({ k: "count", n: 3 });
    else setSt({ k: "idle", note: zh ? "要先允许动作感应。" : "Motion sensing has to be allowed first." });
  };
  const word = st.k === "count" ? String(st.n) : st.k === "idle" ? (zh ? "数步子试试" : "Step check") : String(n);
  return (
    <GameShell
      title={GAME_BY_ID.limbo.name}
      rules={<p>{zh ? "录十五秒，看手机数不数得准仰着走的步子。录到的只有手机怎么晃，留在这部手机上，点了复制才拿得走。" : "Records fifteen seconds to see how well the phone counts steps taken bent over backwards. It keeps only how the phone moved, on this phone, until you copy it."}</p>}
      onBack={onBack}
      penalty={null}
      onPenaltyDone={() => {}}
      // (nobody is playing: it isn't counted as a game started)
      counted
      actions={
        st.k === "idle" || st.k === "done" ? (
          <button type="button" className={`btn btn-lg ${st.k === "done" ? "btn-ghost" : "btn-primary"}`} onClick={() => void start()}>
            <Play size={18} />
            {st.k === "done" ? (zh ? "再录一次" : "Record again") : zh ? "开始录" : "Start recording"}
          </button>
        ) : undefined
      }
    >
      <div className="lb-lab">
        <b className={`lb-lab-word tabular ${st.k === "idle" ? "" : "is-number"}`}>{word}</b>
        {st.k === "idle" && <p>{st.note ?? (zh ? "按开始，手机竖着贴在胸口，屏幕朝外。三声以后先站直两秒，再往后仰，仰着小步往前走五六步，自己记住走了几步。" : "Press start and hold the phone upright on your chest, screen out. After three beeps stand straight for two seconds, lean back, and take five or six small steps bent over backwards. Remember how many.")}</p>}
        {st.k === "on" && <p>{zh ? `在录，还有 ${left} 秒` : `Recording: ${left}s left`}</p>}
        {st.k === "done" && (
          <>
            <p>{zh ? "手机数到这么多步。你真的走了几步？" : "That's what the phone counted. How many did you really take?"}</p>
            <div className="lb-lab-real">
              <button type="button" className="icon-btn" aria-label={zh ? "少一步" : "One less"} onClick={() => (setReal((k) => Math.max(0, k - 1)), setCopied(false))}>
                <Minus size={20} />
              </button>
              <b className="tabular">{real}</b>
              <button type="button" className="icon-btn" aria-label={zh ? "多一步" : "One more"} onClick={() => (setReal((k) => k + 1), setCopied(false))}>
                <Plus size={20} />
              </button>
            </div>
            <button type="button" className="btn btn-primary btn-lg" onClick={() => void copyText(pack({ counted: n, real, pushes: pushes.current })).then(setCopied)}>
              <Copy size={18} />
              {copied ? (zh ? "复制好了，粘给 Claude" : "Copied: paste it to Claude") : zh ? "复制这次的记录" : "Copy this recording"}
            </button>
          </>
        )}
      </div>
    </GameShell>
  );
}
