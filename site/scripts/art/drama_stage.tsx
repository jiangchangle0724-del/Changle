/**
 * A stage for the pictures of 戏精大赏 (drama_how.py): the game's own sets, curtain, paper puppets, mask and
 * tomatoes, put wherever a picture wants them. The dev server hands this file to the game's own page, which
 * has the styles.
 */
import { createRoot } from "react-dom/client";
import type { CSSProperties } from "react";
import { ROSE, SPLAT, standalone, TOMATO } from "../../src/party/drama/props";
import { lookFor, puppetSvg, svgUrl, type Mood } from "../../src/party/drama/puppetArt";

type Figure = {
  /** the part they play (it says what they wear), and who that is (it says their hair and skin) */
  role: string;
  who: string;
  color: string;
  /** where their feet are, and how tall */
  x: number;
  foot: number;
  h: number;
  mood?: Mood;
  open?: boolean;
  arms?: [number, number];
  masked?: boolean;
  barred?: boolean;
  lean?: number;
  /** out of the light: 0 to 1 */
  dark?: number;
  palace?: boolean;
};
type Thing = { is: "tomato" | "rose" | "splat" | "mask"; x: number; y: number; size: number; turn?: number; blur?: number };
export type Shot = {
  w: number;
  h: number;
  /** a set of the game's (public/drama), how much bigger than the picture, how far down, how dark */
  set: string;
  zoom?: number;
  down?: number;
  dark?: number;
  /** how far the curtains come in, of the picture's width */
  curtain?: number;
  /** a spotlight: where it stands, how wide */
  light?: { x: number; foot: number; r: number };
  figures: Figure[];
  things?: Thing[];
  /** a line of karaoke: who says it, the line, how much of it is sung */
  line?: { y: number; size: number; who: string; say: string; sung: number };
  /** 客厅日报 */
  paper?: { x: number; y: number; w: number; turn: number; head: string; who: Figure };
  title?: { y: number; size: number };
};

const both = (x: string, zh: boolean) => x.split("|")[zh ? 0 : 1] ?? x;
const ART = { tomato: TOMATO, rose: ROSE, splat: SPLAT };
const PRESS = '"Noto Serif CJK SC", Georgia, serif';

function Puppet({ f }: { f: Figure }) {
  const look = lookFor({ zh: f.role, en: f.role }, f.who, f.color, f.palace);
  const w = (f.h * 208) / 294;
  return (
    <div style={{ position: "absolute", left: f.x - w / 2, top: f.foot - f.h, width: w, height: f.h, rotate: `${f.lean ?? 0}deg`, transformOrigin: "50% 100%", filter: `brightness(${1 - (f.dark ?? 0)}) drop-shadow(0 ${f.h * 0.02}px ${f.h * 0.04}px rgba(0,0,0,.55))` }}>
      <img src={svgUrl(puppetSvg(look, f.mood ?? "calm", f.open, f.arms ?? [0, 0]))} alt="" style={{ width: "100%", height: "100%", display: "block" }} />
      {f.masked && <img src="/drama/mask-culprit.webp" alt="" style={{ position: "absolute", left: "50%", top: "43%", width: f.h * 0.52, translate: "-50% -54%", filter: "drop-shadow(0 4px 6px rgba(0,0,0,.6))" }} />}
      {f.barred && <i style={{ position: "absolute", left: "23%", right: "23%", top: "38.5%", height: "9.5%", background: "#0e0c22" }} />}
    </div>
  );
}

