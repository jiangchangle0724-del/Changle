import { useEffect } from "react";
import { useRoom } from "../online/RoomContext";

/** a screen that has just opened tries its sound by itself first: that takes a moment */
const TRIES_MS = 1500;

/**
 * A big screen, or a phone that is one, tells the table when nothing can be heard from it: nobody has tapped it yet, or its sound is off.
 * What the phones leave to a big screen (弹幕's voices, 打碟's sounds, the four shouts, fireworks) they sound themselves then. Steve,
 * 2026-12-26: 「里面放不了任何音效」: a TV nobody had clicked kept all of it to itself, and the phone that had sent it said 上电视了.
 */
export function useTellMute(mute: boolean) {
  const { status, mute: tell } = useRoom();
  // (said again on every new line: the table only knows what the line that is open has told it)
  const open = status === "open";
  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => tell(mute), mute ? TRIES_MS : 0);
    return () => window.clearTimeout(id);
  }, [open, mute, tell]);
}
