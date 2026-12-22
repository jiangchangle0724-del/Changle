/**
 * A stage for the pictures of 命运转盘 (wheel_how.py): the game's own 3D wheel, its people, and slices on
 * their way to it, put wherever a picture wants them. The dev server hands this file to the page.
 */
import { createRoot } from "react-dom/client";
import type { ReactNode } from "react";
import { cutLabel, DEFAULT_SLICES, IDEAS, type Slice } from "../../src/data/wheel";
import { restingLook, type Look } from "../../src/games/wheel/engine";
import { facesOf, slicesOf, toyFor, toyOf } from "../../src/games/wheel/looks";
import { hostPic, picture, toyPic, type StageSlice } from "../../src/games/wheel/pictures";
import { ownSlice } from "../../src/games/wheel/presets";
import { faceOf, fontReady } from "../../src/games/wheel/Stage";
import { createWorld } from "../../src/games/wheel/world";
import { Guest, type Mood } from "../../src/online/table/Guest";
import type { Hat } from "../../src/shared/looks";

type WheelAt = {
  /** where its middle is, and how far out its frame goes */
  x: number;
  y: number;
  r: number;
  /** our own slices by name, and things to do by a word that is in them; or whose names are on it */
  slices?: string[];
  people?: { name: string; color: string; mood?: "idle" | "cheer" }[];
  /** the slice under the flapper, and how far past its middle (of half a slice) */
  front?: number;
  off?: number;
  host?: string;
  look?: Partial<Omit<Look, "lit">> & { lit?: number };
  dim?: number;
};
type Person = { x: number; y: number; size: number; c: number; hat?: Hat; mood?: Mood; lean?: number };
type Chip = { x: number; y: number; say: string; lean?: number; size?: number; fade?: number };
export type Shot = { w: number; h: number; light: string; wheels?: WheelAt[]; back?: Person[]; people?: Person[]; chips?: Chip[]; /** out of somebody's mouth */ says?: { x: number; y: number; say: string; lean?: number }[]; title?: { x: number; y: number }; pill?: { x: number; y: number; name: string; color: string; say: string } };

const say = (zh: boolean) => (s: Slice) => (zh ? s.label.zh : s.label.en);

function sliceOf(word: string): Slice {
  const ours = DEFAULT_SLICES.find((x) => x.id === word);
  if (ours) return ours;
  const idea = IDEAS.find((x) => x.label.zh === word);
  if (idea) return ownSlice(idea.toy, idea.label);
  const [zh, en = zh] = word.split("|");
  return ownSlice(toyFor(zh), { zh: cutLabel(zh), en: cutLabel(en) });
}

async function wheelPicture(at: WheelAt, w: number, h: number, zh: boolean): Promise<string> {
  const list = at.slices?.map(sliceOf);
  const faces: StageSlice[] = list ? slicesOf(list, say(zh), true) : facesOf((at.people ?? []).map((x) => ({ ...x, name: x.name.split("|")[zh ? 0 : 1] ?? x.name })));
  await Promise.all([fontReady(), ...faces.map((s) => (s.pic ? picture(s.pic) : null))]);
  const dpr = devicePixelRatio;
  const cv = document.createElement("canvas");
  const p = createWorld(cv);
  p.resize(w, h, dpr);
  p.place(at.x, at.y, at.r);
  p.setGel("#5b9bff");
  const f = faceOf(faces, undefined, 2048);
  p.setFace(f.canvas, f.ring, f.colors, f.spots);
  const host = at.host ?? "idle";
  p.setHost(await picture(hostPic(host)), await picture("/art/v1/wheel/up.webp"));
  const i = at.front ?? 0;
  const { lit, ...more } = at.look ?? {};
  if (lit !== undefined && faces[i].pic) p.setPop(await picture(faces[i].pic!));
  const turned = -(f.ring.mid[i] ?? 0) + (at.off ?? 0) * (180 / faces.length);
  const look: Look = { ...restingLook(turned), ...more, lit: lit !== undefined ? { i, k: lit } : null, mood: host as Look["mood"] };
  // (a few frames: textures and shaders are there from the second one on)
  for (let k = 0; k < 7; k++) {
    p.render(look, 0.4);
    await new Promise((r) => requestAnimationFrame(r));
  }
  p.render(look, 0);
  const url = cv.toDataURL("image/png");
  p.dispose();
  return url;
}

const at = (x: number, y: number, s: number, more: React.CSSProperties = {}): React.CSSProperties => ({ position: "absolute", left: x - s / 2, top: y - s / 2, width: s, height: s, ...more });

