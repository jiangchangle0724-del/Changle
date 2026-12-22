import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { API } from "../../config";
import { reduced } from "../../lib/motion";
import { sfx } from "../../lib/sfx";
import { TOY_MOVES, type MoveId, type Toy } from "../../shared/toy";
import { useStore } from "../../store";
import { AV_COLORS } from "../../lib/people";
import type { PublicUser } from "../AccountContext";
import { Avatar } from "../Avatar";
import type { ToyStage, Touch } from "../toy/stage";
import { Toy3D, type ToyIs } from "../toy/Toy3D";
import "../../styles/me.css";

/** the see-through picture of someone's toy, as it was when they saved it */
export const cutOf = (u: PublicUser) => (u.toy && u.figure ? `${API}/figure/${u.id}/cut?v=${u.av}` : null);
export const colorOfUser = (u: { ac: number }) => AV_COLORS[u.ac % AV_COLORS.length];

/** how wide a name sets, in letters as tall as the type: a guess, for before the font is here */
const guess = (name: string) => [...name].reduce((n, c) => n + (/[\u2e80-\u9fff\uac00-\ud7ff\uf900-\ufaff\uff00-\uffef]|\p{Extended_Pictographic}/u.test(c) ? 1 : /\s/.test(c) ? 0.34 : /[A-Z@]/.test(c) ? 0.92 : /[ilj.,'!|-]/.test(c) ? 0.42 : 0.76), 0);
let ruler: CanvasRenderingContext2D | null = null;
/** the same, measured in the page's own display face */
export function setWidth(name: string): number {
  try {
    ruler ??= document.createElement("canvas").getContext("2d");
    if (!ruler) return Math.max(1, guess(name));
    ruler.font = `900 100px ${getComputedStyle(document.documentElement).getPropertyValue("--font-display") || "sans-serif"}`;
    return Math.max(1, ruler.measureText(name).width / 100);
  } catch {
    return Math.max(1, guess(name));
  }
}

/** Someone's name, as big as the page is wide. `behind`: a toy stands in front of it. */
export function BigName({ name, as: As = "h2", behind, children }: { name: string; as?: "h1" | "h2"; behind?: boolean; children?: ReactNode }) {
  const [set, setSet] = useState(() => setWidth(name));
  // (measured again once the display face has loaded)
  useEffect(() => {
    let off = false;
    setSet(setWidth(name));
    void document.fonts?.ready.then(() => !off && setSet(setWidth(name)));
    return () => {
      off = true;
    };
  }, [name]);
  return (
    <As className={`hero-name${behind ? " is-behind" : ""}`} style={{ "--set": (set + 0.04).toFixed(3) } as CSSProperties}>
      <span>{name}</span>
      {children}
    </As>
  );
}

/** Whoever shows a drawn figure or a photo instead of a toy: on the same spot, standing if it's cut out. */
export function FaceStage({ user, label }: { user: Pick<PublicUser, "id" | "name" | "av" | "ac" | "figure" | "frame">; label: string }) {
  const [whole, setWhole] = useState(false);
  return (
    <div className="hero-stage is-face">
      <span className="hero-plate" aria-hidden="true" />
      {user.figure ? (
        <img className={`hero-figure${whole ? " is-whole" : ""}`} src={`${API}/figure/${user.id}${whole ? "" : "/cut"}?v=${user.av}`} alt={label} width={300} height={400} decoding="async" onError={() => setWhole(true)} />
      ) : (
        <Avatar uid={user.id} name={user.name} av={user.av} ac={user.ac} size={220} className="hero-photo" frame={user.frame} />
      )}
    </div>
  );
}

/** the room over the stage where it falls from and jumps into (px): styles/me.css's --head */
const HEAD = 124;

/**
 * The top of a profile: a toy alive on its stage, the name behind its head. Until the 3D is here (or
 * where it can't be) its own picture stands there; then the picture jumps out of the way and the toy
 * drops in. It greets you with its signature move; keep tapping and it shows what else it can do.
 */
export function ToyHero({ toy, color, still, label, greet = true, onStage, onIs, children }: { toy: Toy; color: string; still?: string | null; label: string; greet?: boolean; onStage?: (s: ToyStage) => void; onIs?: (is: ToyIs) => void; children?: ReactNode }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [is, setIs] = useState<ToyIs>("loading");
  const [tall, setTall] = useState<number | null>(null);
  const [lost, setLost] = useState(false);
  const [landed, setLanded] = useState(false);
  const stage = useRef<ToyStage | null>(null);
  const now = useRef({ toy, greet });
  now.current = { toy, greet };
  const taps = useRef(0);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const touched = (what: Touch) => {
    const s = stage.current;
    if (what === "dizzy") return sfx.wrong();
    sfx.pop();
    // the third tap in a row: something it hasn't just done
    if (s && is === "on" && ++taps.current % 3 === 0) {
      const can = TOY_MOVES.filter((m) => m !== "idle" && m !== "sleep" && m !== s.playing);
      const next = can[Math.floor(Math.random() * can.length)] as MoveId;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => s.play(next, true), 420);
    }
  };
  const alive = is === "on" || is === "still";
  // (it fades in at the top only while it falls: a mask on a canvas that never stops drawing costs a phone too much to leave there)
  useEffect(() => {
    if (!alive) return setLanded(false);
    const id = window.setTimeout(() => setLanded(true), 900);
    return () => window.clearTimeout(id);
  }, [alive]);
  const shown = still && !lost;
  return (
    <div className={`hero-stage is-${is}${landed ? " is-landed" : ""}`} style={{ "--av": color } as CSSProperties}>
      {children}
      {shown && (
        <img
          className={`hero-still${alive ? " is-off" : ""}`}
          src={still}
          alt={alive ? "" : label}
          style={tall ? { height: `${Math.min(86, (tall / 720) * 100).toFixed(1)}%` } : { opacity: 0 }}
          decoding="async"
          draggable={false}
          onLoad={(e) => setTall(e.currentTarget.naturalHeight)}
          onError={() => setLost(true)}
        />
      )}
      {!shown && is === "loading" && <span className="toy-glow" aria-hidden="true" />}
      {is !== "none" && is !== "failed" && (
        <Toy3D
          toy={toy}
          color={color}
          head={HEAD}
          label={label}
          onTouch={touched}
          onIs={(x) => {
            setIs(x);
            onIs?.(x);
          }}
          onReady={(s) => {
            stage.current = s;
            onStage?.(s);
            if (!now.current.greet || now.current.toy.move === "idle") return;
            // (who asked for less motion gets it standing in its move, not changing in and out of it)
            if (reduced()) s.play(now.current.toy.move);
            else timer.current = window.setTimeout(() => s.play(now.current.toy.move, true), 1250);
          }}
        />
      )}
      {!shown && (is === "none" || is === "failed") && <p className="hero-none">{is === "none" ? (zh ? "这台设备画不了 3D" : "This device can't draw 3D") : zh ? "公仔没加载出来，刷新一下试试" : "The Mini didn't load. Try refreshing"}</p>}
    </div>
  );
}
