/**
 * A stage for the pictures of 额头便利贴 (postit_how.py): its people with their notes on, its paper, a phone held
 * to a forehead, bubbles and piles, put wherever a picture wants them, on a floor that shines. The dev server
 * hands this file to the game's own page, which has the styles and the marker pen.
 */
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { CSSProperties, ReactNode } from "react";
import { seatArt } from "../../src/games/rogueArt";
import { noteArt, paperHex, type PaperColor } from "../../src/party/postit/art";
import { NoteSays, Who, Written } from "../../src/party/postit/notes";
import "../../src/party/postit/paper/marker-more.css";

type Figure = {
  /** their seat colour, 0 to 14 */
  c: number;
  /** a pose of rogue's people (cheer, drink, wow…); none: hands up to the note on their own forehead */
  pose?: string;
  /** the middle of their feet, and how tall and wide their picture is */
  x: number;
  foot: number;
  size: number;
  paper?: PaperColor;
  /** on the note on their forehead: 中文|English */
  note?: string;
  /** a phone across the forehead instead of a note, with this on it */
  phone?: string;
  /** notes piled on their head */
  pile?: number;
  crown?: boolean;
  lean?: number;
  /** out of the light: 0 to 1 */
  dark?: number;
  flip?: boolean;
};
type Bubble = { x: number; y: number; size: number; say: string; /** whose words they are: the tail points there */ to: [number, number]; /** where on the bubble the tail starts, left or right of its middle */ off?: number; turn?: number };
type Loose = { paper: PaperColor; x: number; y: number; size: number; turn: number; blur?: number; tilt?: number };
export type Shot = {
  w: number;
  h: number;
  /** where the floor begins, down from the top */
  floor: number;
  beams: { x: number; w: number; a: number; lean?: number }[];
  figures: Figure[];
  bubbles?: Bubble[];
  loose?: Loose[];
  title?: { y: number; size: number };
};

const both = (x: string) => {
  const [zh, en] = x.split("|");
  return { zh, en: en ?? zh };
};
const LEMON = "245, 223, 59";
/** how far down their picture somebody's feet are */
const FEET = { who: 0.845, seat: 0.82 };

function Body({ f, zh }: { f: Figure; zh: boolean }) {
  const s = f.size;
  const pile = f.pile ?? 0;
  const step = s * 0.052;
  // (a pile stands on the head: its foot is where the head ends in their picture)
  const head = f.pose ? 0.29 : 0.31;
  return (
    <div style={{ position: "relative", width: s, height: s, transform: f.flip ? "scaleX(-1)" : undefined }}>
      {f.pose ? (
        <img src={seatArt(f.c, f.pose as never)} alt="" style={{ width: "100%", height: "100%", display: "block" }} />
      ) : (
        <Who color={f.c} paper={f.paper ?? "lemon"} bare={!f.note}>
          {f.note && <NoteSays note={both(f.note)} zh={zh} both />}
        </Who>
      )}
      {f.phone && <Phone s={s} paper={f.paper ?? "lime"} say={f.phone} zh={zh} c={f.c} />}
      {Array.from({ length: pile }, (_, i) => (
        <img key={i} src={noteArt(f.paper ?? "lemon")} alt="" style={{ position: "absolute", left: "50%", bottom: s * (1 - head) + i * step - s * 0.03, width: s * 0.46, translate: "-50% 50%", transform: `perspective(${s * 1.6}px) rotateX(64deg) rotateZ(${((i * 47) % 19) - 9}deg)`, filter: "drop-shadow(0 2px 2px rgba(14,12,34,.5))" }} />
      ))}
      {f.crown && <img src="/art/v1/rogue/crown.webp" alt="" style={{ position: "absolute", left: "50%", bottom: s * (1 - head) + pile * step - s * 0.02, width: s * 0.62, translate: "-50% 38%" }} />}
    </div>
  );
}

