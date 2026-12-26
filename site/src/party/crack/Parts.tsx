import { Camera, Download, ImageDown, ShieldCheck, Sun } from "lucide-react";
import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { trackShare } from "../../lib/track";
import { handOut } from "../../lib/handOut";
import { reduced } from "../../lib/motion";
import { Clauses } from "../../home/wish/Clauses";
import { haptic, sfx } from "../../lib/sfx";
import type { Lang } from "../../i18n";
import { camDown, camTrouble } from "../camera/engine";
import { faceCam, type FaceCam } from "./cam";
import type { Face, Hiding } from "./judge";
import { sharePoster, type Poster } from "./poster";
import { DARK, HIDES, PRIVATE } from "./say";
import "./crack.css";

/** The page's front camera; it rests once no screen uses it. */
export function useFaceCam() {
  const [cam] = useState(faceCam);
  const [, setTick] = useState(0);
  useEffect(() => cam.on(() => setTick((n) => n + 1)), [cam]);
  useEffect(() => {
    cam.users++;
    return () => {
      cam.users--;
      window.setTimeout(() => {
        if (!cam.users) cam.stop();
      }, 0);
    };
  }, [cam]);
  return cam;
}

export const camSays = (cam: FaceCam, zh: boolean) => camTrouble(cam.status, zh, cam.coming, zh ? "这部手机当不了裁判，找个人来当" : "This phone can't judge. Let a person do it");
export { camDown };

/** How somebody in the picture is doing: told to the picture many times a second, without a render. */
export type Head = { face: Face | null; level: number; hiding: Hiding };

/** The mirror: the picture, a dumpling over every head, and the picture leaning in as one of them is about to go. */
export function Mirror({ cam, heads, labels, children }: { cam: FaceCam; heads: MutableRefObject<Head[]>; labels?: string[]; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const zoom = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const z = zoom.current;
    if (z && cam.video.parentElement !== z) {
      z.prepend(cam.video);
      // (moved to another place in the page, a video stops)
      void cam.video.play().catch(() => {});
    }
  }, [cam]);
  useEffect(() => {
    let raf = 0;
    const calm = reduced();
    const at: { x: number; y: number; s: number }[] = [];
    let near = 0;
    let fx = 0.5;
    let fy = 0.4;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const el = box.current;
      const z = zoom.current;
      if (!el || !z || !cam.video.videoWidth) return;
      const W = el.clientWidth;
      const H = el.clientHeight;
      // (the picture fills the frame and is cut at its sides: object-fit: cover)
      const k = Math.max(W / cam.video.videoWidth, H / cam.video.videoHeight);
      const w = cam.video.videoWidth * k;
      const h = cam.video.videoHeight * k;
      let most = 0;
      z.querySelectorAll<HTMLElement>(".ck-head").forEach((n, i) => {
        const s = heads.current[i];
        n.hidden = !s?.face;
        if (!s?.face) return;
        const to = { x: (W - w) / 2 + s.face.x * w, y: (H - h) / 2 + (s.face.y - s.face.size * 0.5) * h, s: s.face.size * h };
        const p = (at[i] ??= { ...to });
        for (const c of ["x", "y", "s"] as const) p[c] += (to[c] - p[c]) * 0.35;
        const side = Math.max(54, Math.min(120, p.s * 0.62));
        n.style.width = `${side}px`;
        n.style.transform = `translate(${p.x - side / 2}px, ${Math.max(2, p.y - side * 0.92)}px)`;
        n.dataset.mood = s.level >= 1 ? "burst" : s.level > 0.42 ? "strain" : "calm";
        n.style.setProperty("--level", s.level.toFixed(3));
        if (s.level > most) {
          most = s.level;
          fx = p.x / W;
          fy = (p.y + p.s * 0.5) / H;
        }
      });
      // over three fifths it leans in, a little at a time
      const to = most > 0.6 && !calm ? Math.min(1, (most - 0.6) / 0.35) : 0;
      near += (to - near) * 0.08;
      z.style.transformOrigin = `${fx * 100}% ${fy * 100}%`;
      z.style.transform = near > 0.004 ? `scale(${1 + near * 0.28})` : "";
      el.style.setProperty("--near", near.toFixed(3));
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [cam, heads]);
  return (
    <div className="ck-mirror" ref={box}>
      <div className="ck-zoom" ref={zoom}>
        {heads.current.map((_, i) => (
          <span className="ck-head" key={i} hidden aria-hidden="true">
            {["calm", "strain", "burst"].map((m) => (
              <img key={m} data-m={m} src={`/art/v1/crack/${m}.webp`} alt="" width={288} height={288} draggable={false} />
            ))}
            {labels?.[i] && <b>{labels[i]}</b>}
          </span>
        ))}
      </div>
      <i className="ck-dim" aria-hidden="true" />
      {children}
    </div>
  );
}

/** One person's 憋笑值, filled by `heads` without a render. */
export function Meter({ heads, i, name, zh }: { heads: MutableRefObject<Head[]>; i: number; name: string; zh: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const [hid, setHid] = useState<Hiding>(null);
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = heads.current[i];
      const v = s?.level ?? 0;
      el.current?.style.setProperty("--level", v.toFixed(3));
      el.current?.toggleAttribute("data-hot", v > 0.6);
      setHid(s?.hiding ?? null);
    }, 60);
    return () => window.clearInterval(id);
  }, [heads, i]);
  return (
    <div className="ck-meter" ref={el}>
      <span className="ck-who">{name}</span>
      <span className="ck-bar" role="img" aria-label={zh ? `${name}的憋笑值` : `How close ${name} is to laughing`}>
        <i />
      </span>
      {hid && (
        <em role="status">{HIDES[hid][zh ? "zh" : "en"]}</em>
      )}
    </div>
  );
}

