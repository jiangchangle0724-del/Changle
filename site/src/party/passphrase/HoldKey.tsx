import { Eye, EyeOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { haptic, sfx } from "../../lib/sfx";

/**
 * 队长看底牌, on a phone everyone can see: asked for with one tap (the table is told to look away), then only
 * while a finger stays on it. Let go, and it is covered again, and asks again. A keyboard holds it the same way.
 */
export function HoldKey({ zh, open, onOpen, onAsk }: { zh: boolean; open: boolean; onOpen: (open: boolean) => void; onAsk: (asking: boolean) => void }) {
  const [asking, setAsking] = useState(false);
  const covered = useRef(-1000);
  const calls = useRef({ onOpen, onAsk });
  calls.current = { onOpen, onAsk };
  const ask = (on: boolean) => {
    setAsking(on);
    calls.current.onAsk(on);
  };
  const show = (on: boolean) => {
    if (on === open) return;
    calls.current.onOpen(on);
    haptic(on ? 14 : 8);
    if (on) sfx.flip();
    else {
      sfx.woodblock(0.8, 0.5);
      covered.current = performance.now();
      ask(false);
    }
  };
  // the phone goes dark, somebody rings, the page is left: covered
  useEffect(() => {
    const cover = () => calls.current.onOpen(false);
    window.addEventListener("blur", cover);
    document.addEventListener("visibilitychange", cover);
    return () => {
      window.removeEventListener("blur", cover);
      document.removeEventListener("visibilitychange", cover);
      cover();
    };
  }, []);
  if (!asking)
    return (
      <button
        key="ask"
        type="button"
        className="btn btn-ghost btn-lg psp-peek"
        onClick={() => {
          // (the finger that has just let go of the other button isn't asking again)
          if (performance.now() - covered.current < 350) return;
          sfx.yourTurn();
          haptic([10, 40, 10]);
          ask(true);
        }}
      >
        <EyeOff size={20} aria-hidden="true" />
        {zh ? "队长看底牌" : "See the key"}
      </button>
    );
  return (
    <button
      key="hold"
      type="button"
      className="btn btn-primary btn-lg psp-peek"
      data-open={open || undefined}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        show(true);
      }}
      onPointerUp={() => show(false)}
      onPointerCancel={() => show(false)}
      onLostPointerCapture={() => show(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          show(true);
        }
      }}
      onKeyUp={(e) => (e.key === " " || e.key === "Enter") && show(false)}
    >
      <Eye size={20} aria-hidden="true" />
      {open ? (zh ? "松手就盖上" : "Let go to cover it") : zh ? "都转头了，按住看" : "All looking away? Hold"}
    </button>
  );
}