function Stage({ s, zh }: { s: Shot; zh: boolean }) {
  const { w, h } = s;
  const c = s.curtain ?? 0;
  const drape: CSSProperties = { position: "absolute", top: -h * 0.03, height: h * 1.12, width: w * c, objectFit: "cover", objectPosition: "100% 0" };
  return (
    <div style={{ position: "fixed", inset: "0 auto auto 0", zIndex: 99999, width: w, height: h, overflow: "hidden", background: "#0e0c22", color: "#f5f4fd" }}>
      <img src={`/drama/${s.set}.webp`} alt="" style={{ position: "absolute", left: "50%", top: `${50 + (s.down ?? 0)}%`, width: w * (s.zoom ?? 1), translate: "-50% -50%", filter: `brightness(${1 - (s.dark ?? 0.25)})` }} />
      <i style={{ position: "absolute", inset: 0, background: `linear-gradient(rgba(14,12,34,.5), rgba(14,12,34,0) 38%, rgba(14,12,34,0) 60%, rgba(14,12,34,.88))` }} />
      {s.light && (
        <>
          <div style={{ position: "absolute", inset: 0, filter: `blur(${h * 0.02}px)` }}>
            <i style={{ position: "absolute", left: s.light.x - s.light.r * 1.5, top: -10, width: s.light.r * 3, height: s.light.foot + 10, background: "linear-gradient(rgba(255,241,201,.55), rgba(255,241,201,.05) 96%)", clipPath: "polygon(43% 0, 57% 0, 88% 100%, 12% 100%)" }} />
          </div>
          <i style={{ position: "absolute", left: s.light.x - s.light.r * 1.25, top: s.light.foot - s.light.r * 0.22, width: s.light.r * 2.5, height: s.light.r * 0.44, borderRadius: "50%", background: "radial-gradient(closest-side, rgba(255,241,201,.75), rgba(255,241,201,0))" }} />
        </>
      )}
      {c > 0 && (
        <>
          <img src="/drama/curtain.webp" alt="" style={{ ...drape, left: 0 }} />
          <img src="/drama/curtain.webp" alt="" style={{ ...drape, right: 0, transform: "scaleX(-1)" }} />
        </>
      )}
      {s.figures.map((f, i) => (
        <Puppet key={i} f={f} />
      ))}
      {s.things?.map((t, i) => (
        <img key={i} src={t.is === "mask" ? "/drama/mask-culprit.webp" : svgUrl(standalone(ART[t.is]))} alt="" style={{ position: "absolute", left: t.x - t.size / 2, top: t.y - t.size / 2, width: t.size, height: t.size, objectFit: "contain", rotate: `${t.turn ?? 0}deg`, filter: `${t.blur ? `blur(${t.blur}px)` : ""} drop-shadow(0 3px 5px rgba(0,0,0,.45))` }} />
      ))}
      {s.line && (
        <div style={{ position: "absolute", left: 0, right: 0, top: s.line.y, textAlign: "center" }}>
          <span style={{ display: "inline-block", padding: `${s.line.size * 0.22}px ${s.line.size * 0.7}px ${s.line.size * 0.3}px`, borderRadius: 999, background: "rgba(14,12,34,.82)", font: `800 ${s.line.size}px/1.2 var(--font-text)`, whiteSpace: "nowrap" }}>
            <small style={{ marginInlineEnd: "0.6em", padding: "0.1em 0.6em", borderRadius: 99, background: "#ff9cc5", color: "#0e0c22", font: `800 ${s.line.size * 0.6}px/1.5 var(--font-text)`, verticalAlign: "0.12em" }}>{both(s.line.who, zh)}</small>
            {Array.from(both(s.line.say, zh)).map((x, i, all) => (
              <span key={i} style={{ color: i < all.length * s.line!.sung ? "#ffcf6b" : undefined }}>
                {x}
              </span>
            ))}
          </span>
        </div>
      )}
      {s.paper && (
        <div style={{ position: "absolute", left: s.paper.x, top: s.paper.y, width: s.paper.w, padding: `${s.paper.w * 0.035}px ${s.paper.w * 0.05}px`, background: "#fbf4e4", color: "#0e0c22", rotate: `${s.paper.turn}deg`, boxShadow: "0 14px 34px rgba(0,0,0,.65)", fontFamily: PRESS }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", borderBottom: "3px double #0e0c22", paddingBottom: 3, fontWeight: 900, whiteSpace: "nowrap", fontSize: s.paper.w * (zh ? 0.085 : 0.058), letterSpacing: zh ? "0.1em" : 0 }}>
            {zh ? "客厅日报" : "The Living Room Times"}
            <span style={{ background: "#c4162c", color: "#fbf4e4", fontSize: "0.62em", padding: "0.1em 0.5em", letterSpacing: 0 }}>{zh ? "号外" : "EXTRA"}</span>
          </div>
          <div style={{ margin: `${s.paper.w * 0.025}px 0`, fontWeight: 900, fontSize: s.paper.w * 0.098, lineHeight: 1.12, textAlign: "center", textWrap: "balance", whiteSpace: "pre-line" }}>{both(s.paper.head, zh).replace("/", "\n")}</div>
          <div style={{ position: "relative", height: s.paper.w * 0.5, overflow: "hidden", filter: "grayscale(1) contrast(1.1)", background: "#17151f" }}>
            <img src={`/drama/${s.set}.webp`} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.5 }} />
            <Puppet f={{ ...s.paper.who, x: s.paper.w * 0.45, foot: s.paper.w * 0.72, h: s.paper.w * 0.74, barred: true }} />
          </div>
        </div>
      )}
      {s.title && (
        <div style={{ position: "absolute", left: 0, right: 0, top: s.title.y, textAlign: "center" }}>
          <div style={{ font: `900 ${s.title.size}px/1.1 var(--font-display)`, background: "linear-gradient(#fffaf0 18%, #ffcf6b 62%, #d08a24)", WebkitBackgroundClip: "text", color: "transparent", filter: "drop-shadow(0 5px 14px rgba(14,12,34,.95))", letterSpacing: "0.02em" }}>戏精大赏</div>
          <div style={{ marginTop: s.title.size * 0.06, font: `900 ${s.title.size * 0.36}px/1.1 var(--font-display)`, color: "#fff1c9", textShadow: "0 3px 12px rgba(14,12,34,.95)" }}>Drama Queens</div>
        </div>
      )}
      {s.title && <div style={{ position: "absolute", right: 30, top: 24, font: "700 24px/1 var(--font-text)", letterSpacing: "0.04em", textShadow: "0 2px 8px rgba(14,12,34,.9)" }}>changle.ca</div>}
    </div>
  );
}

export async function draw(shot: Shot, zh: boolean) {
  document.getElementById("shot")?.remove();
  const at = document.createElement("div");
  at.id = "shot";
  document.body.append(at);
  createRoot(at).render(<Stage s={shot} zh={zh} />);
  await new Promise((r) => setTimeout(r, 200));
  await Promise.all([...at.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
  await document.fonts.ready;
  await new Promise((r) => setTimeout(r, 200));
}