/** A phone across a forehead, a sheet of the pad on its screen, held by its ends. */
function Phone({ s, paper, say, zh, c }: { s: number; paper: PaperColor; say: string; zh: boolean; c: number }) {
  const w = s * 0.6;
  const h = w * 0.52;
  const word = both(say);
  // (their hands are in the picture of them, at the temples: the same picture again, only the forearms of it, on top)
  const hands = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g stroke="#000" stroke-width="7.4" stroke-linecap="round"><path d="M8.5 47.4 26 40.9"/><path d="M91.5 47.4 74 40.9"/></g></svg>')}")`;
  return (
    <>
      <div style={{ position: "absolute", left: "50%", top: "37.5%", width: w, height: h, translate: "-50% -50%", rotate: "-1.4deg" }}>
        <div style={{ position: "absolute", inset: 0, padding: w * 0.03, borderRadius: w * 0.1, background: "linear-gradient(160deg, #6a6590, #1b1834 34%, #2c2848)", boxShadow: `0 ${s * 0.03}px ${s * 0.05}px rgba(14,12,34,.6), inset 0 0 0 1px rgba(255,255,255,.22)` }}>
          <div style={{ position: "relative", height: "100%", overflow: "hidden", borderRadius: w * 0.074, background: `linear-gradient(200deg, rgba(255,255,255,.34), rgba(255,255,255,0) 46%), ${paperHex(paper)}`, containerType: "inline-size", display: "grid", placeContent: "center" }}>
            <Written word={word} zh={zh} box={{ w: 72, h: 26, most: 28 }} />
            <Written word={word} zh={!zh} box={{ w: 60, h: 10, most: 9 }} className="is-other" />
            <i style={{ position: "absolute", right: 0, bottom: 0, width: w * 0.12, height: w * 0.12, background: "linear-gradient(315deg, #241f45 49%, rgba(255,255,255,.7) 50%, rgba(255,255,255,.1) 78%)" }} />
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", inset: 0, filter: `drop-shadow(0 ${s * 0.012}px ${s * 0.012}px rgba(14,12,34,.5))` }}>
        <img src={`/art/v1/postit/who-${c}.webp`} alt="" style={{ width: "100%", height: "100%", display: "block", maskImage: hands, WebkitMaskImage: hands, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" }} />
      </div>
    </>
  );
}

function Stands({ f, zh }: { f: Figure; zh: boolean }) {
  const feet = f.pose ? FEET.seat : FEET.who;
  const at: CSSProperties = { position: "absolute", left: f.x - f.size / 2, width: f.size, height: f.size };
  const light = f.dark ? `brightness(${1 - f.dark})` : "";
  return (
    <>
      {/* on a floor that shines */}
      <div style={{ ...at, top: f.foot - f.size * (1 - feet) - f.size * 0.01, transform: `scaleY(-1) rotate(${-(f.lean ?? 0)}deg)`, opacity: 0.3, filter: `${light} blur(${f.size * 0.008}px)`, WebkitMaskImage: "linear-gradient(to top, #000 14%, transparent 56%)", maskImage: "linear-gradient(to top, #000 14%, transparent 56%)" }}>
        <Body f={{ ...f, pile: 0, crown: false }} zh={zh} />
      </div>
      <i style={{ position: "absolute", left: f.x - f.size * 0.3, top: f.foot - f.size * 0.045, width: f.size * 0.6, height: f.size * 0.1, borderRadius: "50%", background: "radial-gradient(closest-side, rgba(8,6,20,.85), rgba(8,6,20,0))" }} />
      <div style={{ ...at, top: f.foot - f.size * feet, rotate: `${f.lean ?? 0}deg`, transformOrigin: `50% ${feet * 100}%`, filter: light || undefined }}>
        <Body f={f} zh={zh} />
      </div>
    </>
  );
}

function Says({ b, zh, w, h }: { b: Bubble; zh: boolean; w: number; h: number }) {
  const text = both(b.say)[zh ? "zh" : "en"];
  const size = b.size * (zh ? 1 : 0.8);
  const x = b.x + (b.off ?? 0);
  const [dx, dy] = [b.to[0] - x, b.to[1] - b.y];
  const far = Math.hypot(dx, dy);
  const [ux, uy] = [dx / far, dy / far];
  const wide = size * 0.42;
  const tip = Math.min(far, size * 2.1);
  // (bent a little, as if drawn by hand)
  const tail = `M${x - uy * wide} ${b.y + ux * wide} Q${x + ux * tip * 0.7 - uy * wide * 0.5} ${b.y + uy * tip * 0.7 + ux * wide * 0.5} ${x + ux * tip} ${b.y + uy * tip} Q${x + ux * tip * 0.6 + uy * wide * 0.9} ${b.y + uy * tip * 0.6 - ux * wide * 0.9} ${x + uy * wide} ${b.y - ux * wide}Z`;
  return (
    <div style={{ position: "absolute", inset: 0, filter: `drop-shadow(0 ${size * 0.14}px ${size * 0.26}px rgba(8,6,20,.5))` }}>
      <svg width={w} height={h} style={{ position: "absolute", inset: 0 }}>
        <path d={tail} fill="#fffdf4" />
      </svg>
      <span style={{ position: "absolute", left: b.x, top: b.y, translate: "-50% -50%", rotate: `${b.turn ?? 0}deg`, padding: `${size * 0.28}px ${size * 0.72}px ${size * 0.36}px`, borderRadius: size, background: "#fffdf4", color: "#0e0c22", font: `900 ${size}px/1.2 var(--font-display)`, whiteSpace: "nowrap" }}>{text}</span>
    </div>
  );
}

function Stage({ s, zh }: { s: Shot; zh: boolean }) {
  const { w, h, floor } = s;
  const glow = (x: number, y: number, r: number, c: string): ReactNode => <i style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: "50%", background: `radial-gradient(closest-side, ${c}, transparent)` }} />;
  // (out of focus behind it all: the lights of a room full of people)
  const bokeh = Array.from({ length: 22 }, (_, i) => {
    const r = (n: number) => ((Math.sin(i * 91.7 + n * 47.3) * 43758.5453) % 1 + 1) % 1;
    const size = h * (0.03 + r(1) * 0.07);
    return <i key={i} style={{ position: "absolute", left: r(2) * w, top: r(3) * floor * 0.86, width: size, height: size, borderRadius: "50%", background: ["#f5df3b", "#b072ff", "#ff5fa2", "#5b8cff"][i % 4], opacity: 0.1 + r(4) * 0.16, filter: `blur(${size * 0.09}px)` }} />;
  });
  return (
    <div lang={zh ? "zh-CN" : "en"} style={{ position: "fixed", inset: "0 auto auto 0", zIndex: 99999, width: w, height: h, overflow: "hidden", background: "linear-gradient(#1d1540, #150f31 58%, #0e0c22)", color: "#f5f4fd" }}>
      {glow(w * 0.12, h * 0.1, h * 0.85, "rgba(140,92,255,.34)")}
      {glow(w * 0.9, h * 0.12, h * 0.8, "rgba(255,95,162,.2)")}
      {bokeh}
      {/* the floor, and what the lamps leave on it */}
      <div style={{ position: "absolute", left: 0, right: 0, top: floor, bottom: 0, background: "linear-gradient(rgba(44,34,92,.95), rgba(14,12,34,1) 92%)" }} />
      <i style={{ position: "absolute", left: 0, right: 0, top: floor - h * 0.05, height: h * 0.1, background: "linear-gradient(transparent, rgba(110,84,200,.3), transparent)" }} />
      {s.beams.map((b, i) => (
        <div key={i} style={{ position: "absolute", inset: 0, filter: `blur(${h * 0.022}px)`, mixBlendMode: "screen" }}>
          <i style={{ position: "absolute", left: b.x - b.w / 2, top: -h * 0.08, width: b.w, height: floor + h * 0.3, background: `linear-gradient(rgba(255,238,206,${b.a}), rgba(214,170,255,${b.a * 0.42}) 55%, rgba(255,226,120,${b.a * 0.3}) 98%)`, clipPath: "polygon(43% 0, 57% 0, 100% 100%, 0 100%)", rotate: `${b.lean ?? 0}deg`, transformOrigin: "50% 0" }} />
        </div>
      ))}
      {s.beams.map((b, i) => (
        <i key={`f${i}`} style={{ position: "absolute", left: b.x - b.w * 0.62 - (b.lean ?? 0) * h * 0.012, top: floor + h * 0.015, width: b.w * 1.24, height: h * 0.3, borderRadius: "50%", background: `radial-gradient(closest-side, rgba(${LEMON},${b.a * 1.15}), rgba(${LEMON},${b.a * 0.4}) 52%, transparent)`, mixBlendMode: "screen" }} />
      ))}
      {s.loose?.filter((l) => (l.blur ?? 0) < 3).map((l, i) => <Sheet key={i} l={l} />)}
      {s.figures.map((f, i) => (
        <Stands key={i} f={f} zh={zh} />
      ))}
      {s.bubbles?.map((b, i) => (
        <Says key={i} b={b} zh={zh} w={w} h={h} />
      ))}
      {s.loose?.filter((l) => (l.blur ?? 0) >= 3).map((l, i) => <Sheet key={i} l={l} />)}
      {s.title && (
        <div style={{ position: "absolute", left: 0, right: 0, top: s.title.y, textAlign: "center", textShadow: "0 6px 26px rgba(14,12,34,.9)" }}>
          <div style={{ font: `900 ${s.title.size}px/1.08 var(--font-display)`, letterSpacing: "0.01em" }} lang="zh-CN">额头便利贴</div>
          <div style={{ marginTop: s.title.size * 0.05, font: `900 ${s.title.size * 0.42}px/1.1 var(--font-display)`, color: "#f5df3b" }} lang="en">Sticky Note</div>
        </div>
      )}
      {s.title && <div style={{ position: "absolute", right: 34, top: 28, font: "700 24px/1 var(--font-text)", letterSpacing: "0.03em", opacity: 0.86 }}>changle.ca</div>}
    </div>
  );
}

