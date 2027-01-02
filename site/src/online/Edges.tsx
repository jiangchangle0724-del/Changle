import { RotateCw, WifiOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { haptic } from "../lib/sfx";
import { Tick } from "../lib/tick";
import { REACTIONS } from "../shared/protocol";
import { Art } from "../ui/Art";
import { warmLoud } from "./loud/door";
import { useReactionLabel } from "./reactions";
import { useStore } from "../store";
import { useMay } from "./may";
import { first } from "./names";
import { useRoom, useRoomEvent } from "./RoomContext";

/* ---------------- reactions ---------------- */

/** Four things anyone can call out across the table, at any moment, and the way to the rest of it (闹一闹, `onLoud`); over them, at a game's end, the host's way on (`next`). */
export function ReactionDock({ more = false, next, onLoud }: { more?: boolean; next?: ReactNode; onLoud: () => void }) {
  const { act } = useRoom();
  const { ui, lang } = useStore();
  const label = useReactionLabel();
  const { quiet } = useMay();
  return (
    <div className={`react-dock ${more ? "is-more" : ""} ${next ? "has-next" : ""}`} data-quiet={quiet || undefined} role="group" aria-label={ui("reactCheers")}>
      {next}
      {REACTIONS.map((r) => (
        <motion.button
          key={r}
          type="button"
          className={`react-btn react-${r}`}
          aria-disabled={quiet || undefined}
          whileTap={{ scale: 0.9, y: -3 }}
          onClick={() => {
            act({ a: "react", r });
            haptic(8);
          }}
        >
          {label(r)}
          <Tick />
        </motion.button>
      ))}
      <button type="button" className="react-btn react-loud" onPointerDown={warmLoud} onClick={onLoud} aria-label={lang === "zh" ? "闹一闹" : "Make some noise"}>
        <Art name="megaphone" eager />
        <Tick />
      </button>
      <i className="foot-edge" />
    </div>
  );
}

/* ---------------- arrivals and departures, and the host's word on this phone ---------------- */

export function ToastLayer() {
  const { me, nameOf } = useRoom();
  const { ui, lang } = useStore();
  const called = (name: string) => (lang === "zh" ? first(name) : name);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const seq = useRef(0);
  const names = useRef(new Map<string, string>());
  // remember names so a departure can still be named after the seat is gone
  const { room } = useRoom();
  const playing = useRef(false);
  playing.current = !!room?.game;
  useEffect(() => {
    for (const s of room?.seats ?? []) names.current.set(s.id, s.name);
  }, [room]);
  const say = (text: string, ms = 2400) => {
    const id = ++seq.current;
    setToast({ id, text });
    window.setTimeout(() => setToast((t) => (t?.id === id ? null : t)), ms);
  };
  // 禁言: whoever it is hears of it at once, and again at every tap that goes nowhere; and when it's over
  const { quiet } = useMay();
  const shh = lang === "zh" ? "主人让你先安静一下" : "The host muted you";
  const was = useRef(false);
  useEffect(() => {
    if (quiet === was.current) return;
    was.current = quiet;
    haptic(quiet ? [30, 60, 30] : 12);
    if (quiet) say(shh, 4000);
    else if (room?.host !== me) say(lang === "zh" ? "你又可以闹了" : "You're unmuted");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quiet]);
  useRoomEvent((e) => {
    let text = "";
    if (e.k === "shh") text = !e.off ? shh : lang === "zh" ? `${e.off === "say" ? "弹幕" : "音效"}关着呢` : `${e.off === "say" ? "Lines" : "Sounds"} are off`;
    // (in the lobby everyone sees them sit down)
    if (e.k === "join" && e.pid !== me) text = playing.current ? ui("joinedT", { name: called(nameOf(e.pid)) }) : "";
    else if (e.k === "left" && e.pid !== me) text = ui(e.voted ? "votedT" : "leftT", { name: called(names.current.get(e.pid) ?? nameOf(e.pid)) });
    else if (e.k === "stays") text = e.pid === me ? ui(e.back ? "backMeT" : "staysMeT") : ui(e.back ? "backT" : "staysT", { name: called(names.current.get(e.pid) ?? nameOf(e.pid)) });
    else if (e.k === "host") text = e.pid === me ? ui("youHost") : ui("nowHost", { name: called(nameOf(e.pid)) });
    if (text) say(text);
  });
  return (
    <AnimatePresence>
      {toast && (
        // (x: a move of its own takes the place of the one that centres it, in components.css)
        <motion.div key={toast.id} className="toast toast-net" role="status" initial={{ x: "-50%", y: -20, opacity: 0 }} animate={{ x: "-50%", y: 0, opacity: 1 }} exit={{ x: "-50%", y: -12, opacity: 0 }}>
          {toast.text}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** A thin band at the top while the line is down. The game keeps its place on the server. */
export function ConnectionBanner() {
  const { status, reconnect, room } = useRoom();
  const { ui } = useStore();
  const show = !!room && (status === "reconnecting" || status === "connecting");
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="net-banner" role="status" initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -40, opacity: 0 }}>
          <WifiOff size={16} />
          <span>{ui("reconnecting")}</span>
          <button type="button" className="net-banner-btn" onClick={reconnect}>
            <RotateCw size={14} />
            {ui("retryNow")}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