function People({ list }: { list?: Person[] }): ReactNode {
  return list?.map((p, k) => (
    <span key={k} style={at(p.x, p.y, p.size, { rotate: `${p.lean ?? 0}deg`, filter: `drop-shadow(0 ${p.size / 16}px ${p.size / 10}px rgba(8,6,20,.62))` })}>
      <Guest c={p.c} hat={p.hat} mood={p.mood ?? "happy"} />
    </span>
  ));
}

export async function draw(shot: Shot, zh: boolean) {
  document.querySelector("#stage")?.remove();
  const box = document.createElement("div");
  box.id = "stage";
  box.style.cssText = `position:fixed;left:0;top:0;width:${shot.w}px;height:${shot.h}px;overflow:hidden;z-index:99999;background:${shot.light}`;
  document.body.append(box);
  const wheels = [];
  for (const wh of shot.wheels ?? []) wheels.push({ src: await wheelPicture(wh, shot.w, shot.h, zh), dim: wh.dim });
  const chip = (c: Chip) => {
    const s = sliceOf(c.say);
    const size = (c.size ?? 20) * (zh ? 1 : 0.8);
    return (
      <span
        key={c.say}
        style={{
          position: "absolute", left: c.x, top: c.y, translate: "-50% -50%", rotate: `${c.lean ?? 0}deg`, display: "flex", alignItems: "center", gap: 6,
          padding: "4px 16px 4px 6px", borderRadius: 999, background: "linear-gradient(180deg,#ffffff,#efeafc)", boxShadow: "0 14px 30px -10px rgba(6,3,20,.8)",
          color: "#0e0c22", font: `800 ${size}px/1.1 var(--font-display)`, whiteSpace: "nowrap", opacity: c.fade ?? 1,
        }}
      >
        <img src={toyPic(toyOf(s, true))} alt="" width={size * 2} height={size * 2} style={{ display: "block" }} />
        {say(zh)(s)}
      </span>
    );
  };
  createRoot(box).render(
    <>
      <People list={shot.back} />
      {wheels.map((x, k) => (
        <img key={k} src={x.src} alt="" style={{ position: "absolute", inset: 0, width: shot.w, height: shot.h, filter: x.dim ? `brightness(${x.dim})` : undefined }} />
      ))}
      <People list={shot.people} />
      {shot.chips?.map(chip)}
      {shot.says?.map((b) => (
        <span key={b.say} style={{ position: "absolute", left: b.x, top: b.y, translate: "-50% -50%", rotate: `${b.lean ?? 0}deg`, padding: "9px 18px 10px", borderRadius: 22, background: "linear-gradient(180deg,#ffffff,#efeafc)", boxShadow: "0 14px 30px -10px rgba(6,3,20,.8)", color: "#0e0c22", font: `800 ${zh ? 27 : 23}px/1.05 var(--font-display)`, whiteSpace: "nowrap" }}>
          <i style={{ position: "absolute", left: "28%", bottom: -7, width: 18, height: 18, rotate: "45deg", borderRadius: 4, background: "#efeafc" }} />
          <b style={{ position: "relative" }}>{b.say.split("|")[zh ? 0 : 1] ?? b.say}</b>
        </span>
      ))}
      {shot.pill && (
        <span style={{ position: "absolute", left: shot.pill.x, top: shot.pill.y, translate: "-50% -50%", display: "flex", alignItems: "center", gap: 8, padding: "6px 18px 6px 7px", borderRadius: 999, background: "linear-gradient(180deg,#ffffff,#efeafc)", boxShadow: "0 18px 40px -16px rgba(6,3,20,.9)", color: "#0e0c22", font: "800 21px/1.1 var(--font-display)", whiteSpace: "nowrap" }}>
          <i style={{ display: "grid", placeItems: "center", width: 32, height: 32, borderRadius: "50%", background: shot.pill.color, font: "800 16px/1 var(--font-display)" }}>{shot.pill.name.slice(0, 1)}</i>
          {shot.pill.say}
        </span>
      )}
      {shot.title && (
        <div style={{ position: "absolute", left: shot.title.x, top: shot.title.y, color: "#f5f4fd", font: "900 112px/1.12 var(--font-display)", letterSpacing: ".02em" }}>
          命运
          <br />
          转盘
          <div style={{ marginTop: 18, fontSize: 44, lineHeight: 1.25, color: "#9cc3ff", letterSpacing: 0 }}>Wheel of Fate</div>
          <div style={{ marginTop: 40, color: "#b5b2cf", font: "700 28px/1 var(--font-text)" }}>changle.ca</div>
        </div>
      )}
    </>,
  );
  await document.fonts.ready;
  await new Promise((r) => setTimeout(r, 900));
  await Promise.all([...box.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
}