/** A sheet in the air: the paper of its picture, without the shadow it throws on what it lies on. */
const Sheet = ({ l }: { l: Loose }) => (
  <span style={{ position: "absolute", left: l.x - l.size / 2, top: l.y - l.size / 2, width: l.size, height: l.size, transform: `perspective(${l.size * 3}px) rotateY(${l.tilt ?? 0}deg) rotate(${l.turn}deg)`, filter: `${l.blur ? `blur(${l.blur}px) ` : ""}drop-shadow(0 ${l.size * 0.08}px ${l.size * 0.12}px rgba(8,6,20,.45))` }}>
    <img src={noteArt(l.paper)} alt="" style={{ width: "100%", height: "100%", display: "block", clipPath: "polygon(9.2% 13%, 90.6% 13%, 90.8% 73%, 88% 77.5%, 81% 82.5%, 76% 85%, 70% 85.6%, 9.2% 85.6%)" }} />
  </span>
);

export async function draw(shot: Shot, zh: boolean) {
  document.getElementById("shot")?.remove();
  const at = document.createElement("div");
  at.id = "shot";
  document.body.append(at);
  const root = createRoot(at);
  await document.fonts.load('40px "Changle Marker"', "孙悟空企鹅火锅 Monkey King Penguin Hot pot");
  flushSync(() => root.render(<Stage s={shot} zh={zh} />));
  await Promise.all([...at.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
  await document.fonts.ready;
  // (what is laid out by measuring its letters is laid out again now that they are here)
  flushSync(() => root.render(<Stage key="again" s={shot} zh={zh} />));
  await Promise.all([...at.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}
