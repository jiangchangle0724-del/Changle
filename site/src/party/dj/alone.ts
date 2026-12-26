/**
 * Whether the big screen may start the night's music by itself as it opens (Steve on Dec 25, of the page with the start
 * button on it: "不需要这个页面，直接开始进行"). Not when the music comes out of another screen already (the room says so,
 * `other`), nor when another tab of this browser plays at a table of its own: that one is asked. (The same table
 * opened in two tabs is the newer one's: the room lets go of the older, tv/TvApp.tsx.)
 */
import { useEffect, useRef, useState } from "react";

const LINE = "changle-dj-sound";
/** a tab that plays answers at once (ms) */
const ANSWER_MS = 250;

/** `yes`; `screen` or `tab`: it plays there; null: not known yet. As the page opened: what changes later is a press's to decide. */
export type Alone = "yes" | "screen" | "tab" | null;

export function useAlone(code: string, other: boolean, playing: boolean): Alone {
  const [alone, setAlone] = useState<Alone>(other ? "screen" : null);
  const on = useRef(playing);
  on.current = playing;
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return setAlone((a) => a ?? "yes");
    const line = new BroadcastChannel(LINE);
    let asking = true;
    const t = window.setTimeout(() => {
      asking = false;
      setAlone((a) => a ?? "yes");
    }, ANSWER_MS);
    line.onmessage = (e: MessageEvent<unknown>) => {
      if (e.data === "who?") {
        if (on.current) line.postMessage(code);
      } else if (e.data !== code && asking) {
        asking = false;
        window.clearTimeout(t);
        setAlone((a) => a ?? "tab");
      }
    };
    line.postMessage("who?");
    return () => {
      window.clearTimeout(t);
      line.close();
    };
  }, [code]);
  return alone;
}