/** What the camera would like, over the picture: what's wrong with it, or more light. */
export function CamNote({ cam, zh }: { cam: FaceCam; zh: boolean }) {
  const says = camSays(cam, zh);
  if (says)
    return (
      <p className="ck-note" role="status" style={{ ["--come" as string]: cam.coming ?? 0 }}>
        {says}
      </p>
    );
  if (cam.status === "on" && cam.dark)
    return (
      <p className="ck-note" data-dark role="status">
        <Sun size={18} aria-hidden="true" /> {DARK[zh ? "zh" : "en"]}
      </p>
    );
  return null;
}

export const Private = ({ zh }: { zh: boolean }) => (
  <p className="ck-private">
    <ShieldCheck size={20} aria-hidden="true" />
    <span>
      <Clauses>{PRIVATE[zh ? "zh" : "en"]}</Clauses>
    </span>
  </p>
);

/** 回看: the last second and a half, round and round, at half its speed. */
export function Replay({ frames, zh }: { frames: HTMLCanvasElement[]; zh: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let i = 0;
    const show = () => {
      const c = ref.current;
      const f = frames[Math.min(i, frames.length - 1)];
      // (it rests on the last one for a moment before it goes round)
      i = i >= frames.length + 4 ? 0 : i + 1;
      if (!c || !f?.width) return;
      if (c.width !== f.width || c.height !== f.height) ((c.width = f.width), (c.height = f.height));
      const g = c.getContext("2d")!;
      g.setTransform(-1, 0, 0, 1, c.width, 0);
      g.drawImage(f, 0, 0);
    };
    show();
    const id = window.setInterval(show, 200);
    return () => window.clearInterval(id);
  }, [frames]);
  return <canvas className="ck-replay" ref={ref} role="img" aria-label={zh ? "回看刚才那一刻" : "That moment again"} />;
}

/** The moments people went, on the last screen only: each is saved by whoever wants it, and by nobody else. */
export type Shot = { who: string; pic: HTMLCanvasElement };
export function Album({ shots, lang }: { shots: Shot[]; lang: Lang }) {
  const zh = lang === "zh";
  if (!shots.length) return null;
  return (
    <section className="ck-album" aria-label={zh ? "笑场那一刻" : "The moment they went"}>
      <h3>{zh ? "笑场那一刻" : "The moment they went"}</h3>
      <p>{zh ? "只在这部手机里，离开就没了。想留就点一下" : "Only on this phone, and gone when you leave. Tap one to keep it"}</p>
      <ul>
        {shots.map((s, i) => (
          <li key={i}>
            <button type="button" onClick={() => (sfx.tap(), void keep(s, lang))}>
              <Thumb pic={s.pic} />
              <span>
                <Download size={15} aria-hidden="true" /> {s.who}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
function Thumb({ pic }: { pic: HTMLCanvasElement }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = 400;
    c.height = Math.round((400 * pic.height) / pic.width);
    c.getContext("2d")!.drawImage(pic, 0, 0, c.width, c.height);
  }, [pic]);
  return <canvas ref={ref} aria-hidden="true" />;
}
async function keep(s: Shot, lang: Lang) {
  const blob = await new Promise<Blob | null>((r) => s.pic.toBlob(r, "image/jpeg", 0.9));
  if (blob) await handOut(new File([blob], "changle-dont-crack-photo.jpg", { type: "image/jpeg" }), { lang, title: lang === "zh" ? "笑场那一刻" : "The moment they went" });
}

export function CamButton({ cam, zh, onOn, block }: { cam: FaceCam; zh: boolean; onOn?: () => void; block?: boolean }) {
  const down = camDown(cam.status);
  return (
    <button
      type="button"
      className={`btn btn-primary btn-lg ${block ? "btn-block" : ""}`}
      disabled={cam.status === "loading"}
      onClick={() => {
        haptic(12);
        void cam.start().then((ok) => ok && onOn?.());
      }}
    >
      <Camera size={20} aria-hidden="true" />
      {cam.status === "loading" ? (zh ? "准备中…" : "Getting ready…") : down ? (zh ? "再试一次" : "Try again") : zh ? "开摄像头" : "Turn on the camera"}
    </button>
  );
}

export function SharePoster({ make }: { make: () => Poster }) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const zh = make().lang === "zh";
  return (
    <button
      type="button"
      className="btn btn-ghost"
      data-follow="no"
      disabled={state === "busy"}
      onClick={() => {
        setState("busy");
        sfx.shutter();
        haptic(10);
        sharePoster(make())
          .then((out) => {
            if (out) trackShare("crack");
            setState("idle");
          })
          .catch(() => setState("failed"));
      }}
    >
      <ImageDown size={18} aria-hidden="true" />
      {state === "failed" ? (zh ? "没画出来，再试一次" : "That didn't work. Try again") : state === "busy" ? (zh ? "正在画…" : "Drawing it…") : zh ? "存下战果" : "Save the picture"}
    </button>
  );
}
